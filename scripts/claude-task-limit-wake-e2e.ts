import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, AGENT_TASK_LIMIT_DEFAULT, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-task-limit-wake-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-task-limit-wake-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const processLog = join(root, "claude-processes.jsonl");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");
const BACKGROUND = "START-BACKGROUND-WORK";
const HOLD = "HOLD-TURN-OPEN";
const FOLLOW_UP = "FOLLOW-UP-";

process.env.HOME = home;
process.env.OPENBOT_CLAUDE_PATH = claudeExecutable;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const STAND_IN_CLAUDE = `#!${process.execPath}
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const args = process.argv.slice(2);
if (args.includes("--version")) {
  process.stdout.write("2.1.341 (Claude Code)\\n");
  process.exit(0);
}
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const sessionId = option("--resume") ?? option("--session-id") ?? randomUUID();
const log = (entry) => fs.appendFileSync(${JSON.stringify(processLog)}, JSON.stringify({ pid: process.pid, at: Date.now(), ...entry }) + "\\n");
log({ event: "start" });
const exit = () => {
  log({ event: "exit" });
  process.exit(0);
};
process.on("SIGTERM", exit);
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const answer = (text) => {
  write({ type: "assistant", message: { id: "msg_" + process.pid + "_" + randomUUID(), type: "message", role: "assistant",
    model: ${JSON.stringify(CLAUDE_MODEL)}, content: [{ type: "text", text }], stop_reason: null,
    usage: { input_tokens: 1, output_tokens: 1 } }, parent_tool_use_id: null, session_id: sessionId, uuid: randomUUID() });
  write({ type: "result", subtype: "success", is_error: false, result: text, session_id: sessionId, uuid: randomUUID(),
    duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 },
    permission_denials: [] });
};
let background = 0;
let held = false;
setInterval(() => {
  const finish = ${JSON.stringify(root)} + "/finish-" + process.pid;
  if (background > 0 && fs.existsSync(finish)) {
    fs.rmSync(finish);
    const id = "bg-" + process.pid + "-" + background;
    write({ type: "system", subtype: "task_notification", task_id: id, status: "completed",
      summary: "Build step done.", output_file: "", session_id: sessionId, uuid: randomUUID() });
    write({ type: "system", subtype: "background_tasks_changed", tasks: [], session_id: sessionId, uuid: randomUUID() });
    answer("Build step done.");
    log({ event: "wake-ended" });
  }
  if (held && fs.existsSync(${JSON.stringify(root)} + "/release-holds")) {
    held = false;
    answer("Held turn done.");
    log({ event: "hold-ended" });
  }
}, 25).unref();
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
      continue;
    }
    if (message.type !== "user") continue;
    const content = typeof message.message?.content === "string" ? message.message.content : "";
    const followUps = line.match(/${FOLLOW_UP}\\d/g) ?? [];
    log({ event: "prompt", followUps });
    if (content.startsWith(${JSON.stringify(HOLD)})) {
      held = true;
      log({ event: "hold-started" });
    } else if (content.startsWith(${JSON.stringify(BACKGROUND)})) {
      background += 1;
      write({ type: "system", subtype: "background_tasks_changed", tasks: [{ id: "bg-" + process.pid + "-" + background, type: "local_bash" }],
        session_id: sessionId, uuid: randomUUID() });
      answer("The build runs in the background.");
      log({ event: "background-started" });
    } else answer("Done.");
  }
});
process.stdin.on("end", exit);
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
        return providerSync(() =>
          decoder({ rateLimits: { limitId: "claude", primary: null, secondary: null }, rateLimitsByLimitId: null }),
        );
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

interface ProcessEntry {
  pid: number;
  at: number;
  event: "start" | "exit" | "prompt" | "background-started" | "wake-ended" | "hold-started" | "hold-ended";
  followUps?: string[];
}

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const report: { steps: Step[]; processes: ProcessEntry[]; passed: boolean; error?: string } = {
  steps: [],
  processes: [],
  passed: false,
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

function entries(): ProcessEntry[] {
  if (!existsSync(processLog)) return [];
  return completeLines(readFileSync(processLog, "utf8"))
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

const deliveredFollowUps = () => entries().flatMap((entry) => entry.followUps ?? []);
const count = (event: ProcessEntry["event"]) => entries().filter((entry) => entry.event === event).length;

function step(name: string, check: () => unknown): void {
  const entry: Step = { name, passed: false };
  report.steps.push(entry);
  entry.detail = check();
  entry.passed = true;
}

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

const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Builder",
      description: "Builder",
      avatarSeed: "builder",
      avatarHue: null,
      initialMessage: "Hello.",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  await waitFor("the first turn to end", () => idle(agent.id));

  const task = await runCauseEffect(agents.startTask({ agentId: agent.id, text: `${BACKGROUND} for a long build.` }));
  const builder = await waitFor("the build to start in the background", () =>
    entries().find((entry) => entry.event === "background-started"),
  );
  await waitFor("the task's first turn to end", () => idle(agent.id));

  for (let sibling = 1; sibling <= AGENT_TASK_LIMIT_DEFAULT; sibling += 1)
    await runCauseEffect(agents.startTask({ agentId: agent.id, text: `${HOLD} sibling ${sibling}.` }));
  await waitFor("the other tasks to fill the thread limit", () => count("hold-started") >= AGENT_TASK_LIMIT_DEFAULT);

  const sendToTask = async (number: number) => {
    await runCauseEffect(
      mailbox.enqueue({
        sender: { kind: "agent", agentId: agent.id },
        requesterIds: [],
        taskId: task.id,
        recipientAgentIds: [agent.id],
        text: `${FOLLOW_UP}${number}`,
        replyToMessageId: null,
        idempotencyKey: `claude-task-limit-wake-${number}`,
      }),
    );
    agents.reopenTask({ agentId: agent.id, taskId: task.id });
  };
  const taskRow = () => agents.listTasks(agent.id).tasks.find((row) => row.id === task.id);

  await sendToTask(1);
  await sendToTask(2);
  await waitFor("the follow-ups to wait for a free thread", () => taskRow()?.hold === "task-limit");
  step("an idle task waits for a free thread while the other tasks fill the limit", () => {
    assert.deepEqual(deliveredFollowUps(), [], "A follow-up started while the limit was full.");
    return taskRow();
  });

  writeFileSync(join(root, `finish-${builder.pid}`), "");
  await waitFor("the task's wake turn to end", () => count("wake-ended") >= 1);
  await waitFor("both follow-ups to reach the task", () => deliveredFollowUps().length >= 2);
  step("the follow-ups start after the task's own wake turn, oldest first", () => {
    assert.deepEqual(deliveredFollowUps(), [`${FOLLOW_UP}1`, `${FOLLOW_UP}2`]);
    assert.equal(count("hold-ended"), 0, "The other tasks ended before the follow-ups started.");
    return deliveredFollowUps();
  });

  await waitFor("the task to go idle", () => taskRow()?.state !== "running" && taskRow()?.queuedMessages.length === 0);
  await sendToTask(3);
  await waitFor("the new follow-up to wait for a free thread", () => taskRow()?.hold === "task-limit");
  step("a follow-up sent after that boundary waits for a free thread again", () => {
    assert.deepEqual(deliveredFollowUps(), [`${FOLLOW_UP}1`, `${FOLLOW_UP}2`]);
    return taskRow();
  });

  writeFileSync(join(root, "release-holds"), "");
  await waitFor("the last follow-up to reach the task", () => deliveredFollowUps().length >= 3);
  step("the last follow-up starts when a thread is free", () => {
    assert.deepEqual(deliveredFollowUps(), [`${FOLLOW_UP}1`, `${FOLLOW_UP}2`, `${FOLLOW_UP}3`]);
    return deliveredFollowUps();
  });
  report.passed = report.steps.every((entry) => entry.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  report.processes = entries();
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of report.steps) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
