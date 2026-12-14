import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, defaultProviderModel } from "@openbot/contracts/ipc";
import { teeLogLines } from "@openbot/logging";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-request-background-check-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-request-background-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
process.env.CLAUDE_CONFIG_DIR = join(home, ".claude");
mkdirSync(process.env.CLAUDE_CONFIG_DIR, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const STAND_IN_CLAUDE = `#!${process.execPath}
const { randomUUID } = require("node:crypto");
const args = process.argv.slice(2);
if (args.includes("--version")) {
  process.stdout.write("2.1.346 (Claude Code)\\n");
  process.exit(0);
}
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const sessionId = option("--resume") ?? option("--session-id") ?? randomUUID();
const write = (message) => process.stdout.write(JSON.stringify({ ...message, session_id: sessionId, uuid: randomUUID() }) + "\\n");
const assistant = (content) =>
  write({ type: "assistant", parent_tool_use_id: null, message: { id: "msg_" + randomUUID(), type: "message",
    role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)}, content, stop_reason: null,
    usage: { input_tokens: 1, output_tokens: 1 } } });
const toolStep = (name, input) => {
  const id = "toolu_" + randomUUID().replaceAll("-", "");
  assistant([{ type: "tool_use", id, name, input }]);
  write({ type: "user", parent_tool_use_id: null,
    message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content: "Started." }] } });
};
const finish = (text) => {
  assistant([{ type: "text", text }]);
  write({ type: "result", subtype: "success", is_error: false, result: text, duration_ms: 1, duration_api_ms: 1,
    num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 }, permission_denials: [] });
};
const level = (tasks) =>
  write({ type: "system", subtype: "background_tasks_changed",
    tasks: tasks.map((id) => ({ task_id: id, task_type: "local_bash", description: id })) });
const started = (id) => write({ type: "system", subtype: "task_started", task_id: id, description: id });
const ended = (id) =>
  write({ type: "system", subtype: "task_notification", task_id: id, status: "completed", summary: "Done.", output_file: "" });
const turn = (line) => {
  if (line.includes("START-SERVER")) {
    toolStep("Bash", { command: "serve", run_in_background: true });
    started("server");
    level(["server"]);
    finish("The server runs.");
    return;
  }
  if (line.includes("START-BUILD")) {
    toolStep("Bash", { command: "build", run_in_background: true });
    ended("server");
    started("build");
    level(["build"]);
    finish("The build runs. It reports back when it ends.");
    return;
  }
  toolStep("Read", { file_path: "notes.md" });
  finish("I read the notes.");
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
    if (message.type === "control_request")
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response: {} } });
    else if (message.type === "user") turn(line);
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

  holdsBackgroundWork(threadId: string) {
    return this.#real.holdsBackgroundWork(threadId);
  }

  wakesAfterBackgroundWork(threadId: string) {
    return this.#real.wakesAfterBackgroundWork(threadId);
  }

  wakesAfterBackgroundWorkOf(threadId: string, turnIds: ReadonlySet<string>) {
    return this.#real.wakesAfterBackgroundWorkOf(threadId, turnIds);
  }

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

const lines: string[] = [];
const FINISH_CHECK_RAN = /A finish check answered\.|Could not run the finish check of a turn\./;
const TURN_FINISHED = /A turn finished\./;
const turnsFinished = () => lines.filter((line) => TURN_FINISHED.test(line)).length;

function checksAfterTurn(turn: number): number {
  let finished = 0;
  let checks = 0;
  for (const line of lines) {
    if (TURN_FINISHED.test(line)) finished++;
    else if (finished === turn && FINISH_CHECK_RAN.test(line)) checks++;
  }
  return checks;
}

interface Step {
  name: string;
  finishChecks: number;
  passed: boolean;
}
const report: { steps: Step[]; passed: boolean; error?: string } = { steps: [], passed: false };

await writeFile(claudeExecutable, STAND_IN_CLAUDE, { mode: 0o755 });
const stopCapture = teeLogLines(["agent-service", "turn-lifecycle"], (line) => lines.push(line));
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "claude",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "claude"),
  finishCheck: true,
  clientFactory: (_provider, cli) => new ClaudeStandIn(cli),
});

async function request(agentId: string, text: string, turn: number): Promise<void> {
  await runCauseEffect(agents.sendMessage({ agentId, text }));
  await waitFor(`the turn of "${text}" to end`, () => turnsFinished() >= turn);
}

function record(name: string, turn: number, expectedChecks: number): void {
  const entry: Step = { name, finishChecks: checksAfterTurn(turn), passed: false };
  report.steps.push(entry);
  assert.equal(entry.finishChecks, expectedChecks, `${name}: ${entry.finishChecks} finish checks.`);
  entry.passed = true;
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Request background",
      description: "Checks the finish check while the request's own background work runs.",
      avatarSeed: "request-background",
      avatarHue: null,
      initialMessage: "START-SERVER",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  await waitFor("the server turn to end", () => turnsFinished() >= 1);
  await request(agent.id, "START-BUILD", 2);
  await request(agent.id, "Read the notes.", 3);
  await waitFor("the finish check of the new request", () => checksAfterTurn(3) > 0);
  record("a turn that starts a long server gets no finish check", 1, 0);
  record("a build that starts as the server ends gets no finish check while it runs (#31320)", 2, 0);
  record("a new request still gets its finish check while an older request's build runs", 3, 1);
  report.passed = report.steps.every((entry) => entry.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  stopCapture();
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of report.steps) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
