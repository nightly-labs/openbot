import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { AGENT_PROVIDERS, type AgentEvent } from "@openbot/contracts/ipc";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_CAPABILITIES_HEADER,
  TEAM_PROTOCOL_V1_WEBSOCKET,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol";
import { AGENT_HIDDEN_CAPABILITY, AGENT_HIDDEN_ROUTES } from "@openbot/contracts/team-protocol/agent-hidden-v1";
import { AGENT_USAGE_LIMIT_ROUTES } from "@openbot/contracts/team-protocol/agent-usage-limit-v1";
import { AGENT_WAITS_ROUTES } from "@openbot/contracts/team-protocol/agent-waits-v1";
import {
  CONDITIONAL_READ_CAPABILITY,
  CONDITIONAL_READ_NOT_MODIFIED,
  ConditionalReadCache,
  conditionalReadEntityTag,
  conditionalReadRevisionFromEntityTag,
  SYNC_ONLY_RELOAD_CAPABILITY,
} from "@openbot/contracts/team-protocol/conditional-read-v1";
import {
  type TeamCurrentCapability,
  teamCapabilitiesForProtocol,
  teamCapabilityHeaders,
} from "@openbot/contracts/team-protocol/current";
import { PROVIDER_MODEL_SOURCE_ROUTES } from "@openbot/contracts/team-protocol/provider-model-source-v1";
import { HIDDEN_AGENTS_SYNC_COLLECTION } from "@openbot/contracts/team-protocol/sync-collections";
import { SYNC_CAPABILITY } from "@openbot/contracts/team-protocol/sync-v1";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { TEAM_PROTOCOL_V7 } from "@openbot/contracts/team-protocol/v7";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentService as AgentServiceType } from "../src/backend/agent-service";
import type { OpenBotDatabase as OpenBotDatabaseType } from "../src/backend/openbot-database";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const OUT = resolve(import.meta.dirname, "../.openbot-build/conditional-read-bwr-e2e");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const MEMBER = { username: "member-user", password: "member-password-123" };
const STEP_DEADLINE_MS = 30_000;
const SESSION_READS = 40;
const SESSION_CHANGES = [9, 23];
const EVENT_BURST = 24;
const EVENT_SPACING_MS = 40;
const FAKE_READ_MS = 15;
const SERVER_ID = "e2e-server";

const root = await mkdtemp(join(tmpdir(), "openbot-conditional-read-"));
const userData = join(root, "user-data");
const home = join(root, "home");
process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = join(root, "codex-missing");
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { SidebarLayoutStore } = await import("../src/backend/sidebar-layout-store");

plugin({
  name: "conditional-read-electron-boundary",
  setup(build) {
    class Inert {}
    build.module("electron", () => ({
      loader: "object",
      exports: {
        app: { getPath: () => tmpdir(), getVersion: () => HOST_VERSION, isPackaged: false, on: () => undefined },
        BrowserWindow: Object.assign(class extends Inert {}, { getAllWindows: () => [] }),
        MessageChannelMain: class extends Inert {},
        Notification: Object.assign(class extends Inert {}, { isSupported: () => false }),
        clipboard: {},
        dialog: {},
        ipcMain: { handle: () => undefined, removeHandler: () => undefined, on: () => undefined },
        nativeImage: {},
        net: {},
        powerMonitor: { on: () => undefined },
        safeStorage: { isEncryptionAvailable: () => false },
        screen: {},
        session: {},
        shell: { openExternal: async () => undefined },
        systemPreferences: {},
        webContents: { getAllWebContents: () => [] },
      },
    }));
  },
});

const { TeamApiServer } = await import("../src/main/team-api-server");
const { TeamStore } = await import("../src/main/team-store");
const { requestJson } = await import("../src/main/remote-server-http");
const { RemoteEventRefresh } = await import("../src/main/remote-server-event-refresh");
const { RemoteWorkflowError } = await import("../src/main/remote-service-effects");

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: {
  passed: boolean;
  unverified: string[];
  steps: Step[];
  measurements: { syncOnlyReload?: object; conditionalReads?: object; eventRefresh?: object };
} = {
  passed: false,
  unverified: [
    "The WebRTC path (ifRevision in http.request and revision in the response). This check uses direct HTTP to the real host. The WebRTC host and client use the same revision function and cache.",
    "The renderer merge of listModels() reads. The renderer needs a window, and this check has none.",
    "A host or a client of a released version. Old peers do not send or read the new fields, so this check sends requests without them.",
  ],
  steps: [],
  measurements: {},
};

