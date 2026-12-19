import {
  AGENT_MEMORY_APP_NAMES,
  type AgentBackupModelSettings,
  type AgentBuiltinMemorySettings,
  type AgentEmailSendSettings,
  type AgentFastModel,
  type AgentFastModeSettings,
  type AgentHostSettings,
  type AgentMemoryApp,
  type AgentMemorySource,
  type AgentMemorySourceSettings,
  type AgentNewChatSettings,
  type AgentPlanCardSettings,
  type AgentSpeedSettings,
  type AgentSteeringModel,
  type AgentSummary,
  type AgentTaskLimitSettings,
  agentAutomationAllowed,
  agentComputerUseEnabled,
  agentFastModeSettings,
  agentMemoryAppHasAuthHeader,
  agentMemoryAppOwnsUrl,
  agentMemoryAppServerId,
  agentMemoryAppUsesSelfHosted,
  agentMemoryChoice,
  agentNewChatAllowed,
  agentOpenBotMemoryActive,
  agentQuickAcknowledgementEnabled,
  agentSpeed,
  isAgentMemoryApp,
  type UpdateAgentBackupModelsInput,
  type UpdateAgentBuiltinMemoryInput,
  type UpdateAgentEmailSendInput,
  type UpdateAgentFastModeInput,
  type UpdateAgentHostSettingsInput,
  type UpdateAgentMemorySourceInput,
  type UpdateAgentNewChatInput,
  type UpdateAgentPlanCardInput,
  type UpdateAgentSpeedInput,
  type UpdateAgentTaskLimitInput,
} from "@openbot/contracts/ipc";
import { withoutMcpAccountFragment } from "@openbot/contracts/mcp-accounts";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Schema } from "effect";
import type { AgentService } from "../backend/agent-service";
import { causeHelpers } from "../backend/effect-boundary";
import { AgentNotFoundError } from "./agent-admin-settings";
import type { AgentDefaultsPreferenceStore } from "./agent-defaults-preference-store";
import type { BusyMessageModePreferenceStore } from "./busy-message-mode-preference-store";
import type { EmailService } from "./email/email-operations";
import type { McpAccessControl } from "./mcp-access-store";
import type { VoiceAudioControl } from "./voice-audio-preference-store";

export class MemorySourceAccountError extends Error {}

export interface AgentHostSettingsDependencies {
  agents: Pick<
    AgentService,
    "listAgents" | "listModels" | "updateAgent" | "listMcpServers" | "listMcpSignIns" | "removeMcpServer"
  >;
  busyMessageMode: Pick<BusyMessageModePreferenceStore, "get">;
  agentDefaults: Pick<AgentDefaultsPreferenceStore, "get">;
  mcpAccess: Pick<McpAccessControl, "get" | "set" | "revision">;
  voiceAudio: Pick<VoiceAudioControl, "enabled">;
  email: Pick<EmailService, "settings" | "sendsWithoutAsking" | "setSendsWithoutAsking">;
}

