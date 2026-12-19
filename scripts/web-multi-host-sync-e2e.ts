import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { defaultFollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import type { AgentEvent, ClientAgentSummary, TeamRealtimeEvent } from "@openbot/contracts/ipc";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol";
import { teamCapabilityLists } from "@openbot/contracts/team-protocol/current";
import {
  FOLLOW_UP_ROUTES,
  FOLLOW_UPS_CAPABILITY,
  isFollowUpInclusion,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import {
  ASSISTANCE_CAPABILITY,
  ASSISTANCE_ROUTES,
  type AssistanceSnapshot,
  defaultAssistanceSettings,
  isAssistanceChange,
} from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import {
  SYNC_CAPABILITY,
  type SyncClientMessage,
  type SyncServerMessage,
} from "@openbot/contracts/team-protocol/sync-v1";
import type { WorkflowSpotInput } from "@openbot/contracts/team-protocol/workflow-presence-v1";
import { requestAssistance, requestFollowUpServer, requestFollowUpStatus } from "@openbot/team-client/follow-ups";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { plugin } from "bun";
import type { RemoteTeamHost } from "../packages/team-client/src/remote-directory";
import type {
  createRemoteTeamPeer,
  RemoteTeamCommand,
  RemoteTeamCommandResult,
  RemoteTeamConnectionUpdate,
  RemoteTeamPeerActions,
} from "../packages/team-client/src/remote-peer";
import { SyncHub } from "../src/main/team-api/sync-hub";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "web-multi-host-sync-e2e");
const WEB_RUNTIME = join(ROOT, "src/renderer/src/features/web-client/web-runtime.ts");
const ACCOUNT_ID = "account-e2e";
const ROUND_TRIP_MS = 20;
const DIAL_ROUND_TRIPS = 4;
const STEP_LIMIT_MS = 10_000;

plugin({
  name: "web-multi-host-sync-e2e-stubs",
  setup(build) {
    build.module("@openbot/ui/toast", () => ({
      loader: "object",
      exports: { toast: Object.assign(() => undefined, { error: () => undefined }) },
    }));
  },
});

const storage = new Map<string, string>();
Object.assign(globalThis, {
  window: Object.assign(new EventTarget(), { location: { origin: "http://127.0.0.1" } }),
  localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
    clear: () => storage.clear(),
    key: (index: number) => [...storage.keys()][index] ?? null,
    get length() {
      return storage.size;
    },
  },
});

type HostState = string;
type AcquireHostLock = (accountId: string, hostId: string, options?: { wait?: AbortSignal }) => Promise<() => void>;
interface ActionsRef {
  current: RemoteTeamPeerActions;
}

interface FakePeer {
  readonly id: string;
  sendHostStreamData(data: string | ArrayBuffer): Promise<void>;
  cancelUpload(): Promise<void>;
  setTyping(agentId: string | null, typing: boolean): void;
  setWorkflowSpot(input: WorkflowSpotInput): void;
  sendSync(message: SyncClientMessage): Promise<void>;
  execute(command: RemoteTeamCommand): Promise<RemoteTeamCommandResult>;
  setWaitForHost(value: boolean): void;
  dispose(): Promise<void>;
  setActive(value: boolean): void;
  networkRestored(): void;
  eventsFailed(): void;
  networkMoved(): void;
  networkChanged(): void;
}

interface WebHostConnectionsView {
  setHosts(hosts: readonly RemoteTeamHost[]): void;
  notificationSettings(hostId: string): Promise<{ agents: ClientAgentSummary[] }>;
}

interface WebRuntimeView {
  followUpRequest?(hostId: string, assistance?: boolean): TeamApiRequest | undefined;
  hosts?: WebHostConnectionsView;
  syncLive?(): boolean;
  connect(host: RemoteTeamHost): Promise<string[]>;
  listAgents(): Promise<ClientAgentSummary[]>;
  dispose(): Promise<void>;
}

