import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, MODEL_SWITCH_ITEM_TYPES } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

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
const fakePi = join(root, "pi", "bin", "pi");
process.env.OPENBOT_PI_PATH = fakePi;
process.env.PI_CODING_AGENT_DIR = join(root, "pi", "agent");
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { providerResetDelayMs } = await import("../src/backend/agent/provider-diagnostics");
const { providerLabel } = await import("../src/backend/agent/thread-items");

const FAKE_AGY = `#!/usr/bin/env node
const fs = require("node:fs");
const NL = String.fromCharCode(10);
if (process.argv[2] === "--version") {
  process.stdout.write("1.5.4" + NL);
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify(entry) + NL);
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const MODELS = ["gemini-quota-a", "gemini-quota-b", "gemini-quota-c", "gemini-quota-d", "gemini-quota-e", "gemini-spent", "gemini-rate", "gemini-rate-b", "gemini-net", "gemini-gone", "gemini-gone-b", "gemini-gone-c", "gemini-gone-d", "gemini-license", "gemini-license-long", "gemini-credits-a", "gemini-credits-b", "gemini-lost", "gemini-reset", "gemini-locked-a", "gemini-locked-b", "gemini-internal", "gemini-internal-b", "gemini-internal-c", "gemini-flash"];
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
  if (message.method === "session/new") return write({ id: message.id, result: setup("agy-" + process.pid + "-" + ++sessions) });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: setup(params.sessionId) });
  if (message.method === "session/set_model") {
    current.set(params.sessionId, params.modelId);
    return write({ id: message.id, result: {} });
  }
  if (message.method === "session/prompt") {
    const text = params.prompt.map((block) => block.text ?? "").join("");
    const model = current.get(params.sessionId) ?? MODELS[0];
    const quota = (model.startsWith("gemini-quota-") || model === "gemini-spent") && text.includes("QUOTA-NOW");
    const rate = model.startsWith("gemini-rate") && text.includes("RATE-NOW");
    const net = model === "gemini-net" && text.includes("NET-NOW");
    const gone = model.startsWith("gemini-gone") && text.includes("GONE-NOW");
    const license = model === "gemini-license" && text.includes("LICENSE-NOW");
    const licenseLong = model === "gemini-license-long" && text.includes("LICENSE-NOW");
    const credits = model.startsWith("gemini-credits-") && text.includes("CREDITS-NOW");
    const lost = model === "gemini-lost" && text.includes("LOST-NOW");
    const reset = model === "gemini-reset" && text.includes("RESET-NOW");
    const locked = model.startsWith("gemini-locked-") && text.includes("LOCK-NOW");
    const internal = model.startsWith("gemini-internal") && text.includes("INTERNAL-NOW");
    log({ model, quota: quota || credits || reset || locked, rate: rate || net || gone || license || licenseLong || lost || internal, text });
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
    if (internal) {
      if (text.includes("ACT-FIRST"))
        update(params.sessionId, { sessionUpdate: "tool_call", toolCallId: "read-" + Date.now(), title: "Read notes.txt", kind: "read", status: "completed", rawInput: { path: "notes.txt" } });
      update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: NL + "\u26A0 Agent execution error: agent executor error: Error 500, Message: Internal error encountered., Status: INTERNAL, Details: []" } });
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

const FAKE_PI = `#!/usr/bin/env node
const readline = require("node:readline");
if (process.argv.includes("--version")) {
  process.stdout.write("1.2.0\\n");
  process.exit(0);
}
const lines = readline.createInterface({ input: process.stdin });
lines.on("close", () => process.exit(0));
lines.on("line", (line) => {
  const message = JSON.parse(line);
  if (message.id === undefined) return;
  const data = message.type === "get_available_models" ? { models: [] } : {};
  process.stdout.write(JSON.stringify({ type: "response", id: message.id, command: message.type, success: true, data }) + "\\n");
});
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
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

await mkdir(join(install, "1.5.4", "bin"), { recursive: true });
await writeFile(fakeAgy, FAKE_AGY, { mode: 0o755 });
await mkdir(join(root, "pi", "bin"), { recursive: true });
await mkdir(join(root, "pi", "agent"), { recursive: true });
await writeFile(fakePi, FAKE_PI, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "antigravity",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "antigravity" && provider !== "pi"),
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

  const internalBefore = await runCase("Google 500 before work", "gemini-internal", true, "INTERNAL-NOW");
  assert.deepEqual(
    internalBefore.prompts.map((prompt) => [prompt.model, prompt.continuation]),
    [
      ["gemini-internal", false],
      [BACKUP, false],
    ],
    "Google 500 before work: the message runs again on the backup.",
  );
  internalBefore.passed = true;

  const internalAfter = await runCase("Google 500 after work", "gemini-internal-b", true, "ACT-FIRST INTERNAL-NOW");
  assert.deepEqual(
    internalAfter.prompts.map((prompt) => [prompt.model, prompt.continuation, prompt.workSteps]),
    [
      ["gemini-internal-b", false, false],
      [BACKUP, true, true],
    ],
    "Google 500 after work: the backup continues the started work.",
  );
  internalAfter.passed = true;

  {
    const name = "Google 500, backup provider not signed in";
    const agent = await runCauseEffect(
      agents.createAgent({
        name,
        description: "Checks a backup that is not connected.",
        avatarSeed: "gemini-internal-c",
        avatarHue: null,
        provider: "antigravity",
        model: "gemini-internal-c",
        initialMessage: "Hello.",
      }),
    );
    await waitFor(`${name}: the first turn`, () => idle(agent.id));
    await runCauseEffect(
      agents.updateAgent({
        agentId: agent.id,
        backupModels: { automatic: true, order: [{ provider: "pi", model: "lab/lab-model" }] },
      }),
    );
    await waitFor(
      `${name}: Pi to need a sign-in`,
      () => agents.getStatus().providers?.find((provider) => provider.id === "pi")?.state === "sign-in-required",
      60_000,
    );
    const since = events.length;
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "INTERNAL-NOW" }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId, `${name}: the message has a delivery`);
    const status = await waitFor(`${name}: the message to end`, () => {
      const value = mailbox.getDelivery(deliveryId)?.delivery.status;
      return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
    });
    const shown = await waitFor(`${name}: the error`, () =>
      events
        .slice(since)
        .flatMap((event) => (event.type === "error" && event.agentId === agent.id ? [event.message] : []))
        .at(-1),
    );
    const note = sourceText("error.agent.backupModelNotConnected", {
      detail: "",
      provider: providerLabel("pi"),
    }).trim();
    const result: CaseReport = {
      name,
      status,
      model: store.list().find((candidate) => candidate.id === agent.id)?.model,
      prompts: [],
      errors: 1,
      passed: false,
    };
    report.cases.push(result);
    assert.equal(status, "failed", `${name}: the message fails`);
    assert.equal(result.model, "gemini-internal-c", `${name}: the agent stays on its model`);
    assert.ok(
      shown.endsWith(note) && shown.length > note.length,
      `${name}: the error keeps Google's text and says that the backup provider is not connected: ${shown}`,
    );
    result.passed = true;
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
