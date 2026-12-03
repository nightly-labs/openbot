import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { createInviteUrl, parseInviteUrl } from "@openbot/contracts/invite-links";
import {
  CHANNEL_CHATS_CAPABILITY,
  CHANNEL_DELETE_CAPABILITY,
  type ChannelMessage,
  type ChannelPage,
  type ConversationMessage,
  decodeChannelPage,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_CAPABILITIES_HEADER,
  TEAM_PROTOCOL_V1_WEBSOCKET,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol";
import { AGENT_HIDDEN_CAPABILITY } from "@openbot/contracts/team-protocol/agent-hidden-v1";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import {
  encodeTeamCapabilitiesV10,
  TEAM_CONVERSATION_UNREAD_CAPABILITY,
  TEAM_HISTORY_EXTENT_CAPABILITY,
} from "@openbot/contracts/team-protocol/current";
import { teamHttpCodec } from "@openbot/contracts/team-protocol/http-codecs";
import { MESSAGE_DELETE_CAPABILITY, MESSAGE_DELETE_ROUTES } from "@openbot/contracts/team-protocol/message-delete-v1";
import { SYNC_SNAPSHOT_KEY, type SyncLogSpec } from "@openbot/contracts/team-protocol/sync-collections";
import { SYNC_LOG_META_CAPABILITY } from "@openbot/contracts/team-protocol/sync-log-meta-v1";
import {
  AGENT_MESSAGES_SYNC_LOG,
  CHANNEL_MESSAGES_SYNC_LOG,
  CHANNEL_PAGE_META_SYNC_COLLECTION,
  CONVERSATION_PAGE_META_SYNC_COLLECTION,
} from "@openbot/contracts/team-protocol/sync-logs";
import {
  decodeSyncServerMessage,
  SYNC_CAPABILITY,
  SYNC_LIMITS,
  type SyncClientMessage,
  type SyncLogRow,
  type SyncServerMessage,
  syncName,
} from "@openbot/contracts/team-protocol/sync-v1";
import { TEAM_OPEN_PROVIDERS_CAPABILITY } from "@openbot/contracts/team-protocol/v8";
import { TEAM_ABSENT_CAPABILITIES_HEADER, TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { createSyncClient, type SyncClient, type SyncLog } from "@openbot/team-client/sync-client";
import { channelPageFromSync, conversationPageFromSync } from "@openbot/team-client/sync-pages";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { CHANNEL_REPLY_ID_PREFIX } from "../src/backend/channel-replies";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import type { AgentAccessState } from "../src/main/agent-access-store";
import type { TeamApiAgentAccess, TeamApiBrowser, TeamApiOptions } from "../src/main/team-api/dependencies";
import { TeamApiServer } from "../src/main/team-api-server";
import { TeamStore } from "../src/main/team-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/sync");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const MEMBER = { username: "member-user", password: "member-password-123" };
const PEER_MEMBER = { username: "peer-member-user", password: "peer-member-password-123" };
const STEP_DEADLINE_MS = 30_000;
const CAPABILITIES = [
  TEAM_OPEN_PROVIDERS_CAPABILITY,
  CHANNEL_CHATS_CAPABILITY,
  CHANNEL_DELETE_CAPABILITY,
  AGENT_HIDDEN_CAPABILITY,
  MESSAGE_DELETE_CAPABILITY,
  TEAM_CONVERSATION_UNREAD_CAPABILITY,
  TEAM_HISTORY_EXTENT_CAPABILITY,
];
const SYNC_CAPABILITIES = [...CAPABILITIES, SYNC_CAPABILITY];
const META_CAPABILITIES = [...SYNC_CAPABILITIES, SYNC_LOG_META_CAPABILITY];
const BASE_TIME = Date.UTC(2026, 10, 25, 10, 0, 0);
const CHANNEL_SEED = 102;
const BULK_CHANGES = 1_001;

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; steps: Step[] } = { passed: false, steps: [] };

async function step<T>(name: string, run: () => Promise<T>, summarize: (value: T) => unknown = (value) => value) {
  process.stdout.write(`- ${name}\n`);
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error(`No result within ${STEP_DEADLINE_MS} ms.`)), STEP_DEADLINE_MS);
      }),
    ]);
    report.steps.push({ name, passed: true, detail: summarize(value) });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}

function record(value: unknown, label: string): DynamicRecord {
  assert.ok(isDynamicRecord(value), `${label} is not an object.`);
  return value;
}

function text(value: unknown, label: string): string {
  assert.equal(typeof value, "string", `${label} is not text.`);
  return String(value);
}

function list(value: unknown, label: string): unknown[] {
  assert.ok(Array.isArray(value), `${label} is not a list.`);
  return value.map((item: unknown) => item);
}

const unused = () => Effect.die(new Error("Not used by this check."));

const agentBrowser: AgentBrowserHost = {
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

const teamBrowser: TeamApiBrowser = {
  listTabs: () => [],
  getControlState: () => ({ sessions: [] }),
  open: unused,
  activate: unused,
  navigate: unused,
  reload: unused,
  stop: unused,
  answerPermission: unused,
  takeUserControl: unused,
  startTeach: unused,
  stopTeach: () => [],
  releaseUserControl: () => {},
  releaseUserControlHeldBy: () => {},
  releaseUserControlRefused: () => {},
  close: unused,
  capturePreview: unused,
  setVisible: unused,
  getDisplayState: () => ({ tabs: [], activeTabId: null }),
  loadUrl: unused,
  isPrivate: () => false,
  startView: unused,
  dispatchViewInput: unused,
  copyViewSelection: unused,
  answerViewDialog: unused,
  importSignIn: unused,
  answerHttpSignIn: unused,
  changeElementNotes: unused,
  takeElementNotes: unused,
};

let accessLevels: AgentAccessState = { revision: 0, everyone: {}, roles: [] };
const accessListeners = new Set<(serverId: string, state: AgentAccessState) => void>();
const agentAccess: TeamApiAgentAccess = {
  get: () => accessLevels,
  levels: () => accessLevels,
  subscribe: (listener) => {
    accessListeners.add(listener);
    return () => accessListeners.delete(listener);
  },
  set: () => Effect.die(new Error("Not used by this check.")),
  copyAgent: () => Effect.die(new Error("Not used by this check.")),
};

const root = await mkdtemp(join(tmpdir(), "openbot-sync-log-"));
const userData = join(root, "user-data");
const database = new OpenBotDatabase(userData);
const agentStore = new AgentStore(userData, join(root, "home"), database);
const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
const sockets: WebSocket[] = [];
let server: TeamApiServer | null = null;
let agents: AgentService | null = null;
const clients: SyncClient[] = [];
let port = 0;

type LogChanges = Extract<SyncServerMessage, { type: "sync-log-changes" }>;
type LogPage = Extract<SyncServerMessage, { type: "sync-log-page" }>;
type Unavailable = Extract<SyncServerMessage, { type: "sync-unavailable" }>;
type Barrier = Extract<SyncServerMessage, { type: "sync-barrier" }>;
type Changes = Extract<SyncServerMessage, { type: "sync-changes" }>;

interface LogSocket {
  send(value: unknown): void;
  next<T extends SyncServerMessage>(match: (message: SyncServerMessage) => message is T): Promise<T>;
  take<T extends SyncServerMessage>(match: (message: SyncServerMessage) => message is T): T[];
  barrier(): Promise<void>;
}

interface LogWindow {
  rows: SyncLogRow[];
  deletes: string[];
  cursor: string;
  reset: boolean;
  olderCursor: string | null;
  messages: number;
  meta: unknown;
  metaChunks: number;
}

async function openSync(
  token: string,
  onSync?: (message: SyncServerMessage) => void,
  capabilities: readonly string[] = SYNC_CAPABILITIES,
): Promise<LogSocket> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
    TEAM_PROTOCOL_V1_WEBSOCKET,
    `openbot-token.${token}`,
  ]);
  sockets.push(socket);
  const queue: SyncServerMessage[] = [];
  const waiters = new Set<() => void>();
  socket.addEventListener("message", (message) => {
    const sync = decodeSyncServerMessage(JSON.parse(String(message.data)));
    if (sync && onSync) onSync(sync);
    else if (sync) queue.push(sync);
    for (const wake of [...waiters]) wake();
  });
  await new Promise<void>((resolveOpen, reject) => {
    socket.addEventListener("open", () => resolveOpen(), { once: true });
    socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
  });
  socket.send(JSON.stringify({ type: "agent-event-scope", includeConversations: false, capabilities }));
  const next = <T extends SyncServerMessage>(match: (message: SyncServerMessage) => message is T): Promise<T> =>
    new Promise<T>((resolveNext) => {
      const take = () => {
        const found = queue.find(match);
        if (!found) return false;
        queue.splice(queue.indexOf(found), 1);
        waiters.delete(wake);
        resolveNext(found);
        return true;
      };
      const wake = () => void take();
      if (!take()) waiters.add(wake);
    });
  return {
    send: (value) => socket.send(JSON.stringify(value)),
    next,
    take(match) {
      const found = queue.filter(match);
      for (const message of found) queue.splice(queue.indexOf(message), 1);
      return found;
    },
    async barrier() {
      const id = randomUUID();
      socket.send(JSON.stringify({ type: "sync-barrier", id }));
      await next((message): message is Barrier => message.type === "sync-barrier" && message.id === id);
    },
  };
}

function changesOf(log: string) {
  return (message: SyncServerMessage): message is LogChanges =>
    message.type === "sync-log-changes" && message.log === log;
}

