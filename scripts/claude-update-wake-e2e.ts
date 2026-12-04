import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { AGENT_PROVIDERS, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import type { HostMemory } from "../src/backend/host-memory";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-background-hold-e2e");
const REPORT = join(OUT, "update-wake-report.json");
const root = await mkdtemp(join(tmpdir(), "openbot-claude-update-wake-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const processLog = join(root, "claude-processes.jsonl");
const CLAUDE_MODEL = defaultProviderModel("claude");
const INSTALLED = "9.0.0";
const NEWER = "9.0.1";
const BACKGROUND_WORK_WAIT_MS = 4_000;

process.env.HOME = home;
delete process.env.OPENBOT_CLAUDE_PATH;
process.env.PATH = (process.env.PATH ?? "")
  .split(delimiter)
  .filter((folder) => folder && !existsSync(join(folder, "claude")))
  .join(delimiter);
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const standInClaude = (version: string) => `#!${process.execPath}
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const args = process.argv.slice(2);
if (args.includes("--version")) {
  process.stdout.write("${version} (Claude Code)\\n");
  process.exit(0);
}
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const resume = option("--resume");
const sessionId = resume ?? option("--session-id") ?? randomUUID();
const log = (entry) => fs.appendFileSync(${JSON.stringify(processLog)}, JSON.stringify({ pid: process.pid, version: "${version}", ...entry }) + "\\n");
log({ event: "start", resume, sessionId });
let exited = false;
const exit = (reason) => {
  if (exited) return;
  exited = true;
  log({ event: "exit", reason });
  process.exit(0);
};
process.on("SIGTERM", () => exit("SIGTERM"));
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const answer = (text) => {
  const id = "msg_" + process.pid + "_" + randomUUID();
  write({ type: "assistant", message: { id, type: "message", role: "assistant", model: ${JSON.stringify(CLAUDE_MODEL)},
    content: [{ type: "text", text }], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } },
    parent_tool_use_id: null, session_id: sessionId, uuid: randomUUID() });
};
const result = (text) =>
  write({ type: "result", subtype: "success", is_error: false, result: text, session_id: sessionId, uuid: randomUUID(),
    duration_ms: 1, duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 1, output_tokens: 1 },
    permission_denials: [] });
const turn = (text) => {
  answer(text);
  write({ type: "system", subtype: "background_tasks_changed",
    tasks: [{ task_id: "bg-" + process.pid, task_type: "local_bash", description: "Watch for new events" }],
    session_id: sessionId, uuid: randomUUID() });
  result(text);
};
let taskEnded = false;
setInterval(() => {
  if (!taskEnded && fs.existsSync(${JSON.stringify(root)} + "/finish-" + process.pid)) {
    taskEnded = true;
    write({ type: "system", subtype: "task_notification", task_id: "bg-" + process.pid, status: "completed",
      summary: "New event.", output_file: "", session_id: sessionId, uuid: randomUUID() });
    write({ type: "system", subtype: "background_tasks_changed", tasks: [], session_id: sessionId, uuid: randomUUID() });
    log({ event: "task-ended" });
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
    if (message.type === "control_request")
      write({ type: "control_response", response: { subtype: "success", request_id: message.request_id, response: {} } });
    else if (message.type === "user") {
      const lost = line.includes("openbot_lost_background_work");
      log({ event: "user", lost, update: lost && line.includes("to update it") });
      turn(lost ? "Watching again." : "Watching.");
    }
  }
});
process.stdin.on("end", () => exit("stdin"));
`;

async function installStandIn(version: string): Promise<string> {
  const folder = join(root, "claude", version, "bin");
  mkdirSync(folder, { recursive: true });
  const executable = join(folder, "claude");
  await writeFile(executable, standInClaude(version), { mode: 0o755 });
  return executable;
}

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

class ClaudeStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "claude";
  readonly contextCompaction = "native";
  readonly real: InstanceType<typeof ClaudeAgentClient>;
  readonly readHistory: ReadProviderHistory;
  readonly cliVersion: string;

  constructor(cli: ClaudeCliInfo) {
    super();
    this.real = new ClaudeAgentClient(cli);
    this.cliVersion = cli.version;
    this.readHistory = this.real.readHistory;
    this.real.on("notification", (notification) => this.emit("notification", notification));
    this.real.on("request", (request) => this.emit("request", request));
    this.real.on("diagnostic", (message) => this.emit("diagnostic", message));
    this.real.on("exit", (error) => this.emit("exit", error));
  }

  get running(): boolean {
    return this.real.running;
  }

  start(): void {
    this.real.start();
  }

  stop() {
    return this.real.stop();
  }

  canReleaseProcess = () => this.real.canReleaseProcess();
  runsBackgroundWork = () => this.real.runsBackgroundWork();

  holdsBackgroundWork(threadId: string) {
    return this.real.holdsBackgroundWork(threadId);
  }

  wakesAfterBackgroundWork(threadId: string) {
    return this.real.wakesAfterBackgroundWork(threadId);
  }

  wakeAfterLostWork(threadId: string) {
    return this.real.wakeAfterLostWork(threadId);
  }

  handOverLostWork(next: AgentClient): readonly string[] {
    return next instanceof ClaudeStandIn ? this.real.handOverLostWork(next.real) : [];
  }

  releaseThread(externalThreadId: string) {
    return this.real.releaseThread(externalThreadId);
  }

  request<T>(method: string, params: unknown, decoder: ResponseDecoder<T>, timeoutMs?: number) {
    if (!this.real.running) return this.real.request(method, params, decoder, timeoutMs);
    switch (method) {
      case "account/read":
        return providerSync(() => decoder({ account: { type: "claude", email: "claude@example.com" } }));
      case "account/rateLimits/read":
        return providerSync(() => decoder({ rateLimits: null, rateLimitsByLimitId: null }));
      case "model/list":
        return providerSync(() => decoder({ data: [{ model: CLAUDE_MODEL, displayName: "Claude" }] }));
      default:
        return this.real.request(method, params, decoder, timeoutMs);
    }
  }

  notify(): void {
    this.real.notify();
  }

  respond(id: RequestId, result: unknown): void {
    this.real.respond(id, result);
  }

  respondError(id: RequestId, error: Parameters<AgentClient["respondError"]>[1]): void {
    this.real.respondError(id, error);
  }
}

const memory: HostMemory = {
  level: () => "ok",
  turnLimit: () => 8,
  reserveTurn: () => () => {},
  subscribe: () => () => {},
  hostedPlan: false,
};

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
  version: string;
  event: "start" | "exit" | "task-ended" | "user";
  resume?: string | null;
  sessionId?: string;
  lost?: boolean;
  update?: boolean;
}

function entries(): ProcessEntry[] {
  try {
    return readFileSync(processLog, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}
const starts = () => entries().filter((entry) => entry.event === "start");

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
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface Step {
  name: string;
  passed: boolean;
}
const report: {
  steps: Step[];
  installsWhileOwnTurnPending?: number;
  wakeProcess?: ProcessEntry;
  passed: boolean;
  error?: string;
} = { steps: [], passed: false };

function step(name: string, check: () => void): void {
  const entry: Step = { name, passed: false };
  report.steps.push(entry);
  check();
  entry.passed = true;
}

const installed = await installStandIn(INSTALLED);
const newer = await installStandIn(NEWER);
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const claudeClients: ClaudeStandIn[] = [];
const agents = new AgentService({
  store,
  mailbox,
  browser,
  hostMemory: memory,
  preferredProvider: "claude",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "claude"),
  bundledExecutables: { claude: installed },
  providerBackgroundWorkWaitMs: BACKGROUND_WORK_WAIT_MS,
  clientFactory: (_provider, cli) => {
    const client = new ClaudeStandIn(cli);
    claudeClients.push(client);
    return client;
  },
});

const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

let installs = 0;
let waited = false;
try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Event watcher",
      description: "Watches for events with a background command.",
      avatarSeed: "event-watcher",
      avatarHue: null,
      initialMessage: "Watch for new events.",
      provider: "claude",
      model: CLAUDE_MODEL,
    }),
  );
  await waitFor("the first turn to start the stand-in", () => starts().length === 1);
  await waitFor("the first turn to end", () => idle(agent.id));
  const first = starts()[0];
  assert.ok(first?.sessionId, "The stand-in logged no session.");
  assert.equal(first.version, INSTALLED, "The agent must start the managed copy.");

  writeFileSync(join(root, `finish-${first.pid}`), "");
  await waitFor("the background command to end", () =>
    entries().some((entry) => entry.pid === first.pid && entry.event === "task-ended"),
  );

  const controller = new AbortController();
  const update = runCauseEffect(
    agents.updateProviderCli(
      "claude",
      () =>
        Effect.sync(() => {
          installs += 1;
          return newer;
        }),
      controller.signal,
      () => {
        waited = true;
      },
    ),
  );
  await waitFor("the update to wait", () => waited || installs > 0);
  report.installsWhileOwnTurnPending = installs;
  step("the update waits while the agent's own turn is pending", () => {
    assert.equal(installs, 0, "The update must not replace Claude between a finished command and the agent's turn.");
  });

  await update;
  step("the update goes ahead after the background-work limit", () => {
    assert.equal(installs, 1);
    assert.equal(claudeClients.length, 2, "The update makes one new Claude client.");
    assert.ok(
      entries().some((entry) => entry.pid === first.pid && entry.event === "exit"),
      "The update stops the old process.",
    );
  });

  const wake = await waitFor("the agent's own turn on the new Claude", () =>
    entries().find((entry) => entry.event === "user" && entry.lost === true && entry.pid !== first.pid),
  );
  report.wakeProcess = wake;
  const wakeStart = starts().find((entry) => entry.pid === wake.pid);
  step("the new Claude resumes the session and tells the agent about the update", () => {
    assert.equal(wakeStart?.version, NEWER, "The agent's own turn must run on the new version.");
    assert.equal(wakeStart?.resume, first.sessionId, "The new process must resume the agent's session.");
    assert.equal(wake.update, true, "The note must say that an update stopped the work.");
  });

  await waitFor("the agent's own reply to show", async () =>
    JSON.stringify((await runCauseEffect(agents.readConversation(agent.id))).messages).includes("Watching again."),
  );
  step("the agent's own reply shows without a new message from the user", () => {
    assert.equal(
      entries().filter((entry) => entry.event === "user" && entry.lost === false).length,
      1,
      "Only the first message came from the user.",
    );
  });
  report.passed = report.steps.every((entry) => entry.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of report.steps) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${REPORT}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
