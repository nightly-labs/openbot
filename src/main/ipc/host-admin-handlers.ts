import { type GoogleAppsLimitUpdate, parseGoogleAppsLimitUpdate } from "@openbot/contracts/google-apps-usage";
import {
  type AgentAccessChange,
  type AgentAccessSnapshot,
  type AgentProviderRef,
  type ContextCompactionSizes,
  type ContextCompactionSizeUpdate,
  decodeAgentAccessSnapshot,
  decodeContextCompactionSizes,
  decodeContextCompactionSizeUpdate,
  decodeHostAgentLimit,
  decodeHostAgentMemoryLimit,
  decodeHostBrowsingMemory,
  decodeHostMemoryReview,
  decodeHostPersonality,
  decodeHostRemoteChatContent,
  decodeHostSharedInstructions,
  decodeHostSignalHomeSettings,
  decodeHostSkillLearning,
  decodeHostTimezoneSettings,
  decodeHostTurnLimits,
  decodeHostUpdateEarlyAccess,
  decodeHostUpdateStatus,
  decodeHostVoiceModel,
  decodeMachineAlertSettings,
  decodePromptCacheTtlSetting,
  decodeProviderModelVisibility,
  decodeServerAuditLog,
  decodeSetVoiceAudioInput,
  decodeVoiceAudioSetting,
  type HostAgentLimitInput,
  type HostPersonality,
  type HostSharedInstructions,
  type HostTurnLimitsInput,
  type HostUpdateSettingsChange,
  type HostUpdateStatus,
  type HostVoiceModelChange,
  hostAgentMemoryLimit,
  hostBrowsingMemory,
  hostMemoryReview,
  hostRemoteChatContent,
  hostSkillLearning,
  isPromptCacheTtl,
  isProviderEnvironmentProvider,
  isSkillLearningMode,
  LEGACY_RESPONSE_STYLE,
  LOCAL_SERVER_ID,
  type MachineAlertSettings,
  type MediaApprovalCreditsUpdate,
  PROVIDER_ENVIRONMENT_LIMITS,
  type PromptCacheTtl,
  type ProviderEnvironmentProvider,
  type ProviderEnvironmentUpdate,
  type ProviderEnvironmentVariableInput,
  type ProviderModelVisibilityChange,
  parseAgentAccessChange,
  parseHostAgentLimitInput,
  parseHostTurnLimitsInput,
  parseHostVoiceModelChange,
  parseMediaApprovalCreditsUpdate,
  parseProviderModelVisibilityChange,
  parseProviderModelVisibilityProvider,
  parseSignalHomeChoice,
  parseUpdateBrowserUltrafastSettingsInput,
  type ServerAuditLog,
  type ServerAuditName,
  type ServerSummary,
  type SetVoiceAudioInput,
  UPDATE_RESTART_MODES,
  type UpdateHostIdentityInput,
  type UpdateRestartMode,
} from "@openbot/contracts/ipc";
import { isOneOf } from "@openbot/contracts/runtime-values";
import { AGENT_ACCESS_CAPABILITY, AGENT_ACCESS_ROUTES } from "@openbot/contracts/team-protocol/agent-access-v1";
import {
  AGENT_MEMORY_LIMIT_CAPABILITY,
  AGENT_MEMORY_LIMIT_ROUTES,
} from "@openbot/contracts/team-protocol/agent-memory-limit-v1";
import {
  BACKGROUND_COMPACTION_CAPABILITY,
  BACKGROUND_COMPACTION_ROUTES,
  decodeBackgroundCompactionResponse,
} from "@openbot/contracts/team-protocol/background-compaction-v1";
import {
  BROWSER_ULTRAFAST_CAPABILITY,
  BROWSER_ULTRAFAST_ROUTES,
  decodeBrowserUltrafastSettingsResponse,
  decodeBrowserUltrafastTestResultResponse,
} from "@openbot/contracts/team-protocol/browser-ultrafast-v1";
import {
  BROWSING_MEMORY_CAPABILITY,
  BROWSING_MEMORY_ROUTES,
} from "@openbot/contracts/team-protocol/browsing-memory-v1";
import {
  CACHE_EXPIRY_COMPACTION_CAPABILITY,
  CACHE_EXPIRY_COMPACTION_ROUTES,
  decodeCacheExpiryCompactionResponse,
} from "@openbot/contracts/team-protocol/cache-expiry-compaction-v1";
import {
  CLAUDE_COMPACT_WINDOW_CAPABILITY,
  CLAUDE_COMPACT_WINDOW_ROUTES,
  decodeClaudeCompactWindowResponse,
} from "@openbot/contracts/team-protocol/claude-compact-window-v1";
import {
  CLAUDE_USER_SETUP_CAPABILITY,
  CLAUDE_USER_SETUP_ROUTES,
  decodeClaudeUserSetupResponse,
} from "@openbot/contracts/team-protocol/claude-user-setup-v1";
import {
  CONTEXT_COMPACTION_SIZES_CAPABILITY,
  CONTEXT_COMPACTION_SIZES_ROUTES,
} from "@openbot/contracts/team-protocol/context-compaction-sizes-v1";
import type { TeamCurrentCapability } from "@openbot/contracts/team-protocol/current";
import {
  decodeGoogleAppsUsageResponse,
  GOOGLE_APPS_USAGE_CAPABILITY,
  GOOGLE_APPS_USAGE_ROUTES,
} from "@openbot/contracts/team-protocol/google-apps-usage-v1";
import { HOST_ADMIN_CAPABILITY, HOST_ADMIN_ROUTES } from "@openbot/contracts/team-protocol/host-admin-v1";
import {
  HOST_AGENT_LIMIT_CAPABILITY,
  HOST_AGENT_LIMIT_ROUTES,
} from "@openbot/contracts/team-protocol/host-agent-limit-v1";
import {
  HOST_APPEARANCE_CAPABILITY,
  HOST_APPEARANCE_ROUTES,
  type ServerAppearance,
} from "@openbot/contracts/team-protocol/host-appearance-v1";
import {
  HOST_KEY_ROTATION_CAPABILITY,
  HOST_KEY_ROTATION_ROUTES,
} from "@openbot/contracts/team-protocol/host-key-rotation-v1";
import {
  HOST_MEMBER_UPDATE_CAPABILITY,
  memberUpdateRoute,
} from "@openbot/contracts/team-protocol/host-member-update-v1";
import {
  HOST_PERSONALITY_CAPABILITY,
  HOST_PERSONALITY_ROUTES,
} from "@openbot/contracts/team-protocol/host-personality-v1";
import { HOST_RELEASE_CAPABILITY, HOST_RELEASE_ROUTES } from "@openbot/contracts/team-protocol/host-release-v1";
import { HOST_RESTART_CAPABILITY, HOST_RESTART_ROUTES } from "@openbot/contracts/team-protocol/host-restart-v1";
import {
  HOST_SHARED_INSTRUCTIONS_CAPABILITY,
  HOST_SHARED_INSTRUCTIONS_ROUTES,
} from "@openbot/contracts/team-protocol/host-shared-instructions-v1";
import {
  HOST_SIGNAL_HOME_CAPABILITY,
  HOST_SIGNAL_HOME_ROUTES,
} from "@openbot/contracts/team-protocol/host-signal-home-v1";
import { HOST_TIMEZONE_CAPABILITY, HOST_TIMEZONE_ROUTES } from "@openbot/contracts/team-protocol/host-timezone-v1";
import {
  HOST_TURN_LIMITS_CAPABILITY,
  HOST_TURN_LIMITS_ROUTES,
} from "@openbot/contracts/team-protocol/host-turn-limits-v1";
import {
  HOST_UPDATE_EARLY_ACCESS_CAPABILITY,
  HOST_UPDATE_EARLY_ACCESS_ROUTES,
} from "@openbot/contracts/team-protocol/host-update-early-access-v1";
import { HOST_UPDATE_CAPABILITY, HOST_UPDATE_ROUTES } from "@openbot/contracts/team-protocol/host-update-v1";
import {
  HOST_VOICE_MODEL_CAPABILITY,
  HOST_VOICE_MODEL_ROUTES,
} from "@openbot/contracts/team-protocol/host-voice-model-v1";
import {
  MACHINE_RESOURCES_CAPABILITY,
  MACHINE_RESOURCES_ROUTES,
} from "@openbot/contracts/team-protocol/machine-resources-v1";
import {
  decodeMediaApprovalCreditsResponse,
  MEDIA_APPROVAL_CREDITS_CAPABILITY,
  MEDIA_APPROVAL_CREDITS_ROUTES,
} from "@openbot/contracts/team-protocol/media-approval-credits-v1";
import { MEMORY_REVIEW_CAPABILITY, MEMORY_REVIEW_ROUTES } from "@openbot/contracts/team-protocol/memory-review-v1";
import {
  MODEL_VISIBILITY_CAPABILITY,
  MODEL_VISIBILITY_ROUTES,
} from "@openbot/contracts/team-protocol/model-visibility-v1";
import {
  PROMPT_CACHE_TTL_CAPABILITY,
  PROMPT_CACHE_TTL_ROUTES,
} from "@openbot/contracts/team-protocol/prompt-cache-ttl-v1";
import {
  decodePromptSuggestionsResponse,
  PROMPT_SUGGESTION_CAPABILITY,
  PROMPT_SUGGESTION_ROUTES,
} from "@openbot/contracts/team-protocol/prompt-suggestion-v1";
import {
  decodeProviderEnvironmentResponse,
  PROVIDER_ENVIRONMENT_CAPABILITY,
  PROVIDER_ENVIRONMENT_ROUTES,
} from "@openbot/contracts/team-protocol/provider-environment-v1";
import {
  REMOTE_CHAT_CONTENT_CAPABILITY,
  REMOTE_CHAT_CONTENT_ROUTES,
} from "@openbot/contracts/team-protocol/remote-chat-content-v1";
import { SERVER_AUDIT_CAPABILITY, SERVER_AUDIT_ROUTES } from "@openbot/contracts/team-protocol/server-audit-v1";
import { SKILL_LEARNING_CAPABILITY, SKILL_LEARNING_ROUTES } from "@openbot/contracts/team-protocol/skill-learning-v1";
import {
  VOICE_MESSAGE_AUDIO_CAPABILITY,
  VOICE_MESSAGE_AUDIO_ROUTES,
} from "@openbot/contracts/team-protocol/voice-message-audio-v1";
import { sourceText } from "@openbot/i18n/source";
import { redactText } from "@openbot/logging";
import { Effect, Result } from "effect";
import { runCauseEffect } from "../../backend/effect-boundary";
import { testUltrafastPolicyConfig } from "../../backend/ultrafast/ultrafast-policy";
import type { OpenBotTextGenerator } from "../../backend/ultrafast/ultrafast-types";
import { type AgentAccessStore, agentAccessSnapshot } from "../agent-access-store";
import type { AgentMemoryLimitSetting } from "../agent-memory-limit-preference-store";
import type { BackgroundCompactionControl } from "../background-compaction-preference-store";
import type { BrowserUltrafastSettingsStore } from "../browser-ultrafast-settings-store";
import type { BrowsingMemoryPreferenceStore } from "../browsing-memory-preference-store";
import type { CacheExpiryCompactionControl } from "../cache-expiry-compaction-preference-store";
import type { ClaudeUserSetupControl } from "../claude-user-setup-preference-store";
import type { ContextCompactionSizesControl } from "../context-compaction-sizes-preference-store";
import type { GoogleAppsUsageControl } from "../google-apps-allowance";
import type { HostAgentLimitSetting } from "../host-agent-limit-preference-store";
import type { HostService } from "../host-service";
import type { HostSignalHomeService } from "../host-signal-home";
import type { HostTurnLimitsPreferenceStore } from "../host-turn-limits-preference-store";
import type { HostVoiceModelService } from "../host-voice-model";
import type { MachineAlertMonitor } from "../machine-alerts";
import type { MediaApprovalCreditsControl } from "../media-approval-credits-preference-store";
import type { MemoryReviewPreferenceStore } from "../memory-review-preference-store";
import type { ModelVisibility } from "../model-visibility";
import type { PromptCacheTtlPreferenceStore } from "../prompt-cache-ttl-preference-store";
import type { PromptSuggestionsControl } from "../prompt-suggestions-preference-store";
import type { ProviderEnvironmentControl } from "../provider-environment-store";
import type { RemoteChatContentPreferenceStore } from "../remote-chat-content-preference-store";
import { acceptEmpty, decodeHostReleaseStatusFromHost, type ResponseDecoder } from "../remote-host-decoding";
import type { RemoteRequestInit } from "../remote-server-client";
import { predatesRemoteChatContent } from "../remote-server-summaries";
import type { RemoteWorkflowError } from "../remote-service-effects";
import type { ServerAuditStore } from "../server-audit-store";
import { parseServerPersonality, type ServerPersonalityPreferenceStore } from "../server-personality-preference-store";
import {
  parseServerSharedInstructions,
  type ServerSharedInstructionsPreferenceStore,
} from "../server-shared-instructions-preference-store";
import { parseServerTimezone, type ServerTimezonePreferenceStore } from "../server-timezone-preference-store";
import type { SkillLearningPreferenceStore } from "../skill-learning-preference-store";
import type { VoiceAudioControl } from "../voice-audio-preference-store";
import { parseAgentMemoryLimitPreference, parseHostUpdateSettings, parseMemoryReviewPreference } from "./app-inputs";
import type { IpcGroupHandlers } from "./define-ipc-group";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";
import { parseHostIdentity } from "./server-inputs";
import { withLocalHostSummary } from "./team-handlers";
import { isObject } from "./validation";

