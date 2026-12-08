import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, type ConversationMessage } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import { completeLines } from "./complete-lines";
import { installFakeAgent } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-live-feed-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-acp-live-feed-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const executable = join(root, "bin", "opencode");
const logPath = join(root, "agent.jsonl");
const PROVIDER = "opencode";
const MODEL = "feed/fake";

process.env.HOME = home;
process.env.OPENBOT_OPENCODE_PATH = executable;
mkdirSync(home, { recursive: true });
await installFakeAgent(executable, "acp-live-feed", { FAKE_LOG: logPath });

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

class OpenCodeStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = PROVIDER;
  readonly #real: AgentClient;

  constructor(cli: AgentCliInfo) {
    super();
    this.#real = requireProviderDriver(PROVIDER).createClient(cli, 10_000, {
      apiKey: () => null,
      customProviders: () => [],
      mcpServers: () => [],
    });
    this.#real.on("notification", (notification) => this.emit("notification", notification));
    this.#real.on("request", (request) => this.emit("request", request));
    this.#real.on("diagnostic", (message) => this.emit("diagnostic", message));
  }

  get contextCompaction() {
    return this.#real.contextCompaction;
  }

  get provisionalAnswers() {
    return this.#real.provisionalAnswers;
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
        return providerSync(() => decoder({ data: [{ model: MODEL, displayName: "Feed fake" }] }));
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

interface ShownState {
  itemType: string;
  status: string | undefined;
  body: string;
}

interface CaseResult {
  status: string | null;
  itemTypes: Record<string, string[]>;
  bodies: Record<string, string[]>;
  stored: Record<string, { itemType: string | null; text: string }>;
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
  clientFactory: (_provider, cli) => new OpenCodeStandIn(cli),
  cacheExpiryCompaction: () => false,
});

let watchedTurn: string | null = null;
let appliedRevision = -1;
const shown = new Map<string, ShownState>();
const itemTypes = new Map<string, string[]>();
const bodies = new Map<string, string[]>();
const record = (id: string, state: ShownState) => {
  const types = itemTypes.get(id) ?? [];
  if (types.at(-1) !== state.itemType) itemTypes.set(id, [...types, state.itemType]);
  const seen = bodies.get(id) ?? [];
  if (seen.at(-1) !== state.body) bodies.set(id, [...seen, state.body]);
};
const applySnapshot = (revision: number, messages: readonly ConversationMessage[]) => {
  if (revision < appliedRevision) return;
  appliedRevision = revision;
  for (const message of messages) {
    if (message.author !== "assistant" || message.turnId !== watchedTurn) continue;
    const state = { itemType: message.itemType ?? "none", status: message.status, body: message.text };
    shown.set(message.id, state);
    record(message.id, state);
  }
};
const applyDelta = (event: Extract<AgentEvent, { type: "conversation-delta" }>) => {
  if (event.revision <= appliedRevision || event.turnId !== watchedTurn) return;
  appliedRevision = event.revision;
  const previous = shown.get(event.messageId);
  const state = {
    itemType: previous?.itemType ?? event.itemType ?? "none",
    status: "streaming",
    body: (previous?.body ?? "") + event.delta,
  };
  shown.set(event.messageId, state);
  record(event.messageId, state);
};
agents.on("event", (event) => {
  if (event.type === "turn-started" && watchedTurn === "next") watchedTurn = event.turnId;
  if (event.type === "conversation") applySnapshot(event.snapshot.revision, event.snapshot.messages);
  if (event.type === "conversation-delta") applyDelta(event);
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Feed",
      description: "Checks what the chat shows while an ACP agent writes.",
      avatarSeed: "feed",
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
    shown.clear();
    itemTypes.clear();
    bodies.clear();
    watchedTurn = "next";
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
    const delivery = await waitFor(`the message "${text}" to settle`, () => {
      const found = agents.listQueue(agent.id).deliveries.find((item) => item.text === text);
      return found && ["completed", "failed", "interrupted", "cancelled"].includes(found.status) && idle(agent.id)
        ? found
        : null;
    });
    const page = database.readConversationPage(agent.id, threadId, { type: "latest" }, 200).messages;
    const stored = Object.fromEntries(
      page
        .filter((message) => message.turnId === watchedTurn && message.author === "assistant")
        .map((message) => [message.id, { itemType: message.itemType ?? null, text: message.text }]),
    );
    const result: CaseResult = {
      status: delivery.status,
      itemTypes: Object.fromEntries(itemTypes),
      bodies: Object.fromEntries(bodies),
      stored,
    };
    report.cases[text] = result;
    return result;
  };

  const REPLY = new Set(["final_answer", "agentMessage", "none"]);
  const check = (label: string, result: CaseResult) => {
    if (result.status !== "completed") report.failures.push(`${label}: the message ended as ${result.status}.`);
    for (const [id, types] of Object.entries(result.itemTypes)) {
      const firstReply = types.findIndex((type) => REPLY.has(type));
      if (firstReply >= 0 && types.slice(firstReply).includes("commentary"))
        report.failures.push(`${label}: ${id} showed as a reply and then as a step: ${JSON.stringify(types)}.`);
    }
    for (const [id, seen] of Object.entries(result.bodies)) {
      const final = result.stored[id]?.text ?? seen.at(-1) ?? "";
      const wrong = seen.find((body) => !final.startsWith(body));
      if (wrong !== undefined)
        report.failures.push(
          `${label}: ${id} showed ${JSON.stringify(wrong)}, not a start of ${JSON.stringify(final)}.`,
        );
    }
  };

  for (const name of ["NOTE-THEN-STEP", "THOUGHT-BETWEEN-TEXT", "THOUGHT-THEN-PLAN"]) check(name, await runCase(name));
  const note = Object.entries(report.cases["NOTE-THEN-STEP"]?.stored ?? {}).find(([id]) => id.endsWith(":assistant"));
  if (note?.[1].itemType !== "commentary" || note[1].text !== "I will list the files first.")
    report.failures.push(`NOTE-THEN-STEP: the note before the step is stored as ${JSON.stringify(note?.[1])}.`);
  const answer = Object.entries(report.cases["NOTE-THEN-STEP"]?.stored ?? {}).find(([id]) =>
    id.endsWith(":assistant:1"),
  );
  if (answer?.[1].itemType !== "final_answer" || answer[1].text !== "There is one file.")
    report.failures.push(`NOTE-THEN-STEP: the answer is stored as ${JSON.stringify(answer?.[1])}.`);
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
