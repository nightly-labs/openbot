import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import { completeLines } from "./complete-lines";
import { installFakeAgent } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-prompt-suggestion-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-acp-prompt-suggestion-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const executable = join(root, "bin", "opencode");
const logPath = join(root, "agent.jsonl");
const PROVIDER = "opencode";
const MODEL = "suggest/fake";

process.env.HOME = home;
process.env.OPENBOT_OPENCODE_PATH = executable;
mkdirSync(home, { recursive: true });
await installFakeAgent(executable, "acp-prompt-suggestion", { FAKE_LOG: logPath });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { requireProviderDriver } = await import("../src/backend/provider-drivers");

let suggestionSetting = true;

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

class OpenCodeStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = PROVIDER;
  readonly #real: AgentClient;

  constructor(cli: AgentCliInfo) {
    super();
    this.#real = requireProviderDriver(PROVIDER).createClient(cli, 10_000, {
      apiKey: () => null,
      customProviders: () => [],
      mcpServers: () => [],
      promptSuggestions: () => suggestionSetting,
    });
    this.#real.on("notification", (notification) => this.emit("notification", notification));
    this.#real.on("request", (request) => this.emit("request", request));
    this.#real.on("diagnostic", (message) => this.emit("diagnostic", message));
    this.#real.once("exit", (error) => this.emit("exit", error));
  }

  get contextCompaction(): NonNullable<AgentClient["contextCompaction"]> {
    return this.#real.contextCompaction ?? "unsupported";
  }

  get provisionalAnswers(): boolean {
    return this.#real.provisionalAnswers ?? false;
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
        return providerSync(() => decoder({ data: [{ model: MODEL, displayName: "Suggest fake" }] }));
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

interface FakeEntry {
  event: string;
  pid?: number;
  promptSuggestions?: boolean;
  marker?: string;
}

const fakeLog = (): FakeEntry[] =>
  existsSync(logPath)
    ? completeLines(readFileSync(logPath, "utf8"))
        .filter(Boolean)
        .map((line) => JSON.parse(line))
    : [];

type Suggestion = Extract<AgentEvent, { type: "prompt-suggestion" }>;

const report: {
  initializations: { pid: number | null; promptSuggestions: boolean | null }[];
  suggestions: string[];
  passed: boolean;
  failures: string[];
  error?: string;
  fakeLog?: FakeEntry[];
} = { initializations: [], suggestions: [], passed: false, failures: [] };

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const startService = () =>
  new AgentService({
    store,
    mailbox,
    browser,
    preferredProvider: PROVIDER,
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== PROVIDER),
    clientFactory: (_provider, cli) => new OpenCodeStandIn(cli),
    cacheExpiryCompaction: () => false,
    promptSuggestions: () => suggestionSetting,
  });
let agents = startService();
const suggestions: Suggestion[] = [];
const watch = () =>
  agents.on("event", (event) => {
    if (event.type === "prompt-suggestion") suggestions.push(event);
  });
watch();
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const suggested = (marker: string) => fakeLog().some((entry) => entry.event === "suggest" && entry.marker === marker);

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Suggest",
      description: "Checks the suggested next message of an ACP agent.",
      avatarSeed: "suggest",
      avatarHue: null,
      initialMessage: "First message STEP-1.",
      provider: PROVIDER,
      model: MODEL,
    }),
  );
  const send = async (text: string) => {
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
    await waitFor(`the message "${text}" to settle`, () => {
      const found = agents.listQueue(agent.id).deliveries.find((item) => item.text === text);
      return found && ["completed", "failed", "interrupted", "cancelled"].includes(found.status) && idle(agent.id);
    });
  };

  await waitFor("the suggestion after STEP-1", () => suggestions.some((item) => item.text === "Next after STEP-1"));
  await send("A suggestion before the answer EARLY-2.");
  await waitFor("the suggestion after EARLY-2", () => suggestions.some((item) => item.text === "Next after EARLY-2"));
  await send("A list with a picture first MIXED-3.");
  await waitFor("the suggestion after MIXED-3", () => suggestions.some((item) => item.text === "Next after MIXED-3"));

  suggestionSetting = false;
  await send("The switch is off OFF-4.");
  await waitFor("the agent to suggest after OFF-4", () => suggested("OFF-4"));
  suggestionSetting = true;
  await send("The switch is on again STEP-5.");
  await waitFor("the suggestion after STEP-5", () => suggestions.some((item) => item.text === "Next after STEP-5"));

  await runCauseEffect(agents.stop());
  suggestionSetting = false;
  agents = startService();
  watch();
  await runCauseEffect(agents.initialize());
  await send("A new process with the switch off OFF-6.");

  report.initializations = fakeLog()
    .filter((entry) => entry.event === "initialize")
    .map((entry) => ({ pid: entry.pid ?? null, promptSuggestions: entry.promptSuggestions ?? null }));
  const advertised = report.initializations.map((entry) => entry.promptSuggestions);
  if (advertised[0] !== true)
    report.failures.push("The first agent process was not told that OpenBot shows suggestions.");
  if (advertised.at(-1) !== false)
    report.failures.push("An agent process that started with the switch off was told that OpenBot shows suggestions.");
  if (suggested("OFF-6")) report.failures.push("The agent suggested a message although OpenBot did not ask for it.");
  report.suggestions = suggestions.map((item) => item.text);
  const expected = ["Next after STEP-1", "Next after EARLY-2", "Next after MIXED-3", "Next after STEP-5"];
  if (JSON.stringify(report.suggestions) !== JSON.stringify(expected))
    report.failures.push(`Suggestions ${JSON.stringify(report.suggestions)}, not ${JSON.stringify(expected)}.`);
  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  if (!report.passed) report.fakeLog = fakeLog();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