async function step<T>(
  name: string,
  run: () => Promise<T>,
  summarize: (value: T) => unknown = (value) => value,
): Promise<T> {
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

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

function isRecord(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

interface Host {
  database: OpenBotDatabaseType;
  agents: AgentServiceType;
  server: InstanceType<typeof TeamApiServer>;
  team: InstanceType<typeof TeamStore>;
  port: number;
}

let host: Host | null = null;
const sockets: WebSocket[] = [];

async function startHost(): Promise<Host> {
  const database = new OpenBotDatabase(userData);
  const agentStore = new AgentStore(userData, home, database);
  const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
  const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
  const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(team.initialize());
  if (!team.getIdentity()) await runCauseEffect(team.configure("E2E Host", OWNER.username, OWNER.password));
  const agents = new AgentService({
    store: agentStore,
    mailbox,
    browser: agentBrowser,
    sidebarLayout: sidebar,
    preferredProvider: "codex",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
    timezone: () => "UTC",
  });
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  const server = new TeamApiServer({
    store: team,
    agents,
    mailbox,
    browser: teamBrowser,
    sidebarLayout: sidebar,
    appVersion: HOST_VERSION,
    hiddenAgents: agents,
  });
  const port = await Effect.runPromise(server.start());
  return { database, agents, server, team, port };
}

async function stopHost(): Promise<void> {
  if (!host) return;
  const stopping = host;
  host = null;
  await Effect.runPromise(stopping.server.stop()).catch(() => undefined);
  await runCauseEffect(stopping.agents.stop()).catch(() => undefined);
  stopping.database.close();
}

function current(): Host {
  assert.ok(host, "The host is not running.");
  return host;
}

function apiUrl(): string {
  return `http://127.0.0.1:${current().port}`;
}

const WITH_CONDITIONAL = teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10);
const WITHOUT_CONDITIONAL = WITH_CONDITIONAL.filter((capability) => capability !== CONDITIONAL_READ_CAPABILITY);

async function call(
  method: string,
  path: string,
  input: { token?: string; body?: unknown } = {},
): Promise<{ status: number; body: unknown }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V7),
    [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    [TEAM_CAPABILITIES_HEADER]: teamCapabilitiesForProtocol(TEAM_PROTOCOL_V7).join(","),
  };
  if (input.body !== undefined) headers["Content-Type"] = "application/json";
  if (input.token) headers.Authorization = `Bearer ${input.token}`;
  const response = await fetch(`${apiUrl()}${path}`, {
    method,
    headers,
    body: input.body === undefined ? null : JSON.stringify(input.body),
  });
  const body = await response.text();
  return { status: response.status, body: body ? JSON.parse(body) : null };
}

async function rawRead(
  path: string,
  token: string,
  capabilities: readonly TeamCurrentCapability[],
  ifNoneMatch?: string,
): Promise<{ status: number; etag: string | null; bytes: number; body: unknown }> {
  const response = await fetch(`${apiUrl()}${path}`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
      [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
      ...teamCapabilityHeaders(TEAM_PROTOCOL_V10, capabilities),
      ...(ifNoneMatch ? { "If-None-Match": ifNoneMatch } : {}),
    },
  });
  const bytes = new Uint8Array(await response.arrayBuffer());
  const body = bytes.byteLength ? JSON.parse(new TextDecoder().decode(bytes)) : null;
  return { status: response.status, etag: response.headers.get("etag"), bytes: bytes.byteLength, body };
}

async function login(credentials: { username: string; password: string }): Promise<string> {
  const response = await call("POST", TEAM_API_ROUTES.auth.login, { body: credentials });
  assert.equal(response.status, 200, `Sign-in returned ${response.status}.`);
  assert.ok(isRecord(response.body));
  return text(response.body.sessionToken, "session token");
}

interface EventSocket {
  socket: WebSocket;
  received: { type: string; bytes: number; value: JsonObject }[];
  send(value: unknown): void;
  until(match: (value: JsonObject) => boolean): Promise<JsonObject>;
}