export interface AgentHostSettingsService {
  read(agentId: string): AgentHostSettings;
  update(input: UpdateAgentHostSettingsInput): Effect.Effect<AgentHostSettings, AgentHostSettingsFailure>;
  readBackupModels(agentId: string): AgentBackupModelSettings;
  updateBackupModels(
    input: UpdateAgentBackupModelsInput,
    checkAccountModels?: boolean,
  ): Effect.Effect<AgentBackupModelSettings, AgentHostSettingsFailure>;
  readTaskLimit(agentId: string): AgentTaskLimitSettings;
  updateTaskLimit(input: UpdateAgentTaskLimitInput): Effect.Effect<AgentTaskLimitSettings, AgentHostSettingsFailure>;
  readNewChat(agentId: string): AgentNewChatSettings;
  updateNewChat(input: UpdateAgentNewChatInput): Effect.Effect<AgentNewChatSettings, AgentHostSettingsFailure>;
  readPlanCard(agentId: string): AgentPlanCardSettings;
  updatePlanCard(input: UpdateAgentPlanCardInput): Effect.Effect<AgentPlanCardSettings, AgentHostSettingsFailure>;
  readEmailSend(agentId: string): Effect.Effect<AgentEmailSendSettings, AgentHostSettingsFailure>;
  updateEmailSend(input: UpdateAgentEmailSendInput): Effect.Effect<AgentEmailSendSettings, AgentHostSettingsFailure>;
  readBuiltinMemory(agentId: string): AgentBuiltinMemorySettings;
  updateBuiltinMemory(
    input: UpdateAgentBuiltinMemoryInput,
  ): Effect.Effect<AgentBuiltinMemorySettings, AgentHostSettingsFailure>;
  readMemorySource(agentId: string): AgentMemorySourceSettings;
  updateMemorySource(
    input: UpdateAgentMemorySourceInput,
  ): Effect.Effect<AgentMemorySourceSettings, AgentHostSettingsFailure>;
  readFastMode(agentId: string): AgentFastModeSettings;
  updateFastMode(input: UpdateAgentFastModeInput): Effect.Effect<AgentFastModeSettings, AgentHostSettingsFailure>;
  listFastModels(): AgentFastModel[];
  readSpeed(agentId: string): AgentSpeedSettings;
  updateSpeed(input: UpdateAgentSpeedInput): Effect.Effect<AgentSpeedSettings, AgentHostSettingsFailure>;
  listSpeedModels(): AgentFastModel[];
  listSteeringModels(): AgentSteeringModel[];
  listAudioModels(): AgentSteeringModel[];
}

