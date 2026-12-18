import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { defaultFollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import {
  type AgentEvent,
  type CentralAuthUser,
  CHANNEL_CHATS_CAPABILITY,
  type ConversationMessage,
  type ConversationPage,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_CAPABILITIES_HEADER,
  TEAM_PROTOCOL_V1_WEBSOCKET,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { encodeTeamCapabilitiesV10 } from "@openbot/contracts/team-protocol/current";
import {
  FOLLOW_UPS_CAPABILITY,
  type FollowUpsEvent,
  followUpsEvent,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import { AGENTS_SYNC_COLLECTION, CHANNELS_SYNC_COLLECTION } from "@openbot/contracts/team-protocol/sync-collections";
import {
  AGENT_MESSAGES_SYNC_LOG,
  CONVERSATION_PAGE_META_SYNC_COLLECTION,
} from "@openbot/contracts/team-protocol/sync-logs";
import {
  decodeSyncServerMessage,
  SYNC_CAPABILITY,
  type SyncClientMessage,
  type SyncServerMessage,
  syncName,
} from "@openbot/contracts/team-protocol/sync-v1";
import { TEAM_ABSENT_CAPABILITIES_HEADER, TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { WORKFLOWS_ROUTES } from "@openbot/contracts/team-protocol/workflows-v1";
import {
  requestFollowUpServer,
  requestFollowUpStatus,
  requestFollowUps,
  withFollowUpTopic,
} from "@openbot/team-client/follow-ups";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { plugin } from "bun";
import { Effect } from "effect";
import { type QueryScope, queryKeys } from "../apps/mobile/src/features/workspace/model/query-keys";
import { queryClient as client } from "../apps/mobile/src/shared/lib/query-client";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import type { AgentAccessState } from "../src/main/agent-access-store";
import { decodeCentralAuthUser } from "../src/main/central-auth-records";
import type { TeamApiAgentAccess, TeamApiBrowser } from "../src/main/team-api/dependencies";
import { TeamApiServer } from "../src/main/team-api-server";
import { TeamStore } from "../src/main/team-store";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "mobile-server-sync-e2e");
const MOBILE_SRC = join(ROOT, "apps", "mobile", "src");
const SYNC_DIR = join(MOBILE_SRC, "features", "workspace", "sync");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const SERVER = "mobile-server-sync-e2e";
const STEP_DEADLINE_MS = 30_000;
const CAPABILITIES = [CHANNEL_CHATS_CAPABILITY, FOLLOW_UPS_CAPABILITY];
const SYNC_CAPABILITIES = [...CAPABILITIES, SYNC_CAPABILITY];
const BASE_TIME = Date.UTC(2026, 11, 1, 10, 0, 0);
const BULK_MESSAGES = 100;
const LOG_LIMIT = 50;
const LOG_ROWS = 100;
const MAX_REFUSED_MESSAGES = 3;
const CACHED_COLLECTIONS: ReadonlySet<string> = new Set([AGENTS_SYNC_COLLECTION.name, CHANNELS_SYNC_COLLECTION.name]);
const require = createRequire(import.meta.url);
const storedAccount = new Map<string, string>();
const authRequests: string[] = [];

plugin({
  name: "mobile-server-sync-boundaries",
  setup(build) {
    build.onResolve({ filter: /^@\// }, ({ path }) => ({ path: require.resolve(join(MOBILE_SRC, path.slice(2))) }));
    build.module("expo-web-browser", () => ({ loader: "object", exports: { openAuthSessionAsync: unused } }));
    for (const name of ["expo-device", "expo-crypto", "expo-secure-store"])
      build.module(name, () => ({ loader: "object", exports: {} }));
    build.onLoad({ filter: /locked-keychain\.ts$/ }, () => ({
      loader: "object",
      exports: {
        getItemAsync: async (key: string) => storedAccount.get(key) ?? null,
        deleteItemAsync: async (key: string) => storedAccount.delete(key),
      },
    }));
    build.onLoad({ filter: /logged-fetch\.ts$/ }, () => ({
      loader: "object",
      exports: {
        fetch: async (_url: string, init: RequestInit) => {
          authRequests.push(init.method ?? "GET");
          return new Response(null, { status: 204 });
        },
      },
    }));
    build.onLoad({ filter: /shared[/\\]lib[/\\]text\.ts$/ }, () => ({
      loader: "object",
      exports: { currentText: () => ({ t: (key: string) => key }) },
    }));
  },
});

interface Binding<Handle> {
  current(): Handle | null;
  subscribe(listener: () => void): () => void;
  barrier(): Promise<void>;
  release(): void;
}

interface CollectionHandle {
  status(): string;
  entries(): readonly { key: string; version: string }[];
}

interface SeedEntry {
  readonly key: string;
  readonly version: string;
  readonly value: unknown;
}

interface SeedLog {
  readonly cursor: string;
  readonly olderCursor: string | null;
  readonly complete: boolean;
  readonly rows: readonly { readonly key: string; readonly order: string; readonly value: unknown }[];
  readonly references: readonly { readonly key: string; readonly value: unknown }[];
}

type ConnectionState = "connecting" | "online" | "offline";

interface MobileSync {
  bindCollection(
    serverId: string,
    spec: typeof AGENTS_SYNC_COLLECTION | typeof CHANNELS_SYNC_COLLECTION,
    options?: { param?: string | null; requires?: readonly string[] },
  ): Binding<CollectionHandle>;
  seedCollection(serverId: string, name: string, entries: readonly SeedEntry[]): void;
  seedLog(serverId: string, name: string, checkpoint: SeedLog): void;
  collectionVersions(serverId: string, names?: ReadonlySet<string> | null): ReadonlyMap<string, readonly SeedEntry[]>;
  logCheckpoints(serverId: string): ReadonlyMap<string, SeedLog>;
  noteWrite(serverId: string, method: string, path: string): void;
  settle(serverId: string, scope: "workflows" | "messages" | "channels" | "workspace"): Promise<boolean>;
  configure(serverId: string, capabilities: readonly string[], send: (message: SyncClientMessage) => void): void;
  connection(serverId: string, update: { state: ConnectionState; resync?: boolean }): void;
  transportReset(serverId: string): void;
  receive(serverId: string, value: unknown): void;
  remove(serverId: string): void;
  dispose(): void;
}

interface ConversationLogs {
  retain(serverId: string, agentId: string): () => void;
  page(serverId: string, agentId: string): ConversationPage | null | undefined;
  read(serverId: string, agentId: string): Promise<ConversationPage | null>;
}

interface ServerSyncModule {
  MobileServerSync: new (confirm: ((serverId: string) => Promise<readonly string[]>) | null) => MobileSync;
  SyncConfirmRefused: new (message?: string) => Error;
}

interface MessageLogsModule {
  createConversationLogs(
    sync: MobileSync,
    changed: (serverId: string, agentId: string, page: ConversationPage) => void,
  ): ConversationLogs;
}

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

interface Link {
  readonly sent: SyncClientMessage[];
  readonly received: SyncServerMessage[];
  refusedBarriers: number;
  refuseBarriers: boolean;
  send(message: SyncClientMessage): void;
  reconnect(before?: () => void): Promise<void>;
  close(): void;
}

interface Mark {
  sent: number;
  received: number;
}

const report: { passed: boolean; steps: Step[] } = { passed: false, steps: [] };
const wakers = new Set<() => void>();

function wake(): void {
  for (const waker of [...wakers]) waker();
}

function waitFor(ready: () => boolean): Promise<void> {
  if (ready()) return Promise.resolve();
  return new Promise<void>((resolveReady) => {
    const check = () => {
      if (!ready()) return;
      wakers.delete(check);
      resolveReady();
    };
    wakers.add(check);
  });
}

function deferred<Value>(): { promise: Promise<Value>; resolve(value: Value): void; reject(error: unknown): void } {
  let resolvePromise: (value: Value) => void = () => {};
  let rejectPromise: (error: unknown) => void = () => {};
  const promise = new Promise<Value>((resolveValue, rejectValue) => {
    resolvePromise = resolveValue;
    rejectPromise = rejectValue;
  });
  return { promise, resolve: resolvePromise, reject: rejectPromise };
}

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

const accessLevels: AgentAccessState = { revision: 0, everyone: {}, roles: [] };
const agentAccess: TeamApiAgentAccess = {
  get: () => accessLevels,
  levels: () => accessLevels,
  subscribe: () => () => {},
  set: () => Effect.die(new Error("Not used by this check.")),
  copyAgent: () => Effect.die(new Error("Not used by this check.")),
};

const { MobileServerSync, SyncConfirmRefused }: ServerSyncModule = await import(
  pathToFileURL(join(SYNC_DIR, "server-sync.ts")).href
);
const { createConversationLogs }: MessageLogsModule = await import(
  pathToFileURL(join(SYNC_DIR, "message-logs.ts")).href
);

const root = await mkdtemp(join(tmpdir(), "openbot-mobile-server-sync-"));
const userData = join(root, "user-data");
const database = new OpenBotDatabase(userData);
const agentStore = new AgentStore(userData, join(root, "home"), database);
const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
const links: Link[] = [];
const syncs: MobileSync[] = [];
let server: TeamApiServer | null = null;
let agents: AgentService | null = null;
let port = 0;

async function openSocket(token: string): Promise<WebSocket> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
    TEAM_PROTOCOL_V1_WEBSOCKET,
    `openbot-token.${token}`,
  ]);
  await new Promise<void>((resolveOpen, reject) => {
    socket.addEventListener("open", () => resolveOpen(), { once: true });
    socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
  });
  socket.send(
    JSON.stringify({ type: "agent-event-scope", includeConversations: false, capabilities: SYNC_CAPABILITIES }),
  );
  return socket;
}

async function openLink(token: string, target: MobileSync): Promise<Link> {
  const sent: SyncClientMessage[] = [];
  const received: SyncServerMessage[] = [];
  let active: WebSocket | null = null;
  const attach = (socket: WebSocket) => {
    active = socket;
    socket.addEventListener("message", (event) => {
      if (socket !== active) return;
      const value = JSON.parse(String(event.data));
      if (!isDynamicRecord(value) || typeof value.type !== "string" || !value.type.startsWith("sync-")) return;
      const decoded = decodeSyncServerMessage(value);
      if (decoded) received.push(decoded);
      target.receive(SERVER, value);
      wake();
    });
  };
  attach(await openSocket(token));
  const link: Link = {
    sent,
    received,
    refusedBarriers: 0,
    refuseBarriers: false,
    send(message) {
      const socket = active;
      if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error("The event socket is not open.");
      if (link.refuseBarriers && message.type === "sync-barrier") {
        link.refusedBarriers += 1;
        throw new Error("The barrier was not sent.");
      }
      sent.push(message);
      socket.send(JSON.stringify(message));
      wake();
    },
    async reconnect(before) {
      const old = active;
      active = null;
      old?.close();
      target.connection(SERVER, { state: "offline" });
      before?.();
      attach(await openSocket(token));
      target.connection(SERVER, { state: "online" });
    },
    close() {
      const old = active;
      active = null;
      old?.close();
    },
  };
  links.push(link);
  return link;
}

function mark(link: Link): Mark {
  return { sent: link.sent.length, received: link.received.length };
}

function subscribesSince(link: Link, from: Mark): SyncClientMessage[] {
  return link.sent
    .slice(from.sent)
    .filter((message) => message.type === "sync-subscribe" || message.type === "sync-log-subscribe");
}

function logSubscribesSince(link: Link, from: Mark, log: string) {
  return link.sent
    .slice(from.sent)
    .flatMap((message) => (message.type === "sync-log-subscribe" && message.log === log ? [message] : []));
}

function collectionSubscribesSince(link: Link, from: Mark, collection: string) {
  return link.sent
    .slice(from.sent)
    .flatMap((message) => (message.type === "sync-subscribe" && message.collection === collection ? [message] : []));
}

function barriersSince(link: Link, from: Mark): number {
  return link.sent.slice(from.sent).filter((message) => message.type === "sync-barrier").length;
}

function logSyncedSince(link: Link, from: Mark, log: string): boolean {
  return link.received
    .slice(from.received)
    .some((message) => message.type === "sync-log-changes" && message.log === log && message.synced);
}

function unavailableSince(link: Link, from: Mark, name: string): boolean {
  return link.received
    .slice(from.received)
    .some((message) => message.type === "sync-unavailable" && message.collection === name);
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

async function login(): Promise<string> {
  const response = await call("POST", TEAM_API_ROUTES.auth.login, { body: OWNER });
  assert.equal(response.status, 200, `Sign-in returned ${response.status}.`);
  return text(record(response.body, "login").sessionToken, "session token");
}

async function httpMessageIds(token: string, agentId: string, limit: number): Promise<string[]> {
  const response = await call("GET", `${TEAM_API_ROUTES.agent.conversationPage(agentId)}?limit=${limit}`, { token });
  assert.equal(response.status, 200, `The conversation page returned ${response.status}.`);
  const messages = record(response.body, "conversation page").messages;
  assert.ok(Array.isArray(messages), "The conversation page has no messages.");
  return messages.map((item: unknown) => text(record(item, "message").id, "message id"));
}

function pageIds(page: ConversationPage | null | undefined): string[] {
  assert.ok(page, "The conversation page is not ready.");
  return page.messages.map((item) => item.id);
}

function message(id: string, second: number, body: string): ConversationMessage {
  return {
    id,
    author: "user",
    text: body,
    createdAt: new Date(BASE_TIME + second * 1000).toISOString(),
    status: "completed",
    reactions: [],
    reaction: null,
  };
}

function haveOf(entries: readonly { key: string; version: string }[]): string[] {
  return entries.map((entry) => `${entry.key}@${entry.version}`).sort();
}

function versionsOf(collections: ReadonlyMap<string, readonly SeedEntry[]>): string {
  return [...collections]
    .map(([name, entries]) => `${name}=${haveOf(entries).join(",")}`)
    .sort()
    .join("\n");
}

try {
  await step("Unknown follow-up settings cannot sign a member out or revoke the saved session", async () => {
    const { readMobileSession }: { readMobileSession: () => Promise<{ user: CentralAuthUser } | null> } = await import(
      pathToFileURL(join(MOBILE_SRC, "features/auth/api/mobile-auth.ts")).href
    );
    const key = "openbot.mobile.session.v1";
    const profile = { id: "member", email: "member@example.test", name: null, avatarUrl: null };
    const write = (user: unknown) =>
      storedAccount.set(
        key,
        JSON.stringify({ apiUrl: "https://account.example.test", sessionToken: "test-session", signIn: "email", user }),
      );
    const preferences = { ...defaultFollowUpPreferences("UTC"), revision: 3, enabled: false };
    for (const followUpPreferences of [
      { ...preferences, timezone: "Future/City" },
      { ...preferences, topics: ["waiting", "future"] },
      { ...preferences, future: true },
      preferences,
    ]) {
      const user = { ...profile, followUpPreferences };
      write(user);
      const session = await readMobileSession();
      assert.equal(session?.user.id, profile.id);
      assert.ok(storedAccount.has(key));
      const expected = followUpPreferences === preferences ? preferences : null;
      assert.deepEqual(session?.user.followUpPreferences, expected);
      assert.deepEqual(decodeCentralAuthUser(user).followUpPreferences, expected);
    }
    assert.deepEqual(authRequests, []);
    write({ ...profile, id: null });
    assert.equal(await readMobileSession(), null);
    assert.equal(storedAccount.has(key), false);
    assert.deepEqual(authRequests, ["DELETE"]);
    return { supported: true, ignoredUnsupported: 3, invalidIdentityRevoked: true };
  });
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  await runCauseEffect(team.initialize());
  await runCauseEffect(team.configure("Mobile Sync Host", OWNER.username, OWNER.password));
  const agent = await runCauseEffect(
    agentStore.createAgent({ name: "Visible", description: "", avatarSeed: "visible", avatarHue: null }),
  );
  const service = new AgentService({
    store: agentStore,
    mailbox,
    browser: agentBrowser,
    sidebarLayout: sidebar,
    followUpSources: {
      active: () => true,
      canChat: (_member, id) => id === agent.id,
      canUseConnectors: () => false,
      mailboxes: () => [],
      githubAvailable: () => false,
      readMail: unused,
      readPull: unused,
    },
  });
  agents = service;
  server = new TeamApiServer({
    store: team,
    agents: service,
    mailbox,
    browser: teamBrowser,
    sidebarLayout: sidebar,
    appVersion: HOST_VERSION,
    createInvite: unused,
    agentAccess,
    channels: service.channels,
    hiddenAgents: service,
  });
  port = await Effect.runPromise(server.start());
  const token = await login();
  await step("Personal follow-ups only refresh the matching account and server on the phone", async () => {
    const {
      syncEventQueries,
    }: {
      syncEventQueries: (queryClient: typeof client, scope: QueryScope, serverId: string, event: AgentEvent) => void;
    } = await import(pathToFileURL(join(MOBILE_SRC, "features/workspace/model/team-events.ts")).href);
    const scope: QueryScope = ["http://localhost", "member", 1];
    const otherScope: QueryScope = [scope[0], "other", 2];
    const keys = (account: QueryScope, id: string) => [...queryKeys.followUpsReady(account, id), 0];
    const request: TeamApiRequest = async (method, path, decode, body) => {
      const response = await call(method, path, { token, body });
      assert.equal(response.status, 200);
      return decode(response.body);
    };
    const socket = await openSocket(token);
    const changed = deferred<FollowUpsEvent>();
    try {
      socket.addEventListener("message", (message) => {
        const event = followUpsEvent(JSON.parse(String(message.data)));
        if (event) changed.resolve(event);
      });
      const selection = await requestFollowUpServer(request);
      const old = await requestFollowUps(request);
      assert.deepEqual(selection, { revision: old.revision, included: true, preferences: null });
      assert.equal(old.settings.enabled, true);
      for (const [account, id] of [
        [scope, SERVER],
        [scope, "inactive"],
        [otherScope, SERVER],
      ] as const) {
        client.setQueryData(keys(account, id), true);
        client.setQueryData(queryKeys.followUps(account, id), old);
        client.setQueryData(queryKeys.followUpServer(account, id), selection);
      }
      const preferences = { ...defaultFollowUpPreferences("Europe/Paris"), revision: 1, enabled: false };
      assert.equal(await requestFollowUpStatus(request, preferences), false);
      const event = await changed.promise;
      assert.deepEqual(event, { type: "follow-ups-changed", alert: false, ready: false });
      const updating = [...queryKeys.followUpsReady(scope, SERVER), 1];
      const unavailable = [...queryKeys.followUpsReady(scope, SERVER), 2];
      const applied = deferred<boolean>();
      const saved = client.fetchQuery({ queryKey: updating, queryFn: () => applied.promise, retry: false });
      await assert.rejects(
        client.fetchQuery({
          queryKey: unavailable,
          queryFn: async () => {
            throw new Error("Offline");
          },
          retry: false,
        }),
        /Offline/,
      );
      syncEventQueries(client, scope, SERVER, event);
      assert.equal(client.getQueryState(unavailable)?.status, "error");
      assert.equal(client.getQueryState(updating)?.fetchStatus, "fetching");
      applied.resolve(await requestFollowUpStatus(request, preferences));
      assert.equal(await saved, false);
      assert.equal(
        await client.fetchQuery({
          queryKey: unavailable,
          queryFn: () => requestFollowUpStatus(request, preferences),
          retry: false,
        }),
        false,
      );
      assert.equal(client.getQueryState(unavailable)?.status, "success");
      assert.equal(client.getQueryData(keys(scope, SERVER)), false);
      assert.equal(client.getQueryState(queryKeys.followUps(scope, SERVER))?.isInvalidated, true);
      assert.equal(client.getQueryState(queryKeys.followUpServer(scope, SERVER))?.isInvalidated, true);
      syncEventQueries(client, scope, SERVER, { type: "agent-access-changed", revision: 1 });
      assert.equal(client.getQueryData(queryKeys.followUps(scope, SERVER)), undefined);
      assert.equal(client.getQueryData(queryKeys.followUpServer(scope, SERVER)), undefined);
      assert.equal(client.getQueryData(keys(scope, SERVER)), undefined);
      for (const [account, id] of [
        [scope, "inactive"],
        [otherScope, SERVER],
      ] as const) {
        assert.equal(client.getQueryData(keys(account, id)), true);
        assert.equal(client.getQueryState(queryKeys.followUps(account, id))?.isInvalidated, false);
        assert.equal(client.getQueryState(queryKeys.followUpServer(account, id))?.isInvalidated, false);
      }
      const latest = await requestFollowUps(request);
      assert.deepEqual(latest.preferences, preferences);
      assert.equal(latest.settings.enabled, false);
      const single = { ...withFollowUpTopic(preferences, "goal", true), revision: 2 };
      await requestFollowUpStatus(request, single);
      await requestFollowUpStatus(request, preferences);
      const resumed = await requestFollowUps(request);
      assert.deepEqual(resumed.settings.topics, ["goal"]);
      assert.equal(resumed.settings.enabled, true);
      const paused = { ...withFollowUpTopic(single, "goal", false), revision: 3 };
      await requestFollowUpStatus(request, paused);
      const last = await requestFollowUps(request);
      assert.equal(last.settings.enabled, false);
      assert.deepEqual(last.settings.topics, ["goal"]);
      await requestFollowUpStatus(request, { ...paused, revision: 4, enabled: true });
      const final = await requestFollowUps(request);
      assert.equal(final.settings.enabled, true);
      assert.deepEqual(final.settings.topics, ["goal"]);
      const excluded = await requestFollowUpServer(request, { revision: final.revision, included: false });
      assert.equal(excluded.included, false);
      assert.equal((await requestFollowUps(request)).settings.enabled, false);
      assert.equal(
        (await requestFollowUpServer(request, { revision: excluded.revision, included: true })).included,
        true,
      );
      assert.deepEqual((await requestFollowUps(request)).settings, final.settings);
      return { ready: event.ready, privateEvent: true, changedServers: 1, selectionRestored: true };
    } finally {
      socket.close();
      client.clear();
    }
  });

  const writeAgentMessages = (changedMessages: ConversationMessage[]) => {
    const threadId = agentStore.ensureThreadIdNow(agent.id);
    database.persistConversationChanges({
      agentId: agent.id,
      threadId,
      activeTurnId: null,
      changedMessages,
      eventType: "conversation.mobile-server-sync-e2e",
    });
    service.emit("event", {
      type: "conversation-invalidated",
      agentId: agent.id,
      revision: database.readConversationRevision(agent.id, threadId),
    });
  };
  writeAgentMessages(Array.from({ length: 6 }, (_, index) => message(`m${index}`, index, `Message ${index}.`)));

  const agentsName = syncName(AGENTS_SYNC_COLLECTION.name, null);
  const agentLog = syncName(AGENT_MESSAGES_SYNC_LOG.name, agent.id);
  let confirmCalls = 0;
  let nextConfirm: (() => Promise<readonly string[]>) | null = null;
  const confirm = (serverId: string): Promise<readonly string[]> => {
    assert.equal(serverId, SERVER);
    confirmCalls += 1;
    const next = nextConfirm;
    nextConfirm = null;
    wake();
    return next ? next() : Promise.resolve(SYNC_CAPABILITIES);
  };
  const changedPages: ConversationPage[] = [];
  const onPage = (_serverId: string, _agentId: string, page: ConversationPage) => {
    changedPages.push(page);
    wake();
  };

  const mobile = new MobileServerSync(confirm);
  syncs.push(mobile);
  const link = await openLink(token, mobile);
  const agentsBinding = mobile.bindCollection(SERVER, AGENTS_SYNC_COLLECTION);
  agentsBinding.subscribe(wake);
  const channelsBinding = mobile.bindCollection(SERVER, CHANNELS_SYNC_COLLECTION, {
    requires: [CHANNEL_CHATS_CAPABILITY],
  });
  channelsBinding.subscribe(wake);
  const logs = createConversationLogs(mobile, onPage);
  const releaseLog = logs.retain(SERVER, agent.id);
  const agentsSynced = () => agentsBinding.current()?.status() === "synced";
  const pageReady = () => logs.page(SERVER, agent.id) !== undefined;

  await step("configure: the agents collection and the agent log sync from the host", async () => {
    assert.equal(agentsBinding.current(), null, "A binding has a handle before configure.");
    mobile.configure(SERVER, SYNC_CAPABILITIES, (value) => link.send(value));
    await waitFor(() => agentsSynced() && pageReady());
    assert.deepEqual(pageIds(logs.page(SERVER, agent.id)), await httpMessageIds(token, agent.id, LOG_LIMIT));
    return { agents: agentsBinding.current()?.entries().length, messages: pageIds(logs.page(SERVER, agent.id)) };
  });

  await step(
    `refused messages: each of ${MAX_REFUSED_MESSAGES} refused messages resubscribes; the next one does not until a reconnect`,
    async () => {
      const resubscribed: number[] = [];
      for (let index = 0; index < MAX_REFUSED_MESSAGES; index += 1) {
        const before = mark(link);
        mobile.receive(SERVER, { type: "sync-changes", collection: agentsName });
        const subscribes = subscribesSince(link, before);
        assert.ok(subscribes.length > 0, `Refused message ${index + 1} did not resubscribe.`);
        const log = logSubscribesSince(link, before, agentLog)[0];
        assert.ok(log?.after, `Refused message ${index + 1} resubscribed the log without its cursor.`);
        resubscribed.push(subscribes.length);
        await waitFor(() => logSyncedSince(link, before, agentLog) && agentsSynced());
      }
      const bounded = mark(link);
      mobile.receive(SERVER, { type: "sync-changes", collection: agentsName });
      assert.deepEqual(subscribesSince(link, bounded), [], "A refused message past the bound resubscribed.");
      const reconnect = mark(link);
      await link.reconnect();
      assert.ok(subscribesSince(link, reconnect).length > 0, "The reconnect did not resubscribe.");
      await waitFor(() => logSyncedSince(link, reconnect, agentLog) && agentsSynced());
      const reset = mark(link);
      mobile.receive(SERVER, { type: "sync-changes", collection: agentsName });
      assert.ok(subscribesSince(link, reset).length > 0, "The reconnect did not reset the refused count.");
      await waitFor(() => logSyncedSince(link, reset, agentLog) && agentsSynced());
      return { resubscribed, afterBound: 0 };
    },
  );

  await step(
    "fast reconnect: the client resubscribes before the confirm ends; the same capabilities keep the handles",
    async () => {
      const confirmed = deferred<readonly string[]>();
      const agentsHandle = agentsBinding.current();
      const channelsHandle = channelsBinding.current();
      assert.ok(agentsHandle && channelsHandle, "The handles are missing before the reconnect.");
      const before = mark(link);
      const calls = confirmCalls;
      await link.reconnect(() => {
        nextConfirm = () => confirmed.promise;
      });
      assert.equal(confirmCalls, calls + 1, "The reconnect did not confirm in the background.");
      const log = logSubscribesSince(link, before, agentLog);
      assert.equal(log.length, 1, "The log did not resubscribe before the confirm ended.");
      assert.ok(log[0]?.after, "The fast resubscribe has no cursor.");
      assert.ok(collectionSubscribesSince(link, before, agentsName).length > 0, "The agents did not resubscribe.");
      await waitFor(() => logSyncedSince(link, before, agentLog) && agentsSynced());
      confirmed.resolve([...SYNC_CAPABILITIES].reverse());
      const afterConfirm = mark(link);
      await agentsBinding.barrier();
      assert.equal(agentsBinding.current(), agentsHandle, "The same capabilities replaced the agents handle.");
      assert.equal(channelsBinding.current(), channelsHandle, "The same capabilities replaced the channels handle.");
      assert.deepEqual(subscribesSince(link, afterConfirm), [], "The same capabilities resubscribed again.");
      return { subscribesBeforeConfirm: subscribesSince(link, before).length };
    },
  );

  await step("fast reconnect: changed capabilities configure again", async () => {
    const before = mark(link);
    await link.reconnect(() => {
      nextConfirm = () => Promise.resolve([SYNC_CAPABILITY]);
    });
    await waitFor(() => channelsBinding.current() === null);
    assert.ok(agentsBinding.current(), "The agents handle went away with the channel capability.");
    const restored = mark(link);
    await link.reconnect(() => {
      nextConfirm = () => Promise.resolve(SYNC_CAPABILITIES);
    });
    await waitFor(() => channelsBinding.current()?.status() === "synced");
    assert.ok(
      collectionSubscribesSince(link, restored, CHANNELS_SYNC_COLLECTION.name).length > 0,
      "The channels did not subscribe again.",
    );
    await waitFor(() => pageReady());
    return { subscribes: subscribesSince(link, before).length };
  });

  await step("confirm refused: the client closes and keeps the log checkpoint for the next configure", async () => {
    await waitFor(pageReady);
    await link.reconnect(() => {
      nextConfirm = () => Promise.reject(new SyncConfirmRefused("update required"));
    });
    await waitFor(() => agentsBinding.current() === null);
    assert.equal(logs.page(SERVER, agent.id), undefined, "The page stays after the client closed.");
    const checkpoint = mobile.logCheckpoints(SERVER).get(agentLog);
    assert.ok(checkpoint, "The closed client lost the log checkpoint.");
    const before = mark(link);
    mobile.configure(SERVER, SYNC_CAPABILITIES, (value) => link.send(value));
    const log = logSubscribesSince(link, before, agentLog);
    assert.equal(log[0]?.after, checkpoint.cursor, "The next client did not resume after the saved cursor.");
    await waitFor(() => agentsSynced() && pageReady());
    assert.deepEqual(pageIds(logs.page(SERVER, agent.id)), await httpMessageIds(token, agent.id, LOG_LIMIT));
    return { cursor: checkpoint.cursor, rows: checkpoint.rows.length };
  });

  await step("confirm refused: a later reconnect whose confirm succeeds starts sync again", async () => {
    await link.reconnect(() => {
      nextConfirm = () => Promise.reject(new SyncConfirmRefused("safe mode"));
    });
    await waitFor(() => agentsBinding.current() === null);
    const checkpoint = mobile.logCheckpoints(SERVER).get(agentLog);
    assert.ok(checkpoint, "The closed client lost the log checkpoint.");
    const calls = confirmCalls;
    const before = mark(link);
    await link.reconnect();
    assert.equal(confirmCalls, calls + 1, "The reconnect after the refusal did not confirm again.");
    await waitFor(() => logSyncedSince(link, before, agentLog) && agentsSynced() && pageReady());
    assert.equal(
      logSubscribesSince(link, before, agentLog)[0]?.after,
      checkpoint.cursor,
      "The restarted client did not resume after the saved cursor.",
    );
    assert.deepEqual(pageIds(logs.page(SERVER, agent.id)), await httpMessageIds(token, agent.id, LOG_LIMIT));
    return { cursor: checkpoint.cursor, subscribes: subscribesSince(link, before).length };
  });

  await step(
    "cache snapshot: a change in a collection that the cache does not save keeps the saved versions",
    async () => {
      const pageMeta = syncName(CONVERSATION_PAGE_META_SYNC_COLLECTION.name, agent.id);
      const metaVersions = () => haveOf(mobile.collectionVersions(SERVER).get(pageMeta) ?? []).join(",");
      const cached = () => versionsOf(mobile.collectionVersions(SERVER, CACHED_COLLECTIONS));
      assert.ok(metaVersions(), "The page meta collection has no versions.");
      assert.deepEqual(
        [...mobile.collectionVersions(SERVER, CACHED_COLLECTIONS).keys()].sort(),
        [...CACHED_COLLECTIONS].sort(),
        "The cache snapshot does not hold exactly the saved collections.",
      );
      const savedMeta = metaVersions();
      const saved = cached();
      writeAgentMessages([message("unrelated", 60, "A change outside the saved collections.")]);
      await waitFor(() => metaVersions() !== savedMeta);
      assert.equal(cached(), saved, "A page meta change changed the cache snapshot.");
      return { pageMeta, collections: [...CACHED_COLLECTIONS] };
    },
  );

  await step("transport reset: the client confirms before it resubscribes", async () => {
    const confirmed = deferred<readonly string[]>();
    const before = mark(link);
    mobile.transportReset(SERVER);
    await link.reconnect(() => {
      nextConfirm = () => confirmed.promise;
    });
    assert.deepEqual(subscribesSince(link, before), [], "The client resubscribed before the confirm ended.");
    confirmed.resolve(SYNC_CAPABILITIES);
    await waitFor(() => logSyncedSince(link, before, agentLog) && agentsSynced() && pageReady());
    return { subscribes: subscribesSince(link, before).length };
  });

  await step("scoped settle: a write waits for one barrier only in the scopes that it changes", async () => {
    const before = mark(link);
    mobile.noteWrite(SERVER, "POST", CHANNEL_ROUTES.read);
    mobile.noteWrite(SERVER, "GET", TEAM_API_ROUTES.agent.conversationPage(agent.id));
    for (const scope of ["workflows", "messages", "channels", "workspace"] as const) await mobile.settle(SERVER, scope);
    assert.equal(barriersSince(link, before), 0, "A read made a barrier.");
    mobile.noteWrite(SERVER, "POST", WORKFLOWS_ROUTES.create);
    await mobile.settle(SERVER, "messages");
    await mobile.settle(SERVER, "channels");
    assert.equal(barriersSince(link, before), 0, "A workflows write made a barrier for another scope.");
    await mobile.settle(SERVER, "workflows");
    await mobile.settle(SERVER, "workflows");
    assert.equal(barriersSince(link, before), 1, "A workflows write did not make exactly one barrier.");
    writeAgentMessages([message("written", 50, "Written before the read.")]);
    mobile.noteWrite(SERVER, "POST", TEAM_API_ROUTES.agent.messages(agent.id));
    const page = await logs.read(SERVER, agent.id);
    assert.equal(barriersSince(link, before), 2, "An agent write did not make one barrier for the read.");
    assert.ok(pageIds(page).includes("written"), "The read after the barrier does not show the write.");
    for (const scope of ["workflows", "channels", "workspace"] as const) await mobile.settle(SERVER, scope);
    assert.equal(barriersSince(link, before), 2, "One barrier did not settle every scope.");
    return { barriers: barriersSince(link, before) };
  });

  await step(
    "failed barrier: the read falls back to HTTP and the write stays pending until a later barrier answers",
    async () => {
      const before = mark(link);
      writeAgentMessages([message("barrier-pending", 80, "Written before a failed barrier.")]);
      mobile.noteWrite(SERVER, "POST", TEAM_API_ROUTES.agent.messages(agent.id));
      link.refuseBarriers = true;
      try {
        assert.equal(await logs.read(SERVER, agent.id), null, "A read after a failed barrier did not use HTTP.");
        assert.equal(await mobile.settle(SERVER, "messages"), false, "A failed barrier settled the write.");
        assert.equal(link.refusedBarriers, 2, "The pending write did not try a new barrier for each read.");
      } finally {
        link.refuseBarriers = false;
      }
      assert.equal(barriersSince(link, before), 0, "A refused barrier reached the host.");
      const page = await logs.read(SERVER, agent.id);
      assert.equal(barriersSince(link, before), 1, "The read after the failure did not send one barrier.");
      assert.ok(pageIds(page).includes("barrier-pending"), "The read after the barrier does not show the write.");
      assert.equal(await mobile.settle(SERVER, "messages"), true, "The answered barrier did not settle the write.");
      assert.equal(barriersSince(link, before), 1, "A settled write sent another barrier.");
      return { refusedBarriers: link.refusedBarriers, barriers: barriersSince(link, before) };
    },
  );

  await step(
    `bounded log: more than ${LOG_ROWS} rows open a new window, and the page stays readable until it syncs`,
    async () => {
      let missing = 0;
      const watch = () => {
        if (logs.page(SERVER, agent.id) === undefined) missing += 1;
      };
      wakers.add(watch);
      const before = mark(link);
      try {
        writeAgentMessages(
          Array.from({ length: BULK_MESSAGES }, (_, index) =>
            message(`bulk-${index}`, 100 + index, `Bulk message ${index}.`),
          ),
        );
        await waitFor(() => logSubscribesSince(link, before, agentLog).length > 0);
        const reopened = logSubscribesSince(link, before, agentLog)[0];
        assert.equal(reopened?.after, null, "The reopened log resumed after a cursor.");
        assert.equal(reopened?.limit, LOG_LIMIT, "The reopened log has a different limit.");
        const reopenedAt = mark(link);
        await waitFor(
          () => logSyncedSince(link, reopenedAt, agentLog) && pageIds(changedPages.at(-1)).length <= LOG_ROWS,
        );
      } finally {
        wakers.delete(watch);
      }
      assert.equal(missing, 0, "The page went away while the log reopened.");
      const ids = pageIds(logs.page(SERVER, agent.id));
      assert.deepEqual(ids, await httpMessageIds(token, agent.id, LOG_LIMIT));
      assert.ok(mobile.logCheckpoints(SERVER).get(agentLog)?.rows.length === LOG_LIMIT, "The checkpoint is too large.");
      return { messages: ids.length, newest: ids.at(-1) };
    },
  );

  await step("unknown agent: the page stays undefined when the host has no log", async () => {
    const before = mark(link);
    const release = logs.retain(SERVER, "missing-agent");
    await waitFor(() => unavailableSince(link, before, syncName(AGENT_MESSAGES_SYNC_LOG.name, "missing-agent")));
    assert.equal(logs.page(SERVER, "missing-agent"), undefined);
    release();
    return { unavailable: true };
  });

  await step("cold start: a new MobileServerSync resumes from the saved versions and checkpoint", async () => {
    const versions = mobile.collectionVersions(SERVER).get(agentsName);
    const checkpoint = mobile.logCheckpoints(SERVER).get(agentLog);
    assert.ok(versions?.length && checkpoint, "The first client has no versions or checkpoint to save.");
    const cold = new MobileServerSync(confirm);
    syncs.push(cold);
    cold.seedCollection(SERVER, agentsName, versions);
    cold.seedLog(SERVER, agentLog, checkpoint);
    const coldLink = await openLink(token, cold);
    const coldAgents = cold.bindCollection(SERVER, AGENTS_SYNC_COLLECTION);
    coldAgents.subscribe(wake);
    const coldLogs = createConversationLogs(cold, onPage);
    const releaseCold = coldLogs.retain(SERVER, agent.id);
    const before = mark(coldLink);
    cold.configure(SERVER, SYNC_CAPABILITIES, (value) => coldLink.send(value));
    const have = collectionSubscribesSince(coldLink, before, agentsName).flatMap((item) =>
      item.have.map(([key, version]) => ({ key, version })),
    );
    assert.deepEqual(haveOf(have), haveOf(versions), "The cold client did not send the saved versions.");
    assert.equal(
      logSubscribesSince(coldLink, before, agentLog)[0]?.after,
      checkpoint.cursor,
      "The cold client did not resume after the saved cursor.",
    );
    assert.ok(
      ["idle", "syncing"].includes(coldAgents.current()?.status() ?? ""),
      "The cold client marked the seed as synced before the host answered.",
    );
    assert.equal(coldAgents.current()?.entries().length, versions.length, "The cold client did not show the seed.");
    await waitFor(() => coldAgents.current()?.status() === "synced" && coldLogs.page(SERVER, agent.id) !== undefined);
    assert.deepEqual(pageIds(coldLogs.page(SERVER, agent.id)), await httpMessageIds(token, agent.id, LOG_LIMIT));
    releaseCold();
    coldAgents.release();
    cold.remove(SERVER);
    assert.equal(cold.logCheckpoints(SERVER).size, 0, "Server removal kept a log checkpoint.");
    assert.equal(cold.collectionVersions(SERVER).size, 0, "Server removal kept collection versions.");
    return { versions: versions.length, cursor: checkpoint.cursor };
  });

  await step("remove: server removal deletes the versions and checkpoints of a bound server", async () => {
    assert.ok(mobile.logCheckpoints(SERVER).size > 0, "The bound server has no checkpoint before removal.");
    mobile.remove(SERVER);
    assert.equal(mobile.logCheckpoints(SERVER).size, 0, "Server removal kept a log checkpoint.");
    assert.equal(mobile.collectionVersions(SERVER).size, 0, "Server removal kept collection versions.");
    releaseLog();
    agentsBinding.release();
    channelsBinding.release();
    return { removed: true };
  });

  report.passed = true;
} catch (error) {
  if (!report.steps.some((item) => !item.passed))
    report.steps.push({ name: "run", passed: false, error: error instanceof Error ? error.message : String(error) });
  process.exitCode = 1;
} finally {
  for (const sync of syncs) sync.dispose();
  for (const link of links) link.close();
  if (server) await Effect.runPromise(server.stop());
  if (agents) await runCauseEffect(agents.stop());
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