async function openEvents(token: string, capabilities: string[]): Promise<EventSocket> {
  const socket = new WebSocket(`ws://127.0.0.1:${current().port}${TEAM_API_ROUTES.events}`, [
    TEAM_PROTOCOL_V1_WEBSOCKET,
    `openbot-token.${token}`,
  ]);
  sockets.push(socket);
  const received: EventSocket["received"] = [];
  const waiters = new Set<() => void>();
  socket.addEventListener("message", (event) => {
    const data = String(event.data);
    const value = JSON.parse(data);
    if (!isRecord(value)) return;
    received.push({ type: typeof value.type === "string" ? value.type : "", bytes: data.length, value });
    for (const wake of [...waiters]) wake();
  });
  await new Promise<void>((resolveOpen, reject) => {
    socket.addEventListener("open", () => resolveOpen(), { once: true });
    socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
  });
  const until = (match: (value: JsonObject) => boolean) =>
    new Promise<JsonObject>((resolveMatch, reject) => {
      let from = 0;
      const take = () => {
        const found = received.slice(from).find((entry) => match(entry.value));
        from = received.length;
        if (!found) return false;
        waiters.delete(wake);
        resolveMatch(found.value);
        return true;
      };
      const wake = () => void take();
      socket.addEventListener("close", (event) => reject(new Error(`The event socket closed: ${event.code}.`)), {
        once: true,
      });
      if (!take()) waiters.add(wake);
    });
  const events: EventSocket = { socket, received, send: (value) => socket.send(JSON.stringify(value)), until };
  const snapshot = until((value) => value.type === "runtime-snapshot");
  events.send({ type: "agent-event-scope", includeConversations: false, capabilities });
  await snapshot;
  return events;
}

async function barrier(events: EventSocket, id: string): Promise<void> {
  const reached = events.until((value) => value.type === "sync-barrier" && value.id === id);
  events.send({ type: "sync-barrier", id });
  await reached;
}

async function subscribeHidden(events: EventSocket): Promise<void> {
  const synced = events.until(
    (value) =>
      value.type === "sync-changes" && value.collection === HIDDEN_AGENTS_SYNC_COLLECTION.name && value.synced === true,
  );
  events.send({ type: "sync-subscribe", collection: HIDDEN_AGENTS_SYNC_COLLECTION.name, have: [], more: false });
  await synced;
}

interface CountedFetch {
  requests: number;
  responseBytes: number;
  statuses: Record<string, number>;
}

async function countFetches<T>(run: () => Promise<T>): Promise<{ value: T; counted: CountedFetch }> {
  const original = globalThis.fetch;
  const counted: CountedFetch = { requests: 0, responseBytes: 0, statuses: {} };
  const counting = async (...args: Parameters<typeof fetch>) => {
    const response = await original(...args);
    const bytes = (await response.clone().arrayBuffer()).byteLength;
    counted.requests += 1;
    counted.responseBytes += bytes;
    counted.statuses[String(response.status)] = (counted.statuses[String(response.status)] ?? 0) + 1;
    return response;
  };
  globalThis.fetch = Object.assign(counting, { preconnect: original.preconnect });
  try {
    return { value: await run(), counted };
  } finally {
    globalThis.fetch = original;
  }
}

function desktopRead(
  path: string,
  token: string,
  capabilities: readonly TeamCurrentCapability[],
  cache: ConditionalReadCache<TeamProtocolV2Json>,
) {
  return Effect.runPromise(
    requestJson(apiUrl(), path, (value) => value, {
      token,
      protocol: TEAM_PROTOCOL_V10,
      appVersion: HOST_VERSION,
      capabilities,
      conditionalReads: cache,
    }),
  );
}

async function session(
  token: string,
  capabilities: readonly TeamCurrentCapability[],
  change: (index: number) => Promise<void>,
): Promise<{ counted: CountedFetch; bodies: unknown[] }> {
  const cache = new ConditionalReadCache<TeamProtocolV2Json>();
  const { value: bodies, counted } = await countFetches(async () => {
    const bodies: unknown[] = [];
    for (let index = 0; index < SESSION_READS; index += 1) {
      if (SESSION_CHANGES.includes(index)) await change(index);
      bodies.push(await desktopRead(TEAM_API_ROUTES.agents.all, token, capabilities, cache));
      bodies.push(await desktopRead(TEAM_API_ROUTES.agents.status, token, capabilities, cache));
    }
    return bodies;
  });
  return { counted, bodies };
}

