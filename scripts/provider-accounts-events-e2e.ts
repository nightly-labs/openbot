import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentEvent, AgentProviderStatus, AgentStatus } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_PROTOCOL_V1_WEBSOCKET,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol";
import { CHAT_COLORS_CAPABILITY } from "@openbot/contracts/team-protocol/chat-colors-v1";
import {
  decodeTeamProtocolSupportExpanded,
  teamCapabilitiesForProtocol,
  teamCapabilityHeaders,
} from "@openbot/contracts/team-protocol/current";
import { LIBRARY_FOLDERS_EVENTS_CAPABILITY } from "@openbot/contracts/team-protocol/library-folders-events-v1";
import { LIVE_VOICE_ACCOUNT_ROUTES } from "@openbot/contracts/team-protocol/live-voice-account-v1";
import { PROVIDER_ACCOUNT_MODELS_ROUTES } from "@openbot/contracts/team-protocol/provider-account-models-v1";
import { PROVIDER_ACCOUNT_POOL_STRATEGY_ROUTES } from "@openbot/contracts/team-protocol/provider-account-pool-strategy-v1";
import { PROVIDER_ACCOUNT_POOL_ROUTES } from "@openbot/contracts/team-protocol/provider-account-pool-v1";
import {
  type HostProviderAccountParts,
  mergeHostProviderAccountParts,
  PROVIDER_ACCOUNTS_EVENTS_CAPABILITY,
  type ProviderAccountsPart,
  type ProviderAccountsReload,
  providerAccountsEvent,
} from "@openbot/contracts/team-protocol/provider-accounts-events-v1";
import { PROVIDER_ACCOUNTS_ROUTES } from "@openbot/contracts/team-protocol/provider-accounts-v1";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { loadProviderAccountParts, providerAccountPartLoaders } from "@openbot/team-client/team-admin-requests";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";
import { ProviderAccountsHost } from "../src/main/provider-accounts-host";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-accounts-events-e2e");
const HOST_VERSION = "0.0.0-e2e";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const MEMBER = { username: "member-user", password: "member-password-123" };
const STEP_DEADLINE_MS = 60_000;
const WAIT_DEADLINE_MS = 10_000;
const SECOND_ACCOUNT = "a0000000000000002";
const THIRD_ACCOUNT = "a0000000000000003";

plugin({
  name: "provider-accounts-events-electron-boundary",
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

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; unverified: string[]; steps: Step[] } = {
  passed: false,
  unverified: [
    "The provider rows come from a test status over the real AgentService. A real provider CLI does not run, so this check does not show which provider operations change those rows.",
    "The WebRTC transports. They forward the same optional event as the WebSocket that this check drives.",
    "The renderer and web client refresh. This check loads the parts with the shared team-client loader that both use, not through their UI.",
  ],
  steps: [],
};

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error(`No result within ${STEP_DEADLINE_MS} ms.`)), STEP_DEADLINE_MS);
      }),
    ]);
    report.steps.push({ name, passed: true, detail: value });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}

const unused = () => Effect.die(new Error("Not used by this check."));
const notUsed = (): never => {
  throw new Error("Not used by this check.");
};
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

function waitFor(ready: () => boolean, label: string, subscribe: (wake: () => void) => () => void): Promise<void> {
  return new Promise((resolveReady, reject) => {
    if (ready()) return resolveReady();
    const timer = setTimeout(() => {
      stop();
      reject(new Error(`${label}: no result within ${WAIT_DEADLINE_MS} ms.`));
    }, WAIT_DEADLINE_MS);
    const stop = subscribe(() => {
      if (!ready()) return;
      clearTimeout(timer);
      stop();
      resolveReady();
    });
  });
}

const codex: AgentProviderStatus = {
  id: "codex",
  state: "available",
  version: "1.0.0",
  message: null,
  accounts: [{ id: "default", label: null, email: "one@example.com", state: "connected", message: null }],
};
let providerRows: AgentProviderStatus[] = [codex];
let liveVoice: string | null = null;
let accountChecks = 0;
const accountCheckWaiters = new Set<() => void>();
const listeningAnswers: boolean[] = [];

function withTestProviders(status: AgentStatus): AgentStatus {
  return { ...status, providers: providerRows };
}

function changeProvider(change: (row: AgentProviderStatus) => AgentProviderStatus): void {
  providerRows = providerRows.map((row) => (row.id === "codex" ? change(row) : row));
}

function codexAccounts(): NonNullable<AgentProviderStatus["accounts"]> {
  return providerRows.find((row) => row.id === "codex")?.accounts ?? [];
}

