import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-routine-start-close-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-pi-routine-start-close-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const piDirectory = join(root, "pi-agent");
const executable = join(root, "bin", "pi");
const logPath = join(root, "pi.jsonl");
const closesFile = join(root, "closes");
const closeStepFile = join(root, "close-step");
const PROVIDER = "openrouter";
const MODEL = "fake/close";
const INSTRUCTION = "Check the progress and report.";

const ROUTINE_WAITS_MS = new Set([5 * 60_000, 15 * 60_000, 30 * 60_000]);
const SPEED = 300;
const nativeSetTimeout = globalThis.setTimeout;
function fasterSetTimeout(...args: Parameters<typeof setTimeout>) {
  const [handler, delay, ...rest] = args;
  const faster = typeof delay === "number" && ROUTINE_WAITS_MS.has(delay) ? delay / SPEED : delay;
  return nativeSetTimeout(handler, faster, ...rest);
}
Object.defineProperty(globalThis, "setTimeout", { value: fasterSetTimeout, configurable: true, writable: true });

process.env.HOME = home;
process.env.OPENBOT_PI_PATH = executable;
process.env.PI_CODING_AGENT_DIR = piDirectory;
mkdirSync(home, { recursive: true });
mkdirSync(piDirectory, { recursive: true });
await installFakeAgent(executable, "pi-close-at-start", {
  FAKE_LOG: logPath,
  FAKE_DIR: root,
  FAKE_CLOSES_FILE: closesFile,
  FAKE_CLOSE_STEP_FILE: closeStepFile,
});

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { requireProviderDriver } = await import("../src/backend/provider-drivers");

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

class OpenRouterStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = PROVIDER;
  readonly contextCompaction = "request";
  readonly #real: AgentClient;

  constructor(cli: AgentCliInfo) {
    super();
    this.#real = requireProviderDriver(PROVIDER).createClient(cli, 10_000, {
      apiKey: () => "fake-key",
      customProviders: () => [],
      mcpServers: () => [],
    });
    this.#real.on("notification", (notification) => this.emit("notification", notification));
    this.#real.on("request", (request) => this.emit("request", request));
    this.#real.on("diagnostic", (message) => this.emit("diagnostic", message));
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

  request<T>(method: string, params: unknown, decoder: ResponseDecoder<T>, timeoutMs?: number) {
    switch (method) {
      case "account/read":
        return providerSync(() => decoder({ account: { type: PROVIDER, email: null } }));
      case "account/rateLimits/read":
        return providerSync(() => decoder({ rateLimits: null, rateLimitsByLimitId: null }));
      case "model/list":
        return providerSync(() => decoder({ data: [{ model: MODEL, displayName: "Fake close" }] }));
      default:
        return this.#real.request(method, params, decoder, timeoutMs);
    }
  }

  notify(method: string, params?: unknown): void {
    this.#real.notify(method, params);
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

type Maybe<T> = T | null | undefined | false;

async function waitFor<T>(label: string, read: () => Maybe<T> | Promise<Maybe<T>>, timeoutMs: number): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => nativeSetTimeout(done, 50));
  }
}

interface LogEntry {
  event: string;
  text?: string;
}

const entries = () => readJsonl<LogEntry>(logPath);
const closes = async () => (await entries()).filter((entry) => entry.event === "closed").length;
const routinePrompts = async () =>
  (await entries()).filter((entry) => entry.event === "prompt" && entry.text?.includes(INSTRUCTION)).length;

interface CaseReport {
  closes: number;
  routinePrompts: number;
  waitedInQueue: boolean;
  finalStatus: string;
  runStatus: string;
  error: string | null;
}

const report: {
  cases: Record<string, CaseReport>;
  failures: string[];
  passed: boolean;
  error?: string;
} = { cases: {}, failures: [], passed: false };

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: PROVIDER,
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== PROVIDER),
  clientFactory: (_provider, cli) => new OpenRouterStandIn(cli),
  cacheExpiryCompaction: () => false,
});