async function refreshBurst(paced: boolean): Promise<Record<string, number>> {
  const reads: Record<string, number> = {};
  let resolveIdle: (() => void) | null = null;
  let running = 0;
  const raw = (path: string, body: unknown): JsonObject => {
    if (path === PROVIDER_MODEL_SOURCE_ROUTES.list) return { sources: [] };
    if (path === AGENT_USAGE_LIMIT_ROUTES.list) return { usageLimits: [], usageLimitedModels: [], failedModels: [] };
    assert.equal(path, AGENT_WAITS_ROUTES.list);
    assert.ok(isRecord(body));
    return { agentId: text(body.agentId, "agent id"), waits: [] };
  };
  const refresh = new RemoteEventRefresh({
    request: (_serverId, path, decoder, init) =>
      Effect.gen(function* () {
        reads[path] = (reads[path] ?? 0) + 1;
        yield* Effect.sleep(FAKE_READ_MS);
        return decoder(raw(path, init?.body));
      }).pipe(Effect.mapError((cause) => new RemoteWorkflowError({ cause }))),
    hasServer: () => true,
    emit: () => undefined,
    hasModelSources: () => true,
    hasUsageLimits: () => true,
    hasAgentWaits: () => true,
  });
  const agentId = current().agents.listAgents()[0]?.id;
  assert.ok(agentId, "No agent for the burst.");
  const status = current().agents.getStatus();
  const burst: AgentEvent[] = [];
  for (let index = 0; index < EVENT_BURST; index += 1) {
    burst.push({ type: "status", status });
    burst.push({ type: "turn-started", agentId, threadId: "thread-1", turnId: `turn-${index}` });
  }
  const idle = new Promise<void>((done) => {
    resolveIdle = done;
  });
  const settle = () => {
    running -= 1;
    if (running === 0) resolveIdle?.();
  };
  for (const event of burst) {
    running += 1;
    void Effect.runPromise(refresh.forward(SERVER_ID, event, !paced)).finally(settle);
    if (event.type === "turn-started") await new Promise((done) => setTimeout(done, EVENT_SPACING_MS));
  }
  await idle;
  return reads;
}

