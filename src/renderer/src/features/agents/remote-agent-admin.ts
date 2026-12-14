import type {
  AgentAdminSettings,
  AgentBackgroundWorkerSettings,
  AgentBackupModelSettings,
  AgentBackupModels,
  AgentBuiltinMemorySettings,
  AgentFastModeSettings,
  AgentHostSettings,
  AgentNewChatSettings,
  AgentPlanCardSettings,
  AgentUsageLimitReturn,
  AgentWorkerModel,
  BusyMessageMode,
  ServerSummary,
  UpdateAgentAdminSettingsInput,
  UpdateAgentBackgroundWorkerInput,
  UpdateAgentHostSettingsInput,
  UpdateAgentInput,
} from "@openbot/contracts/ipc";
import { AGENT_ADMIN_CAPABILITY } from "@openbot/contracts/team-protocol/agent-admin-v1";
import { AGENT_BACKGROUND_WORKER_CAPABILITY } from "@openbot/contracts/team-protocol/agent-background-worker-v1";
import { AGENT_BACKUP_MODELS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-backup-models-v1";
import { AGENT_BUILTIN_MEMORY_CAPABILITY } from "@openbot/contracts/team-protocol/agent-builtin-memory-v1";
import { AGENT_FAST_MODE_CAPABILITY } from "@openbot/contracts/team-protocol/agent-fast-mode-v1";
import { AGENT_HOST_SETTINGS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-host-settings-v1";
import { AGENT_NEW_CHAT_CAPABILITY } from "@openbot/contracts/team-protocol/agent-new-chat-v1";
import { AGENT_PLAN_CARD_CAPABILITY } from "@openbot/contracts/team-protocol/agent-plan-card-v1";
import { AGENT_SPEED_CAPABILITY } from "@openbot/contracts/team-protocol/agent-speed-v1";
import { currentText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, untrack } from "solid-js";
import { serverCanAdminister, serverSupportsCapability } from "../servers/server-capabilities";
import { type AgentsPort, agentsPort } from "./agents-port";

export type RemoteAgentAdminCalls = Pick<
  AgentsPort["agent"],
  | "getAgentAdminSettings"
  | "updateAgentAdminSettings"
  | "getAgentHostSettings"
  | "updateAgentHostSettings"
  | "getAgentBackupModels"
  | "updateAgentBackupModels"
  | "getAgentNewChat"
  | "updateAgentNewChat"
  | "getAgentPlanCard"
  | "updateAgentPlanCard"
  | "getAgentBackgroundWorker"
  | "updateAgentBackgroundWorker"
  | "getAgentBuiltinMemory"
  | "updateAgentBuiltinMemory"
  | "getAgentFastMode"
  | "updateAgentFastMode"
>;

function serverCanAdministerAgents(server: ServerSummary | undefined): server is ServerSummary {
  return serverCanAdminister(server, AGENT_ADMIN_CAPABILITY);
}

const MAX_CACHED_AGENTS = 64;

interface CachedAgentAdmin {
  serverId: string;
  connectionKey: string;
  updatedAt?: string | null | undefined;
  settings?: AgentAdminSettings;
  hostSettings?: AgentHostSettings;
  backupModels?: AgentBackupModelSettings;
  newChat?: AgentNewChatSettings;
  planCard?: AgentPlanCardSettings;
  backgroundWorker?: AgentBackgroundWorkerSettings;
  builtinMemory?: AgentBuiltinMemorySettings;
  fastMode?: AgentFastModeSettings;
}

interface RemoteAdminSelection {
  requestKey: string;
  serverId: string;
  agentId: string;
  online: boolean;
  connectionKey: string;
  updatedAt: string | null;
  admin: boolean;
  host: boolean;
  backup: boolean;
  newChat: boolean;
  planCard: boolean;
  backgroundWorker: boolean;
  builtinMemory: boolean;
  fastMode: boolean;
}

function sameSelection(left: RemoteAdminSelection | null, right: RemoteAdminSelection | null): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  return (
    left.requestKey === right.requestKey &&
    left.online === right.online &&
    left.connectionKey === right.connectionKey &&
    left.updatedAt === right.updatedAt &&
    left.admin === right.admin &&
    left.host === right.host &&
    left.backup === right.backup &&
    left.newChat === right.newChat &&
    left.planCard === right.planCard &&
    left.backgroundWorker === right.backgroundWorker &&
    left.builtinMemory === right.builtinMemory &&
    left.fastMode === right.fastMode
  );
}

function sameJson(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function createRemoteAgentAdmin(
  target: () => { server: ServerSummary; agentId: string; updatedAt?: string | null } | null,
  calls: () => RemoteAgentAdminCalls = () => agentsPort().agent,
) {
  const cache = new Map<string, CachedAgentAdmin>();
  const [cacheRevision, setCacheRevision] = createSignal(0);
  const bumpCache = () => setCacheRevision((revision) => revision + 1);

  const selection = createMemo<RemoteAdminSelection | null>(
    () => {
      const current = target();
      if (current?.server.kind !== "remote") return null;
      const { server, agentId } = current;
      return {
        requestKey: JSON.stringify([server.id, agentId]),
        serverId: server.id,
        agentId,
        online: server.state === "online",
        connectionKey: String(server.connectionSequence ?? 0),
        updatedAt: current.updatedAt ?? null,
        admin: serverCanAdministerAgents(server),
        host: serverCanAdminister(server, AGENT_HOST_SETTINGS_CAPABILITY),
        backup: serverCanAdminister(server, AGENT_BACKUP_MODELS_CAPABILITY),
        newChat: serverCanAdminister(server, AGENT_NEW_CHAT_CAPABILITY),
        planCard: serverCanAdminister(server, AGENT_PLAN_CARD_CAPABILITY),
        backgroundWorker: serverCanAdminister(server, AGENT_BACKGROUND_WORKER_CAPABILITY),
        builtinMemory: serverCanAdminister(server, AGENT_BUILTIN_MEMORY_CAPABILITY),
        fastMode: serverHasFastMode(server),
      };
    },
    { equals: sameSelection },
  );

  const activeEntry = createMemo<CachedAgentAdmin | null>(() => {
    cacheRevision();
    const current = selection();
    if (!current?.online) return null;
    const entry = cache.get(current.requestKey);
    return entry && entry.connectionKey === current.connectionKey ? entry : null;
  });

  const currentHostSettings = () => (selection()?.host ? (activeEntry()?.hostSettings ?? null) : null);

  function dropServerCache(serverId: string): boolean {
    let removed = false;
    for (const [entryKey, entry] of [...cache]) {
      if (entry.serverId !== serverId) continue;
      cache.delete(entryKey);
      removed = true;
    }
    return removed;
  }

  function touchCache(requestKey: string, entry: CachedAgentAdmin): void {
    cache.delete(requestKey);
    cache.set(requestKey, entry);
    for (const oldestKey of cache.keys()) {
      if (cache.size <= MAX_CACHED_AGENTS) break;
      cache.delete(oldestKey);
    }
  }

  function updateCachedField<Field extends keyof Omit<CachedAgentAdmin, "serverId" | "connectionKey" | "updatedAt">>(
    serverId: string,
    agentId: string,
    field: Field,
    value: NonNullable<CachedAgentAdmin[Field]>,
  ): void {
    const requestKey = JSON.stringify([serverId, agentId]);
    const current = untrack(selection);
    const existing = cache.get(requestKey);
    const connectionKey = current?.serverId === serverId ? current.connectionKey : (existing?.connectionKey ?? "0");
    const base: CachedAgentAdmin =
      existing && existing.connectionKey === connectionKey ? existing : { serverId, connectionKey };
    touchCache(requestKey, { ...base, [field]: value });
    bumpCache();
  }

  let readGeneration = 0;
  let adminReadGeneration = 0;
  let hostReadGeneration = 0;
  let backupReadGeneration = 0;
  let newChatReadGeneration = 0;
  let planCardReadGeneration = 0;
  let backgroundWorkerReadGeneration = 0;
  let builtinMemoryReadGeneration = 0;
  let fastModeReadGeneration = 0;

  createEffect(selection, (current) => {
    const generation = ++readGeneration;
    if (!current) {
      if (cache.size > 0) {
        cache.clear();
        bumpCache();
      }
      return;
    }
    if (!current.online) {
      if (dropServerCache(current.serverId)) bumpCache();
      return;
    }
    const { requestKey, serverId, agentId, connectionKey, updatedAt } = current;
    const rawCached = cache.get(requestKey);
    const cached = rawCached && rawCached.connectionKey === connectionKey ? rawCached : undefined;
    if (rawCached && !cached) cache.delete(requestKey);
    const versionMatches = cached !== undefined && cached.updatedAt !== undefined && cached.updatedAt === updatedAt;
    if (cached) touchCache(requestKey, cached);

    const api = calls();
    const adminGen = ++adminReadGeneration;
    const hostGen = ++hostReadGeneration;
    const backupGen = ++backupReadGeneration;
    const newChatGen = ++newChatReadGeneration;
    const planCardGen = ++planCardReadGeneration;
    const backgroundWorkerGen = ++backgroundWorkerReadGeneration;
    const builtinMemoryGen = ++builtinMemoryReadGeneration;
    const fastModeGen = ++fastModeReadGeneration;

    const needAdmin = current.admin;
    const needHost = current.host;
    const needBackup = current.backup && !(versionMatches && cached.backupModels !== undefined);
    const needNewChat = current.newChat;
    const needPlanCard = current.planCard;
    const needBackgroundWorker = current.backgroundWorker && !(versionMatches && cached.backgroundWorker !== undefined);
    const needBuiltinMemory = current.builtinMemory && !(versionMatches && cached.builtinMemory !== undefined);
    const needFastMode = current.fastMode && !(versionMatches && cached.fastMode !== undefined);

    if (
      !needAdmin &&
      !needHost &&
      !needBackup &&
      !needNewChat &&
      !needPlanCard &&
      !needBackgroundWorker &&
      !needBuiltinMemory &&
      !needFastMode
    )
      return;

    const settled = <T>(promise: Promise<T> | null): Promise<T | null> =>
      promise ? promise.catch(() => null) : Promise.resolve(null);

    void Promise.all([
      settled(needAdmin ? api.getAgentAdminSettings(agentId, serverId) : null),
      settled(needHost ? api.getAgentHostSettings(agentId, serverId) : null),
      settled(needBackup ? api.getAgentBackupModels(agentId, serverId) : null),
      settled(needNewChat ? api.getAgentNewChat(agentId, serverId) : null),
      settled(needPlanCard ? api.getAgentPlanCard(agentId, serverId) : null),
      settled(needBackgroundWorker ? api.getAgentBackgroundWorker(agentId, serverId) : null),
      settled(needBuiltinMemory ? api.getAgentBuiltinMemory(agentId, serverId) : null),
      settled(needFastMode ? api.getAgentFastMode(agentId, serverId) : null),
    ]).then(([settings, hostSettings, backupModels, newChat, planCard, backgroundWorker, builtinMemory, fastMode]) => {
      if (generation !== readGeneration) return;
      const prior = cache.get(requestKey);
      const sameConnection = prior !== undefined && prior.connectionKey === connectionKey;
      const versionComplete =
        (!needBackup || backupModels !== null || backupGen !== backupReadGeneration) &&
        (!needBackgroundWorker ||
          backgroundWorker !== null ||
          backgroundWorkerGen !== backgroundWorkerReadGeneration) &&
        (!needBuiltinMemory || builtinMemory !== null || builtinMemoryGen !== builtinMemoryReadGeneration) &&
        (!needFastMode || fastMode !== null || fastModeGen !== fastModeReadGeneration);
      const nextUpdatedAt = versionComplete
        ? updatedAt
        : sameConnection && prior.updatedAt !== updatedAt
          ? prior.updatedAt
          : undefined;
      const entry: CachedAgentAdmin = sameConnection
        ? { ...prior, updatedAt: nextUpdatedAt }
        : { serverId, connectionKey, updatedAt: nextUpdatedAt };
      let changed = false;
      if (settings !== null && adminGen === adminReadGeneration) {
        if (!sameJson(entry.settings, settings)) changed = true;
        entry.settings = settings;
      }
      if (hostSettings !== null && hostGen === hostReadGeneration) {
        if (!sameJson(entry.hostSettings, hostSettings)) changed = true;
        entry.hostSettings = hostSettings;
      }
      if (backupModels !== null && backupGen === backupReadGeneration) {
        if (!sameJson(entry.backupModels, backupModels)) changed = true;
        entry.backupModels = backupModels;
      }
      if (newChat !== null && newChatGen === newChatReadGeneration) {
        if (!sameJson(entry.newChat, newChat)) changed = true;
        entry.newChat = newChat;
      }
      if (planCard !== null && planCardGen === planCardReadGeneration) {
        if (!sameJson(entry.planCard, planCard)) changed = true;
        entry.planCard = planCard;
      }
      if (backgroundWorker !== null && backgroundWorkerGen === backgroundWorkerReadGeneration) {
        if (!sameJson(entry.backgroundWorker, backgroundWorker)) changed = true;
        entry.backgroundWorker = backgroundWorker;
      }
      if (builtinMemory !== null && builtinMemoryGen === builtinMemoryReadGeneration) {
        if (!sameJson(entry.builtinMemory, builtinMemory)) changed = true;
        entry.builtinMemory = builtinMemory;
      }
      if (fastMode !== null && fastModeGen === fastModeReadGeneration) {
        if (!sameJson(entry.fastMode, fastMode)) changed = true;
        entry.fastMode = fastMode;
      }
      touchCache(requestKey, entry);
      if (changed) bumpCache();
    });
  });

  return {
    automation: (): boolean | undefined => currentHostSettings()?.allowAutomation,
    computerUse: (): boolean | undefined => currentHostSettings()?.computerUse,
    busyMessageMode: (): BusyMessageMode | null | undefined => currentHostSettings()?.busyMessageMode,
    defaultBusyMessageMode: (): BusyMessageMode | undefined => currentHostSettings()?.defaultBusyMessageMode,
    async updateHostSettings(input: UpdateAgentHostSettingsInput): Promise<void> {
      const server = target()?.server;
      if (server?.kind !== "remote" || !serverCanAdminister(server, AGENT_HOST_SETTINGS_CAPABILITY))
        throw new Error(currentText().t("agent.error.adminOnly"));
      const settings = await calls().updateAgentHostSettings(input, server.id);
      if (selection()?.requestKey === JSON.stringify([server.id, input.agentId])) hostReadGeneration += 1;
      updateCachedField(server.id, input.agentId, "hostSettings", settings);
    },
    backupModels: (): AgentBackupModels | null | undefined =>
      selection()?.backup ? activeEntry()?.backupModels?.backupModels : undefined,
    usageLimitReturn: (): AgentUsageLimitReturn | null | undefined =>
      selection()?.backup ? activeEntry()?.backupModels?.usageLimitReturn : undefined,
    async updateBackupModels(agentId: string, backupModels: AgentBackupModels | null): Promise<void> {
      const server = target()?.server;
      if (server?.kind !== "remote" || !serverCanAdminister(server, AGENT_BACKUP_MODELS_CAPABILITY))
        throw new Error(currentText().t("agent.error.adminOnly"));
      const settings = await calls().updateAgentBackupModels({ agentId, backupModels }, server.id);
      if (selection()?.requestKey === JSON.stringify([server.id, agentId])) backupReadGeneration += 1;
      updateCachedField(server.id, agentId, "backupModels", settings);
    },
    allowNewChat: (): boolean | undefined => (selection()?.newChat ? activeEntry()?.newChat?.allowNewChat : undefined),
    async updateNewChat(agentId: string, allowNewChat: boolean): Promise<void> {
      const server = target()?.server;
      if (server?.kind !== "remote" || !serverCanAdminister(server, AGENT_NEW_CHAT_CAPABILITY))
        throw new Error(currentText().t("agent.error.adminOnly"));
      const settings = await calls().updateAgentNewChat({ agentId, allowNewChat }, server.id);
      if (selection()?.requestKey === JSON.stringify([server.id, agentId])) newChatReadGeneration += 1;
      updateCachedField(server.id, agentId, "newChat", settings);
    },
    quickAcknowledgement: (): boolean | undefined =>
      selection()?.planCard ? activeEntry()?.planCard?.quickAcknowledgement : undefined,
    async updatePlanCard(agentId: string, quickAcknowledgement: boolean): Promise<void> {
      const server = target()?.server;
      if (server?.kind !== "remote" || !serverCanAdminister(server, AGENT_PLAN_CARD_CAPABILITY))
        throw new Error(currentText().t("agent.error.adminOnly"));
      const settings = await calls().updateAgentPlanCard({ agentId, quickAcknowledgement }, server.id);
      if (selection()?.requestKey === JSON.stringify([server.id, agentId])) planCardReadGeneration += 1;
      updateCachedField(server.id, agentId, "planCard", settings);
    },
    backgroundWorkerLoaded: (): boolean =>
      selection()?.backgroundWorker === true && activeEntry()?.backgroundWorker !== undefined,
    preferBackgroundTasks: (): boolean | undefined =>
      selection()?.backgroundWorker ? activeEntry()?.backgroundWorker?.preferBackgroundTasks : undefined,
    workerModel: (): AgentWorkerModel | null | undefined =>
      selection()?.backgroundWorker ? activeEntry()?.backgroundWorker?.workerModel : undefined,
    async updateBackgroundWorker(input: UpdateAgentBackgroundWorkerInput): Promise<void> {
      const server = target()?.server;
      if (server?.kind !== "remote" || !serverCanAdminister(server, AGENT_BACKGROUND_WORKER_CAPABILITY))
        throw new Error(currentText().t("agent.error.adminOnly"));
      const settings = await calls().updateAgentBackgroundWorker(input, server.id);
      if (selection()?.requestKey === JSON.stringify([server.id, input.agentId])) backgroundWorkerReadGeneration += 1;
      updateCachedField(server.id, input.agentId, "backgroundWorker", settings);
    },
    memory: (): boolean | undefined => (selection()?.builtinMemory ? activeEntry()?.builtinMemory?.memory : undefined),
    async updateBuiltinMemory(agentId: string, memory: boolean): Promise<void> {
      const server = target()?.server;
      if (server?.kind !== "remote" || !serverCanAdminister(server, AGENT_BUILTIN_MEMORY_CAPABILITY))
        throw new Error(currentText().t("agent.error.adminOnly"));
      const settings = await calls().updateAgentBuiltinMemory({ agentId, memory }, server.id);
      if (selection()?.requestKey === JSON.stringify([server.id, agentId])) builtinMemoryReadGeneration += 1;
      updateCachedField(server.id, agentId, "builtinMemory", settings);
    },
    fastMode: (): boolean | null | undefined => (selection()?.fastMode ? activeEntry()?.fastMode?.fastMode : undefined),
    ultrafast: (): boolean => selection()?.fastMode === true && activeEntry()?.fastMode?.ultrafast === true,
    async updateFastMode(agentId: string, fastMode: boolean, ultrafast = false): Promise<void> {
      const server = target()?.server;
      if (server?.kind !== "remote" || !serverHasFastMode(server))
        throw new Error(currentText().t("error.agent.settingsLocalOnly"));
      const settings = await calls().updateAgentFastMode(
        { agentId, fastMode, ...(fastMode && ultrafast ? { ultrafast: true } : {}) },
        server.id,
      );
      if (selection()?.requestKey === JSON.stringify([server.id, agentId])) fastModeReadGeneration += 1;
      updateCachedField(server.id, agentId, "fastMode", settings);
    },
    settings: (): AgentAdminSettings | null => (selection()?.admin ? (activeEntry()?.settings ?? null) : null),
    autoApproves: (): boolean | undefined => {
      const settings = selection()?.admin ? (activeEntry()?.settings ?? null) : null;
      return settings ? settings.autoApprove || settings.autoApproveLocked : undefined;
    },
    async update(input: UpdateAgentAdminSettingsInput): Promise<void> {
      const server = target()?.server;
      if (!serverCanAdministerAgents(server) || server.kind !== "remote")
        throw new Error(currentText().t("agent.error.adminOnly"));
      const settings = await calls().updateAgentAdminSettings(input, server.id);
      if (selection()?.requestKey === JSON.stringify([server.id, input.agentId])) adminReadGeneration += 1;
      updateCachedField(server.id, input.agentId, "settings", settings);
    },
  };
}

export async function updateRemoteAgent(
  admin: Pick<
    RemoteAgentAdmin,
    | "update"
    | "updateHostSettings"
    | "updateBackupModels"
    | "updateNewChat"
    | "updatePlanCard"
    | "updateBackgroundWorker"
    | "updateBuiltinMemory"
    | "updateFastMode"
  >,
  input: UpdateAgentInput,
  updateProfile: (input: UpdateAgentInput) => Promise<void>,
): Promise<void> {
  const {
    access,
    computerUse,
    allowAutomation,
    busyMessageMode,
    backupModels,
    allowNewChat,
    quickAcknowledgement,
    preferBackgroundTasks,
    workerModel,
    memory,
    fastMode,
    ultrafast,
    agentId,
    ...fields
  } = input;
  if (allowAutomation === null) throw new Error("A joined server has no default for Local scripts.");
  if (quickAcknowledgement === null) throw new Error("A joined server has no default for the plan card.");
  if (allowNewChat === null) throw new Error("A joined server has no default for new chats.");
  if (access !== undefined) await admin.update({ agentId, access });
  if (computerUse !== undefined || allowAutomation !== undefined || busyMessageMode !== undefined)
    await admin.updateHostSettings({
      agentId,
      ...(computerUse === undefined ? {} : { computerUse }),
      ...(allowAutomation === undefined ? {} : { allowAutomation }),
      ...(busyMessageMode === undefined ? {} : { busyMessageMode }),
    });
  if (backupModels !== undefined) await admin.updateBackupModels(agentId, backupModels);
  if (allowNewChat !== undefined) await admin.updateNewChat(agentId, allowNewChat);
  if (quickAcknowledgement !== undefined) await admin.updatePlanCard(agentId, quickAcknowledgement);
  if (preferBackgroundTasks !== undefined || workerModel !== undefined)
    await admin.updateBackgroundWorker({
      agentId,
      ...(preferBackgroundTasks === undefined ? {} : { preferBackgroundTasks: preferBackgroundTasks === true }),
      ...(workerModel === undefined ? {} : { workerModel }),
    });
  if (memory !== undefined) await admin.updateBuiltinMemory(agentId, memory);
  if (fastMode !== undefined) await admin.updateFastMode(agentId, fastMode, ultrafast === true);
  if (Object.keys(fields).length) await updateProfile({ agentId, ...fields });
}

export type RemoteAgentAdmin = ReturnType<typeof createRemoteAgentAdmin>;

function serverHasFastMode(server: Parameters<typeof serverSupportsCapability>[0]): boolean {
  return (
    serverSupportsCapability(server, AGENT_SPEED_CAPABILITY) ||
    serverSupportsCapability(server, AGENT_FAST_MODE_CAPABILITY)
  );
}
