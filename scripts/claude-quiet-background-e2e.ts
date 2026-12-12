import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-quiet-background-e2e");
const REPORT = join(OUT, "report.json");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-quiet-background-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const claudeConfig = join(home, ".claude");
const projectsDir = join(claudeConfig, "projects", "stand-in");
const workerIdFile = join(root, "worker-id");
const workerReady = join(root, "worker-ready");
const quietDone = join(root, "quiet-done");
const eventLog = join(root, "events.jsonl");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");
const QUIET_HOLD_MS = 4_000;
const BACKGROUND_END_MS = 2_000;
const QUIET_END_AFTER_WORK_MS = 30_000;
const QUIET_REPEAT_REFUSALS = 3;
const QUIET_LOOP_STOP_MS = 15_000;

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
process.env.CLAUDE_CONFIG_DIR = claudeConfig;
mkdirSync(projectsDir, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const STAND_IN_CLAUDE = `#!${process.execPath}
const fs = require("node:fs");
const { join } = require("node:path");
const { randomUUID } = require("node:crypto");
const args = process.argv.slice(2);
if (args.includes("--version")) {
  process.stdout.write("2.1.331 (Claude Code)\\n");
  process.exit(0);
}
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const sessionId = option("--resume") ?? option("--session-id") ?? randomUUID();
const transcript = join(${JSON.stringify(projectsDir)}, sessionId + ".jsonl");
const log = (entry) => fs.appendFileSync(${JSON.stringify(eventLog)}, JSON.stringify({ pid: process.pid, sessionId, ...entry }) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
let parentUuid = null;
const save = (entry) => {
  fs.appendFileSync(transcript, JSON.stringify({ ...entry, parentUuid, sessionId, timestamp: new Date().toISOString(), isSidechain: false }) + "\\n");
  parentUuid = entry.uuid;
};
const frame = (message) => ({ ...message, parent_tool_use_id: null, session_id: sessionId });
const begin = (message, text) => {
  save({ type: "user", uuid: message.uuid, message: message.message });
  write(frame({ type: "stream_event", uuid: randomUUID(), user_message_uuid: message.uuid, user_message_uuids: [message.uuid],
    event: { type: "message_start", message: { id: "msg_" + message.uuid, type: "message", role: "assistant", content: [] } } }));
  write(frame({ type: "stream_event", uuid: randomUUID(),
    event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } } }));
};
const assistant = (message, content, stopReason) => {
  const uuid = randomUUID();
  const reply = { id: "msg_" + message.uuid + "_" + uuid, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)},
    content, stop_reason: stopReason, usage: { input_tokens: 1, output_tokens: 1 } };
  save({ type: "assistant", uuid, message: reply });
  write(frame({ type: "assistant", uuid, message: reply, user_message_uuid: message.uuid }));
};
const result = (message, fields) => write(frame({ uuid: randomUUID(), duration_ms: 1, duration_api_ms: 1, num_turns: 1,
  total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 }, permission_denials: [],
  user_message_uuid: message.uuid, user_message_uuids: [message.uuid], ...fields, type: "result" }));
const finish = (message, text) => {
  assistant(message, [{ type: "text", text }], "end_turn");
  result(message, { subtype: "success", is_error: false, result: text, terminal_reason: "completed" });
};
const BACKGROUND_TASK = { task_id: "bg-research", run_id: "run-research", task_type: "local_agent",
  subagent_type: "general-purpose", description: "Research" };
let backgroundRuns = false;
let active = null;
const pending = new Map();
let calls = 0;
const callTool = (message, name, input, next) => {
  const requestId = "req_" + name + "_" + ++calls;
  const toolUseId = "toolu_" + name + "_" + calls;
  assistant(message, [{ type: "tool_use", id: toolUseId, name: "mcp__openbot__" + name, input }], "tool_use");
  pending.set(requestId, (response) => {
    if (active !== message) return;
    const outcome = response?.response?.mcp_response?.result;
    log({ event: "tool-result", name, isError: outcome?.isError === true, text: outcome?.content?.[0]?.text ?? "" });
    const toolResult = { role: "user", content: [{ type: "tool_result", tool_use_id: toolUseId, content: "ok" }] };
    const uuid = randomUUID();
    save({ type: "user", uuid, message: toolResult });
    write(frame({ type: "user", uuid, message: toolResult }));
    next();
  });
  write({ type: "control_request", request_id: requestId, request: { subtype: "mcp_message", server_name: "openbot",
    message: { jsonrpc: "2.0", id: calls, method: "tools/call", params: { name, arguments: input } } } });
};
const stopBackground = () => {
  if (!backgroundRuns) return;
  backgroundRuns = false;
  log({ event: "background-stopped" });
  write(frame({ type: "system", subtype: "task_notification", task_id: BACKGROUND_TASK.task_id, status: "stopped",
    summary: "Research", uuid: randomUUID() }));
  write(frame({ type: "system", subtype: "background_tasks_changed", tasks: [], uuid: randomUUID() }));
};
const interrupt = () => {
  log({ event: "interrupt" });
  stopBackground();
  const stopped = active;
  active = null;
  if (!stopped) return;
  write(frame({ type: "user", uuid: randomUUID(), message: { role: "user", content: [{ type: "text", text: "[Request interrupted by user]" }] } }));
  result(stopped, { subtype: "error_during_execution", is_error: true, errors: [], terminal_reason: "aborted_streaming" });
};
const turn = (message) => {
  active = message;
  const text = JSON.stringify(message.message);
  if (text.includes("quiet-worker")) {
    begin(message, "Started.");
    backgroundRuns = true;
    write(frame({ type: "system", subtype: "task_started", ...BACKGROUND_TASK, uuid: randomUUID() }));
    write(frame({ type: "system", subtype: "background_tasks_changed", tasks: [BACKGROUND_TASK], uuid: randomUUID() }));
    finish(message, "Started.");
    active = null;
    fs.writeFileSync(${JSON.stringify(workerReady)}, sessionId);
    return;
  }
  if (text.includes("quiet-teammate")) {
    begin(message, "");
    const worker = fs.readFileSync(${JSON.stringify(workerIdFile)}, "utf8").trim();
    const note = text.includes("quiet-teammate-hang")
      ? "QUIET-HANG"
      : text.includes("quiet-teammate-loop")
        ? "QUIET-LOOP"
        : text.includes("quiet-teammate-spent")
          ? "QUIET-SPENT"
          : "QUIET-NOTE";
    callTool(message, "send_message", { recipientAgentIds: [worker], text: note + " The build is live.", expectsReply: false }, () => {
      finish(message, "Sent.");
      active = null;
    });
    return;
  }
  if (text.includes("QUIET-HANG")) {
    begin(message, "");
    callTool(message, "routine_no_update", {}, () =>
      callTool(message, "routine_no_update", {}, () => {
        log({ event: "hang-no-update-called-twice" });
        setTimeout(() => {
          if (!backgroundRuns) return;
          backgroundRuns = false;
          log({ event: "background-finished" });
          write(frame({ type: "system", subtype: "task_notification", task_id: BACKGROUND_TASK.task_id, status: "completed",
            summary: "Research", uuid: randomUUID() }));
          write(frame({ type: "system", subtype: "background_tasks_changed", tasks: [], uuid: randomUUID() }));
        }, ${BACKGROUND_END_MS});
      }),
    );
    return;
  }
  if (text.includes("QUIET-SPENT")) {
    begin(message, "");
    let left = 4;
    const call = () => callTool(message, "routine_no_update", {}, () => {
      left -= 1;
      if (left > 0) call();
      else log({ event: "spent-silent" });
    });
    call();
    return;
  }
  if (text.includes("QUIET-LOOP")) {
    begin(message, "");
    log({ event: "loop-started" });
    const loop = () => callTool(message, "routine_no_update", {}, () => setTimeout(loop, 200));
    loop();
    return;
  }
  if (text.includes("QUIET-NOTE")) {
    begin(message, "");
    callTool(message, "routine_no_update", {}, () =>
      callTool(message, "routine_no_update", {}, () => {
        log({ event: "no-update-called-twice" });
        setTimeout(() => {
          if (active !== message) return;
          assistant(message, [{ type: "text", text: "" }], "end_turn");
          result(message, { subtype: "success", is_error: false, result: "", terminal_reason: "completed" });
          active = null;
          log({ event: "quiet-turn-ended" });
          fs.writeFileSync(${JSON.stringify(quietDone)}, "1");
        }, ${QUIET_HOLD_MS});
      }),
    );
    return;
  }
  begin(message, "Done.");
  finish(message, "Done.");
  active = null;
};
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    newline = buffer.indexOf("\\n");
    if (!line) continue;
    const message = JSON.parse(line);
    if (message.type === "control_request") {
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response: {} } });
      if (message.request?.subtype === "interrupt") interrupt();
    } else if (message.type === "control_response" && pending.has(message.response?.request_id)) {
      const next = pending.get(message.response.request_id);
      pending.delete(message.response.request_id);
      next(message.response);
    } else if (message.type === "user") turn(message);
  }
});
process.stdin.on("end", () => process.exit(0));
`;

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

class ClaudeStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "claude";
  readonly contextCompaction = "native";
  readonly #real: InstanceType<typeof ClaudeAgentClient>;
  readonly readHistory: ReadProviderHistory;

  constructor(cli: ClaudeCliInfo) {
    super();
    this.#real = new ClaudeAgentClient(cli);
    this.readHistory = this.#real.readHistory;
    this.#real.on("notification", (notification) => this.emit("notification", notification));
    this.#real.on("request", (request) => this.emit("request", request));
    this.#real.on("diagnostic", (message) => this.emit("diagnostic", message));
    this.#real.on("exit", (error) => this.emit("exit", error));
  }

  get running(): boolean {
    return this.#real.running;
  }

  start(): void {
    this.#real.start();
  }

  stop() {
    return this.#real.stop();
  }

  canReleaseProcess = () => this.#real.canReleaseProcess();

  releaseThread(externalThreadId: string) {
    return this.#real.releaseThread(externalThreadId);
  }

  releaseIdleThreads() {
    return this.#real.releaseIdleThreads();
  }

  request<T>(method: string, params: unknown, decoder: ResponseDecoder<T>, timeoutMs?: number) {
    if (!this.#real.running) return this.#real.request(method, params, decoder, timeoutMs);
    switch (method) {
      case "account/read":
        return providerSync(() => decoder({ account: { type: "claude", email: "claude@example.com" } }));
      case "account/rateLimits/read":
        return providerSync(() => decoder({ rateLimits: null, rateLimitsByLimitId: null }));
      case "model/list":
        return providerSync(() => decoder({ data: [{ model: CLAUDE_MODEL, displayName: "Claude" }] }));
      default:
        return this.#real.request(method, params, decoder, timeoutMs);
    }
  }

  notify(): void {
    this.#real.notify();
  }

  respond(id: RequestId, result: unknown): void {
    this.#real.respond(id, result);
  }

  respondError(id: RequestId, error: Parameters<AgentClient["respondError"]>[1]): void {
    this.#real.respondError(id, error);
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

type StandInEvent = { event: string; sessionId: string; pid: number; name?: string; isError?: boolean; text?: string };

const events = (): StandInEvent[] =>
  existsSync(eventLog) ? completeLines(readFileSync(eventLog, "utf8")).map((line) => JSON.parse(line)) : [];

const noUpdateResults = (entries: StandInEvent[]) =>
  entries.filter((entry) => entry.event === "tool-result" && entry.name === "routine_no_update");

const report: {
  events?: StandInEvent[];
  workerDeliveries?: Array<{ status: string; sender: string }>;
  passed: boolean;
  error?: string;
} = { passed: false };

await writeFile(claudeExecutable, STAND_IN_CLAUDE, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "claude",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "claude"),
  clientFactory: (_provider, cli) => new ClaudeStandIn(cli),
});
const deliveries = (agentId: string) =>
  agents.listQueue(agentId).deliveries.map((delivery) => ({ status: delivery.status, sender: delivery.sender.kind }));
try {
  await runCauseEffect(agents.initialize());
  const worker = await runCauseEffect(
    agents.createAgent({
      name: "Worker",
      description: "Waits for a background subagent.",
      avatarSeed: "quiet-worker",
      avatarHue: null,
      initialMessage: "quiet-worker",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  writeFileSync(workerIdFile, worker.id);
  await waitFor("the worker to start its background subagent", () => existsSync(workerReady));
  await waitFor("the worker's first turn to end", () =>
    deliveries(worker.id).every((delivery) => delivery.status === "completed"),
  );
  await runCauseEffect(
    agents.createAgent({
      name: "Teammate",
      description: "Sends the worker an update.",
      avatarSeed: "quiet-teammate",
      avatarHue: null,
      initialMessage: "quiet-teammate",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  await waitFor("the worker to call routine_no_update twice", () =>
    events().some((entry) => entry.event === "no-update-called-twice"),
  );
  await waitFor(
    "the quiet turn to end or to be stopped",
    () => existsSync(quietDone) || events().some((entry) => entry.event === "interrupt"),
    QUIET_HOLD_MS + 10_000,
  );
  await waitFor("the teammate update to complete", () =>
    deliveries(worker.id).some((delivery) => delivery.sender === "agent" && delivery.status === "completed"),
  );
  report.events = events();
  report.workerDeliveries = deliveries(worker.id);
  assert.ok(
    !report.events.some((entry) => entry.event === "interrupt"),
    "OpenBot does not stop the quiet turn while the worker's background subagent runs.",
  );
  assert.ok(
    !report.events.some((entry) => entry.event === "background-stopped"),
    "The worker's background subagent keeps running after the quiet turn.",
  );
  assert.ok(
    report.events.some((entry) => entry.event === "quiet-turn-ended"),
    "The quiet turn ends by itself.",
  );
  assert.ok(
    report.workerDeliveries.every((delivery) => delivery.status === "completed"),
    "Each delivery of the worker completes.",
  );
  const [quietResult, repeatResult] = noUpdateResults(report.events);
  assert.equal(quietResult?.isError, false, "The first routine_no_update call ends the turn quietly.");
  assert.equal(repeatResult?.isError, true, "A repeated call while background work runs gets a refusal.");
  assert.match(repeatResult?.text ?? "", /already ended this turn/, "The refusal says that the turn already ended.");
  assert.doesNotMatch(repeatResult?.text ?? "", /user/i, "The refusal does not mention the user.");
  rmSync(workerReady, { force: true });
  const hungWorker = await runCauseEffect(
    agents.createAgent({
      name: "Hung worker",
      description: "Waits for a background subagent, then hangs.",
      avatarSeed: "quiet-hung-worker",
      avatarHue: null,
      initialMessage: "quiet-worker",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  writeFileSync(workerIdFile, hungWorker.id);
  await waitFor("the hung worker to start its background subagent", () => existsSync(workerReady));
  await waitFor("the hung worker's first turn to end", () =>
    deliveries(hungWorker.id).every((delivery) => delivery.status === "completed"),
  );
  await runCauseEffect(
    agents.createAgent({
      name: "Hang teammate",
      description: "Sends the hung worker an update.",
      avatarSeed: "quiet-hang-teammate",
      avatarHue: null,
      initialMessage: "quiet-teammate-hang",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  const hungPid = (
    await waitFor("the hung worker to call routine_no_update twice", () =>
      events().find((entry) => entry.event === "hang-no-update-called-twice"),
    )
  ).pid;
  await waitFor("the hung worker's background subagent to finish", () =>
    events().some((entry) => entry.event === "background-finished" && entry.pid === hungPid),
  );
  await waitFor(
    "OpenBot to stop the hung quiet turn after the background work ends",
    () => events().some((entry) => entry.event === "interrupt" && entry.pid === hungPid),
    QUIET_END_AFTER_WORK_MS + 15_000,
  );
  report.events = events();
  assert.ok(
    !report.events.some((entry) => entry.event === "background-stopped" && entry.pid === hungPid),
    "The hung worker's background subagent ends by itself, not by the stop.",
  );
  rmSync(workerReady, { force: true });
  const loopWorker = await runCauseEffect(
    agents.createAgent({
      name: "Looping worker",
      description: "Waits for a background subagent, then repeats routine_no_update.",
      avatarSeed: "quiet-loop-worker",
      avatarHue: null,
      initialMessage: "quiet-worker",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  writeFileSync(workerIdFile, loopWorker.id);
  await waitFor("the looping worker to start its background subagent", () => existsSync(workerReady));
  await waitFor("the looping worker's first turn to end", () =>
    deliveries(loopWorker.id).every((delivery) => delivery.status === "completed"),
  );
  await runCauseEffect(
    agents.createAgent({
      name: "Loop teammate",
      description: "Sends the looping worker an update.",
      avatarSeed: "quiet-loop-teammate",
      avatarHue: null,
      initialMessage: "quiet-teammate-loop",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  const loopPid = (
    await waitFor("the looping worker to start its loop", () =>
      events().find((entry) => entry.event === "loop-started"),
    )
  ).pid;
  await waitFor(
    "OpenBot to stop the looping quiet turn after its refusals",
    () => events().some((entry) => entry.event === "interrupt" && entry.pid === loopPid),
    QUIET_LOOP_STOP_MS,
  );
  report.events = events();
  const loopResults = noUpdateResults(report.events.filter((entry) => entry.pid === loopPid));
  assert.equal(loopResults[0]?.isError, false, "The looping worker's first call ends the turn quietly.");
  assert.equal(
    loopResults.filter((result) => result.isError).length,
    QUIET_REPEAT_REFUSALS,
    "OpenBot refuses a fixed number of repeated calls before it stops the turn.",
  );
  assert.ok(
    loopResults.slice(1, 1 + QUIET_REPEAT_REFUSALS).every((result) => result.isError),
    "The refusals come right after the first quiet call.",
  );
  assert.ok(loopResults.length < 20, "The loop ends after a few calls.");
  rmSync(workerReady, { force: true });
  const spentWorker = await runCauseEffect(
    agents.createAgent({
      name: "Spent worker",
      description: "Waits for a background subagent, then stops after the refusals.",
      avatarSeed: "quiet-spent-worker",
      avatarHue: null,
      initialMessage: "quiet-worker",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  writeFileSync(workerIdFile, spentWorker.id);
  await waitFor("the spent worker to start its background subagent", () => existsSync(workerReady));
  await waitFor("the spent worker's first turn to end", () =>
    deliveries(spentWorker.id).every((delivery) => delivery.status === "completed"),
  );
  await runCauseEffect(
    agents.createAgent({
      name: "Spent teammate",
      description: "Sends the spent worker an update.",
      avatarSeed: "quiet-spent-teammate",
      avatarHue: null,
      initialMessage: "quiet-teammate-spent",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  const spentPid = (
    await waitFor("the spent worker to use up its refusals", () =>
      events().find((entry) => entry.event === "spent-silent"),
    )
  ).pid;
  await new Promise((done) => setTimeout(done, QUIET_END_AFTER_WORK_MS + 5_000));
  report.events = events();
  assert.ok(
    !report.events.some((entry) => entry.event === "interrupt" && entry.pid === spentPid),
    "OpenBot does not stop a turn that stops calling after its refusals while background work runs.",
  );
  report.passed = true;
} catch (error) {
  report.events = events();
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${REPORT}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
