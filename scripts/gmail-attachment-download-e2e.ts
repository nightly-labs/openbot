import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { z } from "zod";
import {
  GMAIL_ATTACHMENTS_FOLDER,
  type GmailAttachmentToolOptions,
  handleDownloadGmailAttachmentTool,
} from "../src/backend/agent/gmail-attachment-tool";
import { McpGateway } from "../src/backend/agent/mcp-gateway";
import { discoverTools } from "../src/backend/agent/tool-catalog";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { GMAIL_MCP_URL, type GmailAccountToken, type GmailApi } from "../src/backend/gmail-drafts";
import type { McpOAuthAuthority } from "../src/backend/mcp-oauth-provider";
import { McpServerStore } from "../src/backend/mcp-server-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const OUT = resolve(import.meta.dirname, "../.openbot-build/gmail-attachment-download-e2e");
const workspace = await mkdtemp(join(tmpdir(), "openbot-gmail-attachments-"));
const folder = join(workspace, GMAIL_ATTACHMENTS_FOLDER);

const EMPTY: GmailAccountToken = { name: "gmail", token: "ya29.e2e-empty-account-5a1c" };
const MAIL: GmailAccountToken = { name: "gmail work", token: "ya29.e2e-mail-account-8d2f" };
const PRIVATE: GmailAccountToken = { name: "gmail private", token: "ya29.e2e-private-account-1b7e" };
const EXPIRED: GmailAccountToken = { name: "gmail", token: "ya29.e2e-expired-account-0000" };
const BUSY: GmailAccountToken = { name: "gmail busy", token: "ya29.e2e-busy-account-4c3a" };
const ACCOUNT_NAMES = new Map([
  [EMPTY.token, EMPTY.name],
  [MAIL.token, MAIL.name],
  [PRIVATE.token, PRIVATE.name],
  [EXPIRED.token, "expired"],
  [BUSY.token, BUSY.name],
]);

const PDF_BYTES = Buffer.concat([
  Buffer.from("%PDF-1.7\n%\xE2\xE3\xCF\xD3\n", "latin1"),
  randomBytes(2 * 1024 * 1024 + 517),
  Buffer.from("\n%%EOF\n"),
]);
const INVOICE_BYTES = Buffer.concat([Buffer.from("%PDF-1.4\n"), randomBytes(640 * 1024), Buffer.from("\n%%EOF\n")]);
const XLSX_BYTES = Buffer.concat([Buffer.from("PK\x03\x04", "latin1"), randomBytes(48 * 1024)]);
const PNG_BYTES = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const ESCAPE_BYTES = Buffer.from("%PDF-1.4\nescape\n%%EOF\n");

interface FakeFile {
  key: string;
  partId: string;
  filename: string;
  mimeType: string;
  bytes: Buffer;
  declaredSize?: number;
  inline?: boolean;
}

interface FakeMessage {
  owner: string;
  rotates: boolean;
  files: FakeFile[];
  nested: string[];
}

const messages = new Map<string, FakeMessage>([
  [
    "18f2c3a4b5d6e7f8",
    {
      owner: MAIL.token,
      rotates: true,
      files: [
        { key: "contract", partId: "1", filename: "contract-a.pdf", mimeType: "application/pdf", bytes: PDF_BYTES },
        {
          key: "rates",
          partId: "2.1",
          filename: "rates.xlsx",
          mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          bytes: XLSX_BYTES,
        },
        { key: "logo", partId: "3", filename: "logo.png", mimeType: "image/png", bytes: PNG_BYTES, inline: true },
        {
          key: "huge",
          partId: "4",
          filename: "huge.zip",
          mimeType: "application/zip",
          bytes: Buffer.alloc(0),
          declaredSize: 30 * 1024 * 1024,
        },
      ],
      nested: ["2.1"],
    },
  ],
  [
    "18f2c3a4b5d6e800",
    {
      owner: MAIL.token,
      rotates: false,
      files: [
        { key: "invoice", partId: "1", filename: "invoice.pdf", mimeType: "application/pdf", bytes: INVOICE_BYTES },
      ],
      nested: [],
    },
  ],
  [
    "18f2c3a4b5d6e900",
    {
      owner: MAIL.token,
      rotates: false,
      files: [
        { key: "escape", partId: "1", filename: "../../escape.pdf", mimeType: "application/pdf", bytes: ESCAPE_BYTES },
      ],
      nested: [],
    },
  ],
  [
    "18f2c3a4b5d6ea00",
    {
      owner: PRIVATE.token,
      rotates: false,
      files: [
        { key: "secret", partId: "1", filename: "private.pdf", mimeType: "application/pdf", bytes: INVOICE_BYTES },
      ],
      nested: [],
    },
  ],
]);

