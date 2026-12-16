import { isAvatarMimeType } from "@openbot/contracts/avatar-images";
import { decodeCustomWidgetPicture, decodeCustomWidgetSnapshot } from "@openbot/contracts/custom-widgets";
import { FEEDBACK_CHECK_CAPABILITY } from "@openbot/contracts/feedback";
import {
  type ArchivedAgentTasksCursor,
  type ArchivedAgentTasksPage,
  type AvatarColor,
  agentSpeed,
  assertStorageUsageScope,
  CHANNEL_CHATS_CAPABILITY,
  canAdministerServer,
  decodeAgentAdminSettings,
  decodeAgentBackupModelSettings,
  decodeAgentBuiltinMemorySettings,
  decodeAgentDefaultsOverview,
  decodeAgentEmailSendSettings,
  decodeAgentFastModels,
  decodeAgentFastModeSettings,
  decodeAgentHostSettings,
  decodeAgentInstructionsFileFromMain,
  decodeAgentMemorySourceSettings,
  decodeAgentNewChatSettings,
  decodeAgentPlanCardSettings,
  decodeAgentSpeedSettings,
  decodeAgentSteeringModels,
  decodeAgentTaskLimitSettings,
  decodeChannelRoutineRuns,
  decodeChannelRoutines,
  decodeChannelSummaries,
  decodeCreditsAskMuted,
  decodeDashboardSnapshot,
  decodeInstalledSkills,
  decodeLibraryFoldersSnapshot,
  decodeMachineMetrics,
  decodeStorageDisk,
  decodeStorageUsage,
  type HiddenAgent,
  isAgentMemory,
  isClientAgentModelOption,
  isKnownAgentProvider,
  isQueueSnapshot,
  isRoutine,
  isRoutineRun,
  LEGACY_RESPONSE_STYLE,
  MCP_SERVERS_CAPABILITY,
  type RoutineCalendar,
  type RoutineCalendarInput,
  type RoutineCalendarOwner,
  type RoutineFields,
  type SetAgentHiddenInput,
  STORAGE_CAPABILITY,
  type TeamRole,
  withFastServiceTiers,
  withKeptModels,
  withSteeringModels,
  withWhatsAppEveryMessage,
  withWhatsAppReadOnly,
  withWhatsAppStatusReactions,
  withWhatsAppWorkingMessages,
  withWorkspaceOnlyLimit,
} from "@openbot/contracts/ipc";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_ACCESS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-access-v1";
import { AGENT_ADMIN_CAPABILITY, AGENT_ADMIN_ROUTES } from "@openbot/contracts/team-protocol/agent-admin-v1";
import { AGENT_ARCHIVED_THREADS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-archived-threads-v1";
import {
  AGENT_BACKUP_MODELS_CAPABILITY,
  AGENT_BACKUP_MODELS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-backup-models-v1";
import {
  AGENT_BUILTIN_MEMORY_CAPABILITY,
  AGENT_BUILTIN_MEMORY_ROUTES,
} from "@openbot/contracts/team-protocol/agent-builtin-memory-v1";
import {
  AGENT_COLORS_CAPABILITY,
  AGENT_COLORS_ROUTES,
  type AgentColorsSnapshot,
  decodeAgentColorsSnapshot,
} from "@openbot/contracts/team-protocol/agent-colors-v1";
import { AGENT_DEFAULTS_CAPABILITY, AGENT_DEFAULTS_ROUTES } from "@openbot/contracts/team-protocol/agent-defaults-v1";
import {
  AGENT_EMAIL_SEND_CAPABILITY,
  AGENT_EMAIL_SEND_ROUTES,
} from "@openbot/contracts/team-protocol/agent-email-send-v1";
import {
  AGENT_FAST_MODE_CAPABILITY,
  AGENT_FAST_MODE_ROUTES,
} from "@openbot/contracts/team-protocol/agent-fast-mode-v1";
import { AGENT_FOLDERS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-folders-v1";
import { AGENT_HIDDEN_CAPABILITY } from "@openbot/contracts/team-protocol/agent-hidden-v1";
import {
  AGENT_HOST_SETTINGS_CAPABILITY,
  AGENT_HOST_SETTINGS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-host-settings-v1";
import { AGENT_IMPORT_CAPABILITY, AGENT_IMPORT_UPLOAD_BYTES } from "@openbot/contracts/team-protocol/agent-import-v1";
import { AGENT_IMPORT_V2_CAPABILITY } from "@openbot/contracts/team-protocol/agent-import-v2";
import { AGENT_INSTALL_CAPABILITY } from "@openbot/contracts/team-protocol/agent-install-v1";
import {
  AGENT_INSTRUCTIONS_CAPABILITY,
  AGENT_INSTRUCTIONS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-instructions-v1";
import { AGENT_MEET_MODEL_CAPABILITY } from "@openbot/contracts/team-protocol/agent-meet-model-v1";
import { AGENT_MEMORIES_CAPABILITY } from "@openbot/contracts/team-protocol/agent-memories-v1";
import { AGENT_MEMORY_ARCHIVE_CAPABILITY } from "@openbot/contracts/team-protocol/agent-memory-archive-v1";
import { AGENT_MEMORY_LIMIT_CAPABILITY } from "@openbot/contracts/team-protocol/agent-memory-limit-v1";
import {
  AGENT_MEMORY_SOURCE_CAPABILITY,
  AGENT_MEMORY_SOURCE_ROUTES,
  AGENT_MEMORY_SOURCE_SELF_HOSTED_CAPABILITY,
} from "@openbot/contracts/team-protocol/agent-memory-source-v1";
import { AGENT_NEW_CHAT_CAPABILITY, AGENT_NEW_CHAT_ROUTES } from "@openbot/contracts/team-protocol/agent-new-chat-v1";
import { AGENT_NOTIFICATION_LEVELS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-notification-levels-v1";
import {
  AGENT_PLAN_CARD_CAPABILITY,
  AGENT_PLAN_CARD_ROUTES,
} from "@openbot/contracts/team-protocol/agent-plan-card-v1";
import { AGENT_PUBLISH_CAPABILITY } from "@openbot/contracts/team-protocol/agent-publish-v1";
import { AGENT_QUEUE_TASK_CAPABILITY } from "@openbot/contracts/team-protocol/agent-queue-task-v1";
import { AGENT_SESSION_SETTINGS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-session-settings-v1";
import { AGENT_SPEED_CAPABILITY, AGENT_SPEED_ROUTES } from "@openbot/contracts/team-protocol/agent-speed-v1";
import {
  AGENT_TASK_LIMIT_CAPABILITY,
  AGENT_TASK_LIMIT_ROUTES,
} from "@openbot/contracts/team-protocol/agent-task-limit-v1";
import { AGENT_TASKS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import {
  AGENT_THREAD_BRANCHES_CAPABILITY,
  withAgentThreadBranches,
} from "@openbot/contracts/team-protocol/agent-thread-branches-v1";
import { AGENT_THREAD_FILES_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-files-v1";
import { AGENT_THREAD_PAGES_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-pages-v1";
import { AGENT_THREAD_READS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-reads-v1";
import { AGENT_THREAD_REPLIES_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-replies-v1";
import { AGENT_THREAD_UNREAD_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-unread-v1";
import { AGENT_THREADS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-threads-v1";
import { AGENT_UPDATE_CAPABILITY } from "@openbot/contracts/team-protocol/agent-update-v1";
import {
  AGENT_USAGE_LIMIT_CAPABILITY,
  AGENT_USAGE_LIMIT_ROUTES,
  isAgentUsageLimits,
} from "@openbot/contracts/team-protocol/agent-usage-limit-v1";
import { AGENT_VOICES_CAPABILITY } from "@openbot/contracts/team-protocol/agent-voices-v1";
import { ATTACHMENT_PREVIEW_CAPABILITY } from "@openbot/contracts/team-protocol/attachment-preview-v1";
import { ATTENTION_QUEUE_CAPABILITY } from "@openbot/contracts/team-protocol/attention-queue-v1";
import {
  BACKGROUND_PROCESSES_CAPABILITY,
  BACKGROUND_PROCESSES_ROUTES,
  decodeBackgroundProcessesResponse,
} from "@openbot/contracts/team-protocol/background-processes-v1";
import { BITWARDEN_CONNECTOR_CAPABILITY } from "@openbot/contracts/team-protocol/bitwarden-connector-v1";
import { BROWSER_PROFILES_CAPABILITY } from "@openbot/contracts/team-protocol/browser-profiles-v1";
import { BROWSER_PROXIES_CAPABILITY } from "@openbot/contracts/team-protocol/browser-proxies-v1";
import { BROWSING_MEMORY_CAPABILITY } from "@openbot/contracts/team-protocol/browsing-memory-v1";
import { CHANNEL_FOLDERS_CAPABILITY } from "@openbot/contracts/team-protocol/channel-folders-v1";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { CHAT_HISTORY_CAPABILITY, CHAT_HISTORY_ROUTES } from "@openbot/contracts/team-protocol/chat-history-v1";
import { CONNECTORS_CAPABILITY, GITHUB_ACCOUNTS_CAPABILITY } from "@openbot/contracts/team-protocol/connectors-v1";
import {
  CONTEXT_COMPACT_CAPABILITY,
  CONTEXT_COMPACT_ROUTES,
} from "@openbot/contracts/team-protocol/context-compact-v1";
import { CONTEXT_RESET_CAPABILITY } from "@openbot/contracts/team-protocol/context-reset-v1";
import {
  CONVERSATION_FILE_SEARCH_CAPABILITY,
  CONVERSATION_FILE_SEARCH_ROUTES,
  type ConversationFileSearchRequest,
  decodeConversationFileSearchResponse,
} from "@openbot/contracts/team-protocol/conversation-file-search-v1";
import { CONVERSATION_UNREAD_FROM_CAPABILITY } from "@openbot/contracts/team-protocol/conversation-unread-from-v1";
import {
  TEAM_AGENT_CREATE_MODEL_CAPABILITY,
  TEAM_ANY_FILE_ATTACHMENTS_CAPABILITY,
  TEAM_EML_ATTACHMENTS_CAPABILITY,
  TEAM_MEDIA_ATTACHMENTS_CAPABILITY,
  TEAM_MESSAGE_CLIENT_ID_CAPABILITY,
  TEAM_MP4_ATTACHMENTS_CAPABILITY,
  TEAM_SEMANTIC_TAGS_CAPABILITY,
  TEAM_SVG_ATTACHMENTS_CAPABILITY,
  TEAM_ZIP_ATTACHMENTS_CAPABILITY,
} from "@openbot/contracts/team-protocol/current";
import { CUSTOM_WIDGETS_CAPABILITY, CUSTOM_WIDGETS_ROUTES } from "@openbot/contracts/team-protocol/custom-widgets-v1";
import { DASHBOARD_CAPABILITY, DASHBOARD_ROUTES } from "@openbot/contracts/team-protocol/dashboard-v1";
import { EVENTS_CAPABILITY } from "@openbot/contracts/team-protocol/events-v1";
import { FOLLOW_UPS_CAPABILITY } from "@openbot/contracts/team-protocol/follow-ups-v1";
import { GOOGLE_APPS_USAGE_CAPABILITY } from "@openbot/contracts/team-protocol/google-apps-usage-v1";
import { HOST_AGENT_LIMIT_CAPABILITY } from "@openbot/contracts/team-protocol/host-agent-limit-v1";
import { HOST_MEMBER_UPDATE_CAPABILITY } from "@openbot/contracts/team-protocol/host-member-update-v1";
import { HOST_PERSONALITY_CAPABILITY } from "@openbot/contracts/team-protocol/host-personality-v1";
import { HOST_RELEASE_CAPABILITY } from "@openbot/contracts/team-protocol/host-release-v1";
import { HOST_RESTART_CAPABILITY } from "@openbot/contracts/team-protocol/host-restart-v1";
import { HOST_SHARED_INSTRUCTIONS_CAPABILITY } from "@openbot/contracts/team-protocol/host-shared-instructions-v1";
import { HOST_SIGNAL_HOME_CAPABILITY } from "@openbot/contracts/team-protocol/host-signal-home-v1";
import { HOST_TIMEZONE_CAPABILITY } from "@openbot/contracts/team-protocol/host-timezone-v1";
import { HOST_TURN_LIMITS_CAPABILITY } from "@openbot/contracts/team-protocol/host-turn-limits-v1";
import { HOST_UPDATE_EARLY_ACCESS_CAPABILITY } from "@openbot/contracts/team-protocol/host-update-early-access-v1";
import { HOST_UPDATE_CAPABILITY } from "@openbot/contracts/team-protocol/host-update-v1";
import { HOST_VOICE_MODEL_CAPABILITY } from "@openbot/contracts/team-protocol/host-voice-model-v1";
import { HOSTED_SITES_CAPABILITY } from "@openbot/contracts/team-protocol/hosted-sites-v1";
import { INSTANCE_TRANSFER_CHUNKS_CAPABILITY } from "@openbot/contracts/team-protocol/instance-transfer-chunks-v1";
import { INSTANCE_TRANSFER_LARGE_CAPABILITY } from "@openbot/contracts/team-protocol/instance-transfer-large-v1";
import {
  INSTANCE_TRANSFER_CAPABILITY,
  INSTANCE_TRANSFER_REMOTE_BYTES,
} from "@openbot/contracts/team-protocol/instance-transfer-v1";
import {
  LIBRARY_FOLDERS_CAPABILITY,
  LIBRARY_FOLDERS_ROUTES,
} from "@openbot/contracts/team-protocol/library-folders-v1";
import { LIVE_VOICE_CAPABILITY } from "@openbot/contracts/team-protocol/live-voice-v1";
import {
  MACHINE_RESOURCES_CAPABILITY,
  MACHINE_RESOURCES_ROUTES,
} from "@openbot/contracts/team-protocol/machine-resources-v1";
import { MCP_ACCESS_CAPABILITY } from "@openbot/contracts/team-protocol/mcp-access-v1";
import { MCP_SIGN_IN_CAPABILITY } from "@openbot/contracts/team-protocol/mcp-sign-in-v1";
import {
  MEDIA_APPROVAL_CHOICE_CAPABILITY,
  MEDIA_APPROVAL_CHOICE_ROUTES,
} from "@openbot/contracts/team-protocol/media-approval-choice-v1";
import { MEDIA_APPROVAL_CREDITS_CAPABILITY } from "@openbot/contracts/team-protocol/media-approval-credits-v1";
import { MEMORY_REVIEW_CAPABILITY } from "@openbot/contracts/team-protocol/memory-review-v1";
import { MESSAGE_DELETE_CAPABILITY, MESSAGE_DELETE_ROUTES } from "@openbot/contracts/team-protocol/message-delete-v1";
import { MESSAGE_PINS_CAPABILITY } from "@openbot/contracts/team-protocol/message-pins-v1";
import { MODEL_STEERING_CAPABILITY, MODEL_STEERING_ROUTES } from "@openbot/contracts/team-protocol/model-steering-v1";
import {
  MODEL_VISIBILITY_KEPT_CAPABILITY,
  MODEL_VISIBILITY_KEPT_ROUTES,
} from "@openbot/contracts/team-protocol/model-visibility-kept-v1";
import {
  NOTIFICATION_ONLY_MY_AGENTS_CAPABILITY,
  NOTIFICATION_RULES_CAPABILITY,
} from "@openbot/contracts/team-protocol/notification-rules-v1";
import { ONEPASSWORD_CONNECTOR_CAPABILITY } from "@openbot/contracts/team-protocol/onepassword-connector-v1";
import { OPENBOT_MCP_CAPABILITY } from "@openbot/contracts/team-protocol/openbot-mcp-v1";
import { PASSWORD_MANAGERS_CAPABILITY } from "@openbot/contracts/team-protocol/password-managers-v1";
import { PROVIDER_ACCOUNT_MODELS_CAPABILITY } from "@openbot/contracts/team-protocol/provider-account-models-v1";
import { PROVIDER_ACCOUNT_POOL_MODELS_CAPABILITY } from "@openbot/contracts/team-protocol/provider-account-pool-models-v1";
import { PROVIDER_ACCOUNT_POOL_CAPABILITY } from "@openbot/contracts/team-protocol/provider-account-pool-v1";
import { PROVIDER_ACCOUNTS_CAPABILITY } from "@openbot/contracts/team-protocol/provider-accounts-v1";
import { PROVIDERS_ADMIN_CAPABILITY } from "@openbot/contracts/team-protocol/providers-v1";
import { TEAM_QUEUE_EDIT_CAPABILITY } from "@openbot/contracts/team-protocol/queue-edit-v1";
import { REMOTE_AGENT_BRIDGE_ROUTES } from "@openbot/contracts/team-protocol/remote-agent-bridge-v1";
import { REMOTE_CHAT_CONTENT_CAPABILITY } from "@openbot/contracts/team-protocol/remote-chat-content-v1";
import {
  compactRoutineCalendar,
  decodeCompactRoutineCalendar,
  ROUTINE_CALENDAR_CAPABILITY,
  ROUTINE_CALENDAR_ROUTES,
  routineCalendarOfCompact,
} from "@openbot/contracts/team-protocol/routine-calendar-v1";
import { ROUTINE_CARDS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-cards-v1";
import {
  decodeRemovedRoutineCheckScript,
  decodeRoutineCheckScripts,
  ROUTINE_CHECK_SCRIPTS_CAPABILITY,
  ROUTINE_CHECK_SCRIPTS_ROUTES,
} from "@openbot/contracts/team-protocol/routine-check-scripts-v1";
import { ROUTINE_RECOVERY_CAPABILITY } from "@openbot/contracts/team-protocol/routine-recovery-v1";
import { ROUTINE_RESULTS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-results-v1";
import { ROUTINES_ONCE_CAPABILITY } from "@openbot/contracts/team-protocol/routines-once-v1";
import { SERVER_AUDIT_CAPABILITY } from "@openbot/contracts/team-protocol/server-audit-v1";
import { SHARED_TABLES_CAPABILITY } from "@openbot/contracts/team-protocol/shared-tables-v1";
import {
  decodeSideQuestionResponse,
  SIDE_QUESTION_CAPABILITY,
  SIDE_QUESTION_ROUTES,
} from "@openbot/contracts/team-protocol/side-question-v1";
import { SIGN_IN_RELAY_RETURN_CAPABILITY } from "@openbot/contracts/team-protocol/sign-in-relay-return-v1";
import { SIGN_IN_RELAY_CAPABILITY } from "@openbot/contracts/team-protocol/sign-in-relay-v1";
import { SKILL_LEARNING_CAPABILITY } from "@openbot/contracts/team-protocol/skill-learning-v1";
import { SKILLS_ADMIN_CAPABILITY } from "@openbot/contracts/team-protocol/skills-admin-v1";
import { STORAGE_DISK_CAPABILITY, STORAGE_DISK_ROUTES } from "@openbot/contracts/team-protocol/storage-disk-v1";
import {
  STORAGE_USER_FILES_CAPABILITY,
  STORAGE_USER_FILES_ROUTES,
} from "@openbot/contracts/team-protocol/storage-user-files-v1";
import { STORAGE_ROUTES } from "@openbot/contracts/team-protocol/storage-v1";
import { USAGE_CREDITS_CAPABILITY } from "@openbot/contracts/team-protocol/usage-credits-v1";
import type { TeamProtocolV1Capability } from "@openbot/contracts/team-protocol/v1";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { decodeTeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { VAULT_IMPORT_CAPABILITY } from "@openbot/contracts/team-protocol/vault-import-v1";
import { VAULT_CAPABILITY } from "@openbot/contracts/team-protocol/vault-v1";
import { VAULT_V2_CAPABILITY } from "@openbot/contracts/team-protocol/vault-v2";
import { VAULT_V3_CAPABILITY } from "@openbot/contracts/team-protocol/vault-v3";
import { VAULT_V4_CAPABILITY } from "@openbot/contracts/team-protocol/vault-v4";
import { VOICE_AGENT_PREPARE_CAPABILITY } from "@openbot/contracts/team-protocol/voice-agent-prepare-v1";
import { WHATSAPP_CONNECTOR_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-connector-v1";
import { WHATSAPP_EVERY_MESSAGE_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-every-message-v1";
import { WHATSAPP_READ_ONLY_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-read-only-v1";
import { WHATSAPP_STATUS_REACTIONS_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-status-reactions-v1";
import { WHATSAPP_WORKING_MESSAGE_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-working-message-v1";
import { WORKFLOWS_CHATS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-chats-v1";
import { WORKFLOWS_GITHUB_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-github-v1";
import { WORKFLOWS_MEDIA_SIZE_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-media-size-v1";
import { WORKFLOWS_MEDIA_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-media-v1";
import { WORKFLOWS_PAUSE_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-pause-v1";
import { WORKFLOWS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-v1";
import { WORKSPACE_ONLY_PROCESS_LIMIT_CAPABILITY } from "@openbot/contracts/team-protocol/workspace-only-process-limit-v1";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { sourceText } from "@openbot/i18n/source";
import { readHostAnalytics } from "@openbot/team-client";
import { requestFollowUpServer, requestFollowUpStatus, requestFollowUps } from "@openbot/team-client/follow-ups";
import { readPlanLimits } from "@openbot/team-client/plan-limits";
import {
  MOBILE_ATTACHMENT_BYTES,
  type RemoteDownloadWatch,
  type RemoteFileUpload,
  type RemoteLargeDownload,
} from "@openbot/team-client/remote-peer";
import {
  buildRoutineCalendar,
  type RoutineCalendarSource,
  splitHostRoutineCalendar,
} from "@openbot/team-client/routine-calendar";
import {
  createOnceAgentRoutine,
  isOnceSchedule,
  listOnceAgentRoutines,
  listOnceChannelRoutines,
  type RoutinesOncePost,
  requireReleasedScheduleOn,
  updateAgentRoutineOnce,
} from "@openbot/team-client/routines-once";
import {
  addAgentFolder,
  addChannelFolder,
  bitwardenConnectorRequest,
  browseAgentFolders,
  browseChannelFolders,
  cancelHostUpdate,
  cancelSignInRelay,
  changeHostVoiceModel,
  checkHostForUpdate,
  checkHostRelease,
  clearHostBrowserData,
  completeSignInRelay,
  connectPasswordManager,
  createHostBrowserProfile,
  deleteEventRoutine,
  deleteHostBrowserProfile,
  deleteHostBrowserProxy,
  deleteHostedSite,
  deleteHostVaultItem,
  deleteSharedTable,
  excludeAgentFolder,
  getHostAgentAccess,
  getHostAgentBrowserProfile,
  getHostAgentLimit,
  getHostAgentMemoryLimit,
  getHostAuditLog,
  getHostBrowsingMemory,
  getHostGoogleAppsUsage,
  getHostMcpAccess,
  getHostMediaApprovalCredits,
  getHostMemoryReview,
  getHostPersonality,
  getHostReleaseStatus,
  getHostRemoteChatContent,
  getHostSharedInstructions,
  getHostSignalHome,
  getHostSkillLearning,
  getHostTimezone,
  getHostTurnLimits,
  getHostUpdateEarlyAccess,
  getHostUpdateStatus,
  getHostVoiceModel,
  getRoutineResultDestination,
  githubConnectorDisconnectAccount,
  githubConnectorRepositories,
  githubConnectorRequest,
  giveEventRoutineSecretToAgent,
  importHostVaultCsv,
  includeAgentFolder,
  installAgentSkill,
  installAgentTemplate,
  installMarketplaceAgent,
  listAgentNotificationLevels,
  listAgentSkills,
  listEventActivity,
  listEventRoutines,
  listHiddenAgents,
  listHostBrowserProfiles,
  listHostBrowserProxies,
  listHostedSites,
  listHostVault,
  listHostVaultCodes,
  listMcpServers,
  listMcpSignIns,
  listPasswordManagers,
  listProviderAccountsWithModels,
  listRoutineResultOptions,
  listSharedTables,
  manageOpenBotMcp,
  meetModelSettings,
  messagingConnectorAddOrchestrator,
  messagingConnectorComplete,
  messagingConnectorConnect,
  messagingConnectorDisconnect,
  messagingConnectorOverview,
  messagingConnectorReconnect,
  messagingConnectorSetEnabled,
  onePasswordConnectorRequest,
  passwordManagerRequest,
  previewAgentTemplate,
  publishAgentTemplate,
  readAgentFolders,
  readAgentSessionSettings,
  readAgentVoices,
  readChannelFolders,
  readNotificationRules,
  removeAgentFolder,
  removeChannelFolder,
  removeNotificationException as removeHostNotificationException,
  removeMcpServer,
  requestHostRestart,
  resetAgentSessionSetting,
  rotateEventRoutineSecret,
  saveEventRoutine,
  saveHostBrowserProxy,
  saveHostVaultItem,
  saveMcpServer,
  setAgentHidden,
  setAgentNotificationLevel,
  setAgentProviderAccount,
  setAgentSessionSetting,
  setAgentSkillEnabled,
  setAgentVoices,
  setHostAgentAccess,
  setHostAgentLimit,
  setHostAgentMemoryLimit,
  setHostBrowserProfileProxy,
  setHostBrowsingMemory,
  setHostGoogleAppsLimit,
  setHostMcpAccess,
  setHostMediaApprovalCredits,
  setHostMemoryReview,
  setNotificationDefaults as setHostNotificationDefaults,
  setNotificationException as setHostNotificationException,
  setHostPersonality,
  setHostRemoteChatContent,
  setHostSharedInstructions,
  setHostSignalHome,
  setHostSkillLearning,
  setHostTimezone,
  setHostTurnLimits,
  setHostUpdateEarlyAccess,
  setHostUpdateSettings,
  setMcpServerEnabled,
  setOwnServerNotificationLevel,
  setRoutineResultDestination,
  signInRelayStatus,
  signOutMcpServer,
  startHostUpdate,
  startMcpSignInRelay,
  startMcpSignInRelayWithReturn,
  testEventRoutine,
  testMcpServer,
  uninstallAgentSkill,
  unpublishAgentTemplate,
  updateHostAgentBrowserProfile,
  updateHostBrowserProfile,
  whatsappConnectorAddOrchestrator,
  whatsappConnectorAddSender,
  whatsappConnectorAnswerRequest,
  whatsappConnectorCancelLink,
  whatsappConnectorDisconnect,
  whatsappConnectorEveryMessage,
  whatsappConnectorGroups,
  whatsappConnectorLinkState,
  whatsappConnectorOverview,
  whatsappConnectorReadOnly,
  whatsappConnectorReconnect,
  whatsappConnectorRemoveSender,
  whatsappConnectorSetEnabled,
  whatsappConnectorSetGroupEveryMessage,
  whatsappConnectorSetOwnNumber,
  whatsappConnectorSetSenderReadOnly,
  whatsappConnectorSetStatusReactions,
  whatsappConnectorSetWorkingMessage,
  whatsappConnectorStartLink,
  whatsappConnectorStatusReactions,
  whatsappConnectorWorkingMessages,
} from "@openbot/team-client/team-admin-requests";
import {
  type AgentMemoriesRequest,
  agentTaskControl,
  applyAgentImport,
  applyInstanceTransfer,
  archiveAgentMemory,
  branchAgentThread,
  clearAgentContext,
  deleteAgentThread,
  discardAgentImport,
  discardInstanceTransfer,
  downloadInstanceTransfer,
  instanceTransferSizeRefusal,
  listAgentTasks,
  listAgentThreadBranches,
  listAgentThreadReads,
  listAgentThreadUnread,
  listArchivedAgentTasks,
  listAttentionQueue,
  listMessagePins,
  loadInstanceTransferSummary,
  markAgentThreadRead,
  prepareVoiceAgent,
  readAgentMemories,
  readAgentMemorySelection,
  readAgentTask,
  readAgentThreadPage,
  readArchivedAgentMemories,
  renameAgentThread,
  restoreAgentMemory,
  runQueuedMessageAsAgentTask,
  sendAgentTaskMessage,
  setAgentMemoryInclusion,
  setMessagePinned,
  stageAgentImport,
  stageAgentImportInParts,
  stageInstanceTransfer,
  stageInstanceTransferInParts,
  startAgentTask,
  startLiveVoice,
  stopLiveVoice,
  stopRoutineRun,
  type TeamApiRequest,
  TeamRequestError,
} from "@openbot/team-client/team-api-requests";
import type { QueryClient } from "@tanstack/react-query";
import { Effect } from "effect";
import * as Crypto from "expo-crypto";
import { createProviderAdmin } from "@/features/servers/model/provider-admin";
import { saveAgentAvatar, savedAgentAvatar } from "@/features/workspace/model/agent-avatar-cache";
import { isConnectionStop } from "@/features/workspace/model/connection-waits";
import { decodeConversationSearchPage } from "@/features/workspace/model/conversation";
import { type QueryScope, queryKeys } from "@/features/workspace/model/query-keys";
import { attachmentDownloadKey, type DownloadQueue } from "@/features/workspace/model/request-lanes";
import { sharedRoutineReads } from "@/features/workspace/model/routine-read-cache";
import { saveAgentRecord } from "@/features/workspace/model/save-agent-record";
import {
  hasCapability,
  requireCapability,
  type ServerCapabilities,
} from "@/features/workspace/model/server-capabilities";
import { runTeamRequest } from "@/features/workspace/model/team-request";
import { decodeAgentSummaries, ignoreResponse } from "@/features/workspace/model/workspace-records";
import type {
  MobileWorkspaceActions,
  MobileWorkspaceCapabilityCheck,
  MobileWorkspaceState,
  ServerUpdateAccess,
} from "@/features/workspace/model/workspace-types";
import {
  queueOf,
  routinesOf,
  syncedSnapshot,
  type WorkspaceSyncCollections,
} from "@/features/workspace/sync/workspace-sync";

export type WorkspaceRequest = <T>(
  method: string,
  path: string,
  decode: (value: unknown) => T,
  body?: TeamProtocolV2Json,
  serverId?: string | null,
  upload?: RemoteFileUpload,
  onUploadProgress?: (fraction: number) => void,
  largeDownload?: RemoteLargeDownload,
  download?: RemoteDownloadWatch,
) => Promise<T>;

const REMOTE_DESKTOP_CAPABILITY = "remote-desktop" satisfies TeamProtocolV1Capability;

export type HostRequestChecks = Pick<
  MobileWorkspaceState,
  Exclude<MobileWorkspaceCapabilityCheck, "browserViewSupport">
>;

type HostRequestActions = Pick<
  MobileWorkspaceActions,
  | "saveAgentMemory"
  | "deleteAgentMemory"
  | "createAgentRoutine"
  | "updateAgentRoutine"
  | "deleteAgentRoutine"
  | "testAgentRoutine"
  | "loadAgentModels"
  | "loadAgentMemories"
  | "loadArchivedAgentMemories"
  | "archiveAgentMemory"
  | "restoreAgentMemory"
  | "loadAgentMemorySelection"
  | "setAgentMemoryInclusion"
  | "loadAgentRoutines"
  | "loadOnceAgentRoutines"
  | "loadRoutineCalendar"
  | "loadCompactRoutineCalendar"
  | "listEventRoutines"
  | "saveEventRoutine"
  | "loadRoutineResultOptions"
  | "loadRoutineResultDestination"
  | "loadRoutineCheckScripts"
  | "removeRoutineCheckScript"
  | "setRoutineResultDestination"
  | "deleteEventRoutine"
  | "testEventRoutine"
  | "rotateEventRoutineSecret"
  | "giveEventRoutineSecretToAgent"
  | "listEventActivity"
  | "loadHostAnalytics"
  | "searchMessages"
  | "searchFiles"
  | "loadAgentTasks"
  | "followUpServer"
  | "followUpStatus"
  | "followUps"
  | "loadArchivedRoutineTask"
  | "loadAttentionQueue"
  | "loadAgentTaskConversation"
  | "loadOlderAgentTaskMessages"
  | "startAgentTask"
  | "runQueuedMessageAsTask"
  | "sendAgentTaskMessage"
  | "stopRoutineRun"
  | "controlAgentTask"
  | "renameAgentThread"
  | "deleteAgentThread"
  | "branchAgentThread"
  | "loadAgentThreadReads"
  | "loadAgentThreadUnread"
  | "markAgentThreadRead"
  | "loadMessagePins"
  | "setMessagePinned"
  | "askSideQuestion"
  | "respondToTaskPrompt"
  | "loadAgentSkills"
  | "installAgentSkill"
  | "setAgentSkillEnabled"
  | "uninstallAgentSkill"
  | "loadAgentStorage"
  | "loadServerStorage"
  | "loadLibraryFolders"
  | "changeLibraryFolders"
  | "loadDashboard"
  | "changeDashboard"
  | "loadCustomWidgets"
  | "changeCustomWidget"
  | "loadCustomWidgetPicture"
  | "loadServerDisk"
  | "loadMachineMetrics"
  | "clearServerStorage"
  | "loadAgentAdminSettings"
  | "updateAgentAdminSettings"
  | "loadAgentHostSettings"
  | "updateAgentHostSettings"
  | "loadAgentBackupModels"
  | "updateAgentBackupModels"
  | "loadAgentTaskLimit"
  | "updateAgentTaskLimit"
  | "loadAgentNewChat"
  | "updateAgentNewChat"
  | "loadAgentPlanCard"
  | "updateAgentPlanCard"
  | "loadAgentEmailSend"
  | "updateAgentEmailSend"
  | "loadAgentBuiltinMemory"
  | "updateAgentBuiltinMemory"
  | "loadAgentMemorySource"
  | "updateAgentMemorySource"
  | "loadAgentDefaults"
  | "updateAgentDefaults"
  | "setAgentDefaultChoice"
  | "loadBackgroundProcesses"
  | "stopBackgroundProcess"
  | "loadAgentSpeed"
  | "updateAgentSpeed"
  | "loadAgentInstructions"
  | "saveAgentInstructions"
  | "loadProviderAccounts"
  | "loadPlanLimits"
  | "setAgentProviderAccount"
  | "startNewChat"
  | "loadAgentVoices"
  | "setAgentLiveVoice"
  | "startLiveVoice"
  | "prepareVoiceAgent"
  | "stopLiveVoice"
  | "compactContext"
  | "deleteAgentHistory"
  | "loadAgentSessionSettings"
  | "loadAgentFolders"
  | "addAgentFolder"
  | "removeAgentFolder"
  | "excludeAgentFolder"
  | "includeAgentFolder"
  | "browseAgentFolders"
  | "loadChannelFolders"
  | "addChannelFolder"
  | "removeChannelFolder"
  | "browseChannelFolders"
  | "restartServerItself"
  | "loadServerTimezone"
  | "setServerTimezone"
  | "loadRemoteAgentBridge"
  | "remoteAgentBridgeReachStatus"
  | "prepareRemoteAgentBridgeReach"
  | "createRemoteAgentBridgeInvite"
  | "redeemRemoteAgentBridge"
  | "revokeRemoteAgentBridgeInvite"
  | "revokeRemoteAgentBridgeLink"
  | "loadServerTurnLimits"
  | "setServerTurnLimits"
  | "loadServerAgentLimit"
  | "setServerAgentLimit"
  | "loadServerVoiceModel"
  | "meetModelSettings"
  | "changeServerVoiceModel"
  | "loadServerSignalHome"
  | "setServerSignalHome"
  | "loadAgentMemoryLimit"
  | "setAgentMemoryLimit"
  | "loadMediaApprovalCredits"
  | "setMediaApprovalCredits"
  | "loadGoogleAppsUsage"
  | "setGoogleAppsLimit"
  | "loadCreditAsksMuted"
  | "setCreditAsksMuted"
  | "loadMemoryReview"
  | "setMemoryReview"
  | "loadSkillLearning"
  | "setSkillLearning"
  | "loadBrowsingMemory"
  | "setBrowsingMemory"
  | "loadRemoteChatContent"
  | "setRemoteChatContent"
  | "loadServerPersonality"
  | "setServerPersonality"
  | "loadServerSharedInstructions"
  | "setServerSharedInstructions"
  | "loadServerRoles"
  | "setServerRoles"
  | "loadServerAuditLog"
  | "loadAgentNotificationLevels"
  | "setAgentNotificationLevel"
  | "setOwnServerNotificationLevel"
  | "loadNotificationRules"
  | "setNotificationDefaults"
  | "setNotificationException"
  | "removeNotificationException"
  | "githubConnector"
  | "disconnectGitHubAccount"
  | "loadGitHubRepositories"
  | "loadOnePasswordConnector"
  | "connectOnePassword"
  | "disconnectOnePassword"
  | "loadBitwardenConnector"
  | "connectBitwarden"
  | "disconnectBitwarden"
  | "loadPasswordManagers"
  | "connectPasswordManager"
  | "cancelPasswordManager"
  | "disconnectPasswordManager"
  | "loadVault"
  | "loadVaultCodes"
  | "saveVaultItem"
  | "deleteVaultItem"
  | "importVaultCsv"
  | "checkAgentExport"
  | "stageAgentImport"
  | "applyAgentImport"
  | "discardAgentImport"
  | "loadInstanceTransferSummary"
  | "downloadInstanceTransfer"
  | "stageInstanceTransfer"
  | "stageInstanceTransferFile"
  | "applyInstanceTransfer"
  | "discardInstanceTransfer"
  | "loadBrowserProfiles"
  | "createBrowserProfile"
  | "updateBrowserProfile"
  | "clearBrowserData"
  | "deleteBrowserProfile"
  | "loadAgentBrowserProfile"
  | "updateAgentBrowserProfile"
  | "loadBrowserProxies"
  | "saveBrowserProxy"
  | "deleteBrowserProxy"
  | "setBrowserProfileProxy"
  | "loadMessagingConnections"
  | "connectMessaging"
  | "completeMessagingInstall"
  | "reconnectMessaging"
  | "disconnectMessaging"
  | "setMessagingEnabled"
  | "addMessagingOrchestrator"
  | "loadWhatsAppConnector"
  | "startWhatsAppLink"
  | "loadWhatsAppLinkState"
  | "cancelWhatsAppLink"
  | "disconnectWhatsAppNumber"
  | "reconnectWhatsAppNumber"
  | "setWhatsAppEnabled"
  | "addWhatsAppOrchestrator"
  | "loadWhatsAppGroups"
  | "addWhatsAppSender"
  | "removeWhatsAppSender"
  | "answerWhatsAppRequest"
  | "setWhatsAppOwnNumber"
  | "setWhatsAppWorkingMessage"
  | "setWhatsAppStatusReactions"
  | "setWhatsAppSenderReadOnly"
  | "setWhatsAppGroupEveryMessage"
  | "loadServerUpdate"
  | "checkServerUpdate"
  | "startServerUpdate"
  | "cancelServerUpdate"
  | "setServerUpdateSettings"
  | "loadServerEarlyAccess"
  | "setServerEarlyAccess"
  | "loadServerRelease"
  | "checkServerRelease"
  | "loadHostedSites"
  | "deleteHostedSite"
  | "providerAdmin"
  | "manageOpenBotMcp"
  | "listMcpServers"
  | "saveMcpServer"
  | "removeMcpServer"
  | "setMcpServerEnabled"
  | "testMcpServer"
  | "listMcpSignIns"
  | "signOutMcpServer"
  | "loadMcpAccess"
  | "setMcpAccess"
  | "setAgentSessionSetting"
  | "resetAgentSessionSetting"
  | "listSharedTables"
  | "deleteSharedTable"
  | "loadAgentTemplatePreview"
  | "publishAgentTemplate"
  | "unpublishAgentTemplate"
  | "deleteStoredFile"
  | "installAgentTemplate"
  | "installMarketplaceAgent"
  | "mcpSignInRelay"
  | "loadAgentAvatar"
  | "duplicateAgent"
  | "loadQueue"
  | "loadAgentUsageLimits"
  | "editQueue"
  | "changeQueue"
  | "setMessageReaction"
  | "deleteMessage"
  | "downloadAttachment"
  | "hasAttachmentCopies"
  | "downloadAttachmentCopy"
  | "prioritizeAttachmentDownload"
  | "downloadMessageFile"
>;

const savedDownloads = new Map<
  string,
  { promise: Promise<RemoteFileUpload>; wanted: ((() => boolean) | undefined)[] }
>();

function decodeHostFile(value: unknown, savedFile?: string): RemoteFileUpload {
  if (!isDynamicRecord(value) || !isString(value.name) || !isString(value.mimeType) || !isString(value.base64))
    throw new Error("The host returned an invalid file.");
  const file = value.file;
  const saved =
    savedFile !== undefined && isDynamicRecord(file) && file.ref === savedFile && isNumber(file.size)
      ? { ref: savedFile, size: file.size }
      : null;
  return { name: value.name, mimeType: value.mimeType, base64: value.base64, ...(saved ? { file: saved } : {}) };
}

function hidesAgentsOnHost(capabilities: readonly string[] | undefined): boolean {
  return capabilities?.includes(AGENT_HIDDEN_CAPABILITY) ?? false;
}

export function hostOwnsHide(capabilities: readonly string[] | undefined, role: TeamRole | undefined): boolean {
  return hidesAgentsOnHost(capabilities) && canAdministerServer(role);
}

export async function readHostHiddenAgents(
  request: TeamApiRequest,
  capabilities: readonly string[],
): Promise<HiddenAgent[] | null> {
  if (!hidesAgentsOnHost(capabilities)) return null;
  return (await runTeamRequest(listHiddenAgents(request))).agents;
}

export async function writeHostAgentHidden(
  request: TeamApiRequest,
  input: SetAgentHiddenInput,
): Promise<HiddenAgent[]> {
  return (await runTeamRequest(setAgentHidden(request, input))).agents;
}

export function hostKeepsAgentColors(capabilities: readonly string[] | undefined): boolean {
  return capabilities?.includes(AGENT_COLORS_CAPABILITY) ?? false;
}

export async function readHostAgentColors(
  request: TeamApiRequest,
  capabilities: readonly string[],
): Promise<AgentColorsSnapshot["agents"] | null> {
  if (!hostKeepsAgentColors(capabilities)) return null;
  return (await request("POST", AGENT_COLORS_ROUTES.read, decodeAgentColorsSnapshot, {})).agents;
}

export async function writeHostAgentColor(
  request: TeamApiRequest,
  agentId: string,
  color: AvatarColor | null,
): Promise<AgentColorsSnapshot["agents"]> {
  return (await request("POST", AGENT_COLORS_ROUTES.set, decodeAgentColorsSnapshot, { agentId, color })).agents;
}

export function createHostRequestChecks(capabilities: ServerCapabilities): HostRequestChecks {
  const has = (serverId: string, capability: string) => hasCapability(capabilities, serverId, capability);
  return {
    canSearchFiles: (serverId) => has(serverId, CONVERSATION_FILE_SEARCH_CAPABILITY),
    canUseRoutineCards: (serverId) => has(serverId, ROUTINE_CARDS_CAPABILITY),
    canUseTasks: (serverId) => has(serverId, AGENT_TASKS_CAPABILITY),
    canUseFollowUps: (serverId) => has(serverId, FOLLOW_UPS_CAPABILITY),
    canUseAttentionQueue: (serverId) => has(serverId, ATTENTION_QUEUE_CAPABILITY),
    canRunQueuedMessageAsTask: (serverId) =>
      has(serverId, AGENT_QUEUE_TASK_CAPABILITY) && has(serverId, AGENT_TASKS_CAPABILITY),
    canEditThreads: (serverId) => has(serverId, AGENT_THREADS_CAPABILITY),
    canReadThreads: (serverId) => has(serverId, AGENT_THREAD_READS_CAPABILITY),
    canReadThreadUnread: (serverId) =>
      has(serverId, AGENT_THREAD_READS_CAPABILITY) && has(serverId, AGENT_THREAD_UNREAD_CAPABILITY),
    canAttachThreadFiles: (serverId) => has(serverId, AGENT_THREAD_FILES_CAPABILITY),
    canReplyInThreads: (serverId) => has(serverId, AGENT_THREAD_REPLIES_CAPABILITY),
    canPinMessages: (serverId) => has(serverId, MESSAGE_PINS_CAPABILITY),
    canAskSideQuestion: (serverId) => has(serverId, SIDE_QUESTION_CAPABILITY),
    canBranchThreads: (serverId) => has(serverId, AGENT_THREAD_BRANCHES_CAPABILITY),
    canPageThreads: (serverId) => has(serverId, AGENT_THREAD_PAGES_CAPABILITY),
    canArchiveAgentMemories: (serverId) => has(serverId, AGENT_MEMORY_ARCHIVE_CAPABILITY),
    canUseWorkflows: (serverId) => has(serverId, WORKFLOWS_CAPABILITY),
    canUseWorkflowGitHub: (serverId) =>
      has(serverId, WORKFLOWS_CAPABILITY) && has(serverId, WORKFLOWS_GITHUB_CAPABILITY),
    canUseWorkflowChats: (serverId) =>
      has(serverId, WORKFLOWS_CAPABILITY) &&
      has(serverId, WORKFLOWS_CHATS_CAPABILITY) &&
      has(serverId, ROUTINE_RESULTS_CAPABILITY),
    canUseWorkflowMedia: (serverId) => has(serverId, WORKFLOWS_CAPABILITY) && has(serverId, WORKFLOWS_MEDIA_CAPABILITY),
    canUseWorkflowMediaSize: (serverId) =>
      has(serverId, WORKFLOWS_CAPABILITY) &&
      has(serverId, WORKFLOWS_MEDIA_CAPABILITY) &&
      has(serverId, WORKFLOWS_MEDIA_SIZE_CAPABILITY),
    canUseWorkflowAssets: (serverId) =>
      has(serverId, WORKFLOWS_CAPABILITY) &&
      has(serverId, WORKFLOWS_MEDIA_CAPABILITY) &&
      has(serverId, STORAGE_CAPABILITY),
    canPauseWorkflows: (serverId) => has(serverId, WORKFLOWS_CAPABILITY) && has(serverId, WORKFLOWS_PAUSE_CAPABILITY),
    canReadServerStorage: (serverId) => has(serverId, STORAGE_CAPABILITY),
    canOrganizeLibrary: (serverId) => has(serverId, STORAGE_CAPABILITY) && has(serverId, LIBRARY_FOLDERS_CAPABILITY),
    canUseDashboard: (serverId) => has(serverId, DASHBOARD_CAPABILITY),
    canUseCustomWidgets: (serverId) => has(serverId, CUSTOM_WIDGETS_CAPABILITY),
    canLoadRoutineCalendar: (serverId) => has(serverId, ROUTINE_CALENDAR_CAPABILITY),
    canControlComputer: (serverId) => has(serverId, REMOTE_DESKTOP_CAPABILITY),
    canSetAgentNotificationLevel: (serverId) => has(serverId, AGENT_NOTIFICATION_LEVELS_CAPABILITY),
    canSetNotificationRules: (serverId) => has(serverId, NOTIFICATION_RULES_CAPABILITY),
    canSetOnlyMyAgents: (serverId) => has(serverId, NOTIFICATION_ONLY_MY_AGENTS_CAPABILITY),
    canStartNewChat: (serverId) => has(serverId, CONTEXT_RESET_CAPABILITY),
    canCompactContext: (serverId) => has(serverId, CONTEXT_COMPACT_CAPABILITY),
    canDeleteChatHistory: (serverId) => has(serverId, CHAT_HISTORY_CAPABILITY),
    canChooseNewAgentModel: (serverId) => has(serverId, TEAM_AGENT_CREATE_MODEL_CAPABILITY),
    canInstallAgentTemplate: (serverId) => has(serverId, AGENT_INSTALL_CAPABILITY),
    canEditQueue: (serverId) => has(serverId, TEAM_QUEUE_EDIT_CAPABILITY),
    canReadAgentUsageLimits: (serverId) => has(serverId, AGENT_USAGE_LIMIT_CAPABILITY),
    canReadModelSteering: (serverId) => has(serverId, MODEL_STEERING_CAPABILITY),
    canRetryMessage: (serverId) => has(serverId, TEAM_MESSAGE_CLIENT_ID_CAPABILITY),
    canDeleteMessages: (serverId) => has(serverId, MESSAGE_DELETE_CAPABILITY),
    canMarkUnreadFrom: (serverId) => has(serverId, CONVERSATION_UNREAD_FROM_CAPABILITY),
    canUseLiveVoice: (serverId) => has(serverId, LIVE_VOICE_CAPABILITY),
    canUseAgentVoices: (serverId) => has(serverId, AGENT_VOICES_CAPABILITY),
    attachmentSupport: (serverId) => {
      const advertised = capabilities.get(serverId) ?? [];
      return {
        eml: advertised.includes(TEAM_EML_ATTACHMENTS_CAPABILITY),
        media: advertised.includes(TEAM_MEDIA_ATTACHMENTS_CAPABILITY),
        zip: advertised.includes(TEAM_ZIP_ATTACHMENTS_CAPABILITY),
        mp4: advertised.includes(TEAM_MP4_ATTACHMENTS_CAPABILITY),
        svg: advertised.includes(TEAM_SVG_ATTACHMENTS_CAPABILITY),
        anyFile: advertised.includes(TEAM_ANY_FILE_ATTACHMENTS_CAPABILITY),
      };
    },
  };
}

function decodeBridgeInvite(value: unknown): {
  inviteId: string;
  code: string;
  expiresAt: string;
  serverName: string;
} {
  if (!isDynamicRecord(value) || !isString(value.inviteId) || !isString(value.expiresAt))
    throw new Error("Invalid server link.");
  return {
    inviteId: value.inviteId,
    code: isString(value.code) ? value.code : "",
    expiresAt: value.expiresAt,
    serverName: isString(value.serverName) ? value.serverName : "",
  };
}

function decodeBridgeLink(value: unknown): { linkId: string; peerName: string; createdAt: string } {
  if (!isDynamicRecord(value) || !isString(value.linkId) || !isString(value.peerName))
    throw new Error("Invalid server link.");
  return {
    linkId: value.linkId,
    peerName: value.peerName,
    createdAt: isString(value.createdAt) ? value.createdAt : "",
  };
}

function decodeBridgeInvites(value: unknown): ReturnType<typeof decodeBridgeInvite>[] {
  if (!isDynamicRecord(value) || !Array.isArray(value.invites)) throw new Error("Invalid server link.");
  return value.invites.map(decodeBridgeInvite);
}

function decodeBridgeLinks(value: unknown): ReturnType<typeof decodeBridgeLink>[] {
  if (!isDynamicRecord(value) || !Array.isArray(value.links)) throw new Error("Invalid server link.");
  return value.links.map(decodeBridgeLink);
}

function decodeBridgeReachStatus(value: unknown): {
  ready: boolean;
  reach: string;
  tailscaleConnected: boolean;
  serveConfigured: boolean;
  dnsName: string;
} {
  if (
    !isDynamicRecord(value) ||
    typeof value.ready !== "boolean" ||
    typeof value.tailscaleConnected !== "boolean" ||
    typeof value.serveConfigured !== "boolean" ||
    !isString(value.reach) ||
    !isString(value.dnsName)
  )
    throw new Error("Invalid server link.");
  return {
    ready: value.ready,
    reach: value.reach,
    tailscaleConnected: value.tailscaleConnected,
    serveConfigured: value.serveConfigured,
    dnsName: value.dnsName,
  };
}

export function createHostRequestActions({
  request,
  teamApi,
  queryClient,
  queryScope,
  capabilities,
  attachmentDownloads,
  largeAttachmentDownloads,
  synced,
}: {
  request: WorkspaceRequest;
  teamApi: (serverId: string, onUploadProgress?: (fraction: number) => void) => TeamApiRequest;
  queryClient: QueryClient;
  queryScope: QueryScope;
  capabilities: ServerCapabilities;
  attachmentDownloads: DownloadQueue;
  largeAttachmentDownloads: DownloadQueue;
  synced: WorkspaceSyncCollections;
}): { checks: HostRequestChecks; actions: HostRequestActions } {
  const has = (serverId: string, capability: string) => hasCapability(capabilities, serverId, capability);
  function capabilityApi(
    serverId: string,
    capability: string,
    unsupported: MobileTextKey,
    onUploadProgress?: (fraction: number) => void,
  ): TeamApiRequest {
    requireCapability(capabilities, serverId, capability, unsupported);
    return teamApi(serverId, onUploadProgress);
  }
  const skillsAdmin = (serverId: string) =>
    capabilityApi(serverId, SKILLS_ADMIN_CAPABILITY, "mobile.agent.skill.manageUnsupported");
  const sharedTablesAdmin = (serverId: string) =>
    capabilityApi(serverId, SHARED_TABLES_CAPABILITY, "mobile.agent.tables.unsupported");
  const publishAdmin = (serverId: string) =>
    capabilityApi(serverId, AGENT_PUBLISH_CAPABILITY, "mobile.agent.publish.unsupported");
  const eventsAdmin = (serverId: string) =>
    capabilityApi(serverId, EVENTS_CAPABILITY, "mobile.agent.record.eventsUnsupported");
  const recovery = (serverId: string) => has(serverId, ROUTINE_RECOVERY_CAPABILITY);
  const onceRoutines = (serverId: string) => has(serverId, ROUTINES_ONCE_CAPABILITY);
  const oncePost =
    (serverId: string): RoutinesOncePost =>
    (path, decode, body) =>
      teamApi(serverId)("POST", path, decode, body);
  const builtRoutineCalendar = (
    input: RoutineCalendarInput,
    serverId: string,
    owners?: readonly RoutineCalendarOwner[],
    upcomingRunLimit?: number,
    pausedDayTimeZone?: string,
  ) =>
    runTeamRequest(
      buildRoutineCalendar(
        { from: new Date(input.from), to: new Date(input.to) },
        new Date(),
        routineCalendarSource(
          sharedRoutineReads(queryScope, serverId, teamApi(serverId)),
          has(serverId, CHANNEL_CHATS_CAPABILITY),
          onceRoutines(serverId),
          owners,
        ),
        upcomingRunLimit,
        OLDER_HOST_CALENDAR_REQUESTS,
        pausedDayTimeZone,
      ),
    );
  const hostRoutineCalendar = (
    input: RoutineCalendarInput,
    serverId: string,
    upcomingRunLimit?: number,
    pausedDayTimeZone?: string,
  ) =>
    splitHostRoutineCalendar(
      (range) =>
        teamApi(serverId)("POST", ROUTINE_CALENDAR_ROUTES.calendar, decodeCompactRoutineCalendar, {
          ...hostCalendarRange(range),
          ...(upcomingRunLimit === undefined ? {} : { upcomingRunLimit }),
          ...(pausedDayTimeZone === undefined ? {} : { pausedDayTimeZone }),
        }),
      input,
      upcomingRunLimit,
    );
  const routineResultsAdmin = (serverId: string) =>
    capabilityApi(serverId, ROUTINE_RESULTS_CAPABILITY, "mobile.agent.record.resultDestinationUnsupported");
  const checkScriptsAdmin = (serverId: string) =>
    capabilityApi(serverId, ROUTINE_CHECK_SCRIPTS_CAPABILITY, "error.team.routineCheckScriptsUnsupported");
  const sessionSettingsAdmin = (serverId: string) =>
    capabilityApi(serverId, AGENT_SESSION_SETTINGS_CAPABILITY, "mobile.agent.session.unsupported");
  const foldersAdmin = (serverId: string) =>
    capabilityApi(serverId, AGENT_FOLDERS_CAPABILITY, "mobile.agent.folders.unsupported");
  const channelFoldersAdmin = (serverId: string) =>
    capabilityApi(serverId, CHANNEL_FOLDERS_CAPABILITY, "error.team.channelFoldersUnsupported");
  const tasksApi = (serverId: string) =>
    capabilityApi(serverId, AGENT_TASKS_CAPABILITY, "mobile.server.threads.unsupported");
  const queueTaskApi = (serverId: string) =>
    capabilityApi(serverId, AGENT_QUEUE_TASK_CAPABILITY, "mobile.server.threads.unsupported");
  const threadsApi = (serverId: string) =>
    capabilityApi(serverId, AGENT_THREADS_CAPABILITY, "mobile.chat.threads.unsupported");
  const threadMessageApi = (
    serverId: string,
    { attachmentDraftIds, replyToMessageId }: { attachmentDraftIds?: readonly string[]; replyToMessageId?: string },
  ) =>
    replyToMessageId
      ? capabilityApi(serverId, AGENT_THREAD_REPLIES_CAPABILITY, "mobile.chat.threads.unsupported")
      : attachmentDraftIds?.length
        ? capabilityApi(serverId, AGENT_THREAD_FILES_CAPABILITY, "mobile.chat.threads.filesUnsupported")
        : tasksApi(serverId);
  const threadReadsApi = (serverId: string) =>
    capabilityApi(serverId, AGENT_THREAD_READS_CAPABILITY, "mobile.chat.threads.unsupported");
  const messagePinsApi = (serverId: string) =>
    capabilityApi(serverId, MESSAGE_PINS_CAPABILITY, "mobile.chat.pins.unsupported");
  const threadBranchesApi = (serverId: string) =>
    capabilityApi(serverId, AGENT_THREAD_BRANCHES_CAPABILITY, "mobile.chat.threads.unsupported");
  const restartAdmin = (serverId: string) =>
    capabilityApi(serverId, HOST_RESTART_CAPABILITY, "mobile.server.settings.restartUnsupported");
  const timezoneAdmin = (serverId: string) =>
    capabilityApi(serverId, HOST_TIMEZONE_CAPABILITY, "mobile.server.settings.timezoneUnsupported");
  const turnLimitsAdmin = (serverId: string) =>
    capabilityApi(serverId, HOST_TURN_LIMITS_CAPABILITY, "mobile.server.settings.turnLimitsUnsupported");
  const agentLimitAdmin = (serverId: string) =>
    capabilityApi(serverId, HOST_AGENT_LIMIT_CAPABILITY, "mobile.server.settings.agentLimitUnsupported");
  const signalHomeAdmin = (serverId: string) =>
    capabilityApi(serverId, HOST_SIGNAL_HOME_CAPABILITY, "mobile.server.settings.signalHomeUnsupported");
  const voiceModelAdmin = (serverId: string) =>
    capabilityApi(serverId, HOST_VOICE_MODEL_CAPABILITY, "mobile.server.settings.voiceModelUnsupported");
  const memoryLimitAdmin = (serverId: string) =>
    capabilityApi(serverId, AGENT_MEMORY_LIMIT_CAPABILITY, "mobile.server.settings.memoryLimitUnsupported");
  const mediaApprovalCreditsAdmin = (serverId: string) =>
    capabilityApi(
      serverId,
      MEDIA_APPROVAL_CREDITS_CAPABILITY,
      "mobile.server.settings.mediaApprovalCreditsUnsupported",
    );
  const googleAppsAdmin = (serverId: string) =>
    capabilityApi(serverId, GOOGLE_APPS_USAGE_CAPABILITY, "mobile.server.googleApps.unsupported");
  const creditAsksApi = (serverId: string) =>
    capabilityApi(serverId, MEDIA_APPROVAL_CHOICE_CAPABILITY, "error.team.mediaApprovalChoiceUnsupported");
  const memoryReviewAdmin = (serverId: string) =>
    capabilityApi(serverId, MEMORY_REVIEW_CAPABILITY, "mobile.server.settings.learningUnsupported");
  const skillLearningAdmin = (serverId: string) =>
    capabilityApi(serverId, SKILL_LEARNING_CAPABILITY, "mobile.server.settings.learningUnsupported");
  const browsingMemoryAdmin = (serverId: string) =>
    capabilityApi(serverId, BROWSING_MEMORY_CAPABILITY, "mobile.server.settings.learningUnsupported");
  const remoteChatContentApi = (serverId: string) =>
    capabilityApi(serverId, REMOTE_CHAT_CONTENT_CAPABILITY, "mobile.server.settings.learningUnsupported");
  const personalityApi = (serverId: string) =>
    capabilityApi(serverId, HOST_PERSONALITY_CAPABILITY, "mobile.server.settings.personalityUnsupported");
  const sharedInstructionsApi = (serverId: string) =>
    capabilityApi(
      serverId,
      HOST_SHARED_INSTRUCTIONS_CAPABILITY,
      "mobile.server.settings.sharedInstructionsUnsupported",
    );
  const rolesAdmin = (serverId: string) =>
    capabilityApi(serverId, AGENT_ACCESS_CAPABILITY, "mobile.server.roles.unsupported");
  const mcpAccessAdmin = (serverId: string) =>
    capabilityApi(serverId, MCP_ACCESS_CAPABILITY, "mobile.server.mcp.accessUnsupported");
  const auditAdmin = (serverId: string) =>
    capabilityApi(serverId, SERVER_AUDIT_CAPABILITY, "mobile.server.audit.unsupported");
  const notificationLevelsApi = (serverId: string) =>
    capabilityApi(serverId, AGENT_NOTIFICATION_LEVELS_CAPABILITY, "mobile.agent.notificationLevel.unsupported");
  const notificationRulesApi = (serverId: string) =>
    capabilityApi(serverId, NOTIFICATION_RULES_CAPABILITY, "mobile.settings.notificationRules.unsupported");
  const connectorsAdmin = (serverId: string) =>
    capabilityApi(serverId, CONNECTORS_CAPABILITY, "mobile.server.connectors.unsupported");
  const onePasswordAdmin = (serverId: string) =>
    capabilityApi(serverId, ONEPASSWORD_CONNECTOR_CAPABILITY, "mobile.server.connectors.unsupported");
  const bitwardenAdmin = (serverId: string) =>
    capabilityApi(serverId, BITWARDEN_CONNECTOR_CAPABILITY, "mobile.server.connectors.unsupported");
  const whatsappAdmin = (serverId: string) =>
    capabilityApi(serverId, WHATSAPP_CONNECTOR_CAPABILITY, "mobile.server.connectors.unsupported");
  const passwordManagersAdmin = (serverId: string) =>
    capabilityApi(serverId, PASSWORD_MANAGERS_CAPABILITY, "mobile.server.connectors.unsupported");
  const vaultAdmin = (serverId: string) => capabilityApi(serverId, VAULT_CAPABILITY, "mobile.server.vault.unsupported");
  const vaultVersion = (serverId: string) =>
    has(serverId, VAULT_V4_CAPABILITY)
      ? 4
      : has(serverId, VAULT_V3_CAPABILITY)
        ? 3
        : has(serverId, VAULT_V2_CAPABILITY)
          ? 2
          : 1;
  const vaultImportAdmin = (serverId: string) =>
    capabilityApi(serverId, VAULT_IMPORT_CAPABILITY, "mobile.server.vault.unsupported");
  const agentImportApi = (serverId: string, onUploadProgress?: (fraction: number) => void) =>
    capabilityApi(serverId, AGENT_IMPORT_CAPABILITY, "mobile.server.import.unsupported", onUploadProgress);
  const transferAdmin = (serverId: string, onUploadProgress?: (fraction: number) => void) =>
    capabilityApi(serverId, INSTANCE_TRANSFER_CAPABILITY, "mobile.server.transfer.unsupported", onUploadProgress);
  const phoneTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
  const browserProfilesAdmin = (serverId: string) =>
    capabilityApi(serverId, BROWSER_PROFILES_CAPABILITY, "mobile.server.browserProfiles.unsupported");
  const browserProxiesAdmin = (serverId: string) =>
    capabilityApi(serverId, BROWSER_PROXIES_CAPABILITY, "mobile.server.browserProxies.unsupported");
  const updateApi = (serverId: string, access: ServerUpdateAccess) =>
    capabilityApi(
      serverId,
      access === "admin" ? HOST_UPDATE_CAPABILITY : HOST_MEMBER_UPDATE_CAPABILITY,
      "mobile.server.update.unavailable",
    );
  const updateAdmin = (serverId: string) => updateApi(serverId, "admin");
  const earlyAccessApi = (serverId: string) =>
    capabilityApi(serverId, HOST_UPDATE_EARLY_ACCESS_CAPABILITY, "mobile.server.update.unavailable");
  const releaseApi = (serverId: string) =>
    capabilityApi(serverId, HOST_RELEASE_CAPABILITY, "mobile.server.update.unavailable");
  const sitesApi = (serverId: string) =>
    capabilityApi(serverId, HOSTED_SITES_CAPABILITY, "mobile.server.sites.unsupported");
  const mcpAdmin = (serverId: string) =>
    capabilityApi(serverId, MCP_SERVERS_CAPABILITY, "mobile.server.mcp.unsupported");
  function memoryRequest(serverId: string): AgentMemoriesRequest<TeamRequestError> {
    return (method, path, decode, body) =>
      Effect.tryPromise({
        try: () => request(method, path, decode, body, serverId),
        catch: (cause) => new TeamRequestError({ cause }),
      });
  }
  function memoryArchiveRequest(serverId: string): AgentMemoriesRequest<TeamRequestError> {
    requireCapability(
      capabilities,
      serverId,
      AGENT_MEMORY_ARCHIVE_CAPABILITY,
      "error.team.agentMemoryArchiveUnsupported",
    );
    return memoryRequest(serverId);
  }
  function refreshAgentMemories(serverId: string, agentId: string) {
    for (const part of ["memories", "archived-memories", "memory-selection"] as const)
      void queryClient.invalidateQueries({ queryKey: queryKeys.agentRecord(queryScope, serverId, agentId, part) });
  }
  const checks = createHostRequestChecks(capabilities);
  const actions: HostRequestActions = {
    restartServerItself: async (serverId) => runTeamRequest(requestHostRestart(restartAdmin(serverId))),
    loadRemoteAgentBridge: async (serverId) => {
      requireCapability(
        capabilities,
        serverId,
        "remote-agent-bridge-v1",
        "mobile.server.settings.remoteAgentsDescription",
      );
      const invites = await request("POST", REMOTE_AGENT_BRIDGE_ROUTES.invites, decodeBridgeInvites, {}, serverId);
      const links = await request("POST", REMOTE_AGENT_BRIDGE_ROUTES.links, decodeBridgeLinks, {}, serverId);
      return { invites, links };
    },
    remoteAgentBridgeReachStatus: async (serverId) => {
      requireCapability(
        capabilities,
        serverId,
        "remote-agent-bridge-v1",
        "mobile.server.settings.remoteAgentsDescription",
      );
      return request("POST", REMOTE_AGENT_BRIDGE_ROUTES.reachStatus, decodeBridgeReachStatus, {}, serverId);
    },
    prepareRemoteAgentBridgeReach: async (serverId) => {
      requireCapability(
        capabilities,
        serverId,
        "remote-agent-bridge-v1",
        "mobile.server.settings.remoteAgentsDescription",
      );
      return request("POST", REMOTE_AGENT_BRIDGE_ROUTES.prepareReach, decodeBridgeReachStatus, {}, serverId);
    },
    createRemoteAgentBridgeInvite: async (serverId) => {
      requireCapability(
        capabilities,
        serverId,
        "remote-agent-bridge-v1",
        "mobile.server.settings.remoteAgentsDescription",
      );
      return request("POST", REMOTE_AGENT_BRIDGE_ROUTES.createInvite, decodeBridgeInvite, {}, serverId);
    },
    redeemRemoteAgentBridge: async (code, serverId) => {
      requireCapability(
        capabilities,
        serverId,
        "remote-agent-bridge-v1",
        "mobile.server.settings.remoteAgentsDescription",
      );
      return request("POST", REMOTE_AGENT_BRIDGE_ROUTES.redeem, decodeBridgeLink, { code }, serverId);
    },
    revokeRemoteAgentBridgeInvite: async (inviteId, serverId) => {
      requireCapability(
        capabilities,
        serverId,
        "remote-agent-bridge-v1",
        "mobile.server.settings.remoteAgentsDescription",
      );
      await request("POST", REMOTE_AGENT_BRIDGE_ROUTES.revokeInvite, () => undefined, { inviteId }, serverId);
    },
    revokeRemoteAgentBridgeLink: async (linkId, serverId) => {
      requireCapability(
        capabilities,
        serverId,
        "remote-agent-bridge-v1",
        "mobile.server.settings.remoteAgentsDescription",
      );
      await request("POST", REMOTE_AGENT_BRIDGE_ROUTES.revokeLink, () => undefined, { linkId }, serverId);
    },
    loadServerTimezone: async (serverId) => runTeamRequest(getHostTimezone(timezoneAdmin(serverId))),
    setServerTimezone: async (timezone, serverId) => runTeamRequest(setHostTimezone(timezoneAdmin(serverId), timezone)),
    loadServerTurnLimits: async (serverId) => runTeamRequest(getHostTurnLimits(turnLimitsAdmin(serverId))),
    setServerTurnLimits: async (input, serverId) => runTeamRequest(setHostTurnLimits(turnLimitsAdmin(serverId), input)),
    loadServerAgentLimit: async (serverId) => runTeamRequest(getHostAgentLimit(agentLimitAdmin(serverId))),
    setServerAgentLimit: async (input, serverId) => runTeamRequest(setHostAgentLimit(agentLimitAdmin(serverId), input)),
    meetModelSettings: async (input, serverId) =>
      runTeamRequest(
        meetModelSettings(
          capabilityApi(serverId, AGENT_MEET_MODEL_CAPABILITY, "mobile.server.settings.voiceModelUnsupported"),
          input,
        ),
      ),
    loadServerVoiceModel: async (serverId) => runTeamRequest(getHostVoiceModel(voiceModelAdmin(serverId))),
    loadServerSignalHome: async (serverId) => runTeamRequest(getHostSignalHome(signalHomeAdmin(serverId))),
    setServerSignalHome: async (home, serverId) => runTeamRequest(setHostSignalHome(signalHomeAdmin(serverId), home)),
    changeServerVoiceModel: async (change, serverId) =>
      runTeamRequest(changeHostVoiceModel(voiceModelAdmin(serverId), change)),
    loadAgentMemoryLimit: async (serverId) => runTeamRequest(getHostAgentMemoryLimit(memoryLimitAdmin(serverId))),
    setAgentMemoryLimit: async (limit, serverId) =>
      runTeamRequest(setHostAgentMemoryLimit(memoryLimitAdmin(serverId), limit)),
    loadMediaApprovalCredits: async (serverId) =>
      runTeamRequest(getHostMediaApprovalCredits(mediaApprovalCreditsAdmin(serverId))),
    setMediaApprovalCredits: async (update, serverId) =>
      runTeamRequest(setHostMediaApprovalCredits(mediaApprovalCreditsAdmin(serverId), update)),
    loadGoogleAppsUsage: async (serverId) => runTeamRequest(getHostGoogleAppsUsage(googleAppsAdmin(serverId))),
    setGoogleAppsLimit: async (update, serverId) =>
      runTeamRequest(setHostGoogleAppsLimit(googleAppsAdmin(serverId), update)),
    loadCreditAsksMuted: async (serverId) =>
      creditAsksApi(serverId)("POST", MEDIA_APPROVAL_CHOICE_ROUTES.mutedRead, decodeCreditsAskMuted, {}),
    setCreditAsksMuted: async (muted, serverId) => {
      await creditAsksApi(serverId)("POST", MEDIA_APPROVAL_CHOICE_ROUTES.muted, ignoreResponse, { muted });
      return { muted };
    },
    loadMemoryReview: async (serverId) => runTeamRequest(getHostMemoryReview(memoryReviewAdmin(serverId))),
    setMemoryReview: async (interval, serverId) =>
      runTeamRequest(setHostMemoryReview(memoryReviewAdmin(serverId), interval)),
    loadSkillLearning: async (serverId) => runTeamRequest(getHostSkillLearning(skillLearningAdmin(serverId))),
    setSkillLearning: async (mode, serverId) =>
      runTeamRequest(setHostSkillLearning(skillLearningAdmin(serverId), mode)),
    loadBrowsingMemory: async (serverId) => runTeamRequest(getHostBrowsingMemory(browsingMemoryAdmin(serverId))),
    setBrowsingMemory: async (enabled, serverId) =>
      runTeamRequest(setHostBrowsingMemory(browsingMemoryAdmin(serverId), enabled)),
    loadRemoteChatContent: async (serverId) => runTeamRequest(getHostRemoteChatContent(remoteChatContentApi(serverId))),
    setRemoteChatContent: async (enabled, serverId) =>
      runTeamRequest(setHostRemoteChatContent(remoteChatContentApi(serverId), enabled)),
    loadServerPersonality: async (serverId) =>
      has(serverId, HOST_PERSONALITY_CAPABILITY)
        ? runTeamRequest(getHostPersonality(personalityApi(serverId)))
        : { responseStyle: LEGACY_RESPONSE_STYLE },
    setServerPersonality: async (personality, serverId) =>
      runTeamRequest(setHostPersonality(personalityApi(serverId), personality)),
    loadServerSharedInstructions: async (serverId) =>
      runTeamRequest(getHostSharedInstructions(sharedInstructionsApi(serverId))),
    setServerSharedInstructions: async (instructions, serverId) =>
      runTeamRequest(setHostSharedInstructions(sharedInstructionsApi(serverId), instructions)),
    loadServerRoles: async (serverId) => runTeamRequest(getHostAgentAccess(rolesAdmin(serverId))),
    setServerRoles: async (change, serverId) => runTeamRequest(setHostAgentAccess(rolesAdmin(serverId), change)),
    loadServerAuditLog: async (serverId) => runTeamRequest(getHostAuditLog(auditAdmin(serverId))),
    loadAgentNotificationLevels: async (serverId) =>
      synced.notificationLevels.read(serverId, null, syncedSnapshot, () =>
        runTeamRequest(listAgentNotificationLevels(notificationLevelsApi(serverId))),
      ),
    setAgentNotificationLevel: async (input, serverId) =>
      runTeamRequest(setAgentNotificationLevel(notificationLevelsApi(serverId), input)),
    setOwnServerNotificationLevel: async (level, serverId) =>
      runTeamRequest(setOwnServerNotificationLevel(notificationLevelsApi(serverId), level)),
    loadNotificationRules: async (serverId) => runTeamRequest(readNotificationRules(notificationRulesApi(serverId))),
    setNotificationDefaults: async (input, serverId) =>
      runTeamRequest(setHostNotificationDefaults(notificationRulesApi(serverId), input)),
    setNotificationException: async (input, serverId) =>
      runTeamRequest(setHostNotificationException(notificationRulesApi(serverId), input)),
    removeNotificationException: async (input, serverId) =>
      runTeamRequest(removeHostNotificationException(notificationRulesApi(serverId), input)),
    githubConnector: async (route, serverId) =>
      runTeamRequest(githubConnectorRequest(connectorsAdmin(serverId), route)),
    disconnectGitHubAccount: async (login, serverId) =>
      runTeamRequest(
        githubConnectorDisconnectAccount(
          capabilityApi(serverId, GITHUB_ACCOUNTS_CAPABILITY, "mobile.server.connectors.unsupported"),
          login,
        ),
      ),
    loadGitHubRepositories: async (serverId) => runTeamRequest(githubConnectorRepositories(connectorsAdmin(serverId))),
    loadOnePasswordConnector: async (serverId) =>
      runTeamRequest(onePasswordConnectorRequest(onePasswordAdmin(serverId), "status")),
    connectOnePassword: async (token, serverId) =>
      runTeamRequest(onePasswordConnectorRequest(onePasswordAdmin(serverId), "connect", { token })),
    disconnectOnePassword: async (serverId) =>
      runTeamRequest(onePasswordConnectorRequest(onePasswordAdmin(serverId), "disconnect")),
    loadBitwardenConnector: async (serverId) =>
      runTeamRequest(bitwardenConnectorRequest(bitwardenAdmin(serverId), "status")),
    connectBitwarden: async (input, serverId) =>
      runTeamRequest(bitwardenConnectorRequest(bitwardenAdmin(serverId), "connect", input)),
    disconnectBitwarden: async (serverId) =>
      runTeamRequest(bitwardenConnectorRequest(bitwardenAdmin(serverId), "disconnect")),
    loadPasswordManagers: async (serverId) => runTeamRequest(listPasswordManagers(passwordManagersAdmin(serverId))),
    connectPasswordManager: async (input, serverId) =>
      runTeamRequest(connectPasswordManager(passwordManagersAdmin(serverId), input)),
    cancelPasswordManager: async (manager, serverId) =>
      runTeamRequest(passwordManagerRequest(passwordManagersAdmin(serverId), "cancel", manager)),
    disconnectPasswordManager: async (manager, serverId) =>
      runTeamRequest(passwordManagerRequest(passwordManagersAdmin(serverId), "disconnect", manager)),
    loadVault: async (serverId) => runTeamRequest(listHostVault(vaultAdmin(serverId), vaultVersion(serverId))),
    loadVaultCodes: async (serverId) =>
      has(serverId, VAULT_V3_CAPABILITY) ? runTeamRequest(listHostVaultCodes(vaultAdmin(serverId))) : { codes: [] },
    saveVaultItem: async (input, serverId) =>
      runTeamRequest(saveHostVaultItem(vaultAdmin(serverId), input, vaultVersion(serverId))),
    deleteVaultItem: async (id, serverId) =>
      runTeamRequest(deleteHostVaultItem(vaultAdmin(serverId), id, vaultVersion(serverId))),
    importVaultCsv: async (csv, serverId) => runTeamRequest(importHostVaultCsv(vaultImportAdmin(serverId), csv)),
    checkAgentExport: (size, serverId) => {
      if (!has(serverId, AGENT_IMPORT_V2_CAPABILITY) && size > AGENT_IMPORT_UPLOAD_BYTES)
        throw new Error(sourceText("error.import.remoteZipTooLargeOldHost"));
    },
    stageAgentImport: async (file, serverId, onProgress) => {
      if (has(serverId, AGENT_IMPORT_V2_CAPABILITY)) {
        let part = { offset: 0, length: 0 };
        const request = agentImportApi(serverId, (fraction) =>
          onProgress?.((part.offset + fraction * part.length) / file.size),
        );
        const readPart = (offset: number, length: number) => {
          part = { offset, length };
          return file.readPart(offset, length);
        };
        return runTeamRequest(stageAgentImportInParts(request, { name: file.name, size: file.size, readPart }));
      }
      const upload = { name: file.name, mimeType: "application/zip", base64: await file.readAll() };
      return runTeamRequest(stageAgentImport(agentImportApi(serverId, onProgress), upload));
    },
    applyAgentImport: async (input, serverId) =>
      runTeamRequest(applyAgentImport(agentImportApi(serverId), input, phoneTimezone())),
    discardAgentImport: async (token, serverId) => runTeamRequest(discardAgentImport(agentImportApi(serverId), token)),
    loadInstanceTransferSummary: async (serverId) =>
      runTeamRequest(loadInstanceTransferSummary(transferAdmin(serverId))),
    downloadInstanceTransfer: async (input, serverId) =>
      runTeamRequest(downloadInstanceTransfer(transferAdmin(serverId), input)),
    stageInstanceTransfer: async (upload, serverId, onProgress) =>
      runTeamRequest(stageInstanceTransfer(transferAdmin(serverId, onProgress), upload)),
    stageInstanceTransferFile: async (file, serverId, onProgress) => {
      if (has(serverId, INSTANCE_TRANSFER_CHUNKS_CAPABILITY)) {
        const large = has(serverId, INSTANCE_TRANSFER_LARGE_CAPABILITY);
        const refusal = instanceTransferSizeRefusal(file.size, large);
        if (refusal) throw new Error(sourceText(refusal));
        let part = { offset: 0, length: 0 };
        const request = transferAdmin(serverId, (fraction) =>
          onProgress?.((part.offset + fraction * part.length) / file.size),
        );
        const readBytes = (offset: number, length: number) => {
          part = { offset, length };
          return file.readBytes(offset, length);
        };
        return runTeamRequest(
          stageInstanceTransferInParts(request, { name: file.name, size: file.size, readBytes }, undefined, large),
        );
      }
      if (file.size > INSTANCE_TRANSFER_REMOTE_BYTES)
        throw new Error(sourceText("error.import.transferRemoteTooLarge"));
      const upload = { name: file.name, mimeType: "application/zip", base64: await file.readAll() };
      return runTeamRequest(stageInstanceTransfer(transferAdmin(serverId, onProgress), upload));
    },
    applyInstanceTransfer: async (input, serverId) =>
      runTeamRequest(applyInstanceTransfer(transferAdmin(serverId), input, phoneTimezone())),
    discardInstanceTransfer: async (token, serverId) =>
      runTeamRequest(discardInstanceTransfer(transferAdmin(serverId), token)),
    loadBrowserProfiles: async (serverId) => runTeamRequest(listHostBrowserProfiles(browserProfilesAdmin(serverId))),
    createBrowserProfile: async (name, serverId) =>
      runTeamRequest(createHostBrowserProfile(browserProfilesAdmin(serverId), name)),
    updateBrowserProfile: async (input, serverId) =>
      runTeamRequest(updateHostBrowserProfile(browserProfilesAdmin(serverId), input)),
    clearBrowserData: async (input, serverId) =>
      runTeamRequest(clearHostBrowserData(browserProfilesAdmin(serverId), input)),
    deleteBrowserProfile: async (profileId, serverId) =>
      runTeamRequest(deleteHostBrowserProfile(browserProfilesAdmin(serverId), profileId)),
    loadAgentBrowserProfile: async (agentId, serverId) =>
      runTeamRequest(getHostAgentBrowserProfile(browserProfilesAdmin(serverId), agentId)),
    updateAgentBrowserProfile: async (input, serverId) =>
      runTeamRequest(updateHostAgentBrowserProfile(browserProfilesAdmin(serverId), input)),
    loadBrowserProxies: async (serverId) => runTeamRequest(listHostBrowserProxies(browserProxiesAdmin(serverId))),
    saveBrowserProxy: async (input, serverId) =>
      runTeamRequest(saveHostBrowserProxy(browserProxiesAdmin(serverId), input)),
    deleteBrowserProxy: async (input, serverId) =>
      runTeamRequest(deleteHostBrowserProxy(browserProxiesAdmin(serverId), input)),
    setBrowserProfileProxy: async (input, serverId) =>
      runTeamRequest(setHostBrowserProfileProxy(browserProxiesAdmin(serverId), input)),
    loadMessagingConnections: async (platform, serverId) =>
      runTeamRequest(messagingConnectorOverview(connectorsAdmin(serverId), { platform })),
    connectMessaging: async (input, serverId) =>
      runTeamRequest(messagingConnectorConnect(connectorsAdmin(serverId), input)),
    completeMessagingInstall: async (input, serverId) =>
      runTeamRequest(messagingConnectorComplete(connectorsAdmin(serverId), input)),
    reconnectMessaging: async (input, serverId) =>
      runTeamRequest(messagingConnectorReconnect(connectorsAdmin(serverId), input)),
    disconnectMessaging: async (input, serverId) =>
      runTeamRequest(messagingConnectorDisconnect(connectorsAdmin(serverId), input)),
    setMessagingEnabled: async (input, serverId) =>
      runTeamRequest(messagingConnectorSetEnabled(connectorsAdmin(serverId), input)),
    addMessagingOrchestrator: async (input, serverId) =>
      runTeamRequest(messagingConnectorAddOrchestrator(connectorsAdmin(serverId), input)),
    loadWhatsAppConnector: async (serverId) => {
      const api = whatsappAdmin(serverId);
      return runTeamRequest(
        Effect.all(
          [
            whatsappConnectorOverview(api),
            has(serverId, WHATSAPP_WORKING_MESSAGE_CAPABILITY)
              ? whatsappConnectorWorkingMessages(api)
              : Effect.succeed(null),
            has(serverId, WHATSAPP_STATUS_REACTIONS_CAPABILITY)
              ? whatsappConnectorStatusReactions(api)
              : Effect.succeed(null),
            has(serverId, WHATSAPP_READ_ONLY_CAPABILITY) ? whatsappConnectorReadOnly(api) : Effect.succeed(null),
            has(serverId, WHATSAPP_EVERY_MESSAGE_CAPABILITY)
              ? whatsappConnectorEveryMessage(api)
              : Effect.succeed(null),
          ],
          { concurrency: "unbounded" },
        ).pipe(
          Effect.map(([overview, workingMessages, statusReactions, readOnly, everyMessage]) =>
            withWhatsAppEveryMessage(
              withWhatsAppReadOnly(
                withWhatsAppStatusReactions(withWhatsAppWorkingMessages(overview, workingMessages), statusReactions),
                readOnly,
              ),
              everyMessage,
            ),
          ),
        ),
      );
    },
    startWhatsAppLink: async (input, serverId) =>
      runTeamRequest(whatsappConnectorStartLink(whatsappAdmin(serverId), input)),
    loadWhatsAppLinkState: async (serverId) => runTeamRequest(whatsappConnectorLinkState(whatsappAdmin(serverId))),
    cancelWhatsAppLink: async (serverId) => runTeamRequest(whatsappConnectorCancelLink(whatsappAdmin(serverId))),
    disconnectWhatsAppNumber: async (input, serverId) =>
      runTeamRequest(whatsappConnectorDisconnect(whatsappAdmin(serverId), input)),
    reconnectWhatsAppNumber: async (input, serverId) =>
      runTeamRequest(whatsappConnectorReconnect(whatsappAdmin(serverId), input)),
    setWhatsAppEnabled: async (input, serverId) =>
      runTeamRequest(whatsappConnectorSetEnabled(whatsappAdmin(serverId), input)),
    addWhatsAppOrchestrator: async (serverId) =>
      runTeamRequest(whatsappConnectorAddOrchestrator(whatsappAdmin(serverId))),
    loadWhatsAppGroups: async (input, serverId) =>
      runTeamRequest(whatsappConnectorGroups(whatsappAdmin(serverId), input)),
    addWhatsAppSender: async (input, serverId) =>
      runTeamRequest(whatsappConnectorAddSender(whatsappAdmin(serverId), input)),
    removeWhatsAppSender: async (input, serverId) =>
      runTeamRequest(whatsappConnectorRemoveSender(whatsappAdmin(serverId), input)),
    answerWhatsAppRequest: async (input, serverId) =>
      runTeamRequest(whatsappConnectorAnswerRequest(whatsappAdmin(serverId), input)),
    setWhatsAppOwnNumber: async (input, serverId) =>
      runTeamRequest(whatsappConnectorSetOwnNumber(whatsappAdmin(serverId), input)),
    setWhatsAppWorkingMessage: async (input, serverId) =>
      runTeamRequest(
        whatsappConnectorSetWorkingMessage(
          capabilityApi(serverId, WHATSAPP_WORKING_MESSAGE_CAPABILITY, "mobile.server.connectors.unsupported"),
          input,
        ),
      ),
    setWhatsAppStatusReactions: async (input, serverId) =>
      runTeamRequest(
        whatsappConnectorSetStatusReactions(
          capabilityApi(serverId, WHATSAPP_STATUS_REACTIONS_CAPABILITY, "mobile.server.connectors.unsupported"),
          input,
        ),
      ),
    setWhatsAppSenderReadOnly: async (input, serverId) =>
      runTeamRequest(
        whatsappConnectorSetSenderReadOnly(
          capabilityApi(serverId, WHATSAPP_READ_ONLY_CAPABILITY, "mobile.server.connectors.unsupported"),
          input,
        ),
      ),
    setWhatsAppGroupEveryMessage: async (input, serverId) =>
      runTeamRequest(
        whatsappConnectorSetGroupEveryMessage(
          capabilityApi(serverId, WHATSAPP_EVERY_MESSAGE_CAPABILITY, "mobile.server.connectors.unsupported"),
          input,
        ),
      ),
    loadServerUpdate: async (serverId, access) =>
      runTeamRequest(getHostUpdateStatus(updateApi(serverId, access), access === "member")),
    checkServerUpdate: async (serverId, access) =>
      runTeamRequest(checkHostForUpdate(updateApi(serverId, access), access === "member")),
    startServerUpdate: async (serverId, access, restart) =>
      runTeamRequest(startHostUpdate(updateApi(serverId, access), restart, access === "member")),
    cancelServerUpdate: async (serverId) => runTeamRequest(cancelHostUpdate(updateAdmin(serverId))),
    setServerUpdateSettings: async (settings, serverId) =>
      runTeamRequest(setHostUpdateSettings(updateAdmin(serverId), settings)),
    loadServerEarlyAccess: async (serverId) => runTeamRequest(getHostUpdateEarlyAccess(earlyAccessApi(serverId))),
    setServerEarlyAccess: async (earlyAccess, serverId) =>
      runTeamRequest(setHostUpdateEarlyAccess(earlyAccessApi(serverId), earlyAccess)),
    loadServerRelease: async (serverId) => runTeamRequest(getHostReleaseStatus(releaseApi(serverId))),
    checkServerRelease: async (serverId) => runTeamRequest(checkHostRelease(releaseApi(serverId))),
    loadHostedSites: async (serverId) => runTeamRequest(listHostedSites(sitesApi(serverId))),
    deleteHostedSite: async (siteId, serverId) => runTeamRequest(deleteHostedSite(sitesApi(serverId), siteId)),
    providerAdmin: (serverId) =>
      createProviderAdmin(
        capabilityApi(serverId, PROVIDERS_ADMIN_CAPABILITY, "mobile.server.providers.unsupported"),
        capabilities.get(serverId) ?? [],
      ),
    manageOpenBotMcp: async (input, serverId) =>
      runTeamRequest(
        manageOpenBotMcp(capabilityApi(serverId, OPENBOT_MCP_CAPABILITY, "mobile.server.mcp.unsupported"), input),
      ),
    listMcpServers: async (serverId) => runTeamRequest(listMcpServers(mcpAdmin(serverId))),
    saveMcpServer: async (config, serverId) => runTeamRequest(saveMcpServer(mcpAdmin(serverId), { config })),
    removeMcpServer: async (mcpServerId, serverId) =>
      runTeamRequest(removeMcpServer(mcpAdmin(serverId), { mcpServerId })),
    setMcpServerEnabled: async (mcpServerId, enabled, serverId) =>
      runTeamRequest(setMcpServerEnabled(mcpAdmin(serverId), { mcpServerId, enabled })),
    testMcpServer: async (config, serverId) => runTeamRequest(testMcpServer(mcpAdmin(serverId), { config })),
    listMcpSignIns: async (serverId) =>
      has(serverId, MCP_SIGN_IN_CAPABILITY) ? runTeamRequest(listMcpSignIns(teamApi(serverId))) : [],
    signOutMcpServer: async (mcpServerId, serverId) =>
      runTeamRequest(
        signOutMcpServer(capabilityApi(serverId, MCP_SIGN_IN_CAPABILITY, "mobile.server.mcp.unsupported"), {
          mcpServerId,
        }),
      ),
    loadMcpAccess: async (serverId) => runTeamRequest(getHostMcpAccess(mcpAccessAdmin(serverId))),
    setMcpAccess: async (input, serverId) => runTeamRequest(setHostMcpAccess(mcpAccessAdmin(serverId), input)),
    loadAgentSessionSettings: async (agentId, serverId) =>
      has(serverId, AGENT_SESSION_SETTINGS_CAPABILITY)
        ? runTeamRequest(readAgentSessionSettings(sessionSettingsAdmin(serverId), agentId))
        : null,
    loadAgentFolders: async (agentId, serverId) => runTeamRequest(readAgentFolders(foldersAdmin(serverId), agentId)),
    addAgentFolder: async (input, serverId) => runTeamRequest(addAgentFolder(foldersAdmin(serverId), input)),
    removeAgentFolder: async (input, serverId) => runTeamRequest(removeAgentFolder(foldersAdmin(serverId), input)),
    excludeAgentFolder: async (input, serverId) => runTeamRequest(excludeAgentFolder(foldersAdmin(serverId), input)),
    includeAgentFolder: async (input, serverId) => runTeamRequest(includeAgentFolder(foldersAdmin(serverId), input)),
    browseAgentFolders: async (agentId, path, serverId) =>
      runTeamRequest(browseAgentFolders(foldersAdmin(serverId), { agentId, path })),
    loadChannelFolders: async (channelId, serverId) =>
      runTeamRequest(readChannelFolders(channelFoldersAdmin(serverId), channelId)),
    addChannelFolder: async (input, serverId) => runTeamRequest(addChannelFolder(channelFoldersAdmin(serverId), input)),
    removeChannelFolder: async (input, serverId) =>
      runTeamRequest(removeChannelFolder(channelFoldersAdmin(serverId), input)),
    browseChannelFolders: async (channelId, path, serverId) =>
      runTeamRequest(browseChannelFolders(channelFoldersAdmin(serverId), { channelId, path })),
    setAgentSessionSetting: async (input, serverId) =>
      runTeamRequest(setAgentSessionSetting(sessionSettingsAdmin(serverId), input)),
    resetAgentSessionSetting: async (input, serverId) =>
      runTeamRequest(resetAgentSessionSetting(sessionSettingsAdmin(serverId), input)),
    listEventRoutines: (owner, serverId) =>
      runTeamRequest(listEventRoutines(eventsAdmin(serverId), { owner }, recovery(serverId))),
    saveEventRoutine: (input, serverId) =>
      runTeamRequest(saveEventRoutine(eventsAdmin(serverId), input, recovery(serverId), false, onceRoutines(serverId))),
    loadRoutineResultOptions: (serverId) => runTeamRequest(listRoutineResultOptions(routineResultsAdmin(serverId))),
    loadRoutineResultDestination: (input, serverId) =>
      runTeamRequest(getRoutineResultDestination(routineResultsAdmin(serverId), input)),
    setRoutineResultDestination: (input, serverId) =>
      runTeamRequest(setRoutineResultDestination(routineResultsAdmin(serverId), input)),
    loadRoutineCheckScripts: async (agentId, serverId) =>
      checkScriptsAdmin(serverId)("POST", ROUTINE_CHECK_SCRIPTS_ROUTES.list, decodeRoutineCheckScripts, { agentId }),
    removeRoutineCheckScript: async (agentId, routineId, serverId) => {
      await checkScriptsAdmin(serverId)("POST", ROUTINE_CHECK_SCRIPTS_ROUTES.remove, decodeRemovedRoutineCheckScript, {
        agentId,
        routineId,
      });
    },
    deleteEventRoutine: (input, serverId) => runTeamRequest(deleteEventRoutine(eventsAdmin(serverId), input)),
    testEventRoutine: (input, serverId) => runTeamRequest(testEventRoutine(eventsAdmin(serverId), input)),
    rotateEventRoutineSecret: (input, serverId) =>
      runTeamRequest(rotateEventRoutineSecret(eventsAdmin(serverId), input)),
    giveEventRoutineSecretToAgent: (input, serverId) =>
      runTeamRequest(giveEventRoutineSecretToAgent(eventsAdmin(serverId), input)),
    listEventActivity: (input, serverId) => runTeamRequest(listEventActivity(eventsAdmin(serverId), input)),
    saveAgentMemory: async (agentId, text, serverId, memoryId) => {
      await saveAgentRecord(queryClient, queryKeys.agentRecord(queryScope, serverId, agentId, "memories"), () =>
        request(
          memoryId ? "PATCH" : "POST",
          memoryId ? TEAM_API_ROUTES.agent.memory(agentId, memoryId) : TEAM_API_ROUTES.agent.memories(agentId),
          (value) => {
            if (!isAgentMemory(value) || value.agentId !== agentId || (memoryId !== undefined && value.id !== memoryId))
              throw new Error("The host returned an invalid saved record.");
            return value;
          },
          { text },
          serverId,
        ),
      );
    },
    deleteAgentMemory: async (agentId, memoryId, serverId) => {
      try {
        await request("DELETE", TEAM_API_ROUTES.agent.memory(agentId, memoryId), ignoreResponse, undefined, serverId);
      } finally {
        refreshAgentMemories(serverId, agentId);
      }
    },
    createAgentRoutine: async (input, serverId) => {
      const fields = {
        name: input.name,
        instruction: input.instruction,
        active: input.active,
        timezone: input.timezone,
        schedule: input.schedule,
      };
      if (isOnceSchedule(input.schedule)) {
        requireReleasedScheduleOn(input.schedule, onceRoutines(serverId));
        await saveAgentRecord(queryClient, queryKeys.agentOnceRoutines(queryScope, serverId, input.agentId), () =>
          createOnceAgentRoutine(oncePost(serverId), { agentId: input.agentId, ...fields }),
        );
        return;
      }
      await saveAgentRecord(queryClient, queryKeys.agentRecord(queryScope, serverId, input.agentId, "routines"), () =>
        request(
          "POST",
          TEAM_API_ROUTES.agent.routines(input.agentId),
          (value) => {
            if (!isRoutine(value) || value.agentId !== input.agentId)
              throw new Error("The host returned an invalid saved record.");
            return value;
          },
          fields,
          serverId,
        ),
      );
    },
    updateAgentRoutine: async (input, serverId) => {
      const changes = {
        ...(input.name === undefined ? {} : { name: input.name }),
        ...(input.instruction === undefined ? {} : { instruction: input.instruction }),
        ...(input.active === undefined ? {} : { active: input.active }),
        ...(input.schedule === undefined ? {} : { schedule: input.schedule }),
      };
      const savedRoutine = (value: unknown) => {
        if (!isRoutine(value) || value.agentId !== input.agentId || value.id !== input.routineId)
          throw new Error("The host returned an invalid saved record.");
        return value;
      };
      const releasedKey = queryKeys.agentRecord(queryScope, serverId, input.agentId, "routines");
      if (!onceRoutines(serverId)) {
        await saveAgentRecord(queryClient, releasedKey, () =>
          request(
            "PATCH",
            TEAM_API_ROUTES.agent.routine(input.agentId, input.routineId),
            savedRoutine,
            changes,
            serverId,
          ),
        );
        return;
      }
      const saved = savedRoutine(
        await updateAgentRoutineOnce(oncePost(serverId), {
          agentId: input.agentId,
          routineId: input.routineId,
          ...changes,
        }),
      );
      await saveAgentRecord(
        queryClient,
        isOnceSchedule(saved.trigger.schedule)
          ? queryKeys.agentOnceRoutines(queryScope, serverId, input.agentId)
          : releasedKey,
        async () => saved,
      );
    },
    loadOnceAgentRoutines: async (agentId, serverId) =>
      onceRoutines(serverId) ? listOnceAgentRoutines(oncePost(serverId), agentId) : [],
    deleteAgentRoutine: async (agentId, routineId, serverId) => {
      await request("DELETE", TEAM_API_ROUTES.agent.routine(agentId, routineId), ignoreResponse, undefined, serverId);
    },
    testAgentRoutine: async (agentId, routineId, serverId) => {
      await request("POST", TEAM_API_ROUTES.agent.routineTest(agentId, routineId), ignoreResponse, undefined, serverId);
    },
    loadAgentModels: async (serverId) => {
      const models = request(
        "GET",
        TEAM_API_ROUTES.agents.models,
        (value) => {
          if (!Array.isArray(value) || !value.every(isClientAgentModelOption))
            throw new Error("The host returned invalid models.");
          return value.flatMap((option) => {
            const provider = option.provider;
            return isKnownAgentProvider(provider) ? [{ ...option, provider }] : [];
          });
        },
        undefined,
        serverId,
      );
      const fastRoute = has(serverId, AGENT_SPEED_CAPABILITY)
        ? AGENT_SPEED_ROUTES.models
        : has(serverId, AGENT_FAST_MODE_CAPABILITY)
          ? AGENT_FAST_MODE_ROUTES.models
          : null;
      const [options, fast, steering, kept] = await Promise.all([
        models,
        fastRoute ? request("POST", fastRoute, decodeAgentFastModels, {}, serverId).catch(() => []) : [],
        has(serverId, MODEL_STEERING_CAPABILITY)
          ? request("POST", MODEL_STEERING_ROUTES.list, decodeAgentSteeringModels, {}, serverId).catch(() => [])
          : [],
        has(serverId, MODEL_VISIBILITY_KEPT_CAPABILITY)
          ? request("POST", MODEL_VISIBILITY_KEPT_ROUTES.list, decodeAgentSteeringModels, {}, serverId).catch(() => [])
          : [],
      ]);
      return withWorkspaceOnlyLimit(
        withSteeringModels(withKeptModels(withFastServiceTiers(options, fast), kept), steering),
        has(serverId, WORKSPACE_ONLY_PROCESS_LIMIT_CAPABILITY),
      );
    },
    loadAgentMemorySelection: (agentId, serverId) =>
      runTeamRequest(
        readAgentMemorySelection(memoryRequest(serverId), agentId, has(serverId, AGENT_MEMORIES_CAPABILITY)),
      ),
    setAgentMemoryInclusion: async (input, serverId) => {
      const key = queryKeys.agentRecord(queryScope, serverId, input.agentId, "memory-selection");
      try {
        const state = await runTeamRequest(setAgentMemoryInclusion(memoryRequest(serverId), input));
        queryClient.setQueryData(key, state);
        return state;
      } catch (cause) {
        void queryClient.invalidateQueries({ queryKey: key });
        throw cause;
      }
    },
    loadAgentMemories: (agentId, serverId) =>
      runTeamRequest(readAgentMemories(memoryRequest(serverId), agentId, has(serverId, AGENT_MEMORIES_CAPABILITY))),
    loadArchivedAgentMemories: async (agentId, serverId) =>
      runTeamRequest(readArchivedAgentMemories(memoryArchiveRequest(serverId), agentId)),
    archiveAgentMemory: async (input, serverId) => {
      try {
        await runTeamRequest(archiveAgentMemory(memoryArchiveRequest(serverId), input));
      } finally {
        refreshAgentMemories(serverId, input.agentId);
      }
    },
    restoreAgentMemory: async (input, serverId) => {
      try {
        await runTeamRequest(restoreAgentMemory(memoryArchiveRequest(serverId), input));
      } finally {
        refreshAgentMemories(serverId, input.agentId);
      }
    },
    loadAgentRoutines: (agentId, serverId) =>
      synced.routines.read(
        serverId,
        agentId,
        (handle) => routinesOf(handle, agentId),
        () =>
          request(
            "GET",
            TEAM_API_ROUTES.agent.routines(agentId),
            (value) => {
              if (
                !Array.isArray(value) ||
                !value.every(isRoutine) ||
                value.some((routine) => routine.agentId !== agentId)
              )
                throw new Error("The host returned invalid routines.");
              return value;
            },
            undefined,
            serverId,
          ),
      ),
    loadRoutineCalendar: async (input, serverId, owners, upcomingRunLimit) => {
      const compact = has(serverId, ROUTINE_CALENDAR_CAPABILITY)
        ? await hostRoutineCalendar(input, serverId, upcomingRunLimit)
        : null;
      if (compact) {
        const calendar = routineCalendarOfCompact(compact);
        return owners ? ownersCalendar(calendar, owners) : calendar;
      }
      return builtRoutineCalendar(input, serverId, owners, upcomingRunLimit);
    },
    loadCompactRoutineCalendar: async (input, serverId) => {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const fromHost = has(serverId, ROUTINE_CALENDAR_CAPABILITY)
        ? await hostRoutineCalendar(input, serverId, undefined, timeZone)
        : null;
      return (
        fromHost ?? compactRoutineCalendar(await builtRoutineCalendar(input, serverId, undefined, undefined, timeZone))
      );
    },
    loadHostAnalytics: (input, serverId) =>
      runTeamRequest(readHostAnalytics(teamApi(serverId), capabilities.get(serverId) ?? [], input)),
    searchMessages: (query, serverId, cursor) =>
      request(
        "GET",
        `${TEAM_API_ROUTES.messages.search}?${new URLSearchParams({ q: query, limit: "50", ...(cursor ? { cursor } : {}) })}`,
        decodeConversationSearchPage,
        undefined,
        serverId,
      ),
    searchFiles: (query, serverId, cursor) => {
      const body: ConversationFileSearchRequest = { query, cursor: cursor || null, limit: 50 };
      return request(
        "POST",
        CONVERSATION_FILE_SEARCH_ROUTES.search,
        decodeConversationFileSearchResponse,
        body,
        serverId,
      );
    },
    loadAgentTasks: async (agentId, serverId) => {
      const snapshot = await runTeamRequest(listAgentTasks(tasksApi(serverId), agentId));
      if (!has(serverId, AGENT_THREAD_BRANCHES_CAPABILITY)) return snapshot;
      const links = await runTeamRequest(listAgentThreadBranches(threadBranchesApi(serverId), agentId));
      return withAgentThreadBranches(snapshot, links);
    },
    followUpStatus: (serverId, preferences) =>
      requestFollowUpStatus(capabilityApi(serverId, FOLLOW_UPS_CAPABILITY, "error.agent.followUpsRead"), preferences),
    followUpServer: (serverId, change) =>
      requestFollowUpServer(capabilityApi(serverId, FOLLOW_UPS_CAPABILITY, "error.agent.followUpsRead"), change),
    followUps: (serverId, change) =>
      requestFollowUps(capabilityApi(serverId, FOLLOW_UPS_CAPABILITY, "error.agent.followUpsRead"), change),
    loadArchivedRoutineTask: async (agentId, target, serverId) => {
      if (
        !has(serverId, AGENT_ARCHIVED_THREADS_CAPABILITY) ||
        (!has(serverId, ROUTINE_CARDS_CAPABILITY) && !("taskId" in target))
      )
        return null;
      const request = capabilityApi(serverId, AGENT_ARCHIVED_THREADS_CAPABILITY, "mobile.chat.threads.unsupported");
      const seen = new Set<string>();
      let before: ArchivedAgentTasksCursor | null = null;
      for (;;) {
        const page: ArchivedAgentTasksPage = await runTeamRequest(listArchivedAgentTasks(request, { agentId, before }));
        const task = page.tasks.find((item) =>
          "taskId" in target ? item.id === target.taskId : item.routineId === target.routineId,
        );
        if (task) return task;
        const last = page.tasks.at(-1);
        if (!page.hasMore || !last || seen.has(last.threadId)) return null;
        seen.add(last.threadId);
        before = { updatedAt: last.updatedAt, threadId: last.threadId };
      }
    },
    loadAttentionQueue: async (serverId) =>
      runTeamRequest(
        listAttentionQueue(capabilityApi(serverId, ATTENTION_QUEUE_CAPABILITY, "mobile.agent.attention.unsupported")),
      ),
    loadAgentTaskConversation: async (input, serverId, openingChat = false) =>
      runTeamRequest(
        readAgentTask(
          tasksApi(serverId),
          input,
          openingChat && (has(serverId, FEEDBACK_CHECK_CAPABILITY) || has(serverId, ROUTINE_CARDS_CAPABILITY)),
        ),
      ),
    loadOlderAgentTaskMessages: async (input, serverId) =>
      runTeamRequest(
        readAgentThreadPage(
          capabilityApi(serverId, AGENT_THREAD_PAGES_CAPABILITY, "mobile.chat.threads.unsupported"),
          input,
        ),
      ),
    startAgentTask: async (input, serverId) => runTeamRequest(startAgentTask(threadMessageApi(serverId, input), input)),
    runQueuedMessageAsTask: async (input, serverId) =>
      runTeamRequest(runQueuedMessageAsAgentTask(queueTaskApi(serverId), input)),
    sendAgentTaskMessage: async (input, serverId) =>
      runTeamRequest(sendAgentTaskMessage(threadMessageApi(serverId, input), input)),
    stopRoutineRun: async (input, serverId) =>
      runTeamRequest(
        stopRoutineRun(capabilityApi(serverId, ROUTINE_CARDS_CAPABILITY, "mobile.chat.threads.unsupported"), input),
      ),
    controlAgentTask: async (action, input, serverId) =>
      runTeamRequest(agentTaskControl(tasksApi(serverId), action, input)),
    renameAgentThread: async (input, serverId) => runTeamRequest(renameAgentThread(threadsApi(serverId), input)),
    deleteAgentThread: async (input, serverId) => runTeamRequest(deleteAgentThread(threadsApi(serverId), input)),
    branchAgentThread: async (input, serverId) => runTeamRequest(branchAgentThread(threadBranchesApi(serverId), input)),
    loadAgentThreadReads: async (agentId, serverId) =>
      runTeamRequest(listAgentThreadReads(threadReadsApi(serverId), agentId)),
    loadAgentThreadUnread: async (serverId) =>
      runTeamRequest(
        listAgentThreadUnread(
          capabilityApi(serverId, AGENT_THREAD_UNREAD_CAPABILITY, "mobile.chat.threads.unsupported"),
        ),
      ),
    markAgentThreadRead: async (input, serverId) =>
      runTeamRequest(markAgentThreadRead(threadReadsApi(serverId), input)),
    loadMessagePins: async (agentId, serverId) => runTeamRequest(listMessagePins(messagePinsApi(serverId), agentId)),
    setMessagePinned: async (input, serverId) => runTeamRequest(setMessagePinned(messagePinsApi(serverId), input)),
    askSideQuestion: async (input, serverId) =>
      capabilityApi(serverId, SIDE_QUESTION_CAPABILITY, "mobile.chat.sideQuestion.unsupported")(
        "POST",
        SIDE_QUESTION_ROUTES.ask,
        decodeSideQuestionResponse,
        {
          agentId: input.agentId,
          question: input.question,
          earlier: input.earlier.map(({ question, answer }) => ({ question, answer })),
        },
      ),
    respondToTaskPrompt: async (input, serverId) => {
      await request(
        "POST",
        TEAM_API_ROUTES.respond.prompt,
        ignoreResponse,
        { requestId: input.requestId, answers: input.answers },
        serverId,
      );
    },
    loadAgentSkills: async (agentId, serverId, manage = false) => {
      if (manage) return runTeamRequest(listAgentSkills(skillsAdmin(serverId), agentId));
      return has(serverId, TEAM_SEMANTIC_TAGS_CAPABILITY)
        ? request("GET", TEAM_API_ROUTES.agent.skills(agentId), decodeInstalledSkills, undefined, serverId)
        : null;
    },
    installAgentSkill: async (input, serverId) => runTeamRequest(installAgentSkill(skillsAdmin(serverId), input)),
    setAgentSkillEnabled: async (input, serverId) => runTeamRequest(setAgentSkillEnabled(skillsAdmin(serverId), input)),
    uninstallAgentSkill: async (input, serverId) => runTeamRequest(uninstallAgentSkill(skillsAdmin(serverId), input)),
    loadAgentStorage: async (agentId, serverId, force = false) => {
      if (!has(serverId, STORAGE_CAPABILITY)) return null;
      const input = { scope: "agent" as const, agentId, ...(force ? { force: true } : {}) };
      return assertStorageUsageScope(
        await request("POST", STORAGE_ROUTES.usage, decodeStorageUsage, input, serverId),
        input,
      );
    },
    loadServerStorage: async (serverId, force = false) => {
      requireCapability(capabilities, serverId, STORAGE_CAPABILITY, "mobile.workspace.error.filesUnsupported");
      const input = { scope: "host" as const, ...(force ? { force: true } : {}) };
      return assertStorageUsageScope(
        await request("POST", STORAGE_ROUTES.usage, decodeStorageUsage, input, serverId),
        input,
      );
    },
    loadLibraryFolders: async (serverId) => {
      requireCapability(
        capabilities,
        serverId,
        LIBRARY_FOLDERS_CAPABILITY,
        "mobile.server.library.folders.unsupported",
      );
      return request("POST", LIBRARY_FOLDERS_ROUTES.read, decodeLibraryFoldersSnapshot, {}, serverId);
    },
    changeLibraryFolders: async (action, serverId) => {
      requireCapability(
        capabilities,
        serverId,
        LIBRARY_FOLDERS_CAPABILITY,
        "mobile.server.library.folders.unsupported",
      );
      return request(
        "POST",
        LIBRARY_FOLDERS_ROUTES.actions,
        decodeLibraryFoldersSnapshot,
        decodeTeamProtocolV2Json(action),
        serverId,
      );
    },
    loadDashboard: async (serverId) => {
      requireCapability(capabilities, serverId, DASHBOARD_CAPABILITY, "mobile.server.dashboard.unsupported");
      return request("POST", DASHBOARD_ROUTES.read, decodeDashboardSnapshot, {}, serverId);
    },
    changeDashboard: async (action, serverId) => {
      requireCapability(capabilities, serverId, DASHBOARD_CAPABILITY, "mobile.server.dashboard.unsupported");
      return request(
        "POST",
        DASHBOARD_ROUTES.actions,
        decodeDashboardSnapshot,
        decodeTeamProtocolV2Json(action),
        serverId,
      );
    },
    loadCustomWidgets: async (serverId) => {
      requireCapability(capabilities, serverId, CUSTOM_WIDGETS_CAPABILITY, "mobile.widget.custom.unsupported");
      return request("POST", CUSTOM_WIDGETS_ROUTES.read, decodeCustomWidgetSnapshot, {}, serverId);
    },
    changeCustomWidget: async (action, serverId) => {
      requireCapability(capabilities, serverId, CUSTOM_WIDGETS_CAPABILITY, "mobile.widget.custom.unsupported");
      return request(
        "POST",
        CUSTOM_WIDGETS_ROUTES.actions,
        decodeCustomWidgetSnapshot,
        decodeTeamProtocolV2Json(action),
        serverId,
      );
    },
    loadCustomWidgetPicture: async (serverId, widgetId, key) => {
      requireCapability(capabilities, serverId, CUSTOM_WIDGETS_CAPABILITY, "mobile.widget.custom.unsupported");
      return request("POST", CUSTOM_WIDGETS_ROUTES.picture, decodeCustomWidgetPicture, { widgetId, key }, serverId);
    },
    loadServerDisk: async (serverId) => {
      if (has(serverId, STORAGE_USER_FILES_CAPABILITY))
        return request("POST", STORAGE_USER_FILES_ROUTES.disk, decodeStorageDisk, {}, serverId);
      if (has(serverId, STORAGE_DISK_CAPABILITY))
        return request("POST", STORAGE_DISK_ROUTES.disk, decodeStorageDisk, {}, serverId);
      return null;
    },
    loadMachineMetrics: async (serverId) => {
      requireCapability(capabilities, serverId, MACHINE_RESOURCES_CAPABILITY, "mobile.server.machine.unsupported");
      return request("POST", MACHINE_RESOURCES_ROUTES.metrics, decodeMachineMetrics, {}, serverId);
    },
    clearServerStorage: async (category, serverId) => {
      requireCapability(capabilities, serverId, STORAGE_CAPABILITY, "mobile.workspace.error.filesUnsupported");
      await request("POST", STORAGE_ROUTES.clear, ignoreResponse, { category }, serverId);
    },
    loadAgentAdminSettings: async (agentId, serverId) =>
      has(serverId, AGENT_ADMIN_CAPABILITY)
        ? request("POST", AGENT_ADMIN_ROUTES.settings, decodeAgentAdminSettings, { agentId }, serverId)
        : null,
    updateAgentAdminSettings: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_ADMIN_CAPABILITY, "mobile.agent.access.unsupported");
      return request("POST", AGENT_ADMIN_ROUTES.update, decodeAgentAdminSettings, { ...input }, serverId);
    },
    loadAgentHostSettings: async (agentId, serverId) =>
      has(serverId, AGENT_HOST_SETTINGS_CAPABILITY)
        ? request("POST", AGENT_HOST_SETTINGS_ROUTES.settings, decodeAgentHostSettings, { agentId }, serverId)
        : null,
    updateAgentHostSettings: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_HOST_SETTINGS_CAPABILITY, "mobile.agent.host.unsupported");
      return request("POST", AGENT_HOST_SETTINGS_ROUTES.update, decodeAgentHostSettings, { ...input }, serverId);
    },
    loadAgentBackupModels: async (agentId, serverId) =>
      has(serverId, AGENT_BACKUP_MODELS_CAPABILITY)
        ? request("POST", AGENT_BACKUP_MODELS_ROUTES.settings, decodeAgentBackupModelSettings, { agentId }, serverId)
        : null,
    updateAgentBackupModels: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_BACKUP_MODELS_CAPABILITY, "mobile.agent.host.unsupported");
      const backupModels = input.backupModels && {
        automatic: input.backupModels.automatic,
        order: input.backupModels.order.map(({ provider, model, providerAccountId, reasoningEffort }) => ({
          provider,
          model,
          ...(providerAccountId === undefined ? {} : { providerAccountId }),
          ...(reasoningEffort === undefined ? {} : { reasoningEffort }),
        })),
      };
      return request(
        "POST",
        AGENT_BACKUP_MODELS_ROUTES.update,
        decodeAgentBackupModelSettings,
        { agentId: input.agentId, backupModels },
        serverId,
      );
    },
    loadAgentTaskLimit: async (agentId, serverId) =>
      has(serverId, AGENT_TASK_LIMIT_CAPABILITY)
        ? request("POST", AGENT_TASK_LIMIT_ROUTES.settings, decodeAgentTaskLimitSettings, { agentId }, serverId)
        : null,
    updateAgentTaskLimit: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_TASK_LIMIT_CAPABILITY, "mobile.agent.host.unsupported");
      return request("POST", AGENT_TASK_LIMIT_ROUTES.update, decodeAgentTaskLimitSettings, { ...input }, serverId);
    },
    loadAgentNewChat: async (agentId, serverId) =>
      has(serverId, AGENT_NEW_CHAT_CAPABILITY)
        ? request("POST", AGENT_NEW_CHAT_ROUTES.settings, decodeAgentNewChatSettings, { agentId }, serverId)
        : null,
    updateAgentNewChat: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_NEW_CHAT_CAPABILITY, "mobile.agent.host.unsupported");
      return request("POST", AGENT_NEW_CHAT_ROUTES.update, decodeAgentNewChatSettings, { ...input }, serverId);
    },
    loadAgentPlanCard: async (agentId, serverId) =>
      has(serverId, AGENT_PLAN_CARD_CAPABILITY)
        ? request("POST", AGENT_PLAN_CARD_ROUTES.settings, decodeAgentPlanCardSettings, { agentId }, serverId)
        : null,
    updateAgentPlanCard: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_PLAN_CARD_CAPABILITY, "mobile.agent.host.unsupported");
      return request("POST", AGENT_PLAN_CARD_ROUTES.update, decodeAgentPlanCardSettings, { ...input }, serverId);
    },
    loadAgentEmailSend: async (agentId, serverId) =>
      has(serverId, AGENT_EMAIL_SEND_CAPABILITY)
        ? request("POST", AGENT_EMAIL_SEND_ROUTES.settings, decodeAgentEmailSendSettings, { agentId }, serverId)
        : null,
    updateAgentEmailSend: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_EMAIL_SEND_CAPABILITY, "mobile.agent.host.unsupported");
      return request("POST", AGENT_EMAIL_SEND_ROUTES.update, decodeAgentEmailSendSettings, { ...input }, serverId);
    },
    loadAgentBuiltinMemory: async (agentId, serverId) =>
      has(serverId, AGENT_BUILTIN_MEMORY_CAPABILITY)
        ? request("POST", AGENT_BUILTIN_MEMORY_ROUTES.settings, decodeAgentBuiltinMemorySettings, { agentId }, serverId)
        : null,
    updateAgentBuiltinMemory: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_BUILTIN_MEMORY_CAPABILITY, "mobile.agent.host.unsupported");
      return request(
        "POST",
        AGENT_BUILTIN_MEMORY_ROUTES.update,
        decodeAgentBuiltinMemorySettings,
        { ...input },
        serverId,
      );
    },
    loadAgentMemorySource: async (agentId, serverId) =>
      has(serverId, AGENT_MEMORY_SOURCE_CAPABILITY)
        ? request("POST", AGENT_MEMORY_SOURCE_ROUTES.settings, decodeAgentMemorySourceSettings, { agentId }, serverId)
        : null,
    updateAgentMemorySource: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_MEMORY_SOURCE_CAPABILITY, "mobile.agent.host.unsupported");
      if (input.bankId !== undefined)
        requireCapability(
          capabilities,
          serverId,
          AGENT_MEMORY_SOURCE_SELF_HOSTED_CAPABILITY,
          "mobile.agent.host.unsupported",
        );
      return request(
        "POST",
        AGENT_MEMORY_SOURCE_ROUTES.update,
        decodeAgentMemorySourceSettings,
        { ...input },
        serverId,
      );
    },
    loadAgentDefaults: async (serverId) =>
      has(serverId, AGENT_DEFAULTS_CAPABILITY)
        ? request("POST", AGENT_DEFAULTS_ROUTES.settings, decodeAgentDefaultsOverview, {}, serverId)
        : null,
    updateAgentDefaults: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_DEFAULTS_CAPABILITY, "mobile.agent.host.unsupported");
      return request("POST", AGENT_DEFAULTS_ROUTES.update, decodeAgentDefaultsOverview, { ...input }, serverId);
    },
    setAgentDefaultChoice: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_DEFAULTS_CAPABILITY, "mobile.agent.host.unsupported");
      return request(
        "POST",
        AGENT_DEFAULTS_ROUTES.choice,
        decodeAgentDefaultsOverview,
        { agentIds: [...input.agentIds], setting: input.setting, choice: input.choice },
        serverId,
      );
    },
    loadBackgroundProcesses: async (serverId) => {
      requireCapability(capabilities, serverId, BACKGROUND_PROCESSES_CAPABILITY, "mobile.agent.host.unsupported");
      return request("POST", BACKGROUND_PROCESSES_ROUTES.list, decodeBackgroundProcessesResponse, {}, serverId);
    },
    stopBackgroundProcess: async (id, serverId) => {
      requireCapability(capabilities, serverId, BACKGROUND_PROCESSES_CAPABILITY, "mobile.agent.host.unsupported");
      await request("POST", BACKGROUND_PROCESSES_ROUTES.stop, ignoreResponse, { id }, serverId);
    },
    loadAgentSpeed: async (agentId, serverId) => {
      if (has(serverId, AGENT_SPEED_CAPABILITY))
        return request("POST", AGENT_SPEED_ROUTES.settings, decodeAgentSpeedSettings, { agentId }, serverId);
      if (!has(serverId, AGENT_FAST_MODE_CAPABILITY)) return null;
      const settings = await request(
        "POST",
        AGENT_FAST_MODE_ROUTES.settings,
        decodeAgentFastModeSettings,
        { agentId },
        serverId,
      );
      return { speed: agentSpeed(settings) };
    },
    updateAgentSpeed: async ({ agentId, speed }, serverId) => {
      if (has(serverId, AGENT_SPEED_CAPABILITY))
        return request("POST", AGENT_SPEED_ROUTES.update, decodeAgentSpeedSettings, { agentId, speed }, serverId);
      if (speed === "ultrafast")
        requireCapability(capabilities, serverId, AGENT_SPEED_CAPABILITY, "mobile.agent.host.unsupported");
      requireCapability(capabilities, serverId, AGENT_FAST_MODE_CAPABILITY, "mobile.agent.host.unsupported");
      const settings = await request(
        "POST",
        AGENT_FAST_MODE_ROUTES.update,
        decodeAgentFastModeSettings,
        { agentId, fastMode: speed === "fast" },
        serverId,
      );
      return { speed: agentSpeed(settings) };
    },
    loadAgentInstructions: async (agentId, serverId) => {
      requireCapability(
        capabilities,
        serverId,
        AGENT_INSTRUCTIONS_CAPABILITY,
        "mobile.agent.instructionsFile.unsupported",
      );
      return request(
        "POST",
        AGENT_INSTRUCTIONS_ROUTES.read,
        decodeAgentInstructionsFileFromMain,
        { agentId },
        serverId,
      );
    },
    saveAgentInstructions: async (input, serverId) => {
      requireCapability(
        capabilities,
        serverId,
        AGENT_INSTRUCTIONS_CAPABILITY,
        "mobile.agent.instructionsFile.unsupported",
      );
      return request(
        "POST",
        AGENT_INSTRUCTIONS_ROUTES.save,
        decodeAgentInstructionsFileFromMain,
        { ...input },
        serverId,
      );
    },
    loadProviderAccounts: async (serverId) => {
      if (!has(serverId, PROVIDER_ACCOUNTS_CAPABILITY)) return null;
      const accounts = await runTeamRequest(
        listProviderAccountsWithModels(
          teamApi(serverId),
          has(serverId, PROVIDER_ACCOUNT_MODELS_CAPABILITY),
          has(serverId, PROVIDER_ACCOUNT_POOL_CAPABILITY),
        ),
      );
      if (!accounts.pools || !has(serverId, PROVIDER_ACCOUNT_POOL_MODELS_CAPABILITY)) return accounts;
      return {
        ...accounts,
        pools: accounts.pools.map((row) => ({ ...row, pool: { ...row.pool, accountModels: true as const } })),
      };
    },
    loadPlanLimits: (serverId, accounts) =>
      runTeamRequest(readPlanLimits(teamApi(serverId), accounts, has(serverId, USAGE_CREDITS_CAPABILITY))),
    setAgentProviderAccount: async (input, serverId) => {
      requireCapability(
        capabilities,
        serverId,
        PROVIDER_ACCOUNTS_CAPABILITY,
        "mobile.agent.runtime.accountUnsupported",
      );
      await runTeamRequest(setAgentProviderAccount(teamApi(serverId), input));
    },
    startNewChat: async (agentId, serverId) => {
      requireCapability(capabilities, serverId, CONTEXT_RESET_CAPABILITY, "mobile.agent.newChat.unsupported");
      await runTeamRequest(clearAgentContext(teamApi(serverId), agentId));
    },
    loadAgentVoices: async (serverId) =>
      (
        await runTeamRequest(
          readAgentVoices(capabilityApi(serverId, AGENT_VOICES_CAPABILITY, "mobile.agent.voice.unsupported")),
        )
      ).agents,
    setAgentLiveVoice: async (agentId, live, serverId) =>
      (
        await runTeamRequest(
          setAgentVoices(capabilityApi(serverId, AGENT_VOICES_CAPABILITY, "mobile.agent.voice.unsupported"), {
            agents: [{ agentId, live }],
          }),
        )
      ).agents,
    prepareVoiceAgent: async (agentId, serverId) => {
      if (has(serverId, VOICE_AGENT_PREPARE_CAPABILITY))
        await runTeamRequest(prepareVoiceAgent(teamApi(serverId), agentId));
    },
    startLiveVoice: async (input, serverId) =>
      runTeamRequest(
        startLiveVoice(capabilityApi(serverId, LIVE_VOICE_CAPABILITY, "mobile.chat.liveVoice.gptUnsupported"), input),
      ),
    stopLiveVoice: async (sessionId, serverId) =>
      runTeamRequest(
        stopLiveVoice(
          capabilityApi(serverId, LIVE_VOICE_CAPABILITY, "mobile.chat.liveVoice.gptUnsupported"),
          sessionId,
        ),
      ),
    compactContext: async (agentId, serverId, taskId) => {
      requireCapability(capabilities, serverId, CONTEXT_COMPACT_CAPABILITY, "mobile.agent.compact.unsupported");
      if (taskId === undefined)
        await request("POST", CONTEXT_COMPACT_ROUTES.compact, ignoreResponse, { agentId }, serverId);
      else await request("POST", CONTEXT_COMPACT_ROUTES.compactTask, ignoreResponse, { agentId, taskId }, serverId);
    },
    deleteAgentHistory: async (agentId, serverId) => {
      requireCapability(capabilities, serverId, CHAT_HISTORY_CAPABILITY, "error.team.historyDeleteUnsupported");
      await request("POST", CHAT_HISTORY_ROUTES.agentDelete, ignoreResponse, { agentId }, serverId);
    },
    listSharedTables: async (serverId) => runTeamRequest(listSharedTables(sharedTablesAdmin(serverId))),
    deleteSharedTable: async (name, serverId) => runTeamRequest(deleteSharedTable(sharedTablesAdmin(serverId), name)),
    loadAgentTemplatePreview: async (agentId, serverId) =>
      runTeamRequest(previewAgentTemplate(publishAdmin(serverId), agentId)),
    publishAgentTemplate: async (agentId, serverId) =>
      runTeamRequest(publishAgentTemplate(publishAdmin(serverId), { agentId, card: null })),
    unpublishAgentTemplate: async (agentId, serverId) =>
      runTeamRequest(unpublishAgentTemplate(publishAdmin(serverId), agentId)),
    deleteStoredFile: async (fileId, serverId) => {
      requireCapability(capabilities, serverId, STORAGE_CAPABILITY, "mobile.workspace.error.filesUnsupported");
      await request("POST", STORAGE_ROUTES.deleteFile, ignoreResponse, { fileId }, serverId);
    },
    installAgentTemplate: async (input, serverId) => {
      requireCapability(capabilities, serverId, AGENT_INSTALL_CAPABILITY, "mobile.link.template.error.unsupported");
      return runTeamRequest(installAgentTemplate(teamApi(serverId), input));
    },
    installMarketplaceAgent: async (input, serverId) => {
      if (input.agentId)
        requireCapability(
          capabilities,
          serverId,
          AGENT_UPDATE_CAPABILITY,
          "mobile.marketplace.error.agentUpdateUnsupported",
        );
      else
        requireCapability(
          capabilities,
          serverId,
          AGENT_INSTALL_CAPABILITY,
          "mobile.marketplace.error.agentUnsupported",
        );
      return runTeamRequest(installMarketplaceAgent(teamApi(serverId), input));
    },
    mcpSignInRelay: (serverId) => {
      const relay = capabilityApi(serverId, SIGN_IN_RELAY_CAPABILITY, "mobile.marketplace.error.signInUnsupported");
      const hostedReturn = has(serverId, SIGN_IN_RELAY_RETURN_CAPABILITY);
      return {
        hostedReturn,
        start: async (config) =>
          (
            await runTeamRequest(
              hostedReturn
                ? startMcpSignInRelayWithReturn(relay, { config }, "app")
                : startMcpSignInRelay(relay, { config }),
            )
          ).flowId,
        status: (flowId) => runTeamRequest(signInRelayStatus(relay, flowId)),
        complete: (flowId, query) => runTeamRequest(completeSignInRelay(relay, flowId, query)),
        cancel: (flowId) => runTeamRequest(cancelSignInRelay(relay, flowId)),
      };
    },
    loadAgentAvatar: (agentId, avatarUrl, serverId) => requestAgentAvatar(request, agentId, avatarUrl, serverId),
    duplicateAgent: async (agentId) => {
      await request("POST", TEAM_API_ROUTES.agent.duplicate(agentId), ignoreResponse, {
        operationId: Crypto.randomUUID(),
      });
    },
    loadQueue: (agentId, serverId) =>
      synced.queue.read(
        serverId,
        agentId,
        (handle) => queueOf(handle, agentId),
        () =>
          request(
            "GET",
            TEAM_API_ROUTES.agent.queue(agentId),
            (value) => {
              if (!isQueueSnapshot(value) || value.agentId !== agentId)
                throw new Error("The host returned an invalid queue.");
              return value;
            },
            undefined,
            serverId,
          ),
      ),
    loadAgentUsageLimits: (serverId) =>
      request(
        "POST",
        AGENT_USAGE_LIMIT_ROUTES.list,
        (value) => {
          if (!isAgentUsageLimits(value)) throw new Error("The host returned invalid usage limits.");
          return value;
        },
        {},
        serverId,
      ),
    editQueue: async (agentId, serverId, input) => {
      return request(
        "POST",
        TEAM_API_ROUTES.agent.queueEdit(agentId),
        (value) => {
          if (!isQueueSnapshot(value) || value.agentId !== agentId)
            throw new Error("The host returned an invalid queue edit.");
          return value;
        },
        { ...input },
        serverId,
      );
    },
    changeQueue: async (agentId, serverId, action, input) => {
      const route =
        action === "cancel"
          ? TEAM_API_ROUTES.agent.queueCancel
          : action === "steer"
            ? TEAM_API_ROUTES.agent.queueSteer
            : TEAM_API_ROUTES.agent.queueReorder;
      await request("POST", route(agentId), ignoreResponse, input, serverId);
    },
    setMessageReaction: async (agentId, serverId, messageId, emoji) => {
      await request("POST", TEAM_API_ROUTES.agent.reactions(agentId), ignoreResponse, { messageId, emoji }, serverId);
    },
    deleteMessage: async (serverId, target) => {
      requireCapability(capabilities, serverId, MESSAGE_DELETE_CAPABILITY, "error.team.messageDeleteUnsupported");
      const { messageId } = target;
      if (target.kind === "channel") {
        const body = { channelId: target.channelId, messageId };
        await request("POST", MESSAGE_DELETE_ROUTES.channel, ignoreResponse, body, serverId);
      } else if (target.taskId) {
        const body = { agentId: target.agentId, taskId: target.taskId, messageId };
        await request("POST", MESSAGE_DELETE_ROUTES.task, ignoreResponse, body, serverId);
      } else {
        const body = { agentId: target.agentId, messageId };
        await request("POST", MESSAGE_DELETE_ROUTES.agent, ignoreResponse, body, serverId);
      }
    },
    downloadAttachment: (serverId, attachmentId, largeDownload, progress, tapped, wanted) => {
      const key = attachmentDownloadKey(serverId, attachmentId);
      const file = largeDownload?.file;
      const savedKey = file ? `${key}\n${file}` : null;
      const queue =
        largeDownload && largeDownload.maxBytes > MOBILE_ATTACHMENT_BYTES
          ? largeAttachmentDownloads
          : attachmentDownloads;
      const running = savedKey ? savedDownloads.get(savedKey) : undefined;
      if (running) {
        running.wanted.push(wanted);
        if (tapped) queue.prioritize(key);
        return running.promise;
      }
      const wants = [wanted];
      const stillWanted = () => wants.some((check) => check?.() !== false);
      const download = () =>
        !stillWanted()
          ? Promise.reject(new Error(sourceText("error.remote.downloadStopped")))
          : request(
              "GET",
              TEAM_API_ROUTES.attachment(attachmentId),
              (value) => decodeHostFile(value, largeDownload?.file),
              undefined,
              serverId,
              undefined,
              undefined,
              largeDownload,
              progress,
            );
      if (!savedKey) return queue.run(key, download, tapped);
      const started = queue.run(key, download, tapped).finally(() => savedDownloads.delete(savedKey));
      savedDownloads.set(savedKey, { promise: started, wanted: wants });
      return started;
    },
    hasAttachmentCopies: (serverId) => has(serverId, ATTACHMENT_PREVIEW_CAPABILITY),
    downloadAttachmentCopy: (serverId, attachmentId, wanted) =>
      attachmentDownloads.run(`${attachmentDownloadKey(serverId, attachmentId)}\ncopy`, async () => {
        if (wanted?.() === false) throw new Error(sourceText("error.remote.downloadStopped"));
        try {
          return await request(
            "GET",
            TEAM_API_ROUTES.attachmentPreview(attachmentId),
            (value) => decodeHostFile(value),
            undefined,
            serverId,
          );
        } catch (error) {
          if (error instanceof Error && isConnectionStop(error)) throw error;
          return null;
        }
      }),
    prioritizeAttachmentDownload: (serverId, attachmentId) => {
      const key = attachmentDownloadKey(serverId, attachmentId);
      attachmentDownloads.prioritize(key);
      largeAttachmentDownloads.prioritize(key);
    },
    downloadMessageFile: (serverId, file) =>
      request(
        "GET",
        file.kind === "shared"
          ? `${TEAM_API_ROUTES.sharedFiles}?${new URLSearchParams({ path: file.path })}`
          : // The released URL spells the agent `botId`.
            `${TEAM_API_ROUTES.workspaceFiles}?${new URLSearchParams({ botId: file.agentId, path: file.path })}`,
        decodeHostFile,
        undefined,
        serverId,
      ),
  };
  return { checks, actions };
}

const OLDER_HOST_CALENDAR_REQUESTS = 24;

function hostCalendarRange(input: RoutineCalendarInput): { from: string; to: string } {
  const from = Date.parse(input.from);
  return { from: input.from, to: new Date(Math.max(Date.parse(input.to), from + 1)).toISOString() };
}

function ownersCalendar(calendar: RoutineCalendar, owners: readonly RoutineCalendarOwner[]): RoutineCalendar {
  const wanted = new Set(owners.map(routineOwnerKey));
  const routines = calendar.routines.filter((routine) => wanted.has(routineOwnerKey(routine.owner)));
  const routineIds = new Set(routines.map((routine) => routine.id));
  return { routines, runs: calendar.runs.filter((run) => routineIds.has(run.routineId)) };
}

function routineOwnerKey(owner: RoutineCalendarOwner): string {
  return owner.kind === "agent" ? `agent:${owner.agentId}` : `channel:${owner.channelId}`;
}

function routineCalendarSource(
  request: TeamApiRequest,
  channels: boolean,
  once: boolean,
  knownOwners?: readonly RoutineCalendarOwner[],
): RoutineCalendarSource<TeamRequestError> {
  const send = <T>(method: string, path: string, decode: (value: unknown) => T, body?: TeamProtocolV2Json) =>
    Effect.tryPromise({
      try: () => request(method, path, decode, body),
      catch: (cause) => new TeamRequestError({ cause }),
    });
  return {
    owners: () =>
      knownOwners
        ? Effect.succeed([...knownOwners])
        : Effect.gen(function* () {
            const [agents, channelList] = yield* Effect.all(
              [
                send("GET", TEAM_API_ROUTES.agents.all, decodeAgentSummaries),
                channels ? send("GET", CHANNEL_ROUTES.list, decodeChannelSummaries) : Effect.succeed([]),
              ],
              { concurrency: "unbounded" },
            );
            return [
              ...agents.map((agent): RoutineCalendarOwner => ({ kind: "agent", agentId: agent.id })),
              ...channelList
                .filter((channel) => !channel.archived)
                .map((channel): RoutineCalendarOwner => ({ kind: "channel", channelId: channel.id })),
            ];
          }),
    routines: (owner) => {
      const released: Effect.Effect<RoutineFields[], TeamRequestError> =
        owner.kind === "agent"
          ? send("GET", TEAM_API_ROUTES.agent.routines(owner.agentId), (value) => {
              if (!Array.isArray(value) || !value.every(isRoutine))
                throw new Error("The host returned invalid routines.");
              return value;
            })
          : send("POST", CHANNEL_ROUTES.routines, decodeChannelRoutines, { channelId: owner.channelId });
      if (!once) return released;
      const oncePost: RoutinesOncePost = (path, decode, body) => request("POST", path, decode, body);
      const onceRoutines = Effect.tryPromise({
        try: (): Promise<RoutineFields[]> =>
          owner.kind === "agent"
            ? listOnceAgentRoutines(oncePost, owner.agentId)
            : listOnceChannelRoutines(oncePost, owner.channelId),
        catch: (cause) => new TeamRequestError({ cause }),
      });
      return Effect.all([released, onceRoutines], { concurrency: "unbounded" }).pipe(
        Effect.map(([list, extra]) => [...list, ...extra]),
      );
    },
    runs: (owner, routineId, limit) =>
      owner.kind === "agent"
        ? send("GET", `${TEAM_API_ROUTES.agent.routineRuns(owner.agentId, routineId)}?limit=${limit}`, (value) => {
            if (!Array.isArray(value) || !value.every(isRoutineRun))
              throw new Error("The host returned an invalid routine history.");
            return value;
          })
        : send("POST", CHANNEL_ROUTES.routineRuns, decodeChannelRoutineRuns, {
            channelId: owner.channelId,
            routineId,
            limit,
          }),
  };
}

export async function requestAgentAvatar(
  request: WorkspaceRequest,
  agentId: string,
  avatarUrl: string,
  serverId: string,
): Promise<string> {
  const saved = savedAgentAvatar(serverId, agentId, avatarUrl);
  if (saved) return saved;
  const version = new URL(avatarUrl).searchParams.get("v");
  if (!version) throw new Error("The agent avatar has no version.");
  const dataUrl = await request(
    "GET",
    `${TEAM_API_ROUTES.agent.avatar(agentId)}?${new URLSearchParams({ v: version })}`,
    (value) => {
      if (
        !isDynamicRecord(value) ||
        !isString(value.mimeType) ||
        !isAvatarMimeType(value.mimeType) ||
        !isString(value.base64)
      )
        throw new Error("The host returned an invalid avatar.");
      return `data:${value.mimeType};base64,${value.base64}`;
    },
    undefined,
    serverId,
  );
  return saveAgentAvatar(serverId, agentId, avatarUrl, dataUrl);
}
