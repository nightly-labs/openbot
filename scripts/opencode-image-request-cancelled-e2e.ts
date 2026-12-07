import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createServer as createTcpServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { CustomProviderConfig } from "../src/backend/opencode-config";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-image-request-cancelled-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-image-cancelled-"));
const userData = join(root, "user-data");
const PROVIDER_ID = "hooshang";
const MODEL_ID = "ag/gemini-4-hydrogen-medium";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);
const BREAK = "BREAK";

for (const [name, folder] of [
  ["HOME", "home"],
  ["XDG_CONFIG_HOME", "config"],
  ["XDG_DATA_HOME", "data"],
  ["XDG_STATE_HOME", "state"],
  ["XDG_CACHE_HOME", "cache"],
] as const) {
  process.env[name] = join(root, folder);
  mkdirSync(join(root, folder), { recursive: true });
}

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { resolveOpencodeCli } = await import("../src/backend/cli");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { getArray, getString, isRecord } = await import("../src/backend/protocol");

type Refusal = "empty" | "html" | "cancelled";

interface EndpointRequest {
  images: number;
  userText: string;
  answered: number;
}

interface Step {
  text: string;
  refusal: Refusal | null;
  status: string;
  error: string | null;
  requests: EndpointRequest[];
}

interface Report {
  passed: boolean;
  openCodeVersion?: string;
  steps: Step[];
  error?: string;
}

const report: Report = { passed: false, steps: [] };
const requests: EndpointRequest[] = [];
let refusal: Refusal = "empty";

function chunk(model: string, content: string | null): string {
  const choice = content
    ? { index: 0, delta: { role: "assistant", content }, finish_reason: null }
    : { index: 0, delta: {}, finish_reason: "stop" };
  return `data: ${JSON.stringify({ id: "e2e", object: "chat.completion.chunk", created: 0, model, choices: [choice] })}\n\n`;
}

function refuse(response: ServerResponse): void {
  if (refusal === "cancelled") {
    response.writeHead(499, { "content-type": "application/json" });
    response.end(
      JSON.stringify({ error: { code: 499, message: "The operation was cancelled.", status: "CANCELLED" } }),
    );
    return;
  }
  if (refusal === "html") {
    response.writeHead(499, { "content-type": "text/html" });
    response.end("<html><body>499 Client Closed Request</body></html>");
    return;
  }
  response.writeHead(499);
  response.end();
}

const server = createServer((request: IncomingMessage, response: ServerResponse) => {
  void (async () => {
    const chunks: Buffer[] = [];
    for await (const part of request) chunks.push(Buffer.from(part));
    const body = Buffer.concat(chunks).toString("utf8");
    if ((request.url ?? "").startsWith("/api/")) {
      response.writeHead(404);
      response.end();
      return;
    }
    const value = body ? JSON.parse(body) : null;
    const messages = getArray(value, "messages");
    const images = messages
      .flatMap((message) => getArray(message, "content"))
      .filter((part) => getString(part, "type") === "image_url").length;
    const last = messages.at(-1);
    const userText =
      isRecord(last) && typeof last.content === "string"
        ? last.content
        : getArray(last, "content")
            .map((part) => getString(part, "text") ?? "")
            .join("");
    const refused = images > 0 || userText.includes(BREAK);
    requests.push({ images, userText: userText.slice(-200), answered: refused ? 499 : 200 });
    if (refused) {
      refuse(response);
      return;
    }
    const model = getString(value, "model") ?? MODEL_ID;
    response.writeHead(200, { "content-type": "text/event-stream" });
    response.write(chunk(model, "Done."));
    response.write(chunk(model, null));
    response.end("data: [DONE]\n\n");
  })().catch((error: unknown) => {
    response.writeHead(500);
    response.end(String(error));
  });
});