const issued = new Map<string, { messageId: string; file: FakeFile }>();
let rotation = 0;
const requests: string[] = [];

function attachmentIdFor(messageId: string, message: FakeMessage, file: FakeFile): string {
  const id = message.rotates ? `ANGjdJ_${file.key}_${++rotation}` : `ANGjdJ_${file.key}_stable`;
  issued.set(id, { messageId, file });
  return id;
}

function filePart(messageId: string, message: FakeMessage, file: FakeFile) {
  const size = file.declaredSize ?? file.bytes.byteLength;
  return {
    partId: file.partId,
    mimeType: file.mimeType,
    filename: file.filename,
    headers: [{ name: "Content-Disposition", value: `attachment; filename="${file.filename}"` }],
    body: file.inline
      ? { size, data: file.bytes.toString("base64url") }
      : { size, attachmentId: attachmentIdFor(messageId, message, file) },
  };
}

function messagePayload(messageId: string, message: FakeMessage) {
  const top = message.files.filter((file) => !message.nested.includes(file.partId));
  const nested = message.files.filter((file) => message.nested.includes(file.partId));
  const text = (partId: string, value: string) => ({
    partId,
    mimeType: "text/plain",
    filename: "",
    body: { size: value.length, data: Buffer.from(value).toString("base64url") },
  });
  return {
    partId: "",
    mimeType: "multipart/mixed",
    filename: "",
    headers: [{ name: "Subject", value: "E2E attachments" }],
    body: { size: 0 },
    parts: [
      {
        partId: "0",
        mimeType: "multipart/alternative",
        filename: "",
        body: { size: 0 },
        parts: [text("0.0", "See the attached files."), text("0.1", "<p>See the attached files.</p>")],
      },
      ...top.map((file) => filePart(messageId, message, file)),
      ...(nested.length > 0
        ? [
            {
              partId: "2",
              mimeType: "message/rfc822",
              filename: "",
              body: { size: 0 },
              parts: [text("2.0", "Forwarded rates."), ...nested.map((file) => filePart(messageId, message, file))],
            },
          ]
        : []),
    ].sort((a, b) => Number(a.partId) - Number(b.partId)),
  };
}

function reply(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

const gmail = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  const token = (request.headers.authorization ?? "").replace(/^Bearer /u, "");
  const path = url.pathname.replace("/gmail/v1/users/me", "");
  requests.push(`${ACCOUNT_NAMES.get(token) ?? "unknown"} ${request.method} ${path}`);
  if (!ACCOUNT_NAMES.has(token) || token === EXPIRED.token)
    return reply(response, 401, { error: { message: "Request had invalid authentication credentials." } });
  if (token === BUSY.token)
    return reply(response, 429, { error: { message: "Too many concurrent requests for user." } });
  const match = /^\/messages\/([^/]+)(?:\/attachments\/([^/]+))?$/u.exec(path);
  const messageId = decodeURIComponent(match?.[1] ?? "");
  const message = messages.get(messageId);
  if (request.method !== "GET" || !match || !message || message.owner !== token)
    return reply(response, 404, { error: { message: "Requested entity was not found." } });
  const attachmentId = match[2] === undefined ? null : decodeURIComponent(match[2]);
  if (attachmentId === null) {
    assert.equal(url.searchParams.get("format"), "full");
    return reply(response, 200, { id: messageId, threadId: messageId, payload: messagePayload(messageId, message) });
  }
  const found = issued.get(attachmentId);
  if (!found || found.messageId !== messageId)
    return reply(response, 400, { error: { message: "Invalid attachment token" } });
  return reply(response, 200, {
    attachmentId,
    size: found.file.bytes.byteLength,
    data: found.file.bytes.toString("base64url"),
  });
});
await new Promise<void>((done) => gmail.listen(0, "127.0.0.1", done));
const address = gmail.address();
assert.ok(address && typeof address === "object", "the Gmail stand-in has no port");
const api: GmailApi = { apiUrl: `http://127.0.0.1:${address.port}/gmail/v1/users/me` };

