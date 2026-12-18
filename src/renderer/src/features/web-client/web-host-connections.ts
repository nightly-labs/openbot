import {
  type AgentEvent,
  type AgentNotificationLevelsSnapshot,
  type ChannelSummary,
  type ClientAgentSummary,
  isClientAgentSummary,
  type NotificationRules,
  type RemoveNotificationExceptionInput,
  type ServerNotificationLevel,
  type SetAgentNotificationLevelInput,
  type SetNotificationDefaultsInput,
  type SetNotificationExceptionInput,
  type TeamRealtimeEvent,
} from "@openbot/contracts/ipc";
import { guardedListDecoder } from "@openbot/contracts/ipc-decoding";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_NOTIFICATION_LEVELS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-notification-levels-v1";
import { supportsTeamCapability } from "@openbot/contracts/team-protocol/current";
import { FOLLOW_UPS_CAPABILITY } from "@openbot/contracts/team-protocol/follow-ups-v1";
import { NOTIFICATION_RULES_CAPABILITY } from "@openbot/contracts/team-protocol/notification-rules-v1";
import { ASSISTANCE_CAPABILITY } from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import { SERVER_SAFE_MODE_CAPABILITY } from "@openbot/contracts/team-protocol/server-safe-mode-v1";
import { SYNC_CAPABILITY } from "@openbot/contracts/team-protocol/sync-v1";
import { runTeamEffect } from "@openbot/team-client";
import { agentEventCanNotify } from "@openbot/team-client/agent-notifications";
import { type AgentsSync, createAgentsSync } from "@openbot/team-client/client-sync";
import type { RemoteTeamHost } from "@openbot/team-client/remote-directory";
import type { createRemoteTeamPeer, RemoteTeamPeerActions } from "@openbot/team-client/remote-peer";
import { createRemoteConnectionRecovery } from "@openbot/team-client/remote-recovery";
import {
  listAgentNotificationLevels,
  readNotificationRules,
  removeNotificationException,
  setAgentNotificationLevel,
  setNotificationDefaults,
  setNotificationException,
  setOwnServerNotificationLevel,
} from "@openbot/team-client/team-admin-requests";
import { type TeamApiRequest, teamChannelsApi } from "@openbot/team-client/team-api-requests";
import { currentText } from "@openbot/ui/text";
import { referenceFrom } from "@openbot/user-errors";
import { Effect } from "effect";
import { agentPictureDataUrl, agentPicturePath, keepSavedAgentPictures, readAgentPicture } from "./web-agent-pictures";
import { readWebHostCompatibility } from "./web-host-compatibility";
import {
  type acquireWebHostLock,
  decodeWebHostTabMessage,
  type WebHostState,
  type WebHostTabMessage,
} from "./web-host-lock";

const RELEASED_HOST_REST_MS = 30_000;
const AGENTS_SYNC_WAIT_MS = 5_000;

type Peer = ReturnType<typeof createRemoteTeamPeer>;
type PeerActions = Parameters<typeof createRemoteTeamPeer>[0];
export type WebHostCompatibility = Awaited<ReturnType<typeof readWebHostCompatibility>>;

interface WebHostHandover {
  peer: Peer;
  actions: PeerActions;
  releaseLock: () => void;
  compatibility: WebHostCompatibility;
  agentsSync: AgentsSync | null;
}

export interface WebHostDemotion extends WebHostHandover {
  host: RemoteTeamHost;
}

export class WebHostRequestError extends Error {
  constructor(
    message: string,
    readonly reference: string | null,
  ) {
    super(message);
  }
}

interface HostEntry {
  host: RemoteTeamHost;
  stop: AbortController;
  releaseLock: (() => void) | null;
  peer: Peer | null;
  actions: PeerActions | null;
  recovery: ReturnType<typeof createRemoteConnectionRecovery> | null;
  connecting: Promise<unknown> | null;
  endingSessions: Set<Promise<void>>;
  incompatible: boolean;
  capabilities: readonly string[] | null;
  compatibility: WebHostCompatibility | null;
  agents: ClientAgentSummary[];
  agentsRevision: number;
  agentsSync: AgentsSync | null;
  agentsStop: (() => void) | null;
}

