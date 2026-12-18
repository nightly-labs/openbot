import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isProgressBubbleItemId } from "@openbot/contracts/conversation-narration";
import { AGENT_PROVIDERS, type ConversationMessage } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import { installFakeAgent } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-notes-switch-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-acp-notes-switch-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const executable = join(root, "bin", "opencode");
const PROVIDER = "opencode";
const MODEL = "feed/fake";
const NOTES = ["Password written, clicking Next.", "Password accepted, now at the 2FA page."];
const ANSWER = "Signed in.";

process.env.HOME = home;
process.env.OPENBOT_OPENCODE_PATH = executable;
mkdirSync(home, { recursive: true });
await installFakeAgent(executable, "acp-live-feed", { FAKE_LOG: join(root, "agent.jsonl") });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { requireProviderDriver } = await import("../src/backend/provider-drivers");
const { projectChatMessages } = await import("../apps/mobile/src/features/chat/model/chat-messages");

const DESKTOP_PROJECTION_MODULE = "../src/renderer/src/app-message-projection";
const DESKTOP_NARRATION_MODULE = "../src/renderer/src/features/conversation/narration-rows";

interface DesktopRow {
  kind: string;
  id: string;
  body: string;
}

interface DesktopProjectionModule {
  toAgentMessages(messages: readonly ConversationMessage[]): DesktopRow[];
}

interface DesktopNarrationModule {
  naturalThreadRows(
    messages: readonly DesktopRow[],
    provider: typeof PROVIDER,
    held: () => boolean,
    showAcpNotes: boolean,
  ): DesktopRow[];
}

const { toAgentMessages }: DesktopProjectionModule = await import(DESKTOP_PROJECTION_MODULE);
const { naturalThreadRows }: DesktopNarrationModule = await import(DESKTOP_NARRATION_MODULE);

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

interface Shown {
  phone: string[];
  desktop: string[];
}

const report: {
  stored: { id: string; itemType: string | null; text: string; oldRuleShowsIt: boolean }[];
  off: Shown | null;
  on: Shown | null;
  passed: boolean;
  failures: string[];
  error?: string;
} = { stored: [], off: null, on: null, passed: false, failures: [] };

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
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

const phoneUpdates = (messages: ConversationMessage[], acpNotes: boolean | undefined) =>
  projectChatMessages(messages, null, null, {
    provider: () => PROVIDER,
    ...(acpNotes === undefined ? {} : { acpNotes }),
  }).flatMap((row) => (row.kind === "message" && row.progress === true ? [row.body] : []));

const desktopUpdates = (messages: ConversationMessage[], showAcpNotes: boolean) => {
  const answerIds = new Set(messages.filter((message) => message.itemType !== "commentary").map(({ id }) => id));
  return naturalThreadRows(toAgentMessages(messages), PROVIDER, () => false, showAcpNotes).flatMap((row) =>
    row.kind === "text" && !answerIds.has(row.id) ? [row.body] : [],
  );
};

const sameList = (left: readonly string[], right: readonly string[]) =>
  left.length === right.length && left.every((value, index) => value === right[index]);

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Notes",
      description: "Checks the switch that shows ACP notes in the chat.",
      avatarSeed: "notes",
      avatarHue: null,
      initialMessage: "First message.",
      provider: PROVIDER,
      model: MODEL,
    }),
  );
  await waitFor("the first turn to end", () => idle(agent.id));
  const threadId = store.list().find((item) => item.id === agent.id)?.threadId;
  if (!threadId) throw new Error("The agent has no chat thread.");
  const prompt = "NOTES-BETWEEN-TOOLS";
  await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: prompt }));
  await waitFor("the notes turn to end", () => {
    const found = agents.listQueue(agent.id).deliveries.find((item) => item.text === prompt);
    return found?.status === "completed" && idle(agent.id);
  });
  const page = database.readConversationPage(agent.id, threadId, { type: "latest" }, 200).messages;
  const promptMessage = page.find((message) => message.author === "user" && message.text.includes(prompt));
  const turnMessages = page.filter(
    (message) => message.turnId !== undefined && message.turnId === promptMessage?.turnId,
  );
  report.stored = turnMessages
    .filter((message) => message.author === "assistant")
    .map((message) => ({
      id: message.id,
      itemType: message.itemType ?? null,
      text: message.text,
      oldRuleShowsIt: isProgressBubbleItemId(message.id, PROVIDER),
    }));

  const storedNotes = report.stored.filter((message) => message.itemType === "commentary").map(({ text }) => text);
  if (!sameList(storedNotes, NOTES))
    report.failures.push(`The ACP turn stored the notes ${JSON.stringify(storedNotes)}, not ${JSON.stringify(NOTES)}.`);
  if (!report.stored.some((message) => message.text === ANSWER && message.itemType !== "commentary"))
    report.failures.push("The ACP turn stored no answer.");
  if (report.stored.some((message) => message.oldRuleShowsIt))
    report.failures.push("The default rule shows an ACP item as an update; the check does not test the switch.");

  report.off = { phone: phoneUpdates(turnMessages, undefined), desktop: desktopUpdates(turnMessages, false) };
  const phoneOffExplicit = phoneUpdates(turnMessages, false);
  report.on = { phone: phoneUpdates(turnMessages, true), desktop: desktopUpdates(turnMessages, true) };

  if (report.off.phone.length > 0 || report.off.desktop.length > 0)
    report.failures.push(`With the switch off, the chat shows ACP notes: ${JSON.stringify(report.off)}.`);
  if (!sameList(phoneOffExplicit, report.off.phone))
    report.failures.push("On the phone, the switch off does not give the same rows as before.");
  if (!sameList(report.on.phone, NOTES))
    report.failures.push(`With the switch on, the phone shows ${JSON.stringify(report.on.phone)}.`);
  if (!sameList(report.on.desktop, NOTES))
    report.failures.push(`With the switch on, the desktop shows ${JSON.stringify(report.on.desktop)}.`);
  const phoneAnswers = projectChatMessages(turnMessages, null, null, {
    provider: () => PROVIDER,
    acpNotes: true,
  }).filter((row) => row.kind === "message" && row.body === ANSWER).length;
  const desktopAnswers = naturalThreadRows(toAgentMessages(turnMessages), PROVIDER, () => false, true).filter(
    (row) => row.kind === "text" && row.body === ANSWER,
  ).length;
  if (phoneAnswers !== 1 || desktopAnswers !== 1)
    report.failures.push(
      `With the switch on, the answer shows ${phoneAnswers} times on the phone and ${desktopAnswers} on the desktop.`,
    );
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
