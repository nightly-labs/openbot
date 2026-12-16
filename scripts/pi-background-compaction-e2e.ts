import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentContextState } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-background-compaction-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-pi-background-compaction-"));
const home = join(root, "home");
const piDirectory = join(root, "pi-agent");
const executable = join(root, "bin", "pi");
const MODEL = "openrouter/fake/cache";
const PREPARED_SUMMARY = "Summary prepared on the copy.";
const COPY_FLAGS = ["--offline", "--no-extensions", "--no-tools", "--fork", "--session-dir"];

process.env.HOME = home;
process.env.PI_CODING_AGENT_DIR = piDirectory;
process.env.OPENBOT_PI_PATH = executable;
mkdirSync(home, { recursive: true });
mkdirSync(piDirectory, { recursive: true });
writeFileSync(join(piDirectory, "auth.json"), JSON.stringify({ openrouter: { type: "api_key", key: "fake" } }));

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

interface HandOff {
  sessionFile?: string;
  model?: string;
  leafId?: string;
  summary?: string;
  firstKeptEntryId?: string;
  tokensBefore?: number;
  estimatedTokensAfter?: number;
  limitTokens?: number;
}

interface LogEntry {
  event: string;
  role: "live" | "copy" | "catalog";
  pid: number;
  args?: string[];
  prepared?: boolean;
  modelCall?: boolean;
  summary?: string;
  name?: string;
  payload?: HandOff | null;
}

class PiStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "pi";
  readonly contextCompaction = "request";
  readonly #real: AgentClient;
  readonly #prepareCalls: number[];

  constructor(cli: AgentCliInfo, prepareCalls: number[]) {
    super();
    this.#prepareCalls = prepareCalls;
    this.#real = requireProviderDriver("pi").createClient(cli, 10_000, {
      apiKey: () => null,
      customProviders: () => [],
      mcpServers: () => [],
      promptCacheTtl: () => "5m",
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

  prepareCompaction(externalThreadId: string, limitTokens: number) {
    this.#prepareCalls.push(limitTokens);
    return this.#real.prepareCompaction?.(externalThreadId, limitTokens) ?? Effect.succeed(false);
  }

  discardPreparedCompaction(externalThreadId: string) {
    return this.#real.discardPreparedCompaction?.(externalThreadId) ?? Effect.void;
  }

  request<T>(method: string, params: unknown, decoder: ResponseDecoder<T>, timeoutMs?: number) {
    switch (method) {
      case "account/read":
        return providerSync(() => decoder({ account: { type: "pi", email: null } }));
      case "account/rateLimits/read":
        return providerSync(() => decoder({ rateLimits: null, rateLimitsByLimitId: null }));
      case "model/list":
        return providerSync(() => decoder({ data: [{ model: MODEL, displayName: "Fake cache" }] }));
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

async function waitFor<T>(label: string, read: () => Maybe<T> | Promise<Maybe<T>>, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function processRuns(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

interface CaseReport {
  enabled: boolean;
  prepareCalls: number[];
  copyCompactions: number;
  copyArgs?: string[];
  copyFolderRemoved?: boolean;
  copyProcessEnded?: boolean;
  handOff?: HandOff | null;
  liveCompaction?: { prepared: boolean; modelCall: boolean; summary: string | null };
  compaction?: NonNullable<AgentContextState["compaction"]>;
  usageAfter?: number | null;
  failures: string[];
}

async function runCase(enabled: boolean): Promise<CaseReport> {
  const dir = join(root, enabled ? "on" : "off");
  const userData = join(dir, "user-data");
  const logPath = join(dir, "pi.jsonl");
  mkdirSync(userData, { recursive: true });
  await installFakeAgent(executable, "pi-background-compaction", { FAKE_LOG: logPath, FAKE_DIR: dir });
  const result: CaseReport = { enabled, prepareCalls: [], copyCompactions: 0, failures: [] };
  const database = new OpenBotDatabase(userData);
  const store = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
  const agents = new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: "pi",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "pi"),
    clientFactory: () => new PiStandIn({ executable, version: "1.1.0", source: "managed" }, result.prepareCalls),
    cacheExpiryCompaction: () => false,
    backgroundCompaction: () => enabled,
  });
  const idle = (agentId: string) =>
    !agents
      .listQueue(agentId)
      .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
  const contextState = (agentId: string): AgentContextState | undefined =>
    agents.getRuntimeSnapshot().contextStates?.find((state) => state.agentId === agentId);
  const log = () => readJsonl<LogEntry>(logPath);
  try {
    await runCauseEffect(agents.initialize());
    const agent = await runCauseEffect(
      agents.createAgent({
        name: enabled ? "Pi background on" : "Pi background off",
        description: "Checks the background compaction of a Pi session.",
        avatarSeed: "pi-background",
        avatarHue: null,
        initialMessage: "First message.",
        provider: "pi",
        model: MODEL,
      }),
    );
    await waitFor("the first turn to end", () => idle(agent.id) && contextState(agent.id)?.usage?.usedTokens);
    if (enabled) {
      const handOff = await waitFor("the prepared compaction to reach the live Pi", async () =>
        (await log()).find((entry) => entry.role === "live" && entry.event === "command" && entry.payload),
      );
      result.handOff = handOff.payload ?? null;
      const copy = (await log()).find((entry) => entry.role === "copy" && entry.event === "compact");
      result.copyArgs = copy?.args ?? [];
      const folderIndex = result.copyArgs.indexOf("--session-dir");
      const folder = folderIndex >= 0 ? result.copyArgs[folderIndex + 1] : undefined;
      if (folder) result.copyFolderRemoved = await waitFor("the copy folder to go", () => !existsSync(folder), 10_000);
      if (copy) result.copyProcessEnded = await waitFor("the copy to stop", () => !processRuns(copy.pid), 10_000);
    }
    await runCauseEffect(agents.compactAgentContext(agent.id));
    result.compaction = await waitFor("the compaction to end", () => {
      const current = contextState(agent.id)?.compaction;
      return current?.status === "completed" ? current : null;
    });
    result.usageAfter = contextState(agent.id)?.usage?.usedTokens ?? null;
    const entries = await log();
    result.copyCompactions = entries.filter((entry) => entry.role === "copy" && entry.event === "compact").length;
    const live = entries.find((entry) => entry.role === "live" && entry.event === "compact");
    if (live)
      result.liveCompaction = {
        prepared: live.prepared === true,
        modelCall: live.modelCall === true,
        summary: live.summary ?? null,
      };
  } finally {
    await runCauseEffect(agents.stop()).catch(() => {});
    database.close();
  }
  const failures = result.failures;
  if (!result.liveCompaction) failures.push("The live Pi got no compact command.");
  if (enabled) {
    if (result.prepareCalls.length !== 1)
      failures.push(`OpenBot asked ${result.prepareCalls.length} times to prepare.`);
    if (result.prepareCalls[0] !== 700_000)
      failures.push(`The prepared compaction limit is ${result.prepareCalls[0]}, not 700000.`);
    if (result.copyCompactions !== 1) failures.push(`The copy got ${result.copyCompactions} compact commands, not 1.`);
    for (const flag of COPY_FLAGS)
      if (!result.copyArgs?.includes(flag)) failures.push(`The copy did not start with ${flag}.`);
    if (result.copyFolderRemoved !== true) failures.push("The copy folder stayed on disk.");
    if (result.copyProcessEnded !== true) failures.push("The copy process did not stop.");
    if (result.handOff?.summary !== PREPARED_SUMMARY) failures.push("The live Pi did not get the prepared summary.");
    if (result.liveCompaction?.prepared !== true || result.liveCompaction.modelCall)
      failures.push("The live compaction did not use the prepared summary.");
  } else {
    if (result.prepareCalls.length !== 0)
      failures.push(`OpenBot asked ${result.prepareCalls.length} times to prepare.`);
    if (result.copyCompactions !== 0) failures.push(`A copy compacted ${result.copyCompactions} times.`);
    if (result.liveCompaction?.prepared !== false || !result.liveCompaction.modelCall)
      failures.push("The live compaction did not make its own model call.");
  }
  if (result.compaction?.status !== "completed") failures.push("The compaction marker did not complete.");
  return result;
}

const report: { passed: boolean; cases: CaseReport[]; error?: string } = { passed: false, cases: [] };

try {
  report.cases.push(await runCase(true));
  report.cases.push(await runCase(false));
  report.passed = report.cases.every((entry) => entry.failures.length === 0);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
