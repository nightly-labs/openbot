import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, defaultProviderModel } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Clock, Effect, Exit, Scope } from "effect";
import { TestClock } from "effect/testing";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ClaudeCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import type { ReadProviderHistory } from "../src/backend/provider-history";

const phase = process.argv[2] === "after" ? "after" : "before";
const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-retry-card");
const root = await mkdtemp(join(tmpdir(), "openbot-provider-retry-card-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const controlPath = join(root, "control.json");
const spawnLog = join(root, "claude-spawns.jsonl");
const claudeExecutable = join(root, "claude");
const CLAUDE_MODEL = defaultProviderModel("claude");
const OTHER_MODEL = "claude-sonnet-5-5";
const MISSING_MODEL = "claude-not-installed";
const RETRIES = 3;
const DELAY_MS = 1500;
const TOLERANCE_MS = 1000;
const MESSAGE = "Write the release summary.";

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
  process.stdout.write("2.1.302 (Claude Code)\\n");
  process.exit(0);
}
const option = (name) => {
  const index = args.findIndex((arg) => arg === name || arg.startsWith(name + "="));
  if (index < 0) return null;
  return args[index] === name ? (args[index + 1] ?? null) : args[index].slice(name.length + 1);
};
const sessionId = option("--resume") ?? option("--session-id") ?? randomUUID();
const model = option("--model");
fs.appendFileSync(${JSON.stringify(spawnLog)}, JSON.stringify({ pid: process.pid, model }) + "\\n");
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const control = () => JSON.parse(fs.readFileSync(${JSON.stringify(controlPath)}, "utf8"));
let timer = null;
const result = (fields) => write({ type: "result", session_id: sessionId, uuid: randomUUID(), duration_ms: 1,
  duration_api_ms: 1, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 0, output_tokens: 0 },
  permission_denials: [], ...fields });
const answer = () => {
  write({ type: "assistant", message: { id: "msg_" + randomUUID(), type: "message", role: "assistant", model,
    content: [{ type: "text", text: "Done." }], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } },
    parent_tool_use_id: null, session_id: sessionId, uuid: randomUUID() });
  result({ subtype: "success", is_error: false, result: "Done." });
};
const giveUp = () => {
  const text = 'API Error: 529 {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}';
  write({ type: "assistant", error: "server_error", message: { id: "msg_" + randomUUID(), type: "message",
    role: "assistant", model: "<synthetic>", content: [{ type: "text", text }], stop_reason: "stop_sequence",
    usage: { input_tokens: 0, output_tokens: 0 } }, parent_tool_use_id: null, session_id: sessionId, uuid: randomUUID() });
  result({ subtype: "success", is_error: true, api_error_status: 529, result: text });
};
const turn = () => {
  const { busy, retries, delayMs, offline } = control();
  if (!busy) return answer();
  let attempt = 0;
  const next = () => {
    if (!offline && attempt === retries) {
      timer = null;
      return giveUp();
    }
    attempt += 1;
    write({ type: "system", subtype: "api_retry", attempt, max_retries: retries, retry_delay_ms: delayMs,
      error_status: offline ? null : 529, error: offline ? "unknown" : "server_error", uuid: randomUUID(), session_id: sessionId });
    timer = setTimeout(next, delayMs);
  };
  next();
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
      if (message.request?.subtype === "interrupt" && timer) {
        clearTimeout(timer);
        timer = null;
        result({ subtype: "error_during_execution", is_error: true, errors: ["Request was aborted."],
          terminal_reason: "aborted_streaming" });
      }
    } else if (message.type === "user") turn();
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

let routineClock: TestClock.TestClock | undefined;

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
        return providerSync(() =>
          decoder({
            data: [
              { model: CLAUDE_MODEL, displayName: "Claude Haiku" },
              { model: OTHER_MODEL, displayName: "Claude Sonnet" },
            ],
          }),
        );
      default: {
        const request = this.#real.request(method, params, decoder, timeoutMs);
        return routineClock ? request.pipe(Effect.provideService(Clock.Clock, routineClock)) : request;
      }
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

interface Observed {
  at: number;
  event: AgentEvent;
}

interface RecoveryReport {
  path: string;
  userActions: number;
  retypedMessage: boolean;
  msToTurnStart: number | null;
  model: string | null;
  completed: boolean;
}

