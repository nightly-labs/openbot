import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { build } from "esbuild";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build/locked-pdf-attachment-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-locked-pdf-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const install = join(root, "antigravity");
const fakeAgy = join(install, "1.5.4", "bin", "antigravity");
const logPath = join(root, "agy.jsonl");

process.env.HOME = home;
process.env.GEMINI_HOME = join(home, ".gemini");
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
process.env.FAKE_AGY_LOG = logPath;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_AGY = `#!/usr/bin/env node
const fs = require("node:fs");
const NL = String.fromCharCode(10);
if (process.argv[2] === "--version") {
  process.stdout.write("1.5.4" + NL);
  process.exit(0);
}
const MEDIA = "INVALID_ARGUMENT (code 400): Unable to process input: the file or media data is empty, corrupted, or malformed";
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const models = { availableModels: [{ modelId: "gemini-flash", name: "gemini-flash" }], currentModelId: "gemini-flash" };
const text = (sessionId, value) => write({ method: "session/update", params: { sessionId, update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: value } } } });
const refused = new Set();
let sessions = 0;
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new") return write({ id: message.id, result: { sessionId: "agy-" + process.pid + "-" + ++sessions, models } });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: { sessionId: params.sessionId, models } });
  if (message.method === "session/prompt") {
    const prompt = params.prompt.map((block) => block.text ?? "").join(NL);
    if (prompt.includes("MEDIA") && !prompt.includes("Continue this OpenBot conversation.")) refused.add(params.sessionId);
    fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify({ sessionId: params.sessionId, text: prompt }) + NL);
    text(params.sessionId, refused.has(params.sessionId) ? NL + "\\u26A0 " + MEDIA : "Done.");
    return write({ id: message.id, result: { stopReason: "end_turn" } });
  }
  write({ id: message.id, result: {} });
}
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (line.trim()) handle(JSON.parse(line));
  }
});
setInterval(() => {}, 1000);
`;

const PDF_PADDING = Buffer.from("28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A", "hex");

function rc4(key: Buffer, data: Buffer): Buffer {
  const state = Array.from({ length: 256 }, (_, index) => index);
  let j = 0;
  for (let i = 0; i < 256; i += 1) {
    j = (j + (state[i] ?? 0) + (key[i % key.length] ?? 0)) % 256;
    [state[i], state[j]] = [state[j] ?? 0, state[i] ?? 0];
  }
  const out = Buffer.alloc(data.length);
  let i = 0;
  j = 0;
  for (let index = 0; index < data.length; index += 1) {
    i = (i + 1) % 256;
    j = (j + (state[i] ?? 0)) % 256;
    [state[i], state[j]] = [state[j] ?? 0, state[i] ?? 0];
    out[index] = (data[index] ?? 0) ^ (state[((state[i] ?? 0) + (state[j] ?? 0)) % 256] ?? 0);
  }
  return out;
}

const md5 = (...parts: Buffer[]) => createHash("md5").update(Buffer.concat(parts)).digest();
const padded = (password: string) => Buffer.concat([Buffer.from(password, "latin1"), PDF_PADDING]).subarray(0, 32);

function pdf(name: string, encryption: { user: string; owner: string } | null): Buffer {
  const id = md5(Buffer.from(name));
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>",
  ];
  let encryptEntry = "";
  if (encryption) {
    const permissions = Buffer.alloc(4);
    permissions.writeInt32LE(-44);
    const owner = rc4(md5(padded(encryption.owner)).subarray(0, 5), padded(encryption.user));
    const key = md5(padded(encryption.user), owner, permissions, id).subarray(0, 5);
    const user = rc4(key, PDF_PADDING);
    objects.push(`<< /Filter /Standard /V 1 /R 2 /O <${owner.toString("hex")}> /U <${user.toString("hex")}> /P -44 >>`);
    encryptEntry = " /Encrypt 4 0 R";
  }
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(body, "latin1"));
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(body, "latin1");
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /ID [<${id.toString("hex")}> <${id.toString("hex")}>]${encryptEntry} >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

const FILES = [
  { name: "locked.pdf", bytes: pdf("locked.pdf", { user: "secret", owner: "owner" }), locked: true },
  { name: "owner-only.pdf", bytes: pdf("owner-only.pdf", { user: "", owner: "owner" }), locked: false },
  { name: "plain.pdf", bytes: pdf("plain.pdf", null), locked: false },
];
const NOTE = "this PDF needs a password";

