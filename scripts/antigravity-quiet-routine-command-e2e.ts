import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, latestTurnAnswer } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-quiet-routine-command-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-agy-quiet-command-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeAgy = join(root, "antigravity", "1.5.29", "bin", "antigravity");
const eventLog = join(root, "events.jsonl");
const finishDir = join(root, "finish");

process.env.HOME = home;
process.env.GEMINI_HOME = join(home, ".gemini");
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
mkdirSync(home, { recursive: true });
mkdirSync(finishDir, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { readJsonl } = await import("./provider-fakes/host");

const FAKE_AGY = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const NL = String.fromCharCode(10);
const EVENT_LOG = ${JSON.stringify(eventLog)};
const FINISH_DIR = ${JSON.stringify(finishDir)};
if (process.argv[2] === "--version") { process.stdout.write("1.5.29" + NL); process.exit(0); }
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const log = (entry) => fs.appendFileSync(EVENT_LOG, JSON.stringify({ at: Date.now(), ...entry }) + NL);
const models = { availableModels: [{ modelId: "gemini-flash", name: "gemini-flash" }], currentModelId: "gemini-flash" };
const cancelled = new Set();
const servers = new Map();
let sessions = 0;
let commands = 0;
function modeOf(prompt) {
  const text = (prompt ?? []).map((part) => part.text ?? "").join(NL);
  const marks = ["QUIET-CMD", "CMD-ANSWER", "PLAIN"].map((mark) => [mark, text.lastIndexOf(mark)]);
  return marks.sort((a, b) => b[1] - a[1])[0][1] >= 0 ? marks[0][0] : "PLAIN";
}
async function mcp(server, method, id, params) {
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream" };
  for (const header of server.headers ?? []) headers[header.name] = header.value;
  const response = await fetch(server.url, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id, method, params }) });
  return response.text();
}
async function callNoUpdate(sessionId) {
  const server = (servers.get(sessionId) ?? []).find((entry) => entry.type === "http" && entry.name === "openbot");
  if (!server) return "no openbot server";
  await mcp(server, "initialize", 1, { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "fake-agy", version: "1" } });
  return mcp(server, "tools/call", 2, { name: "routine_no_update", arguments: {} });
}
async function prompt(message) {
  const sessionId = message.params.sessionId;
  const mode = modeOf(message.params.prompt);
  const update = (value) => write({ method: "session/update", params: { sessionId, update: value } });
  const say = (text) => update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text } });
  log({ event: "prompt", mode });
  if (mode === "PLAIN") {
    say("Done.");
    return write({ id: message.id, result: { stopReason: "end_turn" } });
  }
  const toolCallId = "command-" + ++commands;
  update({ sessionUpdate: "tool_call", toolCallId, title: "sleep 600", kind: "execute", status: "in_progress", rawInput: { CommandLine: "sleep 600", IsDaemon: false } });
  if (mode === "QUIET-CMD") {
    log({ event: "no-update", answer: await callNoUpdate(sessionId) });
    say("[[no-update]]");
  } else say("I started the job.");
  while (!fs.existsSync(path.join(FINISH_DIR, mode)) && !cancelled.has(sessionId)) {
    log({ event: "progress", mode });
    update({ sessionUpdate: "tool_call_update", toolCallId, status: "in_progress", content: [{ type: "content", content: { type: "text", text: "working" } }] });
    await new Promise((done) => setTimeout(done, 1000));
  }
  if (cancelled.delete(sessionId)) {
    log({ event: "cancelled-prompt", mode });
    return write({ id: message.id, result: { stopReason: "cancelled" } });
  }
  update({ sessionUpdate: "tool_call_update", toolCallId, status: "completed", rawOutput: { output: "finished" } });
  log({ event: "command-done", mode });
  write({ id: message.id, result: { stopReason: "end_turn" } });
}
function handle(message) {
  const params = message.params ?? {};
  if (message.method === "session/cancel") {
    log({ event: "cancel" });
    return cancelled.add(params.sessionId);
  }
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new" || message.method === "session/resume" || message.method === "session/load")
    servers.set(message.method === "session/new" ? "agy-" + process.pid + "-" + (sessions + 1) : params.sessionId, params.mcpServers ?? []);
  if (message.method === "session/new") return write({ id: message.id, result: { sessionId: "agy-" + process.pid + "-" + ++sessions, models } });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: { sessionId: params.sessionId, models } });
  if (message.method === "session/prompt") return void prompt(message);
  if (message.method === "session/list") return write({ id: message.id, result: { sessions: [] } });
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

interface FakeEvent {
  at: number;
  event: string;
  mode?: string;
  answer?: string;
}

async function waitFor<T>(
  label: string,
  read: () => T | null | undefined | false | Promise<T | null | undefined | false>,
  timeoutMs = 20_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 50));
  }
}

const events = () => readJsonl<FakeEvent>(eventLog);

const report: {
  quietRun?: {
    status: string;
    error: string | null;
    noUpdateAnswer: string | null;
    shownAnswer: string | null;
    endedAfterNoUpdateMs: number;
    endedWhileCommandRuns: boolean;
    cancelsWhenTurnEnded: number;
    promptCancelled: boolean;
    queuedMessageStatus: string | undefined;
    nextMessageStatus: string | undefined;
  };
  answeredTurn?: { runningAfterSettleWindow: boolean; statusAfterCommand: string | undefined; cancelsSent: number };
  passed: boolean;
  error?: string;
} = { passed: false };

