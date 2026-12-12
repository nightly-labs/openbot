import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentContextState, type AgentEvent } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-compaction-no-op-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-pi-compaction-no-op-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const piDirectory = join(root, "pi-agent");
const executable = join(root, "bin", "pi");
const logPath = join(root, "pi.jsonl");
const MODEL = "openrouter/fake/no-op";
const NOTHING_TO_COMPACT = "Nothing to compact (session too small)";
const ALREADY_COMPACTED = "Already compacted";
const CONTEXT_OVERFLOW = "400 context_length_exceeded";
const LOCAL_SERVER_ADVICE = "Ollama or LM Studio";

interface Scenario {
  refusal: string;
  tokens: number | null;
}

function useScenario(scenario: Scenario): void {
  writeFileSync(join(root, "scenario.json"), JSON.stringify(scenario));
}

process.env.HOME = home;
process.env.OPENBOT_PI_PATH = executable;
process.env.PI_CODING_AGENT_DIR = piDirectory;
mkdirSync(home, { recursive: true });
mkdirSync(piDirectory, { recursive: true });
writeFileSync(join(piDirectory, "auth.json"), JSON.stringify({ openrouter: { type: "api_key", key: "fake" } }));
useScenario({ refusal: NOTHING_TO_COMPACT, tokens: 30_000 });
await installFakeAgent(executable, "pi-compaction-no-op", { FAKE_LOG: logPath, FAKE_DIR: root });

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

class PiStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "pi";
  readonly contextCompaction = "request";
  readonly #real: AgentClient;

  constructor(cli: AgentCliInfo) {
    super();
    this.#real = requireProviderDriver("pi").createClient(cli, 10_000, {
      apiKey: () => null,
      customProviders: () => [],
      mcpServers: () => [],
      promptCacheTtl: () => "1h",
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

  promptCacheTtlMs(externalThreadId: string) {
    return this.#real.promptCacheTtlMs?.(externalThreadId) ?? null;
  }

  request<T>(method: string, params: unknown, decoder: ResponseDecoder<T>, timeoutMs?: number) {
    switch (method) {
      case "account/read":
        return providerSync(() => decoder({ account: { type: "pi", email: null } }));
      case "account/rateLimits/read":
        return providerSync(() => decoder({ rateLimits: null, rateLimitsByLimitId: null }));
      case "model/list":
        return providerSync(() => decoder({ data: [{ model: MODEL, displayName: "Fake no-op" }] }));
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface CaseResult {
  name: string;
  refusal: string;
  tokens: number | null;
  status: string;
  errors: { code: string; message: string }[];
}

const cases: (Scenario & { name: string; expected: "completed" | "failed" })[] = [
  { name: "nothing to compact, chat 30% full", refusal: NOTHING_TO_COMPACT, tokens: 30_000, expected: "completed" },
  { name: "nothing to compact, chat 90% full", refusal: NOTHING_TO_COMPACT, tokens: 90_000, expected: "completed" },
  { name: "already compacted, chat 90% full", refusal: ALREADY_COMPACTED, tokens: 90_000, expected: "completed" },
  { name: "nothing to compact, usage unknown", refusal: NOTHING_TO_COMPACT, tokens: null, expected: "completed" },
  { name: "context overflow, chat 90% full", refusal: CONTEXT_OVERFLOW, tokens: 90_000, expected: "failed" },
];

const FULL_CHAT_TURNS = 4;

const report: {
  cases: CaseResult[];
  fullChatTurns?: { errors: { code: string; message: string }[]; compactCommands: number };
  compactCommands?: number;
  passed: boolean;
  failures: string[];
  error?: string;
} = { cases: [], passed: false, failures: [] };

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "pi",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "pi"),
  clientFactory: (_provider, cli) => new PiStandIn(cli),
  cacheExpiryCompaction: () => false,
});
const errors: { agentId?: string; code: string; message: string }[] = [];
agents.on("event", (event: AgentEvent) => {
  if (event.type === "error")
    errors.push({ code: event.code, message: event.message, ...(event.agentId ? { agentId: event.agentId } : {}) });
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const contextState = (agentId: string): AgentContextState | undefined =>
  agents.getRuntimeSnapshot().contextStates?.find((state) => state.agentId === agentId);

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Pi no-op",
      description: "Checks a Pi compaction that has nothing to compact.",
      avatarSeed: "pi-no-op",
      avatarHue: null,
      initialMessage: "First message.",
      provider: "pi",
      model: MODEL,
    }),
  );
  await waitFor("the first turn to end", () => idle(agent.id) && contextState(agent.id)?.usage?.usedTokens);
  for (const check of cases) {
    useScenario(check);
    const previous = contextState(agent.id)?.compaction?.id;
    const errorCount = errors.length;
    await runCauseEffect(agents.compactAgentContext(agent.id));
    const compaction = await waitFor(`the compaction "${check.name}" to end`, () => {
      const current = contextState(agent.id)?.compaction;
      return current && current.id !== previous && current.status !== "running" ? current : null;
    });
    const seen = errors
      .slice(errorCount)
      .filter((error) => error.agentId === agent.id)
      .map(({ code, message }) => ({ code, message }));
    report.cases.push({
      name: check.name,
      refusal: check.refusal,
      tokens: check.tokens,
      status: compaction.status,
      errors: seen,
    });
    if (compaction.status !== check.expected)
      report.failures.push(`"${check.name}" ended as ${compaction.status}, not ${check.expected}.`);
    const failed = seen.filter(
      (error) => error.code === "context_compaction_failed" || error.code === "context_compaction_stopped",
    );
    const advice = seen.some((error) => error.message.includes(LOCAL_SERVER_ADVICE));
    if (check.expected === "completed" && failed.length > 0)
      report.failures.push(`"${check.name}" showed ${failed.map((error) => error.code).join(", ")}.`);
    if (check.expected === "completed" && advice)
      report.failures.push(`"${check.name}" showed the Ollama or LM Studio advice.`);
    if (check.expected === "failed" && !advice)
      report.failures.push(`"${check.name}" did not show the context window advice.`);
  }
  const compactCommands = async () =>
    (await readJsonl<{ event: string }>(logPath)).filter((entry) => entry.event === "compact").length;
  report.compactCommands = await compactCommands();
  if (report.compactCommands !== cases.length)
    report.failures.push(`Pi got ${report.compactCommands} compact commands, not ${cases.length}.`);

  useScenario({ refusal: NOTHING_TO_COMPACT, tokens: 90_000 });
  const errorCount = errors.length;
  for (let turn = 0; turn < FULL_CHAT_TURNS; turn += 1) {
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: `Message ${turn + 1}.` }));
    await waitFor(
      `turn ${turn + 1} and its compaction to end`,
      () => idle(agent.id) && contextState(agent.id)?.compaction?.status !== "running",
    );
  }
  const fullChatErrors = errors
    .slice(errorCount)
    .filter((error) => error.agentId === agent.id)
    .map(({ code, message }) => ({ code, message }));
  report.fullChatTurns = { errors: fullChatErrors, compactCommands: (await compactCommands()) - cases.length };
  if (
    fullChatErrors.some(
      (error) => error.code === "context_compaction_failed" || error.code === "context_compaction_stopped",
    )
  )
    report.failures.push("Automatic compaction of a full chat with nothing to compact showed a failure.");
  if (fullChatErrors.some((error) => error.message.includes(LOCAL_SERVER_ADVICE)))
    report.failures.push("Automatic compaction of a full chat showed the Ollama or LM Studio advice.");
  if (!fullChatErrors.some((error) => error.code === "context_compaction_ineffective"))
    report.failures.push("Automatic compaction did not stop for a full chat with nothing to compact.");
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
