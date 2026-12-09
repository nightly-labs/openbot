import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, MODEL_SWITCH_ITEM_TYPES } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { THREAD_TITLE_MARKER } from "../src/backend/agent/thread-title";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-quota-failover-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-quota-failover-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const install = join(root, "antigravity");
const fakeAgy = join(install, "1.5.4", "bin", "antigravity");
const logPath = join(root, "agy.jsonl");
const BACKUP = "gemini-flash";
const CONTINUATION =
  "The previous provider stopped after starting this task: it reached its usage limit or failed with an error.";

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
const { providerResetDelayMs } = await import("../src/backend/agent/provider-diagnostics");

const FAKE_AGY = `#!/usr/bin/env node
const fs = require("node:fs");
const NL = String.fromCharCode(10);
if (process.argv[2] === "--version") {
  process.stdout.write("1.5.4" + NL);
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify(entry) + NL);
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const MODELS = ["gemini-quota-a", "gemini-quota-b", "gemini-quota-c", "gemini-quota-d", "gemini-quota-e", "gemini-spent", "gemini-rate", "gemini-rate-b", "gemini-net", "gemini-net-b", "gemini-gone", "gemini-gone-b", "gemini-gone-c", "gemini-gone-d", "gemini-license", "gemini-license-long", "gemini-credits-a", "gemini-credits-b", "gemini-lost", "gemini-reset", "gemini-locked-a", "gemini-locked-b", "gemini-parallel", "gemini-asker", "gemini-reply-a", "gemini-reply-b", "gemini-reply-c", "gemini-reply-q", "gemini-flash", "gemini-refused"];
const servers = new Map();
const models = { availableModels: MODELS.map((modelId) => ({ modelId, name: modelId })) };
const current = new Map();
const setup = (sessionId) => ({ sessionId, models: { ...models, currentModelId: current.get(sessionId) ?? MODELS[0] } });
const update = (sessionId, value) => write({ method: "session/update", params: { sessionId, update: value } });
let sessions = 0;
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new") {
    const sessionId = "agy-" + process.pid + "-" + ++sessions;
    servers.set(sessionId, params.mcpServers ?? []);
    return write({ id: message.id, result: setup(sessionId) });
  }
  if (message.method === "session/resume" || message.method === "session/load") {
    servers.set(params.sessionId, params.mcpServers ?? []);
    return write({ id: message.id, result: setup(params.sessionId) });
  }
  if (message.method === "session/set_model") {
    if (params.modelId === "gemini-refused" && fs.existsSync(process.env.FAKE_AGY_LOG + ".refuse"))
      return write({ id: message.id, error: { code: -32602, message: "Unknown model ID: gemini-refused" } });
    current.set(params.sessionId, params.modelId);
    return write({ id: message.id, result: {} });
  }
  if (message.method === "session/prompt") {
    const text = params.prompt.map((block) => block.text ?? "").join("");
    if (text.includes(${JSON.stringify(THREAD_TITLE_MARKER)})) {
      update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: '{"title":"Work"}' } });
      return write({ id: message.id, result: { stopReason: "end_turn" } });
    }
    if (teammateTurn(message, params, text)) return;
    const model = current.get(params.sessionId) ?? MODELS[0];
    const quota = (model.startsWith("gemini-quota-") || model === "gemini-spent") && text.includes("QUOTA-NOW");
    const rate = model.startsWith("gemini-rate") && text.includes("RATE-NOW");
    const net = model.startsWith("gemini-net") && text.includes("NET-NOW");
    const gone = model.startsWith("gemini-gone") && text.includes("GONE-NOW");
    const license = model === "gemini-license" && text.includes("LICENSE-NOW");
    const licenseLong = model === "gemini-license-long" && text.includes("LICENSE-NOW");
    const credits = model.startsWith("gemini-credits-") && text.includes("CREDITS-NOW");
    const lost = model === "gemini-lost" && text.includes("LOST-NOW");
    const reset = model === "gemini-reset" && text.includes("RESET-NOW");
    const locked = model.startsWith("gemini-locked-") && text.includes("LOCK-NOW");
    log({ model, quota: quota || credits || reset || locked, rate: rate || net || gone || license || licenseLong || lost, text });
    if (licenseLong)
      return write({ id: message.id, error: { code: -32603, message: "Internal error: " + JSON.stringify({ request: "x".repeat(260), error: { code: 403, message: "You do not have a valid license of this product.", status: "PERMISSION_DENIED" } }) } });
    if (lost || reset) {
      if (text.includes("ACT-FIRST"))
        update(params.sessionId, { sessionUpdate: "tool_call", toolCallId: "read-" + Date.now(), title: "Read notes.txt", kind: "read", status: "completed", rawInput: { path: "notes.txt" } });
      const failure = lost
        ? "\u26A0 Agent execution error: agent executor error: Error 404, Message: Requested entity was not found., Status: NOT_FOUND, Details: []"
        : "\u26A0 Agent execution error: agent executor error: Error 429, Message: Quota exhausted for this model., Status: RESOURCE_EXHAUSTED, Details: [map[@type:type.googleapis.com/google.rpc.RetryInfo retryDelay:42s] map[@type:type.googleapis.com/google.rpc.ErrorInfo domain:cloudcode-pa.googleapis.com metadata:map[model:gemini-reset quotaResetDelay:1h0m0s] reason:QUOTA_EXHAUSTED]]";
      update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: NL + failure } });
      return write({ id: message.id, result: { stopReason: "end_turn" } });
    }
    if (locked) {
      const lock = "Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 89h21m";
      const failure = model === "gemini-locked-a" ? "\u26A0 Usage Limit Reached" + NL + NL + lock : "\u26A0 Agent execution error: " + lock;
      update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: NL + failure } });
      return write({ id: message.id, result: { stopReason: "end_turn" } });
    }
    if (credits) {
      if (text.includes("ACT-FIRST"))
        update(params.sessionId, { sessionUpdate: "tool_call", toolCallId: "read-" + Date.now(), title: "Read notes.txt", kind: "read", status: "completed", rawInput: { path: "notes.txt" } });
      update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: NL + "\u26A0 Your AI credits balance is too low to continue." } });
      return write({ id: message.id, result: { stopReason: "end_turn" } });
    }
    if (net || gone || license) {
      const failure = license
        ? "\u26A0 Agent execution error: agent executor error: Error 403, Message: You do not have a valid license of this product., Status: PERMISSION_DENIED, Details: []"
        : net
        ? "\u26A0 Agent execution terminated due to error: Post https://cloudcode-pa.googleapis.com/v1internal:streamGenerateContent: read tcp 192.0.2.5:5555->198.51.100.1:443: read: connection reset by peer"
        : model === "gemini-gone"
          ? "\u26A0 Unknown model ID: " + model
          : model === "gemini-gone-c"
            ? "\u26A0 Agent execution error: request failed with code 410 Gone"
            : model === "gemini-gone-d"
              ? "\u26A0 The model " + model + " has been retired"
              : "\u26A0 Model " + model + " is unavailable for this account";
      update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: NL + failure } });
      return write({ id: message.id, result: { stopReason: "end_turn" } });
    }
    if (rate) {
      if (text.includes("ACT-FIRST"))
        update(params.sessionId, { sessionUpdate: "tool_call", toolCallId: "read-" + Date.now(), title: "Read notes.txt", kind: "read", status: "completed", rawInput: { path: "notes.txt" } });
      update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: NL + "\u26A0 Agent execution error: request failed with code 429" } });
      return write({ id: message.id, result: { stopReason: "end_turn" } });
    }
    const gate = model === "gemini-parallel" ? /GATE-[A-Z]+/.exec(text)?.[0] : undefined;
    if (gate) {
      update(params.sessionId, { sessionUpdate: "tool_call", toolCallId: "read-" + gate, title: "Read notes.txt", kind: "read", status: "completed", rawInput: { path: "notes.txt" } });
      const timer = setInterval(() => {
        if (!fs.existsSync(process.env.FAKE_AGY_LOG + "." + gate)) return;
        clearInterval(timer);
        update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: NL + "\u26A0 Usage Limit Reached" + NL + NL + "You have reached your current quota for this period. Your limit will reset in 6 days, 22 hours." } });
        write({ id: message.id, result: { stopReason: "end_turn" } });
      }, 25);
      return;
    }
    if (quota) {
      if (text.includes("ACT-FIRST") && model !== "gemini-spent")
        update(params.sessionId, { sessionUpdate: "tool_call", toolCallId: "read-" + Date.now(), title: "Read notes.txt", kind: "read", status: "completed", rawInput: { path: "notes.txt" } });
      update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: NL + "\u26A0 Usage Limit Reached" + NL + NL + "You have reached your current quota for this period. Your limit will reset in 6 days, 22 hours." } });
      return write({ id: message.id, result: { stopReason: "end_turn" } });
    }
    update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
    return write({ id: message.id, result: { stopReason: "end_turn" } });
  }
  write({ id: message.id, result: {} });
}
async function bridge(server, session, body) {
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream" };
  for (const header of server.headers ?? []) headers[header.name] = header.value;
  if (session.id) headers["mcp-session-id"] = session.id;
  const response = await fetch(server.url, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", ...body }) });
  session.id = response.headers.get("mcp-session-id") ?? session.id;
  return response.text();
}
async function sendMessage(sessionId, args) {
  const server = (servers.get(sessionId) ?? []).find((entry) => entry.name === "openbot");
  const session = { id: null };
  await bridge(server, session, { id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "fake-agy", version: "1" } } });
  await bridge(server, session, { method: "notifications/initialized" });
  await bridge(server, session, { id: 2, method: "tools/call", params: { name: "tool_call", arguments: { name: "openbot.send_message", arguments: args } } });
}
const after = (text, prefix) => {
  const start = text.lastIndexOf(prefix);
  if (start < 0) return undefined;
  const from = start + prefix.length;
  return text.slice(from, text.indexOf('"', from));
};
function teammateTurn(message, params, text) {
  const sessionId = params.sessionId;
  const model = current.get(sessionId) ?? MODELS[0];
  const marker = text.lastIndexOf("--- current message ---");
  const latest = marker < 0 ? text : text.slice(marker);
  const done = (answer) => {
    update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: answer } });
    write({ id: message.id, result: { stopReason: "end_turn" } });
  };
  if (model === "gemini-asker" && latest.includes("ASK-TEAMMATE ")) {
    const [, recipient, word] = latest.slice(latest.lastIndexOf("ASK-TEAMMATE ")).split(NL)[0].split(" ");
    log({ model, quota: false, rate: false, text });
    sendMessage(sessionId, { recipientAgentIds: [recipient], text: "PING-NOW " + word, expectsReply: true }).then(() => done("Asked."));
    return true;
  }
  if (!latest.includes("PING-NOW") || !(model.startsWith("gemini-reply-") || model === "gemini-flash")) return false;
  log({ model, quota: false, rate: false, text });
  const sender = after(latest, 'recipientAgentIds ["');
  const replyTo = after(latest, 'replyToMessageId "');
  if (model === "gemini-flash") {
    sendMessage(sessionId, { recipientAgentIds: [sender], text: "BACKUP-REPLY", replyToMessageId: replyTo, expectsReply: false }).then(() => done("Status: done"));
    return true;
  }
  const args = model === "gemini-reply-c"
    ? { recipientAgentIds: [sender], text: "PROGRESS-NOTE", expectsReply: false }
    : { recipientAgentIds: [sender], text: "TEAMMATE-REPLY", replyToMessageId: replyTo, expectsReply: false };
  const callId = "send-" + Date.now();
  const shown = model !== "gemini-reply-b";
  if (shown) update(sessionId, { sessionUpdate: "tool_call", toolCallId: callId, title: "openbot / tool_call", kind: "other", status: "in_progress", rawInput: { name: "openbot.send_message" } });
  sendMessage(sessionId, args).then(() => {
    if (shown) update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: callId, status: "completed", rawOutput: { ok: true } });
    done(model === "gemini-reply-q"
      ? NL + "\u26A0 Usage Limit Reached" + NL + NL + "Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 89h21m"
      : NL + "\u26A0 Agent execution terminated due to error: Post https://cloudcode-pa.googleapis.com/v1internal:streamGenerateContent: read tcp 192.0.2.5:5555->198.51.100.1:443: read: connection reset by peer");
  });
  return true;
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

interface Prompt {
  model: string;
  quota: boolean;
  rate: boolean;
  text: string;
}

interface CaseReport {
  name: string;
  status: string;
  model: string | undefined;
  prompts: { model: string; quota: boolean; rate: boolean; continuation: boolean; workSteps: boolean }[];
  errors: number;
  passed: boolean;
}

const report: { cases: CaseReport[]; passed: boolean; error?: string } = { cases: [], passed: false };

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

function holdClock() {
  const realSetTimeout = globalThis.setTimeout;
  const realClearTimeout = globalThis.clearTimeout;
  const realNow = Date.now;
  let offset = 0;
  const runs = new Map<object, { due: number; run: () => void }>();
  Date.now = () => realNow() + offset;
  Object.assign(globalThis, {
    setTimeout: (run: (...args: unknown[]) => void, ms?: number, ...args: unknown[]) => {
      if (ms === undefined || ms < 60_000) return realSetTimeout(run, ms, ...args);
      const timer = { ref: () => timer, unref: () => timer, hasRef: () => false, refresh: () => timer };
      runs.set(timer, { due: Date.now() + ms, run: () => run(...args) });
      return timer;
    },
    clearTimeout: (timer: Parameters<typeof clearTimeout>[0]) => {
      if (!(typeof timer === "object" && timer !== null && runs.delete(timer))) realClearTimeout(timer);
    },
  });
  return {
    advance(ms: number) {
      offset += ms;
      for (const [timer, { due, run }] of [...runs])
        if (due <= Date.now()) {
          runs.delete(timer);
          run();
        }
    },
    restore() {
      Object.assign(globalThis, { setTimeout: realSetTimeout, clearTimeout: realClearTimeout });
      Date.now = realNow;
    },
  };
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function prompts(): Prompt[] {
  let text = "";
  try {
    text = readFileSync(logPath, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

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
});
const events: AgentEvent[] = [];
agents.on("event", (event) => events.push(event));

const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

async function runCase(
  name: string,
  model: string,
  automatic: boolean,
  text: string,
  order: readonly string[] = [BACKUP],
): Promise<CaseReport> {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks a spent Gemini quota.",
      avatarSeed: model,
      avatarHue: null,
      provider: "antigravity",
      model,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}: the first turn`, () => idle(agent.id));
  await runCauseEffect(
    agents.updateAgent({
      agentId: agent.id,
      backupModels: { automatic, order: order.map((backup) => ({ provider: "antigravity", model: backup })) },
    }),
  );
  const since = events.length;
  const before = prompts().length;
  const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${name}: the message has a delivery`);
  const status = await waitFor(`${name}: the message to end`, () => {
    const value = mailbox.getDelivery(deliveryId)?.delivery.status;
    return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
  });
  const result: CaseReport = {
    name,
    status,
    model: store.list().find((candidate) => candidate.id === agent.id)?.model,
    prompts: prompts()
      .slice(before)
      .map((prompt) => ({
        model: prompt.model,
        quota: prompt.quota,
        rate: prompt.rate,
        continuation: prompt.text.includes(CONTINUATION),
        workSteps: prompt.text.includes("Read notes.txt"),
      })),
    errors: events.slice(since).filter((event) => event.type === "error" && event.agentId === agent.id).length,
    passed: false,
  };
  report.cases.push(result);
  assert.equal(status, "completed", `${name}: ${mailbox.getDelivery(deliveryId)?.delivery.error ?? status}`);
  assert.equal(result.model, BACKUP, `${name}: the agent is on the backup model`);
  assert.equal(result.errors, 0, `${name}: no error shows`);
  return result;
}

try {
  await runCauseEffect(agents.initialize());

  const before = await runCase("quota before work", "gemini-quota-a", true, "QUOTA-NOW");
  assert.deepEqual(
    before.prompts.map((prompt) => [prompt.model, prompt.continuation]),
    [
      ["gemini-quota-a", false],
      [BACKUP, false],
    ],
    "The message runs again on the backup, as a new message.",
  );
  before.passed = true;

  for (const [name, model, automatic] of [
    ["quota after work, switch without asking", "gemini-quota-b", true],
    ["quota after work, ask before switching", "gemini-quota-c", false],
  ] as const) {
    const after = await runCase(name, model, automatic, "ACT-FIRST QUOTA-NOW");
    assert.deepEqual(
      after.prompts.map((prompt) => [prompt.model, prompt.continuation]),
      [
        [model, false],
        [BACKUP, true],
      ],
      `${name}: the backup continues the started work.`,
    );
    after.passed = true;
  }

  const chained = await runCase(
    "quota after work, first backup spent too, ask before switching",
    "gemini-quota-d",
    false,
    "ACT-FIRST QUOTA-NOW",
    ["gemini-spent", BACKUP],
  );
  assert.deepEqual(
    chained.prompts.map((prompt) => [prompt.model, prompt.continuation, prompt.workSteps]),
    [
      ["gemini-quota-d", false, false],
      ["gemini-spent", true, true],
      [BACKUP, true, true],
    ],
    "The next backup continues the work that the first provider started.",
  );
  chained.passed = true;

  const rate = await runCase("rate limit before work", "gemini-rate", true, "RATE-NOW");
  assert.deepEqual(
    rate.prompts.map((prompt) => [prompt.model, prompt.continuation]),
    [
      ["gemini-rate", false],
      [BACKUP, false],
    ],
    "The message runs again on the backup after a rate limit.",
  );
  rate.passed = true;

  const rateAfter = await runCase(
    "rate limit after work, switch without asking",
    "gemini-rate-b",
    true,
    "ACT-FIRST RATE-NOW",
  );
  assert.deepEqual(
    rateAfter.prompts.map((prompt) => [prompt.model, prompt.continuation, prompt.workSteps]),
    [
      ["gemini-rate-b", false, false],
      [BACKUP, true, true],
    ],
    "The backup continues the work that a rate limit stopped.",
  );
  rateAfter.passed = true;

  const lostAfter = await runCase("404 after work", "gemini-lost", true, "ACT-FIRST LOST-NOW");
  assert.deepEqual(
    lostAfter.prompts.map((prompt) => [prompt.model, prompt.continuation, prompt.workSteps]),
    [
      ["gemini-lost", false, false],
      [BACKUP, true, true],
    ],
    "The backup continues the work that a 404 after the first answer stopped.",
  );
  lostAfter.passed = true;

  {
    const name = "quota with a Google reset delay, no backup";
    const agent = await runCauseEffect(
      agents.createAgent({
        name,
        description: "Checks a Google reset delay.",
        avatarSeed: "gemini-reset",
        avatarHue: null,
        provider: "antigravity",
        model: "gemini-reset",
        initialMessage: "Hello.",
      }),
    );
    await waitFor(`${name}: the first turn`, () => idle(agent.id));
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "RESET-NOW" }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId, `${name}: the message has a delivery`);
    const error = await waitFor(`${name}: the error`, () => mailbox.getDelivery(deliveryId)?.delivery.error);
    const resetDelayMs = providerResetDelayMs(error);
    report.cases.push({
      name,
      status: mailbox.getDelivery(deliveryId)?.delivery.status ?? "unknown",
      model: "gemini-reset",
      prompts: [],
      errors: 0,
      passed: resetDelayMs === 3_600_000,
    });
    assert.ok(error.includes("quotaResetDelay:1h0m0s"), `${name}: the error keeps Google's reset delay: ${error}`);
    assert.equal(resetDelayMs, 3_600_000, `${name}: the hold uses quotaResetDelay, not retryDelay`);
  }

  const locked = await runCase(
    "Google plan lock before work, switch without asking",
    "gemini-locked-a",
    true,
    "LOCK-NOW",
  );
  assert.deepEqual(
    locked.prompts.map((prompt) => [prompt.model, prompt.continuation]),
    [
      ["gemini-locked-a", false],
      [BACKUP, false],
    ],
    "The message runs again on the backup after Google locks the plan.",
  );
  locked.passed = true;

  {
    const name = "Google plan lock, no backup";
    const lockMs = (89 * 60 + 21) * 60_000;
    const agent = await runCauseEffect(
      agents.createAgent({
        name,
        description: "Checks a Google plan lock.",
        avatarSeed: "gemini-locked-b",
        avatarHue: null,
        provider: "antigravity",
        model: "gemini-locked-b",
        initialMessage: "Hello.",
      }),
    );
    await waitFor(`${name}: the first turn`, () => idle(agent.id));
    const since = events.length;
    const before = prompts().length;
    const sentAt = Date.now();
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "LOCK-NOW" }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId, `${name}: the message has a delivery`);
    const limit = await waitFor(
      `${name}: the limit to hold the message`,
      () =>
        mailbox.getDelivery(deliveryId)?.delivery.status === "queued" &&
        prompts().length > before &&
        agents.getRuntimeSnapshot().usageLimits?.find((entry) => entry.agentId === agent.id),
    );
    const result: CaseReport = {
      name,
      status: "queued",
      model: store.list().find((candidate) => candidate.id === agent.id)?.model,
      prompts: prompts()
        .slice(before)
        .map((prompt) => ({
          model: prompt.model,
          quota: prompt.quota,
          rate: prompt.rate,
          continuation: prompt.text.includes(CONTINUATION),
          workSteps: prompt.text.includes("Read notes.txt"),
        })),
      errors: events.slice(since).filter((event) => event.type === "error" && event.agentId === agent.id).length,
      passed: false,
    };
    report.cases.push(result);
    assert.deepEqual(
      result.prompts.map((prompt) => prompt.model),
      ["gemini-locked-b"],
      `${name}: the message runs once`,
    );
    assert.ok(limit.resetsAt !== null, `${name}: the limit has a reset time`);
    assert.ok(
      Math.abs(limit.resetsAt * 1_000 - sentAt - lockMs) < 120_000,
      `${name}: the limit resets in 89 h 21 min, not in ${limit.resetsAt * 1_000 - sentAt} ms`,
    );
    assert.equal(result.errors, 0, `${name}: work that waits for the reset shows no error`);
    await runCauseEffect(agents.cancelQueuedMessage(agent.id, deliveryId));
    result.passed = true;
  }

  for (const [name, model, text] of [
    ["dropped connection before work", "gemini-net", "NET-NOW"],
    ["unknown model before work", "gemini-gone", "GONE-NOW"],
    ["unavailable model before work", "gemini-gone-b", "GONE-NOW"],
    ["410 Gone model before work", "gemini-gone-c", "GONE-NOW"],
    ["retired model before work", "gemini-gone-d", "GONE-NOW"],
  ] as const) {
    const moved = await runCase(name, model, true, text);
    assert.deepEqual(
      moved.prompts.map((prompt) => [prompt.model, prompt.continuation]),
      [
        [model, false],
        [BACKUP, false],
      ],
      `${name}: the message runs again on the backup.`,
    );
    moved.passed = true;
  }

  const license = await runCase("license refusal before work", "gemini-license", true, "LICENSE-NOW");
  assert.deepEqual(
    license.prompts.map((prompt) => [prompt.model, prompt.continuation]),
    [
      ["gemini-license", false],
      [BACKUP, false],
    ],
    "license refusal before work: the message runs again on the backup.",
  );
  const unlicensed = store.list().find((candidate) => candidate.name === license.name);
  assert.ok(unlicensed, "license refusal before work: the agent exists");
  assert.equal(
    unlicensed.usageLimitReturn ?? null,
    null,
    "license refusal before work: the agent does not go back by itself to a model that Google does not license.",
  );
  const modelName = (model: string) =>
    agents.listModels().find((option) => option.provider === "antigravity" && option.id === model)?.name ?? model;
  const licenseNotes = (await runCauseEffect(agents.readConversation(unlicensed.id))).messages
    .filter((message) => message.itemType === MODEL_SWITCH_ITEM_TYPES["provider-error"])
    .map((message) => message.text);
  assert.deepEqual(
    licenseNotes,
    [
      sourceText("status.agent.modelSwitchedForNoLicense", {
        previous: modelName("gemini-license"),
        model: modelName(BACKUP),
      }),
    ],
    "license refusal before work: the note names the refused model, the backup, and what to do.",
  );
  await runCauseEffect(agents.updateAgent({ agentId: unlicensed.id, model: "gemini-license" }));
  const beforeRetry = prompts().length;
  const retry = await runCauseEffect(agents.sendMessage({ agentId: unlicensed.id, text: "LICENSE-NOW" }));
  const retryId = retry.deliveries[0]?.id;
  assert.ok(retryId, "license refusal, chosen again: the message has a delivery");
  const retryStatus = await waitFor("license refusal, chosen again: the message to end", () => {
    const value = mailbox.getDelivery(retryId)?.delivery.status;
    return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
  });
  assert.equal(retryStatus, "completed", "license refusal, chosen again: the backup completes the message");
  assert.equal(
    store.list().find((candidate) => candidate.id === unlicensed.id)?.model,
    BACKUP,
    "license refusal, chosen again: the agent is on the backup model",
  );
  assert.deepEqual(
    prompts()
      .slice(beforeRetry)
      .map((prompt) => prompt.model),
    ["gemini-license", BACKUP],
    "license refusal, chosen again: the agent tries the chosen model once, then moves to the backup.",
  );
  license.passed = true;

  const longLicense = await runCase("long license refusal before work", "gemini-license-long", true, "LICENSE-NOW");
  assert.deepEqual(
    longLicense.prompts.map((prompt) => [prompt.model, prompt.continuation]),
    [
      ["gemini-license-long", false],
      [BACKUP, false],
    ],
    "long license refusal before work: the message runs again on the backup.",
  );
  assert.equal(
    store.list().find((candidate) => candidate.name === longLicense.name)?.usageLimitReturn ?? null,
    null,
    "long license refusal before work: a refusal after a long error text also keeps the agent on the backup.",
  );
  longLicense.passed = true;

  for (const [name, model, automatic, text, continuation] of [
    ["spent credits balance before work", "gemini-credits-a", true, "CREDITS-NOW", false],
    [
      "spent credits balance after work, ask before switching",
      "gemini-credits-b",
      false,
      "ACT-FIRST CREDITS-NOW",
      true,
    ],
  ] as const) {
    const credits = await runCase(name, model, automatic, text);
    assert.deepEqual(
      credits.prompts.map((prompt) => [prompt.model, prompt.continuation]),
      [
        [model, false],
        [BACKUP, continuation],
      ],
      `${name}: the message moves to the backup.`,
    );
    credits.passed = true;
  }

  const channelCase: CaseReport = {
    name: "quota on a channel task, switch without asking",
    status: "",
    model: undefined,
    prompts: [],
    errors: 0,
    passed: false,
  };
  report.cases.push(channelCase);
  const member = await runCauseEffect(
    agents.createAgent({
      name: channelCase.name,
      description: "Checks a spent Gemini quota.",
      avatarSeed: "gemini-quota-e",
      avatarHue: null,
      provider: "antigravity",
      model: "gemini-quota-e",
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${channelCase.name}: the first turn`, () => idle(member.id));
  await runCauseEffect(
    agents.updateAgent({
      agentId: member.id,
      backupModels: { automatic: true, order: [{ provider: "antigravity", model: BACKUP }] },
    }),
  );
  const channelId = randomUUID();
  const actor = { id: "local", name: "Alex" };
  await runCauseEffect(
    agents.channels.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: {
          name: "Quota",
          title: "",
          instructions: "Finish the assigned work.",
          members: [{ agentId: member.id }],
          leadAgentId: member.id,
        },
      },
      actor,
    ),
  );
  const channelBefore = prompts().length;
  const ended = new Set<string>();
  for (const text of ["QUOTA-NOW first", "QUOTA-NOW second"]) {
    await runCauseEffect(
      agents.channels.command(
        {
          type: "send",
          operationId: randomUUID(),
          channelId,
          text,
          recipientAgentId: member.id,
          replyToMessageId: null,
          attachmentDraftIds: [],
        },
        actor,
      ),
    );
    const task = await waitFor(`${channelCase.name}: the channel task "${text}" to end`, () =>
      agents.channels.store
        .tasks(channelId)
        .find((item) => !ended.has(item.id) && ["completed", "failed", "paused"].includes(item.state)),
    );
    ended.add(task.id);
    channelCase.status = task.state;
  }
  channelCase.model = store.list().find((candidate) => candidate.id === member.id)?.model;
  channelCase.prompts = prompts()
    .slice(channelBefore)
    .map((prompt) => ({
      model: prompt.model,
      quota: prompt.quota,
      rate: prompt.rate,
      continuation: prompt.text.includes(CONTINUATION),
      workSteps: prompt.text.includes("Read notes.txt"),
    }));
  assert.deepEqual(
    channelCase.prompts.map((prompt) => prompt.model),
    ["gemini-quota-e", BACKUP],
    "The next channel task runs on the backup, not on the spent model.",
  );
  assert.equal(channelCase.status, "completed", `${channelCase.name}: the next channel task completes`);
  assert.equal(channelCase.model, BACKUP, `${channelCase.name}: the agent is on the backup model`);
  channelCase.passed = true;

  const asker = await runCauseEffect(
    agents.createAgent({
      name: "Asker",
      description: "Asks a teammate.",
      avatarSeed: "gemini-asker",
      avatarHue: null,
      provider: "antigravity",
      model: "gemini-asker",
      initialMessage: "Hello.",
    }),
  );
  await waitFor("asker: the first turn", () => idle(asker.id));
  const askTeammate = async (name: string, model: string) => {
    const teammate = await runCauseEffect(
      agents.createAgent({
        name,
        description: "Answers a teammate.",
        avatarSeed: model,
        avatarHue: null,
        provider: "antigravity",
        model,
        initialMessage: "Hello.",
      }),
    );
    await waitFor(`${name}: the first turn`, () => idle(teammate.id));
    await runCauseEffect(
      agents.updateAgent({
        agentId: teammate.id,
        backupModels: { automatic: true, order: [{ provider: "antigravity", model: BACKUP }] },
      }),
    );
    const before = prompts().length;
    await runCauseEffect(agents.sendMessage({ agentId: asker.id, text: `ASK-TEAMMATE ${teammate.id} ${model}` }));
    const request = await waitFor(`${name}: the request`, () =>
      agents
        .listQueue(teammate.id)
        .deliveries.find((delivery) => delivery.sender.kind === "agent" && delivery.sender.agentId === asker.id),
    );
    const status = await waitFor(`${name}: the request to end`, () => {
      const value = mailbox.getDelivery(request.id)?.delivery.status;
      return value === "completed" || value === "failed" ? value : null;
    });
    await waitFor(`${name}: both agents idle`, () => idle(asker.id) && idle(teammate.id));
    const replies = agents
      .listQueue(asker.id)
      .deliveries.filter((delivery) => delivery.sender.kind === "agent" && delivery.sender.agentId === teammate.id)
      .map((delivery) => delivery.text);
    const runs = prompts()
      .slice(before)
      .filter((prompt) => prompt.text.includes("PING-NOW") && prompt.model !== "gemini-asker");
    const result: CaseReport = {
      name,
      status,
      model: store.list().find((candidate) => candidate.id === teammate.id)?.model,
      prompts: runs.map((prompt) => ({
        model: prompt.model,
        quota: false,
        rate: false,
        continuation: prompt.text.includes(CONTINUATION),
        workSteps: prompt.text.includes("PROGRESS-NOTE"),
      })),
      errors: 0,
      passed: false,
    };
    report.cases.push(result);
    return { teammate, result, replies };
  };

  for (const [name, model] of [
    ["teammate replied, then a network error, tool call shown", "gemini-reply-a"],
    ["teammate replied, then a network error, tool call hidden", "gemini-reply-b"],
  ] as const) {
    const { teammate, result, replies } = await askTeammate(name, model);
    assert.deepEqual(replies, ["TEAMMATE-REPLY"], `${name}: the asker gets exactly one reply`);
    assert.deepEqual(
      result.prompts.map((prompt) => prompt.model),
      [model],
      `${name}: the answered request does not run again on the backup`,
    );
    const next = await runCauseEffect(agents.sendMessage({ agentId: teammate.id, text: "Hello again." }));
    const nextId = next.deliveries[0]?.id ?? "";
    await waitFor(
      `${name}: the next message to end`,
      () => mailbox.getDelivery(nextId)?.delivery.status === "completed",
    );
    result.model = store.list().find((candidate) => candidate.id === teammate.id)?.model;
    assert.equal(result.model, BACKUP, `${name}: the next message uses the backup model`);
    result.passed = true;
  }

  const lockedTeammate = await askTeammate("teammate replied, then Google locked the plan", "gemini-reply-q");
  assert.deepEqual(lockedTeammate.replies, ["TEAMMATE-REPLY"], "After a plan lock, the asker gets exactly one reply.");
  assert.deepEqual(
    lockedTeammate.result.prompts.map((prompt) => prompt.model),
    ["gemini-reply-q"],
    "After a plan lock, the answered request does not run again.",
  );
  lockedTeammate.result.passed = true;

  const unanswered = await askTeammate("teammate sent a note but no reply, then a network error", "gemini-reply-c");
  assert.deepEqual(
    unanswered.result.prompts.map((prompt) => [prompt.model, prompt.continuation, prompt.workSteps]),
    [
      ["gemini-reply-c", false, false],
      [BACKUP, true, true],
    ],
    "The backup continues the unanswered request and sees the message that the turn already sent.",
  );
  assert.equal(unanswered.result.status, "completed", "The backup finishes the unanswered request.");
  unanswered.result.passed = true;

  const parallelCase: CaseReport = {
    name: "quota on two chats at once, switch without asking",
    status: "",
    model: undefined,
    prompts: [],
    errors: 0,
    passed: false,
  };
  report.cases.push(parallelCase);
  const parallel = await runCauseEffect(
    agents.createAgent({
      name: parallelCase.name,
      description: "Checks a spent Gemini quota in two chats at once.",
      avatarSeed: "gemini-parallel",
      avatarHue: null,
      provider: "antigravity",
      model: "gemini-parallel",
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${parallelCase.name}: the first turn`, () => idle(parallel.id));
  await runCauseEffect(
    agents.updateAgent({
      agentId: parallel.id,
      backupModels: { automatic: true, order: [{ provider: "antigravity", model: BACKUP }] },
    }),
  );
  const parallelSince = events.length;
  const parallelBefore = prompts().length;
  const googlePrompts = () =>
    prompts()
      .slice(parallelBefore)
      .filter((prompt) => prompt.model === "gemini-parallel").length;
  const mainReceipt = await runCauseEffect(
    agents.sendMessage({ agentId: parallel.id, text: "QUOTA-NOW GATE-MAIN main chat work" }),
  );
  const mainDeliveryId = mainReceipt.deliveries[0]?.id;
  assert.ok(mainDeliveryId, `${parallelCase.name}: the main chat message has a delivery`);
  const parallelTask = await runCauseEffect(
    agents.startTask({ agentId: parallel.id, text: "QUOTA-NOW GATE-TASK task work" }),
  );
  await waitFor(`${parallelCase.name}: both chats run on Google`, () => googlePrompts() >= 2);
  writeFileSync(`${logPath}.GATE-MAIN`, "");
  await waitFor(
    `${parallelCase.name}: the main chat stops while the task runs`,
    () => mailbox.getDelivery(mainDeliveryId)?.delivery.status === "queued" || googlePrompts() > 2,
  );
  writeFileSync(`${logPath}.GATE-TASK`, "");
  const mainStatus = await waitFor(`${parallelCase.name}: the main chat message to end`, () => {
    const value = mailbox.getDelivery(mainDeliveryId)?.delivery.status;
    return value === "completed" || value === "failed" ? value : null;
  });
  const taskOutcome = await waitFor(`${parallelCase.name}: the task to end`, () => {
    const task = agents.listTasks(parallel.id).tasks.find((candidate) => candidate.id === parallelTask.id);
    return task?.activeTurnId === null && task.outcome !== "interrupted" ? task.outcome : null;
  });
  parallelCase.status = `${mainStatus}, task ${taskOutcome}`;
  parallelCase.model = store.list().find((candidate) => candidate.id === parallel.id)?.model;
  parallelCase.errors = events
    .slice(parallelSince)
    .filter((event) => event.type === "error" && event.agentId === parallel.id).length;
  parallelCase.prompts = prompts()
    .slice(parallelBefore)
    .map((prompt) => ({
      model: prompt.model,
      quota: prompt.quota,
      rate: prompt.rate,
      continuation: prompt.text.includes(CONTINUATION),
      workSteps: prompt.text.includes("Read notes.txt"),
    }));
  assert.equal(googlePrompts(), 2, "Each chat runs once on the spent model and does not run there again.");
  assert.equal(mainStatus, "completed", `${parallelCase.name}: the main chat message completes`);
  assert.equal(taskOutcome, "completed", `${parallelCase.name}: the task completes`);
  assert.equal(parallelCase.model, BACKUP, `${parallelCase.name}: the agent is on the backup model`);
  assert.equal(parallelCase.errors, 0, `${parallelCase.name}: no error shows`);
  assert.ok(
    parallelCase.prompts
      .filter((prompt) => prompt.model === BACKUP)
      .every((prompt) => prompt.continuation && prompt.workSteps),
    "The backup continues the work that each chat started.",
  );
  parallelCase.passed = true;

  const agentOf = (agentId: string) => store.list().find((candidate) => candidate.id === agentId);
  const agentNamed = (name: string) => {
    const agent = store.list().find((candidate) => candidate.name === name);
    assert.ok(agent, `${name}: the agent exists`);
    return agent;
  };
  const switchNotes = async (agentId: string, itemType: string) =>
    (await runCauseEffect(agents.readConversation(agentId))).messages
      .filter((message) => message.itemType === itemType)
      .map((message) => message.text);
  const sendAndEnd = async (agentId: string, text: string, label: string) => {
    const receipt = await runCauseEffect(agents.sendMessage({ agentId, text }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId, `${label}: the message has a delivery`);
    return waitFor(`${label}: the message to end`, () => {
      const value = mailbox.getDelivery(deliveryId)?.delivery.status;
      return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
    });
  };
  const refusedName = "model refused at the model change";
  const refusal = `${logPath}.refuse`;
  const clock = holdClock();
  try {
    const dropped = await runCase("dropped connection, back after the hold", "gemini-net-b", true, "NET-NOW");
    const droppedAgent = agentNamed(dropped.name);
    assert.deepEqual(
      dropped.prompts.map((prompt) => prompt.model),
      ["gemini-net-b", BACKUP],
      "dropped connection: the message fails on the own model, then runs on the backup.",
    );

    writeFileSync(refusal, "");
    const refusedAgent = await runCauseEffect(
      agents.createAgent({
        name: refusedName,
        description: "Checks a model that the session does not offer.",
        avatarSeed: "gemini-refused",
        avatarHue: null,
        provider: "antigravity",
        model: "gemini-refused",
        initialMessage: "Hello.",
      }),
    );
    await waitFor(`${refusedName}: the first turn`, () => idle(refusedAgent.id));
    await runCauseEffect(
      agents.updateAgent({
        agentId: refusedAgent.id,
        backupModels: { automatic: true, order: [{ provider: "antigravity", model: BACKUP }] },
      }),
    );
    const since = events.length;
    const before = prompts().length;
    const status = await sendAndEnd(refusedAgent.id, "REFUSED-NOW", refusedName);
    const refused: CaseReport = {
      name: refusedName,
      status,
      model: agentOf(refusedAgent.id)?.model,
      prompts: prompts()
        .slice(before)
        .map((prompt) => ({
          model: prompt.model,
          quota: prompt.quota,
          rate: prompt.rate,
          continuation: prompt.text.includes(CONTINUATION),
          workSteps: prompt.text.includes("Read notes.txt"),
        })),
      errors: events.slice(since).filter((event) => event.type === "error" && event.agentId === refusedAgent.id).length,
      passed: false,
    };
    report.cases.push(refused);
    assert.equal(status, "completed", `${refusedName}: the backup completes the message`);
    assert.deepEqual(
      refused.prompts.map((prompt) => prompt.model),
      [BACKUP],
      `${refusedName}: the message runs on the backup.`,
    );
    assert.equal(refused.errors, 0, `${refusedName}: no error shows`);
    assert.deepEqual(
      await switchNotes(refusedAgent.id, MODEL_SWITCH_ITEM_TYPES["provider-error"]),
      [
        sourceText("status.agent.modelSwitchedForNotOffered", {
          previous: modelName("gemini-refused"),
          model: modelName(BACKUP),
        }),
      ],
      `${refusedName}: the note names the refused model, the backup, and what to do.`,
    );
    assert.equal(
      agentOf(refusedAgent.id)?.usageLimitReturn?.model,
      "gemini-refused",
      `${refusedName}: the agent keeps its own model to go back to after a restart or a sign-in.`,
    );

    await rm(refusal, { force: true });
    clock.advance(11 * 60_000);
    await waitFor(
      "dropped connection: the agent goes back after the hold",
      () => agentOf(droppedAgent.id)?.model === "gemini-net-b",
    );
    assert.deepEqual(
      await switchNotes(droppedAgent.id, MODEL_SWITCH_ITEM_TYPES["provider-error"]),
      [sourceText("status.agent.modelSwitchedForError", { model: modelName(BACKUP) })],
      "dropped connection: the note is the usual provider error note.",
    );
    assert.deepEqual(
      await switchNotes(droppedAgent.id, MODEL_SWITCH_ITEM_TYPES["provider-error-ended"]),
      [sourceText("status.agent.modelReturnedAfterError", { model: modelName("gemini-net-b") })],
      "dropped connection: the agent goes back by itself after the hold.",
    );
    dropped.passed = true;
    assert.equal(
      agentOf(refusedAgent.id)?.model,
      BACKUP,
      `${refusedName}: the agent stays on the backup after the hold.`,
    );

    await runCauseEffect(agents.updateAgent({ agentId: refusedAgent.id, model: "gemini-refused" }));
    const beforeRetry = prompts().length;
    const retryStatus = await sendAndEnd(refusedAgent.id, "REFUSED-AGAIN", `${refusedName}, chosen again`);
    assert.equal(retryStatus, "completed", `${refusedName}, chosen again: the message completes`);
    assert.deepEqual(
      prompts()
        .slice(beforeRetry)
        .map((prompt) => prompt.model),
      ["gemini-refused"],
      `${refusedName}, chosen again: the message runs on the chosen model.`,
    );
    assert.equal(
      agentOf(refusedAgent.id)?.usageLimitReturn ?? null,
      null,
      `${refusedName}, chosen again: nothing is left to go back to.`,
    );
    refused.passed = true;
  } finally {
    clock.restore();
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