interface WebRuntimeModule {
  createWebWorkspaceRuntime(
    accountId: string,
    events: {
      connection(update: RemoteTeamConnectionUpdate): void;
      event(hostId: string, event: AgentEvent | TeamRealtimeEvent): void;
      accountChanged(): Promise<void>;
      hostState(hostId: string, state: HostState): void;
      hostNotice(hostId: string, event: AgentEvent, agents: ClientAgentSummary[]): void;
    },
    accountFetch: typeof fetch,
    dependencies: {
      createPeer: (actions: ActionsRef, options?: Parameters<typeof createRemoteTeamPeer>[1]) => FakePeer;
      acquireHostLock: AcquireHostLock;
      openHostChannel: (accountId: string) => BroadcastChannel | null;
    },
  ): WebRuntimeView;
}

const COUNTER_KEYS = [
  "dials",
  "compatibilityReads",
  "agentReads",
  "httpCalls",
  "httpBytes",
  "syncMessages",
  "syncBytes",
  "syncSubscribes",
  "syncUpserts",
] as const;

type HostCounters = Record<(typeof COUNTER_KEYS)[number], number>;

interface FakeHost {
  readonly info: RemoteTeamHost;
  choice: { revision: number; included: boolean };
  readonly sync: boolean;
  agents: ClientAgentSummary[];
  readonly hub: SyncHub<string, FakePeer>;
  readonly counters: HostCounters;
  readonly peers: Set<FakePeer>;
}

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const changes = new EventTarget();
function changed() {
  changes.dispatchEvent(new Event("change"));
}

async function until(label: string, ready: () => boolean | Promise<boolean>): Promise<void> {
  const deadline = Date.now() + STEP_LIMIT_MS;
  while (!(await ready())) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error(`Timed out: ${label}`);
    await new Promise<void>((done) => {
      const timer = setTimeout(done, remaining);
      changes.addEventListener(
        "change",
        () => {
          clearTimeout(timer);
          done();
        },
        { once: true },
      );
    });
  }
}

function later<T>(ms: number, value: () => T): Promise<T> {
  return new Promise((done) => setTimeout(() => done(value()), ms));
}

function agent(id: string, name: string): ClientAgentSummary {
  return {
    id,
    name,
    title: "Assistant",
    description: `Agent ${name} keeps the notes of the team.`,
    notifications: true,
    provider: "codex",
    model: "gpt-5",
    reasoningEffort: "medium",
    threadId: null,
    workspacePath: `/srv/openbot/agents/${id}`,
    preview: `The last reply of ${name} has some text in it.`,
    updatedAt: null,
    avatarSeed: id,
    avatarHue: null,
    avatarUrl: null,
  };
}

function remoteHost(hostId: string, hidden = false): RemoteTeamHost {
  return {
    hostId,
    name: hostId,
    logoKey: null,
    devicePublicKey: `key-${hostId}`,
    membershipId: `membership-${hostId}`,
    role: "member",
    ...(hidden ? { hidden: true as const } : {}),
  };
}

function counters(): HostCounters {
  return {
    dials: 0,
    compatibilityReads: 0,
    agentReads: 0,
    httpCalls: 0,
    httpBytes: 0,
    syncMessages: 0,
    syncBytes: 0,
    syncSubscribes: 0,
    syncUpserts: 0,
  };
}

function fakeHost(hostId: string, options: { sync: boolean; hidden?: boolean; agents: number }): FakeHost {
  const host: FakeHost = {
    info: remoteHost(hostId, options.hidden),
    choice: { revision: 1, included: hostId === "alpha" },
    sync: options.sync,
    agents: Array.from({ length: options.agents }, (_, index) =>
      agent(`${hostId}-agent-${index + 1}`, `${hostId} ${index + 1}`),
    ),
    hub: new SyncHub<string, FakePeer>(
      {
        collections: [
          {
            name: "agents.v1",
            read: () => host.agents.map((item) => [item.id, item] as const),
            readKeys: (_viewer, _param, keys) =>
              host.agents.filter((item) => keys.includes(item.id)).map((item) => [item.id, item] as const),
          },
        ],
      },
      () => undefined,
    ),
    counters: counters(),
    peers: new Set(),
  };
  return host;
}

function bytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

