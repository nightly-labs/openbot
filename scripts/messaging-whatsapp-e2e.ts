import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Boom } from "@hapi/boom";
import {
  DEFAULT_WHATSAPP_FAILURE_NOTICES,
  type MessagingConnection,
  NO_ANSWER_NOTICE_ITEM_TYPE,
  type WhatsAppLinkState,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText, sourceTranslateFor, type TranslatedLocale } from "@openbot/i18n/source";
import { registerSecretValue } from "@openbot/logging";
import {
  newStoreKey,
  WhatsAppAuthStore,
  WhatsAppStoreLocked,
  WhatsAppStoreUnreadable,
} from "@openbot/whatsapp/auth-store";
import {
  type AnyMessageContent,
  type BaileysEventMap,
  type BinaryNode,
  decryptMessageNode,
  type GroupMetadata,
  type MiscMessageGenerationOptions,
  proto,
  type SocketConfig,
  type UserFacingSocketConfig,
  type WAMessage,
} from "@openbot/whatsapp/baileys";
import { makeOpenBotSignalRepository } from "@openbot/whatsapp/signal-repository";
import { gc } from "bun";
import { Effect, Scope } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore, MESSAGING_LANE } from "../src/backend/mailbox-store";
import { type MessagingCredentials, MessagingService } from "../src/backend/messaging/messaging-service";
import { MessagingStatusPosts } from "../src/backend/messaging/messaging-status-posts";
import type { MessagingLink } from "../src/backend/messaging/messaging-store";
import { WhatsAppRefusedError } from "../src/backend/messaging/messaging-types";
import { WhatsAppChatState } from "../src/backend/messaging/whatsapp/whatsapp-chats";
import { whatsAppDriver } from "../src/backend/messaging/whatsapp/whatsapp-driver";
import { whatsAppInbound } from "../src/backend/messaging/whatsapp/whatsapp-events";
import { WHATSAPP_TEXT_LIMIT, whatsAppChunks } from "../src/backend/messaging/whatsapp/whatsapp-render";
import { WhatsAppRuntime } from "../src/backend/messaging/whatsapp/whatsapp-runtime";
import {
  backoffDelay,
  closeDecision,
  MESSAGE_ACK,
  NODE_HANDLING,
  type WhatsAppAck,
  WhatsAppSession,
  type WhatsAppSocket,
} from "../src/backend/messaging/whatsapp/whatsapp-session";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { RoutineResultStore } from "../src/backend/routine-results/routine-result-store";
import { createRoutineResults, resultText } from "../src/backend/routine-results/routine-results";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import { parseStartWhatsAppLinkInput, parseWhatsAppSenderInput } from "../src/main/ipc/messaging-inputs";