interface Report {
  routine?: { failed: string; next: string; retries: number };
  phase: string;
  retries: number;
  delayMs: number;
  waiting: {
    progressEvents: number;
    nextTryPresent: boolean;
    nextTryErrorMs: number[];
    nextTryCorrect: boolean;
    elapsedPresent: boolean;
    elapsedErrorMs: number[];
    elapsedCorrect: boolean;
  };
  giveUp: {
    errorShown: boolean;
    message: string | null;
    provider: string | null;
    attempts: number | null;
    actions: string[];
    retryModels: string[];
    onlyAvailableModels: boolean;
  };
  sameModel: RecoveryReport | null;
  otherModel: RecoveryReport | null;
  unavailableModelRefused: boolean | null;
  stopDuringWait: { stopped: boolean; msToStop: number | null; status: string | null };
  passed: boolean;
  error?: string;
}

const report: Report = {
  phase,
  retries: RETRIES,
  delayMs: DELAY_MS,
  waiting: {
    progressEvents: 0,
    nextTryPresent: false,
    nextTryErrorMs: [],
    nextTryCorrect: false,
    elapsedPresent: false,
    elapsedErrorMs: [],
    elapsedCorrect: false,
  },
  giveUp: {
    errorShown: false,
    message: null,
    provider: null,
    attempts: null,
    actions: [],
    retryModels: [],
    onlyAvailableModels: true,
  },
  sameModel: null,
  otherModel: null,
  unavailableModelRefused: null,
  stopDuringWait: { stopped: false, msToStop: null, status: null },
  passed: false,
};

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 10));
  }
}

function setBusy(busy: boolean, retries = RETRIES, delayMs = DELAY_MS): Promise<void> {
  return writeFile(controlPath, JSON.stringify({ busy, retries, delayMs }));
}

await writeFile(claudeExecutable, STAND_IN_CLAUDE, { mode: 0o755 });
await setBusy(false);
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
const events: Observed[] = [];
agents.on("event", (event) => events.push({ at: Date.now(), event }));

function eventsFor(agentId: string, from: number): Observed[] {
  return events.slice(from).filter(({ event }) => "agentId" in event && event.agentId === agentId);
}

function turnStartAfter(agentId: string, from: number): Observed | undefined {
  return eventsFor(agentId, from).find(({ event }) => event.type === "turn-started");
}

function turnEndAfter(agentId: string, from: number): Extract<AgentEvent, { type: "turn-completed" }> | undefined {
  for (const { event } of eventsFor(agentId, from)) if (event.type === "turn-completed") return event;
  return undefined;
}

type ErrorEvent = Extract<AgentEvent, { type: "error" }>;

function giveUpAfter(agentId: string, from: number): ErrorEvent | undefined {
  for (const { event } of eventsFor(agentId, from))
    if (event.type === "error" && event.code === "agent_error") return event;
  return undefined;
}

async function busyTurn(agentId: string): Promise<{ failure: ErrorEvent; from: number }> {
  await setBusy(true);
  const from = events.length;
  await runCauseEffect(agents.sendMessage({ agentId, text: MESSAGE }));
  const failure = await waitFor("the give-up error", () => giveUpAfter(agentId, from));
  await waitFor("the failed turn to end", () => turnEndAfter(agentId, from));
  return { failure, from };
}

function retryActions(failure: ErrorEvent): string[] {
  const retry = "retry" in failure ? failure.retry : undefined;
  if (!retry || typeof retry !== "object") return [];
  const models = "models" in retry && Array.isArray(retry.models) ? retry.models : [];
  return models.length > 0 ? ["retry", "retry-on"] : ["retry"];
}

async function recoverByHand(agentId: string, otherModel: boolean): Promise<RecoveryReport> {
  await setBusy(false);
  const from = events.length;
  const started = Date.now();
  let userActions = 0;
  if (otherModel) {
    await runCauseEffect(agents.updateAgent({ agentId, provider: "claude", model: OTHER_MODEL }));
    userActions += 1;
  }
  userActions += 2;
  await runCauseEffect(agents.sendMessage({ agentId, text: MESSAGE }));
  const start = await waitFor("the new turn", () => turnStartAfter(agentId, from));
  const end = await waitFor("the new turn to end", () => turnEndAfter(agentId, from));
  return {
    path: otherModel ? "change the model, retype and send" : "retype and send",
    userActions,
    retypedMessage: true,
    msToTurnStart: start.at - started,
    model: store.get(agentId)?.model ?? null,
    completed: end.status === "completed",
  };
}