function options(overrides: Partial<GmailAttachmentToolOptions> = {}): GmailAttachmentToolOptions {
  return {
    accounts: Effect.succeed([EMPTY, MAIL]),
    workspacePath: () => workspace,
    api,
    ...overrides,
  };
}

const tokenReads: string[] = [];
const ROW_TOKENS = new Map([
  [`${GMAIL_MCP_URL}#account-empty`, EMPTY],
  [`${GMAIL_MCP_URL}#account-work`, MAIL],
  [`${GMAIL_MCP_URL}#account-private`, PRIVATE],
]);
const oauth: McpOAuthAuthority = {
  googleMcpUsage: undefined,
  accessToken: (url) =>
    Effect.sync(() => {
      tokenReads.push(ROW_TOKENS.get(url)?.name ?? url);
      return ROW_TOKENS.get(url)?.token ?? null;
    }),
  refreshAccessToken: () => Effect.succeed(null),
  endRefusedSignIn: () => Effect.succeed(false),
  recordScopeRefusal: () => Effect.void,
  signIn: () => null,
  cancelSignIn: () => false,
  signInLink: () => null,
  receiveSignInAddress: () => "ended",
  finishSignInAddress: () => Effect.succeed("ended"),
  signedIn: () => true,
  needsSignIn: () => false,
  hasSignIn: () => true,
  signInOffer: () => Effect.succeed("none"),
  signOut: () => Effect.void,
  forget: () => Effect.void,
  redirectUrl: "http://127.0.0.1:28417/mcp-auth",
  signInAppRedirectUrl: () => "http://127.0.0.1:28417/mcp-auth",
  signInApp: () => null,
  saveSignInApp: () => Effect.succeed(false),
  removeSignInApp: () => Effect.succeed(false),
};

function gmailRow(name: string, url: string): McpServerConfig {
  return {
    id: "",
    name,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url,
    headers: [],
  };
}

const database = new OpenBotDatabase(join(workspace, ".user-data"));
await runCauseEffect(database.initialize());
const servers = new McpServerStore(
  database,
  createOpenBotLogger("mcp-server-store", () => undefined),
);
const gateway = new McpGateway({
  servers,
  credentials: { ...NO_PROVIDER_CREDENTIALS, mcpOAuth: oauth },
  computerUseMcpServer: () => null,
  logger: createOpenBotLogger("mcp-gateway", () => undefined),
  hooks: { emitError: () => undefined, refreshAllAgentRuntimes: () => Effect.void },
});
for (const [url, account] of ROW_TOKENS) servers.save(gmailRow(account.name, url));
const rowId = (name: string) => {
  const row = servers.list().find((candidate) => candidate.name === name);
  assert.ok(row, `the ${name} row is saved`);
  return row.id;
};
const AGENT_SERVER_IDS: ReadonlySet<string> = new Set([rowId(EMPTY.name), rowId(MAIL.name)]);

const answers: string[] = [];

const toolAnswerSchema = z.object({
  status: z.string().optional(),
  path: z.string().optional(),
  filename: z.string().optional(),
  mimeType: z.string().optional(),
  bytes: z.number().optional(),
  account: z.string().optional(),
  next: z.string().optional(),
  error: z.string().optional(),
});
type ToolAnswer = z.infer<typeof toolAnswerSchema>;