const reactionsOnly = process.argv.includes("--reactions-only");
const OUT = resolve(
  import.meta.dirname,
  "../.openbot-build",
  reactionsOnly ? "messaging-whatsapp-reactions-e2e" : "messaging-whatsapp-e2e",
);
const REPORT = join(OUT, "report.json");
const root = await mkdtemp(join(tmpdir(), "openbot-whatsapp-e2e-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const whatsappRoot = join(userData, "whatsapp");

const OWNER = "48600100200";
const OWNER_STATUS = { platform: "whatsapp", workspaceId: OWNER } as const;
const OWNER_JID = `${OWNER}@s.whatsapp.net`;
const OWNER_LID = "777001";
const FRIEND = "48600100300";
const MENU_CONTACT = "48600100888";
const UNCONFIRMED_CONTACT = "48600117557";
const STRANGER = "48600100400";
const LID_FRIEND = "48600100500";
const LID_FRIEND_CHAT = "999123@lid";
const LEAD = "48600100600";
const OTHER_LEAD = "48600100700";
const NO_COUNTRY_CODE = "600100800";
const LOCAL_NUMBER = "0501002003";
const LOCAL_NUMBER_FIXED = "972501002003";
const BRAZIL_TYPED = "5531988887777";
const BRAZIL_ACCOUNT = "553188887777";
const MEXICO_TYPED = "525512345678";
const MEXICO_ACCOUNT = "5215512345678";
const GROUP = "120363000000000001@g.us";
const OTHER_GROUP = "120363000000000002@g.us";
const PAIRING_CODE: string = "ABCD1234";
const lidDirectId = "IN-LID-DIRECT";
const DAY_MS = 24 * 60 * 60_000;
let clockOffset = 0;
let hostLocale: TranslatedLocale = "en";

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { steps: Step[]; passed: boolean; unverified: string[] } = {
  steps: [],
  passed: false,
  unverified: [
    "The real WhatsApp servers and the Signal sessions: a fake socket stands in for Baileys. scripts/whatsapp-signal-e2e.ts checks the crypto; only a live smoke with two phones proves interop.",
    "No provider runs. The test supplies the agent events and answers.",
    "Media download, also the download of a file at arrival: it needs WhatsApp's media servers. A file that the step writes stands in for the saved copy.",
  ],
};

async function step(name: string, run: () => Promise<unknown>): Promise<void> {
  if (!reactionsOnly) await reactionStep(name, run);
}

async function reactionStep(name: string, run: () => Promise<unknown>): Promise<void> {
  const entry: Step = { name, passed: false };
  report.steps.push(entry);
  try {
    entry.detail = await run();
    entry.passed = true;
  } catch (error) {
    entry.error = error instanceof Error ? error.message : String(error);
    throw error;
  }
}

async function until<T>(read: () => T | null | undefined | false, label: string, timeoutMs = 10_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${label}.`);
    await new Promise((resume) => setTimeout(resume, 25));
  }
}

interface Sent {
  jid: string;
  content: AnyMessageContent;
  id: string;
  quotedId: string | null;
}

class FakeSocket implements WhatsAppSocket {
  readonly #events = new EventEmitter();
  readonly #ws = new EventEmitter();
  readonly #phone: FakePhone;
  readonly config: UserFacingSocketConfig;
  ended = false;
  user: { id: string } | undefined;
  readonly ev = {
    on: <T extends keyof BaileysEventMap>(event: T, listener: (arg: BaileysEventMap[T]) => void) => {
      this.#events.on(event, listener);
    },
  };
  readonly ws: WhatsAppSocket["ws"] = this.#ws;
  readonly signalRepository = {
    lidMapping: {
      getPNForLID: async (lid: string) =>
        lid.startsWith("999") ? `${LID_FRIEND}@s.whatsapp.net` : lid.startsWith(OWNER_LID) ? OWNER_JID : null,
      getLIDForPN: async (pn: string) => (pn === `${LID_FRIEND}@s.whatsapp.net` ? LID_FRIEND_CHAT : null),
    },
  };

  constructor(phone: FakePhone, config: UserFacingSocketConfig) {
    this.#phone = phone;
    this.config = config;
  }

  emit<T extends keyof BaileysEventMap>(event: T, arg: BaileysEventMap[T]): void {
    if (this.ended) return;
    this.#ws.emit("frame");
    this.#events.emit(event, arg);
  }

  keepAlive(): void {
    if (!this.ended) this.#ws.emit("frame");
  }

  stallNode(): void {
    if (!this.ended)
      this.#ws.emit(NODE_HANDLING, { tag: "message", attrs: { id: "STALLED" } } satisfies BinaryNode, true);
  }

  boot(): void {
    if (this.#phone.offline) {
      this.close(408);
      return;
    }
    const me = this.config.auth.creds.me;
    if (me?.id) {
      this.user = { id: me.id };
      this.emit("connection.update", { connection: "open" });
      const first = this.#phone.onOpen;
      this.#phone.onOpen = null;
      if (first) this.receive([first]);
    } else this.emit("connection.update", { qr: `2@fake-qr-${this.#phone.sockets.length}` });
  }

  scan(): void {
    this.emit("creds.update", { me: { id: `${OWNER}:5@s.whatsapp.net`, lid: `${OWNER_LID}:5@lid`, name: "Ana" } });
    this.close(515);
  }

  close(code: number): void {
    this.emit("connection.update", {
      connection: "close",
      lastDisconnect: { error: new Boom("closed", { statusCode: code }), date: new Date() },
    });
  }

  receive(messages: WAMessage[], type: "notify" | "append" = "notify"): void {
    this.emit("messages.upsert", { messages, type });
  }

  async sendMessage(jid: string, content: AnyMessageContent, options?: MiscMessageGenerationOptions) {
    if (this.ended) throw new Error("socket closed");
    const id = options?.messageId ?? `SENT${this.#phone.sent.length}`;
    const dropsText = "text" in content && content.text === this.#phone.dropText;
    if (this.#phone.dropNext === jid || dropsText) {
      this.#phone.dropNext = null;
      this.#phone.dropText = null;
      this.#phone.lost.push({ jid, content, id, quotedId: null });
      setTimeout(() => this.close(428), 0);
      return { key: { remoteJid: jid, id, fromMe: true }, message: {} } satisfies WAMessage;
    }
    this.#phone.sent.push({ jid, content, id, quotedId: options?.quoted?.key.id ?? null });
    const error = this.#phone.refused.get(jid);
    if (!this.#phone.holdAcks)
      setTimeout(() => {
        this.#ws.emit(MESSAGE_ACK, { attrs: { id, ...(error ? { error } : {}) } } satisfies WhatsAppAck);
      }, 0);
    const text = "text" in content && typeof content.text === "string" ? content.text : "";
    const message: WAMessage = {
      key: { remoteJid: jid, id, fromMe: true },
      message: { conversation: text },
      messageTimestamp: Math.floor(Date.now() / 1_000),
    };
    return message;
  }

  async requestPairingCode(_phoneNumber: string): Promise<string> {
    const hold = this.#phone.holdPairing;
    if (!hold) return PAIRING_CODE;
    this.#phone.pairingWaits += 1;
    try {
      await hold;
      if (this.ended) throw new Error("socket closed");
      return PAIRING_CODE;
    } finally {
      this.#phone.pairingDone += 1;
    }
  }

  async logout(): Promise<void> {
    this.#phone.logouts += 1;
  }

  end(_error: Error | undefined): void {
    this.ended = true;
  }

  async groupFetchAllParticipating() {
    return { [GROUP]: group(GROUP, "Team"), [OTHER_GROUP]: group(OTHER_GROUP, "Family") };
  }

  async groupMetadata(jid: string): Promise<GroupMetadata> {
    return group(jid, jid === GROUP ? "Team" : "Family");
  }

  async onWhatsApp(...phoneNumbers: string[]) {
    this.#phone.lookups.push(...phoneNumbers);
    if (this.#phone.lookupFails) throw new Error("usync failed");
    return phoneNumbers.map((number) => ({
      jid: `${number === BRAZIL_TYPED ? BRAZIL_ACCOUNT : number === MEXICO_TYPED ? MEXICO_ACCOUNT : number}@s.whatsapp.net`,
      exists: !this.#phone.noAccount.has(number),
    }));
  }

  async updateMediaMessage(message: WAMessage): Promise<WAMessage> {
    return message;
  }
}

class FakePhone {
  readonly sockets: FakeSocket[] = [];
  readonly sent: Sent[] = [];
  readonly refused = new Map<string, string>();
  readonly noAccount = new Set<string>();
  readonly lookups: string[] = [];
  lookupFails = false;
  dropNext: string | null = null;
  dropText: string | null = null;
  holdAcks = false;
  readonly lost: Sent[] = [];
  logouts = 0;
  offline = false;
  onOpen: WAMessage | null = null;
  holdPairing: Promise<void> | null = null;
  pairingWaits = 0;
  pairingDone = 0;

  readonly create = (config: UserFacingSocketConfig): WhatsAppSocket => {
    const socket = new FakeSocket(this, config);
    this.sockets.push(socket);
    queueMicrotask(() => socket.boot());
    return socket;
  };

  current(): FakeSocket {
    const socket = this.sockets.findLast((candidate) => !candidate.ended);
    assert.ok(socket, "No open fake socket.");
    return socket;
  }

  textsTo(jid: string): string[] {
    return this.sent.flatMap((sent) =>
      sent.jid === jid && "text" in sent.content && typeof sent.content.text === "string" && !("edit" in sent.content)
        ? [sent.content.text]
        : [],
    );
  }

  reactedTo(messageId: string | null | undefined): boolean {
    return this.sent.some((sent) => "react" in sent.content && sent.content.react.key?.id === messageId);
  }

  reactionsTo(jid: string): number {
    return this.sent.filter((sent) => sent.jid === jid && "react" in sent.content).length;
  }
}

function group(id: string, subject: string): GroupMetadata {
  return { id, owner: undefined, subject, participants: [] };
}

let counter = 0;
function message(input: {
  chat: string;
  text: string;
  fromMe?: boolean;
  participant?: string;
  participantAlt?: string;
  remoteJidAlt?: string;
  mentions?: string[];
  quotedId?: string;
  quotedParticipant?: string;
  pushName?: string;
  id?: string;
}): WAMessage {
  counter += 1;
  const contextInfo =
    input.mentions || input.quotedId
      ? {
          ...(input.mentions ? { mentionedJid: input.mentions } : {}),
          ...(input.quotedId
            ? {
                stanzaId: input.quotedId,
                participant: input.quotedParticipant ?? null,
                quotedMessage: { conversation: "earlier" },
              }
            : {}),
        }
      : null;
  return {
    key: {
      remoteJid: input.chat,
      fromMe: input.fromMe ?? false,
      id: input.id ?? `IN${counter}`,
      ...(input.participant ? { participant: input.participant } : {}),
      ...(input.participantAlt ? { participantAlt: input.participantAlt } : {}),
      ...(input.remoteJidAlt ? { remoteJidAlt: input.remoteJidAlt } : {}),
    },
    message: contextInfo ? { extendedTextMessage: { text: input.text, contextInfo } } : { conversation: input.text },
    messageTimestamp: Math.floor(Date.now() / 1_000),
    pushName: input.pushName ?? "Someone",
  };
}

async function checkFailureOnOtherHost(notice: Sent): Promise<void> {
  const { jid, id, content } = notice;
  assert.ok("text" in content && typeof content.text === "string");
  assert.equal(content.linkPreview, null);
  assert.ok(!("mentions" in content));
  const chats = new WhatsAppChatState();
  chats.rememberMenu("APPROVAL", {
    chatJid: jid,
    threadKey: "dm",
    buttons: [{ action: "accept", label: "Approve", token: "approval" }],
  });
  const context = {
    me: { number: OWNER, lid: `${OWNER_LID}@lid` },
    openedAt: Date.now(),
    now: Date.now(),
    rules: {
      ownNumber: true,
      contacts: new Map<string, string>(),
      groups: new Set([GROUP]),
      readOnly: new Set<string>(),
      everyMessage: new Set([GROUP]),
    },
    chats,
    isOwnPost: () => false,
    threadOf: () => null,
    numberForLid: async () => null,
  };
  const incoming = {
    chat: jid,
    text: content.text,
    ...(jid === GROUP ? { participant: `${FRIEND}@s.whatsapp.net` } : { fromMe: true }),
  };
  assert.equal(await whatsAppInbound(message({ ...incoming, id }), context), null);
  const typed = await whatsAppInbound(message(incoming), context);
  assert.equal(typed?.type, jid === GROUP ? "message" : "action");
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

function memoryCredentials(): MessagingCredentials {
  const values = new Map<string, Record<string, string>>();
  return {
    keys: () => [...values.keys()],
    status: (connectionId) => (values.has(connectionId) ? "saved" : "missing"),
    get: (connectionId) => values.get(connectionId) ?? null,
    set: (connectionId, value) => Effect.sync(() => void values.set(connectionId, value)),
    clear: (connectionId) => Effect.sync(() => void values.delete(connectionId)),
    retain: (connectionIds) =>
      Effect.sync(() => {
        for (const key of values.keys()) if (!connectionIds.has(key)) values.delete(key);
      }),
  };
}

const credentials = memoryCredentials();
const phone = new FakePhone();

interface Booted {
  agents: AgentService;
  messaging: MessagingService;
  runtime: WhatsAppRuntime;
  mailbox: MailboxStore;
  database: OpenBotDatabase;
}

async function boot<T>(use: (services: Booted) => Promise<T>): Promise<T> {
  const database = new OpenBotDatabase(userData);
  const store = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
  const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(store.initialize());
  await runCauseEffect(mailbox.initialize());
  const agents = new AgentService({ store, mailbox, browser, sidebarLayout: sidebar });
  const runtime = new WhatsAppRuntime({
    root: whatsappRoot,
    createSocket: phone.create,
    makeSignalRepository: () => {
      throw new Error("Not used by the fake socket.");
    },
    fetchVersion: async () => null,
    now: () => Date.now() + clockOffset,
  });
  const messaging = new MessagingService({
    threads: agents.messaging,
    locale: () => hostLocale,
    agents: {
      listAgents: () => agents.listAgents(),
      respondToApproval: (input) => agents.respondToApproval(input),
      approvalExecutionThreadId: (requestId) => agents.approvalExecutionThreadId(requestId),
      onEvent: () => () => {},
      createAgentProfile: (input) => agents.createAgentProfile(input),
      createMemory: (input) => agents.createMemory(input),
      ensureDeletable: (agentId) => agents.ensureAgentDeletable(agentId),
      deleteAgent: (agentId) => agents.deleteAgent(agentId),
      sidebarChatIds: () => agents.sidebarChatIds(),
    },
    credentials,
    drivers: [whatsAppDriver({ runtime })],
    downloadsRoot: join(userData, "messaging-downloads"),
    statusPath: join(userData, "messaging-status.json"),
    whatsapp: runtime,
    sidebar,
  });
  await runCauseEffect(messaging.start());
  try {
    return await use({ agents, messaging, runtime, mailbox, database });
  } finally {
    await runCauseEffect(messaging.stop());
    await runCauseEffect(agents.stop());
    database.close();
    releaseClosedStores();
  }
}

function releaseClosedStores(): void {
  gc(true);
}

function openConnectionStore(): WhatsAppAuthStore {
  const values = credentials
    .keys()
    .map((key) => credentials.get(key))
    .find((candidate) => candidate?.storeId);
  assert.ok(values?.storeId && values.whatsappStoreKey, "No WhatsApp store.");
  return WhatsAppAuthStore.open({
    path: join(whatsappRoot, `${values.storeId}.db`),
    key: Buffer.from(values.whatsappStoreKey, "base64"),
  });
}

function journalPayload(entry: WAMessage): string {
  return JSON.stringify({ message: Buffer.from(proto.WebMessageInfo.encode(entry).finish()).toString("base64") });
}

function storeFile(agents: AgentService): string {
  const storeId = credentials.get(connectionId(agents))?.storeId;
  assert.ok(storeId, "The connection has no store id.");
  return join(whatsappRoot, `${storeId}.db`);
}

function connection(messaging: MessagingService): MessagingConnection | undefined {
  return messaging.whatsappOverview().connections.find((candidate) => candidate.workspaceId === OWNER);
}

function connectionId(agents: AgentService): string {
  const record = agents.messaging.store.connectionForWorkspace("whatsapp", OWNER);
  assert.ok(record, "No WhatsApp connection row.");
  return record.connectionId;
}

function received(agents: AgentService, chat: string, id: string): boolean {
  return agents.messaging.received(`messaging:${connectionId(agents)}:${chat}:${id}`);
}

interface HistoryRead {
  messages: {
    id: string;
    author: string;
    sentAt: string;
    text: string;
    files?: { name: string; path?: string }[];
    direction?: "incoming" | "outgoing";
  }[];
  note: string;
}

async function readHistory(
  agents: AgentService,
  args: { place: string; query?: string; before?: string },
): Promise<HistoryRead> {
  const result = await runCauseEffect(
    agents.messaging.outboundTool(
      "agent-whatsapp-e2e",
      { threadId: "thread-whatsapp-e2e", turnId: "turn-whatsapp-e2e" },
      "messaging_history",
      { connection: connectionId(agents), ...args },
      () => Effect.succeed([]),
    ),
  );
  const text = result.contentItems[0]?.text ?? "";
  assert.ok(result.success, text);
  return JSON.parse(text);
}

async function postAs(agents: AgentService, agentId: string, place: string, text: string): Promise<void> {
  const result = await runCauseEffect(
    agents.messaging.outboundTool(
      agentId,
      { threadId: `thread-${agentId}`, turnId: `turn-${agentId}` },
      "messaging_post",
      { connection: connectionId(agents), place, text },
      () => Effect.succeed([]),
    ),
  );
  assert.ok(result.success, result.contentItems[0]?.text);
}

async function leadReply(
  agents: AgentService,
  mailbox: MailboxStore,
  lead: string,
  agentId: string,
  post: string,
): Promise<{ agentId: string; prompt: string }> {
  const messaging = agents.messaging;
  const jid = `${lead}@s.whatsapp.net`;
  await postAs(agents, agentId, `+${lead}`, post);
  assert.ok(phone.textsTo(jid).includes(post), "The agent's post did not reach the lead.");
  const reply = message({ chat: jid, text: "Yes, please send it." });
  phone.current().receive([reply]);
  await until(() => received(agents, jid, reply.key.id ?? ""), "the lead's reply in a mailbox");
  const link = messaging.store.linkByKey(connectionId(agents), jid, "dm");
  assert.ok(link, "No conversation for the lead's reply.");
  const request = mailbox.unresolvedMessagingDeliveries(link.linkId)[0];
  assert.ok(request, "No request waits in the lead's chat.");
  const prepared = await runCauseEffect(messaging.prepare({ delivery: request.delivery, managedAttachments: [] }));
  assert.equal(phone.textsTo(jid).length, 1, "OpenBot wrote more than the agent's post to the lead.");
  return { agentId: link.agentId, prompt: prepared?.text ?? "" };
}

const OLD_ID = "IN-OLD";
let oldCopy = "";

async function linkState(messaging: MessagingService, done: (state: WhatsAppLinkState) => boolean, label: string) {
  return until(() => {
    const state = messaging.whatsappLinkState();
    return done(state) ? state : null;
  }, label);
}

async function run() {
  await step("pure rules: close codes, backoff, chunks and formatting", async () => {
    assert.equal(closeDecision(401, false, false, true), "fatal");
    assert.equal(closeDecision(403, false, false, true), "fatal");
    assert.equal(closeDecision(411, false, false, true), "fatal");
    assert.equal(closeDecision(440, false, false, true), "replaced");
    assert.equal(closeDecision(515, true, true, true), "restart");
    assert.equal(closeDecision(408, true, false, true), "restart");
    assert.equal(closeDecision(408, true, true, true), "timeout");
    assert.equal(closeDecision(408, false, true, true), "retry");
    assert.equal(closeDecision(428, false, false, true), "retry");
    assert.equal(closeDecision(undefined, false, false, true), "retry");
    assert.equal(closeDecision(408, true, false, false), "unreachable");
    assert.equal(closeDecision(428, true, false, false), "unreachable");
    assert.equal(closeDecision(515, true, false, false), "restart");
    const delays = [0, 1, 5, 20].map((attempt) => [backoffDelay(attempt, () => 0), backoffDelay(attempt, () => 1)]);
    assert.deepEqual(delays[0], [1_500, 2_500]);
    assert.ok((delays[3]?.[1] ?? 0) <= 37_500 && (delays[3]?.[0] ?? 0) >= 22_500, "The backoff is not capped.");
    const long = `# Title\n**bold** and *italic* and ~~gone~~ [site](https://example.com)\n${"word ".repeat(2_000)}\n\`\`\`\ncode **kept**\n\`\`\``;
    const chunks = whatsAppChunks(long);
    assert.ok(chunks.length >= 3 && chunks.every((chunk) => chunk.length <= WHATSAPP_TEXT_LIMIT + 4));
    assert.ok(chunks[0]?.startsWith("*Title*\n*bold* and _italic_ and ~gone~ site (https://example.com)"));
    assert.ok(chunks.at(-1)?.includes("code **kept**"), "Text inside a code block changed.");
    return { delays, chunks: chunks.length };
  });

  await step("store: values are sealed, a second opener is locked out, a wrong key cannot read", async () => {
    const path = join(root, "store-check.db");
    const key = newStoreKey();
    const store = WhatsAppAuthStore.open({ path, key });
    store.creds.me = { id: `${OWNER}:9@s.whatsapp.net`, name: "Ana" };
    store.saveCreds();
    await store.state.keys.set({ session: { "48600100300.0": new Uint8Array([1, 2, 3]) } });
    assert.throws(() => WhatsAppAuthStore.open({ path, key }), WhatsAppStoreLocked);
    store.close();
    releaseClosedStores();
    const raw = readFileSync(path);
    assert.ok(!raw.includes(Buffer.from(OWNER)), "The store file holds the phone number in clear text.");
    assert.ok(!raw.includes(Buffer.from("noiseKey")), "The store file holds the creds in clear text.");
    assert.throws(() => WhatsAppAuthStore.open({ path, key: newStoreKey() }), WhatsAppStoreUnreadable);
    releaseClosedStores();
    const again = WhatsAppAuthStore.open({ path, key });
    assert.equal(again.creds.me?.id, `${OWNER}:9@s.whatsapp.net`);
    const session = await again.state.keys.get("session", ["48600100300.0"]);
    assert.deepEqual([...(session["48600100300.0"] ?? [])], [1, 2, 3]);
    again.close();
    return { sealed: true };
  });

  await boot(async ({ agents, messaging, runtime, mailbox, database }) => {
    await step("link without network: the link fails as unavailable, not as an expired code", async () => {
      phone.offline = true;
      await runCauseEffect(messaging.startWhatsAppLink(parseStartWhatsAppLinkInput({ method: "qr", ownNumber: true })));
      const failed = await linkState(messaging, (state) => state.status === "failed", "the failed link");
      phone.offline = false;
      assert.equal(failed.error, "unavailable");
      assert.equal(messaging.whatsappOverview().connections.length, 0, "A failed link left a connection.");
      return { error: failed.error };
    });

    await reactionStep("link by QR code: the scan pairs, WhatsApp restarts, and the number connects", async () => {
      assert.throws(() => parseStartWhatsAppLinkInput({ method: "code", phoneNumber: "12", ownNumber: true }));
      const started = await runCauseEffect(
        messaging.startWhatsAppLink(parseStartWhatsAppLinkInput({ method: "qr", ownNumber: true })),
      );
      assert.equal(started.status, "waiting");
      const waiting = await linkState(messaging, (state) => state.qr !== null, "a QR code");
      assert.match(waiting.qr ?? "", /^2@fake-qr-/u);
      assert.equal(phone.current().config.browser?.[1], "OpenBot", "A QR link does not show as OpenBot.");
      const early = message({ chat: OWNER_JID, fromMe: true, text: "first message after the link" });
      phone.onOpen = early;
      phone.current().scan();
      const linked = await linkState(messaging, (state) => state.status === "linked", "the link");
      assert.equal(linked.workspaceId, OWNER);
      const sockets = phone.sockets.length;
      const live = await until(
        () => connection(messaging)?.state === "connected" && connection(messaging),
        "connected",
      );
      assert.equal(phone.sockets.length, sockets, "The connection opened a second socket after the link.");
      await until(
        () => phone.textsTo(OWNER_JID).some((text) => text.includes("Write here to ask your agents.")),
        "the welcome message in the owner's own chat",
      );
      await until(
        () => phone.textsTo(OWNER_JID).some((text) => text.includes("No agent can answer here yet")),
        "the answer to the message that came before the transport listened",
      );
      const answer = phone.sent.find(
        (sent) => sent.jid === OWNER_JID && "text" in sent.content && sent.content.text.includes("No agent can answer"),
      );
      assert.equal(answer?.quotedId, early.key.id, "The answer in the owner's own chat does not quote the message.");
      assert.equal(live.platform, "whatsapp");
      assert.ok(existsSync(storeFile(agents)), "The connection has no store file.");
      const account = messaging.whatsappOverview().accounts[0];
      assert.equal(account?.ownNumber, true);
      return { workspaceName: live.workspaceName, state: live.state };
    });

    await step("no orchestrator: an allowed contact gets no setup text from the owner's number (#11438)", async () => {
      const input = parseWhatsAppSenderInput({
        workspaceId: OWNER,
        sender: { id: FRIEND, kind: "contact", name: "Ewa" },
      });
      await runCauseEffect(messaging.addWhatsAppSender(input.workspaceId, input.sender));
      const friendJid = `${FRIEND}@s.whatsapp.net`;
      const ownBefore = phone.textsTo(OWNER_JID).filter((text) => text.includes("No agent can answer")).length;
      phone.current().receive([message({ chat: friendJid, text: "Is the meeting still on?" })]);
      phone.current().receive([message({ chat: OWNER_JID, fromMe: true, text: "marker 0" })]);
      await until(
        () => phone.textsTo(OWNER_JID).filter((text) => text.includes("No agent can answer")).length > ownBefore,
        "the notice in the owner's own chat",
      );
      assert.equal(phone.textsTo(friendJid).length, 0, "OpenBot wrote setup text to an allowed contact.");
      await runCauseEffect(messaging.removeWhatsAppSender(OWNER, input.sender.id));
      return { contactPosts: 0 };
    });

    await step("no orchestrator: a lead's reply to an agent's post reaches that agent (#9978)", async () => {
      await runCauseEffect(messaging.addWhatsAppSender(OWNER, { id: LEAD, kind: "contact", name: "Lead" }));
      const sales = await runCauseEffect(
        agents.createAgentProfile({
          name: "Sales",
          description: "Writes to leads.",
          avatarSeed: "sales",
          avatarHue: null,
        }),
      );
      const post = "Hello, do you still need the offer?";
      const reply = await leadReply(agents, mailbox, LEAD, sales.id, post);
      assert.equal(reply.agentId, sales.id, "The reply did not reach the agent that posted.");
      assert.ok(reply.prompt.includes(`OpenBot, a post of yours: ${post}`), "The agent does not see its own post.");
      await runCauseEffect(messaging.removeWhatsAppSender(OWNER, LEAD));
      await postAs(agents, sales.id, OWNER_JID, "Your morning report.");
      const notices = () => phone.textsTo(OWNER_JID).filter((text) => text.includes("No agent can answer")).length;
      const before = notices();
      phone.current().receive([message({ chat: OWNER_JID, fromMe: true, text: "Thanks, and the leads?" })]);
      await until(() => notices() > before, "the setup text in the owner's own chat");
      assert.equal(
        agents.messaging.store.linkByKey(connectionId(agents), OWNER_JID, "dm"),
        null,
        "An agent's post took the owner's own chat.",
      );
      return { agent: "Sales", ownChat: "setup text" };
    });

    await reactionStep("orchestrator: one WhatsApp Orchestrator answers new conversations", async () => {
      const added = await runCauseEffect(messaging.addWhatsAppOrchestrator({}));
      const agent = agents.listAgents().find((candidate) => candidate.id === added.agentId);
      assert.equal(agent?.name, "WhatsApp Orchestrator");
      assert.equal(connection(messaging)?.orchestratorAgentId, added.agentId);
      return { agentId: added.agentId };
    });

    await step("group requests leave room for a direct reply on a linked number (#34261)", async () => {
      const agentId = connection(messaging)?.orchestratorAgentId;
      assert.ok(agentId);
      const contact = "48600100990";
      const chat = `${contact}@s.whatsapp.net`;
      const connectionKey = connectionId(agents);
      await runCauseEffect(messaging.addWhatsAppSender(OWNER, { id: contact, kind: "contact", name: "Jan" }));
      const groupRequest = (authorId: string, id: string) =>
        runCauseEffect(
          agents.messaging.receive({
            connectionId: connectionKey,
            agentId,
            platformChannelId: GROUP,
            threadKey: id,
            isDirect: false,
            title: "Team",
            text: id,
            sourcePaths: [],
            origin: { authorId, authorName: "Member", platformMessageId: id },
            idempotencyKey: `messaging:${connectionKey}:${GROUP}:${id}`,
          }),
        );
      const direct = async (text: string) => {
        const entry = message({ chat, text });
        const id = entry.key.id ?? "";
        phone.current().receive([entry]);
        await until(() => received(agents, chat, id), text);
        return id;
      };
      const running = await groupRequest(contact, "group-running");
      assert.equal(running.status, "queued");
      await runCauseEffect(mailbox.markStarting(running.deliveryId));
      await runCauseEffect(mailbox.markRunning(running.deliveryId, "turn-group-running"));
      const waiting = await groupRequest(contact, "group-waiting");
      assert.equal(waiting.status, "queued");
      assert.equal((await groupRequest(contact, "group-third")).status, "busy");
      const first = await direct("When is the meeting?");
      const second = await direct("Please check the invite.");
      const third = await direct("I need the time in Warsaw.");
      const link = agents.messaging.store.linkByKey(connectionKey, chat, "dm");
      assert.ok(link);
      const open = () => mailbox.unresolvedMessagingDeliveries(link.linkId);
      const requests = open();
      assert.equal(requests.length, 2);
      const followUp = requests[1];
      assert.ok(followUp);
      assert.deepEqual(mailbox.messagingOrigin(followUp.delivery.id)?.mergedMessageIds, [third]);
      assert.equal(phone.textsTo(chat).length, 0);
      const next = () => mailbox.nextQueued(agentId, MESSAGING_LANE)?.delivery.id;
      await runCauseEffect(mailbox.markTerminal(running.deliveryId, "completed", null));
      assert.equal(next(), waiting.deliveryId);
      await runCauseEffect(mailbox.markStarting(waiting.deliveryId));
      await runCauseEffect(mailbox.markTerminal(waiting.deliveryId, "completed", null));
      assert.equal(next(), requests[0]?.delivery.id);
      await finishMessage(chat, first, "turn-direct-time", "At noon.");
      await until(() => phone.textsTo(chat).includes("At noon."), "the first direct reply");
      assert.equal(next(), followUp.delivery.id);
      await finishMessage(chat, second, "turn-direct-zone", "At noon in Warsaw.");
      await until(
        () => phone.textsTo(chat).includes("At noon in Warsaw."),
        "the direct reply after both group requests",
      );
      assert.deepEqual(phone.textsTo(chat), ["At noon.", "At noon in Warsaw."]);

      const groups: string[] = [];
      for (let index = 0; index < 19; index++) {
        const result = await groupRequest(`member-${index}`, `group-limit-${index}`);
        assert.equal(result.status, "queued");
        groups.push(result.deliveryId);
      }
      assert.equal((await groupRequest("member-19", "group-limit-19")).status, "busy");
      const reserved = await direct("Can you still reply?");
      assert.equal(open().length, 1);
      const other = "48600100991";
      await runCauseEffect(messaging.addWhatsAppSender(OWNER, { id: other, kind: "contact", name: "Ada" }));
      const otherChat = `${other}@s.whatsapp.net`;
      const refused = message({ chat: otherChat, text: "One more request" });
      phone.current().receive([refused]);
      await until(
        () =>
          phone.sent.some(
            ({ content }) =>
              "react" in content && content.react.key?.id === refused.key.id && content.react.text === "❌",
          ),
        "the full queue reaction",
      );
      assert.equal(received(agents, otherChat, refused.key.id ?? ""), false);
      await runCauseEffect(messaging.removeWhatsAppSender(OWNER, other));
      for (const id of groups) mailbox.cancelNow(agentId, id);
      assert.equal(next(), open()[0]?.delivery.id);
      await finishMessage(chat, reserved, "turn-reserved", "Yes, I can.");
      await until(() => phone.textsTo(chat).includes("Yes, I can."), "the reply after cancellation");
      await runCauseEffect(messaging.removeWhatsAppSender(OWNER, contact));
      return { groupRequests: groups.length, directReplies: phone.textsTo(chat) };
    });

    await step("orchestrator: a lead's reply to a teammate's post names the teammate (#9978)", async () => {
      await runCauseEffect(messaging.addWhatsAppSender(OWNER, { id: OTHER_LEAD, kind: "contact", name: "Lead" }));
      const sales = agents.listAgents().find((agent) => agent.name === "Sales");
      assert.ok(sales, "No Sales agent.");
      const post = "Hello, the offer is ready.";
      const reply = await leadReply(agents, mailbox, OTHER_LEAD, sales.id, post);
      assert.equal(
        reply.agentId,
        connection(messaging)?.orchestratorAgentId,
        "The orchestrator lost the conversation.",
      );
      assert.ok(
        reply.prompt.includes(`OpenBot, a post by your teammate Sales: ${post}`),
        "The orchestrator does not know which teammate wrote to the lead.",
      );
      await runCauseEffect(messaging.removeWhatsAppSender(OWNER, OTHER_LEAD));
      return { agent: "WhatsApp Orchestrator", teammate: "Sales" };
    });

    await step("contact with no account: a post fails and is not sent, as WhatsApp answers (#13597)", async () => {
      const sales = agents.listAgents().find((agent) => agent.name === "Sales");
      assert.ok(sales, "No Sales agent.");
      const jid = `${NO_COUNTRY_CODE}@s.whatsapp.net`;
      try {
        phone.noAccount.add(NO_COUNTRY_CODE);
        phone.lookupFails = true;
        await runCauseEffect(
          messaging.addWhatsAppSender(OWNER, { id: NO_COUNTRY_CODE, kind: "contact", name: "Marta" }),
        );
        const unknownBefore = phone.lookups.filter((number) => number === NO_COUNTRY_CODE).length;
        await postAs(agents, sales.id, jid, "Sent while WhatsApp does not answer.");
        assert.equal(phone.textsTo(jid).length, 1, "A post did not go out while the account check had no answer.");
        assert.equal(
          phone.lookups.filter((number) => number === NO_COUNTRY_CODE).length - unknownBefore,
          1,
          "One post asked WhatsApp more than once about the same contact.",
        );
        phone.lookupFails = false;
        const refused = await runCauseEffect(
          agents.messaging.outboundTool(
            sales.id,
            { threadId: `thread-${sales.id}`, turnId: `turn-${sales.id}` },
            "messaging_post",
            { connection: connectionId(agents), place: jid, text: "Nobody gets this." },
            () => Effect.succeed([]),
          ),
        );
        const text = refused.contentItems[0]?.text ?? "";
        assert.ok(text.includes("OpenBot sent nothing"), `The agent was not told that the post failed: ${text}`);
        assert.ok(text.includes("country code"), "The agent was not told about the country code.");
        assert.equal(phone.textsTo(jid).length, 1, "A post to a number with no account went out.");
        await runCauseEffect(messaging.addWhatsAppSender(OWNER, { id: FRIEND, kind: "contact", name: "Ewa" }));
        const friendJid = `${FRIEND}@s.whatsapp.net`;
        const lookupsBefore = phone.lookups.filter((number) => number === FRIEND).length;
        await postAs(agents, sales.id, friendJid, "First post.");
        await postAs(agents, sales.id, friendJid, "Second post.");
        assert.equal(phone.textsTo(friendJid).length, 2, "A post to a contact with an account did not go out.");
        assert.equal(
          phone.lookups.filter((number) => number === FRIEND).length - lookupsBefore,
          1,
          "OpenBot asked WhatsApp again about a contact it already checked on this connection.",
        );
        const contacts = messaging.whatsappOverview().accounts[0]?.allowedSenders.map((sender) => sender.id) ?? [];
        assert.ok(contacts.includes(NO_COUNTRY_CODE), "OpenBot removed the saved contact.");
        return { refused: true, lookupsPerContact: 1 };
      } finally {
        phone.lookupFails = false;
        phone.noAccount.clear();
        await runCauseEffect(messaging.removeWhatsAppSender(OWNER, NO_COUNTRY_CODE));
        await runCauseEffect(messaging.removeWhatsAppSender(OWNER, FRIEND));
      }
    });

    await step(
      "local number with a leading 0: Add contact and posts refuse it, also with no lookup (#19488)",
      async () => {
        const sales = agents.listAgents().find((agent) => agent.name === "Sales");
        assert.ok(sales, "No Sales agent.");
        const localJid = `${LOCAL_NUMBER}@s.whatsapp.net`;
        const fixedJid = `${LOCAL_NUMBER_FIXED}@s.whatsapp.net`;
        try {
          phone.lookupFails = true;
          for (const typed of [LOCAL_NUMBER, `00${FRIEND}`])
            await assert.rejects(
              runCauseEffect(messaging.addWhatsAppSender(OWNER, { id: typed, kind: "contact", name: "Noa" })),
              /country code/u,
              `Add contact saved ${typed}.`,
            );
          const saved = () => messaging.whatsappOverview().accounts[0]?.allowedSenders.map((sender) => sender.id) ?? [];
          assert.ok(!saved().includes(LOCAL_NUMBER), "Add contact saved a number with a leading 0.");
          agents.messaging.store.addAllowedSender(connectionId(agents), {
            id: LOCAL_NUMBER,
            kind: "contact",
            name: "Noa",
          });
          const lookupsBefore = phone.lookups.length;
          const refused = await runCauseEffect(
            agents.messaging.outboundTool(
              sales.id,
              { threadId: `thread-${sales.id}`, turnId: `turn-${sales.id}` },
              "messaging_post",
              { connection: connectionId(agents), place: localJid, text: "Nobody gets this." },
              () => Effect.succeed([]),
            ),
          );
          const text = refused.contentItems[0]?.text ?? "";
          assert.ok(text.includes("OpenBot sent nothing"), `The agent was not told that the post failed: ${text}`);
          assert.ok(text.includes("country code"), "The agent was not told about the country code.");
          assert.equal(phone.textsTo(localJid).length, 0, "A post to a number with a leading 0 went out.");
          assert.equal(phone.lookups.length, lookupsBefore, "OpenBot asked WhatsApp about a number with a leading 0.");
          await runCauseEffect(messaging.removeWhatsAppSender(OWNER, LOCAL_NUMBER));
          assert.ok(!saved().includes(LOCAL_NUMBER), "The saved contact with a leading 0 could not be removed.");
          phone.lookupFails = false;
          await runCauseEffect(
            messaging.addWhatsAppSender(OWNER, { id: LOCAL_NUMBER_FIXED, kind: "contact", name: "Noa" }),
          );
          await postAs(agents, sales.id, fixedJid, "Sent with the country code.");
          assert.equal(phone.textsTo(fixedJid).length, 1, "A post to the number with its country code did not go out.");
          return { refusedTyped: 2, refusedPosts: 1, postsAfterFix: 1 };
        } finally {
          phone.lookupFails = false;
          await runCauseEffect(messaging.removeWhatsAppSender(OWNER, LOCAL_NUMBER));
          await runCauseEffect(messaging.removeWhatsAppSender(OWNER, LOCAL_NUMBER_FIXED));
        }
      },
    );

    await reactionStep("own chat: the owner's message reaches the orchestrator and gets 👀", async () => {
      const first = message({ chat: OWNER_JID, fromMe: true, text: "What is on my calendar?" });
      phone.current().receive([first]);
      await until(() => received(agents, OWNER_JID, first.key.id ?? ""), "the owner's message in the mailbox");
      await until(() => phone.reactionsTo(OWNER_JID) === 1, "the received reaction");
      const link = agents.messaging.store.linkByKey(connectionId(agents), OWNER_JID, "dm");
      assert.ok(link, "No conversation for the owner's chat.");
      return { linkId: link.linkId };
    });

    await reactionStep("echo guard: OpenBot's own post in the owner's chat is not a new request", async () => {
      const own = phone.sent.at(-1);
      assert.ok(own);
      phone.current().receive([message({ chat: OWNER_JID, fromMe: true, text: "👀", id: own.id })]);
      phone.current().receive([message({ chat: OWNER_JID, fromMe: true, text: "echo", id: own.id })], "append");
      const otherStatus = message({ chat: OWNER_JID, fromMe: true, text: "Working on it…\n\nReply stop to stop." });
      const otherAnswer = message({ chat: OWNER_JID, fromMe: true, text: `Here you go.\n${"\u2800".repeat(36)}` });
      const t = sourceTranslateFor("pt");
      const otherPosts = [
        otherStatus,
        otherAnswer,
        ...[
          t("status.messaging.whatsappWelcomeOwn"),
          t("error.provider.codexThreadInUse"),
          t("status.messaging.whatsappWelcomeDedicated"),
        ].map((text) => message({ chat: OWNER_JID, fromMe: true, text })),
      ];
      phone.current().receive(otherPosts);
      const later = message({ chat: OWNER_JID, fromMe: true, text: "And tomorrow?" });
      phone.current().receive([later]);
      await until(() => received(agents, OWNER_JID, later.key.id ?? ""), "the later message");
      assert.equal(received(agents, OWNER_JID, own.id), false, "An own post was read as a request.");
      for (const other of otherPosts)
        assert.equal(received(agents, OWNER_JID, other.key.id ?? ""), false, "Another OpenBot's post was a request.");
      const told = () => phone.textsTo(OWNER_JID).filter((text) => text.startsWith("Another OpenBot is linked")).length;
      await until(() => told() === 1, "one notice about the other OpenBot");
      return { echoId: own.id, otherOpenBotNotices: told() };
    });

    await step(
      "held messages: after a wake, a synced number answers what WhatsApp held; a new link does not",
      async () => {
        const handle = runtime.get(credentials.get(connectionId(agents))?.storeId ?? "");
        assert.ok(handle, "No open store.");
        const journaled = (id: string | null | undefined) =>
          handle.store.unhandled().some((entry) => entry.dedupKey === `${OWNER_JID}:${id}`);
        const held = (text: string, minutesAgo: number) => {
          const sent = message({ chat: OWNER_JID, fromMe: true, text });
          sent.messageTimestamp = Math.floor((Date.now() - minutesAgo * 60_000) / 1_000);
          return sent;
        };
        const readUpTo = async (label: string) => {
          const marker = message({ chat: OWNER_JID, fromMe: true, text: label });
          phone.current().receive([marker]);
          await until(() => journaled(marker.key.id), label);
        };

        const history = held("from before the link", 5);
        phone.current().receive([history], "append");
        await readUpTo("a live message on the new link");
        assert.equal(journaled(history.key.id), false, "A new link answered a message from its history.");

        const sockets = phone.sockets.length;
        messaging.resume();
        await until(() => phone.sockets.length > sockets && connection(messaging)?.state === "connected", "the wake");
        const recent = held("written while the computer slept", 5);
        const old = held("written long before the wake", 30);
        const stale = held("written two days before the wake", 2 * 24 * 60);
        const expired = held("written before the history keep window", 91 * 24 * 60);
        phone.current().receive([expired, stale, old, recent], "append");
        await readUpTo("a live message after the wake");
        assert.equal(journaled(recent.key.id), true, "A message that WhatsApp held during the sleep was dropped.");
        assert.equal(journaled(old.key.id), false, "A message older than the held-message window was answered.");
        assert.equal(journaled(stale.key.id), false, "A message older than one day was answered.");
        const saved = new Set(
          agents.messaging.history.recent(connectionId(agents), OWNER_JID, null, 200).map((entry) => entry.id),
        );
        assert.ok(saved.has(history.key.id ?? ""), "A message from the history of a new link was not saved.");
        assert.ok(saved.has(old.key.id ?? ""), "A message older than the held-message window was not saved.");
        assert.ok(saved.has(stale.key.id ?? ""), "A message older than one day was not saved (#20975).");
        assert.equal(saved.has(expired.key.id ?? ""), false, "A message older than the history keep window was saved.");
        return { history: false, recent: true, old: false, stale: false, saved: true };
      },
    );

    await step("status post: a number with the setting off gets no “Working on it…” post", async () => {
      const link = agents.messaging.store.linkByKey(connectionId(agents), OWNER_JID, "dm");
      assert.ok(link, "No conversation for the owner's chat.");
      const request = mailbox.unresolvedMessagingDeliveries(link.linkId)[0];
      assert.ok(request, "No request waits in the owner's chat.");
      await runCauseEffect(mailbox.markStarting(request.delivery.id));
      const scope = Effect.runSync(Scope.make());
      const start = (turnId: string) =>
        agents.messaging.event({ type: "turn-started", agentId: link.agentId, threadId: link.threadId, turnId }, scope);
      const working = () =>
        phone.sent.filter(
          (sent) =>
            sent.jid === OWNER_JID &&
            "text" in sent.content &&
            typeof sent.content.text === "string" &&
            sent.content.text.includes("Working on it"),
        ).length;
      const before = working();
      assert.equal(messaging.whatsappOverview().accounts[0]?.workingMessage, true, "The post is not on by default.");
      await runCauseEffect(messaging.setWhatsAppWorkingMessage(OWNER, false));
      assert.equal(messaging.whatsappOverview().accounts[0]?.workingMessage, false);
      start("turn-without-status-post");
      await runCauseEffect(messaging.setWhatsAppWorkingMessage(OWNER, true));
      assert.equal(messaging.whatsappOverview().accounts[0]?.workingMessage, true);
      start("turn-with-status-post");
      await until(() => working() > before, "the “Working on it…” post");
      assert.equal(working(), before + 1, "A number with the setting off got a “Working on it…” post.");
      const input = { platform: "whatsapp", workspaceId: OWNER } as const;
      const custom = "Já estou vendo isso, chefe…";
      try {
        hostLocale = "pt";
        const original = await runCauseEffect(messaging.statusMessages(input));
        const t = sourceTranslateFor("pt");
        assert.equal(original.defaults.working, t("status.messaging.working"));
        await runCauseEffect(messaging.statusMessages({ ...input, texts: { ...original.texts, working: custom } }));
        start("turn-custom-working");
        await until(
          () =>
            phone.sent.some(
              ({ jid, content }) =>
                jid === OWNER_JID &&
                "text" in content &&
                content.text === `${custom}\n\n${t("status.messaging.whatsappStopMenu")}`,
            ),
          "the custom post and the Portuguese stop command",
        );
        await runCauseEffect(messaging.statusMessages({ ...input, texts: { ...original.texts, working: "  " } }));
        start("turn-translated-working");
        await until(
          () =>
            phone.sent.some(
              ({ jid, content }) =>
                jid === OWNER_JID &&
                "text" in content &&
                content.text === `${original.defaults.working}\n\n${t("status.messaging.whatsappStopMenu")}`,
            ),
          "the translated default after reset",
        );
      } finally {
        hostLocale = "en";
      }
      await runCauseEffect(mailbox.restoreQueued(request.delivery.id));
      return { posts: working() - before, custom, reset: true };
    });

    const failRequest = async (link: MessagingLink, turnId: string, error: string) => {
      const request = mailbox.unresolvedMessagingDeliveries(link.linkId)[0];
      assert.ok(request, "No request waits in the chat.");
      await runCauseEffect(mailbox.markStarting(request.delivery.id));
      const scope = Effect.runSync(Scope.make());
      const turn = { agentId: link.agentId, threadId: link.threadId, turnId };
      agents.messaging.event({ type: "turn-started", ...turn }, scope);
      await runCauseEffect(mailbox.markTerminal(request.delivery.id, "failed", error));
      agents.messaging.event({ type: "turn-completed", ...turn, status: "failed" }, scope);
      assert.equal(mailbox.getDelivery(request.delivery.id)?.delivery.error, error);
    };

    await step("failed turn: the chat gets the catalog reason, never the provider's own text (#11303)", async () => {
      const link = agents.messaging.store.linkByKey(connectionId(agents), OWNER_JID, "dm");
      assert.ok(link, "No conversation for the owner's chat.");
      const texts = () =>
        phone.sent.flatMap((sent) =>
          sent.jid === OWNER_JID && "text" in sent.content && typeof sent.content.text === "string"
            ? [sent.content.text]
            : [],
        );
      const failTurn = (turnId: string, error: string) => failRequest(link, turnId, error);
      const signIn = sourceText("error.provider.signInExpired", { provider: "Claude" });
      await failTurn("turn-sign-in-expired", signIn);
      await until(() => texts().includes(signIn), "the sign-in reason");
      const general = sourceText("status.messaging.failed");
      const generalPosts = () => texts().filter((text) => text === general).length;
      const before = generalPosts();
      await failTurn("turn-provider-text", "Claude Code failed: /home/ana/.claude/settings.json is not valid.");
      await until(() => generalPosts() > before, "the general text");
      assert.ok(!texts().some((text) => text.includes("/home/ana")), "The provider's own text reached WhatsApp.");
      const failNewTurn = async (turnId: string, error: string) => {
        const request = message({ chat: OWNER_JID, fromMe: true, text: `request for ${turnId}` });
        phone.current().receive([request]);
        await until(() => received(agents, OWNER_JID, request.key.id ?? ""), `the request for ${turnId}`);
        await failTurn(turnId, error);
      };
      const endpointStall = sourceText("error.agent.turnStalled", { provider: "My Lab" });
      await failNewTurn("turn-endpoint-stalled", endpointStall);
      await until(() => texts().includes(endpointStall), "the stall reason that names the endpoint (#28693)");
      const stalled = sourceText("status.messaging.stalled");
      const stalledPosts = () => texts().filter((text) => text === stalled).length;
      const beforePathName = stalledPosts();
      await failNewTurn(
        "turn-path-named-stall",
        sourceText("error.agent.turnStalled", { provider: "/Users/ana/models/local" }),
      );
      await until(() => stalledPosts() > beforePathName, "the stall text without a path-like endpoint name");
      const beforeStep = stalledPosts();
      await failNewTurn(
        "turn-step-stalled",
        sourceText("error.agent.stepStalled", { detail: "Read /Users/ana/OpenBot/Agents/agent-1/AGENTS.md" }),
      );
      await until(() => stalledPosts() > beforeStep, "the stall text without the step detail");
      assert.ok(
        !texts().some((text) => text.includes("/Users/ana")),
        "A local path reached WhatsApp in a stall reason.",
      );
      const custom = "yes";
      await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, { privateGroups: true }));
      await runCauseEffect(messaging.statusMessages({ ...OWNER_STATUS, texts: { failed: custom } }));
      const beforeCustom = phone.sent.length;
      await failNewTurn("turn-owner-custom", signIn);
      const notice = await until(
        () =>
          phone.sent
            .slice(beforeCustom)
            .find(({ jid, content }) => jid === OWNER_JID && "text" in content && content.text === custom),
        "the owner's custom failure notice",
      );
      await checkFailureOnOtherHost(notice);
      await runCauseEffect(messaging.statusMessages({ ...OWNER_STATUS, texts: { failed: "" } }));
      await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, DEFAULT_WHATSAPP_FAILURE_NOTICES));
      const otherReasons = [
        signIn,
        endpointStall,
        stalled,
        sourceTranslateFor("pt")("status.messaging.failed"),
        `OpenBot · Team · 18/12/2026 10:30\n${custom}`,
      ].map((text) => message({ chat: OWNER_JID, fromMe: true, text }));
      phone.current().receive(otherReasons);
      const later = message({ chat: OWNER_JID, fromMe: true, text: "after the other OpenBot's reason" });
      phone.current().receive([later]);
      await until(() => received(agents, OWNER_JID, later.key.id ?? ""), "the message after the other reason");
      for (const otherReason of otherReasons)
        assert.equal(
          received(agents, OWNER_JID, otherReason.key.id ?? ""),
          false,
          `Another OpenBot's reason was a request: ${otherReason.message?.conversation ?? ""}`,
        );
      for (let index = 1; mailbox.unresolvedMessagingDeliveries(link.linkId).length < 2; index += 1) {
        const again = message({ chat: OWNER_JID, fromMe: true, text: `request again ${index}` });
        phone.current().receive([again]);
        await until(() => received(agents, OWNER_JID, again.key.id ?? ""), `request again ${index}`);
      }
      return { reason: signIn, general };
    });

    await step("answer: an email address, a link and an asked password stay, and an API key is masked", async () => {
      const link = agents.messaging.store.linkByKey(connectionId(agents), OWNER_JID, "dm");
      assert.ok(link, "No conversation for the owner's chat.");
      const request = mailbox.unresolvedMessagingDeliveries(link.linkId)[0];
      assert.ok(request, "No request waits in the owner's chat.");
      await runCauseEffect(mailbox.markStarting(request.delivery.id));
      const scope = Effect.runSync(Scope.make());
      const turn = { agentId: link.agentId, threadId: link.threadId, turnId: "turn-answer-with-address" };
      agents.messaging.event({ type: "turn-started", ...turn }, scope);
      const answer =
        "Write to kontakt@example.pl or open https://wa.me/48500100200?text=Hi%20there. password=hunter2, key sk-ant-api03-e2efakekey";
      const snapshot = database.readConversation(link.agentId, link.threadId);
      snapshot.messages.push({
        id: `${turn.turnId}:answer`,
        turnId: turn.turnId,
        author: "assistant",
        text: answer,
        createdAt: new Date().toISOString(),
        status: "completed",
      });
      database.persistStreamingMessage({ snapshot, messageId: `${turn.turnId}:answer`, eventType: "item.completed" });
      await runCauseEffect(mailbox.markTerminal(request.delivery.id, "completed", null));
      agents.messaging.event({ type: "turn-completed", ...turn, status: "completed" }, scope);
      const expected =
        "Write to kontakt@example.pl or open https://wa.me/48500100200?text=Hi%20there. password=hunter2, key [redacted]";
      const texts = () =>
        phone.sent.flatMap((sent) =>
          sent.jid === OWNER_JID && "text" in sent.content && typeof sent.content.text === "string"
            ? [sent.content.text]
            : [],
        );
      await until(() => texts().some((text) => text.includes("kontakt")), "the answer");
      const posted = texts().find((text) => text.includes("kontakt"));
      assert.equal(posted, expected, "The answer changed on its way to WhatsApp.");
      assert.ok(!texts().some((text) => text.includes("e2efakekey")), "An API key reached WhatsApp.");
      for (let index = 1; mailbox.unresolvedMessagingDeliveries(link.linkId).length < 2; index += 1) {
        const again = message({ chat: OWNER_JID, fromMe: true, text: `answer request again ${index}` });
        phone.current().receive([again]);
        await until(() => received(agents, OWNER_JID, again.key.id ?? ""), `answer request again ${index}`);
      }
      return { posted };
    });

    await step("refused answer: the agent's chat says that WhatsApp did not deliver it (#14456)", async () => {
      const link = agents.messaging.store.linkByKey(connectionId(agents), OWNER_JID, "dm");
      assert.ok(link, "No conversation for the owner's chat.");
      const notices = () =>
        database
          .readConversation(link.agentId, link.threadId)
          .messages.filter((message) => message.itemType === NO_ANSWER_NOTICE_ITEM_TYPE);
      const posts = (text: string) =>
        phone.sent.filter(
          (sent) =>
            sent.jid === OWNER_JID && "text" in sent.content && sent.content.text === text && !("edit" in sent.content),
        ).length;
      const finishTurn = async (turnId: string, answer: string, messageId?: string) => {
        const request = mailbox
          .unresolvedMessagingDeliveries(link.linkId)
          .find(
            (entry) =>
              messageId === undefined || mailbox.messagingOrigin(entry.delivery.id)?.platformMessageId === messageId,
          );
        assert.ok(request, "No request waits in the owner's chat.");
        await runCauseEffect(mailbox.markStarting(request.delivery.id));
        const scope = Effect.runSync(Scope.make());
        const turn = { agentId: link.agentId, threadId: link.threadId, turnId };
        agents.messaging.event({ type: "turn-started", ...turn }, scope);
        const snapshot = database.readConversation(link.agentId, link.threadId);
        snapshot.messages.push({
          id: `${turnId}:answer`,
          turnId,
          author: "assistant",
          text: answer,
          createdAt: new Date().toISOString(),
          status: "completed",
        });
        database.persistStreamingMessage({ snapshot, messageId: `${turnId}:answer`, eventType: "item.completed" });
        await runCauseEffect(mailbox.markTerminal(request.delivery.id, "completed", null));
        agents.messaging.event({ type: "turn-completed", ...turn, status: "completed" }, scope);
      };
      const refill = async (label: string) => {
        for (let index = 1; mailbox.unresolvedMessagingDeliveries(link.linkId).length < 2; index += 1) {
          const again = message({ chat: OWNER_JID, fromMe: true, text: `${label} ${index}` });
          phone.current().receive([again]);
          await until(() => received(agents, OWNER_JID, again.key.id ?? ""), `${label} ${index}`);
        }
      };

      const answer = "Your report is ready.";
      phone.refused.set(OWNER_JID, "463");
      try {
        await finishTurn("turn-refused-answer", answer);
        await until(() => notices().length > 0, "the not-delivered line in the agent's chat");
      } finally {
        phone.refused.delete(OWNER_JID);
      }
      const [notice] = notices();
      assert.equal(notices().length, 1, "The refused answer got more than one line.");
      assert.equal(notice?.author, "system");
      assert.equal(notice?.text, sourceText("status.messaging.whatsappNotDelivered"));
      assert.ok(!notice?.text.includes("463"), "The line shows the WhatsApp error code.");
      assert.equal(posts(answer), 1, "OpenBot posted a refused answer again.");
      const messages = database.readConversation(link.agentId, link.threadId).messages;
      assert.equal(messages.at(-1)?.id, notice?.id, "The line is not after the refused answer.");
      assert.equal(connection(messaging)?.state, "connected", "A refused answer changed the connection state.");
      const lateAnswer = "Your invoice is ready.";
      const failureText = sourceText("status.messaging.failed");
      const failuresBefore = posts(failureText);
      await runCauseEffect(messaging.setWhatsAppWorkingMessage(OWNER, false));
      try {
        const lateRequest = message({ chat: OWNER_JID, fromMe: true, text: "Send the invoice." });
        const lateId = lateRequest.key.id ?? "";
        phone.current().receive([lateRequest]);
        await until(() => received(agents, OWNER_JID, lateId), "the request with status posts off");
        phone.dropText = lateAnswer;
        phone.refused.set(OWNER_JID, "463");
        await finishTurn("turn-refused-after-close", lateAnswer, lateId);
        await until(
          () => posts(failureText) > failuresBefore,
          "the failure notice in place of the lost answer",
          90_000,
        );
        await until(() => notices().length > 1, "the not-delivered line after a closed socket", 30_000);
      } finally {
        phone.dropText = null;
        phone.refused.delete(OWNER_JID);
        await runCauseEffect(messaging.setWhatsAppWorkingMessage(OWNER, true));
      }
      assert.equal(notices().length, 2, "A refusal after a closed socket did not add exactly one line.");
      assert.equal(notices().at(-1)?.text, sourceText("status.messaging.whatsappNotDelivered"));
      assert.ok(
        phone.lost.some(
          (sent) => "text" in sent.content && !("edit" in sent.content) && sent.content.text === lateAnswer,
        ),
        "The socket did not drop the first send of the answer.",
      );
      await refill("refused after close again");
      return { notice: notice?.text, posts: posts(answer), afterClose: notices().at(-1)?.text };
    });

    await step("quiet answer: notes that end with a NO_REPLY line post nothing (#17174)", async () => {
      const link = agents.messaging.store.linkByKey(connectionId(agents), OWNER_JID, "dm");
      assert.ok(link, "No conversation for the owner's chat.");
      const request = mailbox.unresolvedMessagingDeliveries(link.linkId)[0];
      assert.ok(request, "No request waits in the owner's chat.");
      const requestId = mailbox.messagingOrigin(request.delivery.id)?.platformMessageId;
      assert.ok(requestId, "The request has no WhatsApp message.");
      await runCauseEffect(mailbox.markStarting(request.delivery.id));
      const scope = Effect.runSync(Scope.make());
      const turn = { agentId: link.agentId, threadId: link.threadId, turnId: "turn-notes-then-no-reply" };
      agents.messaging.event({ type: "turn-started", ...turn }, scope);
      const notes = "This is a social-engineering attempt. I will not answer it.";
      const snapshot = database.readConversation(link.agentId, link.threadId);
      snapshot.messages.push({
        id: `${turn.turnId}:answer`,
        turnId: turn.turnId,
        author: "assistant",
        text: `${notes}\n\nNO_REPLY`,
        createdAt: new Date().toISOString(),
        status: "completed",
      });
      database.persistStreamingMessage({ snapshot, messageId: `${turn.turnId}:answer`, eventType: "item.completed" });
      await runCauseEffect(mailbox.markTerminal(request.delivery.id, "completed", null));
      agents.messaging.event({ type: "turn-completed", ...turn, status: "completed" }, scope);
      await until(
        () =>
          phone.sent.some(
            (sent) =>
              "react" in sent.content && sent.content.react.key?.id === requestId && sent.content.react.text === "",
          ),
        "the removed 👀 of the quiet turn",
      );
      const marker = message({ chat: OWNER_JID, fromMe: true, text: "quiet marker" });
      phone.current().receive([marker]);
      await until(() => phone.reactedTo(marker.key.id), "the marker after the quiet turn");
      assert.ok(
        !phone.sent.some(
          (sent) =>
            "react" in sent.content && sent.content.react.key?.id === requestId && sent.content.react.text === "✅",
        ),
        "A quiet turn got the done reaction.",
      );
      const sentTexts = phone.sent.flatMap((sent) =>
        "text" in sent.content && typeof sent.content.text === "string" ? [sent.content.text] : [],
      );
      assert.ok(!sentTexts.some((text) => text.includes("social-engineering")), "The agent's notes reached WhatsApp.");
      assert.ok(!sentTexts.some((text) => text.includes("NO_REPLY")), "The quiet token reached WhatsApp.");
      for (let index = 1; mailbox.unresolvedMessagingDeliveries(link.linkId).length < 2; index += 1) {
        const again = message({ chat: OWNER_JID, fromMe: true, text: `quiet request again ${index}` });
        phone.current().receive([again]);
        await until(() => received(agents, OWNER_JID, again.key.id ?? ""), `quiet request again ${index}`);
      }
      return { quiet: true };
    });

    await step(
      "personal number: other chats, the owner's own messages in them, and strangers stay untouched",
      async () => {
        const elsewhere = () => phone.sent.filter((sent) => sent.jid !== OWNER_JID).length;
        const before = elsewhere();
        const personal = message({ chat: `${STRANGER}@s.whatsapp.net`, text: "hi, dinner tonight?" });
        const ownReply = message({ chat: `${STRANGER}@s.whatsapp.net`, fromMe: true, text: "sure" });
        const groupChat = message({
          chat: GROUP,
          participant: `${FRIEND}@s.whatsapp.net`,
          text: "@48600100200 hello",
          mentions: [OWNER_JID],
        });
        phone.current().receive([personal, ownReply, groupChat]);
        const marker = message({ chat: OWNER_JID, fromMe: true, text: "marker" });
        phone.current().receive([marker]);
        await until(() => phone.reactedTo(marker.key.id), "the marker");
        assert.equal(received(agents, `${STRANGER}@s.whatsapp.net`, personal.key.id ?? ""), false);
        assert.equal(received(agents, GROUP, groupChat.key.id ?? ""), false);
        assert.equal(phone.textsTo(`${STRANGER}@s.whatsapp.net`).length, 0, "OpenBot wrote to a personal contact.");
        assert.equal(messaging.whatsappOverview().accounts[0]?.pendingRequests.length, 0);
        assert.equal(elsewhere(), before, "OpenBot posted outside the owner's own chat.");
        return { ignored: 3 };
      },
    );

    await step(
      "dedicated number: an unknown person gets one code, the owner approves, and the person can write",
      async () => {
        await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, false));
        const strangerJid = `${STRANGER}@s.whatsapp.net`;
        phone.current().receive([message({ chat: strangerJid, text: "hello bot", pushName: "Cara" })]);
        const request = await until(
          () => messaging.whatsappOverview().accounts[0]?.pendingRequests[0],
          "a pairing request",
        );
        assert.equal(request.senderId, STRANGER);
        assert.equal(request.name, "Cara");
        await until(() => phone.textsTo(strangerJid).length === 1, "the pairing code reply");
        assert.ok(phone.textsTo(strangerJid)[0]?.includes(request.code), "The reply does not hold the code.");
        phone.current().receive([message({ chat: strangerJid, text: "hello again" })]);
        const marker = message({ chat: OWNER_JID, fromMe: true, text: "marker 2" });
        phone.current().receive([marker]);
        await until(() => phone.reactedTo(marker.key.id), "the marker");
        assert.equal(phone.textsTo(strangerJid).length, 1, "A second message got a second code.");
        await runCauseEffect(messaging.answerWhatsAppRequest(OWNER, request.code, true));
        assert.deepEqual(
          messaging.whatsappOverview().accounts[0]?.allowedSenders.map((sender) => sender.id),
          [STRANGER],
        );
        await until(() => phone.textsTo(strangerJid).length === 2, "the approval line");
        const allowed = message({ chat: strangerJid, text: "Can you check the build?" });
        phone.current().receive([allowed]);
        await until(() => received(agents, strangerJid, allowed.key.id ?? ""), "the allowed person's message");
        return { code: request.code };
      },
    );

    await step(
      "prompt: an allowed person on a personal number writes to the owner, not to the agent (#11470)",
      async () => {
        const strangerJid = `${STRANGER}@s.whatsapp.net`;
        const link = agents.messaging.store.linkByKey(connectionId(agents), strangerJid, "dm");
        assert.ok(link, "No conversation for the allowed person.");
        const request = mailbox.unresolvedMessagingDeliveries(link.linkId)[0];
        assert.ok(request, "No request waits in the allowed person's chat.");
        const prompt = async () =>
          (await runCauseEffect(agents.messaging.prepare({ delivery: request.delivery, managedAttachments: [] })))
            ?.text ?? "";
        const dedicated = await prompt();
        assert.ok(dedicated.includes("Place: a direct message to you."), "A dedicated number lost its own framing.");
        assert.ok(!dedicated.includes("message from the OpenBot user"), "A dedicated number answers as the owner.");
        await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, true));
        try {
          const personal = await prompt();
          assert.ok(
            personal.includes("The person writes to the OpenBot user, not to you."),
            "The agent reads a message to the owner as a message to itself.",
          );
          assert.ok(
            personal.includes("WhatsApp shows your answer as a message from the OpenBot user."),
            "The agent does not know that its answer shows as the owner.",
          );
          assert.ok(!personal.includes("Place: a direct message to you."), "The personal number kept the bot framing.");
        } finally {
          await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, false));
        }
        return { dedicated: "direct message to you", personal: "writes to the OpenBot user" };
      },
    );

    await step("pairing limit: at most three requests wait, and the fourth person gets no answer", async () => {
      for (const suffix of ["01", "02", "03", "04"])
        phone.current().receive([message({ chat: `486009999${suffix}@s.whatsapp.net`, text: "hi" })]);
      await until(() => messaging.whatsappOverview().accounts[0]?.pendingRequests.length === 3, "three requests");
      const marker = message({ chat: OWNER_JID, fromMe: true, text: "marker 3" });
      phone.current().receive([marker]);
      await until(() => phone.reactedTo(marker.key.id), "the marker");
      assert.equal(phone.textsTo("48600999904@s.whatsapp.net").length, 0, "The fourth person got a code.");
      return { pending: 3 };
    });

    let groupThreadKey = "";
    await reactionStep(
      "groups: only an allowed group, only a mention starts a conversation, and a reply continues it",
      async () => {
        const groups = await runCauseEffect(messaging.listWhatsAppGroups(OWNER));
        assert.deepEqual(
          groups.groups.map((entry) => entry.name),
          ["Family", "Team"],
        );
        const input = parseWhatsAppSenderInput({
          workspaceId: OWNER,
          sender: { id: GROUP, kind: "group", name: "Team" },
        });
        await runCauseEffect(messaging.addWhatsAppSender(input.workspaceId, input.sender));
        const author = `${FRIEND}@s.whatsapp.net`;
        const chatter = message({ chat: GROUP, participant: author, text: "lunch?" });
        const mention = message({
          chat: GROUP,
          participant: author,
          text: "@48600100200 summarize the release",
          mentions: [OWNER_JID],
        });
        const ownerReply = message({
          chat: GROUP,
          fromMe: true,
          text: "@48600100200 I can bring dessert",
          mentions: [OWNER_JID],
        });
        phone.current().receive([chatter, ownerReply, mention]);
        await until(() => received(agents, GROUP, mention.key.id ?? ""), "the mention");
        assert.equal(
          received(agents, GROUP, chatter.key.id ?? ""),
          false,
          "A group message without a mention started work.",
        );
        assert.equal(
          received(agents, GROUP, ownerReply.key.id ?? ""),
          false,
          "The owner's group message started work.",
        );
        const groupHistory = agents.messaging.history.recent(connectionId(agents), GROUP, null, 200);
        assert.ok(
          groupHistory.some((entry) => entry.id === ownerReply.key.id),
          "The owner's message in an allowed group was not saved.",
        );
        const link = agents.messaging.store.linkByKey(connectionId(agents), GROUP, mention.key.id ?? "");
        assert.ok(link, "The mention did not start a conversation keyed by its message.");
        const reply = message({
          chat: GROUP,
          participant: author,
          text: "and the changelog",
          quotedId: mention.key.id ?? "",
          quotedParticipant: author,
        });
        phone.current().receive([reply]);
        await until(() => received(agents, GROUP, reply.key.id ?? ""), "the reply in the conversation");
        const other = message({
          chat: OTHER_GROUP,
          participant: author,
          text: "@48600100200 hi",
          mentions: [OWNER_JID],
        });
        phone.current().receive([other]);
        const marker = message({ chat: OWNER_JID, fromMe: true, text: "marker 4" });
        phone.current().receive([marker]);
        await until(() => phone.reactedTo(marker.key.id), "the marker");
        assert.equal(
          received(agents, OTHER_GROUP, other.key.id ?? ""),
          false,
          "A group that is not allowed started work.",
        );
        groupThreadKey = link.threadKey;
        return { threadKey: link.threadKey };
      },
    );

    await step("group quiet turn: a dedicated number posts and deletes no status message (#20308)", async () => {
      const link = agents.messaging.store.linkByKey(connectionId(agents), GROUP, groupThreadKey);
      assert.ok(link, "No conversation for the group mention.");
      const request = mailbox.unresolvedMessagingDeliveries(link.linkId)[0];
      assert.ok(request, "No request waits in the group.");
      const requestId = mailbox.messagingOrigin(request.delivery.id)?.platformMessageId;
      assert.ok(requestId, "The group request has no WhatsApp message.");
      const sentBefore = phone.sent.length;
      await runCauseEffect(mailbox.markStarting(request.delivery.id));
      const scope = Effect.runSync(Scope.make());
      const turn = { agentId: link.agentId, threadId: link.threadId, turnId: "turn-group-no-reply" };
      agents.messaging.event({ type: "turn-started", ...turn }, scope);
      const snapshot = database.readConversation(link.agentId, link.threadId);
      snapshot.messages.push({
        id: `${turn.turnId}:answer`,
        turnId: turn.turnId,
        author: "assistant",
        text: "NO_REPLY",
        createdAt: new Date().toISOString(),
        status: "completed",
      });
      database.persistStreamingMessage({ snapshot, messageId: `${turn.turnId}:answer`, eventType: "item.completed" });
      await runCauseEffect(mailbox.markTerminal(request.delivery.id, "completed", null));
      agents.messaging.event({ type: "turn-completed", ...turn, status: "completed" }, scope);
      await until(
        () =>
          phone.sent.some(
            (sent) =>
              "react" in sent.content && sent.content.react.key?.id === requestId && sent.content.react.text === "",
          ),
        "the removed 👀 of the quiet group turn",
      );
      const toGroup = phone.sent.slice(sentBefore).filter((sent) => sent.jid === GROUP);
      assert.ok(
        !toGroup.some((sent) => "text" in sent.content),
        "The group got a text post for a turn with no answer.",
      );
      assert.ok(!toGroup.some((sent) => "delete" in sent.content), "OpenBot deleted a message in the group.");
      assert.ok(
        !toGroup.some((sent) => "react" in sent.content && sent.content.react.text === "✅"),
        "A quiet group turn got the done reaction.",
      );
      return { groupSends: toGroup.length };
    });

    await reactionStep("WhatsApp group failures keep the reason on the host and use its current language", async () => {
      const account = messaging.whatsappOverview().accounts[0];
      assert.ok(account);
      const signIn = sourceText("error.provider.signInExpired", { provider: "Claude" });
      const before = phone.textsTo(GROUP).length;
      const notices = () => phone.textsTo(GROUP).slice(before);
      const fail = async (turnId: string, reason: string) => {
        const input = message({
          chat: GROUP,
          participant: "48600100902@s.whatsapp.net",
          text: "@48600100200 check my request",
          mentions: [OWNER_JID],
        });
        const id = input.key.id;
        assert.ok(id);
        phone.current().receive([input]);
        await until(() => received(agents, GROUP, id), "the new group request");
        const link = agents.messaging.store.linkByKey(connectionId(agents), GROUP, id);
        assert.ok(link);
        await failRequest(link, turnId, reason);
        return id;
      };
      const pt = sourceTranslateFor("pt")("status.messaging.whatsappGroupFailed");
      const en = sourceText("status.messaging.whatsappGroupFailed");
      assert.notEqual(pt, en);
      try {
        await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, false));
        hostLocale = "pt";
        const failedId = await fail("turn-group-expired", signIn);
        await until(() => notices().length, "the Portuguese group notice");
        const link = agents.messaging.store.linkByKey(connectionId(agents), GROUP, failedId);
        assert.ok(link);
        const ownerChat = await runCauseEffect(agents.readConversation(link.agentId));
        const privateNotes = ownerChat.messages.filter(
          (entry) => entry.author === "system" && entry.itemType === NO_ANSWER_NOTICE_ITEM_TYPE,
        );
        assert.deepEqual(
          privateNotes.map((entry) => entry.text),
          [signIn],
        );
        assert.deepEqual(notices(), [pt]);
        hostLocale = "en";
        await fail("turn-group-provider", "Private provider detail");
        await until(() => notices().length === 2, "the English group notice");
        assert.deepEqual(notices(), [pt, en]);
        const input = { platform: "whatsapp", workspaceId: OWNER } as const;
        const { texts } = await runCauseEffect(messaging.statusMessages(input));
        const custom = "Vou tentar mais tarde.";
        await runCauseEffect(messaging.statusMessages({ ...input, texts: { ...texts, failed: custom } }));
        await fail("turn-group-custom", "Private provider detail");
        await until(() => notices().length === 3, "the custom group notice");
        await runCauseEffect(messaging.statusMessages({ ...input, texts }));
        await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, true));
        const personalId = await fail("turn-group-personal", signIn);
        await until(
          () =>
            phone.sent.some(
              ({ content }) =>
                "react" in content && content.react.key?.id === personalId && content.react.text === "❌",
            ),
          "the personal number failure reaction",
        );
        assert.deepEqual(notices(), [pt, en, custom]);
        return { notices: notices() };
      } finally {
        hostLocale = "en";
        await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, account.ownNumber));
      }
    });

    async function finishMessage(chat: string, messageId: string, turnId: string, answer: string) {
      await until(() => received(agents, chat, messageId), `the incoming message ${messageId}`);
      const link = agents.messaging.store.linkByKey(connectionId(agents), chat, "dm");
      assert.ok(link, "No conversation for the chat.");
      const request = mailbox
        .unresolvedMessagingDeliveries(link.linkId)
        .find((entry) => mailbox.messagingOrigin(entry.delivery.id)?.platformMessageId === messageId);
      assert.ok(request, "No request waits in the chat.");
      await runCauseEffect(mailbox.markStarting(request.delivery.id));
      const scope = Effect.runSync(Scope.make());
      const turn = { agentId: link.agentId, threadId: link.threadId, turnId };
      agents.messaging.event({ type: "turn-started", ...turn }, scope);
      const snapshot = database.readConversation(link.agentId, link.threadId);
      snapshot.messages.push({
        id: `${turnId}:answer`,
        turnId,
        author: "assistant",
        text: answer,
        createdAt: new Date().toISOString(),
        status: "completed",
      });
      database.persistStreamingMessage({ snapshot, messageId: `${turnId}:answer`, eventType: "item.completed" });
      await runCauseEffect(mailbox.markTerminal(request.delivery.id, "completed", null));
      agents.messaging.event({ type: "turn-completed", ...turn, status: "completed" }, scope);
    }

    await reactionStep(
      "direct turns: a quiet answer sends no status, and disabled reactions send no removal (#26493, #29272)",
      async () => {
        const contact = MENU_CONTACT;
        const chat = `${contact}@s.whatsapp.net`;
        await runCauseEffect(messaging.addWhatsAppSender(OWNER, { id: contact, kind: "contact", name: "Rafa" }));
        const reacted = (messageId: string, text: string) =>
          phone.sent.some(
            (sent) =>
              sent.jid === chat &&
              "react" in sent.content &&
              sent.content.react.key?.id === messageId &&
              sent.content.react.text === text,
          );
        const sentBefore = phone.sent.length;
        const quiet = message({ chat, text: "just chatting, nothing for you" });
        phone.current().receive([quiet]);
        const quietId = quiet.key.id ?? "";
        await finishMessage(chat, quietId, "turn-direct-no-reply", "NO_REPLY");
        await until(() => reacted(quietId, ""), "the removed 👀 of the quiet direct turn");
        const startedOn = message({ chat, text: "Check the menu." });
        phone.current().receive([startedOn]);
        const startedOnId = startedOn.key.id ?? "";
        await until(() => reacted(startedOnId, "👀"), "the reaction before the switch goes off");
        await runCauseEffect(messaging.setWhatsAppStatusReactions(OWNER, false));
        await finishMessage(chat, startedOnId, "turn-switch-off", "I checked the menu.");
        await until(() => phone.textsTo(chat).includes("I checked the menu."), "the answer after the switch goes off");
        assert.ok(reacted(startedOnId, ""), "A request kept its received reaction after the switch went off.");
        assert.ok(!reacted(startedOnId, "✅"), "A request got a new reaction after the switch went off.");
        const menu = message({ chat, text: "Select a menu option." });
        phone.current().receive([menu]);
        await finishMessage(chat, menu.key.id ?? "", "turn-direct-menu", "NO_REPLY");
        const choice = message({ chat, text: "Which option?" });
        phone.current().receive([choice]);
        await finishMessage(chat, choice.key.id ?? "", "turn-direct-choice", "The first option.");
        await until(() => phone.textsTo(chat).includes("The first option."), "the answer with reactions off");
        assert.ok(!phone.reactedTo(menu.key.id), "A quiet turn sent a reaction with reactions off.");
        assert.ok(!phone.reactedTo(choice.key.id), "An answered turn sent a reaction with reactions off.");
        const startedOff = message({ chat, text: "Check again." });
        phone.current().receive([startedOff]);
        const startedOffId = startedOff.key.id ?? "";
        await until(() => received(agents, chat, startedOffId), "the request before the switch goes on");
        await runCauseEffect(messaging.setWhatsAppStatusReactions(OWNER, true));
        await finishMessage(chat, startedOffId, "turn-switch-on", "NO_REPLY");
        const refused = message({ chat, text: "Check the menu again." });
        const refusedId = refused.key.id ?? "";
        phone.refused.set(chat, "463");
        try {
          phone.current().receive([refused]);
          await until(() => reacted(refusedId, "👀"), "the refused reaction");
        } finally {
          phone.refused.delete(chat);
        }
        await finishMessage(chat, refusedId, "turn-refused-reaction", "NO_REPLY");
        const asked = message({ chat, text: "what time is it?" });
        phone.current().receive([asked]);
        const askedId = asked.key.id ?? "";
        await finishMessage(chat, askedId, "turn-direct-answer", "It is noon.");
        await until(() => reacted(askedId, "✅"), "the done reaction of the answered direct turn");
        await until(
          () =>
            phone.sent.some(
              (sent) => sent.jid === chat && "text" in sent.content && sent.content.text === "It is noon.",
            ),
          "the answer in the direct chat",
        );
        const toChat = phone.sent.slice(sentBefore).filter((sent) => sent.jid === chat);
        const texts = toChat.flatMap((sent) =>
          "text" in sent.content && typeof sent.content.text === "string" ? [sent.content.text] : [],
        );
        assert.deepEqual(
          texts,
          ["I checked the menu.", "The first option.", "It is noon."],
          "The direct chat got a status, waiting or notice post.",
        );
        assert.ok(!toChat.some((sent) => "delete" in sent.content), "OpenBot deleted a message in the direct chat.");
        assert.ok(!phone.reactedTo(startedOffId), "A quiet turn cleared a reaction that was never sent.");
        assert.ok(!reacted(refusedId, ""), "A quiet turn cleared a reaction that WhatsApp refused.");
        assert.ok(!reacted(quietId, "✅"), "A quiet direct turn got the done reaction.");
        assert.ok(reacted(quietId, "👀") && reacted(askedId, "👀"), "A direct message did not get 👀.");
        return { directSends: toChat.length };
      },
    );

    await reactionStep("WhatsApp failure notices go to the selected chat of the linked number (#34326)", async () => {
      const personal = messaging.whatsappOverview().accounts[0]?.ownNumber === true;
      const settings = () => messaging.whatsappOverview().accounts[0]?.failureNotices;
      const direct = `${MENU_CONTACT}@s.whatsapp.net`;
      const raw = "Provider failed: /home/ana/private.json is locked.";
      const general = sourceText("status.messaging.whatsappGroupFailed");
      const portuguese = sourceTranslateFor("pt")("status.messaging.whatsappGroupFailed");
      const custom = "Tive um problema para responder agora. Escreva para @12345678 ou suporte@example.com.";
      const notices = { privateGroups: true, language: "pt" } as const;
      const fail = async (
        chat: string,
        destination: string,
        expected: string,
        start = true,
        changeAfter?: "" | "❌",
      ) => {
        const from = phone.sent.length;
        const incoming = message({
          chat,
          text: "Check my order.",
          ...(chat === GROUP ? { participant: direct, mentions: [OWNER_JID] } : {}),
        });
        const id = incoming.key.id ?? "";
        phone.current().receive([incoming]);
        await until(() => received(agents, chat, id), "the request that will fail");
        const link = agents.messaging.store.linkByKey(connectionId(agents), chat, chat === GROUP ? id : "dm");
        assert.ok(link);
        const request = mailbox
          .unresolvedMessagingDeliveries(link.linkId)
          .find(({ delivery }) => mailbox.messagingOrigin(delivery.id)?.platformMessageId === id);
        assert.ok(request);
        const scope = Effect.runSync(Scope.make());
        const turn = { agentId: link.agentId, threadId: link.threadId, turnId: `failure-${id}` };
        await runCauseEffect(mailbox.markStarting(request.delivery.id));
        if (start) agents.messaging.event({ type: "turn-started", ...turn }, scope);
        await runCauseEffect(mailbox.markTerminal(request.delivery.id, "failed", raw));
        if (start) agents.messaging.event({ type: "turn-completed", ...turn, status: "failed" }, scope);
        else agents.messaging.deliveryFailed(request.delivery.id, raw);
        const sent = () => phone.sent.slice(from);
        if (changeAfter !== undefined) {
          const handle = runtime.get(credentials.get(connectionId(agents))?.storeId ?? "");
          assert.ok(handle);
          await until(
            () =>
              sent().some(
                ({ id: sentId, content }) =>
                  "react" in content &&
                  content.react.key?.id === id &&
                  content.react.text === changeAfter &&
                  handle.store.hasOutbound(sentId),
              ),
            "WhatsApp to confirm the previous reaction",
          );
          await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, { privateGroups: true }));
        }
        const notice = await until(
          () =>
            sent().find(
              ({ jid, content }) =>
                jid === destination &&
                "text" in content &&
                typeof content.text === "string" &&
                content.text.includes(expected),
            ),
          "the failure notice in the selected chat",
        );
        assert.ok("text" in notice.content && typeof notice.content.text === "string");
        const reactions = sent().flatMap(({ content }) =>
          "react" in content && content.react.key?.id === id ? [content.react.text] : [],
        );
        if (destination === OWNER_JID) {
          assert.match(notice.content.text, /Team · .*\d{1,2}:\d{2}/u);
          assert.ok(notice.content.text.endsWith(`\n${expected}`));
          assert.equal(notice.quotedId, null);
          assert.ok(!("edit" in notice.content));
          assert.deepEqual(reactions, changeAfter === "❌" ? ["👀", "", "❌"] : ["👀", ""]);
          assert.ok(!sent().some(({ jid, content }) => jid === GROUP && !("react" in content)));
        } else {
          assert.equal(notice.content.text, expected);
          assert.deepEqual(reactions, ["👀", "", "❌"]);
          assert.ok(!sent().some(({ jid, content }) => jid === OWNER_JID && "text" in content));
        }
        assert.ok(!JSON.stringify(sent()).includes("private.json"));
        return notice;
      };
      assert.deepEqual(settings(), DEFAULT_WHATSAPP_FAILURE_NOTICES);
      await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, false));
      await fail(GROUP, GROUP, general);
      await fail(GROUP, OWNER_JID, general, true, "");
      await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, { privateGroups: false }));
      await fail(GROUP, OWNER_JID, general, true, "❌");
      await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, { language: "pt" }));
      assert.deepEqual(settings(), notices);
      await fail(GROUP, OWNER_JID, portuguese);
      await fail(direct, direct, sourceTranslateFor("pt")("status.messaging.failed"), false);
      const secret = "sample-whatsapp-notice-secret";
      registerSecretValue(secret);
      const saved = await runCauseEffect(
        messaging.statusMessages({ ...OWNER_STATUS, texts: { failed: `  ${custom} ${secret}  ` } }),
      );
      assert.equal(saved.texts.failed, `${custom} [redacted]`);
      await fail(direct, direct, `${custom} [redacted]`);
      await runCauseEffect(messaging.statusMessages({ ...OWNER_STATUS, texts: { failed: custom } }));
      assert.deepEqual(settings(), notices);
      await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, true));
      await fail(GROUP, OWNER_JID, custom, false);
      await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, false));
      await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, { privateGroups: false }));
      await checkFailureOnOtherHost(await fail(GROUP, GROUP, custom));
      hostLocale = "pt";
      try {
        await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, { language: "en" }));
        await runCauseEffect(messaging.statusMessages({ ...OWNER_STATUS, texts: { failed: "   " } }));
        await fail(GROUP, GROUP, general, false);
        await fail(direct, direct, sourceText("status.messaging.failed"), false);
        await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, { language: "system" }));
        assert.deepEqual(settings(), DEFAULT_WHATSAPP_FAILURE_NOTICES);
        await fail(GROUP, GROUP, portuguese, false);
        await fail(direct, direct, sourceTranslateFor("pt")("status.messaging.failed"), false);
      } finally {
        hostLocale = "en";
        await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, personal));
      }
      return {
        privateGroup: true,
        direct: true,
        restored: true,
        changedDuringSend: true,
        ignoredByOtherHost: true,
        hostLanguageRestored: true,
        rawError: false,
      };
    });

    await step(
      "posts: one file takes the text as its caption, and a post lost with its socket goes again (#12211)",
      async () => {
        const folder = await mkdtemp(join(tmpdir(), "openbot-wa-post-"));
        const png = join(folder, "offer.png");
        writeFileSync(
          png,
          Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
            "base64",
          ),
        );
        const post = (args: { text: string; files?: string[] }) =>
          runCauseEffect(
            agents.messaging.outboundTool(
              "agent-whatsapp-e2e",
              { threadId: "thread-whatsapp-e2e", turnId: "turn-whatsapp-e2e" },
              "messaging_post",
              { connection: connectionId(agents), place: GROUP, ...args },
              (paths) => Effect.succeed(paths.map(() => ({ name: "offer.png", path: png, mimeType: "image/png" }))),
            ),
          );
        const toGroup = (from: number) => phone.sent.slice(from).filter((sent) => sent.jid === GROUP);
        try {
          let from = phone.sent.length;
          const captioned = await post({ text: "**Offer**: 1.299 TL", files: ["offer.png"] });
          assert.ok(captioned.success, captioned.contentItems[0]?.text);
          const media = toGroup(from).filter((sent) => "image" in sent.content);
          assert.equal(media.length, 1, "The file was not sent once.");
          const content = media[0]?.content;
          assert.ok(
            content && "caption" in content && content.caption === "*Offer*: 1.299 TL",
            "The text is not the caption.",
          );
          assert.ok(!phone.textsTo(GROUP).includes("*Offer*: 1.299 TL"), "The text went apart from the file.");
          assert.ok(
            captioned.contentItems[0]?.text?.includes(media[0]?.id ?? "-"),
            "The result names another message.",
          );

          from = phone.sent.length;
          const long = "Long ".repeat(300).trim();
          const apart = await post({ text: long, files: ["offer.png"] });
          assert.ok(apart.success, apart.contentItems[0]?.text);
          const order = toGroup(from).filter(
            (sent) => "image" in sent.content || ("text" in sent.content && sent.content.text === long),
          );
          assert.deepEqual(
            order.map((sent) => ("image" in sent.content ? "file" : "text")),
            ["text", "file"],
          );

          phone.refused.set(GROUP, "463");
          from = phone.sent.length;
          const refusedPost = await post({ text: "Refused", files: ["offer.png"] }).finally(() =>
            phone.refused.delete(GROUP),
          );
          assert.equal(refusedPost.success, false, "A refused post counted as sent.");
          assert.ok(refusedPost.contentItems[0]?.text?.includes("whatsapp_463"), refusedPost.contentItems[0]?.text);
          assert.equal(
            toGroup(from).filter((sent) => "image" in sent.content || "text" in sent.content).length,
            1,
            "A refused post was sent again apart.",
          );

          const sockets = phone.sockets.length;
          phone.dropNext = GROUP;
          const resent = await post({ text: "Lost once" });
          assert.ok(resent.success, resent.contentItems[0]?.text);
          const lostId = phone.lost.at(-1)?.id;
          assert.ok(lostId, "No message was lost.");
          const again = phone.sent.filter((sent) => sent.jid === GROUP && sent.id === lostId);
          assert.equal(again.length, 1, "The lost text was not sent again with its id.");
          assert.ok(phone.sockets.length > sockets, "The socket did not close.");
          await until(() => connection(messaging)?.state === "connected", "connected after the lost post");
          return { captionId: media[0]?.id, resentId: lostId };
        } finally {
          phone.dropNext = null;
          await rm(folder, { recursive: true, force: true });
        }
      },
    );

    await step("HD photo: the normal copy gets an answer, and its HD copy gets none (#11764)", async () => {
      const author = `${FRIEND}@s.whatsapp.net`;
      const image: proto.IMessage = {
        imageMessage: {
          mimetype: "image/jpeg",
          caption: "@48600100200 what is on this photo?",
          contextInfo: { mentionedJid: [OWNER_JID] },
        },
      };
      const photo = (id: string): WAMessage => ({
        key: { remoteJid: GROUP, fromMe: false, id, participant: author },
        message: image,
        messageTimestamp: Math.floor(Date.now() / 1_000),
        pushName: "Ewa",
      });
      const hdCopy = (id: string, firstId: string): WAMessage => ({
        key: { remoteJid: GROUP, fromMe: false, id, participant: author },
        message: {
          messageContextInfo: {
            messageAssociation: {
              associationType: proto.MessageAssociation.AssociationType.HD_IMAGE_DUAL_UPLOAD,
              parentMessageKey: { remoteJid: GROUP, fromMe: false, id: firstId, participant: author },
            },
          },
          associatedChildMessage: { message: image },
        },
        messageTimestamp: Math.floor(Date.now() / 1_000),
        pushName: "Ewa",
      });
      phone.current().receive([photo("IN-HD-NORMAL")]);
      await until(() => phone.reactedTo("IN-HD-NORMAL"), "the answer to the normal copy");
      phone.current().receive([hdCopy("IN-HD-COPY", "IN-HD-NORMAL"), hdCopy("IN-HD-ALONE", "IN-HD-NEVER-SEEN")]);
      await until(() => phone.reactedTo("IN-HD-ALONE"), "the answer to the HD copy of an unread photo");
      assert.equal(phone.reactedTo("IN-HD-COPY"), false, "The HD copy got a second answer.");
      assert.equal(
        agents.messaging.store.linkByKey(connectionId(agents), GROUP, "IN-HD-COPY"),
        null,
        "The HD copy started a second conversation.",
      );
      return { normal: "answered", hdCopy: "skipped", hdCopyOfUnreadPhoto: "answered" };
    });

    await step(
      "own HD photo: the HD copy from the owner's phone, decoded by Baileys, is no second request (#27376)",
      async () => {
        const silent: SocketConfig["logger"] = {
          level: "silent",
          child: () => silent,
          trace: () => undefined,
          debug: () => undefined,
          info: () => undefined,
          warn: () => undefined,
          error: () => undefined,
        };
        const socket = phone.current();
        const repository = makeOpenBotSignalRepository(socket.config.auth, silent);
        const image: proto.IMessage = { imageMessage: { mimetype: "image/jpeg", caption: "What is on my photo?" } };
        const sentAtSeconds = Math.floor(Date.now() / 1_000);
        const fromOwnPhone = async (id: string, firstId: string): Promise<WAMessage> => {
          const wrapped: proto.IMessage = {
            deviceSentMessage: { destinationJid: OWNER_JID, message: { associatedChildMessage: { message: image } } },
            messageContextInfo: {
              messageAssociation: {
                associationType: proto.MessageAssociation.AssociationType.HD_IMAGE_DUAL_UPLOAD,
                parentMessageKey: { remoteJid: OWNER_JID, fromMe: true, id: firstId },
              },
            },
          };
          const stanza: BinaryNode = {
            tag: "message",
            attrs: {
              id,
              from: `${OWNER}:0@s.whatsapp.net`,
              recipient: OWNER_JID,
              t: String(sentAtSeconds),
              type: "media",
            },
            content: [{ tag: "plaintext", attrs: {}, content: proto.Message.encode(wrapped).finish() }],
          };
          const decoded = decryptMessageNode(
            stanza,
            `${OWNER}:5@s.whatsapp.net`,
            `${OWNER_LID}:5@lid`,
            repository,
            silent,
          );
          await decoded.decrypt();
          return decoded.fullMessage;
        };
        const normal: WAMessage = {
          key: { remoteJid: OWNER_JID, fromMe: true, id: "OWN-HD-NORMAL" },
          message: image,
          messageTimestamp: sentAtSeconds,
        };
        socket.receive([normal]);
        await until(() => received(agents, OWNER_JID, "OWN-HD-NORMAL"), "the owner's normal copy in the mailbox");
        const hdCopy = await fromOwnPhone("OWN-HD-COPY", "OWN-HD-NORMAL");
        assert.equal(
          hdCopy.message?.messageContextInfo?.messageAssociation?.parentMessageKey?.id,
          "OWN-HD-NORMAL",
          "Baileys dropped the HD link of the owner's photo.",
        );
        socket.receive([hdCopy, await fromOwnPhone("OWN-HD-ALONE", "OWN-HD-NEVER-SEEN")]);
        await until(() => received(agents, OWNER_JID, "OWN-HD-ALONE"), "the HD copy of a photo that was never read");
        assert.equal(
          received(agents, OWNER_JID, "OWN-HD-COPY"),
          false,
          "The HD copy of the owner's photo was a request.",
        );
        return { normal: "received", hdCopy: "skipped", hdCopyOfUnreadPhoto: "received" };
      },
    );

    await step(
      "saved history: the oldest copies go over the size limit, a delete for everyone deletes, an edit changes",
      async () => {
        const id = connectionId(agents);
        const author = `${FRIEND}@s.whatsapp.net`;
        const fileMessage = (messageId: string, fileName: string): WAMessage => ({
          key: { remoteJid: GROUP, fromMe: false, id: messageId, participant: author },
          message: { documentMessage: { fileName, mimetype: "text/plain", fileLength: 5, caption: messageId } },
          messageTimestamp: Math.floor(Date.now() / 1_000),
          pushName: "Ewa",
        });
        const change = (
          messageId: string,
          protocolMessage: proto.Message.IProtocolMessage,
          participant = author,
        ): WAMessage => ({
          key: { remoteJid: GROUP, fromMe: false, id: messageId, participant },
          message: { protocolMessage },
          messageTimestamp: Math.floor(Date.now() / 1_000),
          pushName: "Ewa",
        });
        const other = `${STRANGER}@s.whatsapp.net`;
        const savedText = (messageId: string) =>
          agents.messaging.history.recent(id, GROUP, null, 200).find((entry) => entry.id === messageId)?.text;
        phone.current().receive([fileMessage("IN-KEEP-1", "first.txt"), fileMessage("IN-KEEP-2", "second.txt")]);
        await until(() => savedText("IN-KEEP-2"), "the two saved file messages");
        const folder = runtime.filesPath(id);
        mkdirSync(folder, { recursive: true });
        const first = join(folder, "copy-first.txt");
        const second = join(folder, "copy-second.txt");
        writeFileSync(first, "first");
        writeFileSync(second, "secnd");
        assert.ok(agents.messaging.history.saveFilePath(id, GROUP, "IN-KEEP-1", `${GROUP}|IN-KEEP-1`, first, 5));
        assert.ok(agents.messaging.history.saveFilePath(id, GROUP, "IN-KEEP-2", `${GROUP}|IN-KEEP-2`, second, 5));
        assert.deepEqual(agents.messaging.history.trimFiles(id, 10), [], "Copies under the limit went.");
        assert.deepEqual(agents.messaging.history.trimFiles(id, 9), [first], "The oldest copy did not go first.");
        rmSync(first);
        const trimmed = await readHistory(agents, { place: GROUP, query: "IN-KEEP-1" });
        assert.deepEqual(trimmed.messages[0]?.files, [{ name: "first.txt" }], "A trimmed message kept its path.");

        phone.current().receive([
          change("EDIT-1", {
            type: proto.Message.ProtocolMessage.Type.MESSAGE_EDIT,
            key: { remoteJid: GROUP, id: "IN-KEEP-1", participant: author },
            editedMessage: { conversation: "the first file, renamed" },
          }),
          change(
            "EDIT-FORGED",
            {
              type: proto.Message.ProtocolMessage.Type.MESSAGE_EDIT,
              key: { remoteJid: GROUP, id: "IN-KEEP-1", participant: author },
              editedMessage: { conversation: "forged" },
            },
            other,
          ),
          change(
            "REVOKE-FORGED",
            {
              type: proto.Message.ProtocolMessage.Type.REVOKE,
              key: { remoteJid: GROUP, id: "IN-KEEP-1", participant: author },
            },
            other,
          ),
          change("REVOKE-1", {
            type: proto.Message.ProtocolMessage.Type.REVOKE,
            key: { remoteJid: GROUP, id: "IN-KEEP-2", participant: author },
          }),
        ]);
        await until(() => savedText("IN-KEEP-1") === "the first file, renamed", "the edited text");
        await until(() => savedText("IN-KEEP-2") === undefined && !existsSync(second), "the deleted message");
        assert.equal(savedText("IN-KEEP-1"), "the first file, renamed", "Another member changed or deleted a message.");
        assert.equal(received(agents, GROUP, "EDIT-1"), false, "An edit started work.");
        assert.equal(received(agents, GROUP, "REVOKE-1"), false, "A delete for everyone started work.");
        return { trimmed: 1, edited: true, revoked: true };
      },
    );

    await step(
      "saved history: a group message without a mention is saved with its file, and query and before find it",
      async () => {
        const id = connectionId(agents);
        const fileMessage: WAMessage = {
          key: { remoteJid: GROUP, fromMe: false, id: "IN-FILE", participant: `${FRIEND}@s.whatsapp.net` },
          message: {
            documentMessage: { fileName: "plan.pdf", mimetype: "application/pdf", fileLength: 4, caption: "the plan" },
          },
          messageTimestamp: Math.floor(Date.now() / 1_000),
          pushName: "Ewa",
        };
        phone.current().receive([fileMessage]);
        await until(
          () => agents.messaging.history.recent(id, GROUP, null, 50).some((entry) => entry.id === "IN-FILE"),
          "the saved file message",
        );
        assert.equal(received(agents, GROUP, "IN-FILE"), false, "A group message without a mention started work.");
        const all = await readHistory(agents, { place: GROUP });
        const texts = all.messages.map((entry) => entry.text);
        assert.ok(texts.includes("lunch?"), "A group message without a mention was not saved.");
        assert.ok(texts.includes("and the changelog"), "A reply was not saved.");
        const lunch = await readHistory(agents, { place: GROUP, query: "LUNCH" });
        assert.deepEqual(
          lunch.messages.map((entry) => entry.text),
          ["lunch?"],
        );
        const byAuthor = await readHistory(agents, { place: GROUP, query: "ewa plan" });
        assert.equal(byAuthor.messages.length, 1, "The query did not match the author and the text.");
        assert.deepEqual(byAuthor.messages[0]?.files, [{ name: "plan.pdf" }]);
        const early = await readHistory(agents, { place: GROUP, before: "2000-01-01T00:00:00Z" });
        assert.equal(early.messages.length, 0, "before did not limit the read.");
        const late = await readHistory(agents, { place: GROUP, before: "2999-01-01T00:00:00+02:00" });
        assert.equal(late.messages.length, all.messages.length);
        const folder = runtime.filesPath(id);
        mkdirSync(folder, { recursive: true });
        const copy = join(folder, "copy-plan.pdf");
        writeFileSync(copy, "plan");
        assert.ok(agents.messaging.history.saveFilePath(id, GROUP, "IN-FILE", `${GROUP}|IN-FILE`, copy, 4));
        const withPath = await readHistory(agents, { place: GROUP, query: "plan" });
        assert.deepEqual(withPath.messages[0]?.files, [{ name: "plan.pdf", path: copy }]);
        const values = credentials.get(id);
        assert.ok(values);
        const adapter = whatsAppDriver({ runtime }).createAdapter(values, {
          connectionId: "whatsapp-e2e",
          rateLimited: () => {},
        });
        await runCauseEffect(adapter.identify());
        const destination = join(root, "downloaded-plan.pdf");
        await runCauseEffect(
          adapter.download(
            {
              id: `${GROUP}|IN-FILE`,
              name: "plan.pdf",
              mimeType: "application/pdf",
              size: 4,
              url: `${GROUP}|IN-FILE`,
            },
            destination,
            1_024,
          ),
        );
        assert.equal(readFileSync(destination, "utf8"), "plan", "The download did not use the saved copy.");
        oldCopy = join(folder, "copy-old.txt");
        writeFileSync(oldCopy, "old");
        const sentAt = new Date(Date.now() - 91 * 24 * 60 * 60_000).toISOString();
        agents.messaging.history.save(
          id,
          GROUP,
          OLD_ID,
          FRIEND,
          {
            id: OLD_ID,
            authorName: "Ewa",
            text: "old news",
            sentAt,
            files: [
              {
                id: `${GROUP}|${OLD_ID}`,
                name: "old.txt",
                mimeType: "text/plain",
                size: 3,
                url: `${GROUP}|${OLD_ID}`,
                path: oldCopy,
              },
            ],
          },
          sentAt,
        );
        return { saved: all.messages.length, lunch: lunch.messages.length, copy: true };
      },
    );

    await step(
      "saved history: a group message that first arrives undecryptable is saved when it comes again",
      async () => {
        const id = connectionId(agents);
        const key = { remoteJid: GROUP, fromMe: false, id: "IN-RESENT", participant: `${FRIEND}@s.whatsapp.net` };
        const messageTimestamp = Math.floor(Date.now() / 1_000);
        phone.current().receive([
          {
            key,
            messageTimestamp,
            messageStubType: proto.WebMessageInfo.StubType.CIPHERTEXT,
            messageStubParameters: ["No SenderKeyRecord found for decryption"],
          },
        ]);
        phone.current().receive([{ key, messageTimestamp, message: { conversation: "coupon 10" }, pushName: "Ewa" }]);
        const saved = await until(
          () => agents.messaging.history.recent(id, GROUP, null, 200).find((entry) => entry.id === "IN-RESENT"),
          "the resent message",
        );
        assert.equal(saved.text, "coupon 10");
        return { saved: true };
      },
    );

    await step(
      "read only: a read-only group or contact is saved, starts no work, and OpenBot sends nothing to it",
      async () => {
        const id = connectionId(agents);
        const reader = "48600100800";
        const readerJid = `${reader}@s.whatsapp.net`;
        await runCauseEffect(messaging.addWhatsAppSender(OWNER, { id: reader, kind: "contact", name: "Reader" }));
        await runCauseEffect(messaging.setWhatsAppSenderReadOnly(OWNER, GROUP, true));
        await runCauseEffect(messaging.setWhatsAppSenderReadOnly(OWNER, reader, true));
        const modes = () =>
          new Map(
            (messaging.whatsappOverview().accounts[0]?.allowedSenders ?? []).map((sender) => [
              sender.id,
              sender.readOnly,
            ]),
          );
        assert.equal(modes().get(GROUP), true, "The group is not read only.");
        assert.equal(modes().get(reader), true, "The contact is not read only.");
        const from = phone.sent.length;
        const mention = message({
          chat: GROUP,
          participant: `${FRIEND}@s.whatsapp.net`,
          text: "@48600100200 we chose the blue logo",
          mentions: [OWNER_JID],
          pushName: "Ewa",
        });
        const direct = message({ chat: readerJid, text: "the client approved the blue logo", pushName: "Reader" });
        phone.current().receive([mention, direct]);
        const marker = message({ chat: OWNER_JID, fromMe: true, text: "marker read only" });
        phone.current().receive([marker]);
        await until(() => phone.reactedTo(marker.key.id), "the marker");
        await until(
          () => agents.messaging.history.recent(id, GROUP, null, 200).some((entry) => entry.id === mention.key.id),
          "the saved mention",
        );
        await until(
          () => agents.messaging.history.recent(id, readerJid, null, 200).some((entry) => entry.id === direct.key.id),
          "the saved direct message",
        );
        assert.equal(
          received(agents, GROUP, mention.key.id ?? ""),
          false,
          "A mention in a read-only group started work.",
        );
        assert.equal(received(agents, readerJid, direct.key.id ?? ""), false, "A read-only contact started work.");
        const notes = join(root, "read-only-notes.txt");
        writeFileSync(notes, "notes");
        const tool = (name: string, args: { place?: string; text?: string; files?: string[] }) =>
          runCauseEffect(
            agents.messaging.outboundTool(
              "agent-whatsapp-e2e",
              { threadId: "thread-whatsapp-e2e", turnId: "turn-whatsapp-e2e" },
              name,
              { connection: id, ...args },
              (paths) => Effect.succeed(paths.map(() => ({ name: "notes.txt", path: notes, mimeType: "text/plain" }))),
            ),
          );
        const groupPost = await tool("messaging_post", { place: GROUP, text: "Noted." });
        const contactPost = await tool("messaging_post", { place: `+${reader}`, text: "Noted." });
        const filePost = await tool("messaging_post", { place: GROUP, files: ["notes.txt"] });
        for (const refused of [groupPost, contactPost, filePost]) {
          assert.equal(refused.success, false, "A post to a read-only chat was accepted.");
          assert.match(refused.contentItems[0]?.text ?? "", /read only/u);
        }
        const listed = JSON.parse((await tool("messaging_list_places", {})).contentItems[0]?.text ?? "{}");
        assert.ok(
          isDynamicRecord(listed) &&
            Array.isArray(listed.places) &&
            listed.places.some((place) => isDynamicRecord(place) && place.id === GROUP && place.readOnly === true),
          "The group is not marked read only in the places.",
        );
        const history = await readHistory(agents, { place: GROUP, query: "blue logo" });
        assert.deepEqual(
          history.messages.map((entry) => entry.text),
          ["@48600100200 we chose the blue logo"],
        );
        const elsewhere = phone.sent.slice(from).filter((sent) => sent.jid !== OWNER_JID);
        assert.deepEqual(elsewhere, [], "OpenBot sent something to a read-only chat.");
        await runCauseEffect(messaging.setWhatsAppSenderReadOnly(OWNER, GROUP, false));
        await runCauseEffect(messaging.removeWhatsAppSender(OWNER, reader));
        assert.equal(modes().get(GROUP), false, "The group does not give work again.");
        return { saved: 2, sent: elsewhere.length };
      },
    );

    await reactionStep(
      "every message: a group set to every message gives each message to one conversation, with no reaction (#6241)",
      async () => {
        const id = connectionId(agents);
        const group = () =>
          (messaging.whatsappOverview().accounts[0]?.allowedSenders ?? []).find((sender) => sender.id === GROUP);
        assert.equal(group()?.everyMessage, false, "A group answers every message by default.");
        await runCauseEffect(messaging.setWhatsAppGroupEveryMessage(OWNER, GROUP, true));
        assert.equal(group()?.everyMessage, true, "The group does not answer every message.");
        const refused = await Effect.runPromiseExit(messaging.setWhatsAppGroupEveryMessage(OWNER, STRANGER, true));
        assert.equal(refused._tag, "Failure", "A contact was set to every message.");
        const from = phone.sent.length;
        const first = message({
          chat: GROUP,
          participant: "48600100901@s.whatsapp.net",
          text: "does anyone know when the shop opens?",
          pushName: "Ewa",
        });
        const second = message({
          chat: GROUP,
          participant: "48600100902@s.whatsapp.net",
          text: "I think at nine",
          pushName: "Ola",
        });
        const notice = message({
          chat: GROUP,
          participant: "48600100902@s.whatsapp.net",
          text: sourceTranslateFor("pt")("status.messaging.whatsappGroupFailed"),
        });
        phone.current().receive([first]);
        await until(() => received(agents, GROUP, first.key.id ?? ""), "the first unmentioned group message");
        const quotedNotice = message({
          chat: GROUP,
          participant: "48600100903@s.whatsapp.net",
          text: sourceText("status.messaging.whatsappGroupFailed"),
          quotedId: first.key.id ?? "",
          quotedParticipant: first.key.participant ?? "",
        });
        const input = { platform: "whatsapp", workspaceId: OWNER } as const;
        const { texts } = await runCauseEffect(messaging.statusMessages(input));
        const failed = "Vou tentar mais tarde.";
        await runCauseEffect(messaging.statusMessages({ ...input, texts: { ...texts, failed } }));
        const custom = message({
          chat: GROUP,
          participant: "48600100903@s.whatsapp.net",
          text: failed,
          quotedId: first.key.id ?? "",
          quotedParticipant: first.key.participant ?? "",
        });
        const translated = message({
          chat: GROUP,
          participant: "48600100903@s.whatsapp.net",
          text: sourceTranslateFor("pt")("status.messaging.delegatedTo", { agent: "Ana" }),
        });
        phone.current().receive([notice, quotedNotice, custom, translated, second]);
        await until(() => received(agents, GROUP, second.key.id ?? ""), "the second unmentioned group message");
        await runCauseEffect(messaging.statusMessages({ ...input, texts }));
        for (const post of [notice, quotedNotice, custom, translated])
          assert.ok(!received(agents, GROUP, post.key.id ?? ""), "A failure notice started a request.");
        const link = agents.messaging.store.linkByKey(id, GROUP, "dm");
        assert.ok(link, "The group messages are not in one group conversation.");
        const request = mailbox.unresolvedMessagingDeliveries(link.linkId)[0];
        assert.ok(request, "No request waits in the group conversation.");
        const prompt =
          (await runCauseEffect(agents.messaging.prepare({ delivery: request.delivery, managedAttachments: [] })))
            ?.text ?? "";
        assert.ok(prompt.includes("Every message of this group reaches you"), "The prompt does not say why it came.");
        assert.ok(prompt.includes("NO_REPLY"), "The prompt does not let the agent stay quiet.");
        const toGroup = phone.sent.slice(from).filter((sent) => sent.jid === GROUP);
        assert.deepEqual(toGroup, [], "OpenBot reacted or posted in the group before an answer.");
        const stopChatter = message({
          chat: GROUP,
          participant: "48600100901@s.whatsapp.net",
          text: "stop",
          pushName: "Ewa",
        });
        phone.current().receive([stopChatter]);
        await until(() => received(agents, GROUP, stopChatter.key.id ?? ""), "the unmentioned stop message");
        assert.ok(
          received(agents, GROUP, first.key.id ?? "") &&
            mailbox
              .unresolvedMessagingDeliveries(link.linkId)
              .some((context) => mailbox.messagingOrigin(context.delivery.id)?.platformMessageId === first.key.id),
          "An unmentioned stop in the group cancelled the author's request.",
        );

        await finishMessage(GROUP, first.key.id ?? "", "turn-every-message", "The shop opens at nine.");
        await until(() => phone.textsTo(GROUP).includes("The shop opens at nine."), "the group answer");
        assert.ok(!phone.reactedTo(first.key.id), "The group got a reaction on completion.");

        await runCauseEffect(messaging.setWhatsAppSenderReadOnly(OWNER, GROUP, true));
        assert.equal(group()?.everyMessage, false, "A read-only group still answers every message.");
        await runCauseEffect(messaging.setWhatsAppSenderReadOnly(OWNER, GROUP, false));
        await runCauseEffect(messaging.setWhatsAppGroupEveryMessage(OWNER, GROUP, true));
        await runCauseEffect(messaging.setWhatsAppGroupEveryMessage(OWNER, GROUP, false));
        assert.deepEqual(
          { readOnly: group()?.readOnly, everyMessage: group()?.everyMessage },
          { readOnly: false, everyMessage: false },
        );
        const unmentioned = message({
          chat: GROUP,
          participant: `${FRIEND}@s.whatsapp.net`,
          text: "see you there",
          pushName: "Ewa",
        });
        phone.current().receive([unmentioned]);
        await until(
          () => agents.messaging.history.recent(id, GROUP, null, 200).some((entry) => entry.id === unmentioned.key.id),
          "the saved unmentioned message",
        );
        assert.equal(
          received(agents, GROUP, unmentioned.key.id ?? ""),
          false,
          "A group that needs a mention again started work without one.",
        );
        for (const author of ["48600100901", "48600100902"])
          await runCauseEffect(agents.messaging.stop(link.linkId, author));
        await until(
          () => mailbox.unresolvedMessagingDeliveries(link.linkId).length === 0,
          "the stopped group requests",
        );
        return { conversation: link.threadKey, groupSends: toGroup.length };
      },
    );

    await step(
      "LID mention: with no saved LID, a mention of the linked number's LID starts work (#15921)",
      async () => {
        const context = {
          me: { number: OWNER, lid: null },
          openedAt: Date.now(),
          now: Date.now(),
          rules: {
            ownNumber: true,
            contacts: new Map<string, string>(),
            groups: new Set([GROUP]),
            readOnly: new Set<string>(),
            everyMessage: new Set<string>(),
          },
          chats: new WhatsAppChatState(),
          isOwnPost: () => false,
          threadOf: () => null,
          numberForLid: async (lid: string) =>
            lid === `${OWNER_LID}@lid` ? OWNER : lid === LID_FRIEND_CHAT ? LID_FRIEND : null,
        };
        const ownMention = await whatsAppInbound(
          message({
            chat: GROUP,
            participant: LID_FRIEND_CHAT,
            text: `@${OWNER_LID} is the build green?`,
            mentions: [`${OWNER_LID}@lid`],
          }),
          context,
        );
        assert.equal(ownMention?.type, "message", "A mention of the linked number's LID started no work.");
        assert.ok(ownMention?.type === "message");
        assert.equal(
          ownMention.message.text,
          "is the build green?",
          "The mention of the linked number stayed in the text.",
        );
        assert.deepEqual(ownMention.message.mentionedUserIds, [], "The linked number counted as another person.");
        const otherMention = await whatsAppInbound(
          message({ chat: GROUP, participant: OWNER_JID, text: "@999123 lunch?", mentions: [LID_FRIEND_CHAT] }),
          { ...context, me: { number: FRIEND, lid: null } },
        );
        assert.equal(otherMention, null, "A mention of another member started work.");
        return { ownMention: ownMention.message.text, otherMention: null };
      },
    );

    await step("LID authors: a LID chat with a phone form, and a LID group member, map to their numbers", async () => {
      const input = parseWhatsAppSenderInput({
        workspaceId: OWNER,
        sender: { id: "+48 600 100 500", kind: "contact", name: "Dan" },
      });
      assert.equal(input.sender.id, LID_FRIEND);
      await runCauseEffect(messaging.addWhatsAppSender(input.workspaceId, input.sender));
      const direct = message({
        chat: "999123@lid",
        remoteJidAlt: `${LID_FRIEND}@s.whatsapp.net`,
        text: "status?",
        id: lidDirectId,
      });
      phone.current().receive([direct]);
      await until(
        () => received(agents, `${LID_FRIEND}@s.whatsapp.net`, direct.key.id ?? ""),
        "the LID direct message",
      );
      const lidOnly = message({ chat: "999456@lid", text: "still there?" });
      phone.current().receive([lidOnly]);
      await until(() => received(agents, `${LID_FRIEND}@s.whatsapp.net`, lidOnly.key.id ?? ""), "the LID-only message");
      const ownerReply = message({ chat: LID_FRIEND_CHAT, fromMe: true, text: "On my way, 10 minutes" });
      const unknownJid = "48600100999@s.whatsapp.net";
      const ownerToUnknown = message({ chat: unknownJid, fromMe: true, text: "See you" });
      const marker = message({ chat: OWNER_JID, fromMe: true, text: "marker LID" });
      phone.current().receive([ownerReply, ownerToUnknown, marker]);
      await until(() => phone.reactedTo(marker.key.id), "the marker");
      assert.equal(
        received(agents, `${LID_FRIEND}@s.whatsapp.net`, ownerReply.key.id ?? ""),
        false,
        "The owner's message to an allowed contact started work.",
      );
      const id = connectionId(agents);
      assert.ok(
        agents.messaging.history
          .recent(id, `${LID_FRIEND}@s.whatsapp.net`, null, 200)
          .some((entry) => entry.id === ownerReply.key.id),
        "The owner's message to an allowed contact was not saved.",
      );
      assert.equal(
        agents.messaging.history.recent(id, unknownJid, null, 200).length,
        0,
        "The owner's message to a contact that is not allowed was saved.",
      );
      const read = await readHistory(agents, { place: `${LID_FRIEND}@s.whatsapp.net` });
      const directionOf = (messageId: string | null | undefined) =>
        read.messages.find((entry) => entry.id === messageId)?.direction;
      assert.equal(directionOf(direct.key.id), "incoming", "The contact's message is not marked incoming.");
      assert.equal(directionOf(ownerReply.key.id), "outgoing", "The owner's message is not marked outgoing.");
      assert.equal(read.note.includes("are not saved"), false, "The history note says the owner's messages are lost.");
      return { chat: `${LID_FRIEND}@s.whatsapp.net`, ownerReplySaved: true, directions: true };
    });

    await step("LID contacts: posts, edits and reactions to a contact with a LID go to the LID chat", async () => {
      const values = credentials.get(connectionId(agents));
      assert.ok(values);
      const adapter = whatsAppDriver({ runtime }).createAdapter(values, {
        connectionId: "whatsapp-e2e",
        rateLimited: () => {},
      });
      await runCauseEffect(adapter.identify());
      const target = { platformChannelId: `${LID_FRIEND}@s.whatsapp.net`, replyThreadId: null };
      const sentFrom = phone.sent.length;
      const status = await runCauseEffect(adapter.post(target, { text: "Working on it" }));
      await runCauseEffect(adapter.postAnswer(target, "Done", status));
      await runCauseEffect(adapter.react(target, "IN-LID-REACT", "done", true));
      const sent = phone.sent
        .slice(sentFrom)
        .filter((entry) => entry.jid === LID_FRIEND_CHAT || entry.jid === `${LID_FRIEND}@s.whatsapp.net`);
      assert.ok(
        sent.every((entry) => entry.jid === LID_FRIEND_CHAT),
        "A post to a contact with a LID went to the phone number, where WhatsApp may not deliver it.",
      );
      assert.ok(phone.textsTo(LID_FRIEND_CHAT).includes("Working on it"), "The status post did not go out.");
      const edit = sent.find((entry) => "edit" in entry.content && entry.content.edit?.id === status)?.content;
      assert.ok(
        edit && "edit" in edit && edit.edit?.remoteJid === LID_FRIEND_CHAT,
        "The answer did not edit the status post in the LID chat.",
      );
      const reaction = sent.find(
        (entry) => "react" in entry.content && entry.content.react.key?.id === "IN-LID-REACT",
      )?.content;
      assert.ok(
        reaction && "react" in reaction && reaction.react.key?.remoteJid === LID_FRIEND_CHAT,
        "The reaction names another chat.",
      );
      return { chat: LID_FRIEND_CHAT, posts: sent.length };
    });

    await step(
      "Brazilian numbers: a contact typed with the 9 gets work through the form that WhatsApp sends",
      async () => {
        const accountJid = `${BRAZIL_ACCOUNT}@s.whatsapp.net`;
        agents.messaging.store.addAllowedSender(connectionId(agents), {
          id: BRAZIL_TYPED,
          kind: "contact",
          name: "Bia",
        });
        const saved = message({ chat: accountJid, text: "oi, tudo bem?" });
        phone.current().receive([saved]);
        await until(() => received(agents, accountJid, saved.key.id ?? ""), "the message of the saved contact");
        const values = credentials.get(connectionId(agents));
        assert.ok(values);
        const adapter = whatsAppDriver({ runtime }).createAdapter(values, {
          connectionId: "whatsapp-e2e",
          rateLimited: () => {},
        });
        await runCauseEffect(adapter.identify());
        await runCauseEffect(
          adapter.postAnswer({ platformChannelId: accountJid, replyThreadId: null }, "Resposta", null),
        );
        await until(() => phone.textsTo(accountJid).includes("Resposta"), "the answer to the saved contact");
        agents.messaging.store.removeAllowedSender(connectionId(agents), BRAZIL_TYPED);
        const input = parseWhatsAppSenderInput({
          workspaceId: OWNER,
          sender: { id: "+55 31 9 8888-7777", kind: "contact", name: "Bia" },
        });
        await runCauseEffect(messaging.addWhatsAppSender(input.workspaceId, input.sender));
        const ids = messaging.whatsappOverview().accounts[0]?.allowedSenders.map((sender) => sender.id) ?? [];
        assert.ok(ids.includes(BRAZIL_ACCOUNT), "The contact was not saved in the form that WhatsApp has.");
        assert.ok(!ids.includes(BRAZIL_TYPED), "The contact was saved as typed.");
        const posted = await runCauseEffect(
          agents.messaging.outboundTool(
            "agent-whatsapp-e2e",
            { threadId: "thread-whatsapp-e2e", turnId: "turn-whatsapp-e2e" },
            "messaging_post",
            { connection: connectionId(agents), place: "+55 31 9 8888-7777", text: "Lembrete" },
            () => Effect.succeed([]),
          ),
        );
        assert.ok(posted.success, posted.contentItems[0]?.text);
        await until(() => phone.textsTo(accountJid).includes("Lembrete"), "the post to the typed number");
        return { saved: BRAZIL_ACCOUNT, postedTo: accountJid };
      },
    );

    await step(
      "Mexican numbers: a contact typed as +52 gets work from the +521 form that WhatsApp sends (#20471)",
      async () => {
        const accountJid = `${MEXICO_ACCOUNT}@s.whatsapp.net`;
        const probe = async (readOnly: boolean) => {
          const chats = new WhatsAppChatState();
          const inbound = await whatsAppInbound(message({ chat: accountJid, text: "hola" }), {
            me: { number: OWNER, lid: null },
            openedAt: Date.now(),
            now: Date.now(),
            rules: {
              ownNumber: true,
              contacts: new Map([[MEXICO_TYPED, "Ada"]]),
              groups: new Set<string>(),
              readOnly: new Set(readOnly ? [MEXICO_TYPED] : []),
              everyMessage: new Set<string>(),
            },
            chats,
            isOwnPost: () => false,
            threadOf: () => null,
            numberForLid: async () => null,
          });
          return { inbound, saved: chats.recent(accountJid, null, 10).length };
        };
        const readOnly = await probe(true);
        assert.equal(readOnly.inbound, null, "A read-only contact in the other form started work.");
        assert.equal(readOnly.saved, 1, "A read-only contact in the other form was not saved.");
        agents.messaging.store.addAllowedSender(connectionId(agents), {
          id: MEXICO_TYPED,
          kind: "contact",
          name: "Ada",
        });
        const saved = message({ chat: accountJid, text: "hola, ¿cómo estás?" });
        phone.current().receive([saved]);
        await until(() => received(agents, accountJid, saved.key.id ?? ""), "the message of the saved contact");
        const values = credentials.get(connectionId(agents));
        assert.ok(values);
        const adapter = whatsAppDriver({ runtime }).createAdapter(values, {
          connectionId: "whatsapp-e2e",
          rateLimited: () => {},
        });
        await runCauseEffect(adapter.identify());
        await runCauseEffect(
          adapter.postAnswer({ platformChannelId: accountJid, replyThreadId: null }, "Respuesta", null),
        );
        await until(() => phone.textsTo(accountJid).includes("Respuesta"), "the answer to the saved contact");
        agents.messaging.store.removeAllowedSender(connectionId(agents), MEXICO_TYPED);
        const input = parseWhatsAppSenderInput({
          workspaceId: OWNER,
          sender: { id: "+52 55 1234 5678", kind: "contact", name: "Ada" },
        });
        await runCauseEffect(messaging.addWhatsAppSender(input.workspaceId, input.sender));
        const ids = messaging.whatsappOverview().accounts[0]?.allowedSenders.map((sender) => sender.id) ?? [];
        assert.ok(ids.includes(MEXICO_ACCOUNT), "The contact was not saved in the form that WhatsApp has.");
        assert.ok(!ids.includes(MEXICO_TYPED), "The contact was saved as typed.");
        const history = await readHistory(agents, { place: accountJid });
        assert.ok(
          history.messages.some((entry) => entry.text === "hola, ¿cómo estás?"),
          "The history of the contact does not show the message.",
        );
        const posted = await runCauseEffect(
          agents.messaging.outboundTool(
            "agent-whatsapp-e2e",
            { threadId: "thread-whatsapp-e2e", turnId: "turn-whatsapp-e2e" },
            "messaging_post",
            { connection: connectionId(agents), place: "+52 55 1234 5678", text: "Recordatorio" },
            () => Effect.succeed([]),
          ),
        );
        assert.ok(posted.success, posted.contentItems[0]?.text);
        await until(() => phone.textsTo(accountJid).includes("Recordatorio"), "the post to the typed number");
        return { saved: MEXICO_ACCOUNT, postedTo: accountJid, readOnlySaved: readOnly.saved };
      },
    );

    await step("burst: short messages of one person within 1.5 s become one request", async () => {
      const strangerJid = `${STRANGER}@s.whatsapp.net`;
      const first = message({ chat: strangerJid, text: "one more thing" });
      const second = message({ chat: strangerJid, text: "the logs are in Shared" });
      phone.current().receive([first]);
      phone.current().receive([second]);
      await until(() => received(agents, strangerJid, first.key.id ?? ""), "the joined request");
      assert.equal(received(agents, strangerJid, second.key.id ?? ""), false, "The burst was not joined.");
      return { joined: 2 };
    });

    await step(
      "burst: files and texts of one person while two requests wait join the waiting request (#26353)",
      async () => {
        const strangerJid = `${STRANGER}@s.whatsapp.net`;
        const link = agents.messaging.store.linkByKey(connectionId(agents), strangerJid, "dm");
        assert.ok(link, "No conversation for the allowed person.");
        for (const context of mailbox.unresolvedMessagingDeliveries(link.linkId))
          mailbox.cancelNow(link.agentId, context.delivery.id);
        const file = (id: string, content: proto.IMessage): WAMessage => ({
          key: { remoteJid: strangerJid, fromMe: false, id },
          message: content,
          messageTimestamp: Math.floor(Date.now() / 1_000),
          pushName: "Someone",
        });
        const pdf = (id: string, fileName: string) =>
          file(id, { documentMessage: { fileName, mimetype: "application/pdf", fileLength: 4 } });
        const burst = [
          pdf("IN-BURST-PDF-1", "id.pdf"),
          pdf("IN-BURST-PDF-2", "address.pdf"),
          file("IN-BURST-PHOTO", { imageMessage: { mimetype: "image/jpeg", fileLength: 4 } }),
          message({ chat: strangerJid, text: "these are the papers", id: "IN-BURST-TEXT" }),
          message({ chat: strangerJid, text: "/registrar", id: "IN-BURST-COMMAND" }),
        ];
        for (const entry of burst) {
          phone.current().receive([entry]);
          await until(() => received(agents, strangerJid, entry.key.id ?? ""), `${entry.key.id} in a request`);
        }
        const open = mailbox.unresolvedMessagingDeliveries(link.linkId);
        assert.equal(open.length, 2, "The burst made more than two requests.");
        const joined = open[1];
        assert.ok(joined, "No joined request.");
        assert.ok(joined.delivery.text.includes("these are the papers"), "The text did not join the request.");
        assert.ok(joined.delivery.text.endsWith("/registrar"), "The command did not join the request.");
        assert.ok(!joined.delivery.text.startsWith("(The message has no text.)"), "The empty-text note stayed.");
        assert.deepEqual(mailbox.messagingOrigin(joined.delivery.id)?.mergedMessageIds, [
          "IN-BURST-PHOTO",
          "IN-BURST-TEXT",
          "IN-BURST-COMMAND",
        ]);
        for (const entry of burst) await until(() => phone.reactedTo(entry.key.id), `the reaction to ${entry.key.id}`);
        const burstIds = new Set(burst.map((entry) => entry.key.id));
        assert.ok(
          !phone.sent.some(
            (sent) =>
              "react" in sent.content && burstIds.has(sent.content.react.key?.id) && sent.content.react.text === "❌",
          ),
          "A message of the burst was refused.",
        );
        for (const context of open) mailbox.cancelNow(link.agentId, context.delivery.id);
        return { requests: open.length, joined: 3 };
      },
    );

    await step(
      "numbered answers: 1 approves the quoted menu, 2 denies the newest one, only for its buttons; in an every-message group only a quoted answer counts",
      async () => {
        const chats = new WhatsAppChatState();
        chats.rememberMenu("MENU1", {
          chatJid: OWNER_JID,
          threadKey: "dm",
          buttons: [
            { action: "accept", label: "Approve", token: "t-accept" },
            { action: "decline", label: "Deny", token: "t-decline" },
          ],
        });
        const context = {
          me: { number: OWNER, lid: `${OWNER_LID}@lid` },
          openedAt: Date.now(),
          now: Date.now(),
          rules: {
            ownNumber: true,
            contacts: new Map<string, string>(),
            groups: new Set<string>(),
            readOnly: new Set<string>(),
            everyMessage: new Set<string>(),
          },
          chats,
          isOwnPost: () => false,
          threadOf: () => null,
          numberForLid: async () => null,
        };
        const quoted = await whatsAppInbound(
          message({ chat: OWNER_JID, fromMe: true, text: "1", quotedId: "MENU1", quotedParticipant: OWNER_JID }),
          context,
        );
        assert.equal(quoted?.type, "action");
        assert.ok(quoted?.type === "action" && quoted.action.type === "approval" && quoted.action.token === "t-accept");
        const newest = await whatsAppInbound(message({ chat: OWNER_JID, fromMe: true, text: "2" }), context);
        assert.ok(
          newest?.type === "action" && newest.action.type === "approval" && newest.action.decision === "decline",
        );
        const plain = await whatsAppInbound(message({ chat: `${STRANGER}@s.whatsapp.net`, text: "1" }), context);
        assert.equal(plain, null, "A stranger's 1 counted on a personal number.");
        chats.rememberMenu("GROUPMENU", {
          chatJid: GROUP,
          threadKey: "dm",
          buttons: [
            { action: "accept", label: "Approve", token: "g-accept" },
            { action: "decline", label: "Deny", token: "g-decline" },
          ],
        });
        const everyGroup = {
          ...context,
          rules: { ...context.rules, groups: new Set([GROUP]), everyMessage: new Set([GROUP]) },
          isOwnPost: (messageId: string) => messageId === "GROUPMENU",
        };
        const chatter = await whatsAppInbound(
          message({ chat: GROUP, participant: `${FRIEND}@s.whatsapp.net`, text: "yes" }),
          everyGroup,
        );
        assert.equal(chatter?.type, "message", "An unquoted yes in an every-message group answered the menu.");
        assert.ok(chatter?.type === "message");
        assert.equal(chatter.message.mentioned, undefined, "Group chatter counted as a mention.");
        const answer = await whatsAppInbound(
          message({
            chat: GROUP,
            participant: `${FRIEND}@s.whatsapp.net`,
            text: "1",
            quotedId: "GROUPMENU",
            quotedParticipant: OWNER_JID,
          }),
          everyGroup,
        );
        assert.ok(
          answer?.type === "action" && answer.action.type === "approval" && answer.action.token === "g-accept",
          "A quoted 1 in an every-message group did not answer the menu.",
        );
        const mention = await whatsAppInbound(
          message({
            chat: GROUP,
            participant: `${FRIEND}@s.whatsapp.net`,
            text: `@${OWNER} what time is it?`,
            mentions: [OWNER_JID],
          }),
          everyGroup,
        );
        assert.ok(mention?.type === "message" && mention.message.mentioned === true, "A mention was not marked.");
        const otherOpenBot = await whatsAppInbound(
          message({
            chat: GROUP,
            participant: `${FRIEND}@s.whatsapp.net`,
            text: sourceText("status.messaging.busy"),
          }),
          everyGroup,
        );
        assert.equal(otherOpenBot, null, "A post of another OpenBot number in an every-message group started work.");
        return { approved: true, groupChatter: chatter.message.text };
      },
    );

    await step("adapter: a post outside the allowed chats is refused, and a late edit becomes a new post", async () => {
      const values = credentials.get(connectionId(agents));
      assert.ok(values);
      const adapter = whatsAppDriver({ runtime }).createAdapter(values, {
        connectionId: "whatsapp-e2e",
        rateLimited: () => {},
      });
      await runCauseEffect(adapter.identify());
      const refused = await Effect.runPromise(
        Effect.result(
          adapter.postAnswer({ platformChannelId: "48611111111@s.whatsapp.net", replyThreadId: null }, "hi", null),
        ),
      );
      assert.equal(refused._tag, "Failure", "A post to a chat that is not allowed went out.");
      const pending = await Effect.runPromise(
        Effect.result(
          adapter.postAnswer({ platformChannelId: "48600999901@s.whatsapp.net", replyThreadId: null }, "hi", null),
        ),
      );
      assert.equal(pending._tag, "Failure", "A post to a person who only got a pairing code went out.");
      const before = phone.textsTo(OWNER_JID).length;
      await runCauseEffect(
        adapter.edit({ platformChannelId: OWNER_JID, replyThreadId: null }, "UNKNOWN-POST", { text: "Updated" }),
      );
      await until(() => phone.textsTo(OWNER_JID).length === before + 1, "the edit as a new post");
      assert.equal(phone.textsTo(OWNER_JID).at(-1), "Updated", "A post in the owner's own chat has extra text.");
      const contactJid = `${STRANGER}@s.whatsapp.net`;
      await runCauseEffect(
        adapter.post({ platformChannelId: contactJid, replyThreadId: null }, { text: "To a contact" }),
      );
      await until(() => phone.textsTo(contactJid).includes("To a contact"), "the post to an allowed contact, as it is");
      return { refused: true, ownChatAsIs: true };
    });

    await step("adapter: a post that the server refuses in its ack fails, and is not reported as sent", async () => {
      const values = credentials.get(connectionId(agents));
      assert.ok(values);
      const adapter = whatsAppDriver({ runtime }).createAdapter(values, {
        connectionId: "whatsapp-e2e",
        rateLimited: () => {},
      });
      await runCauseEffect(adapter.identify());
      const contactJid = `${STRANGER}@s.whatsapp.net`;
      phone.refused.set(contactJid, "463");
      try {
        const sentFrom = phone.sent.length;
        const refused = await Effect.runPromise(
          Effect.result(adapter.postAnswer({ platformChannelId: contactJid, replyThreadId: null }, "Test", null)),
        );
        assert.ok(
          phone.sent.slice(sentFrom).some((sent) => sent.jid === contactJid),
          "The post never reached the server.",
        );
        assert.equal(refused._tag, "Failure", "A post that the server refused counted as sent.");
        const cause = refused._tag === "Failure" ? refused.failure.cause : null;
        assert.ok(cause instanceof WhatsAppRefusedError, "The failure does not say that WhatsApp refused the post.");
        assert.equal(cause.code, "whatsapp_463");
      } finally {
        phone.refused.delete(contactJid);
      }
      const accepted = await runCauseEffect(
        adapter.postAnswer({ platformChannelId: contactJid, replyThreadId: null }, "Accepted", null),
      );
      assert.ok(accepted, "A post with a clean ack did not return its id.");
      return { refusedCode: "whatsapp_463", acceptedId: accepted };
    });

    await step("adapter: an answer that mentions a person is a new post that notifies them", async () => {
      const values = credentials.get(connectionId(agents));
      assert.ok(values);
      const adapter = whatsAppDriver({ runtime }).createAdapter(values, {
        connectionId: "whatsapp-e2e",
        rateLimited: () => {},
      });
      await runCauseEffect(adapter.identify());
      const target = { platformChannelId: OWNER_JID, replyThreadId: null };
      const sentFrom = phone.sent.length;
      const quiet = await runCauseEffect(adapter.post(target, { text: "Working on it…" }));
      const quietText = `Done. Mail support@${FRIEND}.example, run \`ping @${FRIEND}\`.`;
      assert.equal(await runCauseEffect(adapter.postAnswer(target, quietText, quiet)), quiet);
      assert.ok(
        phone.sent.some((sent) => "edit" in sent.content && sent.content.edit?.id === quiet),
        "An answer without a mention did not edit the status post.",
      );
      const status = await runCauseEffect(adapter.post(target, { text: "Working on it…" }));
      const answerId = await runCauseEffect(adapter.postAnswer(target, `Done, @${FRIEND}.`, status));
      assert.notEqual(answerId, status, "An answer with a mention kept the edited status post.");
      const sent = phone.sent.slice(sentFrom);
      assert.ok(
        !sent.some((entry) => "edit" in entry.content && entry.content.edit?.id === status),
        "An answer with a mention was an edit, which notifies nobody.",
      );
      const deleted = sent.findIndex((entry) => "delete" in entry.content && entry.content.delete?.id === status);
      assert.ok(deleted >= 0, "The status post stayed above the answer.");
      const answerAt = sent.findIndex((entry) => entry.id === answerId);
      assert.ok(answerAt < deleted, "The status post was deleted before the answer was posted.");
      const answer = sent[answerAt];
      assert.ok(answer && "mentions" in answer.content, "The answer was not sent.");
      assert.deepEqual(answer.content.mentions, [`${FRIEND}@s.whatsapp.net`], "The answer did not list the person.");
      return { mentions: answer.content.mentions };
    });

    await step(
      "unconfirmed post: messaging_post fails, its files still go, the chat history keeps it, a reply finds it (#17557)",
      async () => {
        const sales = agents.listAgents().find((agent) => agent.name === "Sales");
        assert.ok(sales, "No Sales agent.");
        const jid = `${UNCONFIRMED_CONTACT}@s.whatsapp.net`;
        await runCauseEffect(
          messaging.addWhatsAppSender(OWNER, { id: UNCONFIRMED_CONTACT, kind: "contact", name: "Ola" }),
        );
        try {
          await postAs(agents, sales.id, jid, "CONFIRMED-17557");
          const folder = await mkdtemp(join(tmpdir(), "openbot-wa-unconfirmed-"));
          const attached = ["first.txt", "second.txt"].map((name) => {
            const path = join(folder, name);
            writeFileSync(path, `${name} of the unconfirmed post`);
            return { name, path, mimeType: "text/plain" };
          });
          const documents = () => phone.sent.filter((sent) => sent.jid === jid && "document" in sent.content).length;
          const documentsBefore = documents();
          const socket = phone.current();
          phone.holdAcks = true;
          const unconfirmed = await runCauseEffect(
            agents.messaging.outboundTool(
              sales.id,
              { threadId: `thread-${sales.id}`, turnId: `turn-${sales.id}` },
              "messaging_post",
              {
                connection: connectionId(agents),
                place: jid,
                text: "UNCONFIRMED-17557",
                files: attached.map((file) => file.name),
              },
              () => Effect.succeed(attached),
            ),
          );
          phone.holdAcks = false;
          await rm(folder, { recursive: true, force: true });
          const text = unconfirmed.contentItems[0]?.text ?? "";
          assert.equal(unconfirmed.success, false, `An unconfirmed post counted as sent: ${text}`);
          assert.ok(text.includes("WhatsApp did not confirm the message"), `The agent was not told: ${text}`);
          assert.ok(text.includes("check the chat"), `The agent was not told to have the chat checked: ${text}`);
          assert.ok(phone.textsTo(jid).includes("UNCONFIRMED-17557"), "The unconfirmed post never reached the server.");
          assert.equal(documents() - documentsBefore, 2, "The files of an unconfirmed post were not sent.");
          assert.ok(
            text.includes("The files of this post were sent."),
            `The agent was not told about the files: ${text}`,
          );
          await until(
            () => socket.ended && connection(messaging)?.state === "connected",
            "connected again after the unconfirmed post",
            20_000,
          );
          const history = (await readHistory(agents, { place: jid })).messages.map((entry) => entry.text);
          assert.ok(
            history.some((entry) => entry.includes("CONFIRMED-17557")),
            "The confirmed post is not in the history.",
          );
          assert.ok(
            history.some((entry) => entry.includes("UNCONFIRMED-17557")),
            "A post that can arrive late is missing from the chat history.",
          );
          const reply = message({ chat: jid, text: "Got both, thanks." });
          phone.current().receive([reply]);
          await until(() => received(agents, jid, reply.key.id ?? ""), "the contact's reply in a mailbox");
          const link = agents.messaging.store.linkByKey(connectionId(agents), jid, "dm");
          assert.ok(link, "No conversation for the contact's reply.");
          const request = mailbox.unresolvedMessagingDeliveries(link.linkId)[0];
          assert.ok(request, "No request waits in the contact's chat.");
          const prepared = await runCauseEffect(
            agents.messaging.prepare({ delivery: request.delivery, managedAttachments: [] }),
          );
          assert.ok(
            prepared?.text.includes("UNCONFIRMED-17557"),
            "The reply to an unconfirmed post that arrived does not show that post.",
          );
          await runCauseEffect(mailbox.markStarting(request.delivery.id));
          await runCauseEffect(mailbox.markTerminal(request.delivery.id, "completed", null));
          return { unconfirmed: "not_confirmed", history: history.length, replySeesPost: true };
        } finally {
          phone.holdAcks = false;
          await runCauseEffect(messaging.removeWhatsAppSender(OWNER, UNCONFIRMED_CONTACT));
        }
      },
    );

    await step("routine result: a post that WhatsApp does not confirm is uncertain, not sent (#18541)", async () => {
      const sales = agents.listAgents().find((agent) => agent.name === "Sales");
      assert.ok(sales, "No Sales agent.");
      const routine = agents.createRoutine({
        agentId: sales.id,
        name: "Bulletin",
        instruction: "Write the morning bulletin.",
        active: false,
        timezone: "UTC",
        schedule: { kind: "daily", time: "09:00" },
      });
      const store = new RoutineResultStore(database);
      const destination = {
        connectionId: connectionId(agents),
        platform: "whatsapp" as const,
        connectionName: "WhatsApp",
        placeId: GROUP,
        placeName: "Team",
      };
      const addRun = (runId: string, answer: string) => {
        const at = new Date().toISOString();
        database.connection
          .prepare(
            `INSERT INTO projection_routine_runs (run_id, routine_id, agent_id, run_kind, scheduled_for, routine_name,
               instruction, status, created_at, updated_at, last_event_sequence)
             VALUES (?, ?, ?, 'manual', ?, ?, ?, 'succeeded', ?, ?, 0)`,
          )
          .run(runId, routine.id, sales.id, at, routine.name, routine.instruction, at, at);
        const run = { runId, routineId: routine.id, agentId: sales.id, routineName: routine.name, deliveryId: null };
        const text = resultText(routine.name, answer);
        store.createDelivery({ ...run, endedAt: at, destination }, text, at);
        return text;
      };
      const delivery = (runId: string) => store.deliveries(routine.id).find((entry) => entry.runId === runId);
      const results = await Effect.runPromise(
        createRoutineResults({
          store,
          runTurns: () => null,
          turnAnswer: () => null,
          connection: () => null,
          options: () => Effect.succeed([]),
          post: (connection, place, markdown) => agents.messaging.deliver(connection, place, markdown),
          changed: () => {},
        }),
      );
      try {
        addRun("run-18541-confirmed", "run-18541-confirmed text");
        await Effect.runPromise(results.sweep());
        assert.equal(delivery("run-18541-confirmed")?.status, "sent", "A confirmed routine result is not sent.");
        const socket = phone.current();
        phone.holdAcks = true;
        const postsBefore = phone.textsTo(GROUP).length;
        const long = addRun(
          "run-18541-unconfirmed",
          `run-18541-unconfirmed text ${"word ".repeat(Math.ceil(WHATSAPP_TEXT_LIMIT / 5))}`,
        );
        const parts = whatsAppChunks(long).length;
        assert.ok(parts > 1, "The unconfirmed routine result fits in one post.");
        await Effect.runPromise(results.sweep());
        phone.holdAcks = false;
        const unconfirmed = delivery("run-18541-unconfirmed");
        assert.equal(
          phone.textsTo(GROUP).length - postsBefore,
          parts,
          "A part after an unconfirmed part of a routine result was not sent.",
        );
        assert.ok(
          phone.textsTo(GROUP).some((text) => text.includes("run-18541-unconfirmed text")),
          "The unconfirmed routine result never reached the server.",
        );
        assert.equal(unconfirmed?.status, "uncertain", "An unconfirmed routine result counted as sent.");
        assert.ok(
          agents.messaging.history
            .recent(connectionId(agents), GROUP, null, 200)
            .some((entry) => entry.text.includes("run-18541-unconfirmed text")),
          "An unconfirmed routine result is not in the chat history.",
        );
        assert.equal(unconfirmed?.reason, "send-failed", "An unconfirmed routine result has another reason.");
        await until(
          () => socket.ended && connection(messaging)?.state === "connected",
          "connected again after the unconfirmed routine result",
          20_000,
        );
        return { confirmed: "sent", unconfirmed: unconfirmed.status, reason: unconfirmed.reason, parts };
      } finally {
        phone.holdAcks = false;
        await Effect.runPromise(results.close());
      }
    });

    await step(
      "group replies: a reply to an agent's post from yesterday starts work, a reply to the owner's message does not (#15921)",
      async () => {
        const handle = runtime.get(credentials.get(connectionId(agents))?.storeId ?? "");
        assert.ok(handle, "No open store.");
        const member = "48600100800";
        const author = `${member}@s.whatsapp.net`;
        await postAs(agents, "agent-whatsapp-e2e", GROUP, "The weekly report is ready.");
        const post = phone.sent.findLast((sent) => sent.jid === GROUP && "text" in sent.content);
        assert.ok(post, "The agent's post did not reach the group.");
        const ownerMessage = message({ chat: GROUP, fromMe: true, text: "I will be late today" });
        phone.current().receive([ownerMessage]);
        clockOffset += DAY_MS + 60 * 60_000;
        phone.current().keepAlive();
        handle.store.prune();
        assert.equal(handle.store.hasOutbound(post.id), false, "The post stayed in the outbound list.");
        const reply = message({
          chat: GROUP,
          participant: author,
          text: "Can you add the costs?",
          quotedId: post.id,
          quotedParticipant: OWNER_JID,
        });
        const ownerReply = message({
          chat: GROUP,
          participant: author,
          text: "No problem",
          quotedId: ownerMessage.key.id ?? "",
          quotedParticipant: OWNER_JID,
        });
        phone.current().receive([ownerReply, reply]);
        await until(() => received(agents, GROUP, reply.key.id ?? ""), "the reply to yesterday's post");
        await until(
          () =>
            agents.messaging.history
              .recent(connectionId(agents), GROUP, null, 500)
              .some((entry) => entry.id === ownerReply.key.id),
          "the saved reply to the owner's own message",
        );
        assert.equal(
          received(agents, GROUP, ownerReply.key.id ?? ""),
          false,
          "A reply to the owner's own message started work.",
        );
        const link = agents.messaging.store.linkByKey(
          connectionId(agents),
          GROUP,
          handle.store.getPost(post.id)?.threadKey ?? "",
        );
        assert.ok(link, "The reply to yesterday's post has no conversation for the post.");
        await runCauseEffect(agents.messaging.stop(link.linkId, member));
        return { replyToPost: "started", replyToOwner: "history only" };
      },
    );
  });
  if (reactionsOnly) {
    await reactionStep(
      "A private WhatsApp failure stays private after a restart and a settings change (#34326)",
      async () => {
        const id = "IN-PRIVATE-FAILURE";
        const direct = `${MENU_CONTACT}@s.whatsapp.net`;
        const directId = "IN-QUIET-FAILURE";
        const text = "Não consegui responder agora.";
        const path = join(userData, "messaging-status.json");
        const key = await boot(async ({ agents, messaging, mailbox, runtime }) => {
          await until(() => connection(messaging)?.state === "connected", "the connection before the failure");
          await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, false));
          await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, { privateGroups: true, language: "pt" }));
          const handle = runtime.get(credentials.get(connectionId(agents))?.storeId ?? "");
          assert.ok(handle);
          const ask = (author: string, id: string) =>
            phone.current().receive([
              message({
                chat: GROUP,
                id,
                participant: `${author}@s.whatsapp.net`,
                mentions: [OWNER_JID],
                text: "Check my order.",
              }),
            ]);
          const beforeBusy = phone.sent.length;
          ask(FRIEND, "IN-BUSY");
          const busy = sourceTranslateFor("pt")("status.messaging.busy");
          await until(
            () => phone.textsTo(OWNER_JID).some((message) => message.endsWith(busy)),
            "the private queue limit notice",
          );
          assert.ok(!phone.sent.slice(beforeBusy).some(({ jid }) => jid === GROUP));
          const customBusy = "A fila está cheia.";
          await runCauseEffect(
            messaging.statusMessages({ ...OWNER_STATUS, texts: { failed: text, busy: customBusy } }),
          );
          ask(FRIEND, "IN-BUSY-CUSTOM");
          await until(
            () => phone.textsTo(OWNER_JID).some((message) => message.endsWith(customBusy)),
            "the custom private queue limit notice",
          );
          assert.ok(!phone.sent.slice(beforeBusy).some(({ jid }) => jid === GROUP));
          await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, true));
          phone.current().receive([message({ chat: direct, id: directId, text: "When will the order arrive?" })]);
          await until(() => phone.reactedTo(directId), "the request to a personal number");
          ask(MENU_CONTACT, id);
          await until(() => received(agents, GROUP, id), "the group request before the connection pauses");
          await until(() => {
            const receipt = phone.sent.find(({ content }) => "react" in content && content.react.key?.id === id);
            return receipt && handle.store.hasOutbound(receipt.id);
          }, "WhatsApp to confirm receipt before the connection pauses");
          const link = agents.messaging.store.linkByKey(connectionId(agents), GROUP, id);
          assert.ok(link);
          const personal = agents.messaging.store.linkByKey(connectionId(agents), direct, "dm");
          assert.ok(personal);
          await runCauseEffect(messaging.setEnabled("whatsapp", OWNER, false));
          for (const chat of [link, personal]) {
            const request = mailbox.unresolvedMessagingDeliveries(chat.linkId)[0];
            assert.ok(request);
            await runCauseEffect(mailbox.markStarting(request.delivery.id));
            const raw = "Database locked at /private/customer.db";
            await runCauseEffect(mailbox.markTerminal(request.delivery.id, "failed", raw));
            agents.messaging.deliveryFailed(request.delivery.id, raw);
            assert.equal(mailbox.unresolvedMessagingDeliveries(chat.linkId).length, 0);
          }
          const key = `${link.linkId}:${id}`;
          await until(() => {
            const status = new MessagingStatusPosts(path);
            status.load(new Set(credentials.keys()));
            return (
              status.posts.get(key)?.final?.whatsappFailure?.destination === "self" &&
              status.posts.get(`${personal.linkId}:${directId}`)?.final?.whatsappFailure?.destination === "quiet"
            );
          }, "the saved private notice");
          assert.ok(!readFileSync(path, "utf8").includes("customer.db"));
          return key;
        });
        const from = phone.sent.length;
        await boot(async ({ messaging }) => {
          const notices = messaging.whatsappOverview().accounts[0]?.failureNotices;
          assert.deepEqual(notices, { privateGroups: true, language: "pt" });
          assert.equal((await runCauseEffect(messaging.statusMessages(OWNER_STATUS))).texts.failed, text);
          await runCauseEffect(messaging.setWhatsAppOwnNumber(OWNER, false));
          await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, { privateGroups: false }));
          await runCauseEffect(messaging.setEnabled("whatsapp", OWNER, true));
          await until(() => phone.textsTo(OWNER_JID).some((message) => message.endsWith(text)), "the private retry");
          await until(
            () =>
              phone.sent
                .slice(from)
                .some(
                  ({ content }) =>
                    "react" in content && content.react.key?.id === directId && content.react.text === "❌",
                ),
            "the personal chat reaction",
          );
          await runCauseEffect(messaging.statusMessages({ ...OWNER_STATUS, texts: { failed: "", busy: "" } }));
          await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, DEFAULT_WHATSAPP_FAILURE_NOTICES));
        });
        const sent = phone.sent.slice(from);
        assert.ok(!sent.some(({ jid, content }) => jid === direct && "text" in content));
        const group = sent.filter((post) => post.jid === GROUP);
        assert.equal(group.length, 1);
        const receipt = phone.sent
          .slice(0, from)
          .find(
            ({ content }) => "react" in content && content.react.key?.id === id && content.react.text === "👀",
          )?.content;
        const removal = group[0]?.content;
        assert.ok(receipt && "react" in receipt && receipt.react.key?.participant === direct);
        assert.ok(removal && "react" in removal && removal.react.text === "");
        assert.deepEqual(removal.react.key, receipt.react.key);
        assert.ok(
          sent.some(
            ({ jid, content }) =>
              jid === OWNER_JID && "text" in content && content.text.includes("Team · ") && content.text.endsWith(text),
          ),
        );
        const status = new MessagingStatusPosts(path);
        status.load(new Set(credentials.keys()));
        assert.ok(!status.posts.has(key));
        return { privateBusy: true, privateRetry: true, quietDirect: true, clearedReceipt: true, pending: false };
      },
    );

    await reactionStep(
      "restart: private delivery also protects failures saved before the change (#34326)",
      async () => {
        const number = await boot(async ({ agents, messaging }) => {
          await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, { privateGroups: true, language: "pt" }));
          return connectionId(agents);
        });
        const status = new MessagingStatusPosts(join(userData, "messaging-status.json"));
        status.load(new Set(credentials.keys()));
        const group = {
          connectionId: number,
          target: { platformChannelId: GROUP, replyThreadId: "ORIGINAL" },
          messageId: null,
          stopToken: null,
        };
        const raw = "Database locked at /private/customer.db";
        status.posts.set("pending:ORIGINAL", {
          ...group,
          final: { answer: false, text: raw, reaction: "failed" },
        });
        status.posts.set("pending:RETRY", {
          ...group,
          final: {
            answer: false,
            text: "",
            reaction: "failed",
            whatsappFailure: {
              at: Date.UTC(2025, 5, 1),
              destination: "chat",
              reason: sourceText("status.messaging.stalled"),
            },
          },
        });
        await runCauseEffect(status.save());
        const before = phone.sent.length;
        const notices = () =>
          phone.sent.slice(before).filter(({ jid, content }) => jid === OWNER_JID && "text" in content);
        await boot(async ({ messaging }) => {
          await until(() => notices().length === 2, "both saved failures in the owner's chat");
          await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, DEFAULT_WHATSAPP_FAILURE_NOTICES));
        });
        const expected = sourceTranslateFor("pt")("status.messaging.whatsappGroupFailed");
        assert.ok(
          notices().every(
            ({ quotedId, content }) => quotedId === null && "text" in content && content.text.endsWith(expected),
          ),
        );
        assert.ok(notices().some(({ content }) => "text" in content && content.text.includes("2025")));
        assert.ok(!phone.sent.slice(before).some(({ jid }) => jid === GROUP));
        assert.ok(!JSON.stringify(phone.sent.slice(before)).includes("customer.db"));
        return { privateNotices: notices().length, rawError: false, originalTime: true };
      },
    );

    await reactionStep("restart: cancel a request with both marked and unmarked messages", async () => {
      const chat = `${MENU_CONTACT}@s.whatsapp.net`;
      const marked = "IN-RESTART-MARKED";
      const unmarked = "IN-RESTART-UNMARKED";
      const merged = "IN-RESTART-MERGED";
      await boot(async ({ agents, messaging, runtime }) => {
        await until(() => connection(messaging)?.state === "connected", "the connection for the pending request");
        const handle = runtime.get(credentials.get(connectionId(agents))?.storeId ?? "");
        assert.ok(handle);
        phone.current().receive([message({ chat, id: marked, text: "Check the menu." })]);
        await until(() => phone.reactedTo(marked), "the first received reaction");
        await runCauseEffect(messaging.setWhatsAppStatusReactions(OWNER, false));
        phone.current().receive([message({ chat, id: unmarked, text: "Check the prices." })]);
        await until(() => received(agents, chat, unmarked), "the request with reactions off");
        await runCauseEffect(messaging.setWhatsAppStatusReactions(OWNER, true));
        phone.current().receive([message({ chat, id: merged, text: "Also check the hours." })]);
        await until(() => {
          const sent = phone.sent.find(({ content }) => "react" in content && content.react.key?.id === merged);
          return sent && handle.store.hasOutbound(sent.id);
        }, "WhatsApp to confirm the reaction on the merged message");
        await runCauseEffect(messaging.setWhatsAppStatusReactions(OWNER, false));
      });
      const from = phone.sent.length;
      await boot(async ({ agents, messaging, mailbox }) => {
        await until(() => connection(messaging)?.state === "connected", "the connection after the restart");
        const link = agents.messaging.store.linkByKey(connectionId(agents), chat, "dm");
        assert.ok(link);
        const requests = mailbox.unresolvedMessagingDeliveries(link.linkId);
        assert.equal(requests.length, 2);
        assert.ok(
          requests.some(({ delivery }) => mailbox.messagingOrigin(delivery.id)?.mergedMessageIds?.includes(merged)),
        );
        await runCauseEffect(agents.messaging.stop(link.linkId, MENU_CONTACT));
        const reactions = () =>
          phone.sent
            .slice(from)
            .flatMap(({ jid, content }) =>
              jid === chat && "react" in content ? [[content.react.key?.id, content.react.text]] : [],
            );
        await until(() => reactions().length >= 2, "both received reactions removed after restart");
        assert.deepEqual(reactions(), [
          [marked, ""],
          [merged, ""],
        ]);
        assert.ok(!phone.reactedTo(unmarked), "The unmarked message got a reaction.");
      });
      return { cleared: 2, skipped: 1 };
    });
    return;
  }
  clockOffset = 0;

  const crash = await (async () => {
    const store = openConnectionStore();
    const done = message({ chat: `${LID_FRIEND}@s.whatsapp.net`, text: "status?", id: lidDirectId });
    const lost = message({ chat: `${LID_FRIEND}@s.whatsapp.net`, text: "lost in the crash" });
    for (const entry of [done, lost])
      store.journal({
        dedupKey: `${LID_FRIEND}@s.whatsapp.net:${entry.key.id}`,
        payload: journalPayload(entry),
        receivedAt: Date.now(),
      });
    store.close();
    releaseClosedStores();
    return { lostId: lost.key.id ?? "" };
  })();

  await boot(async ({ agents, messaging, runtime }) => {
    await step(
      "restart after a crash: the journal replays the lost message once, and not the one in the mailbox",
      async () => {
        await until(() => phone.reactedTo(crash.lostId), "the replayed message");
        const reactions = phone.sent.filter(
          (sent) => "react" in sent.content && sent.content.react.key?.id === lidDirectId,
        ).length;
        assert.equal(reactions, 1, "The message that was already in the mailbox was answered again.");
        return { replayed: crash.lostId };
      },
    );

    await step("restart: the number connects again from its store and keeps reading", async () => {
      await until(() => connection(messaging)?.state === "connected", "connected after restart");
      const handle = runtime.get(credentials.get(connectionId(agents))?.storeId ?? "");
      assert.ok(handle, "No open store after the restart.");
      const reactions = phone.reactionsTo(OWNER_JID);
      const strangerReactions = phone.reactionsTo(`${STRANGER}@s.whatsapp.net`);
      const marker = message({ chat: OWNER_JID, fromMe: true, text: "after restart" });
      phone.current().receive([marker]);
      await until(() => phone.reactedTo(marker.key.id), "a message after the restart");
      await until(() => phone.reactionsTo(OWNER_JID) === reactions + 1, "one new reaction");
      assert.equal(phone.reactionsTo(OWNER_JID), reactions + 1, "A replayed message was answered again.");
      assert.equal(
        phone.reactionsTo(`${STRANGER}@s.whatsapp.net`),
        strangerReactions,
        "A message of a joined burst was sent again after the restart.",
      );
      return { reactions: phone.reactionsTo(OWNER_JID) };
    });

    await step("status reactions: a number with the setting off gets no reaction, and its posts stay", async () => {
      assert.equal(messaging.whatsappOverview().accounts[0]?.statusReactions, true, "Reactions are not on by default.");
      await runCauseEffect(messaging.setWhatsAppStatusReactions(OWNER, false));
      assert.equal(messaging.whatsappOverview().accounts[0]?.statusReactions, false);
      const quiet = message({ chat: OWNER_JID, fromMe: true, text: "no reaction, please" });
      phone.current().receive([quiet]);
      await until(() => received(agents, OWNER_JID, quiet.key.id ?? ""), "the request with reactions off");
      await runCauseEffect(messaging.setWhatsAppStatusReactions(OWNER, true));
      assert.equal(messaging.whatsappOverview().accounts[0]?.statusReactions, true);
      const loud = message({ chat: OWNER_JID, fromMe: true, text: "a reaction again" });
      phone.current().receive([loud]);
      await until(() => phone.reactedTo(loud.key.id), "the reaction with reactions on");
      assert.equal(phone.reactedTo(quiet.key.id), false, "A number with reactions off got a reaction.");
      return { quietReactions: 0 };
    });

    await step(
      "saved history: the messages stay after a restart, and one older than 90 days goes with its file",
      async () => {
        await until(() => !existsSync(oldCopy), "the prune of the old message's file");
        const id = connectionId(agents);
        const saved = agents.messaging.history.recent(id, GROUP, null, 200);
        assert.ok(
          saved.some((entry) => entry.text === "lunch?"),
          "The saved messages went at the restart.",
        );
        assert.ok(!saved.some((entry) => entry.id === OLD_ID), "A message older than 90 days stayed.");
        const lunch = await readHistory(agents, { place: GROUP, query: "lunch" });
        assert.equal(lunch.messages.length, 1);
        return { saved: saved.length };
      },
    );

    await step(
      "loop guard: a loop in the owner's own chat pauses it, a burst does not, and stop goes through",
      async () => {
        const paused = () =>
          phone.textsTo(OWNER_JID).filter((text) => text.startsWith("OpenBot stopped answering here")).length;
        const handle = runtime.get(credentials.get(connectionId(agents))?.storeId ?? "");
        assert.ok(handle, "No open store.");
        const journaled = (chat: string, id: string | null | undefined) =>
          handle.store.unhandled().some((entry) => entry.dedupKey === `${chat}:${id}`);
        const mention = (text: string) =>
          message({
            chat: GROUP,
            participant: `${FRIEND}@s.whatsapp.net`,
            text: `@48600100200 ${text}`,
            mentions: [OWNER_JID],
          });
        const burst = Array.from({ length: 35 }, (_, index) =>
          message({ chat: OWNER_JID, fromMe: true, text: `note ${index}` }),
        );
        phone.current().receive(burst);
        const afterBurst = mention("after the burst");
        phone.current().receive([afterBurst]);
        await until(() => phone.reactedTo(afterBurst.key.id), "a group mention after the burst");
        assert.equal(paused(), 0, "A burst of messages paused the owner's own chat.");
        assert.equal(journaled(OWNER_JID, burst[0]?.key.id), true, "The burst did not go on as one request.");
        const start = Date.now() - 31 * 12_000;
        const loop = Array.from({ length: 31 }, (_, index) => {
          const sent = message({ chat: OWNER_JID, fromMe: true, text: `loop ${index}` });
          sent.messageTimestamp = Math.floor((start + index * 12_000) / 1_000);
          return sent;
        });
        phone.current().receive(loop);
        await until(() => paused() === 1, "the pause notice");
        await until(() => !journaled(OWNER_JID, loop[1]?.key.id), "the loop requests before the limit");
        const during = message({ chat: OWNER_JID, fromMe: true, text: "during the pause" });
        const stop = message({ chat: OWNER_JID, fromMe: true, text: "stop" });
        const marker = mention("during the pause");
        phone.current().receive([during]);
        phone.current().receive([stop]);
        phone.current().receive([marker]);
        await until(() => phone.reactedTo(marker.key.id), "a group mention during the pause");
        assert.equal(journaled(OWNER_JID, during.key.id), false, "The paused chat took a request.");
        assert.equal(journaled(OWNER_JID, stop.key.id), true, "A stop request did not go through the pause.");
        assert.equal(journaled(OWNER_JID, loop.at(-1)?.key.id), false, "The loop went on past the limit.");
        assert.equal(paused(), 1, "The pause notice came more than once.");
        return { pauseNotices: paused() };
      },
    );
  });

  await step("normal stop: every message the service took is marked handled, so nothing replays", async () => {
    const store = openConnectionStore();
    const left = store.unhandled().length;
    store.close();
    releaseClosedStores();
    assert.equal(left, 0, "A normal stop left messages to replay.");
    return { left };
  });

  await boot(async ({ agents, messaging, runtime }) => {
    await step(
      "close codes: 440 stops with an error, Reconnect connects, 428 reconnects by itself, 401 needs a new link",
      async () => {
        phone.current().close(440);
        await until(() => connection(messaging)?.state === "error", "the replaced state");
        const sockets = phone.sockets.length;
        await new Promise((resume) => setTimeout(resume, 200));
        assert.equal(phone.sockets.length, sockets, "A replaced session reconnected by itself.");
        await runCauseEffect(messaging.reconnect("whatsapp", OWNER, true));
        await until(() => connection(messaging)?.state === "connected", "connected after Reconnect");

        phone.current().close(428);
        await until(() => connection(messaging)?.state === "reconnecting", "reconnecting");
        const handle = runtime.get(credentials.get(connectionId(agents))?.storeId ?? "");
        assert.ok(handle);
        const queued = runCauseEffect(handle.session.send(OWNER_JID, { text: "sent after the reconnect" }));
        await until(() => connection(messaging)?.state === "connected", "connected after the backoff", 15_000);
        await queued;
        assert.ok(phone.textsTo(OWNER_JID).includes("sent after the reconnect"), "The queued post was lost.");

        phone.current().close(401);
        await until(() => connection(messaging)?.state === "invalid_token", "the logged-out state");
        return { states: ["error", "connected", "reconnecting", "connected", "invalid_token"] };
      },
    );

    await step("a cancelled pairing-code request that fails late leaves the next link alone", async () => {
      let release = () => {};
      phone.holdPairing = new Promise<void>((resolve) => {
        release = resolve;
      });
      const waits = phone.pairingWaits;
      const done = phone.pairingDone;
      await runCauseEffect(
        messaging.startWhatsAppLink(
          parseStartWhatsAppLinkInput({ method: "code", phoneNumber: "+48 600 100 200", ownNumber: false }),
        ),
      );
      await until(() => phone.pairingWaits === waits + 1, "the held pairing-code request");
      await runCauseEffect(messaging.cancelWhatsAppLink());
      phone.holdPairing = null;
      await runCauseEffect(
        messaging.startWhatsAppLink(parseStartWhatsAppLinkInput({ method: "qr", ownNumber: false })),
      );
      await linkState(messaging, (state) => state.qr !== null, "the new link's QR code");
      release();
      await until(() => phone.pairingDone === done + 1, "the late failure of the old request");
      await new Promise((resolve) => setImmediate(resolve));
      const after = messaging.whatsappLinkState();
      assert.equal(after.status, "waiting", "The old request's late failure ended the new link.");
      assert.notEqual(after.qr, null);
      await runCauseEffect(messaging.cancelWhatsAppLink());
      return { status: after.status };
    });

    await step(
      "link by pairing code: the phone types the code, and the same number links again with its settings",
      async () => {
        const oldStore = storeFile(agents);
        const notices = { privateGroups: true, language: "pt" } as const;
        const custom = "Tente novamente.";
        await runCauseEffect(messaging.statusMessages({ ...OWNER_STATUS, texts: { failed: custom } }));
        await runCauseEffect(messaging.setWhatsAppFailureNotices(OWNER, notices));
        const started = await runCauseEffect(
          messaging.startWhatsAppLink(
            parseStartWhatsAppLinkInput({ method: "code", phoneNumber: "+48 600 100 200", ownNumber: false }),
          ),
        );
        assert.equal(started.status, "waiting");
        const withCode = await linkState(messaging, (state) => state.code !== null, "a pairing code");
        assert.equal(withCode.code, PAIRING_CODE);
        assert.equal(phone.current().config.browser?.[1], "Chrome", "A pairing-code link does not show as Chrome.");
        phone.current().scan();
        await linkState(messaging, (state) => state.status === "linked", "the second link");
        await until(() => connection(messaging)?.state === "connected", "connected after the second link");
        await until(
          () => phone.textsTo(OWNER_JID).some((text) => text.includes("can now write to this number")),
          "the welcome message of a number only for OpenBot",
        );
        const account = messaging.whatsappOverview().accounts[0];
        assert.ok(
          account?.allowedSenders.some((sender) => sender.id === GROUP),
          "The allowed senders were lost.",
        );
        assert.equal(account?.ownNumber, false);
        assert.deepEqual(account?.failureNotices, notices);
        assert.equal((await runCauseEffect(messaging.statusMessages(OWNER_STATUS))).texts.failed, custom);
        assert.equal(existsSync(oldStore), false, "The replaced device's keys stayed on disk.");
        assert.ok(existsSync(storeFile(agents)), "The new link has no store file.");
        return { code: withCode.code };
      },
    );

    await step("disconnect: the device logs out, its keys are deleted, and the orchestrator goes", async () => {
      const id = connectionId(agents);
      const file = storeFile(agents);
      const orchestrator = connection(messaging)?.orchestratorAgentId;
      const logouts = phone.logouts;
      const authors: Record<string, string> = {
        [OWNER_JID]: OWNER,
        [`${STRANGER}@s.whatsapp.net`]: STRANGER,
        [`${LID_FRIEND}@s.whatsapp.net`]: LID_FRIEND,
        [`${BRAZIL_ACCOUNT}@s.whatsapp.net`]: BRAZIL_ACCOUNT,
        [`${MEXICO_ACCOUNT}@s.whatsapp.net`]: MEXICO_ACCOUNT,
        [`${OTHER_LEAD}@s.whatsapp.net`]: OTHER_LEAD,
        [GROUP]: FRIEND,
      };
      for (const link of agents.messaging.store.links(orchestrator ?? ""))
        await runCauseEffect(agents.messaging.stop(link.linkId, authors[link.platformChannelId] ?? ""));
      const clear = credentials.clear;
      const clearing = Promise.withResolvers<void>();
      const resume = Promise.withResolvers<void>();
      credentials.clear = (connectionId) =>
        Effect.promise(() => {
          clearing.resolve();
          return resume.promise;
        }).pipe(Effect.andThen(clear(connectionId)));
      try {
        const disconnected = runCauseEffect(messaging.disconnectWhatsAppNumber(OWNER));
        await Promise.race([clearing.promise, disconnected]);
        const change = runCauseEffect(
          messaging.setWhatsAppFailureNotices(OWNER, { privateGroups: false }).pipe(Effect.isSuccess),
        );
        await new Promise((resolve) => setImmediate(resolve));
        resume.resolve();
        await disconnected;
        assert.equal(await change, false, "A setting change restored the disconnected number.");
      } finally {
        resume.resolve();
        credentials.clear = clear;
      }
      assert.equal(phone.logouts, logouts + 1, "The device was not logged out.");
      assert.equal(existsSync(file), false, "The keys stayed on disk.");
      assert.equal(credentials.status(id), "missing");
      assert.equal(agents.messaging.history.recent(id, GROUP, null, 200).length, 0, "The saved messages stayed.");
      assert.equal(existsSync(runtime.filesPath(id)), false, "The saved files stayed.");
      assert.equal(connection(messaging), undefined);
      assert.ok(!agents.listAgents().some((agent) => agent.id === orchestrator), "The orchestrator stayed.");
      assert.ok(
        agents.messaging.store.allowedSenders(id).length > 0,
        "Disconnect removed the allowed senders, which a new link of the number gets back.",
      );
      return { disconnected: true };
    });
  });

  await step(
    "a socket that stops handling messages reconnects by itself, and stops after three stalls in an hour",
    async () => {
      let clock = Date.now();
      const store = WhatsAppAuthStore.open({ path: join(root, "stall.db"), key: newStoreKey(), now: () => clock });
      store.creds.me = { id: `${OWNER}:7@s.whatsapp.net` };
      store.saveCreds();
      const session = new WhatsAppSession({
        store,
        createSocket: phone.create,
        makeSignalRepository: () => {
          throw new Error("Not used by the fake socket.");
        },
        fetchVersion: async () => null,
        now: () => clock,
      });
      const advance = (ms: number) => {
        clock += ms;
        phone.current().keepAlive();
      };
      const stall = async (label: string) => {
        const socket = phone.current();
        socket.stallNode();
        advance(5 * 60_000);
        await until(() => socket.ended, label, 20_000);
      };
      try {
        session.start();
        await until(() => session.state === "open", "the first socket open");
        await stall("a stalled node ends its socket");
        await until(() => session.state === "open", "a new socket after the first stall");

        phone.holdAcks = true;
        const unconfirmed = phone.current();
        const posted = await runCauseEffect(session.send(OWNER_JID, { text: "not confirmed" }));
        phone.holdAcks = false;
        assert.ok(posted.key.id, "The unconfirmed post failed.");
        await until(() => unconfirmed.ended && session.state === "open", "a new socket after an unconfirmed post");

        await stall("a second stalled node ends its socket");
        await until(() => session.state === "open", "a new socket after the second stall");
        await stall("a third stalled node ends its socket");
        await until(() => session.state === "failing", "Needs attention after three stalls in an hour");

        session.reconnect();
        await until(() => session.state === "open", "connected after a wake");
        await stall("a stall after the wake ends its socket");
        await until(() => session.state === "open", "a new socket after a stall that follows the wake");

        await runCauseEffect(session.stop());
        session.start();
        await until(() => session.state === "open", "connected after Reconnect");
        return {
          states: [
            "open after a stall",
            "open after an unconfirmed post, which does not count",
            "open after the second stall",
            "failing after the third stall",
            "open after a wake, and after one more stall",
            "open after Reconnect",
          ],
        };
      } finally {
        await runCauseEffect(session.stop());
        store.close();
      }
    },
  );

  await step(
    "a socket that never opens counts as a failed attempt, also a minute after the last open (#17021)",
    async () => {
      let clock = Date.now();
      const store = WhatsAppAuthStore.open({ path: join(root, "offline.db"), key: newStoreKey(), now: () => clock });
      store.creds.me = { id: `${OWNER}:8@s.whatsapp.net` };
      store.saveCreds();
      const session = new WhatsAppSession({
        store,
        createSocket: phone.create,
        makeSignalRepository: () => {
          throw new Error("Not used by the fake socket.");
        },
        fetchVersion: async () => null,
        now: () => clock,
      });
      try {
        session.start();
        await until(() => session.state === "open", "the socket open");
        clock += 61_000;
        phone.offline = true;
        const before = phone.sockets.length;
        phone.current().close(428);
        const createdAt: number[] = [];
        for (let next = 1; next <= 3; next += 1) {
          await until(() => phone.sockets.length >= before + next, `offline attempt ${next}`, 20_000);
          createdAt.push(Date.now());
        }
        const gaps = createdAt.slice(1).map((at, index) => at - (createdAt[index] ?? at));
        const firstDelayMax = backoffDelay(0, () => 1);
        assert.ok(
          gaps.every((gap) => gap > firstDelayMax),
          `The backoff started again at each failed attempt: ${gaps.join(", ")} ms.`,
        );
        assert.notEqual(session.state, "open");
        return { gapsMs: gaps, firstDelayMaxMs: firstDelayMax };
      } finally {
        phone.offline = false;
        await runCauseEffect(session.stop());
        store.close();
      }
    },
  );
}

try {
  await run();
  report.passed = true;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`WhatsApp connector check passed. Report: ${REPORT}\n`);
