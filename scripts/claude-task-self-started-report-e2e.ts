import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-task-self-started-report-e2e");
const REPORT = join(OUT, "report.json");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-task-self-started-report-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const claudeConfig = join(home, ".claude");
const projectsDir = join(claudeConfig, "projects", "stand-in");
const selfStarted = join(root, "self-started");
const release = join(root, "release");
const eventLog = join(root, "events.jsonl");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");
const SELF_TURN_DELAY_MS = 40;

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
const usage = { input_tokens: 1, output_tokens: 1 };
const delta = (text, prompt) => {
  const taken = prompt ? { user_message_uuid: prompt.uuid, user_message_uuids: [prompt.uuid] } : {};
  write(frame({ type: "stream_event", uuid: randomUUID(), ...taken,
    event: { type: "message_start", message: { id: "msg_" + randomUUID(), type: "message", role: "assistant", content: [] } } }));
  write(frame({ type: "stream_event", uuid: randomUUID(),
    event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } } }));
};
const begin = (message, text) => {
  save({ type: "user", uuid: message.uuid, message: message.message });
  delta(text, message);
};
const assistant = (message, content, stopReason) => {
  const uuid = randomUUID();
  const reply = { id: "msg_" + uuid, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)},
    content, stop_reason: stopReason, usage };
  save({ type: "assistant", uuid, message: reply });
  write(frame({ type: "assistant", uuid, message: reply, ...(message ? { user_message_uuid: message.uuid } : {}) }));
};
const result = (message, text) => write(frame({ uuid: randomUUID(), duration_ms: 1, duration_api_ms: 1, num_turns: 1,
  total_cost_usd: 0, usage, permission_denials: [],
  ...(message ? { user_message_uuid: message.uuid, user_message_uuids: [message.uuid] } : {}),
  subtype: "success", is_error: false, result: text, terminal_reason: "completed", type: "result" }));
const finish = (message, text) => {
  assistant(message, [{ type: "text", text }], "end_turn");
  result(message, text);
};
const whenFile = (path, next) => {
  const check = setInterval(() => {
    if (!fs.existsSync(path)) return;
    clearInterval(check);
    next();
  }, 25);
};
const pending = new Map();
let calls = 0;
const callTool = (message, name, input, next) => {
  const requestId = "req_" + name + "_" + ++calls;
  const toolUseId = "toolu_" + name + "_" + calls;
  assistant(message, [{ type: "tool_use", id: toolUseId, name: "mcp__openbot__" + name, input }], "tool_use");
  pending.set(requestId, (response) => {
    log({ event: "tool-result", name, response });
    const toolResult = { role: "user", content: [{ type: "tool_result", tool_use_id: toolUseId, content: "ok" }] };
    const uuid = randomUUID();
    save({ type: "user", uuid, message: toolResult });
    write(frame({ type: "user", uuid, message: toolResult }));
    next();
  });
  write({ type: "control_request", request_id: requestId, request: { subtype: "mcp_message", server_name: "openbot",
    message: { jsonrpc: "2.0", id: calls, method: "tools/call", params: { name, arguments: input } } } });
};
const selfStartedTurn = () => {
  delta("SECOND-ANSWER", null);
  log({ event: "self-started" });
  fs.writeFileSync(${JSON.stringify(selfStarted)}, "1");
  whenFile(${JSON.stringify(release)}, () => {
    finish(null, "SECOND-ANSWER");
    log({ event: "self-ended" });
  });
};
const turn = (message) => {
  const text = JSON.stringify(message.message);
  if (text.includes("SELF-TURN-BRIEF")) {
    begin(message, "FIRST-ANSWER");
    finish(message, "FIRST-ANSWER");
    log({ event: "task-first-ended" });
    setTimeout(selfStartedTurn, ${SELF_TURN_DELAY_MS});
    return;
  }
  if (text.includes("Task report from OpenBot")) {
    log({ event: "report", first: text.includes("FIRST-ANSWER"), second: text.includes("SECOND-ANSWER") });
    begin(message, "Noted.");
    finish(message, "Noted.");
    return;
  }
  if (text.includes("self-turn-lead")) {
    begin(message, "");
    callTool(message, "start_task", { title: "Self turn", brief: "SELF-TURN-BRIEF Reply with one word." }, () =>
      whenFile(${JSON.stringify(selfStarted)}, () => {
        finish(message, "Started.");
        log({ event: "lead-ended" });
      }),
    );
    return;
  }
  begin(message, "Done.");
  finish(message, "Done.");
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
    } else if (message.type === "control_response" && pending.has(message.response?.request_id)) {
      const next = pending.get(message.response.request_id);
      pending.delete(message.response.request_id);
      next(message.response?.response ?? null);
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

type FakeEvent = { event: string; first?: boolean; second?: boolean; name?: string; response?: unknown };

const events = (): FakeEvent[] =>
  existsSync(eventLog) ? completeLines(readFileSync(eventLog, "utf8")).map((line) => JSON.parse(line)) : [];

const report: {
  events?: FakeEvent[];
  leadDeliveries?: Array<{ status: string; sender: string }>;
  taskStates?: Array<{ state: string; outcome: string | null }>;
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
  const lead = await runCauseEffect(
    agents.createAgent({
      name: "Lead",
      description: "Starts a task whose provider starts a second turn by itself.",
      avatarSeed: "self-turn-lead",
      avatarHue: null,
      initialMessage: "self-turn-lead",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  await waitFor("the task to start its second turn by itself", () =>
    events().some((entry) => entry.event === "self-started"),
  );
  await waitFor("the lead's own turn to end", () => events().some((entry) => entry.event === "lead-ended"));
  await waitFor("the lead's first message to complete", () => deliveries(lead.id)[0]?.status === "completed");
  writeFileSync(release, "1");
  await waitFor("the task's second turn to end", () => events().some((entry) => entry.event === "self-ended"));
  await waitFor("the lead to read a task report", () => events().some((entry) => entry.event === "report"), 60_000);
  const tasks = () => agents.listTasks(lead.id).tasks;
  await waitFor(
    "the lead and its task to be idle",
    () =>
      deliveries(lead.id).every((delivery) => delivery.status === "completed" || delivery.status === "cancelled") &&
      tasks().every((task) => task.state === "idle"),
  );
  report.events = events();
  report.leadDeliveries = deliveries(lead.id);
  report.taskStates = tasks().map((task) => ({ state: task.state, outcome: task.outcome }));
  const reports = report.events.filter((entry) => entry.event === "report");
  assert.equal(reports.length, 1, "The lead reads one task report.");
  assert.equal(reports[0]?.second, true, "The task report holds the answer of the task's last turn.");
  assert.equal(reports[0]?.first, false, "The task report does not hold the answer that the second turn replaced.");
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