async function download(
  args: unknown,
  overrides: Partial<GmailAttachmentToolOptions> = {},
): Promise<{ success: boolean; value: ToolAnswer }> {
  const response = await Effect.runPromise(
    handleDownloadGmailAttachmentTool(
      {
        threadId: "thread-1",
        turnId: "turn-1",
        callId: "call-1",
        namespace: "openbot",
        tool: "download_gmail_attachment",
        arguments: args,
      },
      options(overrides),
    ),
  );
  const item = response.contentItems[0];
  assert.ok(item && item.type === "inputText", "the answer is text");
  answers.push(item.text);
  return { success: response.success, value: toolAnswerSchema.parse(JSON.parse(item.text)) };
}

function staleId(messageId: string, key: string): string {
  const message = messages.get(messageId);
  const file = message?.files.find((candidate) => candidate.key === key);
  assert.ok(message && file, `no ${key} in ${messageId}`);
  return attachmentIdFor(messageId, message, file);
}

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

async function savedFile(value: ToolAnswer, expected: Buffer): Promise<string> {
  assert.equal(value.status, "saved");
  const path = value.path;
  assert.ok(path, "the answer has the path");
  assert.equal(dirname(path), folder, "the file is in the agent's gmail-attachments folder");
  const bytes = await readFile(path);
  assert.equal(bytes.byteLength, expected.byteLength);
  assert.equal(sha256(bytes), sha256(expected), "the saved bytes are the attachment's bytes");
  assert.equal(value.bytes, expected.byteLength);
  return path;
}

const steps: Array<{ name: string; detail: unknown }> = [];
async function step(name: string, run: () => Promise<unknown> | unknown): Promise<void> {
  process.stdout.write(`- ${name}\n`);
  steps.push({ name, detail: await run() });
}