const status = (deliveryId: string) => mailbox.getDelivery(deliveryId)?.delivery.status ?? "missing";
const ended = (deliveryId: string) => {
  const value = status(deliveryId);
  return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
};

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Supervisor",
      description: "Checks progress.",
      avatarSeed: "supervisor",
      avatarHue: null,
      initialMessage: "Hello.",
      provider: PROVIDER,
      model: MODEL,
    }),
  );
  await waitFor(
    "the first chat turn to end",
    () =>
      agents
        .listQueue(agent.id)
        .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
    60_000,
  );
  const routine = agents.createRoutine({
    agentId: agent.id,
    name: "Progress check",
    instruction: INSTRUCTION,
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "09:00" },
    runIn: "thread",
  });
  const runStatus = (deliveryId: string) =>
    agents.listRoutineRuns({ agentId: agent.id, routineId: routine.id }).find((run) => run.deliveryId === deliveryId)
      ?.status ?? "missing";

  const runCase = async (step: "session" | "turn", closesAtStep: number, timeoutMs: number): Promise<CaseReport> => {
    const closesBefore = await closes();
    const promptsBefore = await routinePrompts();
    await writeFile(closeStepFile, step);
    await writeFile(closesFile, String(closesAtStep));
    const run = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: routine.id }));
    if (!run.deliveryId) throw new Error("The routine run has no delivery.");
    const deliveryId = run.deliveryId;
    let waitedInQueue = false;
    await waitFor(`Pi to close at the ${step} start`, async () => (await closes()) > closesBefore, 30_000);
    const finalStatus = await waitFor(
      "the routine run to end",
      () => {
        if (status(deliveryId) === "queued") waitedInQueue = true;
        return ended(deliveryId);
      },
      timeoutMs,
    );
    const settledRun = await waitFor(
      "the routine run record",
      () => {
        const value = runStatus(deliveryId);
        return value === "succeeded" || value === "failed" ? value : null;
      },
      10_000,
    );
    return {
      closes: (await closes()) - closesBefore,
      routinePrompts: (await routinePrompts()) - promptsBefore,
      waitedInQueue,
      finalStatus,
      runStatus: settledRun,
      error: mailbox.getDelivery(deliveryId)?.delivery.error ?? null,
    };
  };

  const expect = async (
    label: string,
    step: "session" | "turn",
    closesAtStep: number,
    expected: { closes: number; status: string; runStatus: string; routinePrompts: number },
  ) => {
    const result = await runCase(step, closesAtStep, 4 * 60_000);
    await writeFile(closesFile, "0");
    report.cases[label] = result;
    if (!result.waitedInQueue) report.failures.push(`${label}: the run did not wait in the queue.`);
    if (result.closes !== expected.closes)
      report.failures.push(`${label}: Pi closed ${result.closes} times, not ${expected.closes}.`);
    if (result.finalStatus !== expected.status)
      report.failures.push(
        `${label}: the run ended as ${result.finalStatus} (${result.error}), not ${expected.status}.`,
      );
    if (result.runStatus !== expected.runStatus)
      report.failures.push(`${label}: the routine run is ${result.runStatus}, not ${expected.runStatus}.`);
    if (result.routinePrompts !== expected.routinePrompts)
      report.failures.push(
        `${label}: the routine prompt ran ${result.routinePrompts} times, not ${expected.routinePrompts}.`,
      );
  };

  await expect("one close at the session start", "session", 1, {
    closes: 1,
    status: "completed",
    runStatus: "succeeded",
    routinePrompts: 1,
  });
  await expect("a close at every session start", "session", 100, {
    closes: 4,
    status: "failed",
    runStatus: "failed",
    routinePrompts: 0,
  });
  await expect("a close at every turn start", "turn", 100, {
    closes: 4,
    status: "failed",
    runStatus: "failed",
    routinePrompts: 0,
  });
  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