export type WebHostNotice = Extract<
  AgentEvent,
  {
    type:
      | "prompt"
      | "approval"
      | "browser-takeover-requested"
      | "turn-completed"
      | "error"
      | "agent-input-resolved"
      | "browser-takeover-resolved"
      | "runtime-snapshot"
      | "follow-ups-changed"
      | "agent-access-changed"
      | "usage-limit-reached";
  }
>;

function isWebHostNotice(event: AgentEvent | TeamRealtimeEvent): event is WebHostNotice {
  return (
    agentEventCanNotify(event) ||
    event.type === "agent-input-resolved" ||
    event.type === "browser-takeover-resolved" ||
    event.type === "runtime-snapshot" ||
    event.type === "follow-ups-changed" ||
    event.type === "agent-access-changed" ||
    event.type === "usage-limit-reached"
  );
}

export function webHostNotice(event: AgentEvent | TeamRealtimeEvent): WebHostNotice | null {
  if (event.type === "thread-turn-completed") return event.routine ? event.turn : null;
  return isWebHostNotice(event) ? event : null;
}

export interface WebHostConnections {
  setHosts(hosts: readonly RemoteTeamHost[]): void;
  select(hostId: string | null): Promise<void>;
  demote(demoted: WebHostDemotion): boolean;
  handOver(hostId: string): WebHostHandover | null;
  holdSelected(hostId: string, held: boolean): void;
  reportSelected(hostId: string, state: WebHostState): void;
  refresh(): void;
  hostPresence(hostId: string, online: boolean): void;
  hostPresenceCleared(hostId: string): void;
  agentNotificationLevels(hostId: string): Promise<AgentNotificationLevelsSnapshot>;
  followUpRequest(hostId: string, assistance?: boolean): TeamApiRequest | undefined;
  notificationSettings(hostId: string): Promise<WebHostNotificationSettings>;
  agentPicture(hostId: string, agentId: string, source: string): Promise<string>;
  setAgentNotificationLevel(
    hostId: string,
    input: SetAgentNotificationLevelInput,
  ): Promise<AgentNotificationLevelsSnapshot>;
  setOwnServerNotificationLevel(
    hostId: string,
    level: ServerNotificationLevel | null,
  ): Promise<AgentNotificationLevelsSnapshot>;
  notificationRules(hostId: string): Promise<NotificationRules | null>;
  notificationRulesSettings(hostId: string): Promise<WebHostNotificationRules>;
  setNotificationDefaults(hostId: string, input: SetNotificationDefaultsInput): Promise<NotificationRules>;
  setNotificationException(hostId: string, input: SetNotificationExceptionInput): Promise<NotificationRules>;
  removeNotificationException(hostId: string, input: RemoveNotificationExceptionInput): Promise<NotificationRules>;
  dispose(): Promise<void>;
}

export interface WebHostNotificationSettings {
  agents: ClientAgentSummary[];
  levels: AgentNotificationLevelsSnapshot | null;
}

export interface WebHostNotificationRules {
  agents: ClientAgentSummary[];
  channels: ChannelSummary[];
  rules: NotificationRules | null;
}