await mkdir(join(root, "antigravity", "1.5.29", "bin"), { recursive: true });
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
  busyMessageMode: () => "queue",
});
const deliveryStatus = (deliveryId: string) => mailbox.getDelivery(deliveryId)?.delivery.status;
const ended = (deliveryId: string) => ["completed", "failed", "interrupted"].includes(deliveryStatus(deliveryId) ?? "");
const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));
const post = async (agentId: string, text: string) => {
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, "The message has a delivery.");
  return deliveryId;
};
const cancels = async () => (await events()).filter((entry) => entry.event === "cancel").length;
const commandDone = async (mode: string) =>
  (await events()).some((entry) => entry.event === "command-done" && entry.mode === mode);

try {
  await runCauseEffect(agents.initialize());
  const patrol = await runCauseEffect(
    agents.createAgent({
      name: "Patrol",
      description: "Checks a quiet routine run that leaves a command open.",
      avatarSeed: "patrol",
      avatarHue: null,
      provider: "antigravity",
      model: "gemini-flash",
      initialMessage: "PLAIN: start.",
    }),
  );
  await waitFor("the first turn to end", () => idle(patrol.id));
  await runCauseEffect(agents.updateAgent({ agentId: patrol.id, allowAutomation: true }));
  const routine = agents.createRoutine({
    agentId: patrol.id,
    name: "Patrol QUIET-CMD",
    instruction: "Check the sources. Tell me only what is new. QUIET-CMD",
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "09:00" },
    runIn: "chat",
  });
  const started = await runCauseEffect(
    agents.runRoutineFromAutomation({ agentId: patrol.id, routineId: routine.id, payload: "" }),
  );
  const noUpdateAt = await waitFor("the quiet routine to call routine_no_update", () =>
    events().then((entries) => entries.find((entry) => entry.event === "no-update")?.at),
  );
  const queued = await post(patrol.id, "PLAIN: say done.");
  const run = await waitFor(
    "the quiet routine run to end",
    () =>
      agents
        .listRoutineRuns({ agentId: patrol.id, routineId: routine.id })
        .find((entry) => entry.id === started.id && !["queued", "running"].includes(entry.status)),
    120_000,
  );
  const endedAfterNoUpdateMs = Date.now() - noUpdateAt;
  const endedWhileCommandRuns = !(await commandDone("QUIET-CMD"));
  const cancelsWhenTurnEnded = await cancels();
  await waitFor("the queued message", () => ended(queued), 30_000);
  const noUpdateAnswer = (await events()).find((entry) => entry.event === "no-update")?.answer ?? null;
  const turnId = run.deliveryId ? (mailbox.getDelivery(run.deliveryId)?.delivery.turnId ?? null) : null;
  const shownAnswer = turnId
    ? (latestTurnAnswer(store.database.readTurnAssistantMessages(patrol.id, turnId), turnId)?.text ?? null)
    : null;
  const next = await post(patrol.id, "PLAIN: say done again.");
  await waitFor("the next message", () => ended(next) && idle(patrol.id), 30_000);
  const promptCancelled = (await events()).some(
    (entry) => entry.event === "cancelled-prompt" && entry.mode === "QUIET-CMD",
  );
  const quietCancels = await cancels();
  report.quietRun = {
    status: run.status,
    error: run.error ?? null,
    noUpdateAnswer,
    shownAnswer,
    endedAfterNoUpdateMs,
    endedWhileCommandRuns,
    cancelsWhenTurnEnded,
    promptCancelled,
    queuedMessageStatus: deliveryStatus(queued),
    nextMessageStatus: deliveryStatus(next),
  };
  assert.match(noUpdateAnswer ?? "", /quiet/, "routine_no_update answered quiet.");
  assert.equal(run.status, "succeeded", "The quiet routine run succeeds.");
  assert.equal(run.error ?? null, null, "The quiet routine run shows no error.");
  assert.equal(shownAnswer, null, "The quiet routine run shows no answer in the chat.");
  assert.ok(endedWhileCommandRuns, "The quiet routine turn ends while its command is still open.");
  assert.ok(endedAfterNoUpdateMs < 90_000, "The quiet routine turn ends soon after routine_no_update.");
  assert.equal(cancelsWhenTurnEnded, 0, "OpenBot ends the quiet turn without session/cancel.");
  assert.equal(deliveryStatus(queued), "completed", "The queued message runs after the quiet routine turn.");
  assert.equal(deliveryStatus(next), "completed", "A later message completes.");

  const worker = await runCauseEffect(
    agents.createAgent({
      name: "Worker",
      description: "Checks that an answered turn still waits for its command.",
      avatarSeed: "worker",
      avatarHue: null,
      provider: "antigravity",
      model: "gemini-flash",
      initialMessage: "PLAIN: start.",
    }),
  );
  await waitFor("the worker's first turn to end", () => idle(worker.id));
  const answered = await post(worker.id, "CMD-ANSWER: start the job.");
  await waitFor("the answered turn to start its command", () =>
    events().then((entries) => entries.some((entry) => entry.event === "prompt" && entry.mode === "CMD-ANSWER")),
  );
  await waitFor(
    "the answered turn's command to run past the quiet settle window",
    () =>
      events().then(
        (entries) => entries.filter((entry) => entry.event === "progress" && entry.mode === "CMD-ANSWER").length >= 40,
      ),
    90_000,
  );
  const runningAfterSettleWindow = deliveryStatus(answered) === "running";
  await writeFile(join(finishDir, "CMD-ANSWER"), "");
  await waitFor("the answered turn after its command", () => ended(answered), 30_000);
  report.answeredTurn = {
    runningAfterSettleWindow,
    statusAfterCommand: deliveryStatus(answered),
    cancelsSent: (await cancels()) - quietCancels,
  };
  assert.ok(runningAfterSettleWindow, "A turn with a real answer still waits for its command.");
  assert.equal(deliveryStatus(answered), "completed", "The answered turn completes when its command ends.");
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