function compatibility(host: FakeHost): TeamProtocolV2Json {
  return {
    appVersion: "0.0.0-e2e",
    protocol: { minimum: 3, maximum: host.sync ? 10 : 9 },
    ...teamCapabilityLists(
      host.sync ? 10 : 9,
      host.sync
        ? [SYNC_CAPABILITY, FOLLOW_UPS_CAPABILITY, ...(host.info.hostId === "beta" ? [ASSISTANCE_CAPABILITY] : [])]
        : [],
    ),
  };
}

function primarySettings(input: unknown) {
  return isAssistanceChange(input) && input.kind === "settings" ? input : null;
}

function createHostNetwork(hosts: readonly FakeHost[]) {
  const byId = new Map(hosts.map((host) => [host.info.hostId, host]));
  const created: FakePeer[] = [];
  const createdOptions: Array<Parameters<typeof createRemoteTeamPeer>[1]> = [];
  const open = new Set<FakePeer>();
  const assistance: AssistanceSnapshot = {
    settings: defaultAssistanceSettings(),
    revision: 1,
    choices: [
      {
        agentId: "ada",
        provider: "codex",
        model: "gpt-6.1-terra",
        priced: true,
        remainingPercent: 70,
        selection: "beta-choice",
      },
    ],
    offers: [],
    routines: [],
    quiet: [],
    stopped: [],
    ratings: [],
    pending: 0,
    lastCheckedAt: null,
    nextCheckAt: null,
    account: null,
    issue: null,
    usage: {
      reviews: 0,
      investigations: 0,
      tokens: 0,
      unknown: 0,
      costMicros: 0,
      reservedMicros: 0,
      resetAt: new Date().toISOString(),
    },
  };
  const dropped = new Set<FakePeer>();
  let peerSerial = 0;

  function createPeer(actions: ActionsRef, peerOptions?: Parameters<typeof createRemoteTeamPeer>[1]): FakePeer {
    const id = `peer-${++peerSerial}`;
    let host: FakeHost | null = null;
    let online = false;
    const update = (state: RemoteTeamConnectionUpdate["state"], extra: Partial<RemoteTeamConnectionUpdate> = {}) => {
      if (host) void actions.current.onConnectionUpdate({ hostId: host.info.hostId, state, message: null, ...extra });
      changed();
    };
    const close = () => {
      if (host) {
        host.hub.close(peer);
        host.peers.delete(peer);
      }
      online = false;
      open.delete(peer);
      dropped.delete(peer);
    };
    const respond = (
      current: FakeHost,
      method: string,
      path: string,
      body: TeamProtocolV2Json,
    ): { status: number; body: TeamProtocolV2Json } => {
      if (method === "GET" && path === TEAM_API_ROUTES.compatibility) {
        current.counters.compatibilityReads += 1;
        return { status: 200, body: compatibility(current) };
      }
      if (
        current.info.hostId === "beta" &&
        method === "POST" &&
        (path === ASSISTANCE_ROUTES.list || path === ASSISTANCE_ROUTES.change)
      ) {
        if (path === ASSISTANCE_ROUTES.change) {
          const change = primarySettings(body);
          if (!change || change.revision !== assistance.revision) return { status: 409, body: {} };
          assistance.settings = change.settings;
          assistance.revision++;
        }
        return { status: 200, body: JSON.parse(JSON.stringify(assistance)) };
      }
      if (method === "POST" && path === FOLLOW_UP_ROUTES.server) {
        const change = body && typeof body === "object" && !Array.isArray(body) ? body.change : undefined;
        if (change !== null) {
          if (!isFollowUpInclusion(change) || change.revision !== current.choice.revision)
            return { status: 409, body: {} };
          current.choice = { revision: change.revision + 1, included: change.included };
        }
        return { status: 200, body: { ...current.choice, preferences: null } };
      }
      if (method === "POST" && path === FOLLOW_UP_ROUTES.status)
        return { status: 200, body: { ready: current.info.hostId === "beta" } };
      if (method === "GET" && path === TEAM_API_ROUTES.agents.all) {
        current.counters.agentReads += 1;
        return { status: 200, body: JSON.parse(JSON.stringify(current.agents)) };
      }
      return { status: 404, body: { error: "Not found" } };
    };
    const peer: FakePeer = {
      id,
      async sendHostStreamData() {},
      async cancelUpload() {},
      setTyping() {},
      setWorkflowSpot() {},
      async sendSync(message) {
        const current = host;
        if (!current || !online || dropped.has(peer)) throw new Error("The host connection is offline.");
        current.counters.syncMessages += 1;
        current.counters.syncBytes += bytes(message);
        if (message.type === "sync-subscribe") current.counters.syncSubscribes += 1;
        await later(ROUND_TRIP_MS / 2, () => undefined);
        if (host === current && online) current.hub.receive(peer, message);
      },
      async execute(command) {
        if (command.type === "disconnect") {
          close();
          update("offline");
          return { commandId: command.id, ok: true };
        }
        if (command.type === "connect") {
          if (online && !dropped.has(peer) && host?.info.hostId === command.hostId)
            return { commandId: command.id, ok: true, kept: true };
          close();
          const next = byId.get(command.hostId);
          if (!next) return { commandId: command.id, ok: false, error: "Unknown host" };
          next.counters.dials += 1;
          await later(ROUND_TRIP_MS * DIAL_ROUND_TRIPS, () => undefined);
          host = next;
          online = true;
          open.add(peer);
          next.peers.add(peer);
          next.hub.open(peer, {
            send: (message: SyncServerMessage) => {
              next.counters.syncBytes += bytes(message);
              if (message.type === "sync-changes") next.counters.syncUpserts += message.upserts.length;
              void later(ROUND_TRIP_MS / 2, () => {
                if (host === next && online) void actions.current.onSyncEvent?.(next.info.hostId, message);
                changed();
              });
            },
            viewer: () => ({ key: "member", value: "member" }),
          });
          update("online");
          return { commandId: command.id, ok: true };
        }
        const current = host;
        if (!current || !online || dropped.has(peer))
          return { commandId: command.id, ok: false, error: "The host connection is offline." };
        current.counters.httpCalls += 1;
        const answer = respond(current, command.method, command.path, command.body);
        current.counters.httpBytes += bytes(command.body) + bytes(answer.body);
        await later(ROUND_TRIP_MS, () => undefined);
        return { commandId: command.id, ok: true, status: answer.status, body: answer.body };
      },
      setWaitForHost() {},
      async dispose() {
        close();
      },
      setActive() {},
      networkRestored() {},
      eventsFailed() {},
      networkMoved() {},
      networkChanged() {},
    };
    created.push(peer);
    createdOptions.push(peerOptions);
    actionsOf.set(peer, actions);
    return peer;
  }

  return {
    createPeer,
    created,
    createdOptions,
    open,
    peerOf(hostId: string): FakePeer | null {
      return [...(byId.get(hostId)?.peers ?? [])][0] ?? null;
    },
    drop(peer: FakePeer) {
      dropped.add(peer);
    },
    resync(hostId: string) {
      const host = byId.get(hostId);
      for (const peer of host?.peers ?? []) {
        const ref = actionsOf.get(peer);
        if (ref) void ref.current.onConnectionUpdate({ hostId, state: "online", message: null, resync: true });
      }
    },
  };
}

