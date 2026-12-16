import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import { completeLines } from "./complete-lines";
import { installFakeAgent } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-prompt-suggestion-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-pi-prompt-suggestion-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const piDirectory = join(root, "pi-agent");
const executable = join(root, "bin", "pi");
const logPath = join(root, "pi.jsonl");
const PROVIDER = "openrouter";
const MODEL = "fake/suggest";

process.env.HOME = home;
process.env.OPENBOT_PI_PATH = executable;
process.env.PI_CODING_AGENT_DIR = piDirectory;
mkdirSync(home, { recursive: true });
mkdirSync(piDirectory, { recursive: true });
await installFakeAgent(executable, "pi-prompt-suggestion", { FAKE_LOG: logPath, FAKE_DIR: root });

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

  samplePromptSuggestion(threadId: string, turnId: string, prompt: string) {
    return this.#real.samplePromptSuggestion?.(threadId, turnId, prompt) ?? Effect.succeed(null);
  }

  request<T>(method: string, params: unknown, decoder: ResponseDecoder<T>, timeoutMs?: number) {
    switch (method) {
      case "account/read":
        return providerSync(() => decoder({ account: { type: PROVIDER, email: null } }));
      case "account/rateLimits/read":
        return providerSync(() => decoder({ rateLimits: null, rateLimitsByLimitId: null }));
      case "model/list":
        return providerSync(() => decoder({ data: [{ model: MODEL, displayName: "Fake suggest" }] }));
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
  pid: number;
  copy: boolean;
  argv?: string[];
  sessionId?: string;
  sessionFile?: string;
  guard?: string | null;
  text?: string;
  last?: string;
  provider?: string;
  modelId?: string;
  level?: string;
}

const fakeLog = (): FakeEntry[] =>
  existsSync(logPath)
    ? completeLines(readFileSync(logPath, "utf8"))
        .filter(Boolean)
        .map((line) => JSON.parse(line))
    : [];

type Suggestion = Extract<AgentEvent, { type: "prompt-suggestion" }>;

const report: {
  live: { sessionId: string | null; argv: string[] };
  copies: { argv: string[]; sessionId: string | null; sessionFile: string | null; folderLeft: boolean }[];
  suggestions: string[];
  passed: boolean;
  failures: string[];
  error?: string;
  fakeLog?: FakeEntry[];
} = { live: { sessionId: null, argv: [] }, copies: [], suggestions: [], passed: false, failures: [] };

let suggestionSetting = true;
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
  promptSuggestions: () => suggestionSetting,
});
const suggestions: Suggestion[] = [];
agents.on("event", (event) => {
  if (event.type === "prompt-suggestion") suggestions.push(event);
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const copyStarts = () => fakeLog().filter((entry) => entry.copy && entry.event === "start");
const copyExited = (pid: number) => fakeLog().some((entry) => entry.pid === pid && entry.event === "exit");

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Suggest",
      description: "Checks the suggested next message of a Pi agent.",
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

  await waitFor("the first suggestion", () => suggestions.length === 1);
  const live = fakeLog().find((entry) => !entry.copy && entry.event === "start");
  const firstCopy = copyStarts()[0];
  report.live = { sessionId: live?.sessionId ?? null, argv: live?.argv ?? [] };
  if (suggestions[0]?.text !== "Next after STEP-1")
    report.failures.push(`The first suggestion is ${JSON.stringify(suggestions[0]?.text)}.`);
  if (!firstCopy) throw new Error("No session copy started.");
  if (firstCopy.sessionId !== live?.sessionId)
    report.failures.push("The copy did not keep the session ID of the live session, so it cannot share its cache.");
  if (!firstCopy.sessionFile || firstCopy.sessionFile === live?.sessionFile)
    report.failures.push("The copy opened the live session file.");
  const copyArgs = firstCopy.argv ?? [];
  const sharedArgs = copyArgs.slice(0, copyArgs.indexOf(firstCopy.guard ?? "") - 1);
  if (JSON.stringify(sharedArgs) !== JSON.stringify(live?.argv ?? []))
    report.failures.push(`The copy did not start with the arguments of the live Pi: ${JSON.stringify(copyArgs)}.`);
  if (!fakeLog().some((entry) => entry.pid === firstCopy.pid && entry.event === "set_model" && entry.modelId === MODEL))
    report.failures.push("The copy did not use the model of the live session.");
  await waitFor("the first copy to stop", () => copyExited(firstCopy.pid));

  await send("A reply with no words DASH-2.");
  await waitFor("the dash prediction", () =>
    fakeLog().some((entry) => entry.event === "predicted" && entry.text === "—"),
  );
  const dashCopy = copyStarts()[1];
  if (dashCopy) await waitFor("the dash copy to stop", () => copyExited(dashCopy.pid));

  await send("A slow prediction SLOW-3.");
  const slowCopy = await waitFor("the slow copy to predict", () => {
    const predicting = fakeLog().find((entry) => entry.event === "predict" && entry.last?.includes("SLOW-3"));
    return predicting ? copyStarts().find((entry) => entry.pid === predicting.pid) : null;
  });
  await send("The next message STEP-4.");
  await waitFor("the slow copy to stop", () => copyExited(slowCopy.pid));
  await waitFor("the suggestion after STEP-4", () => suggestions.some((item) => item.text === "Next after STEP-4"));
  if (fakeLog().some((entry) => entry.event === "predicted" && entry.pid === slowCopy.pid))
    report.failures.push("The slow copy answered after a newer turn started.");

  suggestionSetting = false;
  await send("The switch is off OFF-5.");
  suggestionSetting = true;
  const copiesBefore = copyStarts().length;
  await send("The switch is on again STEP-6.");
  await waitFor("the suggestion after STEP-6", () => suggestions.some((item) => item.text === "Next after STEP-6"));
  if (copyStarts().length !== copiesBefore + 1)
    report.failures.push(`A turn started ${copyStarts().length - copiesBefore} copies, not 1.`);
  if (fakeLog().some((entry) => entry.event === "predict" && entry.last?.includes("OFF-5")))
    report.failures.push("A copy predicted a message while the switch was off.");

  for (const copy of copyStarts()) {
    await waitFor("each copy to stop", () => copyExited(copy.pid));
    const sessionFile = copy.sessionFile ?? null;
    const deleted = await waitFor(
      "each copy folder to be deleted",
      () => sessionFile !== null && !existsSync(dirname(sessionFile)),
      5_000,
    ).catch(() => false);
    report.copies.push({
      argv: copy.argv ?? [],
      sessionId: copy.sessionId ?? null,
      sessionFile,
      folderLeft: !deleted,
    });
    if (!deleted) report.failures.push(`The copy folder of ${sessionFile} was not deleted.`);
  }
  report.suggestions = suggestions.map((item) => item.text);
  const expected = ["Next after STEP-1", "Next after STEP-4", "Next after STEP-6"];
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
