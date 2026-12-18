import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { getString, isRecord } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import { completeLines } from "./complete-lines";
import { installFakeAgent } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-open-step-at-turn-end-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-acp-open-step-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const executable = join(root, "bin", "cursor-agent");
const logPath = join(root, "agent.jsonl");
const PROVIDER = "cursor";
const MODEL = "auto";
const GATHERING = sourceText("status.agent.informationGathering");

process.env.HOME = home;
process.env.CURSOR_DATA_DIR = join(root, "cursor-data");
process.env.OPENBOT_CURSOR_PATH = executable;
mkdirSync(home, { recursive: true });
await installFakeAgent(executable, "acp-open-step-at-turn-end", { FAKE_LOG: logPath });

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

const toolEnds = new Map<string, string>();

class CursorStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = PROVIDER;
  readonly #real: AgentClient;

  constructor(cli: AgentCliInfo) {
    super();
    this.#real = requireProviderDriver(PROVIDER).createClient(cli, 10_000, {
      apiKey: () => null,
      customProviders: () => [],
      mcpServers: () => [],
    });
    this.#real.on("notification", (notification) => {
      const item = isRecord(notification.params) ? notification.params.item : undefined;
      if (notification.method === "item/completed" && getString(item, "type") === "toolCall") {
        const id = getString(item, "id");
        if (id) toolEnds.set(id, getString(item, "status") ?? "none");
      }
      this.emit("notification", notification);
    });
    this.#real.on("request", (request) => this.emit("request", request));
    this.#real.on("diagnostic", (message) => this.emit("diagnostic", message));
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
        return providerSync(() => decoder({ data: [{ model: MODEL, displayName: "Auto" }] }));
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
  status: string | null;
  messages: { id: string; itemType: string | null; text: string }[];
  progress: string[];
  toolEnds: Record<string, string>;
}

const report: {
  cases: Record<string, CaseResult>;
  passed: boolean;
  failures: string[];
  error?: string;
} = { cases: {}, passed: false, failures: [] };

const prompts = (): string[] =>
  existsSync(logPath)
    ? completeLines(readFileSync(logPath, "utf8"))
        .filter(Boolean)
        .flatMap((line) => {
          const entry = JSON.parse(line);
          return entry.event === "prompt" && typeof entry.text === "string" ? [entry.text] : [];
        })
    : [];

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: PROVIDER,
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== PROVIDER),
  clientFactory: (_provider, cli) => new CursorStandIn(cli),
  cacheExpiryCompaction: () => false,
});

let watchedTurn: string | null = null;
const progress: string[] = [];
agents.on("event", (event) => {
  if (event.type === "turn-started" && watchedTurn === "next") watchedTurn = event.turnId;
  if (event.type === "turn-progress" && event.turnId === watchedTurn) progress.push(event.detail);
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Steps",
      description: "Checks a reply that a step follows at the end of a turn.",
      avatarSeed: "steps",
      avatarHue: null,
      initialMessage: "First message.",
      provider: PROVIDER,
      model: MODEL,
    }),
  );
  await waitFor("the first turn to end", () => prompts().length > 0 && idle(agent.id));
  const threadId = store.list().find((item) => item.id === agent.id)?.threadId;
  if (!threadId) throw new Error("The agent has no chat thread.");

  const runCase = async (text: string): Promise<CaseResult> => {
    progress.length = 0;
    toolEnds.clear();
    watchedTurn = "next";
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
    const delivery = await waitFor(`the message "${text}" to settle`, () => {
      const found = agents.listQueue(agent.id).deliveries.find((item) => item.text === text);
      return found && ["completed", "failed", "interrupted", "cancelled"].includes(found.status) && idle(agent.id)
        ? found
        : null;
    });
    const page = database.readConversationPage(agent.id, threadId, { type: "latest" }, 200).messages;
    const result: CaseResult = {
      status: delivery.status,
      messages: page
        .filter((message) => message.turnId === watchedTurn && message.author === "assistant")
        .map((message) => ({ id: message.id, itemType: message.itemType ?? null, text: message.text })),
      progress: [...progress],
      toolEnds: Object.fromEntries(toolEnds),
    };
    report.cases[text] = result;
    return result;
  };

  const fail = (label: string, message: string) => report.failures.push(`${label}: ${message}`);
  const reply = (result: CaseResult, text: string) =>
    result.messages.find((message) => message.text.includes(text))?.itemType ?? "missing";

  const open = await runCase("OPEN-READ-AFTER-REPLY");
  if (open.status !== "completed") fail("open", `the message ended as ${open.status}.`);
  if (reply(open, "Hello! How can I help you today?") !== "final_answer")
    fail("open", `the reply shows as ${reply(open, "Hello! How can I help you today?")}, not as the answer.`);
  if (open.toolEnds["open-read"] !== "interrupted")
    fail("open", `the open read step ended as ${open.toolEnds["open-read"] ?? "never"}, not as interrupted.`);
  if (open.progress.at(-1) === GATHERING) fail("open", "the last step line still says that it gathers information.");

  const finished = await runCase("FINISHED-READ-AFTER-NOTE");
  if (reply(finished, "I check the notes first.") !== "commentary")
    fail("finished", `a note before a finished step shows as ${reply(finished, "I check the notes first.")}.`);
  if (finished.toolEnds["done-read"] !== "completed")
    fail("finished", `the finished read step ended as ${finished.toolEnds["done-read"] ?? "never"}.`);

  const plain = await runCase("PLAIN-REPLY");
  if (reply(plain, "Here is a plain reply.") !== "final_answer")
    fail("plain", `a plain reply shows as ${reply(plain, "Here is a plain reply.")}.`);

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