interface HostAdminRemoteServers {
  list(): ServerSummary[];
  supportsCapability(serverId: string, capability: TeamCurrentCapability): boolean;
  request<T>(
    serverId: string,
    path: string,
    decoder: ResponseDecoder<T>,
    init?: RemoteRequestInit,
  ): Effect.Effect<T, RemoteWorkflowError>;
  refreshIdentity(serverId: string): Effect.Effect<ServerSummary, RemoteWorkflowError>;
  applyAppearance(
    serverId: string,
    appearance: ServerAppearance | null,
  ): Effect.Effect<ServerSummary, RemoteWorkflowError>;
}

interface HostAdminIpcDependencies {
  host: Pick<HostService, "updateIdentity" | "rotateIdentityKey">;
  remoteServers: HostAdminRemoteServers;
  serverTimezone: Pick<ServerTimezonePreferenceStore, "get" | "set">;
  voiceModel: Pick<HostVoiceModelService, "snapshot" | "change">;
  signalHome: Pick<HostSignalHomeService, "snapshot" | "set">;
  hostTurnLimits: Pick<HostTurnLimitsPreferenceStore, "get" | "set">;
  hostAgentLimit: Pick<HostAgentLimitSetting, "get" | "set">;
  serverPersonality: Pick<ServerPersonalityPreferenceStore, "get" | "set">;
  serverSharedInstructions: Pick<ServerSharedInstructionsPreferenceStore, "get" | "set">;
  agentMemoryLimit: AgentMemoryLimitSetting;
  memoryReview: MemoryReviewPreferenceStore;
  skillLearning: SkillLearningPreferenceStore;
  browsingMemory: BrowsingMemoryPreferenceStore;
  browserUltrafast: BrowserUltrafastSettingsStore;
  testBrowserUltrafastText?: OpenBotTextGenerator | null;
  remoteChatContent: RemoteChatContentPreferenceStore;
  machineAlerts: Pick<MachineAlertMonitor, "alerts" | "setAlerts" | "canBeResponsible">;
  promptCacheTtl: Pick<PromptCacheTtlPreferenceStore, "get" | "set">;
  claudeUserSetup: ClaudeUserSetupControl;
  cacheExpiryCompaction: CacheExpiryCompactionControl;
  backgroundCompaction: BackgroundCompactionControl;
  promptSuggestions: PromptSuggestionsControl;
  voiceAudio: Pick<VoiceAudioControl, "read" | "set">;
  mediaApprovalCredits: MediaApprovalCreditsControl;
  googleAppsUsage: GoogleAppsUsageControl;
  contextCompactionSizes: Pick<ContextCompactionSizesControl, "get" | "set">;
  providerEnvironment: Pick<ProviderEnvironmentControl, "get" | "set">;
  modelVisibility: Pick<ModelVisibility, "settings" | "set">;
  agentAccess: Pick<AgentAccessStore, "levels" | "set">;
  serverAudit: Pick<ServerAuditStore, "read">;
  localServerId: () => string | undefined;
  localAgentIds: () => string[];
  localOwner: () => ServerAuditName | null;
}