async function recoverWithRetry(agentId: string, failure: ErrorEvent, model: string | null): Promise<RecoveryReport> {
  const offer = failure.retry;
  if (!offer) throw new Error("The give-up error has no retry offer.");
  const choice = model === null ? undefined : offer.models.find((candidate) => candidate.model === model);
  if (model !== null && !choice) throw new Error(`The retry offer does not include ${model}.`);
  await setBusy(false);
  const from = events.length;
  const started = Date.now();
  await runCauseEffect(agents.retryTurn({ agentId, turnId: offer.turnId, ...(choice ? { model: choice } : {}) }));
  const start = await waitFor("the retried turn", () => turnStartAfter(agentId, from));
  const end = await waitFor("the retried turn to end", () => turnEndAfter(agentId, from));
  return {
    path: model === null ? "Retry" : "Retry on another model",
    userActions: 1,
    retypedMessage: false,
    msToTurnStart: start.at - started,
    model: store.get(agentId)?.model ?? null,
    completed: end.status === "completed",
  };
}

async function refusesMissingModel(agentId: string, failure: ErrorEvent): Promise<boolean> {
  const offer = failure.retry;
  if (!offer) return false;
  const refused = await runCauseEffect(
    agents.retryTurn({ agentId, turnId: offer.turnId, model: { provider: "claude", model: MISSING_MODEL } }),
  ).then(
    () => false,
    () => true,
  );
  return refused && store.get(agentId)?.model === CLAUDE_MODEL;
}

async function checkRoutineDeadline(agentId: string): Promise<void> {
  const scope = Scope.makeUnsafe();
  const now = Date.now;
  try {
    const clock = await Effect.runPromise(TestClock.make().pipe(Scope.provide(scope)));
    routineClock = clock;
    Date.now = () => now() + clock.currentTimeMillisUnsafe();
    const schedule = (name: string) =>
      agents.createRoutine(
        {
          agentId,
          name,
          instruction: name,
          active: true,
          timezone: "UTC",
          schedule: { kind: "daily", time: "09:00" },
          runIn: "chat",
        },
        { legacyChat: true },
      ).id;
    const first = schedule("Check the orders");
    const next = schedule("Check the mail");
    const run = (routineId: string) => agents.listRoutineRuns({ agentId, routineId })[0];
    await writeFile(controlPath, JSON.stringify({ busy: true, offline: true, retries: 1000, delayMs: 100 }));
    const from = events.length;
    const due = database.connection.prepare(
      "UPDATE projection_routine_triggers SET next_run_at = ? WHERE routine_id = ?",
    );
    due.run(new Date(now() - 2000).toISOString(), first);
    due.run(new Date(now() - 1000).toISOString(), next);
    agents.armRoutines();
    const retries = () =>
      eventsFor(agentId, from).filter(({ event }) => event.type === "turn-progress" && event.retry).length;
    await waitFor("routine connection retries", () => retries() >= 2);
    assert.equal(run(first)?.status, "running");
    assert.equal(run(next)?.status, "queued");
    await setBusy(false);
    for (let minute = 1; minute <= 9; minute++) {
      const count = retries();
      await Effect.runPromise(clock.adjust("1 minute"));
      await waitFor("the next connection retry", () => retries() > count);
    }
    assert.equal(run(first)?.status, "running");
    await Effect.runPromise(clock.adjust("2 minutes"));
    await waitFor("the scheduled run to fail", () => run(first)?.status === "failed", 5000);
    await waitFor("the next routine to finish", () => run(next)?.status === "succeeded");
    const failed = run(first);
    const completed = run(next);
    assert.ok(failed && completed);
    assert.equal(failed.error, sourceText("error.provider.serviceUnreachableTryAgain", { provider: "Claude" }));
    report.routine = { failed: failed.status, next: completed.status, retries: retries() };
  } finally {
    Date.now = now;
    routineClock = undefined;
    await Effect.runPromise(Scope.close(scope, Exit.void));
  }
}