function waitForAccountCheck(after: number, label: string): Promise<void> {
  return waitFor(
    () => accountChecks > after,
    label,
    (wake) => {
      accountCheckWaiters.add(wake);
      return () => accountCheckWaiters.delete(wake);
    },
  );
}

const root = await mkdtemp(join(tmpdir(), "openbot-provider-accounts-events-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const database = new OpenBotDatabase(userData);
const agentStore = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
await runCauseEffect(sidebar.initialize());
await runCauseEffect(agentStore.initialize());
await runCauseEffect(mailbox.initialize());
await runCauseEffect(team.initialize());
await runCauseEffect(team.configure("E2E Host", OWNER.username, OWNER.password));
const agents = new AgentService({ store: agentStore, mailbox, browser: agentBrowser, sidebarLayout: sidebar });
const accountsHost = new ProviderAccountsHost({
  service: {
    getStatus: (): AgentStatus => withTestProviders(agents.getStatus()),
    listAgents: () => agents.listAgents(),
    liveVoiceAccount: () => liveVoice,
    getProviderAccountUsage: unused,
    updateAgent: unused,
    signInProviderAccountOnHost: unused,
    connectProviderAccountKey: unused,
    startProviderAccountCodeLogin: unused,
    submitProviderAccountCodeLogin: notUsed,
    providerAccountCodeLoginStatus: notUsed,
    cancelProviderAccountSignIn: unused,
    renameProviderAccount: unused,
    removeProviderAccount: unused,
    setProviderAccountPool: unused,
    setLiveVoiceAccount: unused,
  },
  browser: { openPrivate: unused, privateTab: notUsed, close: unused },
});
const server = new TeamApiServer({
  store: team,
  agents,
  mailbox,
  browser: teamBrowser,
  sidebarLayout: sidebar,
  appVersion: HOST_VERSION,
  providerAccounts: accountsHost,
});
const testEvents = new EventEmitter();
agents.on("event", (event: AgentEvent) =>
  testEvents.emit("event", event.type === "status" ? { ...event, status: withTestProviders(event.status) } : event),
);
accountsHost.watchChanges(
  {
    on: (name, listener) => testEvents.on(name, listener),
    off: (name, listener) => testEvents.off(name, listener),
    providerAccountsChanged: (parts) => agents.providerAccountsChanged(parts),
    getStatus: () => withTestProviders(agents.getStatus()),
    listAgents: () => agents.listAgents(),
    liveVoiceAccount: () => liveVoice,
    providerAccountModelsRevision: () => {
      accountChecks += 1;
      queueMicrotask(() => {
        for (const wake of accountCheckWaiters) wake();
      });
      return agents.providerAccountModelsRevision();
    },
  },
  () => {
    const listening = server.providerAccountsListening();
    listeningAnswers.push(listening);
    return listening;
  },
);
const port = await Effect.runPromise(server.start());

const CURRENT = teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10);

async function call(path: string, body: unknown, token?: string): Promise<{ status: number; body: unknown }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
    [TEAM_APP_VERSION_HEADER]: HOST_VERSION,
    ...teamCapabilityHeaders(TEAM_PROTOCOL_V10, CURRENT),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

function sessionToken(reply: { status: number; body: unknown }, label: string): string {
  assert.ok(reply.status === 200 || reply.status === 201, `${label} returned ${reply.status}.`);
  assert.ok(isDynamicRecord(reply.body) && typeof reply.body.sessionToken === "string", `${label} has no session.`);
  return reply.body.sessionToken;
}

interface EventClient {
  label: string;
  socket: WebSocket;
  counts: Record<string, number>;
  parts: (ProviderAccountsReload | null)[];
  waitFor(ready: () => boolean, label: string): Promise<void>;
  signals(): number;
}

async function openEvents(label: string, token: string, capabilities: string[]): Promise<EventClient> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
    TEAM_PROTOCOL_V1_WEBSOCKET,
    `openbot-token.${token}`,
  ]);
  const counts: Record<string, number> = {};
  const parts: (ProviderAccountsReload | null)[] = [];
  const waiters = new Set<() => void>();
  socket.addEventListener("message", (message) => {
    const value = JSON.parse(String(message.data));
    if (isDynamicRecord(value) && typeof value.type === "string") counts[value.type] = (counts[value.type] ?? 0) + 1;
    if (isDynamicRecord(value) && value.type === "provider-accounts-changed")
      parts.push(providerAccountsEvent(value)?.parts ?? null);
    for (const wake of waiters) wake();
  });
  await new Promise<void>((resolveOpen, reject) => {
    socket.addEventListener("open", () => resolveOpen(), { once: true });
    socket.addEventListener("error", () => reject(new Error(`${label}: the event socket did not open.`)), {
      once: true,
    });
  });
  const client: EventClient = {
    label,
    socket,
    counts,
    parts,
    waitFor: (ready, what) =>
      waitFor(ready, `${label}: ${what}`, (wake) => {
        waiters.add(wake);
        return () => waiters.delete(wake);
      }),
    signals: () => counts["provider-accounts-changed"] ?? 0,
  };
  socket.send(
    JSON.stringify({
      type: "agent-event-scope",
      includeConversations: false,
      capabilities: [CHAT_COLORS_CAPABILITY, LIBRARY_FOLDERS_EVENTS_CAPABILITY, ...capabilities],
    }),
  );
  await client.waitFor(() => (counts["chat-colors-changed"] ?? 0) > 0, "the scope reply");
  return client;
}