async function freePort(): Promise<number> {
  const probe = createTcpServer();
  await new Promise<void>((listening) => probe.listen(0, "127.0.0.1", listening));
  const address = probe.address();
  await new Promise<void>((closed) => probe.close(() => closed()));
  if (!address || typeof address === "string") throw new Error("The port probe has no port.");
  return address.port;
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 120_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 50));
  }
}

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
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

await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
const address = server.address();
if (!address || typeof address === "string") throw new Error("The fake endpoint has no port.");
const endpoint: CustomProviderConfig = {
  id: PROVIDER_ID,
  name: "Hooshang",
  baseUrl: `http://127.0.0.1:${address.port}/v1`,
  apiKey: null,
  headers: [],
  models: [{ id: MODEL_ID, name: MODEL_ID }],
};
const cli = await runCauseEffect(resolveOpencodeCli({ bundledExecutable: process.env.OPENCODE_CLI }));
report.openCodeVersion = cli.version;
process.env.OPENBOT_OPENCODE_PATH = cli.executable;
await promisify(execFile)(cli.executable, ["service", "set", "port", String(await freePort())], { env: process.env });

const image = join(root, "photo.png");
await writeFile(image, PNG);
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, join(root, "home"), database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "opencode",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
  credentials: { apiKey: () => null, customProviders: () => [endpoint], mcpServers: () => [] },
});

const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

async function send(agentId: string, text: string, withImage: boolean): Promise<Step> {
  const before = requests.length;
  const attachments = withImage ? await runCauseEffect(mailbox.prepareAttachments([image])) : [];
  const receipt = await runCauseEffect(
    agents.sendMessage({ agentId, text, attachmentDraftIds: attachments.map((attachment) => attachment.id) }),
  );
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${text}: the message has a delivery`);
  await waitFor(`${text}: the queue to be idle`, () => {
    const status = mailbox.getDelivery(deliveryId)?.delivery.status;
    return (status === "completed" || status === "failed" || status === "interrupted") && idle(agentId);
  });
  const delivery = mailbox.getDelivery(deliveryId)?.delivery;
  const step: Step = {
    text,
    refusal: withImage ? refusal : null,
    status: delivery?.status ?? "missing",
    error: delivery?.error ?? null,
    requests: requests.slice(before),
  };
  report.steps.push(step);
  return step;
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Image refusal",
      description: "Checks a custom provider that stops a request with an image.",
      avatarSeed: "image-refusal",
      avatarHue: null,
      provider: "opencode",
      model: `${PROVIDER_ID}/${MODEL_ID}`,
      initialMessage: "Remember the word PELICAN.",
    }),
  );
  await waitFor("the first turn", () => requests.length > 0 && idle(agent.id));

  const notice = sourceText("error.provider.opencodeImageRequestCancelled");
  for (const next of ["empty", "html", "cancelled"] as const) {
    refusal = next;
    const refused = await send(agent.id, `What is in this image? (${next})`, true);
    assert.equal(refused.status, "failed", `${next}: the message with the image fails.`);
    assert.equal(refused.error, notice, `${next}: the chat shows the plain notice, not the raw error.`);
    assert.equal(
      refused.requests.filter((request) => request.images > 0).length,
      1,
      `${next}: OpenBot does not send the image again for the same message.`,
    );

    const after = await send(agent.id, `Say a word after the ${next} refusal.`, false);
    assert.equal(after.status, "completed", `${next}: the next message answers: ${after.error ?? ""}`);
    assert.ok(after.requests.length > 0, `${next}: the next message reached the endpoint.`);
    assert.ok(
      after.requests.every((request) => request.images === 0),
      `${next}: the next message does not carry the refused image.`,
    );
  }

  const textOnly = await send(agent.id, `${BREAK} this text message.`, false);
  assert.equal(textOnly.status, "failed", "A text message that the endpoint stops fails.");
  assert.notEqual(textOnly.error, notice, "A turn with no image does not show the image notice.");

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  server.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exitCode = report.passed ? 0 : 1;
}