const actionsOf = new WeakMap<FakePeer, ActionsRef>();

function createLocks() {
  const held = new Map<string, (() => void)[]>();
  function releaser(hostId: string): () => void {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const next = held.get(hostId)?.shift();
      if (next) next();
      else held.delete(hostId);
      changed();
    };
  }
  const acquire: AcquireHostLock = async (_accountId, hostId, options) => {
    if (!held.has(hostId)) {
      held.set(hostId, []);
      return releaser(hostId);
    }
    const wait = options?.wait;
    if (!wait) throw new Error("The host lock is held.");
    return new Promise((done, fail) => {
      const grant = () => done(releaser(hostId));
      held.get(hostId)?.push(grant);
      wait.addEventListener(
        "abort",
        () => {
          const queue = held.get(hostId);
          const index = queue?.indexOf(grant) ?? -1;
          if (queue && index >= 0) queue.splice(index, 1);
          fail(new Error("The lock wait stopped."));
        },
        { once: true },
      );
    });
  };
  return { acquire, held };
}

function sum(hosts: readonly FakeHost[]): HostCounters {
  const total = counters();
  for (const host of hosts) for (const key of COUNTER_KEYS) total[key] += host.counters[key];
  return total;
}

function delta(after: HostCounters, before: HostCounters): HostCounters {
  const result = counters();
  for (const key of COUNTER_KEYS) result[key] = after[key] - before[key];
  return result;
}