try {
  await runCauseEffect(agents.initialize());
  const firstFrom = events.length;
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Busy provider",
      description: "Checks the retry card.",
      avatarSeed: "retry-card",
      avatarHue: null,
      provider: "claude",
      model: CLAUDE_MODEL,
      initialMessage: "Hello.",
    }),
  );
  await waitFor("the first turn", () => turnEndAfter(agent.id, firstFrom));

  const { failure, from } = await busyTurn(agent.id);
  const progress = eventsFor(agent.id, from).filter(
    (observed): observed is Observed & { event: Extract<AgentEvent, { type: "turn-progress" }> } =>
      observed.event.type === "turn-progress",
  );
  report.waiting.progressEvents = progress.length;
  const firstAt = progress[0]?.at ?? 0;
  for (const { at, event } of progress) {
    const retry = "retry" in event ? event.retry : undefined;
    if (!retry || typeof retry !== "object") continue;
    if ("nextAttemptAt" in retry && typeof retry.nextAttemptAt === "number") {
      report.waiting.nextTryPresent = true;
      report.waiting.nextTryErrorMs.push(retry.nextAttemptAt - (at + DELAY_MS));
    }
    if ("startedAt" in retry && typeof retry.startedAt === "number") {
      report.waiting.elapsedPresent = true;
      report.waiting.elapsedErrorMs.push(retry.startedAt - firstAt);
    }
  }
  report.waiting.nextTryCorrect =
    report.waiting.nextTryPresent && report.waiting.nextTryErrorMs.every((error) => Math.abs(error) <= TOLERANCE_MS);
  report.waiting.elapsedCorrect =
    report.waiting.elapsedPresent && report.waiting.elapsedErrorMs.every((error) => Math.abs(error) <= TOLERANCE_MS);
  const retry = "retry" in failure && failure.retry && typeof failure.retry === "object" ? failure.retry : null;
  report.giveUp = {
    errorShown: true,
    message: failure.message,
    provider: failure.provider ?? null,
    attempts: retry && "attempts" in retry && typeof retry.attempts === "number" ? retry.attempts : null,
    actions: retryActions(failure),
    retryModels:
      retry && "models" in retry && Array.isArray(retry.models)
        ? retry.models.map((choice: { model: string }) => choice.model)
        : [],
    onlyAvailableModels: true,
  };
  report.giveUp.onlyAvailableModels = report.giveUp.retryModels.every(
    (model) => model === OTHER_MODEL && model !== CLAUDE_MODEL,
  );

  if (phase === "after") {
    report.sameModel = await recoverWithRetry(agent.id, failure, null);
    const second = await busyTurn(agent.id);
    report.unavailableModelRefused = await refusesMissingModel(agent.id, second.failure);
    report.otherModel = await recoverWithRetry(agent.id, second.failure, OTHER_MODEL);
  } else {
    report.sameModel = await recoverByHand(agent.id, false);
    await busyTurn(agent.id);
    report.otherModel = await recoverByHand(agent.id, true);
  }

  await runCauseEffect(agents.updateAgent({ agentId: agent.id, provider: "claude", model: CLAUDE_MODEL }));
  await setBusy(true, 5, 4000);
  const stopFrom = events.length;
  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: MESSAGE }));
  const waiting = await waitFor("a retry wait", () =>
    eventsFor(agent.id, stopFrom).find(({ event }) => event.type === "turn-progress"),
  );
  const turnId = waiting.event.type === "turn-progress" ? waiting.event.turnId : "";
  const stopAt = Date.now();
  await runCauseEffect(agents.interrupt(agent.id, turnId));
  const stopped = await waitFor("the stopped turn", () => turnEndAfter(agent.id, stopFrom), 10_000);
  report.stopDuringWait = {
    stopped: stopped.status === "interrupted",
    msToStop: Date.now() - stopAt,
    status: stopped.status,
  };
  if (phase === "after") await checkRoutineDeadline(agent.id);
  report.passed =
    report.stopDuringWait.stopped &&
    report.sameModel.completed &&
    report.otherModel.completed &&
    (phase === "before" ||
      (report.waiting.nextTryCorrect &&
        report.waiting.elapsedCorrect &&
        report.giveUp.attempts === RETRIES &&
        report.giveUp.onlyAvailableModels &&
        report.giveUp.retryModels.length > 0 &&
        report.unavailableModelRefused === true &&
        report.otherModel.model === OTHER_MODEL));
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${phase}.json`), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