export const LOCAL_OWNER = { id: "local-owner", role: "owner" } as const;

type HostUpdateBody = Record<string, never> | { restart: UpdateRestartMode } | HostUpdateSettingsChange;

export function hostAdminIpcHandlers({
  host,
  remoteServers,
  serverTimezone,
  voiceModel,
  signalHome,
  hostTurnLimits,
  hostAgentLimit,
  serverPersonality,
  serverSharedInstructions,
  agentMemoryLimit,
  memoryReview,
  skillLearning,
  browsingMemory,
  browserUltrafast,
  testBrowserUltrafastText,
  remoteChatContent,
  machineAlerts,
  promptCacheTtl,
  claudeUserSetup,
  cacheExpiryCompaction,
  backgroundCompaction,
  promptSuggestions,
  voiceAudio,
  mediaApprovalCredits,
  googleAppsUsage,
  contextCompactionSizes,
  providerEnvironment,
  modelVisibility,
  agentAccess,
  serverAudit,
  localServerId,
  localAgentIds,
  localOwner,
}: HostAdminIpcDependencies): Pick<IpcGroupHandlers, "hostAdmin"> {
  function remoteUpdate(serverId: string, route: string, body: HostUpdateBody): Promise<HostUpdateStatus> {
    const role = remoteServers.list().find((server) => server.id === serverId)?.role;
    const memberRoute = role === "member" && memberUpdateRoute(route);
    if (memberRoute && remoteServers.supportsCapability(serverId, HOST_MEMBER_UPDATE_CAPABILITY)) {
      return runCauseEffect(
        remoteServers.request(serverId, memberRoute, decodeHostUpdateStatus, { method: "POST", body: {} }),
      );
    }
    if (!remoteServers.supportsCapability(serverId, HOST_UPDATE_CAPABILITY))
      throw new Error(sourceText("error.team.hostUpdateUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeHostUpdateStatus, { method: "POST", body }));
  }
  function remoteEarlyAccess(serverId: string, route: string, body: { earlyAccess?: boolean }) {
    if (!remoteServers.supportsCapability(serverId, HOST_UPDATE_EARLY_ACCESS_CAPABILITY))
      throw new Error(sourceText("error.team.hostUpdateUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeHostUpdateEarlyAccess, { method: "POST", body }),
    );
  }
  function remoteTimezone(serverId: string, route: string, body: { timezone?: string | null }) {
    if (!remoteServers.supportsCapability(serverId, HOST_TIMEZONE_CAPABILITY))
      throw new Error(sourceText("error.team.hostTimezoneUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeHostTimezoneSettings, { method: "POST", body }));
  }
  function remoteSignalHome(serverId: string, route: string, body: { home?: string | null }) {
    if (!remoteServers.supportsCapability(serverId, HOST_SIGNAL_HOME_CAPABILITY))
      throw new Error(sourceText("error.team.hostSignalHomeUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeHostSignalHomeSettings, { method: "POST", body }),
    );
  }
  function remoteVoiceModel(serverId: string, route: string, body: Record<string, never> | HostVoiceModelChange) {
    if (!remoteServers.supportsCapability(serverId, HOST_VOICE_MODEL_CAPABILITY))
      throw new Error(sourceText("error.team.hostVoiceModelUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeHostVoiceModel, { method: "POST", body }));
  }
  function remoteTurnLimits(serverId: string, route: string, body: Record<string, never> | HostTurnLimitsInput) {
    if (!remoteServers.supportsCapability(serverId, HOST_TURN_LIMITS_CAPABILITY))
      throw new Error(sourceText("error.team.hostTurnLimitsUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeHostTurnLimits, { method: "POST", body }));
  }
  function remoteAgentLimit(serverId: string, route: string, body: Record<string, never> | HostAgentLimitInput) {
    if (!remoteServers.supportsCapability(serverId, HOST_AGENT_LIMIT_CAPABILITY))
      throw new Error(sourceText("error.team.hostAgentLimitUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeHostAgentLimit, { method: "POST", body }));
  }
  function remotePersonality(serverId: string, route: string, body: Record<string, never> | HostPersonality) {
    return runCauseEffect(remoteServers.request(serverId, route, decodeHostPersonality, { method: "POST", body }));
  }
  function remoteSharedInstructions(
    serverId: string,
    route: string,
    body: Record<string, never> | HostSharedInstructions,
  ) {
    if (!remoteServers.supportsCapability(serverId, HOST_SHARED_INSTRUCTIONS_CAPABILITY))
      throw new Error(sourceText("error.team.hostSharedInstructionsUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeHostSharedInstructions, { method: "POST", body }),
    );
  }
  function remoteMemoryLimit(serverId: string, route: string, body: { limit?: number }) {
    if (!remoteServers.supportsCapability(serverId, AGENT_MEMORY_LIMIT_CAPABILITY))
      throw new Error(sourceText("error.team.agentMemoryLimitUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeHostAgentMemoryLimit, { method: "POST", body }));
  }
  function remoteMemoryReview(serverId: string, route: string, body: { interval?: number }) {
    if (!remoteServers.supportsCapability(serverId, MEMORY_REVIEW_CAPABILITY))
      throw new Error(sourceText("error.team.memoryReviewUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeHostMemoryReview, { method: "POST", body }));
  }
  function remoteSkillLearning(serverId: string, route: string, body: { mode?: string }) {
    if (!remoteServers.supportsCapability(serverId, SKILL_LEARNING_CAPABILITY))
      throw new Error(sourceText("error.team.skillLearningUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeHostSkillLearning, { method: "POST", body }));
  }
  function remoteChatContentRequest(serverId: string, route: string, body: { enabled?: boolean }) {
    if (!remoteServers.supportsCapability(serverId, REMOTE_CHAT_CONTENT_CAPABILITY)) {
      if (!predatesRemoteChatContent(remoteServers.list().find((server) => server.id === serverId)))
        throw new Error(sourceText("error.remote.hostConnectionOffline"));
      return Promise.resolve(hostRemoteChatContent({ enabled: true }));
    }
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeHostRemoteChatContent, { method: "POST", body }),
    );
  }

  function remoteBrowsingMemory(serverId: string, route: string, body: { enabled?: boolean }) {
    if (!remoteServers.supportsCapability(serverId, BROWSING_MEMORY_CAPABILITY))
      throw new Error(sourceText("error.team.browsingMemoryUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeHostBrowsingMemory, { method: "POST", body }));
  }
  function remoteMachineAlerts(serverId: string, route: string, body: MachineAlertSettings | Record<string, never>) {
    if (!remoteServers.supportsCapability(serverId, MACHINE_RESOURCES_CAPABILITY))
      throw new Error(sourceText("error.team.machineResourcesUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeMachineAlertSettings, { method: "POST", body }));
  }
  function remotePromptCacheTtl(serverId: string, route: string, body: { ttl?: PromptCacheTtl }) {
    if (!remoteServers.supportsCapability(serverId, PROMPT_CACHE_TTL_CAPABILITY))
      throw new Error(sourceText("error.team.promptCacheTtlUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodePromptCacheTtlSetting, { method: "POST", body }),
    );
  }
  function remoteClaudeUserSetup(serverId: string, route: string, body: { enabled?: boolean }) {
    if (!remoteServers.supportsCapability(serverId, CLAUDE_USER_SETUP_CAPABILITY))
      throw new Error(sourceText("error.team.claudeUserSetupUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeClaudeUserSetupResponse, { method: "POST", body }),
    );
  }
  function remoteCacheExpiryCompaction(serverId: string, route: string, body: { enabled?: boolean }) {
    if (!remoteServers.supportsCapability(serverId, CACHE_EXPIRY_COMPACTION_CAPABILITY))
      throw new Error(sourceText("error.team.cacheExpiryCompactionUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeCacheExpiryCompactionResponse, { method: "POST", body }),
    );
  }
  function remoteBackgroundCompaction(serverId: string, route: string, body: { enabled?: boolean }) {
    if (!remoteServers.supportsCapability(serverId, BACKGROUND_COMPACTION_CAPABILITY))
      throw new Error(sourceText("error.team.backgroundCompactionUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeBackgroundCompactionResponse, { method: "POST", body }),
    );
  }
  function remotePromptSuggestions(serverId: string, route: string, body: { enabled?: boolean }) {
    if (!remoteServers.supportsCapability(serverId, PROMPT_SUGGESTION_CAPABILITY))
      throw new Error(sourceText("error.team.promptSuggestionsUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodePromptSuggestionsResponse, { method: "POST", body }),
    );
  }
  function remoteVoiceAudio(serverId: string, route: string, body: SetVoiceAudioInput | Record<string, never>) {
    if (!remoteServers.supportsCapability(serverId, VOICE_MESSAGE_AUDIO_CAPABILITY))
      throw new Error(sourceText("error.team.voiceAudioUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeVoiceAudioSetting, { method: "POST", body }));
  }
  function remoteMediaApprovalCredits(serverId: string, route: string, body: MediaApprovalCreditsUpdate) {
    if (!remoteServers.supportsCapability(serverId, MEDIA_APPROVAL_CREDITS_CAPABILITY))
      throw new Error(sourceText("error.team.mediaApprovalCreditsUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeMediaApprovalCreditsResponse, { method: "POST", body }),
    );
  }
  function remoteGoogleAppsUsage(serverId: string, route: string, body: Partial<GoogleAppsLimitUpdate>) {
    if (!remoteServers.supportsCapability(serverId, GOOGLE_APPS_USAGE_CAPABILITY))
      throw new Error(sourceText("error.team.googleAppsUsageUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeGoogleAppsUsageResponse, { method: "POST", body }),
    );
  }
  async function remoteClaudeCompactionSize(
    serverId: string,
    route: string,
    body: { tokens?: number | null },
  ): Promise<ContextCompactionSizes> {
    if (!remoteServers.supportsCapability(serverId, CLAUDE_COMPACT_WINDOW_CAPABILITY))
      throw new Error(sourceText("error.team.claudeCompactWindowUnsupported"));
    const setting = await runCauseEffect(
      remoteServers.request(serverId, route, decodeClaudeCompactWindowResponse, { method: "POST", body }),
    );
    return { sizes: [{ provider: "claude", tokens: setting.tokens }] };
  }
  function remoteContextCompactionSizes(serverId: string, update: ContextCompactionSizeUpdate | null) {
    if (!remoteServers.supportsCapability(serverId, CONTEXT_COMPACTION_SIZES_CAPABILITY)) {
      if (update === null) return remoteClaudeCompactionSize(serverId, CLAUDE_COMPACT_WINDOW_ROUTES.settings, {});
      if (update.provider !== "claude") throw new Error(sourceText("error.team.contextCompactionSizesUnsupported"));
      return remoteClaudeCompactionSize(serverId, CLAUDE_COMPACT_WINDOW_ROUTES.update, { tokens: update.tokens });
    }
    const route = update === null ? CONTEXT_COMPACTION_SIZES_ROUTES.settings : CONTEXT_COMPACTION_SIZES_ROUTES.update;
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeContextCompactionSizes, { method: "POST", body: update ?? {} }),
    );
  }
  function remoteProviderEnvironment(
    serverId: string,
    route: string,
    body: ProviderEnvironmentUpdate | { provider: ProviderEnvironmentProvider },
  ) {
    if (!remoteServers.supportsCapability(serverId, PROVIDER_ENVIRONMENT_CAPABILITY))
      throw new Error(sourceText("error.team.providerEnvironmentUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeProviderEnvironmentResponse, { method: "POST", body }),
    );
  }
  function remoteModelVisibility(
    serverId: string,
    route: string,
    body: { provider: AgentProviderRef } | ProviderModelVisibilityChange,
  ) {
    if (!remoteServers.supportsCapability(serverId, MODEL_VISIBILITY_CAPABILITY))
      throw new Error(sourceText("error.team.modelVisibilityUnsupported"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeProviderModelVisibility, { method: "POST", body }),
    );
  }
  function localAccessServerId(): string {
    const serverId = localServerId();
    if (!serverId) throw new Error(sourceText("error.team.agentAccessUnsupported"));
    return serverId;
  }
  function remoteAccess(
    serverId: string,
    route: string,
    body: AgentAccessChange | Record<string, never>,
  ): Promise<AgentAccessSnapshot> {
    if (!remoteServers.supportsCapability(serverId, AGENT_ACCESS_CAPABILITY))
      throw new Error(sourceText("error.team.agentAccessUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, route, decodeAgentAccessSnapshot, { method: "POST", body }));
  }
  const localUpdate = (): never => {
    throw new Error(sourceText("error.team.hostUpdateUnsupported"));
  };
  return {
    hostAdmin: {
      updateIdentity: scopedHandler(parseHostIdentity, {
        local: async (input) => {
          const status = await runCauseEffect(host.updateIdentity(input));
          const summary = withLocalHostSummary(remoteServers.list(), status).find(
            (server) => server.id === LOCAL_SERVER_ID,
          );
          if (!summary) throw new Error(sourceText("error.host.noServer"));
          return summary;
        },
        remote: async (input, serverId) => {
          const { appearance, ...identity } = input;
          const changesIdentity = identity.serverName !== undefined || identity.logo !== undefined;
          if (changesIdentity && !remoteServers.supportsCapability(serverId, HOST_ADMIN_CAPABILITY))
            throw new Error(sourceText("error.host.identityLocalOnly"));
          if (appearance !== undefined && !remoteServers.supportsCapability(serverId, HOST_APPEARANCE_CAPABILITY))
            throw new Error(sourceText("error.team.hostIdentityUnsupported"));
          if (changesIdentity) {
            await runCauseEffect(
              remoteServers.request(serverId, HOST_ADMIN_ROUTES.identity, acceptEmpty, {
                method: "POST",
                body: wireIdentity(identity),
              }),
            );
          }
          if (appearance !== undefined) {
            await runCauseEffect(
              remoteServers.request(serverId, HOST_APPEARANCE_ROUTES.appearance, acceptEmpty, {
                method: "POST",
                body: { appearance },
              }),
            );
            if (!changesIdentity) return runCauseEffect(remoteServers.applyAppearance(serverId, appearance));
            await runCauseEffect(remoteServers.applyAppearance(serverId, appearance));
          }
          return runCauseEffect(remoteServers.refreshIdentity(serverId));
        },
      }),
      restartHost: scopedQueryHandler({
        local: () => {
          throw new Error(sourceText("error.team.hostRestartUnsupported"));
        },
        remote: async (serverId) => {
          if (!remoteServers.supportsCapability(serverId, HOST_RESTART_CAPABILITY))
            throw new Error(sourceText("error.team.hostRestartUnsupported"));
          await runCauseEffect(
            remoteServers.request(serverId, HOST_RESTART_ROUTES.restart, acceptEmpty, { method: "POST", body: {} }),
          );
        },
      }),
      rotateHostKey: scopedQueryHandler({
        local: async () => {
          await runCauseEffect(host.rotateIdentityKey());
        },
        remote: async (serverId) => {
          if (!remoteServers.supportsCapability(serverId, HOST_KEY_ROTATION_CAPABILITY))
            throw new Error(sourceText("error.team.hostKeyRotationUnsupported"));
          await runCauseEffect(
            remoteServers.request(serverId, HOST_KEY_ROTATION_ROUTES.rotate, acceptEmpty, {
              method: "POST",
              body: {},
            }),
          );
          await runCauseEffect(remoteServers.refreshIdentity(serverId)).catch(() => undefined);
        },
      }),
      getReleaseStatus: scopedQueryHandler({
        local: localUpdate,
        remote: (serverId) =>
          remoteServers.supportsCapability(serverId, HOST_RELEASE_CAPABILITY)
            ? runCauseEffect(
                remoteServers.request(serverId, HOST_RELEASE_ROUTES.status, decodeHostReleaseStatusFromHost, {
                  method: "POST",
                  body: {},
                }),
              )
            : Promise.resolve(null),
      }),
      checkRelease: scopedQueryHandler({
        local: localUpdate,
        remote: (serverId) => {
          if (!remoteServers.supportsCapability(serverId, HOST_RELEASE_CAPABILITY)) return localUpdate();
          return runCauseEffect(
            remoteServers.request(serverId, HOST_RELEASE_ROUTES.check, decodeHostReleaseStatusFromHost, {
              method: "POST",
              body: {},
            }),
          );
        },
      }),
      getUpdateStatus: scopedQueryHandler({
        local: localUpdate,
        remote: (serverId) => remoteUpdate(serverId, HOST_UPDATE_ROUTES.status, {}),
      }),
      checkForUpdate: scopedQueryHandler({
        local: localUpdate,
        remote: (serverId) => remoteUpdate(serverId, HOST_UPDATE_ROUTES.check, {}),
      }),
      startUpdate: scopedHandler(parseRestartMode, {
        local: localUpdate,
        remote: (restart, serverId) => remoteUpdate(serverId, HOST_UPDATE_ROUTES.start, { restart }),
      }),
      cancelUpdate: scopedQueryHandler({
        local: localUpdate,
        remote: (serverId) => remoteUpdate(serverId, HOST_UPDATE_ROUTES.cancel, {}),
      }),
      setUpdateSettings: scopedHandler(parseHostUpdateSettings, {
        local: localUpdate,
        remote: (settings, serverId) => remoteUpdate(serverId, HOST_UPDATE_ROUTES.settings, settings),
      }),
      getUpdateEarlyAccess: scopedQueryHandler({
        local: localUpdate,
        remote: (serverId) => remoteEarlyAccess(serverId, HOST_UPDATE_EARLY_ACCESS_ROUTES.read, {}),
      }),
      setUpdateEarlyAccess: scopedHandler(parseEarlyAccessEnabled, {
        local: localUpdate,
        remote: (earlyAccess, serverId) =>
          remoteEarlyAccess(serverId, HOST_UPDATE_EARLY_ACCESS_ROUTES.set, { earlyAccess }),
      }),
      getTimezone: scopedQueryHandler({
        local: () => serverTimezone.get(),
        remote: (serverId) => remoteTimezone(serverId, HOST_TIMEZONE_ROUTES.settings, {}),
      }),
      setTimezone: scopedHandler(parseServerTimezone, {
        local: (timezone) => runCauseEffect(serverTimezone.set(timezone)),
        remote: (timezone, serverId) => remoteTimezone(serverId, HOST_TIMEZONE_ROUTES.update, { timezone }),
      }),
      getVoiceModel: scopedQueryHandler({
        local: () => runCauseEffect(voiceModel.snapshot()),
        remote: (serverId) => remoteVoiceModel(serverId, HOST_VOICE_MODEL_ROUTES.settings, {}),
      }),
      changeVoiceModel: scopedHandler(parseHostVoiceModelChange, {
        local: (change) => runCauseEffect(voiceModel.change(change)),
        remote: (change, serverId) => remoteVoiceModel(serverId, HOST_VOICE_MODEL_ROUTES.change, change),
      }),
      getSignalHome: scopedQueryHandler({
        local: () => runCauseEffect(signalHome.snapshot()),
        remote: (serverId) => remoteSignalHome(serverId, HOST_SIGNAL_HOME_ROUTES.settings, {}),
      }),
      setSignalHome: scopedHandler(parseSignalHomeChoice, {
        local: (home) => runCauseEffect(signalHome.set(home)),
        remote: (home, serverId) => remoteSignalHome(serverId, HOST_SIGNAL_HOME_ROUTES.update, { home }),
      }),
      getTurnLimits: scopedQueryHandler({
        local: () => hostTurnLimits.get(),
        remote: (serverId) => remoteTurnLimits(serverId, HOST_TURN_LIMITS_ROUTES.settings, {}),
      }),
      setTurnLimits: scopedHandler(parseHostTurnLimitsInput, {
        local: (input) => runCauseEffect(hostTurnLimits.set(input)),
        remote: (input, serverId) => remoteTurnLimits(serverId, HOST_TURN_LIMITS_ROUTES.update, input),
      }),
      getAgentLimit: scopedQueryHandler({
        local: () => hostAgentLimit.get(),
        remote: (serverId) => remoteAgentLimit(serverId, HOST_AGENT_LIMIT_ROUTES.settings, {}),
      }),
      setAgentLimit: scopedHandler(parseHostAgentLimitInput, {
        local: (input) => runCauseEffect(hostAgentLimit.set(input)),
        remote: (input, serverId) => remoteAgentLimit(serverId, HOST_AGENT_LIMIT_ROUTES.update, input),
      }),
      getPersonality: scopedQueryHandler({
        local: () => serverPersonality.get(),
        remote: async (serverId) =>
          remoteServers.supportsCapability(serverId, HOST_PERSONALITY_CAPABILITY)
            ? remotePersonality(serverId, HOST_PERSONALITY_ROUTES.settings, {})
            : { responseStyle: LEGACY_RESPONSE_STYLE },
      }),
      setPersonality: scopedHandler(parseServerPersonality, {
        local: (personality) => runCauseEffect(serverPersonality.set(personality)),
        remote: (personality, serverId) => {
          if (!remoteServers.supportsCapability(serverId, HOST_PERSONALITY_CAPABILITY))
            throw new Error(sourceText("error.team.hostPersonalityUnsupported"));
          return remotePersonality(serverId, HOST_PERSONALITY_ROUTES.update, personality);
        },
      }),
      getSharedInstructions: scopedQueryHandler({
        local: () => serverSharedInstructions.get(),
        remote: (serverId) => remoteSharedInstructions(serverId, HOST_SHARED_INSTRUCTIONS_ROUTES.settings, {}),
      }),
      setSharedInstructions: scopedHandler(parseServerSharedInstructions, {
        local: (instructions) => runCauseEffect(serverSharedInstructions.set(instructions)),
        remote: (instructions, serverId) =>
          remoteSharedInstructions(serverId, HOST_SHARED_INSTRUCTIONS_ROUTES.update, instructions),
      }),
      getAgentMemoryLimit: scopedQueryHandler({
        local: () => hostAgentMemoryLimit(agentMemoryLimit.get()),
        remote: (serverId) => remoteMemoryLimit(serverId, AGENT_MEMORY_LIMIT_ROUTES.settings, {}),
      }),
      setAgentMemoryLimit: scopedHandler(parseMemoryLimitCount, {
        local: async (limit) =>
          hostAgentMemoryLimit(await runCauseEffect(agentMemoryLimit.set(parseAgentMemoryLimitPreference({ limit })))),
        remote: (limit, serverId) => remoteMemoryLimit(serverId, AGENT_MEMORY_LIMIT_ROUTES.update, { limit }),
      }),
      getMemoryReview: scopedQueryHandler({
        local: () => hostMemoryReview(memoryReview.get()),
        remote: (serverId) => remoteMemoryReview(serverId, MEMORY_REVIEW_ROUTES.settings, {}),
      }),
      setMemoryReview: scopedHandler(parseMemoryReviewCount, {
        local: async (interval) =>
          hostMemoryReview(await runCauseEffect(memoryReview.set(parseMemoryReviewPreference({ interval })))),
        remote: (interval, serverId) => remoteMemoryReview(serverId, MEMORY_REVIEW_ROUTES.update, { interval }),
      }),
      getSkillLearning: scopedQueryHandler({
        local: () => hostSkillLearning(skillLearning.get()),
        remote: (serverId) => remoteSkillLearning(serverId, SKILL_LEARNING_ROUTES.settings, {}),
      }),
      setSkillLearning: scopedHandler(parseSkillLearningText, {
        local: async (mode) => {
          if (!isSkillLearningMode(mode)) throw new Error("Skill learning mode is required.");
          return hostSkillLearning(await runCauseEffect(skillLearning.set({ mode })));
        },
        remote: (mode, serverId) => remoteSkillLearning(serverId, SKILL_LEARNING_ROUTES.update, { mode }),
      }),
      getBrowsingMemory: scopedQueryHandler({
        local: () => hostBrowsingMemory(browsingMemory.get()),
        remote: (serverId) => remoteBrowsingMemory(serverId, BROWSING_MEMORY_ROUTES.settings, {}),
      }),
      setBrowsingMemory: scopedHandler(parseBrowsingMemoryEnabled, {
        local: async (enabled) => hostBrowsingMemory(await runCauseEffect(browsingMemory.set({ enabled }))),
        remote: (enabled, serverId) => remoteBrowsingMemory(serverId, BROWSING_MEMORY_ROUTES.update, { enabled }),
      }),
      getBrowserUltrafastSettings: scopedQueryHandler({
        local: () => browserUltrafast.getPublic(),
        remote: (serverId) => {
          if (!remoteServers.supportsCapability(serverId, BROWSER_ULTRAFAST_CAPABILITY))
            throw new Error(sourceText("error.team.browserUltrafastUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, BROWSER_ULTRAFAST_ROUTES.settings, decodeBrowserUltrafastSettingsResponse, {
              method: "POST",
              body: {},
            }),
          );
        },
      }),
      updateBrowserUltrafastSettings: scopedHandler(parseUpdateBrowserUltrafastSettingsInput, {
        local: (input) => runCauseEffect(browserUltrafast.update(input)),
        remote: (input, serverId) => {
          if (!remoteServers.supportsCapability(serverId, BROWSER_ULTRAFAST_CAPABILITY))
            throw new Error(sourceText("error.team.browserUltrafastUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, BROWSER_ULTRAFAST_ROUTES.update, decodeBrowserUltrafastSettingsResponse, {
              method: "POST",
              body: input,
            }),
          );
        },
      }),
      testBrowserUltrafastSettings: scopedHandler(parseUpdateBrowserUltrafastSettingsInput, {
        local: (input) =>
          testUltrafastPolicyConfig(browserUltrafast.previewRuntimeConfig(input), {
            openBotTextGenerator: testBrowserUltrafastText ?? null,
            scrubText: redactText,
          }),
        remote: (input, serverId) => {
          if (!remoteServers.supportsCapability(serverId, BROWSER_ULTRAFAST_CAPABILITY))
            throw new Error(sourceText("error.team.browserUltrafastUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, BROWSER_ULTRAFAST_ROUTES.test, decodeBrowserUltrafastTestResultResponse, {
              method: "POST",
              body: input,
            }),
          );
        },
      }),
      getRemoteChatContent: scopedQueryHandler({
        local: () => hostRemoteChatContent(remoteChatContent.get()),
        remote: (serverId) => remoteChatContentRequest(serverId, REMOTE_CHAT_CONTENT_ROUTES.settings, {}),
      }),
      setRemoteChatContent: scopedHandler(parseRemoteChatContentEnabled, {
        local: async (enabled) => hostRemoteChatContent(await runCauseEffect(remoteChatContent.set({ enabled }))),
        remote: (enabled, serverId) => {
          if (!remoteServers.supportsCapability(serverId, REMOTE_CHAT_CONTENT_CAPABILITY))
            throw new Error(sourceText("error.team.remoteChatContentUnsupported"));
          return remoteChatContentRequest(serverId, REMOTE_CHAT_CONTENT_ROUTES.update, { enabled });
        },
      }),
      getMachineAlerts: scopedQueryHandler({
        local: () => machineAlerts.alerts(),
        remote: (serverId) => remoteMachineAlerts(serverId, MACHINE_RESOURCES_ROUTES.alerts, {}),
      }),
      setMachineAlerts: scopedHandler(decodeMachineAlertSettings, {
        local: (settings) => {
          if (!machineAlerts.canBeResponsible(settings.responsibleMemberId))
            throw new Error(sourceText("error.team.machineAlertMemberInvalid"));
          return runCauseEffect(machineAlerts.setAlerts(settings));
        },
        remote: (settings, serverId) => remoteMachineAlerts(serverId, MACHINE_RESOURCES_ROUTES.updateAlerts, settings),
      }),
      getPromptCacheTtl: scopedQueryHandler({
        local: () => promptCacheTtl.get(),
        remote: (serverId) => remotePromptCacheTtl(serverId, PROMPT_CACHE_TTL_ROUTES.settings, {}),
      }),
      setPromptCacheTtl: scopedHandler(parsePromptCacheTtl, {
        local: (ttl) => runCauseEffect(promptCacheTtl.set(ttl)),
        remote: (ttl, serverId) => remotePromptCacheTtl(serverId, PROMPT_CACHE_TTL_ROUTES.update, { ttl }),
      }),
      getClaudeUserSetup: scopedQueryHandler({
        local: () => claudeUserSetup.get(),
        remote: (serverId) => remoteClaudeUserSetup(serverId, CLAUDE_USER_SETUP_ROUTES.settings, {}),
      }),
      setClaudeUserSetup: scopedHandler(parseClaudeUserSetup, {
        local: (enabled) => runCauseEffect(claudeUserSetup.set(enabled)),
        remote: (enabled, serverId) => remoteClaudeUserSetup(serverId, CLAUDE_USER_SETUP_ROUTES.update, { enabled }),
      }),
      getCacheExpiryCompaction: scopedQueryHandler({
        local: () => cacheExpiryCompaction.get(),
        remote: (serverId) => remoteCacheExpiryCompaction(serverId, CACHE_EXPIRY_COMPACTION_ROUTES.settings, {}),
      }),
      setCacheExpiryCompaction: scopedHandler(parseCacheExpiryCompaction, {
        local: (enabled) => runCauseEffect(cacheExpiryCompaction.set(enabled)),
        remote: (enabled, serverId) =>
          remoteCacheExpiryCompaction(serverId, CACHE_EXPIRY_COMPACTION_ROUTES.update, { enabled }),
      }),
      getBackgroundCompaction: scopedQueryHandler({
        local: () => backgroundCompaction.get(),
        remote: (serverId) => remoteBackgroundCompaction(serverId, BACKGROUND_COMPACTION_ROUTES.settings, {}),
      }),
      setBackgroundCompaction: scopedHandler(parseBackgroundCompaction, {
        local: (enabled) => runCauseEffect(backgroundCompaction.set(enabled)),
        remote: (enabled, serverId) =>
          remoteBackgroundCompaction(serverId, BACKGROUND_COMPACTION_ROUTES.update, { enabled }),
      }),
      getPromptSuggestions: scopedQueryHandler({
        local: () => promptSuggestions.get(),
        remote: (serverId) => remotePromptSuggestions(serverId, PROMPT_SUGGESTION_ROUTES.settings, {}),
      }),
      setPromptSuggestions: scopedHandler(parsePromptSuggestions, {
        local: (enabled) => runCauseEffect(promptSuggestions.set(enabled)),
        remote: (enabled, serverId) => remotePromptSuggestions(serverId, PROMPT_SUGGESTION_ROUTES.update, { enabled }),
      }),
      getVoiceAudio: scopedQueryHandler({
        local: () => voiceAudio.read(),
        remote: (serverId) => remoteVoiceAudio(serverId, VOICE_MESSAGE_AUDIO_ROUTES.settings, {}),
      }),
      setVoiceAudio: scopedHandler(decodeSetVoiceAudioInput, {
        local: (change) => runCauseEffect(voiceAudio.set(change)),
        remote: (change, serverId) => remoteVoiceAudio(serverId, VOICE_MESSAGE_AUDIO_ROUTES.update, change),
      }),
      getMediaApprovalCredits: scopedQueryHandler({
        local: () => mediaApprovalCredits.get(),
        remote: (serverId) => remoteMediaApprovalCredits(serverId, MEDIA_APPROVAL_CREDITS_ROUTES.settings, {}),
      }),
      setMediaApprovalCredits: scopedHandler(parseMediaApprovalCredits, {
        local: (update) => runCauseEffect(mediaApprovalCredits.set(update)),
        remote: (update, serverId) =>
          remoteMediaApprovalCredits(serverId, MEDIA_APPROVAL_CREDITS_ROUTES.update, update),
      }),
      getGoogleAppsUsage: scopedQueryHandler({
        local: () => googleAppsUsage.usage(),
        remote: (serverId) => remoteGoogleAppsUsage(serverId, GOOGLE_APPS_USAGE_ROUTES.usage, {}),
      }),
      setGoogleAppsLimit: scopedHandler(parseGoogleAppsLimit, {
        local: (update) => runCauseEffect(googleAppsUsage.setLimit(update)),
        remote: (update, serverId) => remoteGoogleAppsUsage(serverId, GOOGLE_APPS_USAGE_ROUTES.limit, update),
      }),
      getContextCompactionSizes: scopedQueryHandler({
        local: () => contextCompactionSizes.get(),
        remote: (serverId) => remoteContextCompactionSizes(serverId, null),
      }),
      setContextCompactionSize: scopedHandler(decodeContextCompactionSizeUpdate, {
        local: (update) => runCauseEffect(contextCompactionSizes.set(update.provider, update.tokens)),
        remote: (update, serverId) => remoteContextCompactionSizes(serverId, update),
      }),
      getProviderEnvironment: scopedHandler(parseProviderEnvironmentProvider, {
        local: (provider) => providerEnvironment.get(provider),
        remote: (provider, serverId) =>
          remoteProviderEnvironment(serverId, PROVIDER_ENVIRONMENT_ROUTES.settings, { provider }),
      }),
      setProviderEnvironment: scopedHandler(parseProviderEnvironmentUpdate, {
        local: (update) => runCauseEffect(providerEnvironment.set(update)),
        remote: (update, serverId) => remoteProviderEnvironment(serverId, PROVIDER_ENVIRONMENT_ROUTES.update, update),
      }),
      getModelVisibility: scopedHandler(parseProviderModelVisibilityProvider, {
        local: (provider) => runCauseEffect(modelVisibility.settings(provider)),
        remote: (provider, serverId) => remoteModelVisibility(serverId, MODEL_VISIBILITY_ROUTES.settings, { provider }),
      }),
      setModelVisibility: scopedHandler(parseProviderModelVisibilityChange, {
        local: (change) => runCauseEffect(modelVisibility.set(change)),
        remote: (change, serverId) => remoteModelVisibility(serverId, MODEL_VISIBILITY_ROUTES.update, change),
      }),
      getAgentAccess: scopedQueryHandler({
        local: () => {
          const serverId = localAccessServerId();
          return agentAccessSnapshot(agentAccess.levels(serverId), LOCAL_OWNER, localAgentIds());
        },
        remote: (serverId) => remoteAccess(serverId, AGENT_ACCESS_ROUTES.read, {}),
      }),
      setAgentAccess: scopedHandler(parseAgentAccessChange, {
        local: async (change) => {
          const serverId = localAccessServerId();
          const shown = new Set(localAgentIds());
          const saved = await Effect.runPromise(
            Effect.result(agentAccess.set(serverId, change, shown, shown, localOwner())),
          );
          if (Result.isFailure(saved)) {
            if (saved.failure._tag === "AgentAccessStale") throw new Error(sourceText("error.team.agentAccessStale"));
            throw saved.failure.cause;
          }
          return agentAccessSnapshot(agentAccess.levels(serverId), LOCAL_OWNER, [...shown]);
        },
        remote: (change, serverId) => remoteAccess(serverId, AGENT_ACCESS_ROUTES.set, change),
      }),
      getAuditLog: scopedQueryHandler({
        local: (): ServerAuditLog => {
          const serverId = localServerId();
          return serverId ? serverAudit.read(serverId) : { entries: [] };
        },
        remote: (serverId) => {
          if (!remoteServers.supportsCapability(serverId, SERVER_AUDIT_CAPABILITY))
            throw new Error(sourceText("error.team.serverAuditUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, SERVER_AUDIT_ROUTES.read, decodeServerAuditLog, {
              method: "POST",
              body: {},
            }),
          );
        },
      }),
    },
  };
}

function wireIdentity(input: UpdateHostIdentityInput) {
  return {
    ...(input.serverName === undefined ? {} : { serverName: input.serverName }),
    ...(input.logo === undefined
      ? {}
      : {
          logo: input.logo
            ? { mimeType: input.logo.mimeType, data: Buffer.from(input.logo.bytes).toString("base64") }
            : null,
        }),
  };
}

function parseClaudeUserSetup(value: unknown): boolean {
  if (typeof value !== "boolean") throw new Error("Invalid Claude setup setting.");
  return value;
}

function parseCacheExpiryCompaction(value: unknown): boolean {
  if (typeof value !== "boolean") throw new Error("Invalid cache expiry compaction setting.");
  return value;
}

function parseBackgroundCompaction(value: unknown): boolean {
  if (typeof value !== "boolean") throw new Error("Invalid background compaction setting.");
  return value;
}

function parsePromptSuggestions(value: unknown): boolean {
  if (typeof value !== "boolean") throw new Error("Invalid prompt suggestions setting.");
  return value;
}

function parseMediaApprovalCredits(value: unknown): MediaApprovalCreditsUpdate {
  const update = parseMediaApprovalCreditsUpdate(value);
  if (!update) throw new Error("Invalid media approval credits.");
  return update;
}

function parseGoogleAppsLimit(value: unknown): GoogleAppsLimitUpdate {
  const update = parseGoogleAppsLimitUpdate(value);
  if (!update) throw new Error("Invalid Google apps limit.");
  return update;
}

function parseProviderEnvironmentProvider(value: unknown): ProviderEnvironmentProvider {
  if (!isProviderEnvironmentProvider(value)) throw new Error("A provider with variables is required.");
  return value;
}

function parseProviderEnvironmentUpdate(value: unknown): ProviderEnvironmentUpdate {
  if (
    !isObject(value) ||
    !Array.isArray(value.variables) ||
    value.variables.length > PROVIDER_ENVIRONMENT_LIMITS.variables
  )
    throw new Error("Invalid provider variables.");
  const provider = parseProviderEnvironmentProvider(value.provider);
  const variables: ProviderEnvironmentVariableInput[] = value.variables.map((item: unknown) => {
    if (
      !isObject(item) ||
      typeof item.name !== "string" ||
      item.name.length > PROVIDER_ENVIRONMENT_LIMITS.name ||
      typeof item.sensitive !== "boolean" ||
      (item.value !== null && (typeof item.value !== "string" || item.value.length > PROVIDER_ENVIRONMENT_LIMITS.value))
    )
      throw new Error("Invalid provider variables.");
    return { name: item.name, value: item.value, sensitive: item.sensitive };
  });
  return { provider, variables };
}

function parsePromptCacheTtl(value: unknown): PromptCacheTtl {
  if (!isPromptCacheTtl(value)) throw new Error("Prompt cache time is required.");
  return value;
}

function parseMemoryReviewCount(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw new Error("Memory review interval is required.");
  return value;
}

function parseSkillLearningText(value: unknown): string {
  if (typeof value !== "string" || !value || value.length > 32) throw new Error("Skill learning mode is required.");
  return value;
}

function parseRemoteChatContentEnabled(value: unknown): boolean {
  if (typeof value !== "boolean") throw new Error(sourceText("error.team.remoteChatContentRequired"));
  return value;
}

function parseEarlyAccessEnabled(value: unknown): boolean {
  if (typeof value !== "boolean") throw new Error("Early access setting is required.");
  return value;
}

function parseBrowsingMemoryEnabled(value: unknown): boolean {
  if (typeof value !== "boolean") throw new Error("Browsing memory setting is required.");
  return value;
}

function parseMemoryLimitCount(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0)
    throw new Error("Agent memory limit is required.");
  return value;
}

function parseRestartMode(value: unknown): UpdateRestartMode {
  if (!isOneOf(UPDATE_RESTART_MODES, value)) throw new Error("A restart mode is required.");
  return value;
}