async function measure(hosts: readonly FakeHost[], step: () => Promise<void>) {
  const before = sum(hosts);
  const started = performance.now();
  await step();
  return { ms: Math.round(performance.now() - started), ...delta(sum(hosts), before) };
}

type CreateRuntime = WebRuntimeModule["createWebWorkspaceRuntime"];
type Recorder = (name: string, passed: boolean, detail?: unknown) => void;

async function scenario(createWebWorkspaceRuntime: CreateRuntime, current: boolean, record: Recorder) {
  const alpha = fakeHost("alpha", { sync: true, agents: 40 });
  const beta = fakeHost("beta", { sync: true, agents: 40 });
  const cold = fakeHost("cold", { sync: true, hidden: true, agents: 40 });
  const legacy = fakeHost("legacy", { sync: false, agents: 40 });
  const all = [alpha, beta, cold, legacy];
  const network = createHostNetwork(all);
  const locks = createLocks();
  const states = new Map<string, HostState>();
  const notices: string[] = [];
  const accessChanged: string[] = [];
  const channel = new BroadcastChannel(`web-multi-host-sync-${crypto.randomUUID()}`);
  const runtime = createWebWorkspaceRuntime(
    ACCOUNT_ID,
    {
      connection: () => changed(),
      event: () => undefined,
      accountChanged: async () => undefined,
      hostState(hostId, state) {
        states.set(hostId, state);
        changed();
      },
      hostNotice: (id, event) => {
        if (event.type === "follow-ups-changed" && event.ready) notices.push(id);
        if (event.type === "agent-access-changed") accessChanged.push(id);
      },
    },
    Object.assign(async () => new Response(null, { status: 404 }), { preconnect: fetch.preconnect }),
    {
      createPeer: network.createPeer,
      acquireHostLock: locks.acquire,
      openHostChannel: () => channel,
    },
  );
  const hosts = runtime.hosts;
  if (!hosts) throw new Error("The web runtime has no background host connections.");
  const backgroundAgents = async (host: FakeHost) =>
    (await hosts.notificationSettings(host.info.hostId).catch(() => ({ agents: [] }))).agents;
  const online = (hostId: string) => () => states.get(hostId) === "online";

  hosts.setHosts(all.map((host) => host.info));
  const background = await measure(all, async () => {
    await until("background hosts online", () => [alpha, beta, legacy].every((host) => online(host.info.hostId)()));
    await until("background agents known", async () => {
      const [alphaAgents, betaAgents] = await Promise.all([backgroundAgents(alpha), backgroundAgents(beta)]);
      return alphaAgents.length === alpha.agents.length && betaAgents.length === beta.agents.length;
    });
  });
  record(
    "background hosts with sync-v1 read agents.v1 through sync, not HTTP GET /v1/agents",
    alpha.counters.agentReads === 0 &&
      beta.counters.agentReads === 0 &&
      alpha.counters.syncSubscribes === 1 &&
      beta.counters.syncSubscribes === 1,
    { alpha: { ...alpha.counters }, beta: { ...beta.counters } },
  );
  await until("legacy agents known", async () => (await backgroundAgents(legacy)).length === legacy.agents.length);
  record(
    "a background host without sync-v1 keeps the HTTP GET /v1/agents fallback",
    legacy.counters.agentReads >= 1 && legacy.counters.syncSubscribes === 0,
    { ...legacy.counters },
  );

  const firstOpen = await measure(all, async () => {
    await runtime.connect(alpha.info);
    await runtime.listAgents();
  });
  const alphaPeer = network.peerOf("alpha");
  record("opening a connected background host promotes its peer", firstOpen.dials === 0, firstOpen);
  if (current)
    record(
      "all web peers enable wireSavings",
      network.createdOptions.length > 0 && network.createdOptions.every((options) => options?.wireSavings === true),
      network.createdOptions.map((options) => ({ wireSavings: options?.wireSavings ?? false })),
    );

  const betaPeer = network.peerOf("beta");
  const peersBeforeSwitch = network.created.length;
  async function checkFollowUpHosts(active: string) {
    const first = runtime.followUpRequest?.("alpha");
    const second = runtime.followUpRequest?.("beta");
    const request = runtime.followUpRequest?.("beta", true);
    if (!request) throw new Error("Missing primary agent settings.");
    const before = await requestAssistance(request);
    const changed = await requestAssistance(request, {
      kind: "settings",
      revision: before.revision,
      settings: {
        ...before.settings,
        agentId: "ada",
        selection: "beta-choice",
        contact: !before.settings.contact,
      },
    });
    record(
      `Only the capable host can change proactive assistance while ${active} is selected`,
      !runtime.followUpRequest?.("alpha", true) &&
        !runtime.followUpRequest?.("legacy", true) &&
        changed.settings.contact !== before.settings.contact &&
        changed.revision === before.revision + 1 &&
        (await requestAssistance(request)).settings.contact === changed.settings.contact,
    );
    const preferences = defaultFollowUpPreferences("Europe/Warsaw");
    record(
      `Follow-up checks use their own host while ${active} is selected`,
      !!first &&
        !!second &&
        !runtime.followUpRequest?.("legacy") &&
        !runtime.followUpRequest?.("missing") &&
        !(await requestFollowUpStatus(first, preferences)) &&
        (await requestFollowUpStatus(second, preferences)) &&
        (await requestFollowUpServer(first)).included &&
        !(await requestFollowUpServer(second)).included &&
        network.created.length === peersBeforeSwitch,
    );
  }
  if (current) {
    await checkFollowUpHosts("alpha");
    const background = runtime.followUpRequest?.("beta");
    if (!background) throw new Error("Missing background server.");
    const before = await requestFollowUpServer(background);
    const selected = await requestFollowUpServer(background, { revision: before.revision, included: true });
    const restored = await requestFollowUpServer(background, { revision: selected.revision, included: false });
    record(
      "A server change uses only the requested background peer and leaves the active host connected",
      !before.included &&
        selected.included &&
        !restored.included &&
        beta.choice.revision === restored.revision &&
        alpha.choice.revision === 1 &&
        network.peerOf("alpha") === alphaPeer &&
        network.created.length === peersBeforeSwitch,
    );
    if (betaPeer)
      await actionsOf
        .get(betaPeer)
        ?.current.onTeamEvent("beta", { type: "follow-ups-changed", ready: true, alert: false });
    record(
      "Background follow-up badges identify the source host",
      notices.length === 1 && notices[0] === "beta",
      notices,
    );
    if (betaPeer)
      await actionsOf.get(betaPeer)?.current.onTeamEvent("beta", { type: "agent-access-changed", revision: 1 });
    record(
      "Access changes on an inactive host reach the personal list",
      accessChanged.length === 1 && accessChanged[0] === "beta",
      accessChanged,
    );
  }
  let switchAgents: ClientAgentSummary[] = [];
  const switchTo = await measure(all, async () => {
    await runtime.connect(beta.info);
    switchAgents = await runtime.listAgents();
  });
  record(
    "(a) a switch to a connected background host reuses its peer: 0 new dials, 0 compatibility reads",
    switchTo.dials === 0 &&
      switchTo.compatibilityReads === 0 &&
      switchTo.agentReads === 0 &&
      network.peerOf("beta") === betaPeer &&
      network.created.length === peersBeforeSwitch &&
      switchAgents.length === beta.agents.length,
    { ...switchTo, peer: betaPeer?.id, newPeers: network.created.length - peersBeforeSwitch },
  );
  record("the switched runtime reads agents from a live sync", runtime.syncLive?.() === true);
  if (current) await checkFollowUpHosts("beta");
  const demotion = await measure(all, () => until("alpha back in the background", online("alpha")));
  record(
    "the previous host goes back to the background pool on the same peer",
    network.peerOf("alpha") === alphaPeer && network.created.length === peersBeforeSwitch && demotion.dials === 0,
    { ...demotion, peer: network.peerOf("alpha")?.id, expected: alphaPeer?.id },
  );

  const switchBack = await measure(all, async () => {
    await runtime.connect(alpha.info);
    await runtime.listAgents();
  });
  record(
    "(b) a switch back reuses the demoted peer: 0 new dials, 0 compatibility reads",
    switchBack.dials === 0 &&
      switchBack.compatibilityReads === 0 &&
      switchBack.agentReads === 0 &&
      network.peerOf("alpha") === alphaPeer &&
      network.created.length === peersBeforeSwitch,
    { ...switchBack, peer: network.peerOf("alpha")?.id },
  );
  await until("beta back in the background", online("beta"));
  const resyncPeer = network.peerOf("beta");

  const renamed = agent("beta-agent-7", "beta renamed");
  beta.agents = beta.agents.map((item) => (item.id === renamed.id ? renamed : item));
  const missedChange = await measure(all, async () => {
    network.resync("beta");
    await until(
      "beta resync",
      async () => (await backgroundAgents(beta)).find((item) => item.id === renamed.id)?.name === renamed.name,
    );
  });
  record(
    "(c) a background resync gets a sync-v1 diff, not HTTP GET /v1/agents",
    missedChange.agentReads === 0 &&
      missedChange.httpCalls === 0 &&
      missedChange.syncSubscribes === 1 &&
      missedChange.syncUpserts === 1 &&
      network.peerOf("beta") === resyncPeer,
    { ...missedChange, fullListBytes: bytes(beta.agents) },
  );

  let liveChange: ReturnType<typeof counters> & { ms: number } = { ms: 0, ...counters() };
  if (current) {
    const added = agent("beta-agent-41", "beta added");
    beta.agents = [...beta.agents, added];
    liveChange = await measure(all, async () => {
      beta.hub.changed("agents.v1", [added.id]);
      await until("beta live diff", async () => (await backgroundAgents(beta)).some((item) => item.id === added.id));
    });
    record(
      "a host change reaches the background pool as a sync-v1 diff",
      liveChange.agentReads === 0 && liveChange.httpCalls === 0 && liveChange.syncUpserts === 1,
      liveChange,
    );
  }

  const coldOpen = await measure(all, async () => {
    await runtime.connect(cold.info);
    await runtime.listAgents();
  });
  record(
    "a host with no background peer still connects with a fresh dial",
    coldOpen.dials === 1 && coldOpen.compatibilityReads === 1,
    coldOpen,
  );
  await until("alpha back in the background after the cold open", online("alpha"));

  let staleSwitch: ReturnType<typeof counters> & { ms: number } = { ms: 0, ...counters() };
  if (current) {
    const stalePeer = network.peerOf("beta");
    if (stalePeer) network.drop(stalePeer);
    staleSwitch = await measure(all, async () => {
      await runtime.connect(beta.info);
      await runtime.listAgents();
    });
    record(
      "a stale background peer falls back to a fresh connect",
      staleSwitch.dials === 1 && staleSwitch.compatibilityReads === 1 && runtime.syncLive?.() === true,
      staleSwitch,
    );
  }

  await runtime.dispose();
  await until("all peers closed and locks released", () => network.open.size === 0 && locks.held.size === 0);
  record("sign-out closes every peer and releases every host lock", network.open.size === 0 && locks.held.size === 0, {
    openPeers: [...network.open].map((peer) => peer.id),
    heldLocks: [...locks.held.keys()],
  });
  channel.close();

  return {
    steps: { background, firstOpen, switchTo, demotion, switchBack, missedChange, liveChange, coldOpen, staleSwitch },
    hosts: Object.fromEntries(all.map((host) => [host.info.hostId, { ...host.counters }])),
    fullAgentListBytes: bytes(legacy.agents),
  };
}

