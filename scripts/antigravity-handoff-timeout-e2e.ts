import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-handoff-timeout-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-handoff-timeout-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const install = join(root, "antigravity");
const fakeAgy = join(install, "1.5.4", "bin", "antigravity");
const logPath = join(root, "agy.jsonl");
const controlPath = join(root, "control.json");
const COMPACTION_TIMEOUT_MS = 500;

process.env.HOME = home;
process.env.GEMINI_HOME = join(home, ".gemini");
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
process.env.FAKE_AGY_LOG = logPath;
process.env.FAKE_AGY_CONTROL = controlPath;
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
const log = (entry) => fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify(entry) + NL);
const control = () => {
  try {
    return JSON.parse(fs.readFileSync(process.env.FAKE_AGY_CONTROL, "utf8"));
  } catch {
    return {};
  }
};
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const models = { availableModels: [{ modelId: "gemini-flash", name: "gemini-flash" }], currentModelId: "gemini-flash" };
const update = (sessionId, value) => write({ method: "session/update", params: { sessionId, update: value } });
const prompted = () => {
  try {
    return fs.readFileSync(process.env.FAKE_AGY_LOG, "utf8").includes('"prompt"');
  } catch {
    return false;
  }
};
let held = null;
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, promptCapabilities: { image: true }, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new") {
    if (prompted() && control().failNewSession) {
      log({ event: "new-session-refused" });
      return write({ id: message.id, error: { code: -32603, message: "session/new failed" } });
    }
    if (prompted() && control().hangNewSession) {
      held = message.id;
      log({ event: "new-session-held" });
      return;
    }
    const sessionId = "agy-" + process.pid;
    log({ event: "new-session", sessionId });
    return write({ id: message.id, result: { sessionId, models } });
  }
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: { sessionId: params.sessionId, models } });
  if (message.method === "session/prompt") {
    const text = params.prompt.map((block) => block.text ?? "").join("");
    log({ event: "prompt", sessionId: params.sessionId, text: text.slice(-200), history: text.includes("PELICAN") });
    update(params.sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
    update(params.sessionId, { sessionUpdate: "usage_update", used: control().used ?? 90000, size: 100000 });
    return write({ id: message.id, result: { stopReason: "end_turn" } });
  }
  write({ id: message.id, result: {} });
}
process.on("SIGTERM", () => {
  log({ event: "stopped", pid: String(process.pid) });
  process.exit(0);
});
setInterval(() => {
  if (held === null || !control().releaseNewSession) return;
  const id = held;
  held = null;
  const sessionId = "agy-late-" + process.pid;
  log({ event: "new-session-late", sessionId });
  write({ id, result: { sessionId, models } });
}, 25);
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
`;

interface LogEntry {
  event: string;
  sessionId?: string;
  pid?: string;
  text?: string;
  history?: boolean;
}

const stopped = (sessionId: string) =>
  entries().some((entry) => entry.event === "stopped" && entry.pid === sessionId.split("-").at(-1));

interface Step {
  label: string;
  detail: unknown;
}

const report: {
  compactionTimeoutMs: number;
  steps: Step[];
  provider: LogEntry[];
  passed: boolean;
  error?: string;
} = {
  compactionTimeoutMs: COMPACTION_TIMEOUT_MS,
  steps: [],
  provider: [],
  passed: false,
};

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

function entries(): LogEntry[] {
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
writeFileSync(controlPath, JSON.stringify({ hangNewSession: true }));
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "antigravity",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "antigravity"),
  contextCompactionTimeoutMs: COMPACTION_TIMEOUT_MS,
});

async function send(agentId: string, text: string) {
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text, attachmentDraftIds: [] }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${text}: the message has a delivery`);
  const status = await waitFor(`${text}: the message to end`, () => {
    const value = mailbox.getDelivery(deliveryId)?.delivery.status;
    return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
  });
  const prompt = entries().findLast((entry) => entry.event === "prompt" && entry.text?.includes(text));
  report.steps.push({ label: text, detail: { status, sessionId: prompt?.sessionId, history: prompt?.history } });
  return { status, sessionId: prompt?.sessionId, history: prompt?.history };
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Handoff timeout",
      description: "Checks a compaction handoff that does not finish.",
      avatarSeed: "handoff-timeout",
      avatarHue: null,
      provider: "antigravity",
      model: "gemini-flash",
      initialMessage: "Remember the word PELICAN.",
    }),
  );
  const first = await waitFor("the first turn", () => entries().find((entry) => entry.event === "prompt")?.sessionId);
  await waitFor("the handoff to start a new session that does not answer", () =>
    entries().some((entry) => entry.event === "new-session-held"),
  );
  report.steps.push({ label: "handoff held", detail: { first } });
  const threadId = store.get(agent.id)?.threadId;
  assert.ok(threadId, "The agent has a chat.");
  const active = () => database.activeProviderSession(threadId, "antigravity")?.externalSessionId ?? null;

  const queued = await send(agent.id, "Are you there?");
  assert.equal(queued.status, "completed", "The queued message runs after the compaction time limit.");
  assert.equal(queued.sessionId, first, "The queued message runs on the old session.");
  assert.equal(active(), first, "The old session stays the active session.");

  writeFileSync(controlPath, JSON.stringify({ hangNewSession: true, releaseNewSession: true }));
  const late = await waitFor("the late session to stop", () => {
    const started = entries().find((entry) => entry.event === "new-session-late")?.sessionId;
    return started && stopped(started) ? started : null;
  });
  assert.equal(active(), first, "A late handoff does not replace the old session.");
  assert.ok(
    database.listProviderSessions(threadId).every((session) => session.externalSessionId !== late),
    "A late handoff saves no session.",
  );
  report.steps.push({ label: "late handoff", detail: { late, active: active() } });

  const after = await send(agent.id, "And now?");
  assert.equal(after.status, "completed", "The next message runs.");
  assert.equal(after.sessionId, first, "The next message runs on the old session.");

  writeFileSync(controlPath, JSON.stringify({ used: 96000 }));
  const grown = await send(agent.id, "The chat grows.");
  assert.equal(grown.sessionId, first, "The message that fills the chat runs on the old session.");
  const replacement = await waitFor("a handoff that finishes", () => {
    const value = active();
    return value && value !== first ? value : null;
  });
  writeFileSync(controlPath, JSON.stringify({ used: 10000 }));
  await waitFor("the old session to stop", () => stopped(first));
  const compacted = await send(agent.id, "After the compaction.");
  assert.equal(compacted.status, "completed", "The message after a finished handoff runs.");
  assert.equal(compacted.sessionId, replacement, "The message after a finished handoff runs on the new session.");
  assert.equal(compacted.history, true, "The new session gets the conversation so far.");
  report.steps.push({ label: "finished handoff", detail: { first, replacement } });

  writeFileSync(controlPath, JSON.stringify({ used: 90000, failNewSession: true }));
  const filled = await send(agent.id, "The chat fills again.");
  assert.equal(filled.sessionId, replacement, "The message that fills the chat runs on the current session.");
  await waitFor("the provider to refuse the new session", () =>
    entries().some((entry) => entry.event === "new-session-refused"),
  );
  const refused = await send(agent.id, "Still here?");
  assert.equal(refused.status, "completed", "The message after a refused handoff runs.");
  assert.equal(refused.sessionId, replacement, "A refused handoff keeps the current session.");
  assert.equal(active(), replacement, "A refused handoff does not retire the current session.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  report.provider = entries();
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
  process.exit();
}