function unavailableOf(log: string) {
  return (message: SyncServerMessage): message is Unavailable =>
    message.type === "sync-unavailable" && message.collection === log;
}

async function logWindow(socket: LogSocket, log: string): Promise<LogWindow> {
  const rows: SyncLogRow[] = [];
  const deletes: string[] = [];
  let reset = false;
  let messages = 0;
  let meta: unknown;
  let metaChunks = 0;
  for (;;) {
    const message = await socket.next(changesOf(log));
    messages += 1;
    reset ||= message.reset;
    rows.push(...message.rows);
    deletes.push(...message.deletes);
    if (Object.hasOwn(message, "meta")) {
      metaChunks += 1;
      meta = message.meta;
    }
    if (message.synced)
      return {
        rows,
        deletes,
        cursor: message.cursor,
        reset,
        olderCursor: message.olderCursor,
        messages,
        meta,
        metaChunks,
      };
  }
}

async function collectionSnapshot(socket: LogSocket, collection: string): Promise<DynamicRecord> {
  socket.send({ type: "sync-subscribe", collection, have: [], more: false });
  let value: unknown;
  for (;;) {
    const message = await socket.next(
      (incoming): incoming is Changes => incoming.type === "sync-changes" && incoming.collection === collection,
    );
    const upsert = message.upserts.find((entry) => entry.key === SYNC_SNAPSHOT_KEY);
    if (upsert) value = upsert.value;
    if (message.synced) return record(value, collection);
  }
}

async function metaChange(socket: LogSocket, log: string, ready: (meta: DynamicRecord) => boolean) {
  const seen: LogChanges[] = [];
  for (;;) {
    const message = await socket.next(changesOf(log));
    seen.push(message);
    if (isDynamicRecord(message.meta) && ready(message.meta)) return seen;
  }
}

async function noLogChanges(socket: LogSocket, log: string): Promise<void> {
  await socket.barrier();
  assert.deepEqual(socket.take(changesOf(log)), [], `${log} got a change with no row change.`);
}

function subscribeLog(socket: LogSocket, log: string, limit: number, after: string | null = null): Promise<LogWindow> {
  socket.send({ type: "sync-log-subscribe", log, after, limit });
  return logWindow(socket, log);
}

async function olderPage(
  socket: LogSocket,
  log: string,
  before: string,
  limit: number,
): Promise<{ rows: SyncLogRow[]; olderCursor: string | null }> {
  const id = randomUUID();
  socket.send({ type: "sync-log-older", log, id, before, limit });
  const rows: SyncLogRow[] = [];
  for (;;) {
    const page = await socket.next(
      (message): message is LogPage => message.type === "sync-log-page" && message.log === log && message.id === id,
    );
    rows.push(...page.rows);
    if (page.done) return { rows, olderCursor: page.olderCursor };
  }
}

async function unavailable(socket: LogSocket, log: string, send = true): Promise<void> {
  if (send) socket.send({ type: "sync-log-subscribe", log, after: null, limit: 10 });
  await socket.next(unavailableOf(log));
}

class LogView {
  readonly rows = new Map<string, SyncLogRow>();
  cursor = "";

  apply(window: Pick<LogWindow, "rows" | "deletes" | "reset" | "cursor">): void {
    if (window.reset) this.rows.clear();
    for (const key of window.deletes) this.rows.delete(key);
    for (const row of window.rows) this.rows.set(row.key, row);
    this.cursor = window.cursor;
  }

  ordered(): SyncLogRow[] {
    return [...this.rows.values()].sort((left, right) =>
      left.order === right.order ? (left.key < right.key ? -1 : 1) : left.order < right.order ? -1 : 1,
    );
  }
}

async function follow(socket: LogSocket, log: string, view: LogView, done: (seen: LogChanges[]) => boolean) {
  const seen: LogChanges[] = [];
  while (!done(seen)) {
    const message = await socket.next(changesOf(log));
    seen.push(message);
    view.apply(message);
  }
  await socket.barrier();
  for (const message of socket.take(changesOf(log))) {
    seen.push(message);
    view.apply(message);
  }
  return seen;
}

function changedKeys(seen: readonly LogChanges[]): { rows: string[]; deletes: string[]; reset: boolean } {
  return {
    rows: [...new Set(seen.flatMap((message) => message.rows.map((row) => row.key)))].sort(),
    deletes: [...new Set(seen.flatMap((message) => message.deletes))].sort(),
    reset: seen.some((message) => message.reset),
  };
}

function sameAsHttp<Entity>(spec: SyncLogSpec<Entity>, rows: readonly SyncLogRow[], http: readonly unknown[]): void {
  const httpKeys = http.map((item) => spec.key(spec.decode(item)));
  assert.deepEqual(
    rows.map((row) => row.key),
    httpKeys,
    `The ${spec.name} rows are not the HTTP messages in the HTTP order.`,
  );
  rows.forEach((row, index) => {
    assert.ok(isDeepStrictEqual(row.value, http[index]), `The ${spec.name} row ${row.key} differs from HTTP.`);
    assert.equal(spec.key(spec.decode(row.value)), row.key, `The ${spec.name} row ${row.key} has a different key.`);
  });
  const sorted = [...rows].sort((left, right) => (left.order < right.order ? -1 : left.order > right.order ? 1 : 0));
  assert.deepEqual(
    sorted.map((row) => row.key),
    httpKeys,
    `The ${spec.name} order strings do not sort the rows in the HTTP order.`,
  );
}

function mergeReleasedChannelPage(loaded: readonly ChannelMessage[], page: ChannelPage): ChannelMessage[] {
  if (page.olderCursor === null) return page.messages;
  const first = page.messages[0]?.sequence ?? 0;
  const older = loaded.filter(({ sequence }) => sequence < first);
  return older.length && (older.at(-1)?.sequence ?? 0) + 1 >= first ? [...older, ...page.messages] : page.messages;
}

async function call(
  method: string,
  path: string,
  input: { token?: string; body?: unknown } = {},
): Promise<{ status: number; body: unknown }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
    [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
  };
  const lists = encodeTeamCapabilitiesV10(CAPABILITIES);
  headers[TEAM_CAPABILITIES_HEADER] = lists.capabilities.join(",");
  if (lists.absent.length) headers[TEAM_ABSENT_CAPABILITIES_HEADER] = lists.absent.join(",");
  if (input.body !== undefined) headers["Content-Type"] = "application/json";
  if (input.token) headers.Authorization = `Bearer ${input.token}`;
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers,
    body: input.body === undefined ? null : JSON.stringify(input.body),
  });
  const body = await response.text();
  return { status: response.status, body: body ? JSON.parse(body) : null };
}

async function ok(method: string, path: string, token: string, body?: unknown): Promise<DynamicRecord | null> {
  const response = await call(method, path, { token, body });
  assert.ok(
    response.status >= 200 && response.status < 300,
    `${method} ${path} returned ${response.status}: ${JSON.stringify(response.body)}`,
  );
  return response.body === null ? null : record(response.body, `${method} ${path}`);
}

async function login(credentials: { username: string; password: string }): Promise<string> {
  const response = await call("POST", TEAM_API_ROUTES.auth.login, { body: credentials });
  assert.equal(response.status, 200, `Sign-in returned ${response.status}.`);
  return text(record(response.body, "login").sessionToken, "session token");
}

async function agentPage(
  token: string,
  agentId: string,
  limit: number,
  before: string | null = null,
): Promise<{ messages: unknown[]; olderCursor: string | null }> {
  const query = new URLSearchParams({ limit: String(limit) });
  if (before) query.set("before", before);
  const page = record(
    await ok("GET", `${TEAM_API_ROUTES.agent.conversationPage(agentId)}?${query}`, token),
    "conversation page",
  );
  const olderCursor = record(page.pageInfo, "page info").olderCursor;
  return {
    messages: list(page.messages, "conversation page messages"),
    olderCursor: olderCursor === null ? null : text(olderCursor, "older cursor"),
  };
}

async function channelPage(
  token: string,
  channelId: string,
  beforeSequence?: number,
): Promise<{ messages: unknown[]; olderCursor: number | null }> {
  const page = record(
    await ok("POST", CHANNEL_ROUTES.read, token, {
      channelId,
      ...(beforeSequence === undefined ? {} : { beforeSequence }),
    }),
    "channel page",
  );
  const olderCursor = page.olderCursor;
  assert.ok(olderCursor === null || typeof olderCursor === "number", "The channel older cursor is not a number.");
  return { messages: list(page.messages, "channel page messages"), olderCursor };
}

async function saveChannel(token: string, channelId: string, members: string[]): Promise<void> {
  await ok("POST", CHANNEL_ROUTES.command, token, {
    type: "save",
    operationId: randomUUID(),
    channelId,
    update: false,
    draft: {
      name: channelId,
      title: "",
      instructions: "",
      members: members.map((agentId) => ({ agentId })),
      leadAgentId: null,
    },
  });
}

function setAccess(state: AgentAccessState): void {
  accessLevels = state;
  for (const listener of accessListeners) listener(team.getIdentity()?.serverId ?? "", accessLevels);
}

function at(second: number): string {
  return new Date(BASE_TIME + second * 1000).toISOString();
}

function message(
  id: string,
  author: "user" | "assistant",
  second: number,
  body: string,
  turnId?: string,
  itemType?: string,
): ConversationMessage {
  return {
    id,
    author,
    text: body,
    createdAt: at(second),
    status: "completed",
    ...(turnId === undefined ? {} : { turnId }),
    ...(itemType === undefined ? {} : { itemType }),
    reactions: [],
    reaction: null,
  };
}