function baselineArgument(): string | null {
  const flag = process.argv.find((value) => value.startsWith("--baseline="));
  return flag ? flag.slice("--baseline=".length) : null;
}

function gitShow(ref: string, path: string): string {
  const shown = Bun.spawnSync(["git", "show", `${ref}:${path}`], { cwd: ROOT });
  if (shown.exitCode !== 0) throw new Error(`git show ${ref}:${path} failed: ${shown.stderr.toString()}`);
  return shown.stdout.toString();
}

async function baselineRuntime(ref: string): Promise<CreateRuntime> {
  const folder = join(OUT, "baseline");
  const source = "src/renderer/src/features/web-client";
  await mkdir(folder, { recursive: true });
  const rewrite = (text: string, local: ReadonlySet<string>) =>
    text.replace(/from "(\.\.?\/[^"]+)"/g, (whole, path: string) =>
      local.has(path) ? whole : `from "${join(ROOT, source, path)}"`,
    );
  await writeFile(
    join(folder, "web-host-connections.ts"),
    rewrite(gitShow(ref, `${source}/web-host-connections.ts`), new Set()),
  );
  await writeFile(
    join(folder, "web-runtime.ts"),
    rewrite(gitShow(ref, `${source}/web-runtime.ts`), new Set(["./web-host-connections"])),
  );
  const module: WebRuntimeModule = await import(pathToFileURL(join(folder, "web-runtime.ts")).href);
  return module.createWebWorkspaceRuntime;
}