try {
  host = await startHost();
  const ownerToken = await login(OWNER);

  const setup = await step("setup: an owner, a member, and one agent", async () => {
    const agent = await runCauseEffect(
      current().agents.createAgentProfile({
        name: "Night watch",
        description: "Checks the logs.",
        avatarSeed: "conditional",
        avatarHue: null,
      }),
    );
    const invite = await runCauseEffect(current().team.createInvite("member"));
    const joined = await call("POST", TEAM_API_ROUTES.join.server, { body: { inviteToken: invite.token, ...MEMBER } });
    assert.equal(joined.status, 201, `Join returned ${joined.status}.`);
    return { agentId: agent.id, memberToken: await login(MEMBER) };
  });

  await step("conditional read: 304 when unchanged, 200 with the new body after a change", async () => {
    const first = await rawRead(TEAM_API_ROUTES.agents.all, setup.memberToken, WITH_CONDITIONAL);
    assert.equal(first.status, 200);
    const revision = conditionalReadRevisionFromEntityTag(first.etag);
    assert.ok(revision, `The host sent no valid ETag: ${first.etag}.`);
    const same = await rawRead(TEAM_API_ROUTES.agents.all, setup.memberToken, WITH_CONDITIONAL, first.etag ?? "");
    assert.equal(same.status, CONDITIONAL_READ_NOT_MODIFIED);
    assert.equal(same.bytes, 0, "A 304 has a body.");
    assert.equal(same.etag, conditionalReadEntityTag(revision));
    const weak = await rawRead(TEAM_API_ROUTES.agents.all, setup.memberToken, WITH_CONDITIONAL, `W/${first.etag}`);
    assert.equal(weak.status, CONDITIONAL_READ_NOT_MODIFIED, "A weak entity tag did not match.");
    const second = await runCauseEffect(
      current().agents.createAgentProfile({
        name: "Day watch",
        description: "Reads the reports.",
        avatarSeed: "conditional-2",
        avatarHue: null,
      }),
    );
    const changed = await rawRead(TEAM_API_ROUTES.agents.all, setup.memberToken, WITH_CONDITIONAL, first.etag ?? "");
    assert.equal(changed.status, 200, "A changed list returned 304.");
    assert.notEqual(changed.etag, first.etag);
    assert.ok(Array.isArray(changed.body));
    assert.ok(
      changed.body.some((agent) => isRecord(agent) && agent.id === second.id),
      "The new body does not have the new agent.",
    );
    const cache = new ConditionalReadCache<TeamProtocolV2Json>();
    const { value: reads, counted } = await countFetches(async () => [
      await desktopRead(TEAM_API_ROUTES.agents.all, setup.memberToken, WITH_CONDITIONAL, cache),
      await desktopRead(TEAM_API_ROUTES.agents.all, setup.memberToken, WITH_CONDITIONAL, cache),
    ]);
    assert.deepEqual(counted.statuses, { "200": 1, "304": 1 }, "The desktop client did not use the 304.");
    assert.ok(isDeepStrictEqual(reads[0], reads[1]), "The desktop client gave another value for a 304.");
    if (Array.isArray(reads[1])) reads[1].length = 0;
    const again = await desktopRead(TEAM_API_ROUTES.agents.all, setup.memberToken, WITH_CONDITIONAL, cache);
    assert.ok(isDeepStrictEqual(again, reads[0]), "A change to a returned value changed the cache.");
    return {
      firstBytes: first.bytes,
      notModifiedBytes: same.bytes,
      changedStatus: changed.status,
      desktopStatuses: counted.statuses,
    };
  });

  await step("conditional read: a client without the capability always gets 200 and no ETag", async () => {
    const withCapability = await rawRead(TEAM_API_ROUTES.agents.all, setup.memberToken, WITH_CONDITIONAL);
    const tag = withCapability.etag ?? "";
    assert.ok(tag);
    const statuses: number[] = [];
    for (let index = 0; index < 3; index += 1) {
      const read = await rawRead(TEAM_API_ROUTES.agents.all, setup.memberToken, WITHOUT_CONDITIONAL, tag);
      statuses.push(read.status);
      assert.equal(read.status, 200);
      assert.equal(read.etag, null, "The host sent an ETag to a client without the capability.");
      assert.ok(isDeepStrictEqual(read.body, withCapability.body));
    }
    const ownerOld = await call("GET", TEAM_API_ROUTES.agents.all, { token: ownerToken });
    assert.equal(ownerOld.status, 200, "A protocol 7 client did not get 200.");
    return { statuses, protocol7Status: ownerOld.status };
  });

  await step("sync-only-reload: no legacy event for a sync subscriber that declares it", async () => {
    const base = ["agent-runtime-snapshots", AGENT_HIDDEN_CAPABILITY, SYNC_CAPABILITY];
    const syncOnly = await openEvents(setup.memberToken, [...base, SYNC_ONLY_RELOAD_CAPABILITY]);
    const syncLegacy = await openEvents(setup.memberToken, base);
    const declaredOnly = await openEvents(setup.memberToken, [...base, SYNC_ONLY_RELOAD_CAPABILITY]);
    const legacyOnly = await openEvents(setup.memberToken, ["agent-runtime-snapshots", AGENT_HIDDEN_CAPABILITY]);
    await subscribeHidden(syncOnly);
    await subscribeHidden(syncLegacy);
    const sockets = { syncOnly, syncLegacy, declaredOnly, legacyOnly };
    const starts = Object.fromEntries(Object.entries(sockets).map(([name, events]) => [name, events.received.length]));
    const isHiddenEvent = (value: JsonObject) => value.type === "hidden-agents-changed";
    const isHiddenSync = (value: JsonObject) =>
      value.type === "sync-changes" && value.collection === HIDDEN_AGENTS_SYNC_COLLECTION.name;
    const legacyReached = Promise.all([
      syncLegacy.until(isHiddenEvent),
      declaredOnly.until(isHiddenEvent),
      legacyOnly.until(isHiddenEvent),
    ]);
    const syncReached = Promise.all([syncOnly.until(isHiddenSync), syncLegacy.until(isHiddenSync)]);
    const hide = await call("POST", AGENT_HIDDEN_ROUTES.set, {
      token: ownerToken,
      body: { agentId: setup.agentId, hidden: true },
    });
    assert.equal(hide.status, 200, `Hide returned ${hide.status}.`);
    await legacyReached;
    await syncReached;
    await barrier(syncOnly, "after-hide");
    const counts = Object.fromEntries(
      Object.entries(sockets).map(([name, events]) => {
        const after = events.received.slice(starts[name]);
        const legacy = after.filter((entry) => entry.type === "hidden-agents-changed");
        const sync = after.filter((entry) => isHiddenSync(entry.value));
        return [
          name,
          {
            legacyEvents: legacy.length,
            legacyBytes: legacy.reduce((sum, entry) => sum + entry.bytes, 0),
            syncMessages: sync.length,
            syncBytes: sync.reduce((sum, entry) => sum + entry.bytes, 0),
          },
        ];
      }),
    );
    assert.equal(counts.syncOnly?.legacyEvents, 0, "A sync-only client got the legacy event.");
    assert.ok((counts.syncOnly?.syncMessages ?? 0) > 0, "The sync-only client did not get the sync change.");
    assert.ok((counts.syncLegacy?.legacyEvents ?? 0) > 0, "A client without the capability lost the legacy event.");
    assert.ok((counts.declaredOnly?.legacyEvents ?? 0) > 0, "A client with no subscription lost the legacy event.");
    assert.ok((counts.legacyOnly?.legacyEvents ?? 0) > 0, "A legacy client lost the legacy event.");
    report.measurements.syncOnlyReload = counts;
    return counts;
  });

  await step("measure: bytes and requests of a read session, before and after", async () => {
    let made = 0;
    const change = async () => {
      made += 1;
      await runCauseEffect(
        current().agents.createAgentProfile({
          name: `Watch ${made}`,
          description: "Session change.",
          avatarSeed: `session-${made}`,
          avatarHue: null,
        }),
      );
    };
    const before = await session(setup.memberToken, WITHOUT_CONDITIONAL, change);
    const after = await session(setup.memberToken, WITH_CONDITIONAL, change);
    assert.equal(before.counted.requests, after.counted.requests);
    assert.equal(before.counted.statuses["304"] ?? 0, 0);
    assert.ok((after.counted.statuses["304"] ?? 0) > 0);
    const saved = 1 - after.counted.responseBytes / before.counted.responseBytes;
    assert.ok(saved >= 0.5, `The conditional reads saved only ${(saved * 100).toFixed(1)}% of the bytes.`);
    const measured = {
      reads: before.counted.requests,
      changes: SESSION_CHANGES.length,
      before: before.counted,
      after: after.counted,
      savedBytesPercent: Number((saved * 100).toFixed(1)),
    };
    report.measurements.conditionalReads = measured;
    return measured;
  });

  await step("measure: event-triggered reads of a burst, before and after", async () => {
    const before = await refreshBurst(false);
    const after = await refreshBurst(true);
    const total = (reads: Record<string, number>) => Object.values(reads).reduce((sum, count) => sum + count, 0);
    for (const path of [PROVIDER_MODEL_SOURCE_ROUTES.list, AGENT_WAITS_ROUTES.list]) {
      assert.ok((after[path] ?? 0) >= 2, `${path} did not read again after the burst.`);
      assert.ok((after[path] ?? 0) < (before[path] ?? 0), `${path} did not merge the burst.`);
    }
    const saved = 1 - total(after) / total(before);
    assert.ok(saved >= 0.5, `The burst merge saved only ${(saved * 100).toFixed(1)}% of the reads.`);
    const measured = {
      events: EVENT_BURST * 2,
      spacingMs: EVENT_SPACING_MS,
      before,
      after,
      savedReadsPercent: Number((saved * 100).toFixed(1)),
    };
    report.measurements.eventRefresh = measured;
    return measured;
  });

  report.passed = true;
} finally {
  for (const socket of sockets) socket.close();
  await stopHost();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
}