export function createWebHostConnections(options: {
  accountId: string;
  channel: BroadcastChannel;
  actions: Pick<RemoteTeamPeerActions, "getBootstrap" | "endSession">;
  createPeer: typeof createRemoteTeamPeer;
  peerOptions?: Pick<
    NonNullable<Parameters<typeof createRemoteTeamPeer>[1]>,
    "hostProtocols" | "clientProtocol" | "clientKind" | "wireSavings" | "conditionalReads" | "syncOnlyReload"
  >;
  acquireHostLock: typeof acquireWebHostLock;
  pinHostKey(host: RemoteTeamHost): void;
  onState(hostId: string, state: WebHostState): void;
  onSessionRevoked(): void;
  onNotice?(hostId: string, event: WebHostNotice, agents: ClientAgentSummary[]): void;
}): WebHostConnections {
  const { channel } = options;
  const entries = new Map<string, HostEntry>();
  const states = new Map<string, WebHostState>();
  const restingUntil = new Map<string, number>();
  const restTimers = new Set<ReturnType<typeof setTimeout>>();
  let hosts: readonly RemoteTeamHost[] = [];
  let selected: { hostId: string; state: WebHostState; held: boolean } | null = null;
  let disposed = false;

  function post(message: WebHostTabMessage): void {
    try {
      channel.postMessage(message);
    } catch {}
  }
  function setState(hostId: string, state: WebHostState, local = true): void {
    if (states.get(hostId) === state) return;
    states.set(hostId, state);
    options.onState(hostId, state);
    if (local) post({ type: "state", hostId, state });
  }
  function holds(hostId: string): boolean {
    return Boolean(entries.get(hostId)?.releaseLock) || (selected?.hostId === hostId && selected.held);
  }

  function newEntry(host: RemoteTeamHost): HostEntry {
    return {
      host,
      stop: new AbortController(),
      releaseLock: null,
      peer: null,
      actions: null,
      recovery: null,
      connecting: null,
      endingSessions: new Set(),
      incompatible: false,
      capabilities: null,
      compatibility: null,
      agents: [],
      agentsRevision: 0,
      agentsSync: null,
      agentsStop: null,
    };
  }

  function start(host: RemoteTeamHost): void {
    const entry = newEntry(host);
    entries.set(host.hostId, entry);
    options.acquireHostLock(options.accountId, host.hostId, { wait: entry.stop.signal }).then(
      (release) => {
        if (entries.get(host.hostId) !== entry) {
          release();
          return;
        }
        entry.releaseLock = release;
        connect(entry);
      },
      () => undefined,
    );
  }

  function adopt(demoted: WebHostDemotion): boolean {
    const { host } = demoted;
    const listed = hosts.find((item) => item.hostId === host.hostId);
    if (
      disposed ||
      !listed ||
      listed.hidden === true ||
      listed.devicePublicKey !== host.devicePublicKey ||
      selected?.hostId === host.hostId ||
      entries.has(host.hostId) ||
      (restingUntil.get(host.hostId) ?? 0) > Date.now()
    )
      return false;
    const entry = newEntry(listed);
    entry.releaseLock = demoted.releaseLock;
    entry.compatibility = demoted.compatibility;
    entries.set(host.hostId, entry);
    demoted.peer.setWaitForHost(true);
    if (demoted.agentsSync) watchAgents(entry, demoted.agentsSync);
    connect(entry, demoted);
    return true;
  }

  function orderedAgents(previous: readonly ClientAgentSummary[], values: readonly ClientAgentSummary[]) {
    const rank = new Map(previous.map((agent, index) => [agent.id, index] as const));
    const place = (agent: ClientAgentSummary) => rank.get(agent.id) ?? rank.size;
    return [...values].sort((left, right) => place(left) - place(right));
  }

  function dropAgentsSync(entry: HostEntry): void {
    entry.agentsStop?.();
    entry.agentsSync?.client.dispose();
    entry.agentsStop = null;
    entry.agentsSync = null;
  }

  function watchAgents(entry: HostEntry, agentsSync: AgentsSync): void {
    entry.agentsSync = agentsSync;
    const { agents } = agentsSync;
    const changed = () => {
      if (entries.get(entry.host.hostId) !== entry || entry.agentsSync !== agentsSync) return;
      const status = agents.status();
      if (status === "unavailable") {
        dropAgentsSync(entry);
        void readAgents(entry);
        return;
      }
      if (status !== "synced") return;
      entry.agents = orderedAgents(entry.agents, agents.values());
      entry.agentsRevision += 1;
    };
    entry.agentsStop = agents.subscribe(changed);
    changed();
  }

  function refreshAgents(entry: HostEntry, peer: Peer): void {
    if (!options.onNotice) return;
    if (!entry.capabilities?.includes(SYNC_CAPABILITY)) {
      void readAgents(entry);
      return;
    }
    if (entry.agentsSync) entry.agentsSync.client.resubscribe();
    else
      watchAgents(
        entry,
        createAgentsSync((message) => peer.sendSync(message)),
      );
  }

  function connect(entry: HostEntry, reuse?: { peer: Peer; actions: PeerActions }): void {
    const { host } = entry;
    const failed = (message: string | null | undefined, reference: string | undefined) =>
      new WebHostRequestError(message ?? currentText().t("webClient.error.connectionUnavailable"), reference ?? null);
    const actions: PeerActions = {
      current: {
        getBootstrap: options.actions.getBootstrap,
        endSession(sessionId) {
          const ending = options.actions.endSession(sessionId);
          entry.endingSessions.add(ending);
          void ending.then(
            () => entry.endingSessions.delete(ending),
            () => entry.endingSessions.delete(ending),
          );
          return ending;
        },
        async onConnectionUpdate(update) {
          if (entries.get(host.hostId) !== entry) return;
          if (update.state === "online" && update.resync && !entry.incompatible && entry.capabilities)
            refreshAgents(entry, peer);
          if (update.hostOffline) setState(host.hostId, "offline");
          if (update.state !== "offline") return;
          entry.agentsSync?.client.pause();
          if (update.code === "session_revoked") options.onSessionRevoked();
          if (update.code === "protocol_error") entry.recovery?.suspend(failed(update.message, update.reference));
          else entry.recovery?.offline(failed(update.message, update.reference));
        },
        async onTeamEvent(_hostId, event) {
          if (entries.get(host.hostId) !== entry) return;
          if (event.type === "agents-changed") {
            entry.agents = event.agents;
            entry.agentsRevision += 1;
          } else {
            const notice = webHostNotice(event);
            if (notice) options.onNotice?.(host.hostId, notice, entry.agents);
          }
        },
        async onSyncEvent(_hostId, event) {
          if (entries.get(host.hostId) === entry) entry.agentsSync?.client.receive(event);
        },
      },
    };
    if (reuse) reuse.actions.current = actions.current;
    const peerActions = reuse?.actions ?? actions;
    const peer = reuse?.peer ?? options.createPeer(peerActions, { ...options.peerOptions, waitForHost: true });
    entry.actions = peerActions;
    entry.peer = peer;
    const recovery = createRemoteConnectionRecovery(
      async () => {
        entry.incompatible = false;
        entry.capabilities = null;
        try {
          options.pinHostKey(host);
        } catch (error) {
          recovery.suspend(error);
          return;
        }
        const connecting = peer.execute({
          id: crypto.randomUUID(),
          type: "connect",
          hostId: host.hostId,
          hostPublicKey: host.devicePublicKey,
        });
        entry.connecting = connecting;
        const connected = await connecting;
        if (!connected.ok) throw failed(connected.error, connected.reference);
        const known = connected.kept === true ? entry.compatibility : null;
        const compatibility =
          known ??
          (await readWebHostCompatibility(async () => {
            const response = await peer.execute({
              id: crypto.randomUUID(),
              type: "request",
              method: "GET",
              path: TEAM_API_ROUTES.compatibility,
              body: {},
            });
            if (!response.ok || (response.status ?? 500) >= 400)
              throw failed(
                response.error,
                response.status === undefined
                  ? response.reference
                  : (referenceFrom("http", response.status) ?? undefined),
              );
            return response.body;
          }));
        entry.compatibility = compatibility;
        const { support, negotiated } = compatibility;
        if (negotiated.update || support.capabilities.includes(SERVER_SAFE_MODE_CAPABILITY)) {
          entry.incompatible = true;
          recovery.suspend();
        } else {
          entry.capabilities = support.capabilities;
          if (!known || !agentsLive(entry)) refreshAgents(entry, peer);
        }
      },
      () => undefined,
      (status) => {
        if (entries.get(host.hostId) !== entry) return;
        setState(
          host.hostId,
          status.phase === "online"
            ? "online"
            : status.phase === "connecting"
              ? "connecting"
              : status.phase === "suspended"
                ? entry.incompatible
                  ? "incompatible"
                  : "error"
                : "offline",
        );
      },
    );
    entry.recovery = recovery;
    recovery.setActive(true);
  }

  function hostRequest(hostId: string): { entry: HostEntry; request: TeamApiRequest } {
    const entry = entries.get(hostId);
    const peer = entry?.peer;
    if (!entry?.capabilities || !peer)
      throw new WebHostRequestError(currentText().t("webClient.error.connectionUnavailable"), null);
    const request: TeamApiRequest = async (method, path, decode, body = {}) => {
      const response = await peer.execute({ id: crypto.randomUUID(), type: "request", method, path, body });
      if (!response.ok || (response.status ?? 500) >= 400)
        throw new WebHostRequestError(
          response.error ?? currentText().t("webClient.error.requestIncomplete"),
          response.status === undefined ? (response.reference ?? null) : referenceFrom("http", response.status),
        );
      return decode(response.body);
    };
    return { entry, request };
  }

  function rulesRequest(hostId: string): { entry: HostEntry; request: TeamApiRequest } {
    const found = hostRequest(hostId);
    if (!found.entry.capabilities?.includes(NOTIFICATION_RULES_CAPABILITY))
      throw new Error(currentText().t("error.team.notificationRulesUnsupported"));
    return found;
  }

  async function readAgents(entry: HostEntry): Promise<void> {
    const revision = entry.agentsRevision;
    try {
      const response = await entry.peer?.execute({
        id: crypto.randomUUID(),
        type: "request",
        method: "GET",
        path: TEAM_API_ROUTES.agents.all,
        body: {},
      });
      if (entries.get(entry.host.hostId) !== entry || !response?.ok || (response.status ?? 500) >= 400) return;
      if (entry.agentsRevision !== revision) return;
      entry.agents = guardedListDecoder(isClientAgentSummary, "teammates")(response.body);
    } catch {}
  }

  function agentsLive(entry: HostEntry): boolean {
    const status = entry.agentsSync?.agents.status();
    return status === "synced" || status === "syncing";
  }

  function agentsKnown(entry: HostEntry): boolean {
    return entry.agents.length > 0 || entry.agentsSync?.agents.status() === "synced";
  }

  async function settleAgents(entry: HostEntry): Promise<void> {
    const handle = entry.agentsSync?.agents;
    if (agentsKnown(entry)) return;
    if (handle?.status() === "syncing")
      await new Promise<void>((done) => {
        const finish = () => {
          clearTimeout(timer);
          stop();
          done();
        };
        const timer = setTimeout(finish, AGENTS_SYNC_WAIT_MS);
        const stop = handle.subscribe(() => {
          if (handle.status() !== "syncing") finish();
        });
      });
    if (!agentsKnown(entry)) await readAgents(entry);
  }

  async function stop(hostId: string): Promise<void> {
    const entry = entries.get(hostId);
    if (!entry) return;
    entries.delete(hostId);
    entry.stop.abort();
    entry.recovery?.dispose();
    dropAgentsSync(entry);
    try {
      await entry.peer?.dispose();
      await entry.connecting?.catch(() => undefined);
      await Promise.allSettled([...entry.endingSessions]);
    } finally {
      entry.releaseLock?.();
    }
  }

  function sync(): void {
    if (disposed) return;
    const listed = new Map(hosts.map((host) => [host.hostId, host]));
    for (const [hostId, entry] of entries) {
      const host = listed.get(hostId);
      if (
        !host ||
        host.hidden === true ||
        hostId === selected?.hostId ||
        host.devicePublicKey !== entry.host.devicePublicKey
      )
        void stop(hostId);
    }
    const now = Date.now();
    for (const host of hosts) {
      if (host.hidden === true || host.hostId === selected?.hostId || entries.has(host.hostId)) continue;
      if ((restingUntil.get(host.hostId) ?? 0) > now) continue;
      restingUntil.delete(host.hostId);
      start(host);
    }
  }

  function listen(event: MessageEvent): void {
    const message = decodeWebHostTabMessage(event.data);
    if (!message || disposed) return;
    if (message.type === "query") {
      for (const [hostId, entry] of entries) {
        const state = states.get(hostId);
        if (entry.releaseLock && state) post({ type: "state", hostId, state });
      }
      if (selected?.held) post({ type: "state", hostId: selected.hostId, state: selected.state });
    } else if (message.type === "state") {
      if (!holds(message.hostId)) setState(message.hostId, message.state, false);
    } else if ((message.type === "release" || message.type === "take") && entries.has(message.hostId)) {
      restingUntil.set(message.hostId, Date.now() + RELEASED_HOST_REST_MS);
      const timer = setTimeout(() => {
        restTimers.delete(timer);
        sync();
      }, RELEASED_HOST_REST_MS);
      restTimers.add(timer);
      void stop(message.hostId);
    }
  }
  channel.addEventListener("message", listen);
  post({ type: "query" });

  return {
    setHosts(next) {
      hosts = [...next];
      for (const hostId of states.keys()) {
        if (!hosts.some((host) => host.hostId === hostId)) states.delete(hostId);
      }
      sync();
    },
    async select(hostId) {
      const previous = selected?.hostId ?? null;
      selected = hostId === null ? null : { hostId, state: "connecting", held: false };
      if (previous !== hostId && previous) {
        states.delete(previous);
        options.onState(previous, "unknown");
      }
      if (hostId !== null) await stop(hostId);
      if (previous !== hostId) sync();
    },
    demote: adopt,
    handOver(hostId) {
      const entry = entries.get(hostId);
      const { peer, actions, releaseLock, compatibility } = entry ?? {};
      if (
        !entry ||
        !peer ||
        !actions ||
        !releaseLock ||
        !compatibility ||
        !entry.capabilities ||
        states.get(hostId) !== "online"
      )
        return null;
      entries.delete(hostId);
      entry.stop.abort();
      entry.recovery?.dispose();
      entry.agentsStop?.();
      const { agentsSync } = entry;
      entry.agentsStop = null;
      entry.agentsSync = null;
      return { peer, actions, releaseLock, compatibility, agentsSync };
    },
    holdSelected(hostId, held) {
      if (selected?.hostId !== hostId || selected.held === held) return;
      selected.held = held;
      if (held) post({ type: "state", hostId, state: selected.state });
    },
    reportSelected(hostId, state) {
      if (selected?.hostId !== hostId || selected.state === state) return;
      selected.state = state;
      if (selected.held) post({ type: "state", hostId, state });
    },
    refresh() {
      for (const entry of entries.values()) entry.recovery?.refresh();
    },
    hostPresence(hostId, online) {
      const recovery = entries.get(hostId)?.recovery;
      if (!recovery) return;
      if (online) recovery.hostOnline();
      else if (recovery.hostOffline()) setState(hostId, "offline");
    },
    hostPresenceCleared(hostId) {
      entries.get(hostId)?.recovery?.hostPresenceCleared();
    },
    async agentNotificationLevels(hostId) {
      const { entry, request } = hostRequest(hostId);
      if (!entry.capabilities?.includes(AGENT_NOTIFICATION_LEVELS_CAPABILITY)) return { server: null, agents: [] };
      return runTeamEffect(listAgentNotificationLevels(request).pipe(Effect.mapError((error) => error.cause)));
    },
    followUpRequest(hostId, assistance) {
      const entry = entries.get(hostId);
      return entry?.peer &&
        supportsTeamCapability(entry.capabilities ?? [], assistance ? ASSISTANCE_CAPABILITY : FOLLOW_UPS_CAPABILITY)
        ? hostRequest(hostId).request
        : undefined;
    },
    async notificationSettings(hostId) {
      const { entry, request } = hostRequest(hostId);
      await settleAgents(entry);
      if (entry.agents.length > 0)
        void keepSavedAgentPictures(
          options.accountId,
          hostId,
          entry.agents.map((agent) => agent.id),
        );
      const levels = entry.capabilities?.includes(AGENT_NOTIFICATION_LEVELS_CAPABILITY)
        ? await runTeamEffect(listAgentNotificationLevels(request).pipe(Effect.mapError((error) => error.cause)))
        : null;
      return { agents: entry.agents, levels };
    },
    async agentPicture(hostId, agentId, source) {
      const { request } = hostRequest(hostId);
      return readAgentPicture(options.accountId, hostId, agentId, source, () =>
        request("GET", agentPicturePath(agentId, source), agentPictureDataUrl),
      );
    },
    async setAgentNotificationLevel(hostId, input) {
      const { entry, request } = hostRequest(hostId);
      if (!entry.capabilities?.includes(AGENT_NOTIFICATION_LEVELS_CAPABILITY))
        throw new Error(currentText().t("error.team.agentNotificationLevelsUnsupported"));
      return runTeamEffect(setAgentNotificationLevel(request, input).pipe(Effect.mapError((error) => error.cause)));
    },
    async setOwnServerNotificationLevel(hostId, level) {
      const { entry, request } = hostRequest(hostId);
      if (!entry.capabilities?.includes(AGENT_NOTIFICATION_LEVELS_CAPABILITY))
        throw new Error(currentText().t("error.team.agentNotificationLevelsUnsupported"));
      return runTeamEffect(setOwnServerNotificationLevel(request, level).pipe(Effect.mapError((error) => error.cause)));
    },
    async notificationRules(hostId) {
      const { entry, request } = hostRequest(hostId);
      if (!entry.capabilities?.includes(NOTIFICATION_RULES_CAPABILITY)) return null;
      return runTeamEffect(readNotificationRules(request).pipe(Effect.mapError((error) => error.cause)));
    },
    async notificationRulesSettings(hostId) {
      const { entry, request } = hostRequest(hostId);
      if (!entry.capabilities?.includes(NOTIFICATION_RULES_CAPABILITY))
        return { agents: [], channels: [], rules: null };
      await settleAgents(entry);
      const [rules, channels] = await Promise.all([
        runTeamEffect(readNotificationRules(request).pipe(Effect.mapError((error) => error.cause))),
        teamChannelsApi(request)
          .listChannels()
          .catch((): ChannelSummary[] => []),
      ]);
      return { agents: entry.agents, channels, rules };
    },
    async setNotificationDefaults(hostId, input) {
      const { request } = rulesRequest(hostId);
      return runTeamEffect(setNotificationDefaults(request, input).pipe(Effect.mapError((error) => error.cause)));
    },
    async setNotificationException(hostId, input) {
      const { request } = rulesRequest(hostId);
      return runTeamEffect(setNotificationException(request, input).pipe(Effect.mapError((error) => error.cause)));
    },
    async removeNotificationException(hostId, input) {
      const { request } = rulesRequest(hostId);
      return runTeamEffect(removeNotificationException(request, input).pipe(Effect.mapError((error) => error.cause)));
    },
    async dispose() {
      disposed = true;
      channel.removeEventListener("message", listen);
      for (const timer of restTimers) clearTimeout(timer);
      restTimers.clear();
      await Promise.all([...entries.keys()].map(stop));
    },
  };
}