function cost(step: { ms: number; dials: number; compatibilityReads: number; httpCalls: number; httpBytes: number }) {
  return {
    ms: step.ms,
    dials: step.dials,
    compatibilityReads: step.compatibilityReads,
    httpCalls: step.httpCalls,
    httpBytes: step.httpBytes,
  };
}

async function run() {
  const module: WebRuntimeModule = await import(pathToFileURL(WEB_RUNTIME).href);
  const result = await scenario(module.createWebWorkspaceRuntime, true, check);
  const ref = baselineArgument();
  const baseline = ref ? await scenario(await baselineRuntime(ref), false, () => undefined) : null;

  const switchAfter = cost(result.steps.switchTo);
  const freshDial = cost(result.steps.coldOpen);
  check(
    "(d) a reused switch is faster and sends fewer HTTP calls and bytes than a fresh dial",
    switchAfter.ms < freshDial.ms &&
      switchAfter.httpCalls < freshDial.httpCalls &&
      switchAfter.httpBytes < freshDial.httpBytes,
    { freshDial, switchAfter },
  );
  if (baseline) {
    const switchBefore = cost(baseline.steps.switchTo);
    check(
      `(d) a switch sends fewer HTTP calls and bytes than ${ref}`,
      switchAfter.httpCalls < switchBefore.httpCalls && switchAfter.httpBytes < switchBefore.httpBytes,
      { switchBefore, switchAfter },
    );
  }

  const passed = checks.every((entry) => entry.passed);
  await mkdir(OUT, { recursive: true });
  const report = join(OUT, "report.json");
  const compare = (name: keyof typeof result.steps) => ({
    before: baseline ? baseline.steps[name] : null,
    after: result.steps[name],
  });
  await writeFile(
    report,
    `${JSON.stringify(
      {
        status: passed ? "passed" : "failed",
        baseline: ref,
        model: {
          roundTripMs: ROUND_TRIP_MS,
          dialRoundTrips: DIAL_ROUND_TRIPS,
          agentsPerHost: 40,
          notVerified: [
            "real WebRTC data channels and the Signal dial (the host peer is a scripted fake)",
            "the real host Team API (the fake host serves compatibility, GET /v1/agents and a real SyncHub for agents.v1)",
            "the extension's first read through sync (apps/browser-extension/src/workspace.ts)",
          ],
        },
        comparison: {
          background: compare("background"),
          switchTo: compare("switchTo"),
          demotion: compare("demotion"),
          switchBack: compare("switchBack"),
          missedChange: compare("missedChange"),
          coldOpen: compare("coldOpen"),
        },
        fullAgentListBytes: result.fullAgentListBytes,
        after: result,
        before: baseline,
        checks,
      },
      null,
      2,
    )}\n`,
  );
  for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  process.stdout.write(`${report}\n`);
  process.exit(passed ? 0 : 1);
}

await run();