function entityText<Entity extends { text: string } | { message: { text: string } }>(
  spec: SyncLogSpec<Entity>,
  row: SyncLogRow | undefined,
): string {
  assert.ok(row, "The row is missing.");
  const entity = spec.decode(row.value);
  return "message" in entity ? entity.message.text : entity.text;
}

async function until(handle: Pick<SyncLog<unknown>, "subscribe">, ready: () => boolean): Promise<void> {
  if (ready()) return;
  await new Promise<void>((resolveReady) => {
    const stop = handle.subscribe(() => {
      if (!ready()) return;
      stop();
      resolveReady();
    });
  });
}

try {
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  await runCauseEffect(team.initialize());
  await runCauseEffect(team.configure("Sync Log Host", OWNER.username, OWNER.password));
  const createAgent = (name: string) =>
    runCauseEffect(agentStore.createAgent({ name, description: "", avatarSeed: name.toLowerCase(), avatarHue: null }));
  const visibleAgent = await createAgent("Visible");
  const hiddenAgent = await createAgent("Hidden");
  const spareAgent = await createAgent("Spare");
  const bulkAgent = await createAgent("Bulk");
  const queueAgent = await createAgent("Queue");
  const channelAuthor = await createAgent("Author");
  const service = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
  agents = service;
  const createInvite: TeamApiOptions["createInvite"] = (input) =>
    Effect.gen(function* () {
      const identity = team.getIdentity();
      assert.ok(identity, "The host has no identity.");
      const invite = yield* team.createInvite(input.role, input.email, {});
      return {
        id: invite.id,
        role: input.role,
        expiresAt: invite.expiresAt,
        usedAt: null,
        inviteUrl: createInviteUrl(
          {
            apiUrl: `http://localhost:${port}`,
            serverId: identity.serverId,
            fingerprint: identity.fingerprint,
            token: invite.token,
          },
          { allowLocalDevelopmentApiUrl: true },
        ),
        email: invite.email,
        permanent: invite.permanent,
        useCount: invite.useCount,
      };
    });
  server = new TeamApiServer({
    store: team,
    agents: service,
    mailbox,
    browser: teamBrowser,
    sidebarLayout: sidebar,
    appVersion: HOST_VERSION,
    createInvite,
    agentAccess,
    channels: service.channels,
    hiddenAgents: service,
  });
  port = await Effect.runPromise(server.start());
  const ownerToken = await login(OWNER);

  const writeAgentMessages = (agentId: string, changedMessages: ConversationMessage[]) => {
    const threadId = agentStore.ensureThreadIdNow(agentId);
    database.persistConversationChanges({
      agentId,
      threadId,
      activeTurnId: null,
      changedMessages,
      eventType: "conversation.sync-log-e2e",
    });
    service.emit("event", {
      type: "conversation-invalidated",
      agentId,
      revision: database.readConversationRevision(agentId, threadId),
    });
  };
  const captureChannelMessages = (
    channelId: string,
    entries: readonly { id: string; body: string; author?: ChannelMessage["author"]; replyToMessageId?: string }[],
  ) => {
    const store = service.channels.store;
    for (const entry of entries) {
      const item: ChannelMessage = {
        id: entry.id,
        channelId,
        sequence: 0,
        author: entry.author ?? { kind: "member", id: "sync-log-writer", name: "Writer" },
        taskId: null,
        superseded: false,
        message: {
          ...message(entry.id, entry.author?.kind === "agent" ? "assistant" : "user", 1, entry.body),
          ...(entry.replyToMessageId ? { replyToMessageId: entry.replyToMessageId } : {}),
        },
      };
      store.captureMessage(store.get(channelId), item);
    }
    service.emit("event", { type: "channels-changed", channelId, revision: store.get(channelId).revision });
  };

  const agentLog = syncName(AGENT_MESSAGES_SYNC_LOG.name, visibleAgent.id);
  const channelLog = syncName(CHANNEL_MESSAGES_SYNC_LOG.name, "channel-visible");

  const memberToken = await step(
    "setup: a member joins; the visible agent has three turns; a channel has 102 messages",
    async () => {
      const created = await call("POST", TEAM_API_ROUTES.team.invites, { token: ownerToken, body: { role: "member" } });
      assert.equal(created.status, 201, `Invite creation returned ${created.status}.`);
      const link = parseInviteUrl(text(record(created.body, "invite").inviteUrl, "invite link"), {
        allowLocalDevelopmentApiUrl: true,
      });
      const joined = await call("POST", TEAM_API_ROUTES.join.server, { body: { inviteToken: link.token, ...MEMBER } });
      assert.equal(joined.status, 201, `Join returned ${joined.status}.`);
      await saveChannel(ownerToken, "channel-visible", [visibleAgent.id]);
      await saveChannel(ownerToken, "channel-hidden", [hiddenAgent.id]);
      writeAgentMessages(visibleAgent.id, [
        message("u1", "user", 1, "First question.", "turn-1"),
        message("a1", "assistant", 3, "First answer.", "turn-1"),
        message("u2", "user", 4, "Second question.", "turn-2"),
        message("a2", "assistant", 5, "Second answer.", "turn-2"),
        message("u3", "user", 6, "Third question.", "turn-3"),
        message("a3", "assistant", 7, "Third answer.", "turn-3"),
      ]);
      writeAgentMessages(spareAgent.id, [message("s1", "user", 1, "Spare question.")]);
      writeAgentMessages(hiddenAgent.id, [message("h1", "user", 1, "Hidden question.")]);
      writeAgentMessages(bulkAgent.id, [message("b0", "user", 1, "Bulk question.")]);
      captureChannelMessages(
        "channel-visible",
        Array.from({ length: CHANNEL_SEED }, (_, index) => ({ id: `c${index}`, body: `Channel message ${index}.` })),
      );
      return login(MEMBER);
    },
    () => ({ agentMessages: 6, channelMessages: CHANNEL_SEED }),
  );

  const live = await openSync(memberToken);
  const agentView = new LogView();
  const channelView = new LogView();

  await step("latest: the agent window equals GET conversation-page, in the same order", async () => {
    const window = await subscribeLog(live, agentLog, 100);
    const http = await agentPage(memberToken, visibleAgent.id, 100);
    sameAsHttp(AGENT_MESSAGES_SYNC_LOG, window.rows, http.messages);
    assert.equal(window.reset, true, "The first window is not a reset.");
    assert.equal(window.olderCursor, null, "The full window has an older cursor.");
    assert.deepEqual(window.deletes, []);
    agentView.apply(window);
    return { rows: window.rows.length, messages: window.messages, cursor: window.cursor };
  });

  await step("latest: the channel window equals POST channels read, in the same order", async () => {
    const window = await subscribeLog(live, channelLog, 100);
    const http = await channelPage(memberToken, "channel-visible");
    sameAsHttp(CHANNEL_MESSAGES_SYNC_LOG, window.rows, http.messages);
    assert.equal(window.olderCursor, http.olderCursor === null ? null : String(http.olderCursor));
    assert.notEqual(window.olderCursor, null, "The channel window has no older cursor.");
    channelView.apply(window);
    return { rows: window.rows.length, olderCursor: window.olderCursor };
  });

  await step("older: each agent page equals the HTTP page, and the last page has olderCursor null", async () => {
    const pager = await openSync(memberToken);
    const window = await subscribeLog(pager, agentLog, 2);
    const first = await agentPage(memberToken, visibleAgent.id, 2);
    sameAsHttp(AGENT_MESSAGES_SYNC_LOG, window.rows, first.messages);
    let syncCursor = window.olderCursor;
    let httpCursor = first.olderCursor;
    const sizes = [window.rows.length];
    while (syncCursor !== null) {
      assert.notEqual(httpCursor, null, "Sync has an older page that HTTP does not have.");
      const page = await olderPage(pager, agentLog, syncCursor, 2);
      const http = await agentPage(memberToken, visibleAgent.id, 2, httpCursor);
      sameAsHttp(AGENT_MESSAGES_SYNC_LOG, page.rows, http.messages);
      sizes.push(page.rows.length);
      syncCursor = page.olderCursor;
      httpCursor = http.olderCursor;
    }
    assert.equal(httpCursor, null, "HTTP has an older page that sync does not have.");
    assert.equal(
      sizes.reduce((sum, size) => sum + size, 0),
      6,
    );
    return { pages: sizes };
  });

  await step("older: the older channel page equals the HTTP page, and its olderCursor is null", async () => {
    const before = channelView.ordered()[0];
    assert.ok(before, "The channel window is empty.");
    const http = await channelPage(memberToken, "channel-visible");
    assert.notEqual(http.olderCursor, null);
    const page = await olderPage(live, channelLog, String(http.olderCursor), 100);
    const older = await channelPage(memberToken, "channel-visible", http.olderCursor ?? undefined);
    sameAsHttp(CHANNEL_MESSAGES_SYNC_LOG, page.rows, older.messages);
    assert.equal(page.olderCursor, null);
    assert.equal(older.olderCursor, null);
    return { rows: page.rows.length };
  });

  const ownerCursor = await step(
    "since: a new agent message arrives as one row",
    async () => {
      writeAgentMessages(visibleAgent.id, [message("u4", "user", 8, "Fourth question.", "turn-4")]);
      const seen = await follow(live, agentLog, agentView, (messages) =>
        messages.some((item) => item.rows.some((row) => row.key === "u4")),
      );
      const keys = changedKeys(seen);
      assert.equal(keys.reset, false, `The new message came as a reset after ${seen.length} messages.`);
      assert.deepEqual(keys.rows, ["u4"]);
      assert.deepEqual(keys.deletes, []);
      sameAsHttp(
        AGENT_MESSAGES_SYNC_LOG,
        agentView.ordered(),
        (await agentPage(memberToken, visibleAgent.id, 100)).messages,
      );
      const owner = await openSync(ownerToken);
      return (await subscribeLog(owner, agentLog, 10)).cursor;
    },
    () => ({ rows: ["u4"] }),
  );

  await step("since: an edit arrives as the changed row only", async () => {
    writeAgentMessages(visibleAgent.id, [message("a2", "assistant", 5, "Second answer, edited.", "turn-2")]);
    const seen = await follow(live, agentLog, agentView, (messages) =>
      messages.some((item) => item.rows.some((row) => row.key === "a2")),
    );
    const keys = changedKeys(seen);
    assert.deepEqual(keys.rows, ["a2"]);
    assert.equal(entityText(AGENT_MESSAGES_SYNC_LOG, agentView.rows.get("a2")), "Second answer, edited.");
    sameAsHttp(
      AGENT_MESSAGES_SYNC_LOG,
      agentView.ordered(),
      (await agentPage(memberToken, visibleAgent.id, 100)).messages,
    );
    return keys;
  });

  await step("since: a message inserted mid-turn sorts inside its turn, before a newer answer", async () => {
    writeAgentMessages(visibleAgent.id, [message("c1", "assistant", 3.5, "Thinking.", "turn-1", "commentary")]);
    const seen = await follow(live, agentLog, agentView, (messages) =>
      messages.some((item) => item.rows.some((row) => row.key === "c1")),
    );
    const http = await agentPage(memberToken, visibleAgent.id, 100);
    const httpKeys = http.messages.map((item) => AGENT_MESSAGES_SYNC_LOG.key(AGENT_MESSAGES_SYNC_LOG.decode(item)));
    assert.ok(httpKeys.indexOf("c1") < httpKeys.indexOf("u2"), "HTTP does not show c1 inside turn 1.");
    assert.ok(httpKeys.indexOf("c1") < httpKeys.length - 1, "The inserted message is not in the middle.");
    sameAsHttp(AGENT_MESSAGES_SYNC_LOG, agentView.ordered(), http.messages);
    return { changed: changedKeys(seen).rows, order: httpKeys };
  });

  await step("since: a member reaction through HTTP arrives as the changed row", async () => {
    await ok("POST", TEAM_API_ROUTES.agent.reactions(visibleAgent.id), memberToken, { messageId: "u2", emoji: "👍" });
    const before = JSON.stringify(agentView.rows.get("u2")?.value);
    const seen = await follow(live, agentLog, agentView, (messages) =>
      messages.some((item) => item.rows.some((row) => row.key === "u2" && JSON.stringify(row.value) !== before)),
    );
    sameAsHttp(
      AGENT_MESSAGES_SYNC_LOG,
      agentView.ordered(),
      (await agentPage(memberToken, visibleAgent.id, 100)).messages,
    );
    return changedKeys(seen);
  });

  await step("since: a delete through HTTP arrives as a delete", async () => {
    await ok("POST", MESSAGE_DELETE_ROUTES.agent, ownerToken, { agentId: visibleAgent.id, messageId: "a3" });
    const seen = await follow(live, agentLog, agentView, (messages) =>
      messages.some((item) => item.deletes.includes("a3")),
    );
    const keys = changedKeys(seen);
    assert.ok(!keys.rows.includes("a3"), "The deleted message came back as a row.");
    assert.ok(!agentView.rows.has("a3"));
    sameAsHttp(
      AGENT_MESSAGES_SYNC_LOG,
      agentView.ordered(),
      (await agentPage(memberToken, visibleAgent.id, 100)).messages,
    );
    return keys;
  });

  await step("reconnect: a subscribe with after gets only the rows that changed while away", async () => {
    await live.barrier();
    live.take(changesOf(agentLog));
    live.send({ type: "sync-unsubscribe", collection: agentLog });
    await live.barrier();
    const away = agentView.cursor;
    writeAgentMessages(visibleAgent.id, [message("a1", "assistant", 3, "First answer, edited.", "turn-1")]);
    await live.barrier();
    const window = await subscribeLog(live, agentLog, 100, away);
    assert.equal(window.reset, false, "The reconnect was a reset.");
    assert.deepEqual(
      window.rows.map((row) => row.key),
      ["a1"],
    );
    assert.deepEqual(window.deletes, []);
    assert.notEqual(window.cursor, away);
    agentView.apply(window);
    sameAsHttp(
      AGENT_MESSAGES_SYNC_LOG,
      agentView.ordered(),
      (await agentPage(memberToken, visibleAgent.id, 100)).messages,
    );
    return { rows: window.rows.length, messages: window.messages };
  });

  await step("reset: an unknown cursor and a cursor of another viewer get the latest window", async () => {
    const results = [];
    for (const after of ["999999999.abcdefabcdef", "not-a-cursor", ownerCursor]) {
      const window = await subscribeLog(live, agentLog, 3, after);
      assert.equal(window.reset, true, `The cursor ${after === ownerCursor ? "of the owner" : after} did not reset.`);
      sameAsHttp(AGENT_MESSAGES_SYNC_LOG, window.rows, (await agentPage(memberToken, visibleAgent.id, 3)).messages);
      assert.notEqual(window.olderCursor, null);
      results.push(window.rows.length);
    }
    await subscribeLog(live, agentLog, 100, agentView.cursor);
    return { rows: results };
  });

  await step("reset: more than 1000 changed rows since the cursor give the latest window", async () => {
    const bulkLog = syncName(AGENT_MESSAGES_SYNC_LOG.name, bulkAgent.id);
    const first = await subscribeLog(live, bulkLog, 10);
    live.send({ type: "sync-unsubscribe", collection: bulkLog });
    await live.barrier();
    writeAgentMessages(
      bulkAgent.id,
      Array.from({ length: BULK_CHANGES }, (_, index) =>
        message(`b${index + 1}`, "user", 10 + index, `Bulk ${index}.`),
      ),
    );
    const window = await subscribeLog(live, bulkLog, 10, first.cursor);
    assert.equal(window.reset, true);
    sameAsHttp(AGENT_MESSAGES_SYNC_LOG, window.rows, (await agentPage(memberToken, bulkAgent.id, 10)).messages);
    live.send({ type: "sync-unsubscribe", collection: bulkLog });
    return { changed: BULK_CHANGES, rows: window.rows.length };
  });

  await step(
    "reset: a live reset after more than 1000 changes sends no more rows than the subscriber limit",
    async () => {
      const bulkLog = syncName(AGENT_MESSAGES_SYNC_LOG.name, bulkAgent.id);
      const view = new LogView();
      view.apply(await subscribeLog(live, bulkLog, 10));
      writeAgentMessages(
        bulkAgent.id,
        Array.from({ length: BULK_CHANGES }, (_, index) =>
          message(`r${index + 1}`, "user", 20 + BULK_CHANGES + index, `Live bulk ${index}.`),
        ),
      );
      const seen = await follow(live, bulkLog, view, (messages) => messages.some((item) => item.reset));
      const resetAt = seen.findIndex((item) => item.reset);
      const resetRows = seen.slice(resetAt).flatMap((item) => item.rows);
      assert.ok(resetRows.length <= 10, `The live reset sent ${resetRows.length} rows for a limit of 10.`);
      sameAsHttp(AGENT_MESSAGES_SYNC_LOG, view.ordered(), (await agentPage(memberToken, bulkAgent.id, 10)).messages);
      live.send({ type: "sync-unsubscribe", collection: bulkLog });
      return { changed: BULK_CHANGES, rows: resetRows.length, messages: seen.length };
    },
  );

  await step("since: a new channel message and a channel delete arrive", async () => {
    captureChannelMessages("channel-visible", [{ id: "c-new", body: "New channel message." }]);
    const added = await follow(live, channelLog, channelView, (messages) =>
      messages.some((item) => item.rows.some((row) => row.key === "c-new")),
    );
    assert.deepEqual(changedKeys(added).rows, ["c-new"]);
    await ok("POST", MESSAGE_DELETE_ROUTES.channel, ownerToken, { channelId: "channel-visible", messageId: "c101" });
    const removed = await follow(live, channelLog, channelView, (messages) =>
      messages.some((item) => item.deletes.includes("c101")),
    );
    const http = await channelPage(memberToken, "channel-visible");
    sameAsHttp(CHANNEL_MESSAGES_SYNC_LOG, channelView.ordered().slice(-http.messages.length), http.messages);
    return { added: changedKeys(added), removed: changedKeys(removed) };
  });

  await step("a removed directed reply target invalidates already synced dependent messages", async () => {
    const channelId = "channel-directed-target";
    const log = syncName(CHANNEL_MESSAGES_SYNC_LOG.name, channelId);
    await saveChannel(ownerToken, channelId, [visibleAgent.id, spareAgent.id]);
    const first = { kind: "agent" as const, id: visibleAgent.id, name: visibleAgent.name };
    const second = { kind: "agent" as const, id: spareAgent.id, name: spareAgent.name };
    const target = "directed-target";
    const request = `${CHANNEL_REPLY_ID_PREFIX}sync-request`;
    const answer = "directed-answer";
    captureChannelMessages(channelId, [
      { id: target, body: "A message with a reply.", author: first },
      { id: request, body: "A directed question.", author: second, replyToMessageId: target },
      { id: answer, body: "A directed answer.", author: first, replyToMessageId: request },
    ]);
    const view = new LogView();
    const initial = await subscribeLog(live, log, 100);
    view.apply(initial);
    assert.deepEqual(
      initial.rows.map(({ key }) => key),
      [target, request, answer],
    );
    await ok("POST", MESSAGE_DELETE_ROUTES.channel, ownerToken, { channelId, messageId: target });
    const received = await follow(live, log, view, (updates) => updates.some(({ reset }) => reset));
    assert.deepEqual(view.ordered(), []);
    sameAsHttp(CHANNEL_MESSAGES_SYNC_LOG, view.ordered(), (await channelPage(memberToken, channelId)).messages);
    live.send({ type: "sync-unsubscribe", collection: log });
    return { reset: changedKeys(received).reset };
  });

  await step("the v0.86.0 page merge drops a cached older directed reply after its target is deleted", async () => {
    const channelId = "channel-released-directed-target";
    const log = syncName(CHANNEL_MESSAGES_SYNC_LOG.name, channelId);
    const metaCollection = syncName(CHANNEL_PAGE_META_SYNC_COLLECTION.name, channelId);
    await saveChannel(ownerToken, channelId, [visibleAgent.id, spareAgent.id]);
    const first = { kind: "agent" as const, id: visibleAgent.id, name: visibleAgent.name };
    const second = { kind: "agent" as const, id: spareAgent.id, name: spareAgent.name };
    const target = "released-directed-target";
    const request = `${CHANNEL_REPLY_ID_PREFIX}released-request`;
    const answer = "released-directed-answer";
    const stable = Array.from({ length: 125 }, (_, index) => ({
      id: `released-stable-${index}`,
      body: `Message ${index}.`,
    }));
    captureChannelMessages(channelId, [
      { id: target, body: "An older message with a directed reply.", author: first },
      { id: request, body: "The older directed question.", author: second, replyToMessageId: target },
      { id: answer, body: "The older directed answer.", author: first, replyToMessageId: request },
      ...stable,
    ]);
    const meta = async () => {
      const update = await live.next(
        (message): message is Extract<SyncServerMessage, { type: "sync-changes" }> =>
          message.type === "sync-changes" && message.collection === metaCollection && message.upserts.length > 0,
      );
      return CHANNEL_PAGE_META_SYNC_COLLECTION.decode(
        update.upserts.find(({ key }) => key === SYNC_SNAPSHOT_KEY)?.value,
      );
    };
    live.send({ type: "sync-subscribe", collection: metaCollection, have: [], more: false });
    const initialMeta = await meta();
    const initial = await subscribeLog(live, log, 100);
    const oldPage = channelPageFromSync(
      initial.rows.map(({ value }) => CHANNEL_MESSAGES_SYNC_LOG.decode(value)),
      initialMeta,
      initial,
    );
    assert.ok(oldPage?.olderCursor);
    const oldPrefix = await channelPage(memberToken, channelId, oldPage.olderCursor);
    const loaded = [...oldPrefix.messages.map(CHANNEL_MESSAGES_SYNC_LOG.decode), ...oldPage.messages];
    assert.ok(loaded.some(({ id }) => id === answer));
    assert.ok(!oldPage.messages.some(({ id }) => id === answer));

    await ok("POST", MESSAGE_DELETE_ROUTES.channel, ownerToken, { channelId, messageId: target });
    const reset = await logWindow(live, log);
    assert.ok(reset.reset);
    const currentMeta = await meta();
    const latest = channelPageFromSync(
      reset.rows.map(({ value }) => CHANNEL_MESSAGES_SYNC_LOG.decode(value)),
      currentMeta,
      reset,
    );
    assert.ok(latest?.olderCursor);
    assert.deepEqual(
      mergeReleasedChannelPage(loaded, latest).map(({ id }) => id),
      stable.slice(-100).map(({ id }) => id),
    );
    const fallback = await channelPage(memberToken, channelId);
    assert.deepEqual(fallback.messages, latest.messages);
    assert.deepEqual((await channelPage(ownerToken, channelId)).messages, latest.messages);
    const older = await channelPage(memberToken, channelId, latest.olderCursor);
    assert.deepEqual(
      older.messages.map((value) => CHANNEL_MESSAGES_SYNC_LOG.decode(value).id),
      stable.slice(0, -100).map(({ id }) => id),
    );
    sameAsHttp(
      CHANNEL_MESSAGES_SYNC_LOG,
      (await olderPage(live, log, String(latest.olderCursor), 100)).rows,
      older.messages,
    );
    const stale = await channelPage(memberToken, channelId, oldPage.olderCursor);
    assert.deepEqual(stale.messages, []);

    const mark = latest.messages[0];
    assert.ok(mark);
    await ok("POST", CHANNEL_ROUTES.command, memberToken, {
      type: "read",
      operationId: randomUUID(),
      channelId,
      throughSequence: mark.sequence,
    });
    const saved = database.connection
      .prepare("SELECT through_sequence FROM projection_channel_reads WHERE channel_id = ?")
      .get(channelId);
    assert.equal(saved?.through_sequence, service.channels.store.message(channelId, mark.id)?.sequence);
    service.channels.store.rebuild(channelId);
    const reopened = await channelPage(memberToken, channelId, latest.olderCursor);
    assert.deepEqual(reopened, older);
    live.send({ type: "sync-unsubscribe", collection: metaCollection });
    live.send({ type: "sync-unsubscribe", collection: log });
    return { reset: reset.reset, cached: loaded.length, older: older.messages.length };
  });

  await step("roster: agent deletion resets member channel logs live and on reconnect", async () => {
    const channelId = "channel-roster";
    const log = syncName(CHANNEL_MESSAGES_SYNC_LOG.name, channelId);
    await saveChannel(ownerToken, channelId, [visibleAgent.id]);
    const author: ChannelMessage["author"] = { kind: "agent", id: channelAuthor.id, name: channelAuthor.name };
    captureChannelMessages(channelId, [
      { id: "deleted-author-older", body: "Older agent message.", author },
      { id: "remaining-member", body: "Member message." },
      { id: "deleted-author-latest", body: "Newer agent message.", author },
    ]);
    const revision = service.channels.store.get(channelId).revision;
    const watching = await openSync(memberToken);
    const owner = await openSync(ownerToken);
    const channel = await subscribeLog(watching, log, 2);
    const thread = await subscribeLog(watching, agentLog, 100);
    const ownerChannel = await subscribeLog(owner, log, 100);
    assert.ok(channel.olderCursor, "The member channel did not have an older page.");
    const older = await olderPage(watching, log, channel.olderCursor, 2);
    const view = new LogView();
    view.apply(channel);
    for (const row of older.rows) view.rows.set(row.key, row);
    assert.deepEqual(
      view.ordered().map((row) => row.key),
      ["deleted-author-older", "remaining-member", "deleted-author-latest"],
    );
    assert.deepEqual(
      ownerChannel.rows.map((row) => row.key),
      view.ordered().map((row) => row.key),
    );
    const deleted = await call("DELETE", TEAM_API_ROUTES.agent.one(channelAuthor.id), { token: ownerToken });
    assert.equal(deleted.status, 204, `Agent delete returned ${deleted.status}: ${JSON.stringify(deleted.body)}`);
    assert.equal(service.channels.store.get(channelId).revision, revision, "The channel itself changed.");
    await watching.barrier();
    const liveUpdates = watching.take(changesOf(log));
    assert.equal(changedKeys(liveUpdates).reset, true, "Agent deletion did not reset the live channel log.");
    for (const update of liveUpdates) view.apply(update);
    assert.deepEqual([...view.rows.keys()], ["remaining-member"]);
    sameAsHttp(CHANNEL_MESSAGES_SYNC_LOG, view.ordered(), (await channelPage(memberToken, channelId)).messages);
    assert.equal(changedKeys(watching.take(changesOf(agentLog))).reset, false, "The agent log reset.");

    const reconnected = await openSync(memberToken);
    const resumed = await subscribeLog(reconnected, log, 100, channel.cursor);
    view.apply(channel);
    for (const row of older.rows) view.rows.set(row.key, row);
    view.apply(resumed);
    assert.equal(resumed.reset, true, "Agent deletion did not reset the reconnecting channel log.");
    assert.deepEqual([...view.rows.keys()], ["remaining-member"]);
    assert.equal((await subscribeLog(reconnected, agentLog, 100, thread.cursor)).reset, false);

    await owner.barrier();
    assert.equal(changedKeys(owner.take(changesOf(log))).reset, false, "The owner channel log reset.");
    const ownerResumed = await subscribeLog(owner, log, 100, ownerChannel.cursor);
    assert.equal(ownerResumed.reset, false, "The owner channel cursor became invalid.");
    assert.deepEqual(ownerResumed.deletes, []);
    sameAsHttp(CHANNEL_MESSAGES_SYNC_LOG, ownerChannel.rows, (await channelPage(ownerToken, channelId)).messages);
    return { liveReset: true, reconnectReset: true, ownerReset: false, agentReset: false };
  });

  await step("access: a hidden agent, its channel and an unknown agent are sync-unavailable", async () => {
    const watcher = await openSync(memberToken);
    const spareLog = syncName(AGENT_MESSAGES_SYNC_LOG.name, spareAgent.id);
    const spare = await subscribeLog(watcher, spareLog, 10);
    assert.equal(spare.rows.length, 1);
    setAccess({ revision: 1, everyone: { [hiddenAgent.id]: "none", [spareAgent.id]: "none" }, roles: [] });
    await unavailable(watcher, spareLog, false);
    await unavailable(watcher, syncName(AGENT_MESSAGES_SYNC_LOG.name, hiddenAgent.id));
    await unavailable(watcher, syncName(CHANNEL_MESSAGES_SYNC_LOG.name, "channel-hidden"));
    await unavailable(watcher, syncName(AGENT_MESSAGES_SYNC_LOG.name, "missing-agent"));
    await unavailable(watcher, syncName(CHANNEL_MESSAGES_SYNC_LOG.name, "missing-channel"));
    const owner = await openSync(ownerToken);
    const ownerHidden = await subscribeLog(owner, syncName(CHANNEL_MESSAGES_SYNC_LOG.name, "channel-hidden"), 10);
    return { unavailable: 5, ownerSeesHiddenChannel: ownerHidden.reset };
  });

  await step("client: createSyncClient().log shows the rows in order and keeps loaded older rows fresh", async () => {
    const clientSocket = await openSync(memberToken, (incoming) => client.receive(incoming));
    const client = createSyncClient({ send: async (outgoing) => clientSocket.send(outgoing) });
    clients.push(client);
    const handle = client.log(AGENT_MESSAGES_SYNC_LOG, visibleAgent.id, { limit: 2 });
    client.resubscribe();
    await until(handle, () => handle.status() === "synced");
    const latest = await agentPage(memberToken, visibleAgent.id, 2);
    const keys = (http: readonly unknown[]) =>
      http.map((item) => AGENT_MESSAGES_SYNC_LOG.key(AGENT_MESSAGES_SYNC_LOG.decode(item)));
    assert.deepEqual(
      handle.rows().map((entry) => entry.key),
      keys(latest.messages),
    );
    assert.equal(handle.hasOlder(), true);
    await handle.loadOlder(2);
    const loaded = await agentPage(memberToken, visibleAgent.id, 4);
    assert.deepEqual(
      handle.rows().map((entry) => entry.key),
      keys(loaded.messages),
    );
    const oldest = handle.rows()[0];
    assert.ok(oldest, "The client log is empty.");
    const current = oldest.entity;
    writeAgentMessages(visibleAgent.id, [{ ...current, text: `${current.text} Fresh.` }]);
    await until(handle, () => handle.get(oldest.key)?.entity.text === `${current.text} Fresh.`);
    const fresh = await agentPage(memberToken, visibleAgent.id, 4);
    assert.deepEqual(
      handle.rows().map((entry) => entry.key),
      keys(fresh.messages),
    );
    handle.rows().forEach((entry, index) => {
      assert.ok(isDeepStrictEqual(entry.entity, fresh.messages[index]), `The client row ${entry.key} differs.`);
    });
    return { latest: 2, loaded: handle.rows().length, refreshed: oldest.key };
  });

  await step(
    "seeded log: a client seeded with a checkpoint resumes after its cursor and drops an invalid checkpoint",
    async () => {
      const firstSocket = await openSync(memberToken, (incoming) => first.receive(incoming));
      const first = createSyncClient({ send: async (outgoing) => firstSocket.send(outgoing) });
      clients.push(first);
      const source = first.log(AGENT_MESSAGES_SYNC_LOG, visibleAgent.id, { limit: 3 });
      first.resubscribe();
      await until(source, () => source.status() === "synced");
      const checkpoint = source.checkpoint();
      assert.ok(checkpoint, "The synced log has no checkpoint.");
      first.pause();
      const newest = checkpoint.rows.at(-1);
      assert.ok(newest, "The checkpoint has no rows.");
      const edited = { ...newest.entity, text: `${newest.entity.text} Away.` };
      writeAgentMessages(visibleAgent.id, [edited]);

      const sent: SyncClientMessage[] = [];
      const seededSocket = await openSync(memberToken, (incoming) => seeded.receive(incoming));
      const seeded = createSyncClient({
        send: async (outgoing) => {
          sent.push(outgoing);
          seededSocket.send(outgoing);
        },
      });
      clients.push(seeded);
      const handle = seeded.log(AGENT_MESSAGES_SYNC_LOG, visibleAgent.id, { limit: 3, initial: checkpoint });
      assert.equal(handle.status(), "idle");
      assert.deepEqual(
        handle.rows().map((entry) => entry.key),
        checkpoint.rows.map((entry) => entry.key),
      );
      seeded.resubscribe();
      const subscribe = sent.find((message) => message.type === "sync-log-subscribe");
      assert.ok(subscribe?.type === "sync-log-subscribe", "The seeded client did not subscribe.");
      assert.equal(subscribe.after, checkpoint.cursor);
      await until(handle, () => handle.status() === "synced" && handle.get(newest.key)?.entity.text === edited.text);
      const latest = await agentPage(memberToken, visibleAgent.id, 3);
      handle.rows().forEach((entry, index) => {
        assert.ok(isDeepStrictEqual(entry.entity, latest.messages[index]), `The seeded row ${entry.key} differs.`);
      });

      const invalidSent: SyncClientMessage[] = [];
      const invalid = createSyncClient({
        send: async (outgoing) => {
          invalidSent.push(outgoing);
        },
      });
      const dropped = invalid.log(AGENT_MESSAGES_SYNC_LOG, visibleAgent.id, {
        limit: 3,
        initial: { ...checkpoint, cursor: "x".repeat(SYNC_LIMITS.cursor + 1) },
      });
      assert.deepEqual(dropped.rows(), []);
      invalid.resubscribe();
      const invalidSubscribe = invalidSent.find((message) => message.type === "sync-log-subscribe");
      assert.ok(invalidSubscribe?.type === "sync-log-subscribe", "The client with an invalid seed did not subscribe.");
      assert.equal(invalidSubscribe.after, null);
      invalid.dispose();
      return { cursor: checkpoint.cursor, seededRows: checkpoint.rows.length, resumedAfter: subscribe.after };
    },
  );

  const pageSocket = await openSync(memberToken, (incoming) => pageClient.receive(incoming));
  const pageClient = createSyncClient({ send: async (outgoing) => pageSocket.send(outgoing) });
  clients.push(pageClient);
  const agentRows = pageClient.log(AGENT_MESSAGES_SYNC_LOG, visibleAgent.id, { limit: 2 });
  const agentMeta = pageClient.collection(CONVERSATION_PAGE_META_SYNC_COLLECTION, visibleAgent.id);
  const channelRows = pageClient.log(CHANNEL_MESSAGES_SYNC_LOG, "channel-visible", { limit: 100 });
  const channelMeta = pageClient.collection(CHANNEL_PAGE_META_SYNC_COLLECTION, "channel-visible");
  const inlineSocket = await openSync(memberToken, (incoming) => inlineClient.receive(incoming), META_CAPABILITIES);
  const inlineClient = createSyncClient({ send: async (outgoing) => inlineSocket.send(outgoing) });
  clients.push(inlineClient);
  const inlineAgentRows = inlineClient.log(AGENT_MESSAGES_SYNC_LOG, visibleAgent.id, {
    limit: 2,
    decodeMeta: CONVERSATION_PAGE_META_SYNC_COLLECTION.decode,
  });
  const inlineChannelRows = inlineClient.log(CHANNEL_MESSAGES_SYNC_LOG, "channel-visible", {
    limit: 100,
    decodeMeta: CHANNEL_PAGE_META_SYNC_COLLECTION.decode,
  });
  const inlinePagesMatch = async (label: string) => {
    await inlineClient.barrier();
    const agentMetaValue = inlineAgentRows.meta();
    assert.ok(agentMetaValue, `${label}: the inline agent log has no meta.`);
    const agent = conversationPageFromSync(
      inlineAgentRows.rows().map((entry) => entry.entity),
      agentMetaValue,
      inlineAgentRows.references(),
      { olderCursor: inlineAgentRows.olderCursor() },
    );
    assert.ok(agent, `${label}: the agent page cannot be rebuilt from the inline meta.`);
    assert.deepEqual(
      agent,
      await httpAgentPage(inlineAgentRows.rows().length),
      `${label}: the agent page from the inline meta differs from HTTP.`,
    );
    const channelMetaValue = inlineChannelRows.meta();
    assert.ok(channelMetaValue, `${label}: the inline channel log has no meta.`);
    const channel = channelPageFromSync(
      inlineChannelRows.rows().map((entry) => entry.entity),
      channelMetaValue,
      { olderCursor: inlineChannelRows.olderCursor() },
    );
    assert.ok(channel, `${label}: the channel page cannot be rebuilt from the inline meta.`);
    assert.deepEqual(
      channel,
      decodeChannelPage(await ok("POST", CHANNEL_ROUTES.read, memberToken, { channelId: "channel-visible" })),
      `${label}: the channel page from the inline meta differs from HTTP.`,
    );
  };
  const rebuiltAgentPage = (newer = 0) => {
    const meta = agentMeta.get(SYNC_SNAPSHOT_KEY);
    if (!meta) return null;
    const rows = agentRows.rows().map((entry) => entry.entity);
    return conversationPageFromSync(rows.slice(0, rows.length - newer), meta, agentRows.references(), {
      olderCursor: agentRows.olderCursor(),
      newerCount: newer,
    });
  };
  const rebuiltChannelPage = () => {
    const meta = channelMeta.get(SYNC_SNAPSHOT_KEY);
    if (!meta) return null;
    return channelPageFromSync(
      channelRows.rows().map((entry) => entry.entity),
      meta,
      { olderCursor: channelRows.olderCursor() },
    );
  };
  const httpAgentPage = async (limit: number, before: string | null = null) => {
    const query = new URLSearchParams({ limit: String(limit) });
    if (before) query.set("before", before);
    const path = TEAM_API_ROUTES.agent.conversationPage(visibleAgent.id);
    const body = await ok("GET", `${path}?${query}`, memberToken);
    return record(teamHttpCodec(TEAM_PROTOCOL_V10).decodeResponse("GET", path, 200, body), "conversation page");
  };
  const pagesMatch = async (label: string) => {
    await pageClient.barrier();
    const agent = rebuiltAgentPage();
    assert.ok(agent, `${label}: the agent page cannot be rebuilt from sync.`);
    const agentHttp = await httpAgentPage(agentRows.rows().length);
    assert.deepEqual(agent, agentHttp, `${label}: the rebuilt agent page differs from HTTP.`);
    const channel = rebuiltChannelPage();
    assert.ok(channel, `${label}: the channel page cannot be rebuilt from sync.`);
    const channelHttp = decodeChannelPage(
      await ok("POST", CHANNEL_ROUTES.read, memberToken, { channelId: "channel-visible" }),
    );
    assert.deepEqual(channel, channelHttp, `${label}: the rebuilt channel page differs from HTTP.`);
    await inlinePagesMatch(label);
    return {
      agentRows: agent.messages.length,
      revision: agent.revision,
      activeTurnId: agent.activeTurnId,
      references: Object.keys(agent.references),
      readThrough: agent.readState?.throughMessageId ?? null,
      channelRows: channel.messages.length,
    };
  };

  await step("page: the latest agent and channel pages rebuilt from sync equal the HTTP pages", async () => {
    pageClient.resubscribe();
    inlineClient.resubscribe();
    await until(inlineAgentRows, () => inlineAgentRows.status() === "synced" && inlineAgentRows.meta() !== undefined);
    await until(
      inlineChannelRows,
      () => inlineChannelRows.status() === "synced" && inlineChannelRows.meta() !== undefined,
    );
    await until(agentRows, () => agentRows.status() === "synced");
    await until(agentMeta, () => agentMeta.status() === "synced");
    await until(channelRows, () => channelRows.status() === "synced");
    await until(channelMeta, () => channelMeta.status() === "synced");
    const result = await pagesMatch("first window");
    assert.equal(agentRows.hasOlder(), true, "The small agent window has no older page.");
    assert.notEqual(channelRows.olderCursor(), null, "The channel window has no older page.");
    return result;
  });

  await step("page: the pages still equal HTTP after a new agent message and a new channel message", async () => {
    writeAgentMessages(visibleAgent.id, [message("u5", "user", 20, "Fifth question.", "turn-5")]);
    captureChannelMessages("channel-visible", [{ id: "c-page", body: "Page channel message." }]);
    await until(agentRows, () => agentRows.get("u5") !== undefined);
    await until(channelRows, () => channelRows.get("c-page") !== undefined);
    return pagesMatch("new message");
  });

  await step("page: the agent page still equals HTTP after a member reaction", async () => {
    await ok("POST", TEAM_API_ROUTES.agent.reactions(visibleAgent.id), memberToken, { messageId: "u5", emoji: "👍" });
    await until(agentRows, () => (agentRows.get("u5")?.entity.reactions?.length ?? 0) > 0);
    return pagesMatch("reaction");
  });

  await step("page: an agent message with an agent reaction keeps the current names", async () => {
    const agentMessage: ConversationMessage = {
      ...message("a6", "assistant", 21, "Agent answer.", "turn-5"),
      source: "agent",
      senderAgentId: spareAgent.id,
    };
    writeAgentMessages(visibleAgent.id, [agentMessage]);
    await runCauseEffect(mailbox.setReaction(visibleAgent.id, "a6", { kind: "agent", agentId: spareAgent.id }, "👍"));
    writeAgentMessages(visibleAgent.id, [agentMessage]);
    await until(agentRows, () => (agentRows.get("a6")?.entity.reactions?.length ?? 0) > 0);
    const entity = agentRows.get("a6")?.entity;
    assert.equal(entity?.senderAgentId, spareAgent.id, "The synced message has no sender agent.");
    assert.deepEqual(entity?.reactions?.[0]?.actor, { kind: "agent", agentId: spareAgent.id });
    return pagesMatch("agent reaction");
  });

  await step("page: activeTurnId follows a turn start and a turn end", async () => {
    const threadId = agentStore.ensureThreadIdNow(visibleAgent.id);
    const setTurn = (activeTurnId: string | null) =>
      database.persistConversationChanges({
        agentId: visibleAgent.id,
        threadId,
        activeTurnId,
        changedMessages: [],
        eventType: "conversation.sync-log-e2e",
      });
    setTurn("turn-6");
    service.emit("event", { type: "turn-started", agentId: visibleAgent.id, threadId, turnId: "turn-6" });
    await until(agentMeta, () => agentMeta.get(SYNC_SNAPSHOT_KEY)?.activeTurnId === "turn-6");
    await until(inlineAgentRows, () => inlineAgentRows.meta()?.activeTurnId === "turn-6");
    const started = await pagesMatch("turn start");
    setTurn(null);
    service.emit("event", {
      type: "turn-completed",
      agentId: visibleAgent.id,
      threadId,
      turnId: "turn-6",
      status: "completed",
    });
    await until(agentMeta, () => agentMeta.get(SYNC_SNAPSHOT_KEY)?.activeTurnId === null);
    await until(inlineAgentRows, () => inlineAgentRows.meta()?.activeTurnId === null);
    return { started, ended: await pagesMatch("turn end") };
  });

  await step("page: readState follows a read mark through HTTP", async () => {
    const before = agentMeta.get(SYNC_SNAPSHOT_KEY)?.readState?.throughMessageId ?? null;
    await ok("POST", TEAM_API_ROUTES.agent.conversationRead(visibleAgent.id), memberToken, { throughMessageId: "u5" });
    await until(agentMeta, () => agentMeta.get(SYNC_SNAPSHOT_KEY)?.readState?.throughMessageId === "u5");
    await until(inlineAgentRows, () => inlineAgentRows.meta()?.readState?.throughMessageId === "u5");
    const result = await pagesMatch("read mark");
    assert.notEqual(before, "u5", "The read mark did not change.");
    return result;
  });

  await step("page: a quoted reply to a message outside the window brings its reference", async () => {
    assert.equal(agentRows.get("u1"), undefined, "The quoted message is already in the window.");
    writeAgentMessages(visibleAgent.id, [
      { ...message("u7", "user", 30, "Quoted question.", "turn-7"), replyToMessageId: "u1" },
      { ...message("q2", "assistant", 4.5, "Older quoted answer.", "turn-2"), replyToMessageId: "u1" },
    ]);
    await until(agentRows, () => agentRows.get("u7") !== undefined && agentRows.references().has("u1"));
    const result = await pagesMatch("quoted reply");
    assert.deepEqual(result.references, ["u1"]);
    assert.equal(agentRows.get("q2"), undefined, "The older reply is in the latest window.");
    return result;
  });

  await step("page: an older agent page rebuilt from sync equals the HTTP older page and its references", async () => {
    await pageClient.barrier();
    const latest = await httpAgentPage(agentRows.rows().length);
    const olderCursor = text(record(latest.pageInfo, "page info").olderCursor, "older cursor");
    const newer = agentRows.rows().length;
    await agentRows.loadOlder(2);
    const older = rebuiltAgentPage(newer);
    assert.ok(older, "The older page cannot be rebuilt from sync.");
    const http = await httpAgentPage(2, olderCursor);
    assert.deepEqual(older, http, "The rebuilt older page differs from HTTP.");
    assert.ok(
      older.messages.some((item) => item.id === "q2"),
      "The older page does not hold the older reply.",
    );
    assert.deepEqual(Object.keys(older.references), ["u1"]);
    return {
      rows: older.messages.map((item) => item.id),
      references: Object.keys(older.references),
      olderCount: older.pageInfo.olderCount ?? 0,
    };
  });

  await step("since: a queue change sends the queued rows again with their new positions", async () => {
    const queueLog = syncName(AGENT_MESSAGES_SYNC_LOG.name, queueAgent.id);
    const deliveryIds: string[] = [];
    for (const body of ["First queued.", "Second queued."]) {
      const receipt = await runCauseEffect(
        mailbox.enqueue({ sender: { kind: "user" }, recipientAgentIds: [queueAgent.id], text: body }),
      );
      const delivery = receipt.deliveries.find((candidate) => candidate.recipientAgentId === queueAgent.id);
      assert.ok(delivery, "The queue has no delivery.");
      deliveryIds.push(delivery.id);
    }
    const [first, second] = deliveryIds;
    assert.ok(first && second);
    writeAgentMessages(
      queueAgent.id,
      deliveryIds.map((id, index) => ({
        ...message(id, "user", 40 + index, `Queued ${index + 1}.`),
        delivery: { id, status: "queued" as const, position: null },
      })),
    );
    const position = (view: LogView, key: string) => {
      const row = view.rows.get(key);
      return row ? (AGENT_MESSAGES_SYNC_LOG.decode(row.value).delivery?.position ?? null) : undefined;
    };
    const socket = await openSync(memberToken);
    const view = new LogView();
    view.apply(await subscribeLog(socket, queueLog, 100));
    const subscribed = [position(view, first), position(view, second)];
    assert.deepEqual(subscribed, [1, 2], "The subscribe window has no queue positions.");
    sameAsHttp(AGENT_MESSAGES_SYNC_LOG, view.ordered(), (await agentPage(memberToken, queueAgent.id, 100)).messages);
    await runCauseEffect(mailbox.markStarting(first));
    service.emit("event", { type: "queue-changed", snapshot: mailbox.listQueue(queueAgent.id) });
    const seen = await follow(socket, queueLog, view, () => position(view, second) === 1);
    const http = (await agentPage(memberToken, queueAgent.id, 100)).messages
      .map((item) => record(item, "message"))
      .find((item) => item.id === second);
    assert.equal(record(http?.delivery, "delivery").position, 1, "HTTP gives another position.");
    return { subscribed, changed: changedKeys(seen).rows, after: position(view, second) };
  });

  await step("since: a long non-ASCII message arrives cut to fit one row", async () => {
    const queueLog = syncName(AGENT_MESSAGES_SYNC_LOG.name, queueAgent.id);
    const socket = await openSync(memberToken);
    const view = new LogView();
    view.apply(await subscribeLog(socket, queueLog, 100));
    const longText = `Start ${"界".repeat(800_000)} end`;
    writeAgentMessages(queueAgent.id, [message("long", "assistant", 50, longText)]);
    await follow(socket, queueLog, view, () => view.rows.has("long"));
    const row = view.rows.get("long");
    assert.ok(row, "The long message did not arrive.");
    const bytes = Buffer.byteLength(JSON.stringify(row.value));
    const text = entityText(AGENT_MESSAGES_SYNC_LOG, row);
    assert.ok(bytes <= SYNC_LIMITS.rowBytes, `The row has ${bytes} bytes.`);
    assert.ok(
      text.startsWith("Start ") && text.endsWith(" end") && text.length < longText.length,
      "The text is not cut.",
    );
    return { sourceBytes: Buffer.byteLength(longText), rowBytes: bytes };
  });

  await step(
    "meta: the first sync-log-meta-v1 windows carry the meta once, equal to the meta collections",
    async () => {
      const socket = await openSync(memberToken, undefined, META_CAPABILITIES);
      const result: Record<string, { chunks: number; metaBytes: number }> = {};
      for (const [log, collection] of [
        [agentLog, syncName(CONVERSATION_PAGE_META_SYNC_COLLECTION.name, visibleAgent.id)],
        [channelLog, syncName(CHANNEL_PAGE_META_SYNC_COLLECTION.name, "channel-visible")],
      ] as const) {
        const window = await subscribeLog(socket, log, 100);
        assert.equal(window.metaChunks, 1, `${log} has the meta on ${window.metaChunks} chunks.`);
        const snapshot = await collectionSnapshot(socket, collection);
        assert.equal(JSON.stringify(window.meta), JSON.stringify(snapshot), `${log} meta differs from ${collection}.`);
        result[log] = { chunks: window.messages, metaBytes: Buffer.byteLength(JSON.stringify(window.meta)) };
      }
      const legacy = await openSync(memberToken);
      for (const log of [agentLog, channelLog]) {
        const window = await subscribeLog(legacy, log, 100);
        assert.equal(window.metaChunks, 0, `A client without ${SYNC_LOG_META_CAPABILITY} got the meta on ${log}.`);
      }
      return result;
    },
  );

  const peerToken = await step(
    "setup: a second member joins with the same role, capabilities and hidden agents",
    async () => {
      const created = await call("POST", TEAM_API_ROUTES.team.invites, { token: ownerToken, body: { role: "member" } });
      assert.equal(created.status, 201, `Invite creation returned ${created.status}.`);
      const link = parseInviteUrl(text(record(created.body, "invite").inviteUrl, "invite link"), {
        allowLocalDevelopmentApiUrl: true,
      });
      const joined = await call("POST", TEAM_API_ROUTES.join.server, {
        body: { inviteToken: link.token, ...PEER_MEMBER },
      });
      assert.equal(joined.status, 201, `Join returned ${joined.status}.`);
      return login(PEER_MEMBER);
    },
    () => ({ role: "member" }),
  );

  const metaSocket = await openSync(memberToken, undefined, META_CAPABILITIES);
  const ownerMetaSocket = await openSync(ownerToken, undefined, META_CAPABILITIES);
  const peerMetaSocket = await openSync(peerToken, undefined, META_CAPABILITIES);
  const legacySocket = await openSync(memberToken);
  for (const socket of [metaSocket, ownerMetaSocket, peerMetaSocket, legacySocket]) {
    await subscribeLog(socket, agentLog, 100);
    await subscribeLog(socket, channelLog, 100);
  }

  await step("meta: a turn start and a turn end send rows [], deletes [] and the new meta only", async () => {
    const threadId = agentStore.ensureThreadIdNow(visibleAgent.id);
    const setTurn = (activeTurnId: string | null) =>
      database.persistConversationChanges({
        agentId: visibleAgent.id,
        threadId,
        activeTurnId,
        changedMessages: [],
        eventType: "conversation.sync-log-e2e",
      });
    setTurn("turn-meta");
    service.emit("event", { type: "turn-started", agentId: visibleAgent.id, threadId, turnId: "turn-meta" });
    const started = await metaChange(metaSocket, agentLog, (meta) => meta.activeTurnId === "turn-meta");
    await noLogChanges(legacySocket, agentLog);
    setTurn(null);
    service.emit("event", {
      type: "turn-completed",
      agentId: visibleAgent.id,
      threadId,
      turnId: "turn-meta",
      status: "completed",
    });
    const ended = await metaChange(metaSocket, agentLog, (meta) => meta.activeTurnId === null);
    for (const message of [...started, ...ended]) {
      assert.deepEqual(message.rows, [], "A meta change sent rows.");
      assert.deepEqual(message.deletes, [], "A meta change sent deletes.");
      assert.equal(message.reset, false, "A meta change was a reset.");
    }
    await noLogChanges(legacySocket, agentLog);
    return { started: started.length, ended: ended.length };
  });

  await step("meta: a read mark changes the meta of the reader only", async () => {
    for (const [who, socket] of [
      ["owner", ownerMetaSocket],
      ["second member", peerMetaSocket],
    ] as const) {
      await socket.barrier();
      assert.ok(socket.take(changesOf(agentLog)).length > 0, `The ${who} did not get the turn meta changes.`);
    }
    await ok("POST", TEAM_API_ROUTES.agent.conversationRead(visibleAgent.id), memberToken, { throughMessageId: "u7" });
    const seen = await metaChange(
      metaSocket,
      agentLog,
      (meta) => isDynamicRecord(meta.readState) && meta.readState.throughMessageId === "u7",
    );
    assert.ok(
      seen.every((message) => message.rows.length === 0 && message.deletes.length === 0),
      "A read mark sent rows.",
    );
    await noLogChanges(ownerMetaSocket, agentLog);
    await noLogChanges(peerMetaSocket, agentLog);
    await noLogChanges(legacySocket, agentLog);
    return { messages: seen.length };
  });

  await step("meta: a channel wait refresh sends rows [] and the new channel meta", async () => {
    const store = service.channels.store;
    const revision = store.update(store.get("channel-visible")).revision;
    service.emit("event", { type: "host-turn-limits-changed" });
    const seen = await metaChange(
      metaSocket,
      channelLog,
      (meta) => isDynamicRecord(meta.channel) && meta.channel.revision === revision,
    );
    assert.ok(
      seen.every((message) => message.rows.length === 0 && message.deletes.length === 0),
      "A channel wait refresh sent rows.",
    );
    await noLogChanges(legacySocket, channelLog);
    return { revision, messages: seen.length };
  });

  await step(
    "meta: a wait change in another channel sends nothing while this channel meta stays the same",
    async () => {
      await saveChannel(ownerToken, "channel-other", [spareAgent.id]);
      await noLogChanges(metaSocket, channelLog);
      await noLogChanges(legacySocket, channelLog);
      return { channel: "channel-other" };
    },
  );

  await step("meta: two members with the same role keep their own readState after a shared row change", async () => {
    writeAgentMessages(visibleAgent.id, [message("u9", "user", 40, "Shared change.", "turn-9")]);
    const readThrough = async (who: string, socket: LogSocket): Promise<string | null> => {
      const seen = await metaChange(socket, agentLog, () => true);
      assert.ok(
        seen.some((message) => message.rows.some((row) => row.key === "u9")),
        `The ${who} did not get the new row with the meta.`,
      );
      return CONVERSATION_PAGE_META_SYNC_COLLECTION.decode(seen.at(-1)?.meta).readState?.throughMessageId ?? null;
    };
    const member = await readThrough("member", metaSocket);
    const secondMember = await readThrough("second member", peerMetaSocket);
    assert.equal(member, "u7", "The member lost its own readState.");
    assert.notEqual(secondMember, "u7", "The second member got the readState of the other member.");
    return { member, secondMember };
  });

  report.passed = true;
} catch (error) {
  if (!report.steps.some((item) => !item.passed))
    report.steps.push({ name: "run", passed: false, error: error instanceof Error ? error.message : String(error) });
  process.exitCode = 1;
} finally {
  for (const each of clients) each.dispose();
  for (const socket of sockets) socket.close();
  if (server) await Effect.runPromise(server.stop());
  if (agents) await runCauseEffect(agents.stop());
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "log-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