const report: { checks: Array<{ name: string; passed: boolean }>; passed: boolean; error?: string } = {
  checks: [],
  passed: false,
};

function check(name: string, condition: boolean): void {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, name);
}

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function prompts(): Array<{ sessionId: string; text: string }> {
  try {
    return readFileSync(logPath, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

function lineFor(text: string, name: string, prefix: string): string {
  return text.split("\n").find((line) => line.startsWith(`${prefix}${name}`)) ?? "";
}

async function buildWorker(): Promise<string> {
  const outfile = join(OUT, "pdf-password-worker.mjs");
  await build({
    entryPoints: [join(ROOT, "src/backend/agent/pdf-password-worker.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile,
    logLevel: "silent",
  });
  return outfile;
}

mkdirSync(OUT, { recursive: true });
await mkdir(join(install, "1.5.4", "bin"), { recursive: true });
await writeFile(fakeAgy, FAKE_AGY, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "antigravity",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "antigravity"),
  pdfPasswordWorkerPath: await buildWorker(),
});

const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

async function send(
  agentId: string,
  input: { text: string; attachmentDraftIds?: string[]; replyToMessageId?: string },
) {
  const before = prompts().length;
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, ...input }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${input.text}: the message has a delivery`);
  await waitFor(`${input.text}: the queue to be idle`, () => {
    const status = mailbox.getDelivery(deliveryId)?.delivery.status;
    return (status === "completed" || status === "failed") && idle(agentId);
  });
  return {
    status: mailbox.getDelivery(deliveryId)?.delivery.status,
    prompts: prompts().slice(before),
  };
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Locked PDF",
      description: "Checks the note for a PDF that needs a password.",
      avatarSeed: "locked-pdf",
      avatarHue: null,
      provider: "antigravity",
      model: "gemini-flash",
      initialMessage: "Remember the word PELICAN.",
    }),
  );
  await waitFor("the first turn", () => idle(agent.id));

  const drafts = await runCauseEffect(
    mailbox.prepareImportedAttachments(
      [],
      FILES.map(({ name, bytes }) => ({ name, mimeType: "application/pdf", bytes: new Uint8Array(bytes) })),
    ),
  );
  const attached = await send(agent.id, {
    text: "Read these files.",
    attachmentDraftIds: drafts.map((draft) => draft.id),
  });
  check("The message with the PDFs answers.", attached.status === "completed");
  const prompt = attached.prompts.at(-1)?.text ?? "";
  for (const file of FILES) {
    const line = lineFor(prompt, file.name, "- ");
    check(`${file.name} is in the attached files list.`, line.length > 0);
    check(
      `${file.name} ${file.locked ? "has" : "has no"} password note in the prompt.`,
      line.includes(NOTE) === file.locked,
    );
  }

  const conversation = await runCauseEffect(agents.readConversation(agent.id));
  const shared = conversation.messages.find((message) => message.attachments?.length === FILES.length);
  check("The chat shows the message with the PDFs.", shared !== undefined);
  const reply = await send(agent.id, { text: "What about the first file?", replyToMessageId: shared?.id ?? "" });
  const quoted = reply.prompts.at(-1)?.text ?? "";
  for (const file of FILES) {
    const line = lineFor(quoted, file.name, "[attachment: ");
    check(`${file.name} is in the quoted message.`, line.length > 0);
    check(
      `${file.name} ${file.locked ? "has" : "has no"} password note in the quoted message.`,
      line.includes(NOTE) === file.locked,
    );
  }

  const refused = await send(agent.id, { text: "MEDIA refusal in this session." });
  check("The refused message runs again on a new session and answers.", refused.status === "completed");
  check("The refused message ran two times.", refused.prompts.length === 2);
  const handoff = refused.prompts[1]?.text ?? "";
  check("The new session gets the chat history.", handoff.includes("PELICAN"));
  for (const file of FILES) {
    const line = lineFor(handoff, file.name, "[attachment: ");
    check(`${file.name} is in the handoff history.`, line.length > 0);
    check(
      `${file.name} ${file.locked ? "has" : "has no"} password note in the handoff history.`,
      line.includes(NOTE) === file.locked,
    );
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