export function createAgentHostSettings({
  agents,
  busyMessageMode,
  agentDefaults,
  mcpAccess,
  voiceAudio,
  email,
}: AgentHostSettingsDependencies): AgentHostSettingsService {
  function requireAgent(agentId: string): AgentSummary {
    const agent = agents.listAgents().find((candidate) => candidate.id === agentId);
    if (!agent) throw new AgentNotFoundError(sourceText("error.team.agentNotFound"));
    return agent;
  }
  function settings(agent: AgentSummary): AgentHostSettings {
    return {
      computerUse: agentComputerUseEnabled(agent),
      allowAutomation: agentAutomationAllowed(agent, agentDefaults.get()),
      busyMessageMode: agent.busyMessageMode ?? null,
      defaultBusyMessageMode: busyMessageMode.get().mode,
    };
  }
  const update = Effect.fn("AgentHostSettings.update")(function* ({
    agentId,
    ...changes
  }: UpdateAgentHostSettingsInput) {
    yield* Effect.try({
      try: () => requireAgent(agentId),
      catch: (cause) => new AgentHostSettingsFailure({ cause }),
    });
    const agent = yield* agents.updateAgent({ agentId, ...changes }).pipe(toAgentHostSettingsFailure);
    return settings(agent);
  });
  const backupModels = (agent: AgentSummary): AgentBackupModelSettings => ({
    backupModels: agent.backupModels ?? null,
    usageLimitReturn: agent.usageLimitReturn ?? null,
  });
  const updateBackupModels = Effect.fn("AgentHostSettings.updateBackupModels")(function* (
    { agentId, backupModels: next }: UpdateAgentBackupModelsInput,
    checkAccountModels = true,
  ) {
    yield* Effect.try({
      try: () => requireAgent(agentId),
      catch: (cause) => new AgentHostSettingsFailure({ cause }),
    });
    const agent = yield* agents
      .updateAgent({ agentId, backupModels: next }, undefined, true, checkAccountModels)
      .pipe(toAgentHostSettingsFailure);
    return backupModels(agent);
  });
  const taskLimit = (agent: AgentSummary): AgentTaskLimitSettings => ({ taskLimit: agent.taskLimit ?? null });
  const updateTaskLimit = Effect.fn("AgentHostSettings.updateTaskLimit")(function* ({
    agentId,
    taskLimit: next,
  }: UpdateAgentTaskLimitInput) {
    yield* Effect.try({
      try: () => requireAgent(agentId),
      catch: (cause) => new AgentHostSettingsFailure({ cause }),
    });
    const agent = yield* agents.updateAgent({ agentId, taskLimit: next }).pipe(toAgentHostSettingsFailure);
    return taskLimit(agent);
  });
  const newChat = (agent: AgentSummary): AgentNewChatSettings => ({
    allowNewChat: agentNewChatAllowed(agent, agentDefaults.get()),
  });
  const updateNewChat = Effect.fn("AgentHostSettings.updateNewChat")(function* ({
    agentId,
    allowNewChat,
  }: UpdateAgentNewChatInput) {
    yield* Effect.try({
      try: () => requireAgent(agentId),
      catch: (cause) => new AgentHostSettingsFailure({ cause }),
    });
    const agent = yield* agents.updateAgent({ agentId, allowNewChat }).pipe(toAgentHostSettingsFailure);
    return newChat(agent);
  });
  const planCard = (agent: AgentSummary): AgentPlanCardSettings => ({
    quickAcknowledgement: agentQuickAcknowledgementEnabled(agent, agentDefaults.get()),
  });
  const updatePlanCard = Effect.fn("AgentHostSettings.updatePlanCard")(function* ({
    agentId,
    quickAcknowledgement,
  }: UpdateAgentPlanCardInput) {
    yield* Effect.try({
      try: () => requireAgent(agentId),
      catch: (cause) => new AgentHostSettingsFailure({ cause }),
    });
    const agent = yield* agents.updateAgent({ agentId, quickAcknowledgement }).pipe(toAgentHostSettingsFailure);
    return planCard(agent);
  });
  const toEmailFailure = Effect.mapError((cause: unknown) => new AgentHostSettingsFailure({ cause }));
  const readEmailSend = Effect.fn("AgentHostSettings.readEmailSend")(function* (agentId: string) {
    yield* Effect.try({
      try: () => requireAgent(agentId),
      catch: (cause) => new AgentHostSettingsFailure({ cause }),
    });
    const { enabled } = yield* email.settings().pipe(toEmailFailure);
    if (!enabled) return { emailEnabled: false, sendWithoutAsking: false } satisfies AgentEmailSendSettings;
    const sendWithoutAsking = yield* email.sendsWithoutAsking(agentId).pipe(toEmailFailure);
    return { emailEnabled: true, sendWithoutAsking } satisfies AgentEmailSendSettings;
  });
  const updateEmailSend = Effect.fn("AgentHostSettings.updateEmailSend")(function* ({
    agentId,
    sendWithoutAsking,
  }: UpdateAgentEmailSendInput) {
    yield* Effect.try({
      try: () => requireAgent(agentId),
      catch: (cause) => new AgentHostSettingsFailure({ cause }),
    });
    yield* email.setSendsWithoutAsking(agentId, sendWithoutAsking).pipe(toEmailFailure);
    return yield* readEmailSend(agentId);
  });
  const builtinMemory = (agent: AgentSummary): AgentBuiltinMemorySettings => ({
    memory: agentOpenBotMemoryActive(agent),
  });
  const updateBuiltinMemory = Effect.fn("AgentHostSettings.updateBuiltinMemory")(function* ({
    agentId,
    memory,
  }: UpdateAgentBuiltinMemoryInput) {
    yield* Effect.try({
      try: () => requireAgent(agentId),
      catch: (cause) => new AgentHostSettingsFailure({ cause }),
    });
    const before = requireAgent(agentId).memorySource;
    const agent = yield* agents.updateAgent({ agentId, memory, memorySource: null }).pipe(toAgentHostSettingsFailure);
    yield* removeOldMemoryApp(agentId, before, null);
    return builtinMemory(agent);
  });
  const memorySource = (agent: AgentSummary): AgentMemorySourceSettings => {
    const memory = agentMemoryChoice(agent);
    const source = agent.memorySource;
    if (!source || !isAgentMemoryApp(memory)) return { memory, account: null };
    const config = agents.listMcpServers().find((candidate) => candidate.id === source.mcpServerId);
    const selfHosted = config !== undefined && agentMemoryAppUsesSelfHosted(source.app, config);
    const signedIn = agents
      .listMcpSignIns()
      .some((state) => state.mcpServerId === source.mcpServerId && state.signedIn);
    return {
      memory,
      account: {
        mcpServerId: source.mcpServerId,
        name: (config?.name ?? AGENT_MEMORY_APP_NAMES[source.app]).slice(0, 200),
        signedIn: config?.enabled === true && (selfHosted || signedIn),
        ...(selfHosted
          ? {
              selfHosted: true,
              url: withoutMcpAccountFragment(config.url),
              ...(agentMemoryAppHasAuthHeader(config) ? { hasApiKey: true } : {}),
            }
          : {}),
        ...(source.bankId ? { bankId: source.bankId } : {}),
      },
    };
  };
  function requireMemoryApp(agentId: string, app: AgentMemoryApp, mcpServerId: string | undefined): string {
    const config = agents.listMcpServers().find((candidate) => candidate.id === mcpServerId);
    if (config?.transport !== "http" || config.id !== agentMemoryAppServerId(app, agentId))
      throw new MemorySourceAccountError(sourceText("error.agent.memorySourceAccount"));
    if (agentMemoryAppUsesSelfHosted(app, config)) return config.id;
    const signedIn = agents.listMcpSignIns().some((state) => state.mcpServerId === mcpServerId && state.signedIn);
    if (!agentMemoryAppOwnsUrl(app, config.url) || !signedIn)
      throw new MemorySourceAccountError(sourceText("error.agent.memorySourceAccount"));
    return config.id;
  }
  const removeOldMemoryApp = Effect.fn("AgentHostSettings.removeOldMemoryApp")(function* (
    agentId: string,
    source: AgentMemorySource | undefined,
    keep: string | null,
  ) {
    if (!source || source.mcpServerId === keep || source.mcpServerId !== agentMemoryAppServerId(source.app, agentId))
      return;
    yield* agents.removeMcpServer({ mcpServerId: source.mcpServerId }).pipe(Effect.ignore);
  });
  const keepAppFromAgents = Effect.fn("AgentHostSettings.keepMemoryAppFromAgents")(function* (mcpServerId: string) {
    const access = mcpAccess.get(mcpServerId);
    if (access.agents !== null && access.agents.length === 0) return;
    const existing = new Set(agents.listMcpServers().map((config) => config.id));
    yield* mcpAccess
      .set({ revision: mcpAccess.revision(), mcpServerId, access: { ...access, agents: [] } }, existing)
      .pipe(Effect.mapError((cause) => new AgentHostSettingsFailure({ cause })));
  });
  const updateMemorySource = Effect.fn("AgentHostSettings.updateMemorySource")(function* ({
    agentId,
    memory,
    mcpServerId,
    bankId,
  }: UpdateAgentMemorySourceInput) {
    yield* Effect.try({
      try: () => requireAgent(agentId),
      catch: (cause) => new AgentHostSettingsFailure({ cause }),
    });
    const before = requireAgent(agentId).memorySource;
    if (!isAgentMemoryApp(memory)) {
      const agent = yield* agents
        .updateAgent({ agentId, memory: memory === "openbot", memorySource: null })
        .pipe(toAgentHostSettingsFailure);
      yield* removeOldMemoryApp(agentId, before, null);
      return memorySource(agent);
    }
    const id = yield* Effect.try({
      try: () => requireMemoryApp(agentId, memory, mcpServerId),
      catch: (cause) => new AgentHostSettingsFailure({ cause }),
    });
    yield* keepAppFromAgents(id);
    const agent = yield* agents
      .updateAgent({
        agentId,
        memory: true,
        memorySource: { app: memory, mcpServerId: id, ...(memory === "hindsight" && bankId ? { bankId } : {}) },
      })
      .pipe(toAgentHostSettingsFailure);
    yield* removeOldMemoryApp(agentId, before, id);
    return memorySource(agent);
  });
  const fastMode = (agent: AgentSummary): AgentFastModeSettings => ({ fastMode: agent.fastMode ?? null });
  const writeFastMode = Effect.fn("AgentHostSettings.writeFastMode")(function* (
    agentId: string,
    next: boolean,
    ultrafast: boolean,
  ) {
    yield* Effect.try({
      try: () => requireAgent(agentId),
      catch: (cause) => new AgentHostSettingsFailure({ cause }),
    });
    return yield* agents
      .updateAgent({ agentId, fastMode: next, ...(next && ultrafast ? { ultrafast: true } : {}) })
      .pipe(toAgentHostSettingsFailure);
  });
  const updateFastMode = Effect.fn("AgentHostSettings.updateFastMode")(function* ({
    agentId,
    fastMode: next,
    ultrafast,
  }: UpdateAgentFastModeInput) {
    return fastMode(yield* writeFastMode(agentId, next, ultrafast === true));
  });
  const speed = (agent: AgentSummary): AgentSpeedSettings => ({
    speed: agentSpeed({ fastMode: agent.fastMode ?? null, ...(agent.ultrafast ? { ultrafast: true } : {}) }),
  });
  const updateSpeed = Effect.fn("AgentHostSettings.updateSpeed")(function* (input: UpdateAgentSpeedInput) {
    const { fastMode: next, ultrafast } = agentFastModeSettings({ speed: input.speed });
    return speed(yield* writeFastMode(input.agentId, next === true, ultrafast === true));
  });
  return {
    read: (agentId) => settings(requireAgent(agentId)),
    update: (input) => update(input).pipe(Effect.uninterruptible),
    readBackupModels: (agentId) => backupModels(requireAgent(agentId)),
    updateBackupModels: (input, checkAccountModels) =>
      updateBackupModels(input, checkAccountModels).pipe(Effect.uninterruptible),
    readTaskLimit: (agentId) => taskLimit(requireAgent(agentId)),
    updateTaskLimit: (input) => updateTaskLimit(input).pipe(Effect.uninterruptible),
    readNewChat: (agentId) => newChat(requireAgent(agentId)),
    updateNewChat: (input) => updateNewChat(input).pipe(Effect.uninterruptible),
    readPlanCard: (agentId) => planCard(requireAgent(agentId)),
    updatePlanCard: (input) => updatePlanCard(input).pipe(Effect.uninterruptible),
    readEmailSend: (agentId) => readEmailSend(agentId),
    updateEmailSend: (input) => updateEmailSend(input).pipe(Effect.uninterruptible),
    readBuiltinMemory: (agentId) => builtinMemory(requireAgent(agentId)),
    updateBuiltinMemory: (input) => updateBuiltinMemory(input).pipe(Effect.uninterruptible),
    readMemorySource: (agentId) => memorySource(requireAgent(agentId)),
    updateMemorySource: (input) => updateMemorySource(input).pipe(Effect.uninterruptible),
    readFastMode: (agentId) => fastMode(requireAgent(agentId)),
    updateFastMode: (input) => updateFastMode(input).pipe(Effect.uninterruptible),
    listFastModels: () =>
      agents
        .listModels()
        .flatMap(({ provider, id, fastServiceTier }) =>
          fastServiceTier && provider !== "claude" ? [{ provider, id, fastServiceTier }] : [],
        ),
    readSpeed: (agentId) => speed(requireAgent(agentId)),
    updateSpeed: (input) => updateSpeed(input).pipe(Effect.uninterruptible),
    listSpeedModels: () =>
      agents
        .listModels()
        .flatMap(({ provider, id, fastServiceTier, ultrafastServiceTier }) =>
          fastServiceTier
            ? [{ provider, id, fastServiceTier, ...(ultrafastServiceTier ? { ultrafastServiceTier } : {}) }]
            : [],
        ),
    listSteeringModels: () =>
      agents.listModels().flatMap(({ provider, id, steersTurns }) => (steersTurns ? [{ provider, id }] : [])),
    listAudioModels: () =>
      agents
        .listModels()
        .flatMap(({ provider, id, hearsAudio }) =>
          hearsAudio && voiceAudio.enabled(provider) ? [{ provider, id }] : [],
        ),
  };
}

class AgentHostSettingsFailure extends Schema.TaggedError<AgentHostSettingsFailure>()("AgentHostSettingsFailure", {
  cause: Schema.Defect(),
}) {}

const { rewrap: toAgentHostSettingsFailure } = causeHelpers(AgentHostSettingsFailure);