function agentEvents(client: EventClient): number {
  return (client.counts["agents-changed"] ?? 0) + (client.counts["bots-changed"] ?? 0);
}

async function markAll(clients: readonly EventClient[]): Promise<void> {
  const before = clients.map((client) => client.counts["library-folders-changed"] ?? 0);
  agents.notifyLibraryFoldersChanged();
  await Promise.all(
    clients.map((client, index) =>
      client.waitFor(() => (client.counts["library-folders-changed"] ?? 0) > (before[index] ?? 0), "the marker event"),
    ),
  );
}

function snapshot(clients: readonly EventClient[]) {
  return Object.fromEntries(clients.map((client) => [client.label, { ...client.counts }]));
}

const PART_ROUTES: Record<ProviderAccountsPart, string> = {
  accounts: PROVIDER_ACCOUNTS_ROUTES.list,
  models: PROVIDER_ACCOUNT_MODELS_ROUTES.list,
  pools: PROVIDER_ACCOUNT_POOL_ROUTES.list,
  poolStrategies: PROVIDER_ACCOUNT_POOL_STRATEGY_ROUTES.list,
  liveVoice: LIVE_VOICE_ACCOUNT_ROUTES.settings,
};

function accountsReader(token: string) {
  const requested: string[] = [];
  let saved: HostProviderAccountParts | null = null;
  const request: TeamApiRequest = async (_method, path, decode, body) => {
    requested.push(path);
    const reply = await call(path, body ?? {}, token);
    if (reply.status !== 200) throw new Error(`${path} returned ${reply.status}.`);
    return decode(reply.body);
  };
  const loaders = providerAccountPartLoaders(request, {
    models: true,
    pools: true,
    liveVoice: true,
    poolStrategy: true,
  });
  const store = {
    current: () => saved,
    save: (parts: HostProviderAccountParts) => {
      saved = parts;
    },
  };
  return async (reload: ProviderAccountsReload) => {
    const from = requested.length;
    const parts = await Effect.runPromise(loadProviderAccountParts(loaders, reload, store));
    return { requests: requested.slice(from).sort(), accounts: mergeHostProviderAccountParts(parts) };
  };
}

function lastParts(client: EventClient): ProviderAccountsReload | null {
  return client.parts.at(-1) ?? null;
}

let clients: EventClient[] = [];