let failure: unknown = null;
await mkdir(OUT, { recursive: true });
try {
  await step("an agent that searches for a Gmail attachment finds the tool, its schema and its guidance", () => {
    const search = (query: string) =>
      discoverTools(
        {
          threadId: "thread-1",
          turnId: "turn-1",
          callId: "call-search",
          namespace: "openbot",
          tool: "tool_search",
          arguments: { query },
        },
        "claude",
      );
    const short = search("gmail attachment");
    assert.equal(short.tools[0]?.name, "openbot.download_gmail_attachment", "the tool is the first result");
    const full = search("download gmail attachment");
    const first = full.tools[0];
    assert.ok(first && first.name === "openbot.download_gmail_attachment", "the tool is the first result");
    assert.ok("inputSchema" in first, "the result has the schema, so the agent can call it at once");
    assert.ok(full.guidance?.some((text) => text.includes("Do not open Gmail in the browser")));
    return { "gmail attachment": short.tools.map((tool) => tool.name), "download gmail attachment": first.name };
  });

  await step("a 2 MB PDF downloads with an attachment id that Gmail has since changed, found by partId", async () => {
    requests.length = 0;
    const stale = staleId("18f2c3a4b5d6e7f8", "contract");
    const { success, value } = await download({ messageId: "18f2c3a4b5d6e7f8", attachmentId: stale, partId: "1" });
    assert.equal(success, true, JSON.stringify(value));
    const path = await savedFile(value, PDF_BYTES);
    assert.equal(value.filename, "contract-a.pdf");
    assert.equal(value.mimeType, "application/pdf");
    assert.equal(value.account, MAIL.name);
    assert.match(String(value.next), /attach_files_to_response/u);
    assert.deepEqual(requests.slice(0, 2), [
      "gmail GET /messages/18f2c3a4b5d6e7f8",
      "gmail work GET /messages/18f2c3a4b5d6e7f8",
    ]);
    assert.equal(requests.length, 3);
    assert.match(requests[2] ?? "", /^gmail work GET \/messages\/18f2c3a4b5d6e7f8\/attachments\/ANGjdJ_contract_\d+$/u);
    assert.ok(!requests[2]?.endsWith(`/${stale}`), "OpenBot used the id from its own read of the message");
    return { path, bytes: value.bytes };
  });

  await step("an attachment id that is still current finds the file without a partId", async () => {
    const { success, value } = await download({
      messageId: "18f2c3a4b5d6e800",
      attachmentId: staleId("18f2c3a4b5d6e800", "invoice"),
    });
    assert.equal(success, true, JSON.stringify(value));
    return savedFile(value, INVOICE_BYTES);
  });

  await step("a second download of the same file does not replace the first one", async () => {
    const { value } = await download({ messageId: "18f2c3a4b5d6e800", attachmentId: "ANGjdJ_invoice_stable" });
    const path = await savedFile(value, INVOICE_BYTES);
    assert.equal(path, join(folder, "invoice-2.pdf"));
    return path;
  });

  await step("a spreadsheet in a forwarded message downloads by its nested partId", async () => {
    const { value } = await download({
      messageId: "18f2c3a4b5d6e7f8",
      attachmentId: staleId("18f2c3a4b5d6e7f8", "rates"),
      partId: "2.1",
    });
    assert.equal(value.filename, "rates.xlsx");
    return savedFile(value, XLSX_BYTES);
  });

  await step("an attachment that Gmail sends inside the message is saved too", async () => {
    const { value } = await download({ messageId: "18f2c3a4b5d6e7f8", attachmentId: "inline", partId: "3" });
    return savedFile(value, PNG_BYTES);
  });

  await step("a file name with a path stays in the gmail-attachments folder", async () => {
    const { value } = await download({ messageId: "18f2c3a4b5d6e900", attachmentId: "ANGjdJ_escape_stable" });
    const path = await savedFile(value, ESCAPE_BYTES);
    assert.equal(path, join(folder, "_.._escape.pdf"));
    return path;
  });

  await step("an attachment over 25 MB is refused before OpenBot downloads it", async () => {
    requests.length = 0;
    const { success, value } = await download({
      messageId: "18f2c3a4b5d6e7f8",
      attachmentId: staleId("18f2c3a4b5d6e7f8", "huge"),
      partId: "4",
    });
    assert.equal(success, false);
    assert.equal(
      value.error,
      "The attachment (30.0 MB) is larger than 25.0 MB, the most that OpenBot downloads. Ask the user to open it in Gmail.",
    );
    assert.ok(!requests.some((line) => line.includes("/attachments/")), "the large file was not requested");
    return value.error;
  });

  await step("an unknown message id gives a clear error", async () => {
    const { success, value } = await download({ messageId: "0000000000000000", attachmentId: "ANGjdJ_x" });
    assert.equal(success, false);
    assert.match(String(value.error), /^No Gmail account that you can use has a message with this id\./u);
    return value.error;
  });

  await step("an unknown attachment id or partId gives a clear error", async () => {
    const wrongId = await download({ messageId: "18f2c3a4b5d6e7f8", attachmentId: "ANGjdJ_unknown" });
    const wrongPart = await download({ messageId: "18f2c3a4b5d6e7f8", attachmentId: "ANGjdJ_unknown", partId: "9" });
    for (const { success, value } of [wrongId, wrongPart]) {
      assert.equal(success, false);
      assert.match(String(value.error), /^This message has no attachment with this id\./u);
    }
    return wrongId.value.error;
  });

  await step("only the Gmail sign-ins that the agent has are read and asked", async () => {
    tokenReads.length = 0;
    const accounts = await runCauseEffect(gateway.accountTokens(GMAIL_MCP_URL, AGENT_SERVER_IDS));
    assert.deepEqual(
      accounts.map((account) => account.name),
      [EMPTY.name, MAIL.name],
    );
    assert.deepEqual(tokenReads, [EMPTY.name, MAIL.name], "the token of the other sign-in was not read");
    requests.length = 0;
    const { success, value } = await download(
      { messageId: "18f2c3a4b5d6ea00", attachmentId: "ANGjdJ_secret_stable" },
      { accounts: gateway.accountTokens(GMAIL_MCP_URL, AGENT_SERVER_IDS) },
    );
    assert.equal(success, false);
    assert.match(String(value.error), /^No Gmail account that you can use has a message with this id\./u);
    assert.ok(!requests.some((line) => line.startsWith(PRIVATE.name)), "the other account was not asked");
    const all = await runCauseEffect(gateway.accountTokens(GMAIL_MCP_URL));
    assert.equal(all.length, 3, "send_gmail_draft still gets every Gmail sign-in");
    return { tokenReads, requests: [...requests] };
  });

  await step("with no Gmail sign-in, or no Gmail app for the agent, the agent is told to ask the user", async () => {
    const args = { messageId: "18f2c3a4b5d6e800", attachmentId: "ANGjdJ_invoice_stable" };
    const none = await download(args, { accounts: Effect.succeed([]) });
    const failed = await download(args, { accounts: Effect.fail(new Error("sign-in store closed")) });
    const notGiven = await download(args, { accounts: gateway.accountTokens(GMAIL_MCP_URL, new Set()) });
    for (const { success, value } of [none, failed, notGiven]) {
      assert.equal(success, false);
      assert.match(String(value.error), /Ask the user to install Gmail from Apps, sign in, and give it to you\.$/u);
    }
    return none.value.error;
  });

  await step("an expired Gmail sign-in asks the user to sign in again", async () => {
    const { success, value } = await download(
      { messageId: "18f2c3a4b5d6e800", attachmentId: "ANGjdJ_invoice_stable" },
      { accounts: Effect.succeed([EXPIRED]) },
    );
    assert.equal(success, false);
    assert.equal(
      value.error,
      "OpenBot did not find this message. Some Gmail accounts gave an error: gmail: Gmail refused the sign-in. Ask the user to sign in to Gmail again in Apps.",
    );
    return value.error;
  });

  await step("a Gmail limit on one account does not stop the search in the next account", async () => {
    requests.length = 0;
    const { success, value } = await download(
      { messageId: "18f2c3a4b5d6e800", attachmentId: "ANGjdJ_invoice_stable" },
      { accounts: Effect.succeed([BUSY, MAIL]) },
    );
    assert.equal(success, true, JSON.stringify(value));
    assert.equal(requests[0], "gmail busy GET /messages/18f2c3a4b5d6e800");
    return savedFile(value, INVOICE_BYTES);
  });

  await step("a gmail-attachments link to a folder outside the workspace gets no file", async () => {
    const other = await mkdtemp(join(tmpdir(), "openbot-gmail-linked-workspace-"));
    const outside = await mkdtemp(join(tmpdir(), "openbot-gmail-outside-"));
    try {
      await symlink(outside, join(other, GMAIL_ATTACHMENTS_FOLDER));
      const { success, value } = await download(
        { messageId: "18f2c3a4b5d6e800", attachmentId: "ANGjdJ_invoice_stable" },
        { workspacePath: () => other },
      );
      assert.equal(success, false);
      assert.equal(value.error, "OpenBot could not save the file in your workspace.");
      assert.deepEqual(await readdir(outside), [], "nothing was written outside the workspace");
      return value.error;
    } finally {
      await rm(other, { recursive: true, force: true });
      await rm(outside, { recursive: true, force: true });
    }
  });

  await step("wrong arguments are refused with a correction hint", async () => {
    const { success, value } = await download({ messageId: "18f2c3a4b5d6e800" });
    assert.equal(success, false);
    assert.match(String(value.error), /attachmentId/u);
    assert.match(String(value.error), /Correct the arguments and retry\.$/u);
    return value.error;
  });

  await step("no token is in an answer to the agent", () => {
    const seen = answers.join("\n");
    for (const account of [EMPTY, MAIL, PRIVATE, EXPIRED, BUSY])
      assert.ok(!seen.includes(account.token), "a token leaked");
    return `${answers.length} answers checked`;
  });
} catch (error) {
  failure = error;
} finally {
  gmail.close();
  database.close();
  await rm(workspace, { recursive: true, force: true });
}

const report = { passed: failure === null, steps, requests };
await writeFile(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`gmail-attachment-download-e2e: ${steps.length} steps, ${report.passed ? "passed" : "failed"}\n`);
if (failure) throw failure;