try {
  const ownerToken = sessionToken(await call(TEAM_API_ROUTES.auth.login, OWNER), "Owner sign-in");
  const invite = await runCauseEffect(team.createInvite("member"));
  const memberToken = sessionToken(
    await call(TEAM_API_ROUTES.join.server, { inviteToken: invite.token, ...MEMBER }),
    "Member join",
  );
  const older = await openEvents("admin-older", ownerToken, []);
  const member = await openEvents("member-current", memberToken, [PROVIDER_ACCOUNTS_EVENTS_CAPABILITY]);
  clients = [older, member];

  await step("with no admin client that declares the capability, the host does no account check", async () => {
    const answersBefore = listeningAnswers.length;
    const checksBefore = accountChecks;
    const statusBefore = older.counts.status ?? 0;
    agents.notifyProviderSettingsChanged();
    await older.waitFor(() => (older.counts.status ?? 0) > statusBefore, "the status event");
    const answers = listeningAnswers.slice(answersBefore);
    assert.ok(answers.length > 0, "The watcher did not ask whether a client listens.");
    assert.equal(answers.includes(true), false, "The host found a listener without an admin client that declares it.");
    return { answers, checks: accountChecks - checksBefore };
  });

  const current = await openEvents("admin-current", ownerToken, [PROVIDER_ACCOUNTS_EVENTS_CAPABILITY]);
  clients = [current, older, member];

  await step("the host advertises provider-accounts-events-v1", async () => {
    const reply = await fetch(`http://127.0.0.1:${port}${TEAM_API_ROUTES.compatibility}`, {
      headers: { [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10) },
    });
    const support = decodeTeamProtocolSupportExpanded(await reply.json());
    assert.equal(
      support.capabilities.includes(PROVIDER_ACCOUNTS_EVENTS_CAPABILITY),
      true,
      "The host does not advertise it.",
    );
    return { status: reply.status, protocol: support.protocol };
  });

  await step("an account add sends one signal to the admin client that declares the capability", async () => {
    changeProvider((row) => ({
      ...row,
      accounts: [
        ...(row.accounts ?? []),
        { id: SECOND_ACCOUNT, label: "Second", email: "two@example.com", state: "connected", message: null },
      ],
    }));
    agents.notifyProviderSettingsChanged();
    await current.waitFor(() => current.signals() === 1, "the signal after an account add");
    assert.deepEqual(lastParts(current), ["accounts"], "The account add did not name only the accounts part.");
    const list = await call(PROVIDER_ACCOUNTS_ROUTES.list, {}, ownerToken);
    assert.equal(list.status, 200, `The account list returned ${list.status}.`);
    assert.equal(JSON.stringify(list.body).includes(SECOND_ACCOUNT), true, "The list does not show the new account.");
    return { signals: current.signals(), parts: lastParts(current), listStatus: list.status };
  });

  await step("a status update and an agent update with no account change send no signal", async () => {
    const signalsBefore = current.signals();
    const statusBefore = current.counts.status ?? 0;
    const agentsBefore = agentEvents(current);
    let checks = accountChecks;
    changeProvider((row) => ({ ...row, version: "1.0.1", message: "Unrelated provider message", lastError: "x" }));
    agents.notifyProviderSettingsChanged();
    await waitForAccountCheck(checks, "the check after a status update");
    checks = accountChecks;
    agents.notifyAgentsChanged();
    await waitForAccountCheck(checks, "the check after an agent update");
    await current.waitFor(
      () => (current.counts.status ?? 0) > statusBefore && agentEvents(current) > agentsBefore,
      "the unrelated status and agent events",
    );
    await markAll(clients);
    assert.equal(current.signals(), signalsBefore, "An unrelated update sent the signal.");
    return {
      signalsBefore,
      signalsAfter: current.signals(),
      statusEventsReceived: (current.counts.status ?? 0) - statusBefore,
      agentEventsReceived: agentEvents(current) - agentsBefore,
    };
  });

  await step("a burst of account changes sends one signal, and the client reads the last change", async () => {
    const signalsBefore = current.signals();
    changeProvider((row) => ({
      ...row,
      accounts: (row.accounts ?? []).map((account) =>
        account.id === SECOND_ACCOUNT ? { ...account, state: "signed-out" as const } : account,
      ),
    }));
    agents.notifyProviderSettingsChanged();
    changeProvider((row) => ({ ...row, accountPool: { leftOut: [SECOND_ACCOUNT], inUse: "default" } }));
    agents.notifyProviderSettingsChanged();
    changeProvider((row) => ({
      ...row,
      accounts: [
        ...(row.accounts ?? []),
        { id: THIRD_ACCOUNT, label: "Third", email: "three@example.com", state: "connected", message: null },
      ],
    }));
    agents.notifyProviderSettingsChanged();
    await current.waitFor(() => current.signals() === signalsBefore + 1, "the signal after a burst");
    await markAll(clients);
    assert.equal(current.signals(), signalsBefore + 1, "The burst sent more than one signal.");
    assert.deepEqual(
      lastParts(current),
      ["accounts", "pools", "poolStrategies"],
      "The burst did not name the parts that it changed.",
    );
    const list = await call(PROVIDER_ACCOUNTS_ROUTES.list, {}, ownerToken);
    const text = JSON.stringify(list.body);
    assert.equal(text.includes(THIRD_ACCOUNT), true, "The list does not show the last change.");
    assert.equal(text.includes("signed-out"), true, "The list does not show the sign-out.");
    return {
      changes: 3,
      signals: current.signals() - signalsBefore,
      parts: lastParts(current),
      accounts: codexAccounts().length,
    };
  });

  await step("a usage limit message and a live voice account change each send a signal", async () => {
    const signalsBefore = current.signals();
    changeProvider((row) => ({
      ...row,
      accounts: (row.accounts ?? []).map((account) =>
        account.id === THIRD_ACCOUNT ? { ...account, message: "Usage limit reached." } : account,
      ),
    }));
    agents.notifyProviderSettingsChanged();
    await current.waitFor(() => current.signals() === signalsBefore + 1, "the signal after a usage limit");
    assert.deepEqual(lastParts(current), ["accounts"], "The usage limit did not name only the accounts part.");
    liveVoice = THIRD_ACCOUNT;
    agents.notifyProviderSettingsChanged();
    await current.waitFor(() => current.signals() === signalsBefore + 2, "the signal after a live voice change");
    assert.deepEqual(lastParts(current), ["liveVoice"], "The live voice change did not name only its part.");
    return { signals: current.signals() - signalsBefore, parts: current.parts.slice(-2) };
  });

  const readAccounts = accountsReader(ownerToken);

  await step("a pool-only change names only the pools part, and the client reloads only the pool list", async () => {
    const full = await readAccounts("all");
    assert.deepEqual(full.requests, Object.values(PART_ROUTES).sort(), "The first load did not read all parts.");
    const signalsBefore = current.signals();
    changeProvider((row) => ({ ...row, accountPool: { leftOut: [SECOND_ACCOUNT], inUse: THIRD_ACCOUNT } }));
    agents.notifyProviderSettingsChanged();
    await current.waitFor(() => current.signals() === signalsBefore + 1, "the signal after a pool change");
    const parts = lastParts(current);
    assert.deepEqual(parts, ["pools"], "The pool change did not name only the pools part.");
    assert.ok(parts, "The client did not decode the signal.");
    const partial = await readAccounts(parts);
    assert.deepEqual(partial.requests, [PROVIDER_ACCOUNT_POOL_ROUTES.list], "The client read more than the pool list.");
    const pool = partial.accounts.pools?.find((row) => row.provider === "codex")?.pool;
    assert.equal(pool?.inUse, THIRD_ACCOUNT, "The reloaded pool does not show the account in use.");
    assert.equal(
      partial.accounts.providers.some((row) => row.accounts.some((account) => account.id === THIRD_ACCOUNT)),
      true,
      "The merged accounts lost the parts that the client did not reload.",
    );
    assert.equal(partial.accounts.liveVoiceAccount, THIRD_ACCOUNT, "The merged accounts lost the live voice part.");
    return { parts, fullRequests: full.requests, partialRequests: partial.requests, inUse: pool?.inUse };
  });

  await step("a signal with an unknown part name makes the client reload all parts", async () => {
    const event = providerAccountsEvent({ type: "provider-accounts-changed", parts: ["pools", "futurePart"] });
    assert.equal(event?.parts, "all", "An unknown part name did not become a full reload.");
    assert.equal(
      providerAccountsEvent({ type: "provider-accounts-changed", parts: [] }),
      null,
      "An empty part list was accepted.",
    );
    const reload = await readAccounts(event.parts);
    assert.deepEqual(reload.requests, Object.values(PART_ROUTES).sort(), "The client did not read all parts.");
    return { parts: event.parts, requests: reload.requests };
  });

  await step("an account removal sends a signal", async () => {
    const signalsBefore = current.signals();
    changeProvider((row) => ({
      ...row,
      accounts: (row.accounts ?? []).filter((account) => account.id !== SECOND_ACCOUNT),
    }));
    agents.notifyProviderSettingsChanged();
    await current.waitFor(() => current.signals() === signalsBefore + 1, "the signal after a removal");
    assert.deepEqual(lastParts(current), ["accounts"], "The removal did not name only the accounts part.");
    await markAll(clients);
    return { signals: current.signals() - signalsBefore, parts: lastParts(current) };
  });

  await step("an older client and a member that is not an admin get no signal", async () => {
    await markAll(clients);
    assert.equal(older.signals(), 0, "The older client got the signal.");
    assert.equal(member.signals(), 0, "The member got the signal.");
    assert.ok((older.counts.status ?? 0) > 0, "The older client got no status event.");
    return snapshot(clients);
  });

  report.passed = true;
} finally {
  for (const client of clients) client.socket.close();
  await Effect.runPromise(accountsHost.close()).catch(() => undefined);
  await Effect.runPromise(server.stop()).catch(() => undefined);
  await runCauseEffect(agents.stop()).catch(() => undefined);
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ passed: report.passed, steps: report.steps.length }, null, 2)}\n`);
}
process.exit(report.passed ? 0 : 1);
