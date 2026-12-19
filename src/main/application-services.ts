import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { readdir, readFile, rm } from "node:fs/promises";
import { homedir, hostname, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import type { Readable } from "node:stream";
import { avatarHeadColor } from "@openbot/brand/bloub-avatar";
import type { HostLiveActivityResult } from "@openbot/contracts/account-live";
import { isKeyOnlyProvider, isManagedRuntimeProvider } from "@openbot/contracts/agent-providers";
import { agentTemplateShareOrigin } from "@openbot/contracts/agent-template-links";
import { leadingAddress } from "@openbot/contracts/chat-tag-references";
import { emailLinkWebOrigin } from "@openbot/contracts/email-links";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { selfHostedApiOrigin } from "@openbot/contracts/invite-links";
import type {
  AgentEvent,
  AgentStatus,
  AgentSummary,
  AppVariant,
  BrowserDisplayState,
  CapabilityState,
  CentralAuthState,
  CentralAuthUser,
  ComputerUseHighlightAgent,
  ComputerUseState,
  EmailErrorCode,
  HostVoiceModelChange,
  ProviderRuntimeSnapshot,
  SpeechModelStatus,
  VoiceModelStatus,
  VoiceServerSettings,
  VoiceStreamTranscript,
} from "@openbot/contracts/ipc";
import {
  agentAccessRank,
  agentBrowserProfile,
  agentOpenBotMemoryActive,
  type ChannelCommand,
  DEFAULT_APP_LANGUAGE,
  DEFAULT_DYNAMIC_ISLAND_PREFERENCE,
  decodeChannel,
  defaultVoiceSettings,
  IPC_ENDPOINTS,
  isAvatarColor,
  isGroqVoiceModelId,
  isLocalVoiceModelId,
  isManagedToolRuntime,
  isUpdateBusyPhase,
  LOCAL_SERVER_ID,
  latestTurnAnswer,
  type SidebarPin,
  sidebarPinKey,
} from "@openbot/contracts/ipc";
import { decodeRecord, requiredString } from "@openbot/contracts/ipc-decoding";
import type { LiveActivityRelayPush } from "@openbot/contracts/live-activity-relay";
import { decodeMcpLinkResult } from "@openbot/contracts/openbot-mcp";
import { OUTLOOK_MCP_PLUGINS } from "@openbot/contracts/outlook-mcp";
import { isValidSemver } from "@openbot/contracts/release-version";
import { AGENT_TASKS_ROUTES } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import { AGENT_THREAD_FILES_ROUTES } from "@openbot/contracts/team-protocol/agent-thread-files-v1";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { CLIENT_COMPUTER_USE_CAPABILITY } from "@openbot/contracts/team-protocol/client-computer-v1";
import { OPENBOT_MCP_LINK_ROUTE } from "@openbot/contracts/team-protocol/openbot-mcp-v1";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, redactSecrets, registerSecretValue, toLogValue } from "@openbot/logging";
import { REMOTE_ACCOUNT_CHECK_INTERVAL_MS } from "@openbot/team-client";
import { ACCOUNT_LIVE_CHECK_INTERVAL_MS } from "@openbot/team-client/account-live";
import { agentEventRequestThread } from "@openbot/team-client/agent-notifications";
import { installRemoteSyncProfileSink } from "@openbot/team-client/sync-profile";
import { ANALYTICS_GENERATIONS, openPanelTransport, ReportQueue } from "@openbot/telemetry";
import { fileReportStorage } from "@openbot/telemetry/node";
import { makeWASocket } from "@openbot/whatsapp/baileys";
import { makeOpenBotSignalRepository } from "@openbot/whatsapp/signal-repository";
import { Effect, Fiber, ManagedRuntime, Schema, Semaphore } from "effect";
import {
  app,
  autoUpdater,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  dialog,
  globalShortcut,
  Menu,
  Notification,
  nativeImage,
  net,
  powerMonitor,
  screen,
  session,
  shell,
  systemPreferences,
  webContents,
} from "electron";
import { toAgentRemovalFailed } from "../backend/agent/agent-removal";
import { pasteCodeLoginSupported } from "../backend/agent/cli-code-login";
import { toHostedSiteOperationFailed } from "../backend/agent/hosted-site-coordinator";
import { toMcpGatewayFailed } from "../backend/agent/mcp-gateway";
import { ProviderAccountStore } from "../backend/agent/provider-account-store";
import { toToolOperationFailed } from "../backend/agent/tool-operation";
import { AgentApiKeys } from "../backend/agent-api-keys";
import { AgentDatabaseSupervisor } from "../backend/agent-data/agent-database-supervisor";
import { AgentTables } from "../backend/agent-data/agent-tables";
import { AgentMemoryStore } from "../backend/agent-memory-store";
import { AgentRoutineStore } from "../backend/agent-routine-store";
import { AgentLifecycleFailed, AgentService } from "../backend/agent-service";
import { AgentStore } from "../backend/agent-store";
import { AgentThreadStore } from "../backend/agent-threads/agent-thread-store";
import { type BrowserAgentChat, BrowserHost } from "../backend/browser-host";
import { BrowserProfileStore } from "../backend/browser-profiles/browser-profile-store";
import { BrowserProxyStore } from "../backend/browser-profiles/browser-proxy-store";
import { agentLaunchPath } from "../backend/cli";
import { createConversationSearch } from "../backend/conversation-search";
import { type CrmHandle, createCrm } from "../backend/crm/crm";
import { CrmError } from "../backend/crm/crm-handle";
import { stripeSource } from "../backend/crm/crm-stripe";
import { CustomWidgetRefresher } from "../backend/custom-widget-refresher";
import { CUSTOM_WIDGET_PICTURES_FOLDER, CUSTOM_WIDGETS_FILE, CustomWidgetStore } from "../backend/custom-widget-store";
import { DASHBOARD_PAGES_FILE, DashboardPagesStore } from "../backend/dashboard-pages-store";
import { DashboardRefresher, dashboardCommandEnvironment } from "../backend/dashboard-refresher";
import { DASHBOARD_FILE, DashboardStore } from "../backend/dashboard-store";
import { diskRestoreEnded, diskRestoring } from "../backend/disk-restore";
import { runCauseEffect } from "../backend/effect-boundary";
import { LIBRARY_FOLDERS_FILE, LibraryFoldersStore } from "../backend/library-folders-store";
import { MailboxStore } from "../backend/mailbox-store";
import { McpOAuth } from "../backend/mcp-oauth-provider";
import { DiscordConnectFailed, toDiscordConnectFailed } from "../backend/messaging/discord/discord-connect";
import { discordDriver, downloadDiscordAttachment } from "../backend/messaging/discord/discord-driver";
import { MessagingOperationFailed, MessagingService } from "../backend/messaging/messaging-service";
import type { MessagingPostFailure } from "../backend/messaging/messaging-threads";
import { SlackConnectFailed, toSlackConnectFailed } from "../backend/messaging/slack/slack-connect";
import { slackDriver } from "../backend/messaging/slack/slack-driver";
import { telegramDriver } from "../backend/messaging/telegram/telegram-driver";
import { whatsAppDriver } from "../backend/messaging/whatsapp/whatsapp-driver";
import { WhatsAppRuntime } from "../backend/messaging/whatsapp/whatsapp-runtime";
import { WhatsAppAgentRuntime, whatsAppAgentDriver } from "../backend/messaging/whatsapp-agent/whatsapp-agent-driver";
import { microsoftSignIn } from "../backend/microsoft-mcp-sign-in";
import { OpenBotDatabase } from "../backend/openbot-database";
import { PASSWORD_MANAGER_BRANDS } from "../backend/password-vault";
import { passwordVaultRouter } from "../backend/password-vault-router";
import { perfTime } from "../backend/perf-probe-hooks";
import { sweepProviderTemp } from "../backend/provider-temp";
import { routineFlowRoutines } from "../backend/routine-flows/routine-flow-routines";
import { RoutineFlowStore } from "../backend/routine-flows/routine-flow-store";
import { createRoutineFlows, routineFlowNoticeEvent } from "../backend/routine-flows/routine-flows";
import { RoutineResultStore } from "../backend/routine-results/routine-result-store";
import {
  createRoutineResults,
  type RoutineResultsHandle,
  routineResultNoticeEvent,
} from "../backend/routine-results/routine-results";
import { SidebarLayoutStore } from "../backend/sidebar-layout-store";
import { StorageUsageScanner, StorageUsageService } from "../backend/storage-usage";
import { TeamChatStore } from "../backend/team-chat-store";
import { UserBrowsingLog } from "../backend/user-browsing-log";
import { UserFilesBytes } from "../backend/user-files-bytes";
import { setWindowsProcessTreeLauncher } from "../backend/windows-process-tree";
import { WORKFLOW_FOLDERS_FILE, WorkflowFoldersStore } from "../backend/workflow-folders-store";
import { clearFlatBackground } from "../backend/workflows/flat-background";
import { workflowFileOwners } from "../backend/workflows/workflow-file-owners";
import { WorkflowGitHubStore } from "../backend/workflows/workflow-github-store";
import { WorkflowRunStore } from "../backend/workflows/workflow-run-store";
import { WorkflowStore } from "../backend/workflows/workflow-store";
import { WorkflowTriggers, workflowScheduleDueAt } from "../backend/workflows/workflow-triggers";
import {
  createWorkflows,
  type WorkflowEmailResult,
  type WorkflowNotice,
  type WorkflowsHandle,
  workflowNoticeEvent,
} from "../backend/workflows/workflows";
import { ACCOUNT_ACTIVITY_PATH, HostAccountActivity } from "./account-activity-reporter";
import { type AccountLiveConnection, createAccountLiveConnection } from "./account-live-connection";
import { centralAuthApiUrl, createCentralAuthManager, safeStorageCipher } from "./account-service-access";
import { type AcpRegistry, createAcpRegistry } from "./acp-registry";
import { AGENT_ACCESS_FILE, AgentAccessStore, otherMembersAgentIds } from "./agent-access-store";
import { type AgentAdminSettingsService, createAgentAdminSettings } from "./agent-admin-settings";
import { checkDatabaseIntegrityOffMainThread, spawnAgentDatabaseHost } from "./agent-database-host-process";
import {
  type AgentDefaultsPreferenceStore,
  createAgentDefaultsPreferenceStore,
} from "./agent-defaults-preference-store";
import { type AgentDefaultsSettingsService, createAgentDefaultsSettings } from "./agent-defaults-settings";
import { agentDisplayEnvironment, hasSeparateAgentDisplay } from "./agent-display";
import { AgentDockFailed, AgentDockWindowController, toAgentDockFailed } from "./agent-dock-window";
import { type AgentFolders, createAgentFolders } from "./agent-folders";
import { type AgentHostSettingsService, createAgentHostSettings } from "./agent-host-settings";
import { compactScreenshot, fitImageForAgent } from "./agent-image-fit";
import { AgentImportService } from "./agent-import-service";
import { AgentInitializationGate } from "./agent-initialization";
import { type AgentInstructionsFiles, createAgentInstructionsFiles } from "./agent-instructions-files";
import { AgentMarketplaceService } from "./agent-marketplace-service";
import {
  AgentMemoryLimitPreferenceStore,
  type AgentMemoryLimitSetting,
  reloadingAgentMemoryLimit,
} from "./agent-memory-limit-preference-store";
import { AgentNotificationLevelStore, OWNER_NOTIFICATION_KEY } from "./agent-notification-level-store";
import { AgentTemplateService } from "./agent-template-service";
import { AgentTerminals } from "./agent-terminals";
import { HostAnalytics } from "./analytics";
import { readAnalyticsInstallId } from "./analytics-install-id";
import { analyticsInventoryDayStore, collectAnalyticsInventory } from "./analytics-inventory";
import {
  catalogPluginServersOf,
  catalogPluginSlug,
  isReportedMcpServerName,
  loadCatalogPluginServers,
} from "./analytics-plugin-catalog";
import { AnalyticsPreferenceService } from "./analytics-preference-service";
import { readAnalyticsPreference, saveAnalyticsDefault } from "./analytics-preference-store";
import { providerAuthKind } from "./analytics-provider-auth";
import { APP_BEHAVIOR_PREFERENCE_FILE, AppBehaviorService } from "./app-behavior-service";
import { AppearanceService } from "./appearance-service";
import { ApprovalAutomation, readApprovalAutomation } from "./approval-automation-store";
import { AttachmentPreviews } from "./attachment-previews";
import { AutomationServer } from "./automation-server";
import { automationTeammateCreator } from "./automation-teammate";
import {
  type BackgroundCompactionControl,
  backgroundCompactionControl,
  createBackgroundCompactionPreferenceStore,
} from "./background-compaction-preference-store";
import { listBackgroundProcesses, stopBackgroundProcess } from "./background-processes";
import { BillingDesktopService } from "./billing-service";
import { managedBitwardenCli } from "./bitwarden-cli-installer";
import { BitwardenConnectorService } from "./bitwarden-connector-service";
import { BitwardenConnectorStore } from "./bitwarden-connector-store";
import { BrowserDockOverlay } from "./browser-dock-overlay";
import { BrowserEgressClient } from "./browser-egress-client";
import { BrowserEgressHost } from "./browser-egress-host";
import { BrowserPictureInPicture } from "./browser-picture-in-picture";
import {
  type BrowserProfileService,
  browserProxyConnection,
  createBrowserProfileService,
} from "./browser-profile-service";
import { BrowserViewClient } from "./browser-view-client";
import { BrowsingMemoryPreferenceStore } from "./browsing-memory-preference-store";
import { BusyMessageModePreferenceStore } from "./busy-message-mode-preference-store";
import {
  type CacheExpiryCompactionControl,
  cacheExpiryCompactionControl,
  createCacheExpiryCompactionPreferenceStore,
} from "./cache-expiry-compaction-preference-store";
import { CentralAuthOperationError } from "./central-auth-effects";
import {
  authApiRateLimit,
  type CentralAuthManager,
  isFinalClientError,
  isHostNotOnAccount,
  readMobileConnectApiUrl,
} from "./central-auth-manager";
import { type ChannelFolders, createChannelFolders } from "./channel-folders";
import { ChatVisualPreviewer } from "./chat-visual-preview";
import {
  claudeCompactWindowControl,
  createClaudeCompactWindowPreferenceStore,
} from "./claude-compact-window-preference-store";
import {
  type ClaudeUserSetupControl,
  claudeUserSetupControl,
  createClaudeUserSetupPreferenceStore,
} from "./claude-user-setup-preference-store";
import { ClientBrowserHub } from "./client-browser-hub";
import { ClientComputerClient } from "./client-computer-client";
import { electronComputerDevice, encodeComputerUseImage } from "./client-computer-device";
import { ClientComputerHub } from "./client-computer-hub";
import { RemoteComputerUse } from "./client-computer-use";
import { createComputerIdle } from "./computer-idle";
import { ComputerUseDisplayAwake, caffeinateDisplayHold } from "./computer-use-display-awake";
import { ComputerUseHighlightController } from "./computer-use-highlight-window";
import { applicationBundlePath, applicationIconName } from "./computer-use-permission-app";
import { ComputerUsePermissionHelpWindowController } from "./computer-use-permission-help-window";
import {
  COMPUTER_USE_ACTION_MAX_AGE_MS,
  COMPUTER_USE_CURSOR_MAX_AGE_MS,
  chooseTarget,
  chooseTargets,
  liveSession,
  pointerOnDesktop,
} from "./computer-use-target-window";
import {
  type ContextCompactionSizesControl,
  contextCompactionSizesControl,
  createContextCompactionSizesPreferenceStore,
  openBotContextCompactionSize,
  transferredContextCompactionSizes,
} from "./context-compaction-sizes-preference-store";
import { createCreditMediaGateway } from "./credit-media-gateway";
import { CreditsDesktopService } from "./credits-service";
import { createCrmPreferenceStore, crmSettingsStore } from "./crm-preference-store";
import { CuaDriverActionTap } from "./cua-driver-action-tap";
import { isSupportedCuaDriverTarget, resolveCuaDriver } from "./cua-driver-artifact";
import { CuaDriverDaemonClient } from "./cua-driver-daemon-client";
import {
  CuaDriverRuntime,
  cuaDriverCommandAlias,
  cuaDriverDrivesWayland,
  resolveCuaDriverEndpoint,
} from "./cua-driver-runtime";
import { type CustomAgentChanges, createCustomAgentChanges } from "./custom-agent-changes";
import { CUSTOM_AGENTS_FILE, CustomAgentStore } from "./custom-agent-store";
import { type CustomProviderChanges, createCustomProviderChanges } from "./custom-provider-changes";
import { CustomProviderStore } from "./custom-provider-store";
import { DASHBOARD_PAGE_PUBLISH_FOLDER, DashboardPagePublisher } from "./dashboard-page-publisher";
import { DashboardPagesService } from "./dashboard-pages-service";
import { DashboardService } from "./dashboard-service";
import { whileDatabaseCheckWindowShows } from "./database-check-window";
import { MCP_OAUTH_REDIRECT_URL } from "./deep-link-router";
import { desktopRulesAgentEventLevel, desktopShowsAgentEvent, showRetainedNotification } from "./desktop-notifications";
import { DetachedBrowserWindow } from "./detached-browser-window";
import { shouldAutoStartHost } from "./development-profile";
import {
  applyDevelopmentRemoteAccount,
  type DevelopmentRemoteRole,
  readDevelopmentClientTransport,
  readDevelopmentHostEmail,
  startDevelopmentRemoteRole,
} from "./development-remote-bootstrap";
import { DOWNLOAD_URL } from "./download-url";
import { performDynamicIslandCriticalAction } from "./dynamic-island-actions";
import { DynamicIslandFailed, DynamicIslandWindowController, toDynamicIslandFailed } from "./dynamic-island-window";
import type { EmailError, EmailService } from "./email/email-operations";
import { createEmailService } from "./email/email-service";
import type { EmailArrival } from "./email/email-watcher";
import {
  createExternalLinkPreferenceStore,
  ExternalLinkOpener,
  type ExternalLinkPreferenceStore,
} from "./external-link-opener";
import { feedbackFacts, feedbackSender } from "./feedback";
import { geminiLiveHost } from "./gemini-live-host";
import { githubAppConfig } from "./github-connector-config";
import { GitHubConnectorService } from "./github-connector-service";
import { GitHubConnectorStore } from "./github-connector-store";
import { GitHubRelay, receiveGitHubDelivery } from "./github-relay";
import { createGitHubRest, type WorkflowGitHubDirectory, workflowGitHubDirectory } from "./github-rest";
import { githubSkillSource } from "./github-skill-source";
import { GoogleAppsAllowance, type GoogleAppsUsageControl, googleAppsCreditsClient } from "./google-apps-allowance";
import { googleSignIn } from "./google-token-broker";
import { hermesRoot } from "./hermes-import-reader";
import { HermesImportService } from "./hermes-import-service";
import { HermesInstaller } from "./hermes-installer";
import {
  HostAgentLimitPreferenceStore,
  type HostAgentLimitSetting,
  hostAgentLimitSetting,
} from "./host-agent-limit-preference-store";
import { HostEventsRuntime } from "./host-events-runtime";
import {
  agentWebhookRoutineWriter,
  HostEventsService,
  hostAgentWebhookKeys,
  type WebhookDeliveryReport,
} from "./host-events-service";
import { HostLiveConnection, sendLiveActivityWithFallback } from "./host-live-connection";
import { HostReleaseService, readInstallationMode } from "./host-release-service";
import { HostService, isHostRemovedRefusal } from "./host-service";
import { HostSignalHomeService, SIGNAL_HOME_PREFERENCE_FILE } from "./host-signal-home";
import { HostTurnLimitsPreferenceStore } from "./host-turn-limits-preference-store";
import { HostUpdateCoordinator } from "./host-update-coordinator";
import { createMeetModels, HostVoiceModelService, transcribeMeet } from "./host-voice-model";
import { CLIENT_USE_WINDOW_MS, HostedServerActivity } from "./hosted-server-activity";
import {
  applyHostedServerAccount,
  type HostedServerEnvironment,
  hostedServerStorageGb,
} from "./hosted-server-bootstrap";
import { HostedServerDesktopService, withHostingDeveloperKey } from "./hosted-server-service";
import { HostedServerStartRetry } from "./hosted-server-start-retry";
import { HostedSiteDesktopService } from "./hosted-site-service";
import {
  CONTAINER_UPDATE_PATHS,
  CONTAINER_UPDATE_TRIGGER,
  HOSTED_UPDATE_TRIGGER,
  HostedUpdateAdapter,
} from "./hosted-update-adapter";
import { HumanCheckWindow } from "./human-check-window";
import { IdleRestart } from "./idle-restart";
import { loadIngressQueueKey } from "./ingress-queue-key";
import { InstanceTransferService } from "./instance-transfer-service";
import { InterfaceSizeService } from "./interface-size-service";
import { prepareToolRuntimeForTest } from "./ipc/mcp-server-handlers";
import { LanguageService } from "./language-service";
import { LibraryFoldersService } from "./library-folders-service";
import { LicenseDesktopService } from "./license-service";
import { LinkAccountService } from "./link-account-service";
import { LinkAccountStore } from "./link-account-store";
import { relaunchApp } from "./linux-appimage-relaunch";
import { LINUX_DESKTOP_APP_ID } from "./linux-desktop-entry";
import { type HyprlandWorkAreas, watchHyprlandWorkAreas } from "./linux-hyprland-overlay";
import { takePortalScreenshot } from "./linux-screenshot-portal";
import {
  aboveAppsWindowKind,
  inWaylandSession,
  ozonePlatformArguments,
  setAboveAppsXWayland,
  waylandLayerShellAvailable,
  x11OverlaysShow,
} from "./linux-wayland-output";
import { localRoutineFeedDocument } from "./local-routine-calendar";
import {
  formatLocalServerMembersRequest,
  type LocalServerChildEnvironment,
  LocalServerMarketplace,
  LocalServerMembers,
  reportLocalServerWorkingAgents,
  startLocalServerChild,
} from "./local-server-child";
import { DefaultServer } from "./local-servers/default-server";
import { LOCAL_SERVERS_FILE } from "./local-servers/local-server-registry";
import { LocalServers, sandboxArguments } from "./local-servers/local-servers";
import { LocalSignInPages } from "./local-sign-in-pages";
import { LocalSignInWindows } from "./local-sign-in-window";
import { localSkillLearner } from "./local-skill-learner";
import { LocalSkillLibrary } from "./local-skill-library";
import { localSkillTools } from "./local-skill-tools";
import { createLoginItem } from "./login-item";
import { LogoColorService } from "./logo-color-service";
import { captureMacDisplay } from "./mac-display-capture";
import type { MacHapticFeedback } from "./mac-haptic-feedback";
import { macHotkeyHeldByAnotherApp } from "./mac-hotkey-probe";
import { restartFromInstalledCopy } from "./mac-installed-copy";
import { hidePanelFromWindowSwitchers } from "./mac-panel-activation";
import { MAC_PERMISSION_URLS } from "./mac-permission-urls";
import { stageSquirrelUpdate } from "./mac-squirrel-stage";
import { MACHINE_ALERTS_PREFERENCE_FILE, MachineAlertMonitor, MachineAlertPreferenceStore } from "./machine-alerts";
import { desktopMemoryLow, MachineMetricsSampler } from "./machine-metrics";
import { MainStallStackCapture } from "./main-stall-stack";
import {
  computerUseCoveringWindowIds,
  computerUseDesktopPoint,
  computerUseDesktopRect,
  computerUseDisplays,
  createAgentDockWindow,
  createComputerUseHighlightWindow,
  createComputerUsePermissionHelpWindow,
  createDynamicIslandWindow,
  createScreenAskWindow,
  createSelectionSpeechWindow,
  loadAgentDockRenderer,
  loadBrowserDockRenderer,
  loadComputerUseHighlightRenderer,
  loadComputerUsePermissionHelpRenderer,
  loadDynamicIslandRenderer,
  loadScreenAskRenderer,
  loadSelectionSpeechRenderer,
  type MainWindowController,
  sendComputerUseHighlightPlacement,
  showMainWindow,
  startPermissionGuide,
  startWindowsShow,
  windowsOpenInBackground,
} from "./main-window";
import { DATA_SKILL_SLUG, ManagedSkillService, SKILL_CREATOR_SKILL_SLUG } from "./managed-skill-service";
import {
  MCP_ACCESS_FILE,
  type McpAccessControl,
  McpAccessStore,
  mcpAgentsOnlyAdded,
  sameMcpAgents,
} from "./mcp-access-store";
import { McpHostSignIns } from "./mcp-host-sign-ins";
import { McpOAuthProxySettingsFile } from "./mcp-oauth-proxy-store";
import {
  MCP_OAUTH_REDIRECT_PATHS,
  MCP_OAUTH_REDIRECT_PORT,
  startMcpOAuthRedirectServer,
} from "./mcp-oauth-redirect-server";
import { McpOAuthStore } from "./mcp-oauth-store";
import { MCP_SERVER_OWNERS_FILE, McpServerOwnersStore } from "./mcp-server-owners-store";
import {
  type CreditAsksControl,
  createCreditAsksMutedStore,
  createMediaApprovalCreditsPreferenceStore,
  creditAsksControl,
  type MediaApprovalCreditsControl,
  mediaApprovalCreditsControl,
} from "./media-approval-credits-preference-store";
import { MemoryReviewPreferenceStore } from "./memory-review-preference-store";
import { MessagingCredentialStore } from "./messaging-credential-store";
import { createModelReasoningSupport, MODEL_REASONING_RETRY_WAITS_MS } from "./model-reasoning-probe";
import { ModelReleaseCatalog, ModelVisibility } from "./model-visibility";
import { createNearIntentsGateway } from "./near-intents-gateway";
import { NearWalletService } from "./near-wallet-service";
import { NEAR_PASSKEY_WALLET_ORIGIN, NearOwnerSigning, nearPasskeyPageOrigin } from "./near-wallet-signing";
import { NearWalletStore } from "./near-wallet-store";
import { NotificationPreferenceStore } from "./notification-preference-store";
import { NotificationRulesStore } from "./notification-rules-store";
import { OnePasswordConnectorService } from "./onepassword-connector-service";
import { OnePasswordConnectorStore } from "./onepassword-connector-store";
import { routeOnePasswordFetchThroughSession } from "./onepassword-fetch";
import { OpenBotMcpServer } from "./openbot-mcp-server";
import { EncryptedRecordStore } from "./password-managers/encrypted-record-store";
import { PasswordManagersService } from "./password-managers/password-managers-service";
import { managedProtonPassCli } from "./password-managers/proton-pass-cli-installer";
import { ProtonPassDriver, protonPassRecordSchema } from "./password-managers/proton-pass-driver";
import { PluginCatalogService } from "./plugin-catalog-service";
import { PointerForwardingGate } from "./pointer-forwarding-gate";
import { ProcessLauncher } from "./process-launcher";
import { PromptCacheTtlPreferenceStore } from "./prompt-cache-ttl-preference-store";
import {
  createPromptSuggestionsPreferenceStore,
  type PromptSuggestionsControl,
  promptSuggestionsControl,
} from "./prompt-suggestions-preference-store";
import { ProviderAccountsHost } from "./provider-accounts-host";
import { ProviderCredentialStore } from "./provider-credential-store";
import { createProviderDetection, type ProviderDetection } from "./provider-detection";
import { PROVIDER_DETECTION_SETTINGS_FILE, ProviderDetectionSettingsStore } from "./provider-detection-settings-store";
import {
  createProviderEnvironmentPreferenceStore,
  type ProviderEnvironmentControl,
  providerEnvironmentControl,
} from "./provider-environment-store";
import { ProviderHostSignIns } from "./provider-host-sign-ins";
import { startAccountLog, startAgentLog, startProviderLog } from "./provider-log";
import { toProviderRuntimeFailure } from "./provider-runtime-effects";
import { ProviderRuntimeManager, providerRuntimeRoot, runtimeTarget } from "./provider-runtime-manager";
import { ProviderUseSettingsStore } from "./provider-use-settings-store";
import { PushNotificationStore } from "./push-notification-store";
import { DESKTOP_USE_MS } from "./push-notifications";
import { ReferralDesktopService } from "./referral-service";
import { RelayedMessagingInstalls } from "./relayed-messaging-installs";
import { RelayedNearSignatures } from "./relayed-near-signatures";
import { decodeQueuedMessageReceipt, decodeRemoteAgentTask } from "./remote-agent-decoding";
import { RemoteChatContentPreferenceStore } from "./remote-chat-content-preference-store";
import { RemoteConnectTrace } from "./remote-connect-trace";
import { createRemoteControlPolicyStore } from "./remote-control-policy-store";
import { createRemoteControlQuestion } from "./remote-control-question";
import { RemoteDesktopManager } from "./remote-desktop-manager";
import { resolveRemoteDesktopRuntime } from "./remote-desktop-runtime-artifact";
import { appendRemoteDiagnosticLog } from "./remote-diagnostics";
import { decodeVoid } from "./remote-host-decoding";
import {
  createRemoteNetworkRoutePreferenceStore,
  type RemoteNetworkRoutePreferenceStore,
} from "./remote-network-route-preference-store";
import { jitteredPollDelay, watchServerClaims } from "./remote-server-host-directory";
import { RemoteServerManager } from "./remote-server-manager";
import { RemoteWorkflowError, toRemoteWorkflowError } from "./remote-service-effects";
import { RemoteSessionCache } from "./remote-session-cache";
import {
  createRemoteSessionReusePreferenceStore,
  type RemoteSessionReusePreferenceStore,
} from "./remote-session-reuse-preference-store";
import { remoteSyncProfileFile } from "./remote-sync-profile-file";
import { sendToRenderer } from "./renderer-ipc";
import { HOSTED_UPDATE_MAXIMUM_IDLE_WAIT_MS, RequestedUpdate, RequestedUpdateRefusal } from "./requested-update";
import { RequiredUpdate } from "./required-update";
import { ResourceMonitor } from "./resource-monitor";
import { StatementTimings } from "./resource-summary";
import { RoutineFeedServer } from "./routine-feed-server";
import { clearRoutineHold, ROUTINE_HOLD_FILE, takeRoutineHold, writeRoutineHold } from "./routine-hold-file";
import type { UncleanExitProperties } from "./run-marker";
import { ScreenAskWindowController } from "./screen-ask-window";
import { ScreenCapturer } from "./screen-capture";
import type { SecretStorageCipher } from "./secret-storage-cipher";
import { selectedText, watchSelectedText } from "./selected-text";
import { SelectionSpeech } from "./selection-speech";
import { SERVER_AUDIT_FILE, ServerAuditStore, serverAuditNames } from "./server-audit-store";
import { AGENT_PROCESS_VARIABLE, agentProcessEnvironment, ServerMemory } from "./server-memory";
import { ServerMode, type ServerModeEnvironment } from "./server-mode";
import { ServerPersonalityPreferenceStore } from "./server-personality-preference-store";
import { ServerSetupPage } from "./server-setup-page";
import { ServerSharedInstructionsPreferenceStore } from "./server-shared-instructions-preference-store";
import { SERVER_TIMEZONE_PREFERENCE_FILE, ServerTimezonePreferenceStore } from "./server-timezone-preference-store";
import { SERVER_USAGE_PATH, ServerUsageReporter } from "./server-usage-reporter";
import {
  configureApplicationProtocol,
  configureAttachmentProtocol,
  configureServerLogoProtocols,
} from "./session-configuration";
import { sessionFetch } from "./session-fetch";
import { readSetupState, startupDatabaseState, writeSetupState } from "./setup-store";
import { OWNER_PIN_KEY, SidebarPinStore } from "./sidebar-pin-store";
import { SignInRelayClient } from "./sign-in-relay-client";
import { agentPrintedLink, SignInRelayHost } from "./sign-in-relay-host";
import { type GitHubRouteIssue, SignalIngress } from "./signal-ingress";
import { SkillLearningPreferenceStore } from "./skill-learning-preference-store";
import { SkillMarketplaceService } from "./skill-marketplace-service";
import { SLACK_DEV_CALLBACK_PATH, startSlackDevCallbackServer } from "./slack-dev-callback-server";
import { SpeechPreferenceStore } from "./speech-preference-store";
import { takeSkippedDatabaseHostCheck } from "./start-attempts";
import { StartupTiming } from "./startup-timing";
import { workBlockingStuckSetupRestart } from "./stuck-setup-restart";
import { AGENT_CERTIFICATES_FILE, agentCertificateEnvironment } from "./system-certificates";
import { createSystemCliTracker } from "./system-cli-tracker";
import { mcpSignInSharedWithOthers } from "./team-api/mcp-member-access";
import type { TeamApiGeminiLiveVoice } from "./team-api/route-gemini-live-voice";
import { LEGACY_TEAM_STORE_FILE, TEAM_STORE_FILE, TeamStore } from "./team-store";
import { TeamWebRtcBridge } from "./team-webrtc-bridge";
import { TeamWebRtcClientTransport } from "./team-webrtc-client-transport";
import type { TeardownRegistry } from "./teardown-registry";
import {
  ANALYTICS_INSTALL_ID_FILE,
  readTelemetryPreference,
  removeFileIfPresent,
  TELEMETRY_PREFERENCE_FILE,
  type TelemetryState,
  TelemetrySwitch,
} from "./telemetry-preference";
import { THEME_PALETTE_DIRECTORY } from "./theme-palette-files";
import { TraceFile } from "./trace-file";
import {
  macShipItDirectory,
  readNotInstalledUpdate,
  UPDATE_HANDOVER_FILE,
  UPDATE_INSTALL_RECORD_FILE,
} from "./update-install-guard";
import { readUpdatePreference, UPDATE_PREFERENCE_FILE, writeUpdatePreference } from "./update-preference-store";
import { checkRestartReadiness, type RestartReadiness, withoutOpenQuestions } from "./update-readiness";
import {
  createDisabledUpdateAdapter,
  electronUpdaterCacheDirectory,
  isNixStoreInstall,
  loadElectronUpdater,
  recordsInstallAttempts,
  supportsInstalledUpdates,
  type UpdateAdapter,
  type UpdateInstallPreparation,
  UpdateOperationFailure,
  UpdateService,
} from "./update-service";
import { listSiblingOpenBotInstances } from "./update-sibling-instances";
import { VaultService } from "./vault-service";
import { VaultStore } from "./vault-store";
import { VideoReader } from "./video-reader";
import { VoiceApiKeyStore } from "./voice-api-key-store";
import {
  createVoiceAudioPreferenceStore,
  type VoiceAudioControl,
  voiceAudioControl,
} from "./voice-audio-preference-store";
import { openScribeSocket } from "./voice-cloud-stream";
import {
  BARK_PLUS_MODEL_DIRECTORY,
  COHERE_TRANSCRIBE_MODEL_DIRECTORY,
  LOMASUB_OPEN_MODEL_DIRECTORY,
  PARAKEET_MODEL_DIRECTORY,
  PARAKEET_ULTRA_MODEL_DIRECTORY,
  PARAKEET_UNIFIED_MODEL_DIRECTORY,
  QWEN3_ASR_MODEL_DIRECTORY,
  removeLegacyWhisperCache,
  SENSE_VOICE_MODEL_DIRECTORY,
  SUPERTONIC_MODEL_DIRECTORY,
  VoiceOperationError,
  WHISPER_TURBO_MODEL_DIRECTORY,
  ZIPFORMER_THAI_MODEL_DIRECTORY,
} from "./voice-model-service";
import { VoicePreferenceStore } from "./voice-preference-store";
import { createVoiceServerPreferenceStore, VoiceServerService } from "./voice-server-service";
import { spawnVoiceSpeechHost } from "./voice-speech-host-process";
import { VoiceSpeechService } from "./voice-speech-service";
import { spawnVoiceTranscriptionHost } from "./voice-transcription-host-process";
import { VoiceTranscriptionService } from "./voice-transcription-service";
import { visibleWatchChannels, WatchRelayCommands } from "./watch-relay-commands";
import { createWatchRelayWantedStore, loadWatchRelayKey } from "./watch-relay-key";
import { WatchRelayService } from "./watch-relay-service";
import { WatchWidgetPushFailure, WatchWidgetPushService } from "./watch-widget-push";
import { hostWebhookDomain, WEBHOOK_DOMAIN_PREFERENCE_FILE } from "./webhook-domain";
import { WEBHOOK_EVENT_FILES_DIRECTORY, webhookEventFiles } from "./webhook-event-files";
import { WebhookRelay } from "./webhook-relay";
import { windowsGpuChoiceAtStart, windowsGpuRelaunchArguments } from "./windows-gpu-recovery";
import { WindowsTopmostKeeper } from "./windows-topmost-keeper";
import { createWorkflowFileExporter, type WorkflowFileExporter } from "./workflow-file-export";
import { WorkflowFoldersService } from "./workflow-folders-service";
import { sizeWorkflowPicture } from "./workflow-picture-size";
import { WorkspaceRootPreferenceStore } from "./workspace-root-preference-store";

const logger = createOpenBotLogger("application-services");
const SETUP_FILE = "openbot-setup-v2.json";
const WORKSPACE_ROOT_PREFERENCE_FILE = "openbot-workspace-root-v1.json";
const SHARED_COMPUTER_USE_HIGHLIGHT_ID = "shared";
const ANALYTICS_PREFERENCE_FILE = "openbot-analytics-preference-v1.json";
const ANALYTICS_INVENTORY_FILE = "openbot-analytics-inventory-v1.json";
const APPROVAL_AUTOMATION_FILE = "openbot-approval-automation-v3.json";
const V2_APPROVAL_AUTOMATION_FILE = "openbot-approval-automation-v2.json";
const ROUTINE_FEED_FILE = "openbot-routine-feed-v1.json";
const LEGACY_APPROVAL_AUTOMATION_FILE = "openbot-approval-automation-v1.json";
const LANGUAGE_PREFERENCE_FILE = "openbot-language-preference-v1.json";
const LOGO_COLOR_PREFERENCE_FILE = "openbot-logo-color-preference-v1.json";
export const APPEARANCE_PREFERENCE_FILE = "openbot-appearance-preference-v1.json";
const INTERFACE_SIZE_PREFERENCE_FILE = "openbot-interface-size-preference-v1.json";
const NOTIFICATION_PREFERENCE_FILE = "openbot-notification-preference-v1.json";
const PUSH_NOTIFICATION_FILE = "openbot-push-notifications-v1.json";
const BUSY_MESSAGE_MODE_PREFERENCE_FILE = "openbot-busy-message-mode-v1.json";
const AGENT_DEFAULTS_PREFERENCE_FILE = "openbot-agent-defaults-v1.json";
const AGENT_MEMORY_LIMIT_PREFERENCE_FILE = "openbot-agent-memory-limit-v1.json";
const MEMORY_REVIEW_PREFERENCE_FILE = "openbot-memory-review-v1.json";
const SKILL_LEARNING_PREFERENCE_FILE = "openbot-skill-learning-v1.json";
const BROWSING_MEMORY_PREFERENCE_FILE = "openbot-browsing-memory-v1.json";
const REMOTE_CHAT_CONTENT_PREFERENCE_FILE = "openbot-remote-chat-content-v1.json";
const USER_BROWSING_FILE = "openbot-browsing-steps-v1.json";
const AGENT_NOTIFICATION_LEVELS_FILE = "openbot-agent-notification-levels-v1.json";
const NOTIFICATION_RULES_FILE = "openbot-notification-rules-v1.json";
const SIDEBAR_PINS_FILE = "openbot-sidebar-pins-v1.json";
const HOST_TURN_LIMITS_PREFERENCE_FILE = "openbot-host-turn-limits-v1.json";
const HOST_AGENT_LIMIT_PREFERENCE_FILE = "openbot-host-agent-limit-v1.json";
const SERVER_PERSONALITY_PREFERENCE_FILE = "openbot-server-personality-v1.json";
const SERVER_SHARED_INSTRUCTIONS_PREFERENCE_FILE = "openbot-server-shared-instructions-v1.json";
const PROMPT_CACHE_TTL_PREFERENCE_FILE = "openbot-prompt-cache-ttl-v1.json";
const CLAUDE_USER_SETUP_PREFERENCE_FILE = "openbot-claude-user-setup-v1.json";
const CACHE_EXPIRY_COMPACTION_PREFERENCE_FILE = "openbot-cache-expiry-compaction-v1.json";
const BACKGROUND_COMPACTION_PREFERENCE_FILE = "openbot-background-compaction-v1.json";
const PROMPT_SUGGESTIONS_PREFERENCE_FILE = "openbot-prompt-suggestions-v1.json";
const VOICE_AUDIO_PREFERENCE_FILE = "openbot-voice-audio-v1.json";
const MEDIA_APPROVAL_CREDITS_PREFERENCE_FILE = "openbot-media-approval-credits-v1.json";
const GOOGLE_APPS_USAGE_PREFERENCE_FILE = "openbot-google-apps-usage-v1.json";
const CREDIT_ASKS_MUTED_PREFERENCE_FILE = "openbot-credit-asks-muted-v1.json";
const CRM_PREFERENCE_FILE = "openbot-crm-v1.json";
const CLAUDE_COMPACT_WINDOW_PREFERENCE_FILE = "openbot-claude-compact-window-v1.json";
const CONTEXT_COMPACTION_SIZES_PREFERENCE_FILE = "openbot-context-compaction-sizes-v1.json";
const PROVIDER_ENVIRONMENT_PREFERENCE_FILE = "openbot-provider-environment-v1.json";
const MODEL_VISIBILITY_PREFERENCE_FILE = "openbot-model-visibility-v1.json";
const REMOTE_SESSION_REUSE_PREFERENCE_FILE = "openbot-remote-session-reuse-preference-v1.json";
const EXTERNAL_LINK_PREFERENCE_FILE = "openbot-external-link-preference-v1.json";
const REMOTE_NETWORK_ROUTE_PREFERENCE_FILE = "openbot-remote-network-route-v1.json";
const REMOTE_CONTROL_POLICY_FILE = "openbot-remote-control-policy-v1.json";
const DYNAMIC_ISLAND_PREFERENCE_FILE = "openbot-dynamic-island-preference-v1.json";
const BROWSER_STATE_FILE = "openbot-browser-state-v1.json";
const SIDEBAR_LAYOUT_FILE = "openbot-sidebar-layout-v1.json";
const REMOTE_SERVERS_FILE = "openbot-remote-servers-v1.json";
const REMOTE_SESSIONS_FILE = "openbot-remote-sessions-v1.bin";
const LEGACY_REMOTE_DESKTOP_CREDENTIAL_FILE = "openbot-remote-desktop-credential-v1.json";
const CUSTOM_PROVIDERS_FILE = "openbot-custom-providers-v1.json";
const PROVIDER_CREDENTIAL_FILE = "openbot-provider-credentials-v1.json";
const MESSAGING_CREDENTIAL_FILE = "openbot-messaging-credentials-v1.json";
const INGRESS_QUEUE_KEY_FILE = "openbot-ingress-queue-key-v1.json";
const WATCH_RELAY_KEY_FILE = "openbot-watch-relay-key-v1.json";
const WATCH_RELAY_WANTED_FILE = "openbot-watch-relay-v1.json";
const MCP_OAUTH_FILE = "openbot-mcp-oauth-v1.json";
const MCP_OAUTH_PROXY_FILE = "openbot-mcp-oauth-proxy-v1.json";
const GITHUB_CONNECTOR_FILE = "openbot-github-connector-v1.json";
const LINK_ACCOUNT_FILE = "openbot-link-account-v1.json";
const NEAR_WALLET_FILE = "openbot-near-wallet-v1.json";
const ONEPASSWORD_CONNECTOR_FILE = "openbot-onepassword-connector-v1.json";
const BITWARDEN_CONNECTOR_FILE = "openbot-bitwarden-connector-v1.json";
const PROTONPASS_CONNECTOR_FILE = "openbot-protonpass-connector-v1.json";
const VAULT_FILE = "openbot-vault-v1.json";
const HERMES_IMPORT_LINKS_FILE = "openbot-hermes-imports-v1.json";

const PACKAGED_BUNDLE_IDENTIFIER = "app.openbot.desktop";
const DEVELOPMENT_BUNDLE_IDENTIFIER = "com.github.Electron";

const TEARDOWN_ORDER = {
  mainStallStack: 8.5,
  resourceMonitor: 9,
  startupTiming: 9.5,
  requiredUpdate: 9.8,
  updater: 10,
  idleRestart: 11,
  hostUpdateCoordinator: 12,
  requestedUpdate: 13,
  hostedServerStartRetry: 14,
  launchPublishRetry: 14.5,
  hostedServerActivity: 15,
  serverMemory: 16,
  serverMode: 17,
  computerUseHighlight: 18,
  computerUsePermissionHelp: 19,
  dynamicIsland: 20,
  agentDock: 20.5,
  screenAsk: 20.6,
  selectionSpeech: 20.7,
  agentTerminals: 20.75,
  machineAlerts: 21,
  themePalettes: 22,
  providerAccountsHost: 27,
  providerHostSignIns: 28,
  mcpHostSignIns: 29,
  meet: 29.5,
  browser: 30,
  browserPictureInPicture: 40,
  detachedBrowserWindow: 40.5,
  localSignIn: 41,
  browserDock: 42,
  browserView: 45,
  providerDetection: 48,
  providerRuntimes: 50,
  pluginCatalog: 56,
  localServers: 57,
  remoteServers: 60,
  voice: 70,
  speech: 71,
  remoteDesktop: 80,
  routineResults: 84,
  messaging: 85,
  hostEvents: 85.5,
  watchWidgetPush: 85.7,
  watchRelay: 85.75,
  signalIngress: 86,
  hostLive: 89,
  host: 90,
  clientBrowser: 98,
  clientComputer: 98.5,
  browserEgress: 99,
  computerSharing: 99.5,
  teamWebRtcBridge: 100,
  routineFlows: 103,
  workflows: 103.5,
  crm: 103.75,
  email: 103.8,
  dashboardRefresh: 103.9,
  customWidgetRefresh: 103.92,
  dashboardPagePublisher: 103.95,
  routineFeed: 104,
  mcpOAuthRedirect: 105,
  onePasswordConnector: 106,
  bitwardenConnector: 106.5,
  passwordManagers: 106.75,
  githubConnector: 107,
  linkAccount: 107.5,
  nearWallet: 107.6,
  openbotMcp: 107.75,
  automation: 108,
  storageUsage: 109,
  service: 110,
  processLauncher: 110.25,
  cuaDriver: 110.5,
  mcpOAuth: 111,
  analytics: 112,
  serverUsage: 113,
  centralAuth: 115,
  trace: 120,
  providerLog: 121,
  agentLog: 122,
  accountLog: 123,
  conversationSearch: 129,
  database: 130,
} as const;

export interface ApplicationServiceContext {
  mainWindow: BrowserWindow;
  windows: MainWindowController;
  appIconPath: string;
  appVariant: AppVariant;
  analyticsCaptureUrl: string | null;
  developmentRemoteRole: DevelopmentRemoteRole | null;
  developmentTestClientEnabled: boolean;
  hostedServer: HostedServerEnvironment | null;
  serverMode: ServerModeEnvironment | null;
  hostingDeveloperKey: string | null;
  localServerChild: LocalServerChildEnvironment | null;
  localServerControl: Readable | null;
  systemTimezone: () => string;
  previousUncleanExit: UncleanExitProperties | null;
  macHapticFeedback: MacHapticFeedback;
  teardown: TeardownRegistry;
  forwardCentralAuth: (state: CentralAuthState) => void;
  forwardBrowserDisplayState: (serverId: string, state: BrowserDisplayState) => void;
  forwardProviderRuntimeStatus: (snapshot: ProviderRuntimeSnapshot) => void;
  forwardVoiceModelStatus: (status: VoiceModelStatus) => void;
  forwardVoiceStreamTranscript: (transcript: VoiceStreamTranscript) => void;
  forwardSpeechModelStatus: (status: SpeechModelStatus) => void;
  forwardVoiceServerSettings: (settings: VoiceServerSettings | null) => void;
  forwardWorkflowNotice: (notice: WorkflowNotice) => void;
  forwardAccountCreditsChanged: () => void;
  prepareForUpdateInstall: (install: UpdateInstallPreparation) => Promise<void>;
  restartAfterServerDeletion: () => void;
  quitting: () => boolean;
}

export interface ApplicationServices {
  service: AgentService;
  workflows: WorkflowsHandle;
  workflowFiles: WorkflowFileExporter;
  workflowGitHub: WorkflowGitHubDirectory;
  crm: CrmHandle;
  email: EmailService;
  routineResults: RoutineResultsHandle;
  providerRuntimes: ProviderRuntimeManager;
  closeDatabase: () => void;
  providerCredentials: ProviderCredentialStore;
  messaging: MessagingService;
  teamWebRtcBridge: TeamWebRtcBridge;
  mcpOAuth: McpOAuth;
  signInRelayClient: SignInRelayClient;
  localSignInPages: LocalSignInPages;
  relayedMessagingInstalls: RelayedMessagingInstalls;
  relayedNearSignatures: RelayedNearSignatures;
  nearSigningPageOrigin: string;
  githubConnector: GitHubConnectorService;
  linkAccount: LinkAccountService;
  nearWallet: NearWalletService;
  onePasswordConnector: OnePasswordConnectorService;
  bitwardenConnector: BitwardenConnectorService;
  passwordManagers: PasswordManagersService;
  vault: VaultService;
  mailbox: MailboxStore;
  storageUsage: StorageUsageService;
  libraryFoldersService: LibraryFoldersService;
  dashboardService: DashboardService;
  dashboardPagesService: DashboardPagesService;
  workflowFoldersService: WorkflowFoldersService;
  browser: BrowserHost;
  browserPictureInPicture: BrowserPictureInPicture;
  detachedBrowserWindow: DetachedBrowserWindow;
  localSignIn: LocalSignInWindows;
  humanCheck: HumanCheckWindow;
  browserDock: BrowserDockOverlay;
  browserView: BrowserViewClient;
  updater: UpdateService;
  describeRestartReadiness: () => RestartReadiness;
  describeStuckSetupRestartWork: () => string[];
  hostUpdateCoordinator: HostUpdateCoordinator;
  requestedUpdate: RequestedUpdate;
  idleRestart: IdleRestart;
  requiredUpdate: RequiredUpdate | null;
  setupFile: string;
  analyticsPreferences: AnalyticsPreferenceService;
  telemetry: TelemetrySwitch;
  updatePreferenceFile: string;
  approvalAutomation: ApprovalAutomation;
  agentAdminSettings: AgentAdminSettingsService;
  agentHostSettings: AgentHostSettingsService;
  agentDefaultsSettings: AgentDefaultsSettingsService;
  agentFolders: AgentFolders;
  channelFolders: ChannelFolders;
  agentInstructions: AgentInstructionsFiles;
  browserProfiles: BrowserProfileService;
  language: LanguageService;
  logoColor: LogoColorService;
  appearance: AppearanceService;
  interfaceSize: InterfaceSizeService;
  notificationPreference: NotificationPreferenceStore;
  busyMessageMode: BusyMessageModePreferenceStore;
  agentDefaults: AgentDefaultsPreferenceStore;
  agentMemoryLimit: AgentMemoryLimitSetting;
  memoryReview: MemoryReviewPreferenceStore;
  skillLearning: SkillLearningPreferenceStore;
  browsingMemory: BrowsingMemoryPreferenceStore;
  remoteChatContent: RemoteChatContentPreferenceStore;
  agentNotificationLevels: AgentNotificationLevelStore;
  notificationRules: NotificationRulesStore;
  sidebarPins: SidebarPinStore;
  agentAccess: AgentAccessStore;
  mcpAccess: McpAccessControl;
  openbotMcp: OpenBotMcpServer;
  serverAudit: ServerAuditStore;
  serverTimezone: ServerTimezonePreferenceStore;
  hostSignalHome: HostSignalHomeService;
  hostTurnLimits: HostTurnLimitsPreferenceStore;
  hostAgentLimit: HostAgentLimitSetting;
  serverPersonality: ServerPersonalityPreferenceStore;
  serverSharedInstructions: ServerSharedInstructionsPreferenceStore;
  promptCacheTtl: PromptCacheTtlPreferenceStore;
  claudeUserSetup: ClaudeUserSetupControl;
  cacheExpiryCompaction: CacheExpiryCompactionControl;
  backgroundCompaction: BackgroundCompactionControl;
  promptSuggestions: PromptSuggestionsControl;
  voiceAudio: VoiceAudioControl;
  mediaApprovalCredits: MediaApprovalCreditsControl;
  googleAppsUsage: GoogleAppsUsageControl;
  creditAsks: CreditAsksControl;
  contextCompactionSizes: ContextCompactionSizesControl;
  providerEnvironment: ProviderEnvironmentControl;
  modelVisibility: ModelVisibility;
  remoteSessionReuse: RemoteSessionReusePreferenceStore;
  externalLinkPreference: ExternalLinkPreferenceStore;
  externalLinks: ExternalLinkOpener;
  openLink: (url: string) => Promise<void>;
  remoteNetworkRoute: RemoteNetworkRoutePreferenceStore;
  remoteSessionCache: RemoteSessionCache;
  appBehavior: AppBehaviorService;
  workspaceRootPreference: WorkspaceRootPreferenceStore;
  agentInitialization: AgentInitializationGate<AgentLifecycleFailed>;
  sidebarLayout: SidebarLayoutStore;
  host: HostService;
  remoteDesktop: RemoteDesktopManager;
  remoteServers: RemoteServerManager;
  localServers: LocalServers | null;
  centralAuth: CentralAuthManager;
  accountLive: AccountLiveConnection;
  skills: SkillMarketplaceService;
  pluginCatalog: PluginCatalogService;
  hostedSites: HostedSiteDesktopService;
  billing: BillingDesktopService;
  referral: ReferralDesktopService;
  license: LicenseDesktopService;
  credits: CreditsDesktopService;
  hostedServers: HostedServerDesktopService;
  routineFeed: RoutineFeedServer;
  events: HostEventsService;
  eventsRuntime: HostEventsRuntime;
  webhookPrincipal: () => string | null;
  serverMode: ServerMode | null;
  customProviders: CustomProviderStore;
  customProviderChanges: CustomProviderChanges;
  customAgentChanges: CustomAgentChanges;
  acpRegistry: AcpRegistry;
  providerDetection: ProviderDetection;
  providerDetectionSettings: ProviderDetectionSettingsStore;
  marketplaceAgents: AgentMarketplaceService;
  agentTemplates: AgentTemplateService;
  agentImport: AgentImportService;
  hermesImport: HermesImportService;
  instanceTransfer: InstanceTransferService;
  voice: VoiceTranscriptionService;
  hostVoiceModel: HostVoiceModelService;
  speech: VoiceSpeechService;
  voiceServer: VoiceServerService;
  geminiLive: TeamApiGeminiLiveVoice;
  dynamicIsland: DynamicIslandWindowController;
  agentDock: AgentDockWindowController;
  screenAsk: ScreenAskWindowController;
  selectionSpeech: SelectionSpeech;
  hyprlandWorkAreas: HyprlandWorkAreas | null;
  agentTerminals: AgentTerminals;
  cuaDriver: CuaDriverRuntime;
  remoteComputerUse: RemoteComputerUse;
  computerUseHighlight: ComputerUseHighlightController;
  computerUsePermissionHelp: ComputerUsePermissionHelpWindowController;
  analytics: HostAnalytics;
  prewarmAgentDatabase: Effect.Effect<void>;
  trace: TraceFile;
  resourceMonitor: ResourceMonitor;
  startup: StartupTiming | null;
  machineAlerts: MachineAlertMonitor;
  teamStore: TeamStore;
  appliedAccount: CentralAuthState;
  centralAuthInitialization: Effect.Effect<CentralAuthState, RemoteWorkflowError>;
}

class LinkSessionEnded extends Error {
  readonly status = 404;

  constructor() {
    super(sourceText("error.mcp.linkUnavailable"));
  }
}

function emailPostFailure(code: EmailErrorCode): MessagingPostFailure {
  switch (code) {
    case "missing":
      return "gone";
    case "auth":
    case "app-password":
    case "oauth-only":
    case "network":
    case "tls":
      return "not-running";
    case "timeout":
      return "unknown";
    default:
      return "refused";
  }
}

function computerUseCapability(state: ComputerUseState): CapabilityState {
  if (state.status === "ready") return "ready";
  if (state.status === "permissions-required" || state.status === "restart-required") return "setup-required";
  return "unavailable";
}

interface MessagingServicesContext {
  language: LanguageService;
  workspaceData: string;
  teardown: TeardownRegistry;
  secretCipher: SecretStorageCipher;
  centralAuth: CentralAuthManager;
  accountSession: Pick<CentralAuthManager, "requestAuthorized">;
  service: AgentService;
  sidebarLayout: SidebarLayoutStore;
  readHostId: () => string | null;
  issueGitHubRoute: (hostId: string) => Effect.Effect<GitHubRouteIssue, RemoteWorkflowError>;
  openLink: (url: string) => Promise<void>;
}

function resolveSessionProxy(url: string): Effect.Effect<string> {
  return Effect.tryPromise(() => session.defaultSession.resolveProxy(url)).pipe(
    Effect.tapError(() =>
      Effect.sync(() => logger.warn("OpenBot could not read the proxy settings. It connects directly.")),
    ),
    Effect.orElseSucceed(() => "DIRECT"),
  );
}

async function createMessagingServices({
  language,
  workspaceData,
  teardown,
  secretCipher,
  centralAuth,
  accountSession,
  service,
  sidebarLayout,
  readHostId,
  issueGitHubRoute,
  openLink,
}: MessagingServicesContext): Promise<{ messaging: MessagingService; signalIngress: SignalIngress }> {
  const messagingCredentials = new MessagingCredentialStore(
    join(workspaceData, MESSAGING_CREDENTIAL_FILE),
    secretCipher,
  );
  const messagingCredentialLoadError = await Effect.runPromise(messagingCredentials.load());
  if (messagingCredentialLoadError)
    logger.warn(`OpenBot could not read all of the messaging token file (${messagingCredentialLoadError.name}).`);
  const signalIngress = new SignalIngress({
    hostId: readHostId,
    signedIn: () => {
      const hostId = readHostId();
      if (hostId && centralAuth.hostSiteCredential(hostId)) return true;
      try {
        centralAuth.getSignedInUser();
        return true;
      } catch {
        return false;
      }
    },
    issueTicket: (hostId) => centralAuth.issueRemoteHostTicket(hostId).pipe(toRemoteWorkflowError),
    issueSlackRoute: (hostId) => centralAuth.issueSlackRoute(hostId).pipe(toRemoteWorkflowError),
    issueDiscordRoute: (hostId) => centralAuth.issueDiscordRoute(hostId).pipe(toRemoteWorkflowError),
    issueWebhookRoute: (hostId) => centralAuth.issueWebhookRoute(hostId).pipe(toRemoteWorkflowError),
    issueTelegramRoute: (hostId) => centralAuth.issueTelegramRoute(hostId).pipe(toRemoteWorkflowError),
    issueIngressTickets: (hostId, routes, ingressHome) =>
      centralAuth.issueIngressTickets(hostId, routes, ingressHome).pipe(toRemoteWorkflowError),
    issueGitHubRoute,
    queueKey: () => loadIngressQueueKey(join(workspaceData, INGRESS_QUEUE_KEY_FILE), secretCipher),
    resolveProxy: resolveSessionProxy,
  });
  teardown.push(TEARDOWN_ORDER.signalIngress, "the Signal ingress socket", () =>
    Effect.runPromise(signalIngress.dispose()),
  );
  const developmentSlackCallbackPort = app.isPackaged ? 0 : Number(process.env.OPENBOT_DEV_SLACK_CALLBACK_PORT ?? 0);
  const whatsapp = new WhatsAppRuntime({
    root: join(workspaceData, "whatsapp"),
    createSocket: (config) => makeWASocket(config),
    makeSignalRepository: makeOpenBotSignalRepository,
  });
  const whatsappAgent = new WhatsAppAgentRuntime({
    origin: app.isPackaged ? undefined : process.env.OPENBOT_DEV_WHATSAPP_AGENT_API_URL || undefined,
  });
  const messaging = new MessagingService({
    locale: () => language.locale,
    threads: service.messaging,
    agents: {
      listAgents: () => service.listAgents(),
      respondToApproval: (input) => service.respondToApproval(input, { owner: false }),
      approvalExecutionThreadId: (requestId) => service.approvalExecutionThreadId(requestId),
      onEvent: (listener) => {
        service.on("event", listener);
        return () => service.off("event", listener);
      },
      createAgentProfile: (input) => service.createAgentProfile(input),
      createMemory: (input) => service.createMemory(input),
      ensureDeletable: (agentId) => service.ensureAgentDeletable(agentId),
      deleteAgent: (agentId) => service.deleteAgent(agentId),
      sidebarChatIds: () => service.sidebarChatIds(),
    },
    credentials: messagingCredentials,
    drivers: [
      slackDriver({ ingress: signalIngress }),
      discordDriver({ ingress: signalIngress }),
      telegramDriver({ ingress: signalIngress, history: service.messaging.history }),
      whatsAppDriver({ runtime: whatsapp }),
      whatsAppAgentDriver({ runtime: whatsappAgent }),
    ],
    downloadsRoot: join(workspaceData, "messaging-downloads"),
    statusPath: join(workspaceData, "openbot-messaging-status-v1.json"),
    ingress: signalIngress,
    whatsapp,
    whatsappAgent,
    sidebar: sidebarLayout,
    slackApp: {
      authorize: (input) =>
        Effect.suspend(() => {
          const hostId = readHostId();
          if (!hostId)
            return Effect.fail(
              new SlackConnectFailed({ cause: new Error(sourceText("error.messaging.relayUnavailable")) }),
            );
          return accountSession
            .requestAuthorized(
              "/v2/slack/authorize",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  hostId,
                  ...input,
                  ...(developmentSlackCallbackPort > 0
                    ? { returnUrl: `http://127.0.0.1:${developmentSlackCallbackPort}${SLACK_DEV_CALLBACK_PATH}` }
                    : {}),
                }),
              },
              (value) => requiredString(decodeRecord(value, "Slack sign-in"), "authorizeUrl"),
            )
            .pipe(toSlackConnectFailed);
        }),
      unlink: (workspaceId) =>
        Effect.suspend(() => {
          const hostId = readHostId();
          return hostId
            ? centralAuth.unlinkSlackWorkspace(hostId, workspaceId).pipe(toSlackConnectFailed)
            : Effect.void;
        }),
      openExternal: openLink,
    },
    discordApp: {
      authorize: (input) =>
        Effect.suspend(() => {
          const hostId = readHostId();
          if (!hostId)
            return Effect.fail(
              new DiscordConnectFailed({ cause: new Error(sourceText("error.messaging.discordRelayUnavailable")) }),
            );
          return accountSession
            .requestAuthorized(
              "/v2/discord/authorize",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ hostId, ...input }),
              },
              (value) => requiredString(decodeRecord(value, "Discord sign-in"), "authorizeUrl"),
            )
            .pipe(toDiscordConnectFailed);
        }),
      unlink: (guildId) =>
        Effect.suspend(() => {
          const hostId = readHostId();
          return hostId ? centralAuth.unlinkDiscordGuild(hostId, guildId).pipe(toDiscordConnectFailed) : Effect.void;
        }),
      openExternal: openLink,
    },
    telegramApp: {
      createLink: () =>
        Effect.suspend(() => {
          const hostId = readHostId();
          if (!hostId)
            return Effect.fail(
              new MessagingOperationFailed({
                cause: new Error(sourceText("error.messaging.telegramRelayUnavailable")),
              }),
            );
          return centralAuth.createTelegramLink(hostId).pipe(
            Effect.mapError(({ cause }) => {
              const notConfigured =
                cause instanceof Error && "code" in cause && cause.code === "telegram_not_configured";
              return new MessagingOperationFailed({
                cause: notConfigured ? new Error(sourceText("error.messaging.telegramServiceUnavailable")) : cause,
              });
            }),
          );
        }),
      unlink: (chatId) =>
        Effect.suspend(() => {
          const hostId = readHostId();
          return hostId
            ? centralAuth
                .unlinkTelegramChat(hostId, chatId)
                .pipe(Effect.mapError((error) => new MessagingOperationFailed({ cause: error.cause })))
            : Effect.void;
        }),
      openExternal: openLink,
    },
  });
  void runCauseEffect(messaging.start()).catch((error) =>
    logger.warn("Messaging connections did not start.", toLogValue(error)),
  );
  teardown.push(TEARDOWN_ORDER.messaging, "the messaging connections", () => Effect.runPromise(messaging.stop()));
  if (developmentSlackCallbackPort > 0) {
    const callback = await startSlackDevCallbackServer(developmentSlackCallbackPort, async (nonce, grant) => {
      const received = await runCauseEffect(messaging.completeSlackWorkspace(nonce, grant));
      if (received) app.focus({ steal: true });
      return received;
    });
    teardown.push(TEARDOWN_ORDER.signalIngress, "the Slack development callback", () => callback.close());
  }
  return { messaging, signalIngress };
}

export async function createApplicationServices({
  mainWindow,
  windows,
  appIconPath,
  appVariant,
  analyticsCaptureUrl,
  developmentRemoteRole,
  developmentTestClientEnabled,
  hostedServer,
  serverMode: serverModeEnvironment,
  hostingDeveloperKey,
  localServerChild,
  localServerControl,
  systemTimezone,
  previousUncleanExit,
  macHapticFeedback,
  teardown,
  forwardCentralAuth,
  forwardBrowserDisplayState,
  forwardProviderRuntimeStatus,
  forwardVoiceModelStatus,
  forwardVoiceStreamTranscript,
  forwardSpeechModelStatus,
  forwardVoiceServerSettings,
  forwardWorkflowNotice,
  forwardAccountCreditsChanged,
  prepareForUpdateInstall,
  restartAfterServerDeletion,
  quitting,
}: ApplicationServiceContext): Promise<ApplicationServices> {
  performance.mark("openbot:services.start");
  teardown.push(
    TEARDOWN_ORDER.providerLog,
    "the provider log",
    startProviderLog(join(app.getPath("userData"), "logs")),
  );
  teardown.push(TEARDOWN_ORDER.agentLog, "the agent log", startAgentLog(join(app.getPath("userData"), "logs")));
  teardown.push(TEARDOWN_ORDER.accountLog, "the account log", startAccountLog(join(app.getPath("userData"), "logs")));
  const externalLinkPreference = createExternalLinkPreferenceStore(
    join(app.getPath("userData"), EXTERNAL_LINK_PREFERENCE_FILE),
  );
  const externalLinks = new ExternalLinkOpener({
    preference: externalLinkPreference,
    platform: process.platform,
    openDefault: (url) => shell.openExternal(url),
    onFallback: (fallback) =>
      sendToRenderer(
        BrowserWindow.getFocusedWindow() ?? windows.getMainWindow(),
        IPC_ENDPOINTS.app.externalLinkFallback,
        fallback,
      ),
  });
  const openLink = (url: string) => runCauseEffect(externalLinks.open(url));
  let criticalActionTargets: { agents: AgentService; host: HostService; remoteServers: RemoteServerManager } | null =
    null;
  const windowKind = aboveAppsWindowKind(Boolean(hostedServer || serverModeEnvironment || localServerChild));
  const language = new LanguageService({
    path: join(app.getPath("userData"), LANGUAGE_PREFERENCE_FILE),
    systemLocale: app.getLocale(),
  });
  const pointerForwarding =
    windowKind === "tool" ? new PointerForwardingGate(() => screen.getCursorScreenPoint()) : null;
  const topmost = windowKind === "tool" ? new WindowsTopmostKeeper() : null;
  const hyprlandWorkAreas = windowKind === "x11" ? watchHyprlandWorkAreas(process.env) : null;
  if (hyprlandWorkAreas)
    teardown.push(TEARDOWN_ORDER.dynamicIsland, "the Hyprland work areas", () => hyprlandWorkAreas.dispose());
  const overlayScreen = hyprlandWorkAreas?.screen(screen) ?? screen;
  const dynamicIsland = new DynamicIslandWindowController({
    windowKind,
    preferencePath: join(app.getPath("userData"), DYNAMIC_ISLAND_PREFERENCE_FILE),
    ...(process.env.ELECTRON_RENDERER_URL
      ? { defaultPreference: { ...DEFAULT_DYNAMIC_ISLAND_PREFERENCE, enabled: false } }
      : {}),
    createWindow: createDynamicIslandWindow,
    loadWindow: (window, display) => loadDynamicIslandRenderer(window, display, appVariant),
    getDisplays: () => overlayScreen.getAllDisplays(),
    getPrimaryDisplay: () => overlayScreen.getPrimaryDisplay(),
    getMainWindow: windows.getMainWindow,
    getFocusedWindow: () => BrowserWindow.getFocusedWindow(),
    ensureMainWindow: windows.ensureMainWindow,
    presentMainWindow: showMainWindow,
    performHaptic: () => macHapticFeedback.performAlignment(),
    showContextMenu: (window) =>
      Menu.buildFromTemplate([
        {
          label: language.translate("menu.hideDynamicIsland"),
          click: () =>
            void runCauseEffect(
              dynamicIsland
                .hide()
                .pipe(
                  Effect.andThen(
                    setAboveAppsXWayland(app.getPath("userData"), "dynamic-island", false).pipe(Effect.ignore),
                  ),
                ),
            ).catch((error: unknown) => logger.warn("The Dynamic Island did not turn off.", toLogValue(error))),
        },
      ]).popup({ window }),
    pointerForwarding,
    topmost,
    performCriticalAction: (action) =>
      Effect.suspend(() => {
        if (!criticalActionTargets) {
          return Effect.fail(new DynamicIslandFailed({ cause: new Error(sourceText("error.app.notReady")) }));
        }
        const { agents, host, remoteServers } = criticalActionTargets;
        return performDynamicIslandCriticalAction(
          action,
          agents,
          remoteServers,
          { decodeVoid, decodeQueuedMessageReceipt },
          () => host.conversationSender(),
        ).pipe(toDynamicIslandFailed);
      }),
  });
  teardown.push(TEARDOWN_ORDER.dynamicIsland, "the Dynamic Island", () => dynamicIsland.destroy());
  const agentDock = new AgentDockWindowController({
    windowKind,
    createWindow: createAgentDockWindow,
    loadWindow: loadAgentDockRenderer,
    screen: overlayScreen,
    getMainWindow: windows.getMainWindow,
    ensureMainWindow: windows.ensureMainWindow,
    presentMainWindow: showMainWindow,
    pointerForwarding,
    topmost,
    sendMessage: (action) =>
      Effect.suspend(() => {
        if (!criticalActionTargets) {
          return Effect.fail(new AgentDockFailed({ cause: new Error(sourceText("error.app.notReady")) }));
        }
        const { agents, host, remoteServers } = criticalActionTargets;
        const files = action.attachmentDraftIds?.length ? { attachmentDraftIds: action.attachmentDraftIds } : null;
        if (action.type === "start-thread") {
          const input = {
            agentId: action.agentId,
            text: action.text,
            ...files,
            clientMessageId: action.clientMessageId,
          };
          const started =
            action.serverId === LOCAL_SERVER_ID
              ? agents.startTask(input, host.conversationSender()).pipe(toAgentDockFailed)
              : remoteServers
                  .request(
                    action.serverId,
                    files ? AGENT_THREAD_FILES_ROUTES.start : AGENT_TASKS_ROUTES.start,
                    decodeRemoteAgentTask,
                    { method: "POST", body: input },
                  )
                  .pipe(toAgentDockFailed);
          return started.pipe(
            Effect.flatMap((task) =>
              agentDock.performAction(0, {
                type: "open-thread",
                serverId: action.serverId,
                agentId: action.agentId,
                threadId: task.id,
                started: true,
              }),
            ),
          );
        }
        if (action.seat.kind === "channel") {
          const command: ChannelCommand = {
            type: "send",
            operationId: action.clientMessageId,
            channelId: action.seat.id,
            text: action.text,
            recipientAgentId: leadingAddress(action.text).mentions[0]?.id ?? null,
            replyToMessageId: null,
            attachmentDraftIds: action.attachmentDraftIds ?? [],
          };
          const sent =
            action.serverId === LOCAL_SERVER_ID
              ? agents.channels.command(command, host.channelActor()).pipe(Effect.asVoid)
              : remoteServers
                  .request(action.serverId, CHANNEL_ROUTES.command, decodeChannel, { method: "POST", body: command })
                  .pipe(Effect.asVoid);
          return sent.pipe(toAgentDockFailed);
        }
        if (action.taskId !== undefined) {
          const input = {
            agentId: action.seat.id,
            taskId: action.taskId,
            text: action.text,
            ...files,
            clientMessageId: action.clientMessageId,
          };
          const sent =
            action.serverId === LOCAL_SERVER_ID
              ? agents.sendMessage(input, host.conversationSender()).pipe(Effect.asVoid)
              : remoteServers
                  .request(
                    action.serverId,
                    files ? AGENT_THREAD_FILES_ROUTES.send : AGENT_TASKS_ROUTES.send,
                    decodeQueuedMessageReceipt,
                    { method: "POST", body: input },
                  )
                  .pipe(Effect.asVoid);
          return sent.pipe(toAgentDockFailed);
        }
        return performDynamicIslandCriticalAction(
          {
            type: "send-message",
            serverId: action.serverId,
            agentId: action.seat.id,
            text: action.text,
            ...files,
            clientMessageId: action.clientMessageId,
          },
          agents,
          remoteServers,
          { decodeVoid, decodeQueuedMessageReceipt },
          () => host.conversationSender(),
        ).pipe(toAgentDockFailed);
      }),
  });
  teardown.push(TEARDOWN_ORDER.agentDock, "the agent dock", () => agentDock.destroy());
  const screenCapturer = new ScreenCapturer({
    platform: process.platform,
    screenAccess: () => systemPreferences.getMediaAccessStatus("screen"),
    displays: () => screen.getAllDisplays(),
    primaryDisplayId: () => screen.getPrimaryDisplay().id,
    getSources: (options) => desktopCapturer.getSources(options),
    ...(process.platform === "darwin" && {
      displayImage: (display) => {
        const pixels = captureMacDisplay(display.id);
        return pixels && nativeImage.createFromBitmap(pixels.bgra, { width: pixels.width, height: pixels.height });
      },
    }),
    ...(process.platform === "linux" &&
      inWaylandSession() && {
        desktopScreenshot: () =>
          takePortalScreenshot(LINUX_DESKTOP_APP_ID).pipe(
            Effect.map((png) => nativeImage.createFromBuffer(Buffer.from(png))),
          ),
      }),
  });
  const desktopShortcuts = { shortcuts: globalShortcut, heldByAnotherApp: macHotkeyHeldByAnotherApp };
  const screenAsk = new ScreenAskWindowController({
    available: windowKind !== null && !hasSeparateAgentDisplay(process.platform),
    onShortcutRecording: (recording) => selectionSpeech.setShortcutSuspended(recording),
    screen,
    ...desktopShortcuts,
    captureDisplay: (displayId) => {
      computerUsePermissionHelp.closeScreenRecordingHelp();
      return screenCapturer.captureBitmap(displayId);
    },
    getMainWindow: windows.getMainWindow,
    presentMainWindow: showMainWindow,
    createWindow: createScreenAskWindow,
    loadWindow: loadScreenAskRenderer,
    showInDock: (target, displayId) => agentDock.showScreenChat(target, displayId),
    reportFailure(reason) {
      if (
        reason === "permission" &&
        process.platform === "darwin" &&
        systemPreferences.getMediaAccessStatus("screen") !== "granted"
      ) {
        void shell
          .openExternal(MAC_PERMISSION_URLS["screen-recording"])
          .then(() =>
            Effect.runPromise(
              computerUsePermissionHelp.show("screen-recording", screenAsk.accelerator ? "screen-ask" : undefined),
            ),
          )
          .catch((cause: unknown) => {
            logger.warn("Could not show the Screen Recording steps.", { cause: toLogValue(cause) });
            showScreenAskFailure(reason);
          });
        return;
      }
      showScreenAskFailure(reason);
    },
  });
  function showScreenAskFailure(reason: "permission" | "denied" | "capture" | "send"): void {
    const t = language.translate;
    const permission = reason === "permission";
    void dialog
      .showMessageBox({
        type: "warning",
        message: t(
          permission
            ? "agent.screenAsk.permission"
            : reason === "send"
              ? "chat.errorStatus.send"
              : reason === "denied"
                ? "error.agent.screenCaptureDenied"
                : "error.agent.screenCaptureFailed",
        ),
        ...(permission && {
          buttons: [t("settings.testNotification.openSettings"), t("common.cancel")],
          cancelId: 1,
        }),
      })
      .then(({ response }) => {
        if (permission && response === 0) return shell.openExternal(MAC_PERMISSION_URLS["screen-recording"]);
      })
      .catch(() => logger.warn("Could not show the screen capture help."));
  }
  teardown.push(TEARDOWN_ORDER.screenAsk, "screen selection", () => screenAsk.destroy());
  const centralAuth = createCentralAuthManager({
    companySignInBrowser: { open: (url) => shell.openExternal(url), language: () => language },
    confirmSessionAtStart: hostedServer !== null && hostedServer !== undefined,
  });
  teardown.push(TEARDOWN_ORDER.centralAuth, "the account runtime", () => Effect.runPromise(centralAuth.dispose()));
  centralAuth.on("changed", forwardCentralAuth);
  const humanCheck = new HumanCheckWindow({ parent: () => windows.getMainWindow(), locale: () => language.locale });
  const centralAuthInitialization = Effect.runSync(Effect.cached(centralAuth.initialize().pipe(toRemoteWorkflowError)));
  void Effect.runPromise(centralAuthInitialization).catch((error) =>
    logger.warn("The account did not initialize.", toLogValue(error)),
  );

  let profileRefreshActive = true;
  let profileRefreshing = false;
  let profileRefreshAgain = false;
  const refreshAccountProfile = async () => {
    if (!profileRefreshActive) return;
    if (profileRefreshing) {
      profileRefreshAgain = true;
      return;
    }
    profileRefreshing = true;
    try {
      do {
        profileRefreshAgain = false;
        await runCauseEffect(centralAuth.refreshProfile());
      } while (profileRefreshAgain && profileRefreshActive);
    } finally {
      profileRefreshing = false;
    }
  };
  let accountLive: AccountLiveConnection | null = null;
  const wakeAccountLive = () => accountLive?.wake();
  let profileTimer: ReturnType<typeof setTimeout> | null = null;
  const stopProfileTimer = () => {
    if (profileTimer !== null) clearTimeout(profileTimer);
    profileTimer = null;
  };
  const startProfileTimer = () => {
    stopProfileTimer();
    profileTimer = setTimeout(
      () => {
        profileTimer = null;
        void refreshAccountProfile();
        if (profileRefreshActive && mainWindow.isFocused()) startProfileTimer();
      },
      jitteredPollDelay(accountLive?.live ? ACCOUNT_LIVE_CHECK_INTERVAL_MS : REMOTE_ACCOUNT_CHECK_INTERVAL_MS),
    );
    profileTimer.unref();
  };
  if (mainWindow.isFocused()) startProfileTimer();
  mainWindow.on("focus", startProfileTimer);
  mainWindow.on("focus", wakeAccountLive);
  mainWindow.on("blur", stopProfileTimer);
  teardown.push(TEARDOWN_ORDER.updater, "account profile refresh", () => {
    profileRefreshActive = false;
    stopProfileTimer();
    mainWindow.removeListener("focus", startProfileTimer);
    mainWindow.removeListener("focus", wakeAccountLive);
    mainWindow.removeListener("blur", stopProfileTimer);
    centralAuth.stopProfileRefresh();
  });
  const agentDefaults = createAgentDefaultsPreferenceStore(
    join(app.getPath("userData"), AGENT_DEFAULTS_PREFERENCE_FILE),
  );
  await runCauseEffect(agentDefaults.load());
  const hostAgentLimitPreference = new HostAgentLimitPreferenceStore(
    join(app.getPath("userData"), HOST_AGENT_LIMIT_PREFERENCE_FILE),
  );
  await runCauseEffect(hostAgentLimitPreference.load());
  const workspaceRootPreference = new WorkspaceRootPreferenceStore(
    join(app.getPath("userData"), WORKSPACE_ROOT_PREFERENCE_FILE),
    join(homedir(), "OpenBot"),
  );
  await runCauseEffect(workspaceRootPreference.load());
  const configuredWorkspaceRoot = localServerChild?.agentRoot ?? workspaceRootPreference.savedRoot;
  const showsStartWindows = startWindowsShow(developmentRemoteRole, developmentTestClientEnabled);
  const usesDatabaseHostCheck = !takeSkippedDatabaseHostCheck(process.env, app.isPackaged);
  const defaultServer =
    hostedServer || serverModeEnvironment || localServerChild
      ? null
      : new DefaultServer({
          userData: app.getPath("userData"),
          home: homedir(),
          openbotRoot: configuredWorkspaceRoot,
          serverFiles: [
            SIDEBAR_LAYOUT_FILE,
            LIBRARY_FOLDERS_FILE,
            DASHBOARD_FILE,
            DASHBOARD_PAGES_FILE,
            DASHBOARD_PAGE_PUBLISH_FOLDER,
            CUSTOM_WIDGETS_FILE,
            CUSTOM_WIDGET_PICTURES_FOLDER,
            WORKFLOW_FOLDERS_FILE,
            SERVER_AUDIT_FILE,
            AGENT_ACCESS_FILE,
            ROUTINE_FEED_FILE,
            MESSAGING_CREDENTIAL_FILE,
            INGRESS_QUEUE_KEY_FILE,
            "whatsapp",
            "messaging-downloads",
            "openbot-messaging-status-v1.json",
          ],
          trash: (path) => shell.trashItem(path),
          warn: (cause) => logger.warn("Could not finish the default server file operation.", toLogValue(cause)),
        });
  if (defaultServer) await runCauseEffect(defaultServer.load());
  const defaultServerDeleted = defaultServer?.deleted ?? false;
  const workspaceData = defaultServerDeleted
    ? join(app.getPath("userData"), "desktop-client")
    : app.getPath("userData");
  workspaceRootPreference.activate(
    defaultServerDeleted ? join(workspaceData, "workspace") : configuredWorkspaceRoot,
    !defaultServerDeleted && !localServerChild,
  );
  const store = new AgentStore(
    workspaceData,
    homedir(),
    new OpenBotDatabase(workspaceData, (databasePath) =>
      showsStartWindows
        ? whileDatabaseCheckWindowShows(
            {
              locale: language.locale,
              translate: language.translate,
              iconPath: appIconPath,
              showWithoutFocus: windowsOpenInBackground(),
            },
            checkDatabaseIntegrityOffMainThread(databasePath, usesDatabaseHostCheck),
          )
        : checkDatabaseIntegrityOffMainThread(databasePath, usesDatabaseHostCheck),
    ),
    () => agentDefaults.get(),
    defaultServerDeleted ? join(workspaceData, "workspace") : configuredWorkspaceRoot,
    () => hostAgentLimitPreference.agentLimit(),
  );
  const hostAgentLimit = hostAgentLimitSetting(hostAgentLimitPreference, () => store.agentCount());
  performance.mark("openbot:services.pre-store");
  const databaseAtStartup = await Effect.runPromise(startupDatabaseState(store.database.path));
  await runCauseEffect(store.initialize());
  performance.mark("openbot:services.store");
  const closeDatabase = () => store.database.close();
  teardown.push(TEARDOWN_ORDER.database, "the database", closeDatabase, { afterAbandonedSteps: true });
  const managedSkills = new ManagedSkillService(
    app.isPackaged
      ? join(process.resourcesPath, "managed-skills", "openbot-site-hosting", "SKILL.md")
      : resolve(__dirname, "../../resources/managed-skills/openbot-site-hosting/SKILL.md"),
  );
  const skillCreator = new ManagedSkillService(
    app.isPackaged
      ? join(process.resourcesPath, "managed-skills", "openbot-skill-creator", "SKILL.md")
      : resolve(__dirname, "../../resources/managed-skills/openbot-skill-creator/SKILL.md"),
    undefined,
    undefined,
    SKILL_CREATOR_SKILL_SLUG,
  );
  const dataSkill = new ManagedSkillService(
    app.isPackaged
      ? join(process.resourcesPath, "managed-skills", "openbot-data", "SKILL.md")
      : resolve(__dirname, "../../resources/managed-skills/openbot-data/SKILL.md"),
    undefined,
    undefined,
    DATA_SKILL_SLUG,
  );
  await Effect.runPromise(
    Effect.all(
      [managedSkills, skillCreator, dataSkill].map((skill) => skill.syncAll(store.list())),
      {
        concurrency: "unbounded",
        discard: true,
      },
    ),
  );
  performance.mark("openbot:services.skills");
  const dashboardPages = new DashboardPagesStore(join(workspaceData, DASHBOARD_PAGES_FILE));
  const hostedSites = new HostedSiteDesktopService(
    centralAuth,
    () => {
      const hostId = teamStore.getIdentity()?.serverId;
      return hostId ? centralAuth.hostSiteCredential(hostId) : null;
    },
    (siteId) => dashboardPages.clearPublicationForSite(siteId),
  );
  const billing = new BillingDesktopService(centralAuth, openLink);
  const referral = new ReferralDesktopService(centralAuth, openLink);
  const license = new LicenseDesktopService(centralAuth, openLink);
  const credits = new CreditsDesktopService(centralAuth, openLink);
  const hostedServers = new HostedServerDesktopService(
    withHostingDeveloperKey(centralAuth, hostingDeveloperKey),
    openLink,
    Date.now,
    (serverId) => {
      if (!remoteServers.list().some((server) => server.id === serverId))
        void Effect.runPromise(remoteServers.invalidateDirectory());
    },
    (serverId, server) => remoteServers.hostedServerStarting(serverId, server),
    (expiresAt) => serverClaimWatch.add(expiresAt),
    () => {
      const state = centralAuth.getState();
      return state.status === "signed_in" ? state.user.id : null;
    },
  );
  const serverClaimWatch = watchServerClaims({
    serverIds: () =>
      remoteServers
        .list()
        .filter((server) => server.kind === "remote")
        .map((server) => server.id),
    refresh: () => remoteServers.requestDirectoryRefresh(),
  });
  const sidebarLayout = new SidebarLayoutStore(join(workspaceData, SIDEBAR_LAYOUT_FILE));
  await runCauseEffect(sidebarLayout.initialize());
  const libraryFolders = new LibraryFoldersStore(join(workspaceData, LIBRARY_FOLDERS_FILE));
  await runCauseEffect(libraryFolders.initialize());
  const dashboard = new DashboardStore(join(workspaceData, DASHBOARD_FILE));
  await runCauseEffect(dashboard.initialize());
  const dashboardRefresher = new DashboardRefresher({
    store: dashboard,
    context: (agentId) =>
      agentLaunchPath().pipe(
        Effect.orElseSucceed(() => null),
        Effect.map((path) => ({ cwd: store.get(agentId)?.workspacePath, env: dashboardCommandEnvironment(path) })),
      ),
  });
  const dashboardService = new DashboardService({ store: dashboard, refresher: dashboardRefresher });
  await runCauseEffect(dashboardPages.initialize());
  const customWidgets = new CustomWidgetStore(join(workspaceData, CUSTOM_WIDGETS_FILE));
  await runCauseEffect(customWidgets.initialize());
  const customWidgetRefresher = new CustomWidgetRefresher({
    store: customWidgets,
    context: (agentId) =>
      agentLaunchPath().pipe(
        Effect.orElseSucceed(() => null),
        Effect.map((path) => ({ cwd: store.get(agentId)?.workspacePath, env: dashboardCommandEnvironment(path) })),
      ),
  });
  customWidgets.bindRefresher((widgetId) => customWidgetRefresher.runNow(widgetId));
  const dashboardPagesService = new DashboardPagesService(dashboardPages);
  const dashboardPagePublisher = new DashboardPagePublisher({
    store: dashboardPages,
    sites: hostedSites,
    folder: join(workspaceData, DASHBOARD_PAGE_PUBLISH_FOLDER),
    apiOrigin: () => new URL(centralAuth.resolveApiUrl("/")).origin,
    signedIn: () => centralAuth.hasSession(),
    language,
  });
  dashboardPagesService.bindPublishing(dashboardPagePublisher);
  dashboardPagePublisher.start();
  centralAuth.on("changed", dashboardPagePublisher.resumeDeletes);
  teardown.push(TEARDOWN_ORDER.dashboardPagePublisher, "the Dashboard page publisher", () => {
    centralAuth.off("changed", dashboardPagePublisher.resumeDeletes);
    dashboardPagePublisher.stop();
    return Effect.runPromise(dashboardPagePublisher.whenIdle());
  });
  const workflowFolders = new WorkflowFoldersStore(join(workspaceData, WORKFLOW_FOLDERS_FILE));
  await runCauseEffect(workflowFolders.initialize());
  const mailbox = new MailboxStore(workspaceData, store.sharedRoot, store.database);
  await runCauseEffect(mailbox.initialize());
  configureApplicationProtocol();
  const developmentUrl = process.env.ELECTRON_RENDERER_URL;
  const teamWebRtcBridge = new TeamWebRtcBridge({
    developmentUrl: developmentUrl ?? null,
    iceTransportPolicy: developmentUrl && process.env.OPENBOT_DEV_ICE_TRANSPORT_POLICY === "relay" ? "relay" : "all",
  });
  teamWebRtcBridge.on("accountProfileChanged", refreshAccountProfile);
  teardown.push(TEARDOWN_ORDER.teamWebRtcBridge, "the team WebRTC bridge", () =>
    runCauseEffect(teamWebRtcBridge.stop()),
  );
  const browserEgress = new BrowserEgressHost(teamWebRtcBridge);
  teardown.push(TEARDOWN_ORDER.browserEgress, "the computer proxies of members", () => browserEgress.dispose());
  const clientBrowser = new ClientBrowserHub();
  teardown.push(TEARDOWN_ORDER.clientBrowser, "the shared Chrome tabs of members", () => clientBrowser.dispose());
  const clientComputer = new ClientComputerHub(
    undefined,
    (agentId) => computerUseHighlightAgent(store.get(agentId)).agent?.color ?? null,
  );
  teardown.push(TEARDOWN_ORDER.clientComputer, "the shared computers of members", () => clientComputer.dispose());
  const hostMemory =
    hostedServer || serverModeEnvironment
      ? new ServerMemory({
          hostedPlan: hostedServer !== null,
          onError: (message, error) => logger.warn(message, toLogValue(error)),
          onAgentProcessStopped: (stopped) =>
            logger.warn("Stopped a leftover agent process to free memory.", { ...stopped }),
        })
      : null;
  const agentRuntimeDirectory = app.isPackaged
    ? join(process.resourcesPath, "agent-runtime")
    : resolve(__dirname, "../../resources/agent-runtime");
  const cpuLimitModule = join(agentRuntimeDirectory, "cpu-limit.cjs");
  const certificateEnvironment: { SSL_CERT_FILE?: string } = await Effect.runPromise(
    agentCertificateEnvironment(join(app.getPath("userData"), AGENT_CERTIFICATES_FILE)).pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          logger.warn("Could not give the system root certificates to agent processes:", toLogValue(error));
          return {};
        }),
      ),
    ),
  );
  const serverEnvironment = {
    ...(hostMemory
      ? agentProcessEnvironment(existsSync(cpuLimitModule) ? cpuLimitModule : null)
      : { [AGENT_PROCESS_VARIABLE]: "1" }),
    ...certificateEnvironment,
  };
  if (hostMemory) {
    hostMemory.start();
    teardown.push(TEARDOWN_ORDER.serverMemory, "the server memory reading", () => Effect.runPromise(hostMemory.stop()));
  }
  const browserProfileStore = new BrowserProfileStore(store.database);
  const browserProxyStore = new BrowserProxyStore(store.database);
  const siteMemoryStore = new AgentMemoryStore(store.database);
  const browserProxyCipher = safeStorageCipher("error.app.secretStorageUnavailable");
  const browsingMemory = new BrowsingMemoryPreferenceStore(
    join(app.getPath("userData"), BROWSING_MEMORY_PREFERENCE_FILE),
  );
  await runCauseEffect(browsingMemory.load());
  const remoteChatContent = new RemoteChatContentPreferenceStore(
    join(app.getPath("userData"), REMOTE_CHAT_CONTENT_PREFERENCE_FILE),
  );
  await runCauseEffect(remoteChatContent.load());
  const userBrowsing = new UserBrowsingLog(join(app.getPath("userData"), USER_BROWSING_FILE));
  await Effect.runPromise(userBrowsing.load());
  browsingMemory.onChange(({ enabled }) => {
    if (!enabled) Effect.runFork(userBrowsing.clear());
  });
  let browserProxyStatusChanged = () => {};
  let agentBrowserProfiles: BrowserProfileService | null = null;
  let browserMemberName: (memberId: string) => string | null = () => null;
  let crmHandle: CrmHandle | null = null;
  let emailHandle: EmailService | null = null;
  const agentThreads = new AgentThreadStore(store.database);
  const agentMemoryOn = (agentId: string) => {
    const agent = store.get(agentId);
    return agent === undefined || agentOpenBotMemoryActive(agent);
  };
  const browser = new BrowserHost(mainWindow, store.downloadsRoot, join(app.getPath("userData"), BROWSER_STATE_FILE), {
    memoryLow: () => (hostMemory?.level() ?? "ok") !== "ok",
    memoryCritical: () => hostMemory?.level() === "critical",
    ...(hostMemory ? { tabLimit: () => hostMemory.browserTabLimit() } : { idleMemoryLow: desktopMemoryLow }),
    browserProfile: (agentId) => {
      const agent = store.get(agentId);
      return agent ? agentBrowserProfile(agent) : { kind: "shared" };
    },
    profileExists: (profileId) => browserProfileStore.get(profileId) !== undefined,
    agentChat: (threadId) => browserAgentChat(store, agentThreads, threadId),
    runningThreadIds: () => new Set(store.database.readRunningTurnIds().keys()),
    profileProxy: (profileId) => browserProxyConnection(browserProxyStore, browserProxyCipher, profileId),
    onProxyStatusChanged: () => browserProxyStatusChanged(),
    computerExit: (memberId) => browserEgress.exit(memberId),
    computerOnline: (memberId) => browserEgress.online(memberId),
    computerName: (memberId) => browserMemberName(memberId),
    quitShortcut: (input) => windows.handleQuitShortcut(mainWindow, input),
    pagePreload: join(__dirname, "../preload/browserPage.cjs"),
    serviceWorkerPreload: join(__dirname, "../preload/browserServiceWorker.cjs"),
    siteMemories: (agentId, hostname) =>
      agentMemoryOn(agentId)
        ? siteMemoryStore
            .forHost(agentId, hostname)
            .flatMap(({ id, site, text }) => (site ? [{ id, site, text: redactSecrets(text) }] : []))
        : [],
    userBrowsing: {
      enabled: () => browsingMemory.get().enabled,
      record: (agentId, step) => {
        if (agentMemoryOn(agentId)) Effect.runFork(userBrowsing.record(agentId, step));
      },
    },
    hideFromWindowSwitchers: hidePanelFromWindowSwitchers,
  });
  teardown.push(TEARDOWN_ORDER.browser, "the browser", () => runCauseEffect(browser.destroy()));
  await runCauseEffect(browser.restore(store.list().map((agent) => ({ id: agent.id, threadId: agent.threadId }))));
  performance.mark("openbot:services.browser");
  const browserPictureInPicture = new BrowserPictureInPicture({
    mainWindow,
    browser,
    preloadPath: join(__dirname, "../preload/index.cjs"),
    iconPath: appIconPath,
    ...(developmentUrl === undefined ? {} : { developmentUrl }),
    onEvent: (event) => {
      const window = windows.getMainWindow();
      if (!window || window.isDestroyed()) return;
      sendToRenderer(window, IPC_ENDPOINTS.browser.pictureInPictureEvent, event);
    },
  });
  teardown.push(TEARDOWN_ORDER.browserPictureInPicture, "picture in picture", () => browserPictureInPicture.destroy());
  const detachedBrowserWindow = new DetachedBrowserWindow({
    mainWindow,
    browser,
    preloadPath: join(__dirname, "../preload/index.cjs"),
    iconPath: appIconPath,
    title: () => language.translate("browser.panel.label"),
    ...(developmentUrl === undefined ? {} : { developmentUrl }),
    onEvent: (event) => {
      const window = windows.getMainWindow();
      if (!window || window.isDestroyed()) return;
      sendToRenderer(window, IPC_ENDPOINTS.browser.windowEvent, event);
    },
    onModel: (window, model) => {
      sendToRenderer(window, IPC_ENDPOINTS.browser.windowModel, model);
    },
  });
  teardown.push(TEARDOWN_ORDER.detachedBrowserWindow, "the browser window", () => detachedBrowserWindow.destroy());
  const localSignIn = new LocalSignInWindows();
  teardown.push(TEARDOWN_ORDER.localSignIn, "the local sign-in window", () => Effect.runPromise(localSignIn.discard()));
  const browserDock = new BrowserDockOverlay({
    mainWindow,
    preloadPath: join(__dirname, "../preload/index.cjs"),
    load: loadBrowserDockRenderer,
    forwardShortcut: (input) => windows.handleQuitShortcut(mainWindow, input) || browser.forwardDockShortcut(input),
  });
  browser.setMainPageListener((page) => browserDock.setPage(page));
  teardown.push(TEARDOWN_ORDER.browserDock, "the browser dock", () => {
    browser.setMainPageListener(null);
    browserDock.destroy();
  });
  browser.onChanged((tabs, activeTabId) => forwardBrowserDisplayState(LOCAL_SERVER_ID, { tabs, activeTabId }));
  const setupFile = join(app.getPath("userData"), SETUP_FILE);
  const analyticsPreferenceFile = join(app.getPath("userData"), ANALYTICS_PREFERENCE_FILE);
  const updatePreferenceFile = join(app.getPath("userData"), UPDATE_PREFERENCE_FILE);
  const routineHoldFile = join(app.getPath("userData"), ROUTINE_HOLD_FILE);
  const logoColor = new LogoColorService({ path: join(app.getPath("userData"), LOGO_COLOR_PREFERENCE_FILE) });
  const appearance = new AppearanceService({
    path: join(app.getPath("userData"), APPEARANCE_PREFERENCE_FILE),
    paletteDirectory: join(app.getPath("userData"), THEME_PALETTE_DIRECTORY),
    supportsTransparentWindow: process.platform === "darwin",
  });
  const interfaceSize = new InterfaceSizeService({
    path: join(app.getPath("userData"), INTERFACE_SIZE_PREFERENCE_FILE),
  });
  const notificationPreference = new NotificationPreferenceStore(
    join(app.getPath("userData"), NOTIFICATION_PREFERENCE_FILE),
  );
  const busyMessageMode = new BusyMessageModePreferenceStore(
    join(app.getPath("userData"), BUSY_MESSAGE_MODE_PREFERENCE_FILE),
  );
  const agentMemoryLimit = new AgentMemoryLimitPreferenceStore(
    join(app.getPath("userData"), AGENT_MEMORY_LIMIT_PREFERENCE_FILE),
  );
  const memoryReview = new MemoryReviewPreferenceStore(join(app.getPath("userData"), MEMORY_REVIEW_PREFERENCE_FILE));
  const agentNotificationLevels = new AgentNotificationLevelStore(
    join(app.getPath("userData"), AGENT_NOTIFICATION_LEVELS_FILE),
  );
  const notificationRules = new NotificationRulesStore(
    join(app.getPath("userData"), NOTIFICATION_RULES_FILE),
    agentNotificationLevels,
    (key) => {
      const serverId = teamStore.configured ? teamStore.getIdentity()?.serverId : undefined;
      const memberId = key === OWNER_NOTIFICATION_KEY ? teamStore.getOwnerMemberId() : key;
      if (!serverId || !memberId) return [];
      const existing = new Set(service.listAgents().map((agent) => agent.id));
      return otherMembersAgentIds(agentAccess.levels(serverId), memberId).filter((agentId) => existing.has(agentId));
    },
  );
  const sidebarPins = new SidebarPinStore(join(app.getPath("userData"), SIDEBAR_PINS_FILE));
  const skillLearning = new SkillLearningPreferenceStore(join(app.getPath("userData"), SKILL_LEARNING_PREFERENCE_FILE));
  const serverAudit = new ServerAuditStore(join(workspaceData, SERVER_AUDIT_FILE));
  const agentAccess = new AgentAccessStore(join(workspaceData, AGENT_ACCESS_FILE), {
    audit: (serverId, before, after, actor) =>
      serverAudit.recordAgentAccess(serverId, actor, before, after, () =>
        serverAuditNames(teamStore.configured ? teamStore.listMembers() : [], service.listAgents()),
      ),
  });
  const mcpServerOwners = new McpServerOwnersStore(join(app.getPath("userData"), MCP_SERVER_OWNERS_FILE));
  const mcpAccessStore = new McpAccessStore(join(app.getPath("userData"), MCP_ACCESS_FILE));
  const serverTimezone = new ServerTimezonePreferenceStore(
    join(app.getPath("userData"), SERVER_TIMEZONE_PREFERENCE_FILE),
    systemTimezone,
  );
  const hostSignalHome = new HostSignalHomeService({
    path: join(app.getPath("userData"), SIGNAL_HOME_PREFERENCE_FILE),
    fetch: (url, init) => net.fetch(url, { ...init, credentials: "omit", cache: "no-store" }),
    listHomes: () => {
      const hostId = teamStore.configured ? teamStore.getIdentity()?.serverId : undefined;
      return hostId && host.getStatus().apiOnline ? centralAuth.listRemoteSignalHomes(hostId) : Effect.succeed([]);
    },
    currentHome: () => host.signalHome(),
    followHome: () => host.followSignalHome(),
  });
  const hostTurnLimits = new HostTurnLimitsPreferenceStore(
    join(app.getPath("userData"), HOST_TURN_LIMITS_PREFERENCE_FILE),
    () => hostMemory?.turnLimit() ?? null,
  );
  const serverPersonality = new ServerPersonalityPreferenceStore(
    join(app.getPath("userData"), SERVER_PERSONALITY_PREFERENCE_FILE),
  );
  const serverSharedInstructions = new ServerSharedInstructionsPreferenceStore(
    join(app.getPath("userData"), SERVER_SHARED_INSTRUCTIONS_PREFERENCE_FILE),
  );
  const promptCacheTtl = new PromptCacheTtlPreferenceStore(
    join(app.getPath("userData"), PROMPT_CACHE_TTL_PREFERENCE_FILE),
  );
  const claudeUserSetup = createClaudeUserSetupPreferenceStore(
    join(app.getPath("userData"), CLAUDE_USER_SETUP_PREFERENCE_FILE),
  );
  const cacheExpiryCompaction = createCacheExpiryCompactionPreferenceStore(
    join(app.getPath("userData"), CACHE_EXPIRY_COMPACTION_PREFERENCE_FILE),
  );
  const backgroundCompaction = createBackgroundCompactionPreferenceStore(
    join(app.getPath("userData"), BACKGROUND_COMPACTION_PREFERENCE_FILE),
  );
  const promptSuggestions = createPromptSuggestionsPreferenceStore(
    join(app.getPath("userData"), PROMPT_SUGGESTIONS_PREFERENCE_FILE),
  );
  const voiceAudioPreference = createVoiceAudioPreferenceStore(
    join(app.getPath("userData"), VOICE_AUDIO_PREFERENCE_FILE),
  );
  const mediaApprovalCredits = createMediaApprovalCreditsPreferenceStore(
    join(app.getPath("userData"), MEDIA_APPROVAL_CREDITS_PREFERENCE_FILE),
  );
  const creditAsksMuted = createCreditAsksMutedStore(join(app.getPath("userData"), CREDIT_ASKS_MUTED_PREFERENCE_FILE));
  const googleAppsAllowance = new GoogleAppsAllowance({
    path: join(app.getPath("userData"), GOOGLE_APPS_USAGE_PREFERENCE_FILE),
    credits: googleAppsCreditsClient(
      () => ingressHostId(),
      (hostId, path, init, decoder) => centralAuth.requestAsHost(hostId, path, init, decoder),
    ),
  });
  const mediaApprovalCreditsSetting = mediaApprovalCreditsControl(mediaApprovalCredits, () =>
    service.recheckCreditsHolds(),
  );
  const creditAsks = creditAsksControl(mediaApprovalCreditsSetting, creditAsksMuted);
  const crmPreference = createCrmPreferenceStore(join(app.getPath("userData"), CRM_PREFERENCE_FILE));
  const claudeCompactWindow = createClaudeCompactWindowPreferenceStore(
    join(app.getPath("userData"), CLAUDE_COMPACT_WINDOW_PREFERENCE_FILE),
  );
  const contextCompactionSizes = createContextCompactionSizesPreferenceStore(
    join(app.getPath("userData"), CONTEXT_COMPACTION_SIZES_PREFERENCE_FILE),
  );
  const providerEnvironment = createProviderEnvironmentPreferenceStore(
    join(app.getPath("userData"), PROVIDER_ENVIRONMENT_PREFERENCE_FILE),
  );
  const remoteSessionReuse = createRemoteSessionReusePreferenceStore(
    join(app.getPath("userData"), REMOTE_SESSION_REUSE_PREFERENCE_FILE),
  );
  const remoteNetworkRoute = createRemoteNetworkRoutePreferenceStore(
    join(app.getPath("userData"), REMOTE_NETWORK_ROUTE_PREFERENCE_FILE),
  );
  const remoteControlPolicy = createRemoteControlPolicyStore(join(app.getPath("userData"), REMOTE_CONTROL_POLICY_FILE));
  const appBehavior = new AppBehaviorService({
    path: join(app.getPath("userData"), APP_BEHAVIOR_PREFERENCE_FILE),
    loginItem: createLoginItem({
      appVariant,
      server: Boolean(hostedServer || serverModeEnvironment || localServerChild),
    }),
    offersBackground: !hostedServer && !serverModeEnvironment && !localServerChild,
    menuBar: process.platform === "darwin",
    offersKeepAwake: process.platform !== "linux" && !hostedServer && !serverModeEnvironment && !localServerChild,
    offersQuitGuard: process.platform === "darwin" && !hostedServer && !serverModeEnvironment && !localServerChild,
    offersGpuChoice: process.platform === "win32" && !hostedServer && !serverModeEnvironment && !localServerChild,
    useGpuAtStart: windowsGpuChoiceAtStart,
  });
  const loadPreferences = Effect.all(
    [
      language.load(),
      logoColor.load(),
      interfaceSize.load(),
      notificationPreference.load(),
      busyMessageMode.load(),
      agentMemoryLimit.load(),
      agentNotificationLevels.load(),
      notificationRules.load(),
      sidebarPins.load(),
      memoryReview.load(),
      skillLearning.load(),
      serverAudit.load(),
      mcpServerOwners.load(),
      serverTimezone.load(),
      hostSignalHome.load(),
      hostTurnLimits.load(),
      serverPersonality.load(),
      serverSharedInstructions.load(),
      promptCacheTtl.load(),
      claudeUserSetup.load(),
      cacheExpiryCompaction.load(),
      backgroundCompaction.load(),
      promptSuggestions.load(),
      voiceAudioPreference.load(),
      mediaApprovalCredits.load(),
      googleAppsAllowance.load(),
      creditAsksMuted.load(),
      crmPreference.load(),
      claudeCompactWindow.load(),
      contextCompactionSizes.load(),
      providerEnvironment.load(),
      remoteSessionReuse.load(),
      externalLinkPreference.load(),
      remoteNetworkRoute.load(),
      remoteControlPolicy.load(),
      appBehavior.load(),
    ],
    { concurrency: "unbounded", discard: true },
  );
  const [setupState, palettesWatch, rolesLoaded, mcpAccessLoaded] = await Promise.all([
    runCauseEffect(readSetupState(setupFile)),
    runCauseEffect(appearance.load()).then(() => Effect.runPromise(appearance.followPalettes())),
    runCauseEffect(agentAccess.load()),
    runCauseEffect(mcpAccessStore.load()),
    runCauseEffect(loadPreferences),
  ]);
  createOpenBotLogger("main").info("Loaded the local profile.", {
    databaseAtStartup,
    setupCompleted: setupState.completed,
    hasAgents: store.agentCount() > 0,
    server: Boolean(hostedServer || serverModeEnvironment || localServerChild),
  });
  const analyticsPreference = await Effect.runPromise(
    readAnalyticsPreference(analyticsPreferenceFile, setupState.completed),
  );
  const telemetryPreference = await Effect.runPromise(
    readTelemetryPreference(join(app.getPath("userData"), TELEMETRY_PREFERENCE_FILE)),
  );
  const analyticsOnAtStart = analyticsPreference.enabled && !telemetryPreference.off;
  teardown.push(TEARDOWN_ORDER.themePalettes, "the theme palette watch", palettesWatch);
  if (!rolesLoaded)
    logger.warn("The roles file did not load. Members get no access to agents until an admin saves the roles.");
  if (!mcpAccessLoaded)
    logger.warn(
      "The MCP access file did not load. No agent or member gets an MCP server until an admin saves its access.",
    );
  void Effect.runPromise(appBehavior.refreshLoginItem()).catch((error) =>
    logger.warn("The login item did not refresh.", toLogValue(error)),
  );
  const remoteSessionCache = new RemoteSessionCache({
    path: join(app.getPath("userData"), REMOTE_SESSIONS_FILE),
    enabled: remoteSessionReuse.get().keepBetweenRuns,
    ...safeStorageCipher("error.app.macSecureStorageUnavailable"),
  });
  const forgetSignedOutSessions = (state: CentralAuthState) => {
    if (state.status === "signed_out") void Effect.runPromise(remoteSessionCache.clear());
  };
  forgetSignedOutSessions(centralAuth.getState());
  centralAuth.on("changed", forgetSignedOutSessions);
  const updatePreference = await runCauseEffect(readUpdatePreference(updatePreferenceFile));
  const approvalAutomationFile = join(app.getPath("userData"), APPROVAL_AUTOMATION_FILE);
  const approvalAutomation = new ApprovalAutomation({
    path: approvalAutomationFile,
    initial: await runCauseEffect(
      readApprovalAutomation(
        approvalAutomationFile,
        store.list().map((agent) => agent.id),
        [V2_APPROVAL_AUTOMATION_FILE, LEGACY_APPROVAL_AUTOMATION_FILE].map((file) =>
          join(app.getPath("userData"), file),
        ),
      ),
    ),
    knownAgentIds: () => store.list().map((agent) => agent.id),
  });
  const providerUse = new ProviderUseSettingsStore(join(app.getPath("userData"), "openbot-provider-use-v1.json"));
  const providerAccounts = new ProviderAccountStore(
    join(app.getPath("userData"), "openbot-provider-accounts-v1.json"),
    join(app.getPath("userData"), "provider-accounts"),
  );
  await Promise.all([runCauseEffect(providerUse.load()), runCauseEffect(providerAccounts.load())]);
  const providerRuntimesRoot =
    localServerChild?.runtimeRoot ??
    providerRuntimeRoot({
      appData: app.getPath("appData"),
      userDataOverride: app.commandLine.getSwitchValue("user-data-dir"),
    });
  const providerDownloads = join(app.getPath("userData"), "provider-runtimes", ".downloads");
  const hermesInstaller = new HermesInstaller({
    downloadRoot: providerDownloads,
    refreshProvider: () => service.refreshProvider("hermes"),
  });
  const processLauncher = process.platform === "win32" ? new ProcessLauncher() : null;
  if (processLauncher) {
    setWindowsProcessTreeLauncher(processLauncher.launch);
    teardown.push(TEARDOWN_ORDER.processLauncher, "the process launcher", () => processLauncher.dispose());
  }
  const providerRuntimes = new ProviderRuntimeManager({
    isProviderOn: (provider) => !providerUse.off().includes(provider),
    root: providerRuntimesRoot,
    downloadRoot: providerDownloads,
    hermesInstaller,
    ...(processLauncher ? { launchProcess: processLauncher.launch } : {}),
    updateRuntime: (runtime, install, signal, onWait) => {
      if (isManagedToolRuntime(runtime)) return install().pipe(Effect.asVoid);
      return service
        .updateProviderCli(
          runtime,
          () =>
            install().pipe(
              Effect.mapError(
                (error) => new AgentLifecycleFailed({ operation: "updateProviderCli.install", cause: error.cause }),
              ),
            ),
          signal,
          onWait,
        )
        .pipe(Effect.asVoid, toProviderRuntimeFailure);
    },
  });
  let updateCheckWait: Fiber.Fiber<void> | null = null;
  let modelReasoningWait: Fiber.Fiber<void> | null = null;
  teardown.push(TEARDOWN_ORDER.providerRuntimes, "the provider runtimes", () =>
    runCauseEffect(
      Effect.gen(function* () {
        if (updateCheckWait) yield* Fiber.interrupt(updateCheckWait);
        if (modelReasoningWait) yield* Fiber.interrupt(modelReasoningWait);
        yield* providerRuntimes.stop();
      }),
    ),
  );
  const secretCipher = safeStorageCipher("error.app.secretStorageUnavailable");
  const customProviders = new CustomProviderStore({
    path: join(app.getPath("userData"), CUSTOM_PROVIDERS_FILE),
    cipher: secretCipher,
  });
  const modelReasoning = createModelReasoningSupport(() => customProviders.configs());
  const customAgents = new CustomAgentStore({
    path: join(app.getPath("userData"), CUSTOM_AGENTS_FILE),
    cipher: secretCipher,
  });
  await Promise.all([
    runCauseEffect(providerRuntimes.initialize()),
    runCauseEffect(customProviders.load()),
    runCauseEffect(customAgents.load()),
  ]);
  const providerDetectionSettings = new ProviderDetectionSettingsStore(
    join(app.getPath("userData"), PROVIDER_DETECTION_SETTINGS_FILE),
  );
  performance.mark("openbot:services.preferences");
  await runCauseEffect(providerDetectionSettings.load());
  const modelReleaseCatalog = new ModelReleaseCatalog();
  const providerDetection = await Effect.runPromise(
    createProviderDetection({
      settings: providerDetectionSettings,
      customProviders,
      customAgents,
      catalog: modelReleaseCatalog,
    }),
  );
  teardown.push(TEARDOWN_ORDER.providerDetection, "model server discovery", () =>
    Effect.runPromise(providerDetection.close()),
  );
  const providerCredentials = new ProviderCredentialStore(
    join(app.getPath("userData"), PROVIDER_CREDENTIAL_FILE),
    secretCipher,
  );
  performance.mark("openbot:services.provider-detection");
  const credentialLoadError = await Effect.runPromise(providerCredentials.load());
  if (credentialLoadError) {
    logger.warn(`OpenBot could not read the provider key file (${credentialLoadError.name}). It was left unchanged.`);
  }
  const providerEnvironmentSetting = providerEnvironmentControl(providerEnvironment, providerCredentials, (provider) =>
    service.providerSpawnSettingsChanged(provider).pipe(
      Effect.catch((failure) =>
        Effect.sync(() =>
          logger.warn(`${provider} did not restart after its variables changed.`, toLogValue(failure.cause)),
        ),
      ),
      Effect.tap(() => Effect.sync(() => service.notifyProviderSettingsChanged())),
      Effect.asVoid,
    ),
  );
  const mcpOAuthStore = new McpOAuthStore(join(app.getPath("userData"), MCP_OAUTH_FILE), secretCipher);
  const mcpOAuthLoadError = await Effect.runPromise(mcpOAuthStore.load());
  if (mcpOAuthLoadError) {
    logger.warn(`OpenBot could not read the MCP sign-in file (${mcpOAuthLoadError.name}). It was left unchanged.`);
  }
  const mcpOAuthProxySettings = new McpOAuthProxySettingsFile(
    join(app.getPath("userData"), MCP_OAUTH_PROXY_FILE),
    secretCipher,
  );
  const mcpOAuthProxyLoadError = await Effect.runPromise(mcpOAuthProxySettings.load());
  if (mcpOAuthProxyLoadError) {
    logger.warn(
      `OpenBot could not read the MCP sign-in proxy file (${mcpOAuthProxyLoadError.name}). A new port is used.`,
    );
  }
  let mcpOAuthAuthority: McpOAuth | null = null;
  const mcpOAuthDeepLink = () =>
    (process.platform === "linux" || app.isPackaged) && app.isDefaultProtocolClient("openbot")
      ? MCP_OAUTH_REDIRECT_URL
      : undefined;
  const signInRelayClient = new SignInRelayClient({
    openExternal: openLink,
    language,
    deepLinkRedirectUrl: mcpOAuthDeepLink,
    ownListener: () =>
      mcpOAuthRedirect
        ? { port: Number(new URL(mcpOAuthRedirect.redirectUrl).port), paths: MCP_OAUTH_REDIRECT_PATHS }
        : null,
  });
  performance.mark("openbot:services.mcp-sign-in-file");
  const mcpOAuthRedirect = await startMcpOAuthRedirectServer({
    language,
    preferredPort: MCP_OAUTH_REDIRECT_PORT,
    deliver: (state, code, query) => {
      const elsewhere = mcpOAuthAuthority?.openedElsewhere(state) ?? false;
      const exchange = elsewhere ? null : (mcpOAuthAuthority?.grantExchange(state) ?? null);
      if (!mcpOAuthAuthority?.receiveAuthorizationCode(state, code))
        return signInRelayClient.deliver(state, query) ? "relayed" : false;
      if (elsewhere) return true;
      const current = windows.getMainWindow();
      if (current && !current.isDestroyed()) showMainWindow(current);
      return exchange ? Effect.runPromise(exchange) : true;
    },
    relayRefusal: (state, query) => {
      signInRelayClient.deliver(state, query);
    },
  }).catch((error: unknown) => {
    logger.warn(
      "OpenBot could not listen for MCP sign-ins on this machine, so the openbot:// link is used instead. Servers that refuse it cannot be signed in to:",
      toLogValue(error),
    );
    return null;
  });
  if (mcpOAuthRedirect) {
    teardown.push(TEARDOWN_ORDER.mcpOAuthRedirect, "the MCP sign-in listener", () => mcpOAuthRedirect.close());
  }
  const googleHostReady = (): boolean => {
    const hostId = ingressHostId();
    return hostId !== null && centralAuth.hostSiteCredential(hostId) !== null;
  };
  const googleHostLock = Semaphore.makeUnsafe(1);
  const setUpGoogleHost = Effect.fn("GoogleSignIn.setUpHost")(function* () {
    if (googleHostReady()) return;
    if (centralAuth.getState().status !== "signed_in")
      return yield* Effect.fail(new Error(sourceText("error.backend.googleSignInNeedsAccount")));
    yield* host
      .register()
      .pipe(
        Effect.catch((failure) =>
          Effect.sync(() =>
            logger.warn("This host could not be registered for the Google sign-in.", toLogValue(failure)),
          ),
        ),
      );
    if (!googleHostReady()) return yield* Effect.fail(new Error(sourceText("error.backend.googleSignInUnavailable")));
  });
  const mcpGoogleSignIn = googleSignIn({
    prepare: () => googleHostLock.withPermit(setUpGoogleHost()),
    ticket: async (signal) => {
      const hostId = ingressHostId();
      return hostId ? Effect.runPromise(centralAuth.issueRemoteHostTicket(hostId), { signal }) : null;
    },
  });
  mcpGoogleSignIn?.usage.useAppsMeter(googleAppsAllowance);
  const mcpMicrosoftSignIn = microsoftSignIn();
  const mcpOAuth = new McpOAuth({
    storage: mcpOAuthStore,
    openExternal: openLink,
    redirectUrl: mcpOAuthRedirect?.redirectUrl ?? MCP_OAUTH_REDIRECT_URL,
    deepLinkRedirectUrl: mcpOAuthDeepLink,
    logger: createOpenBotLogger("mcp-oauth"),
    ...(mcpGoogleSignIn ? { googleSignIn: mcpGoogleSignIn } : {}),
    ...(mcpMicrosoftSignIn ? { microsoftSignIn: mcpMicrosoftSignIn } : {}),
  });
  mcpOAuthAuthority = mcpOAuth;
  teardown.push(TEARDOWN_ORDER.mcpOAuth, "MCP token refresh", () => Effect.runPromise(mcpOAuth.close()));
  const githubConnector = new GitHubConnectorService({
    app: githubAppConfig(),
    store: new GitHubConnectorStore(join(app.getPath("userData"), GITHUB_CONNECTOR_FILE), secretCipher),
    toolDirectory: join(app.getPath("userData"), "provider-state", "github"),
    apiUrl: centralAuthApiUrl(),
    openExternal: openLink,
    fetch: sessionFetch,
  });
  await runCauseEffect(githubConnector.load());
  teardown.push(TEARDOWN_ORDER.githubConnector, "the GitHub connection", () =>
    runCauseEffect(githubConnector.dispose()),
  );
  const linkAccount = new LinkAccountService({
    store: new LinkAccountStore(join(app.getPath("userData"), LINK_ACCOUNT_FILE), secretCipher),
    openExternal: openLink,
  });
  await Effect.runPromise(linkAccount.load());
  teardown.push(TEARDOWN_ORDER.linkAccount, "the Link account", () => Effect.runPromise(linkAccount.dispose()));
  const nearHost: { serverId: () => string | null } = { serverId: () => null };
  const nearSigningPageOrigin = app.isPackaged
    ? NEAR_PASSKEY_WALLET_ORIGIN
    : nearPasskeyPageOrigin(process.env.OPENBOT_DEV_NEAR_SIGNING_ORIGIN || centralAuthApiUrl());
  const nearWallet = new NearWalletService({
    gateway: createNearIntentsGateway({
      auth: centralAuth,
      hostId: () => nearHost.serverId(),
      serverWallet: Boolean(hostedServer || serverModeEnvironment || localServerChild),
    }),
    store: new NearWalletStore(join(app.getPath("userData"), NEAR_WALLET_FILE), secretCipher),
    signing: new NearOwnerSigning({
      pageOrigin: nearSigningPageOrigin,
      openExternal: openLink,
      loopback: !app.isPackaged,
    }),
    baseUrl: app.isPackaged ? undefined : process.env.OPENBOT_DEV_NEAR_AGENT_API_URL || undefined,
  });
  await Effect.runPromise(nearWallet.load());
  centralAuth.on("changed", (state) => {
    if (state.status === "signed_in") void Effect.runPromise(nearWallet.refresh());
  });
  teardown.push(TEARDOWN_ORDER.nearWallet, "the NEAR wallet", () => Effect.runPromise(nearWallet.dispose()));
  const bitwardenCliTarget = runtimeTarget(process.platform, process.arch);
  const bitwardenDataDirectory = join(app.getPath("userData"), "provider-state", "bitwarden-host");
  const bitwardenConnector = new BitwardenConnectorService({
    ...(certificateEnvironment.SSL_CERT_FILE ? { systemCertificatesFile: certificateEnvironment.SSL_CERT_FILE } : {}),
    host: {
      store: new BitwardenConnectorStore(join(app.getPath("userData"), BITWARDEN_CONNECTOR_FILE), secretCipher),
      dataDirectory: bitwardenDataDirectory,
      installCli: bitwardenCliTarget
        ? (signal) =>
            managedBitwardenCli({
              directory: join(app.getPath("userData"), "provider-state", "bitwarden-cli"),
              dataDirectory: bitwardenDataDirectory,
              target: bitwardenCliTarget,
              signal,
            })
        : null,
    },
  });
  await runCauseEffect(bitwardenConnector.load());
  teardown.push(TEARDOWN_ORDER.bitwardenConnector, "the Bitwarden connection", async () => {
    await runCauseEffect(bitwardenConnector.dispose());
  });

  const vault = new VaultService({
    store: new VaultStore(join(app.getPath("userData"), VAULT_FILE), secretCipher),
    canPersist: secretCipher.canPersist,
  });
  await Effect.runPromise(vault.load());

  const onePasswordCliTarget = runtimeTarget(process.platform, process.arch);
  const restoreOnePasswordFetch = routeOnePasswordFetchThroughSession();
  const onePasswordConnector = new OnePasswordConnectorService({
    store: new OnePasswordConnectorStore(join(app.getPath("userData"), ONEPASSWORD_CONNECTOR_FILE), secretCipher),
    hostName: hostname(),
    appVersion: app.getVersion(),
    cliInstall: onePasswordCliTarget
      ? { directory: join(app.getPath("userData"), "provider-state", "1password-cli"), target: onePasswordCliTarget }
      : null,
    openExternal: openLink,
  });
  await runCauseEffect(onePasswordConnector.load());
  performance.mark("openbot:services.connectors");
  teardown.push(TEARDOWN_ORDER.onePasswordConnector, "the 1Password connection", () =>
    runCauseEffect(onePasswordConnector.dispose()).finally(restoreOnePasswordFetch),
  );
  const protonPassCliTarget = runtimeTarget(process.platform, process.arch);
  const passwordManagers = new PasswordManagersService([
    new ProtonPassDriver({
      store: new EncryptedRecordStore({
        path: join(app.getPath("userData"), PROTONPASS_CONNECTOR_FILE),
        cipher: secretCipher,
        decode: Schema.decodeUnknownSync(protonPassRecordSchema),
        unreadable: sourceText("error.connector.protonPassFileUnreadable"),
      }),
      dataDirectory: join(app.getPath("userData"), "provider-state", "protonpass-host"),
      hostName: hostname(),
      installCli: protonPassCliTarget
        ? (signal) =>
            managedProtonPassCli({
              directory: join(app.getPath("userData"), "provider-state", "protonpass-cli"),
              target: protonPassCliTarget,
              signal,
            })
        : null,
    }),
  ]);
  await runCauseEffect(passwordManagers.load());
  teardown.push(TEARDOWN_ORDER.passwordManagers, "the password managers", () =>
    runCauseEffect(passwordManagers.dispose()),
  );
  const statementTimings = new StatementTimings();
  const tables = new AgentTables({
    sharedRoot: store.sharedRoot,
    supervisor: new AgentDatabaseSupervisor({
      spawnHost: spawnAgentDatabaseHost,
      onStatementSettled: (durationMs, request) => {
        statementTimings.record(durationMs);
        perfTime(`agentdb.${request}`, durationMs);
      },
      onHostStartFailed: ({ reason, output, consecutiveFailures, retryAfterMs }) =>
        logger.warn(
          `The shared data process ${reason} (failed starts in a row: ${consecutiveFailures}, next start after ${retryAfterMs} ms).`,
          output.length > 0 ? `Its last output: ${output}` : "It wrote no output.",
        ),
    }),
  });
  const resolveCuaDriverExecutable = () => {
    const installDirectory = process.env.CUA_DRIVER_RS_INSTALL_DIR ?? process.env.CUA_DRIVER_BIN_DIR;
    const localAppDataDirectory = process.env.LOCALAPPDATA;
    return resolveCuaDriver({
      isPackaged: app.isPackaged,
      resourcesPath: process.resourcesPath,
      sourceRoot: resolve(__dirname, "../.."),
      platform: process.platform,
      architecture: process.arch,
      homeDirectory: homedir(),
      pathVariable: process.env.PATH ?? null,
      overrides: [process.env.OPENBOT_CUA_DRIVER_PATH, process.env.CUA_DRIVER_PATH],
      ...(installDirectory === undefined ? {} : { installDirectory }),
      ...(localAppDataDirectory === undefined ? {} : { localAppDataDirectory }),
      applicationsDirectory: "/Applications",
    });
  };
  const computerUseForegroundInput =
    process.platform === "linux" &&
    !cuaDriverDrivesWayland(process.platform) &&
    !hasSeparateAgentDisplay(process.platform);
  const agentsShareDisplay = !hasSeparateAgentDisplay(process.platform);
  const drawsComputerUseHighlight = agentsShareDisplay && (process.platform !== "linux" || x11OverlaysShow());
  const cuaDriverDrawsCursor =
    agentsShareDisplay &&
    !drawsComputerUseHighlight &&
    cuaDriverDrivesWayland(process.platform) &&
    isSupportedCuaDriverTarget(process.platform, process.arch) &&
    (await Effect.runPromise(waylandLayerShellAvailable(process.env)));
  const computerUseCursorShows = drawsComputerUseHighlight || cuaDriverDrawsCursor;
  const cuaDriver = new CuaDriverRuntime({
    actionTap: new CuaDriverActionTap(Date.now, undefined, compactScreenshot, computerUseForegroundInput),
    executable: await Effect.runPromise(resolveCuaDriverExecutable()),
    resolveExecutable: resolveCuaDriverExecutable,
    commandAlias: cuaDriverCommandAlias({
      platform: process.platform,
      isPackaged: app.isPackaged,
      appImagePath: process.env.APPIMAGE ?? null,
      userDataPath: app.getPath("userData"),
    }),
    endpoint: await runCauseEffect(
      resolveCuaDriverEndpoint({
        platform: process.platform,
        userDataPath: app.getPath("userData"),
        temporaryDirectory: tmpdir(),
        runtimeDirectory: process.env.XDG_RUNTIME_DIR ?? null,
      }),
    ),
    stateDirectory: join(app.getPath("userData"), "cua-driver-home"),
    supported: isSupportedCuaDriverTarget(process.platform, process.arch),
    hostBundleId: app.isPackaged ? PACKAGED_BUNDLE_IDENTIFIER : DEVELOPMENT_BUNDLE_IDENTIFIER,
    platform: process.platform,
    drawsCursor: cuaDriverDrawsCursor,
    onDiagnostic: (message) => {
      Effect.runFork(appendRemoteDiagnosticLog(join(app.getPath("userData"), "logs", "remote"), "cua-driver", message));
    },
    quitting,
  });
  teardown.push(TEARDOWN_ORDER.cuaDriver, "the Computer Use driver", () => runCauseEffect(cuaDriver.stop()));
  const remoteComputerUse = new RemoteComputerUse({
    listAddress: () => (cuaDriver.mcpServerForProviders() ? cuaDriver.tapAddress() : null),
    addressFor: (tapId) => cuaDriver.computerUseAddress(tapId),
    turnStarted: (tapId, threadId) => cuaDriver.agentTurnStarted(tapId, threadId),
    turnEnded: (tapId, threadId) => cuaDriver.agentTurnEnded(tapId, threadId),
    stopAgent: (tapId) => cuaDriver.stopAgentComputerUse(tapId),
    encodeImage: encodeComputerUseImage,
  });
  const computerUseHighlightLabel = (agentId: string): { agent?: ComputerUseHighlightAgent } => {
    const local = computerUseHighlightAgent(store.get(agentId));
    if (local.agent) return local;
    const remote = remoteComputerUse.label(agentId);
    return remote && isAvatarColor(remote.color) ? { agent: { name: remote.name, color: remote.color } } : {};
  };
  const computerUseDisplayAwake = new ComputerUseDisplayAwake({
    turnRunning: () => service.earliestRunningTurnStartedAt() !== null || remoteComputerUse.active(),
    hold: caffeinateDisplayHold((error) =>
      logger.warn("The Computer Use display hold did not start.", toLogValue(error)),
    ),
  });
  if (process.platform === "darwin") cuaDriver.onToolCall(() => computerUseDisplayAwake.noteToolCall());
  teardown.push(TEARDOWN_ORDER.cuaDriver, "the Computer Use display hold", () => computerUseDisplayAwake.release());
  const computerUseReads = new CuaDriverDaemonClient(() =>
    cuaDriver.mcpServerForProviders() ? cuaDriver.socketPath() : null,
  );
  const computerUseHighlight = new ComputerUseHighlightController({
    createWindow: createComputerUseHighlightWindow,
    loadWindow: loadComputerUseHighlightRenderer,
    place: sendComputerUseHighlightPlacement,
    displays: computerUseDisplays,
    idle: () => service.earliestRunningTurnStartedAt() === null && !remoteComputerUse.active(),
    readTargets: (previous) =>
      Effect.gen(function* () {
        if (!cuaDriver.mcpServerForProviders()) return [];
        const turnStartedAt = service.earliestRunningTurnStartedAt();
        if (turnStartedAt === null && !remoteComputerUse.active()) return [];
        const sessions = cuaDriver.computerUseSessions();
        if (sessions.length > 0) {
          const windows = yield* computerUseReads.listWindows();
          return chooseTargets({
            windows,
            sessions,
            ownPid: process.pid,
            ownCoveringWindowIds: computerUseCoveringWindowIds(),
            previous,
            toDesktop: computerUseDesktopRect,
            now: Date.now(),
          }).map(({ agentId, target, pointer }) => ({
            id: agentId,
            target,
            cursor: pointer ? computerUseDesktopPoint(pointer) : null,
            ...computerUseHighlightLabel(agentId),
          }));
        }
        if (turnStartedAt === null) return [];
        const session = liveSession(yield* computerUseReads.sessions(), (Date.now() - turnStartedAt) / 1000);
        if (!session) return [];
        const windows = yield* computerUseReads.listWindows();
        const target = chooseTarget({
          windows,
          session,
          action: cuaDriver.lastAction(COMPUTER_USE_ACTION_MAX_AGE_MS),
          ownPid: process.pid,
          ownCoveringWindowIds: computerUseCoveringWindowIds(),
          previous: previous.get(SHARED_COMPUTER_USE_HIGHLIGHT_ID) ?? null,
          pointer: cuaDriver.lastPointer(COMPUTER_USE_ACTION_MAX_AGE_MS),
          toDesktop: computerUseDesktopRect,
        });
        if (!target) return [];
        const pointer = cuaDriver.lastPointer(COMPUTER_USE_CURSOR_MAX_AGE_MS);
        const point = pointer ? pointerOnDesktop(pointer, windows) : null;
        return [
          { id: SHARED_COMPUTER_USE_HIGHLIGHT_ID, target, cursor: point ? computerUseDesktopPoint(point) : null },
        ];
      }),
  });
  teardown.push(TEARDOWN_ORDER.computerUseHighlight, "the Computer Use highlight", async () => {
    computerUseHighlight.destroy();
    await Effect.runPromise(computerUseReads.close());
  });
  const computerUsePermissionHelp = new ComputerUsePermissionHelpWindowController({
    createWindow: () => createComputerUsePermissionHelpWindow(language.translate),
    startGuide: startPermissionGuide,
    loadWindow: loadComputerUsePermissionHelpRenderer,
    bundlePath: () => applicationBundlePath(app.getPath("exe"), process.platform),
    bundleIcon: async (path) => {
      const resources = join(path, "Contents", "Resources");
      const names: string[] = await readdir(resources).catch(() => []);
      const iconName = applicationIconName(path, names);
      const icon = iconName ? nativeImage.createFromPath(join(resources, iconName)) : nativeImage.createEmpty();
      return (icon.isEmpty() ? nativeImage.createFromPath(appIconPath) : icon).resize({ width: 144, height: 144 });
    },
    revealPath: (path) => shell.showItemInFolder(path),
  });
  teardown.push(TEARDOWN_ORDER.computerUsePermissionHelp, "the Computer Use permission help", () => {
    computerUsePermissionHelp.close();
  });
  const providerTempDirectory = join(app.getPath("userData"), "provider-temp");
  performance.mark("openbot:services.computer-use");
  if (process.platform === "win32") await Effect.runPromise(sweepProviderTemp(providerTempDirectory));
  const agentApiKeys = new AgentApiKeys(join(workspaceData, "agent-api-keys"), vault.items);
  await Effect.runPromise(agentApiKeys.registerSaved());
  await Effect.runPromise(agentApiKeys.syncVault().pipe(Effect.ignore));
  let workflowTriggers: WorkflowTriggers | null = null;
  const pluginCatalog = new PluginCatalogService({
    bundled: [
      ...(await Effect.runPromise(
        loadCatalogPluginServers(
          app.isPackaged
            ? join(process.resourcesPath, "plugin-catalog")
            : resolve(__dirname, "../../resources/plugin-catalog"),
        ),
      )),
      ...catalogPluginServersOf(OUTLOOK_MCP_PLUGINS),
    ],
    resolveApiUrl: (path) => centralAuth.resolveApiUrl(path),
  });
  const pluginCatalogRefresh = Effect.runFork(pluginCatalog.refreshLoop());
  teardown.push(TEARDOWN_ORDER.pluginCatalog, "the plugin catalog refresh", () =>
    Effect.runPromise(Fiber.interrupt(pluginCatalogRefresh)),
  );
  providerRuntimes.setCatalogNpxApps(
    (config) =>
      config.transport === "stdio" &&
      config.command === "npx" &&
      catalogPluginSlug(config, pluginCatalog.servers(), homedir()) !== null,
  );
  const workflowStore = new WorkflowStore({
    database: store.database,
    nextDueAt: workflowScheduleDueAt(() => serverTimezone.effective()),
  });
  const workflowRuns = new WorkflowRunStore({ database: store.database });
  const userData = app.getPath("userData");
  const storageSources = {
    libraryFiles: () => new Set(Object.keys(libraryFolders.getSnapshot().placement)),
    roots: {
      database: store.database.path,
      downloads: store.downloadsRoot,
      caches: ["remote-attachments", "remote-shared-files", "remote-workspace-files"].map((name) =>
        join(userData, name),
      ),
      logs: [
        join(userData, "logs", "remote"),
        join(userData, "logs", "update"),
        join(userData, "logs", "providers"),
        join(userData, "logs", "agents"),
        join(userData, "logs", "main"),
      ],
      runtimes: providerRuntimesRoot,
      data: userData,
    },
    database: () => store.database.connection,
    mailbox,
    agents: () => service.listAgents(),
    channelFiles: (channelId: string) =>
      service.channels.store.exists(channelId)
        ? service.channels.store.messages(channelId).flatMap((entry) =>
            (entry.message.attachments ?? []).map((attachment) => ({
              attachmentId: attachment.id,
              messageId: entry.id,
            })),
          )
        : null,
    ...(hostedServer ? { userFiles: new UserFilesBytes(userData, homedir()) } : {}),
    workflowFiles: () =>
      workflowFileOwners({
        outputs: () => workflowRuns.mediaOutputs(),
        workflows: () => workflowStore.list(),
        folders: (workflowIds) => workflowFolders.getSnapshot({ workflowIds }),
      }),
  };
  const storageUsage = new StorageUsageService(new StorageUsageScanner(storageSources), storageSources);
  teardown.push(TEARDOWN_ORDER.storageUsage, "storage scans", () => Effect.runPromise(storageUsage.dispose()));
  const libraryFoldersService = new LibraryFoldersService({
    store: libraryFolders,
    storage: storageUsage,
    agents: () => service.listAgents(),
  });
  let hostedStorageGb: number | null = null;
  const conversationSearch = await Effect.runPromise(
    createConversationSearch({
      database: store.database,
      workerPath: join(__dirname, "conversation-search-worker.js"),
    }),
  );
  teardown.push(TEARDOWN_ORDER.conversationSearch, "the conversation search worker", () =>
    Effect.runPromise(conversationSearch.close()),
  );
  const geminiLiveKeys = new VoiceApiKeyStore({
    path: join(app.getPath("userData"), "gemini-live-key.json"),
    cipher: secretCipher,
  });
  await runCauseEffect(geminiLiveKeys.load());
  const meetModels =
    !app.isPackaged && process.env.OPENBOT_DEV_MEET === "1"
      ? createMeetModels(
          join(app.getPath("userData"), "meet-model.json"),
          () => voice,
          () => voiceServer,
        )
      : undefined;
  if (meetModels) await runCauseEffect(meetModels.load());
  const service: AgentService = new AgentService({
    ...(meetModels
      ? {
          meet: {
            browser,
            models: meetModels,
            transcribe: (pcm, modelId) => transcribeMeet(voice, voiceServer, pcm, modelId),
          },
        }
      : {}),
    store,
    mailbox,
    browser,
    usageReportWorkerPath: join(__dirname, "usage-report-worker.js"),
    conversationSearch,
    finishCheck: true,
    cacheExpiryCompaction: () => cacheExpiryCompaction.get().enabled,
    backgroundCompaction: () => backgroundCompaction.get().enabled,
    promptSuggestions: () => promptSuggestions.get().enabled,
    contextCompactionSize: (provider) => openBotContextCompactionSize(contextCompactionSizes, provider),
    mediaApprovalCredits: () => mediaApprovalCredits.get(),
    creditAsks,
    visualPreview: new ChatVisualPreviewer(),
    remoteChatContent: () => remoteChatContent.get().enabled,
    avatarDecoder: (bytes) => !nativeImage.createFromBuffer(Buffer.from(bytes)).isEmpty(),
    setCommitCoAuthor: (enabled) => agentDefaultsSettings.update({ commitCoAuthor: enabled }),
    clearPictureBackground: (bytes) => {
      const picture = nativeImage.createFromBuffer(Buffer.from(bytes));
      if (picture.isEmpty()) return null;
      const size = picture.getSize();
      const pixels = picture.toBitmap();
      if (!clearFlatBackground(pixels, size.width, size.height)) return null;
      return nativeImage.createFromBitmap(pixels, size).toPNG();
    },
    fitImage: fitImageForAgent,
    videoReader: new VideoReader({
      runtimeDirectory: join(app.getPath("userData"), "runtimes", "yt-dlp"),
      target: runtimeTarget(process.platform, process.arch),
      transcribe: (audio) => {
        if (voiceServer.dictates()) return voiceServer.transcribe(audio, voice.getSettings().language);
        return voice.getModelStatus().pipe(
          Effect.flatMap((status) =>
            status.phase === "ready" && (isLocalVoiceModelId(status.modelId) || isGroqVoiceModelId(status.modelId))
              ? voice.transcribe(audio)
              : Effect.fail(
                  new VoiceOperationError({
                    cause: new Error(
                      sourceText(
                        hostedServer || serverModeEnvironment || localServerChild
                          ? "error.voice.videoModelMissingServer"
                          : "error.voice.videoModelMissing",
                      ),
                    ),
                  }),
                ),
          ),
        );
      },
    }),
    feedbackFacts: feedbackFacts(
      hostedServer ? "Hosted server" : serverModeEnvironment || localServerChild ? "Server" : "Desktop app",
    ),
    feedback: feedbackSender(centralAuth),
    creditMedia: createCreditMediaGateway({
      auth: centralAuth,
      hostId: () => teamStore.getIdentity()?.serverId ?? null,
      serverWallet: Boolean(hostedServer || serverModeEnvironment || localServerChild),
    }),
    serverClaims: {
      signedIn: () => centralAuth.getState().status === "signed_in",
      signInFromTerminal: Boolean(serverModeEnvironment) && !hostedServer,
      create: () => hostedServers.createServerClaim().pipe(toToolOperationFailed),
    },
    marketplaceAppServer: (appId) => {
      const listed = pluginCatalog.servers().filter((server) => server.slug === appId);
      const [server] = listed;
      if (!server || listed.length !== 1) return null;
      const config = service.listMcpServers().find((saved) => catalogPluginSlug(saved, listed, homedir()) === appId);
      return config ? { config, setupSteps: server.setupSteps } : null;
    },
    listedMarketplaceApps: () => pluginCatalog.slugs(),
    passwordManagerConnected: (manager) => {
      if (manager === "onepassword") return onePasswordConnector.connected();
      if (manager === "bitwarden") return bitwardenConnector.connected();
      return passwordManagers.list().some((status) => status.manager === manager && status.state === "connected");
    },
    mcpAgentAccess: (mcpServerId, agentId) => mcpAccessStore.allowsAgent(mcpServerId, agentId),
    hiddenModels: (provider) => modelVisibility.hiddenIn(provider),
    sendsVoiceAudio: (provider) => voiceAudioPreference.get().providers.includes(provider),
    prepareMcpTest: (config) =>
      prepareToolRuntimeForTest(config, {
        startToolRuntimes: () => {
          Effect.runFork(providerRuntimes.ensureToolRuntimes());
        },
        ensureToolRuntimesReady: () => providerRuntimes.ensureToolRuntimesReady(),
        toolRuntimes: () => providerRuntimes.mcpToolRuntimes(),
      }),
    screenCapture: hasSeparateAgentDisplay(process.platform) ? null : screenCapturer,
    hostMemory,
    hostTurnLimits,
    hostedStorageGb: () => hostedStorageGb,
    agentCursorDrawn: computerUseCursorShows,
    computerUseOnWayland: agentsShareDisplay && cuaDriverDrivesWayland(process.platform),
    computerUseInputRefused: () => agentsShareDisplay && cuaDriver.waylandInputRefused(),
    computerUseForegroundInput,
    computerUseMissingPermissions: () => cuaDriver.missingPermissions(),
    requestTimeoutMs: 30_000,
    offProviders: providerUse.off(),
    providerAccounts,
    saveProviderUse: (provider, on) =>
      providerUse.set(provider, on).pipe(
        Effect.tap(() => providerRuntimes.providerUseChanged()),
        Effect.mapError((error) => new AgentLifecycleFailed({ operation: "saveProviderUse", cause: error.cause })),
      ),
    installedCliProviders: providerUse.installed(),
    saveInstalledCliChoice: (provider, installed) =>
      isManagedRuntimeProvider(provider)
        ? providerUse
            .setInstalled(provider, installed)
            .pipe(
              Effect.mapError(
                (error) => new AgentLifecycleFailed({ operation: "saveInstalledCliChoice", cause: error.cause }),
              ),
            )
        : Effect.void,
    preferredProvider: setupState.preferredProvider ?? "codex",
    bundledExecutables: providerRuntimes.bundledExecutables(),
    prepareAgentWorkspace: (agent) =>
      Effect.gen(function* () {
        yield* managedSkills.syncAgent(agent);
        yield* skillCreator.syncAgent(agent);
        yield* dataSkill.syncAgent(agent);
      }),
    hostedSites: {
      list: () => hostedSites.list().pipe(toHostedSiteOperationFailed),
      publish: (input, roots) => hostedSites.publish(input, roots).pipe(toHostedSiteOperationFailed),
      replace: (input, roots) => hostedSites.replace(input, roots).pipe(toHostedSiteOperationFailed),
      delete: (siteId) => hostedSites.delete(siteId).pipe(toHostedSiteOperationFailed),
    },
    sidebarLayout,
    libraryFolders: libraryFoldersService.forAgents(),
    dashboard: dashboardService.forAgents(),
    dashboardPages: dashboardPagesService.forAgents(),
    customWidgets,
    preferredModel: setupState.preferredModel,
    developmentDefaults: appVariant === "dev",
    credentials: {
      apiKey: (provider) => providerCredentials.get(provider),
      accountKeys: {
        get: (provider, accountId) => providerCredentials.accountKey(provider, accountId),
        set: (provider, accountId, key) => providerCredentials.setAccountKey(provider, accountId, key),
      },
      promptCacheTtl: () => promptCacheTtl.get().ttl,
      claudeUserSetup: () => claudeUserSetup.get().enabled,
      promptSuggestions: () => promptSuggestions.get().enabled,
      claudeCompactWindow: () => claudeCompactWindow.get().tokens,
      providerEnvironment: (provider) => providerEnvironmentSetting.resolve(provider),
      customProviders: () => modelReasoning.configs(),
      customAgents: () => customAgents.configs(),
      mcpServers: () => service.enabledMcpServers(),
      mcpToolRuntimes: () => providerRuntimes.mcpToolRuntimes(),
      mcpOAuth,
      mcpOAuthProxySettings,
      appVersion: app.getVersion(),
      agentRuntimeDirectory,
      providerStateDirectory: join(app.getPath("userData"), "provider-state"),
      ...(process.platform === "win32" ? { providerTempDirectory } : {}),
      ...(processLauncher ? { launchProcess: processLauncher.launch } : {}),
      serverEnvironment,
      agentEnvironment: (inherited, gitConfig) => ({
        ...agentDisplayEnvironment(process.platform),
        ...githubConnector.agentEnvironment(inherited, gitConfig),
      }),
    },
    computerUseMcpServer: (agentId) => cuaDriver.mcpServerForProviders(agentId),
    stopComputerUse: (agentId) => cuaDriver.stopAgentComputerUse(agentId),
    githubConnector: {
      mcpServer: () => githubConnector.mcpServer(),
      mcpAuthorization: () => githubConnector.mcpAuthorization().pipe(toMcpGatewayFailed),
    },
    passwordVault: passwordVaultRouter([
      { prefix: "", name: PASSWORD_MANAGER_BRANDS.onepassword, vault: onePasswordConnector },
      { prefix: "bitwarden:", name: PASSWORD_MANAGER_BRANDS.bitwarden, vault: bitwardenConnector },
      ...passwordManagers.routes(),
      { prefix: "openbot:", name: "the OpenBot Vault", vault: vault.logins },
    ]),
    vaultItems: vault.items,
    linkWallet: linkAccount,
    nearWallet,
    agentApiKeys,
    localSkillTools: () => localSkillTools(skills),
    browserProfiles: () => agentBrowserProfiles,
    agentFolders: () => agentFolders,
    clientBrowser,
    clientComputer,
    crm: () => crmHandle,
    email: () => emailHandle,
    emailLinks: () => {
      const serverId = teamStore.getIdentity()?.serverId;
      return serverId ? { serverId, webOrigin: emailLinkWebOrigin(new URL(centralAuthApiUrl()).origin) } : null;
    },
    crmAgentVisibleToMembers: (agentId) => host.agentVisibleToMembers(agentId),
    personCanAdminister: (personId) => host.personCanAdminister(personId),
    mcpServerOwners: {
      added: (mcpServerId, personId) =>
        mcpSignInSharedWithOthers(service.listMcpServers(), mcpServerId, (id) => mcpServerOwners.addedBy(id, personId))
          ? Effect.void
          : mcpServerOwners.add(mcpServerId, personId),
      removed: (mcpServerId) =>
        mcpServerOwners.remove(mcpServerId).pipe(Effect.andThen(mcpAccessStore.remove(mcpServerId))),
    },
    reviewSkills: (agentId) => skills.listInstalledForChatTags(agentId),
    geminiLiveKey: () => geminiLiveKeys.get(),
    geminiLiveFetch: (input, init) => net.fetch(input, init),
    reviewSkillsFull: (agentId) =>
      skills.lockedSkillIds(agentId).pipe(Effect.map((ids) => ids.length >= INPUT_LIMITS.agentSkills)),
    routineFlowTools: () => routineFlowRuntime,
    workflowTools: () => workflowRuntime,
    webhookRoutines: () => agentWebhookRoutineWriter(events),
    approvalAutomation,
    busyMessageMode: () => busyMessageMode.get().mode,
    agentMemoryLimit: () => agentMemoryLimit.get().limit,
    memoryReviewInterval: () => memoryReview.get().interval,
    skillLearning: () => skillLearning.get().mode,
    userBrowsing: {
      pending: (agentId) => (browsingMemory.get().enabled ? userBrowsing.pending(agentId) : Effect.succeed([])),
      reviewed: (agentId, through) => userBrowsing.reviewed(agentId, through),
      forgetAgent: (agentId) => userBrowsing.forgetAgent(agentId),
    },
    skillLearner: () => localSkillLearner(skills),
    responseStyle: () => serverPersonality.responseStyle(),
    sharedInstructions: () => serverSharedInstructions.get(),
    timezone: () => serverTimezone.effective(),
    chosenTimezone: () => serverTimezone.get().timezone,
    followUpSources: {
      canStart: (memberId) => memberId === host.channelActor().id,
      owner: (memberId) =>
        teamStore.configured ? memberId === teamStore.getOwnerMemberId() : memberId === host.channelActor().id,
      memberAccountId: (memberId) => teamStore.getMemberAccountId(memberId),
      active: (memberId) => {
        if (memberId === host.channelActor().id) return true;
        const member = teamStore.configured ? teamStore.getMember(memberId) : null;
        return !!member && !member.disabled;
      },
      canChat: (memberId, agentId) =>
        agentAccessRank(host.channelPersonAgentLevel(memberId, agentId)) >= agentAccessRank("chat"),
      canManage: (memberId, agentId) =>
        agentAccessRank(host.channelPersonAgentLevel(memberId, agentId)) >= agentAccessRank("manage"),
      soleViewer: (memberId, agentId) => host.agentChatSoleViewer(memberId, agentId),
      canUseConnectors: (memberId) => host.personCanAdminister(memberId),
      mailboxes: () => emailHandle?.followUpMailboxes() ?? null,
      readMail: (ref, verifySender) => emailHandle?.checkFollowUp(ref, verifySender) ?? Effect.fail("unavailable"),
      githubAvailable: () => githubConnector.status().state === "connected",
      readPull: (repo, number) => githubRest.checkPull(repo, number),
    },
    extraRoutineSources: () => (workflowTriggers ? [workflowTriggers] : []),
    channelPersonAgentLevel: (personId, agentId) => host.channelPersonAgentLevel(personId, agentId),
    channelRemotePerson: (personId) => host.channelPersonIsRemote(personId),
    deleteWithRevokedApproval: (agentId, remove) =>
      Effect.suspend(() => {
        const workflowIds = workflowStore.workflowsOfAgent(agentId);
        return approvalAutomation.deleteAgent(agentId, remove).pipe(
          toAgentRemovalFailed,
          Effect.tap(() =>
            Effect.sync(() => {
              for (const workflowId of workflowIds) service.notifyWorkflowsChanged(workflowId);
            }),
          ),
        );
      }),
    tables,
  });
  if (service.meetEnabled)
    teardown.push(TEARDOWN_ORDER.meet, "the Meet call", () => Effect.runPromise(service.stopMeet()));
  teardown.push(TEARDOWN_ORDER.service, "the agent service", () => runCauseEffect(service.stop()));
  const agentEventHandlers: Array<(event: AgentEvent) => void> = [];
  const dispatchAgentEvent = (event: AgentEvent) => {
    for (const handle of agentEventHandlers) handle(event);
  };
  service.on("event", dispatchAgentEvent);
  teardown.push(TEARDOWN_ORDER.service, "the application event handlers", () => {
    service.off("event", dispatchAgentEvent);
  });
  const agentTerminals = new AgentTerminals({
    agents: () => service.listAgents(),
    platform: process.platform,
    environment: process.env,
    sendOutput: (output) => sendToRenderer(windows.getMainWindow(), IPC_ENDPOINTS.terminal.output, output),
    sendExit: (exit) => sendToRenderer(windows.getMainWindow(), IPC_ENDPOINTS.terminal.exit, exit),
  });
  teardown.push(TEARDOWN_ORDER.agentTerminals, "the agent terminals", () =>
    Effect.runPromise(agentTerminals.dispose()),
  );
  serverPersonality.onChange(() => service.responseStyleChanged());
  serverSharedInstructions.onChange(() => service.sharedInstructionsChanged());
  hostTurnLimits.onChange(() => service.turnLimitsChanged());
  let skillRevision = skillLearning.get().mode === "automatic";
  skillLearning.onChange(({ mode }) => {
    if ((mode === "automatic") === skillRevision) return;
    skillRevision = mode === "automatic";
    service.skillRevisionChanged();
  });
  const agentMemoryLimitSetting = reloadingAgentMemoryLimit(agentMemoryLimit, service);
  promptCacheTtl.onChange(() => service.notifyProviderSettingsChanged());
  const cacheExpiryCompactionSetting = cacheExpiryCompactionControl(cacheExpiryCompaction);
  const backgroundCompactionSetting = backgroundCompactionControl(backgroundCompaction, (enabled) =>
    service.backgroundCompactionChanged(enabled),
  );
  const promptSuggestionsSetting = promptSuggestionsControl(promptSuggestions);
  const voiceAudio = voiceAudioControl(
    voiceAudioPreference,
    () => service.listModels(),
    () => service.notifyProviderSettingsChanged(),
  );
  const claudeUserSetupSetting = claudeUserSetupControl(claudeUserSetup, () => service.notifyProviderSettingsChanged());
  const claudeCompactWindowSetting = claudeCompactWindowControl(claudeCompactWindow, () =>
    service.notifyProviderSettingsChanged(),
  );
  const contextCompactionSizesSetting = contextCompactionSizesControl(
    contextCompactionSizes,
    claudeCompactWindowSetting,
    () => service.notifyProviderSettingsChanged(),
  );
  const modelVisibility = new ModelVisibility({
    path: join(app.getPath("userData"), MODEL_VISIBILITY_PREFERENCE_FILE),
    catalog: modelReleaseCatalog,
    listModels: () => service.listModels(),
    listAgents: () => service.listAgents(),
    customEndpoints: () => customProviders.list(),
    modelsChanged: () => service.notifyProviderSettingsChanged(),
  });
  await runCauseEffect(modelVisibility.load());
  const turnAnswer = (agentId: string, turnId: string): string | null =>
    latestTurnAnswer(store.database.readTurnAssistantMessages(agentId, turnId), turnId)?.text ?? null;
  const agentInstructions = createAgentInstructionsFiles(service);
  const linkHostId = (): string | null => {
    const hostId = teamStore.getIdentity()?.serverId;
    return hostId && centralAuth.hostSiteCredential(hostId) ? hostId : null;
  };
  const linkBridge = new TeamWebRtcBridge({
    developmentUrl: process.env.ELECTRON_RENDERER_URL ?? null,
    iceTransportPolicy: "all",
  });
  teardown.push(TEARDOWN_ORDER.teamWebRtcBridge, "the server link WebRTC bridge", () =>
    runCauseEffect(linkBridge.stop()),
  );
  const linkUnavailable = () =>
    Effect.fail(new CentralAuthOperationError({ cause: new Error(sourceText("error.mcp.linkUnavailable")) }));
  const startLink = (targetHostId: string, clientPublicKey: string) => {
    const own = linkHostId();
    return own ? centralAuth.startLinkSession(own, targetHostId, clientPublicKey) : linkUnavailable();
  };
  const linkTransport = new TeamWebRtcClientTransport({
    bridge: linkBridge,
    listHosts: () => Effect.succeed([]),
    startSession: startLink,
    issueTicket: () => Effect.fail(new CentralAuthOperationError({ cause: new LinkSessionEnded() })),
    endSession: () => Effect.void,
    createInvite: linkUnavailable,
    listInvites: linkUnavailable,
    previewInvite: linkUnavailable,
    acceptInvite: linkUnavailable,
    revokeInvite: linkUnavailable,
    listMembers: linkUnavailable,
    updateMember: linkUnavailable,
    removeMember: linkUnavailable,
    removeOwnedHost: linkUnavailable,
    setHostHidden: linkUnavailable,
    getPrincipalId: () => linkHostId() ?? "",
    controlPlaneUrl: centralAuth.resolveApiUrl("/"),
    downloadHostLogo: linkUnavailable,
    transferDirectory: join(app.getPath("userData"), "link-transfers"),
  });
  const pinnedLinkHosts = new Set<string>();
  linkTransport.on("error", (hostId, code, message) => {
    pinnedLinkHosts.delete(hostId);
    logger.warn("A server link connection failed.", { code, message: message.slice(0, 500) });
  });
  const pinLinkHostKey = (targetHostId: string) => {
    const own = linkHostId();
    if (pinnedLinkHosts.has(targetHostId)) return Effect.void;
    if (!own) return linkUnavailable();
    return centralAuth.linkHostKey(own, targetHostId).pipe(
      Effect.flatMap((key) => {
        if (!key) return linkUnavailable();
        linkTransport.pinHostKey(targetHostId, key);
        pinnedLinkHosts.add(targetHostId);
        return Effect.void;
      }),
    );
  };
  const openbotMcp = new OpenBotMcpServer(store.mcpRoot, {
    agents: service,
    mailbox,
    turnAnswer,
    cli: join(app.isPackaged ? process.resourcesPath : join(app.getAppPath(), "resources"), "cli", "openbot-mcp.mjs"),
    publicOrigin: process.env.OPENBOT_MCP_PUBLIC_ORIGIN,
    savePeer: (input) => service.saveMcpServer(input),
    removeServer: (input) => service.removeMcpServer(input),
    listServers: () => service.listMcpServers(),
    hostId: linkHostId,
    linkRequest: (hostId, body) =>
      pinLinkHostKey(hostId).pipe(
        Effect.andThen(
          linkTransport.request(hostId, OPENBOT_MCP_LINK_ROUTE, {
            method: "POST",
            body: { body },
            timeoutMs: 60_000,
          }),
        ),
        Effect.flatMap((result) => Effect.try(() => decodeMcpLinkResult(result))),
      ),
    resources: () => [
      ...libraryFoldersService.snapshot().folders.map(({ id, name }) => ({ id, name, action: "library" })),
      ...workflowStore.list().map(({ id, title }) => ({ id, name: title, action: "workflows" })),
      ...service
        .listAgents()
        .flatMap((agent) =>
          service
            .listRoutines(agent.id)
            .map(({ id, name }) => ({ id, name: `${agent.name} · ${name}`, action: "routines" })),
        ),
      ...service.channels.store
        .list("")
        .filter((item) => !item.archived)
        .map(({ id, name }) => ({ id, name, action: "channels" })),
      ...dashboardService.snapshot().cards.map(({ id, title }) => ({ id, name: title, action: "dashboard" })),
      ...service
        .listMcpServers()
        .filter((config) => config.enabled && config.name.startsWith("peer-"))
        .map(({ id, name }) => ({ id, name, action: "delegate" })),
    ],
    cost: (agentId, turnId, since) => store.database.usage.readTurnTotals(agentId, turnId, since)?.costUsd ?? null,
    files: (agentId, turnId) =>
      store.database.readTurnAssistantMessages(agentId, turnId).flatMap((message) => message.attachments ?? []),
    actions: () => ({
      agents: service,
      workflows: workflowRuntime,
      workflowStore,
      library: libraryFoldersService,
      dashboard: dashboardService,
      crm,
      team: host,
      tables,
      release: hostRelease,
      update: scheduledUpdate,
      routineAnswer: (run) => {
        const delivery = run.deliveryId && mailbox.getDelivery(run.deliveryId)?.delivery;
        return delivery && delivery.recipientAgentId === run.agentId && delivery.turnId
          ? turnAnswer(run.agentId, delivery.turnId)
          : null;
      },
      instructions: agentInstructions,
    }),
  });
  teardown.push(TEARDOWN_ORDER.openbotMcp, "the OpenBot MCP server", () => Effect.runPromise(openbotMcp.stop()));
  const automation = new AutomationServer({
    root: store.automationRoot,
    listAgents: () => service.listAgents(),
    agentDefaults: () => agentDefaults.get(),
    agentModels: (choice) => service.agentModels(choice),
    poolModel: (provider, model) => service.poolModel(provider, model),
    providerStatuses: () => service.getStatus().providers ?? [],
    listRoutines: (agentId) => service.listRoutines(agentId),
    createRoutine: (input) => service.createRoutine(input),
    updateRoutine: (input) => service.updateRoutine(input),
    deleteRoutine: (input) => service.deleteRoutine(input),
    readInstructions: (agentId) => agentInstructions.read(agentId),
    saveInstructions: (input) => agentInstructions.save(input),
    createTeammate: automationTeammateCreator({ service, sidebarLayout, approvalAutomation }),
    runRoutine: (input) => service.runRoutineFromAutomation(input),
    sendMessage: (input) => service.sendQueuedMessage(input),
    getLocalAttention: (agentId) => service.getLocalAttention(agentId),
    respondToLocalAttention: (agentId, input) => service.respondToLocalAttention(agentId, input),
    delivery: (deliveryId) => mailbox.getDelivery(deliveryId)?.delivery ?? null,
    turnAnswer,
    updateAgent: (input) => service.updateAgent(input),
    clearAgentContext: (agentId) => service.clearAgentContext(agentId),
  });
  await Effect.runPromise(automation.removeStaleFiles());
  agentEventHandlers.push((event) => {
    if (event.type === "agents-changed") Effect.runFork(automation.requestSync());
  });
  teardown.push(TEARDOWN_ORDER.automation, "the automation server", () => Effect.runPromise(automation.stop()));
  const stopHandoff = (agentId: string, deliveryId: string) => {
    const found = mailbox.getDelivery(deliveryId)?.delivery;
    if (
      !found ||
      found.status === "completed" ||
      found.status === "failed" ||
      found.status === "interrupted" ||
      found.status === "cancelled"
    )
      return Effect.void;
    return found.status !== "queued" && found.turnId
      ? service.interrupt(agentId, found.turnId)
      : service.cancelQueuedMessage(agentId, deliveryId);
  };
  const routineFlowRuntime = await Effect.runPromise(
    createRoutineFlows({
      store: new RoutineFlowStore({ database: store.database }),
      routines: routineFlowRoutines(new AgentRoutineStore(store.database)),
      delivery: (deliveryId) => {
        const found = mailbox.getDelivery(deliveryId)?.delivery;
        return found ? { status: found.status, turnId: found.turnId, error: found.error } : null;
      },
      turnAnswer,
      agentName: (agentId) => store.list().find((agent) => agent.id === agentId)?.name ?? agentId,
      sendHandoff: (input) => service.enqueueRoutineHandoff(input),
      stopRoutineRun: (input) => service.stopRoutineRun(input),
      stopDelivery: stopHandoff,
      changed: (agentIds) => {
        for (const agentId of agentIds) service.notifyRoutineFlowsChanged(agentId);
      },
    }),
  );
  teardown.push(TEARDOWN_ORDER.routineFlows, "the routine flows", () => Effect.runPromise(routineFlowRuntime.close()));
  const githubRest = createGitHubRest({
    fetch: sessionFetch,
    tokens: (repository) => githubConnector.repositoryTokens(repository),
    download: (url, maxBytes) => downloadDiscordAttachment(url, maxBytes),
  });
  const workflowGitHub = workflowGitHubDirectory(() => githubConnector.workflowCatalog(), githubRest);
  const workflowNotices = new EventEmitter<{ notice: [WorkflowNotice] }>();
  const workflowRuntime = await Effect.runPromise(
    createWorkflows({
      store: workflowStore,
      runs: workflowRuns,
      github: new WorkflowGitHubStore({ database: store.database }),
      githubApp: () => githubAppConfig()?.slug ?? null,
      watchGitHub: (repositories) => githubRelay.setRepositories(repositories),
      githubApi: githubRest,
      delivery: (deliveryId) => {
        const found = mailbox.getDelivery(deliveryId)?.delivery;
        return found ? { status: found.status, turnId: found.turnId, error: found.error } : null;
      },
      turnAnswer,
      sendHandoff: (input) => service.enqueueRoutineHandoff(input),
      filePath: (attachmentId) =>
        mailbox.resolveAttachment(attachmentId).pipe(Effect.map((file) => file?.path ?? null)),
      stopDelivery: stopHandoff,
      generateText: (request) =>
        service.generateWorkflowText(request).pipe(
          Effect.mapError((failure) => ({
            message: failure.cause instanceof Error ? failure.cause.message : sourceText("error.workflow.modelFailed"),
          })),
        ),
      chooseTextModel: (request) =>
        service.chooseWorkflowModel(request).pipe(
          Effect.mapError((failure) => ({
            message: failure.cause instanceof Error ? failure.cause.message : sourceText("error.workflow.modelFailed"),
          })),
        ),
      generateMedia: (request) =>
        service.generateWorkflowMedia(request).pipe(
          Effect.mapError((failure) => ({
            message: failure.cause instanceof Error ? failure.cause.message : sourceText("error.workflow.mediaFailed"),
          })),
        ),
      sizePicture: (attachmentId, size) =>
        Effect.gen(function* () {
          const file = yield* mailbox.resolveAttachment(attachmentId);
          if (!file) return yield* Effect.fail(new Error("The generated picture is gone."));
          const source = yield* Effect.tryPromise(() => readFile(file.path));
          const bytes = yield* Effect.try(() => sizeWorkflowPicture(source, size));
          if (!bytes) return yield* Effect.fail(new Error("The generated picture could not be decoded."));
          const stored = yield* mailbox.storeGeneratedAttachment({
            bytes,
            name: "generated-image.png",
            mimeType: "image/png",
          });
          yield* mailbox.deleteStoredFile(attachmentId).pipe(Effect.ignore);
          return stored.id;
        }).pipe(
          Effect.mapError((failure) => ({
            message: failure instanceof Error ? failure.message : String(failure),
          })),
        ),
      mediaProviders: () => service.workflowMediaProviders(),
      mediaCredits: (only) => service.workflowMediaCredits(only),
      mediaCatalog: (only) => service.workflowMediaCatalog(only),
      mediaPrice: (request) => service.workflowMediaPrice(request),
      keepPicture: (draftId, types) =>
        mailbox.keepDraft(draftId, types).pipe(
          Effect.map((kept) => (typeof kept === "string" ? kept : kept.id)),
          Effect.ensuring(Effect.sync(() => storageUsage.invalidate())),
        ),
      notify: (notice) => {
        workflowNotices.emit("notice", notice);
        forwardWorkflowNotice(notice);
      },
      connectionOn: (connectionId) => service.messaging.store.connection(connectionId)?.enabled === true,
      post: (connectionId, placeId, markdown) => service.messaging.deliver(connectionId, placeId, markdown),
      channelPost: (input) => service.channels.postNote(input),
      discordSend: (connectionId, send) => service.messaging.discordSend(connectionId, send),
      telegramSend: (connectionId, send) => service.messaging.telegramSend(connectionId, send),
      slackSend: (connectionId, send) => service.messaging.slackSend(connectionId, send),
      emailSend: (accountId, send) =>
        email.settings().pipe(
          Effect.flatMap(
            ({ enabled }): Effect.Effect<WorkflowEmailResult, EmailError> =>
              enabled
                ? email
                    .sendFromWorkflow({ accountId, ...send })
                    .pipe(
                      Effect.map(
                        (result): WorkflowEmailResult =>
                          result.ok ? { posted: true } : { failure: emailPostFailure(result.error) },
                      ),
                    )
                : Effect.succeed({ failure: "email-off" }),
          ),
          Effect.catch((failure) => Effect.succeed<WorkflowEmailResult>({ failure: emailPostFailure(failure.code) })),
        ),
      changed: (workflowId, agentId) => service.notifyWorkflowsChanged(workflowId, agentId),
      rearm: () => service.armRoutines(),
      timezone: () => serverTimezone.effective(),
      runEnded: (end) => service.notifyWorkflowRunEnded(end),
    }),
  );
  const workflowFoldersService = new WorkflowFoldersService({ store: workflowFolders, workflows: workflowRuntime });
  const workflowFiles = createWorkflowFileExporter({
    agents: () => service.listAgents(),
    channelName: (channelId) =>
      service.channels.store.ids().includes(channelId) ? service.channels.store.get(channelId).name : null,
    attachment: (fileId) => mailbox.resolveAttachment(fileId).pipe(Effect.orElseSucceed(() => null)),
    timezone: () => serverTimezone.effective(),
    appVersion: app.getVersion(),
  });
  workflowTriggers = new WorkflowTriggers({
    store: workflowStore,
    timezone: () => serverTimezone.effective(),
    start: (start) => workflowRuntime.startScheduled(start),
    changed: (workflowId) => service.notifyWorkflowsChanged(workflowId),
  });
  service.armRoutines();
  vault.onChanged(() => service.notifyVaultChanged());
  let sentNearStatus = "";
  nearWallet.onChanged((status) => {
    const next = JSON.stringify(status);
    if (next === sentNearStatus) return;
    sentNearStatus = next;
    service.notifyNearWalletChanged();
  });
  vault.onChanged(() => void Effect.runPromise(agentApiKeys.syncVault().pipe(Effect.ignore)));
  service.messaging.setMentionHandler((mention) =>
    workflowRuntime.receiveDiscord(mention).pipe(
      Effect.catch((failure) =>
        Effect.sync(() => {
          logger.warn("A Discord mention could not reach the workflows.", { cause: String(failure.cause) });
          return "none" as const;
        }),
      ),
    ),
  );
  service.messaging.setTelegramMentionHandler((mention) =>
    workflowRuntime.receiveTelegram(mention).pipe(
      Effect.catch((failure) =>
        Effect.sync(() => {
          logger.warn("A Telegram message could not reach the workflows.", { cause: String(failure.cause) });
          return "none" as const;
        }),
      ),
    ),
  );
  service.messaging.setSlackMentionHandler((mention) =>
    workflowRuntime.receiveSlack(mention).pipe(
      Effect.catch((failure) =>
        Effect.sync(() => {
          logger.warn("A Slack mention could not reach the workflows.", { cause: String(failure.cause) });
          return "none" as const;
        }),
      ),
    ),
  );
  let workflowsOpen = true;
  teardown.push(TEARDOWN_ORDER.workflows, "the workflows", () => {
    workflowsOpen = false;
    service.messaging.setMentionHandler(null);
    service.messaging.setTelegramMentionHandler(null);
    service.messaging.setSlackMentionHandler(null);
    return Effect.runPromise(workflowRuntime.close());
  });
  const stripeCrmKey = new VoiceApiKeyStore({
    path: join(app.getPath("userData"), "crm-stripe-key.json"),
    cipher: secretCipher,
  });
  await runCauseEffect(stripeCrmKey.load());
  const crm = await Effect.runPromise(
    createCrm({
      database: store.database,
      changed: (customerIds) => service.notifyCrmChanged(customerIds),
      settings: crmSettingsStore(crmPreference),
      sources: {
        keys: {
          get: () => stripeCrmKey.get(),
          set: (_kind, key) =>
            stripeCrmKey.set(key).pipe(
              Effect.mapError(
                (failure) =>
                  new CrmError({
                    code: "refused",
                    message:
                      failure.cause instanceof Error &&
                      failure.cause.message === sourceText("error.app.secretStorageUnavailable")
                        ? failure.cause.message
                        : sourceText("error.crm.sourceKeySaveFailed"),
                  }),
              ),
            ),
        },
        adapters: [
          stripeSource({
            fetch: (input, init) => net.fetch(input.href, init),
            ...(app.isPackaged || !process.env.OPENBOT_DEV_STRIPE_API_BASE
              ? {}
              : { apiBase: process.env.OPENBOT_DEV_STRIPE_API_BASE }),
          }),
        ],
      },
    }),
  );
  crmHandle = crm;
  teardown.push(TEARDOWN_ORDER.crm, "the CRM", () => {
    crmHandle = null;
    return Effect.runPromise(crm.close());
  });
  const email = createEmailService({
    directory: app.getPath("userData"),
    cipher: secretCipher,
    onChanged: () => service.notifyEmailChanged(),
    onMailboxRemoved: (accountId) => service.followUps.removeMailbox(accountId),
    onTemplatesChanged: () => service.notifyEmailTemplatesChanged(),
    onSyncChanged: (accounts) => service.notifyEmailSyncChanged(accounts),
    generateText: (request) =>
      service.generateWorkflowText({ ...request, effort: null, images: [], light: true }).pipe(
        Effect.mapError((failure) => ({
          message: failure.cause instanceof Error ? failure.cause.message : sourceText("error.workflow.modelFailed"),
        })),
      ),
    drafts: {
      read: (id) => mailbox.draftFile(id),
      discard: (ids) => Effect.forEach(ids, (id) => Effect.ignore(mailbox.discardDraft(id)), { discard: true }),
    },
    agentIds: () => service.listAgents().map((agent) => agent.id),
  });
  const receiveEmailArrival = Effect.fn("receiveEmailArrival")(function* (arrival: EmailArrival) {
    if (!workflowsOpen || !workflowRuntime.matchesEmail(arrival)) return;
    const mail = yield* email.readArrival(arrival).pipe(
      Effect.catch((failure) =>
        Effect.sync(() => {
          logger.warn("OpenBot could not read a new email for the workflows.", { code: failure.code });
          return null;
        }),
      ),
    );
    if (!mail || !workflowsOpen) return;
    yield* workflowRuntime
      .receiveEmail(arrival, mail)
      .pipe(
        Effect.catch((failure) =>
          Effect.sync(() =>
            logger.warn("A new email could not reach the workflows.", { cause: String(failure.cause) }),
          ),
        ),
      );
  });
  email.setArrivalListener({
    wants: (accountId) =>
      (workflowsOpen && workflowRuntime.wantsEmail(accountId)) || service.followUps.wantsMail(accountId),
    arrived: (arrivals) => {
      service.followUps.arrived(arrivals);
      Effect.runFork(Effect.forEach(arrivals, receiveEmailArrival, { discard: true }));
    },
  });
  emailHandle = email;
  teardown.push(TEARDOWN_ORDER.email, "the email service", () => {
    emailHandle = null;
    email.setArrivalListener(null);
    return email.dispose();
  });
  const routineResultRuntime = await Effect.runPromise(
    createRoutineResults({
      store: new RoutineResultStore(store.database),
      runTurns: (deliveryId) => mailbox.routineRunTurns(deliveryId),
      turnAnswer,
      connection: (connectionId) => {
        const record = service.messaging.store.connection(connectionId);
        return record?.enabled ? { platform: record.platform, name: record.workspaceName } : null;
      },
      options: () => service.messaging.destinationOptions(),
      post: (connectionId, placeId, markdown) => service.messaging.deliver(connectionId, placeId, markdown),
      changed: (agentIds) => {
        for (const agentId of agentIds) service.notifyRoutineResultsChanged(agentId);
      },
    }),
  );
  agentEventHandlers.push((event) => {
    if (routineFlowNoticeEvent(event)) Effect.runFork(routineFlowRuntime.notice(event));
    if (routineResultNoticeEvent(event)) Effect.runFork(routineResultRuntime.notice(event));
    if (workflowNoticeEvent(event)) Effect.runFork(workflowRuntime.notice(event));
  });
  teardown.push(TEARDOWN_ORDER.routineResults, "the routine results", () =>
    Effect.runPromise(routineResultRuntime.close()),
  );
  const routineFeed = new RoutineFeedServer({
    path: join(workspaceData, ROUTINE_FEED_FILE),
    cipher: secretCipher,
    document: localRoutineFeedDocument(service, language.translate),
  });
  await Effect.runPromise(routineFeed.start());
  teardown.push(TEARDOWN_ORDER.routineFeed, "the routine feed", () => Effect.runPromise(routineFeed.stop()));
  let ingressHostId: () => string | null = () => null;
  performance.mark("openbot:services.routines");
  const githubRelay = new GitHubRelay({
    account: centralAuth,
    githubTokens: () => githubConnector.accessTokens(),
    ingress: () => signalIngress,
  });
  const localServerMarketplace = new LocalServerMarketplace(
    (line) => process.stdout.write(line),
    (path) => centralAuth.resolveApiUrl(path),
  );
  const { messaging, signalIngress } = await createMessagingServices({
    language,
    workspaceData,
    teardown,
    secretCipher,
    centralAuth,
    accountSession: localServerChild ? localServerMarketplace : centralAuth,
    service,
    sidebarLayout,
    readHostId: () => ingressHostId(),
    issueGitHubRoute: (hostId) => githubRelay.issueRoute(hostId),
    openLink,
  });
  githubConnector.onAgentAccessChanged(() => {
    service.followUps.reconcile();
    void runCauseEffect(service.notifyGitHubConnectorChanged()).catch((error) =>
      logger.warn("Provider tools did not refresh.", toLogValue(error)),
    );
  });
  service.setComputerUseCapability(computerUseCapability(cuaDriver.lastState));
  cuaDriver.onStateChanged((state) => service.setComputerUseCapability(computerUseCapability(state)));
  cuaDriver.onMcpServerChanged(() => {
    void runCauseEffect(service.notifyComputerUseChanged()).catch((error) =>
      logger.warn("Provider tools did not refresh.", toLogValue(error)),
    );
  });
  if (drawsComputerUseHighlight) {
    cuaDriver.onToolCall(() => {
      if (cuaDriver.mcpServerForProviders()) computerUseHighlight.wake();
    });
  }
  const startComputerUseHighlight = () => {
    if (drawsComputerUseHighlight && cuaDriver.mcpServerForProviders()) computerUseHighlight.start();
  };
  remoteComputerUse.onChanged(() => {
    if (remoteComputerUse.active()) startComputerUseHighlight();
    else computerUseDisplayAwake.turnEnded();
  });
  cuaDriver.onMcpServerChanged(() => {
    if (cuaDriver.mcpServerForProviders()) {
      startComputerUseHighlight();
    } else {
      computerUseHighlight.stop();
      void Effect.runPromise(computerUseReads.close());
    }
  });
  const computerUseWarmUp = Effect.runFork(
    cuaDriver.warmUp().pipe(
      Effect.tap(() => Effect.sync(startComputerUseHighlight)),
      Effect.exit,
    ),
  );
  agentEventHandlers.push((event) => {
    if (event.type === "turn-started") {
      cuaDriver.agentTurnStarted(event.agentId, event.threadId);
      startComputerUseHighlight();
    }
    if (event.type === "turn-completed" && !event.continues) {
      computerUseDisplayAwake.turnEnded();
      cuaDriver.agentTurnEnded(event.agentId, event.threadId);
    }
  });
  if (!setupState.completed || service.enabledMcpServers().length > 0)
    Effect.runFork(providerRuntimes.ensureToolRuntimes());
  performance.mark("openbot:services.messaging");
  await runCauseEffect(sidebarLayout.reconcileAgents(service.sidebarChatIds()));
  libraryFolders.onChanged(() => service.notifyLibraryFoldersChanged());
  workflowFolders.onChanged(() => service.notifyWorkflowFoldersChanged());
  dashboard.onChanged(() => service.notifyDashboardChanged(dashboard.cardCount()));
  dashboardPages.onChanged(() => service.notifyDashboardPagesChanged());
  customWidgets.onChanged(() => service.notifyCustomWidgetsChanged());
  dashboardPagesService.bindRoutines((agentId) => service.listRoutines(agentId));
  const livingAgentIds = new Set(service.listAgents().map((agent) => agent.id));
  await runCauseEffect(libraryFolders.reconcileAgents(livingAgentIds));
  await runCauseEffect(dashboard.reconcileAgents(livingAgentIds));
  await runCauseEffect(dashboardPages.reconcileAgents(livingAgentIds));
  await runCauseEffect(customWidgets.reconcileAgents(livingAgentIds));
  dashboardRefresher.start();
  teardown.push(TEARDOWN_ORDER.dashboardRefresh, "the Dashboard updates", () =>
    Effect.runPromise(dashboardRefresher.dispose()),
  );
  customWidgetRefresher.start();
  teardown.push(TEARDOWN_ORDER.customWidgetRefresh, "the Home Screen widget updates", () =>
    Effect.runPromise(customWidgetRefresher.dispose()),
  );
  await runCauseEffect(
    libraryFolders.reconcileFiles(new Set(mailbox.listStoredFiles().map((stored) => stored.attachment.id))),
  );

  const runsAsServer = Boolean(hostedServer || serverModeEnvironment || localServerChild);
  const trackSystemCliVersionsOnly = createSystemCliTracker({
    runtimes: providerRuntimes,
    providerUse,
    agentProviders: () =>
      new Set(service.listAgents().map((agent) => (isKeyOnlyProvider(agent.provider) ? "pi" : agent.provider))),
    hosted: hostedServer !== null,
    server: runsAsServer,
  });
  const trackSystemCliVersions = (status: AgentStatus): void => {
    trackSystemCliVersionsOnly(status);
    hermesInstaller.setProvider(status.providers?.find((provider) => provider.id === "hermes"));
    Effect.runFork(providerRuntimes.repairDamagedCopies());
  };
  trackSystemCliVersions(service.getStatus());
  agentEventHandlers.push((event) => {
    if (event.type === "status") trackSystemCliVersions(event.status);
    else if (event.type === "agents-changed" && runsAsServer) trackSystemCliVersionsOnly(service.getStatus());
    else if (event.type === "turn-started") Effect.runFork(providerRuntimes.repairDamagedCopies());
  });
  providerRuntimes.on("status", forwardProviderRuntimeStatus);
  if (diskRestoring()) {
    updateCheckWait = Effect.runFork(
      diskRestoreEnded.pipe(Effect.andThen(Effect.sync(() => providerRuntimes.startUpdateChecks()))),
    );
  } else {
    providerRuntimes.startUpdateChecks();
  }
  providerRuntimes.on("ready", (runtime) => {
    if (isManagedToolRuntime(runtime)) Effect.runFork(service.refreshAllAgentRuntimes("after-background-work"));
  });
  agentEventHandlers.push((event) => {
    if (event.type === "agents-changed") storageUsage.invalidate();
  });
  approvalAutomation.subscribe(() => service.notifyAgentsChanged());
  const marketplaceAuth = localServerChild ? localServerMarketplace : centralAuth;
  const skills = new SkillMarketplaceService(
    marketplaceAuth,
    () => service.listAgents(),
    (agentId) =>
      service
        .refreshAgentRuntime(agentId)
        .pipe(Effect.ensuring(Effect.sync(() => service.notifySkillsChanged(agentId)))),
    new LocalSkillLibrary(join(app.getPath("userData"), "local-skills"), () => service.listAgents()),
    githubSkillSource((url, init) => fetch(url, init)),
  );
  const marketplaceAgents = new AgentMarketplaceService(marketplaceAuth, service, skills);
  const agentTemplates = new AgentTemplateService(
    centralAuth,
    service,
    {
      listTemplateSkills: (agentId) => skills.listTemplateSkills(agentId),
      installVersion: (input) => skills.installVersion(input),
      library: () => skills.requireLocalLibrary(),
      installLocal: (input) => skills.installLocal(input),
    },
    marketplaceAuth,
  );
  const teamStore = new TeamStore(join(workspaceData, TEAM_STORE_FILE), join(workspaceData, LEGACY_TEAM_STORE_FILE));
  await runCauseEffect(teamStore.initialize());
  nearHost.serverId = () => teamStore.getIdentity()?.serverId ?? null;
  performance.mark("openbot:services.team");
  const machineAlertStore = new MachineAlertPreferenceStore(
    join(app.getPath("userData"), MACHINE_ALERTS_PREFERENCE_FILE),
  );
  await runCauseEffect(machineAlertStore.load());
  const machineMetrics = new MachineMetricsSampler(storageSources.roots.data);
  const machineAlertMetrics = new MachineMetricsSampler(storageSources.roots.data);
  const machineAlerts = new MachineAlertMonitor({
    read: () => machineAlertMetrics.read(),
    display: () => machineMetrics.read(),
    store: machineAlertStore,
    members: () => (teamStore.configured ? teamStore.listMembers() : []),
    onError: (message, error) => logger.warn(message, toLogValue(error)),
  });
  teardown.push(TEARDOWN_ORDER.machineAlerts, "the machine alert check", () => machineAlerts.close());
  ingressHostId = () => teamStore.getIdentity()?.serverId ?? null;
  signalIngress.reconnect();
  const webhookDomain = hostWebhookDomain(join(app.getPath("userData"), WEBHOOK_DOMAIN_PREFERENCE_FILE), (url, init) =>
    net.fetch(url, { ...init, credentials: "omit", cache: "no-store" }),
  );
  await runCauseEffect(webhookDomain.load());
  const webhookRelay = new WebhookRelay({
    domain: () => webhookDomain.domain.get(),
    account: centralAuth,
    ingress: signalIngress,
    hostId: () => teamStore.getIdentity()?.serverId ?? null,
    ensureHost: (replaceCredential) => {
      const hasCredential = () => {
        const hostId = teamStore.getIdentity()?.serverId;
        return hostId !== undefined && centralAuth.hostSiteCredential(hostId) !== null;
      };
      if (!replaceCredential && hasCredential()) return Effect.succeed("unchanged" as const);
      return host.register().pipe(
        Effect.map(() => (hasCredential() ? ("registered" as const) : ("unchanged" as const))),
        Effect.catch((failure) =>
          isHostRemovedRefusal(failure.cause)
            ? Effect.succeed("removed" as const)
            : Effect.sync(() => {
                logger.warn("This host could not be registered for webhooks.", toLogValue(failure.cause));
                return "unchanged" as const;
              }),
        ),
      );
    },
    connectAgain: () => host.refreshRegistration(),
  });
  const webhookPrincipal = (): string | null => {
    if (localServerChild) {
      const hostId = teamStore.getIdentity()?.serverId;
      return hostId && centralAuth.hostSiteCredential(hostId) ? hostId : null;
    }
    const state = centralAuth.getState();
    return state.status === "signed_in" ? state.user.id : null;
  };
  let reportWebhookDelivery: ((report: WebhookDeliveryReport) => void) | null = null;
  const webhookFiles = webhookEventFiles(join(app.getPath("userData"), WEBHOOK_EVENT_FILES_DIRECTORY));
  void Effect.runPromise(webhookFiles.sweep());
  const events = new HostEventsService({
    routines: service.routineRecords,
    agentKeys: hostAgentWebhookKeys(
      agentApiKeys,
      (agentId) => store.list().find((agent) => agent.id === agentId)?.name,
    ),
    workflows: {
      receive: (delivery) => workflowRuntime.receiveWebhook(delivery),
      changed: (workflowId) => service.notifyWorkflowsChanged(workflowId),
    },
    cipher: secretCipher,
    relay: webhookRelay,
    domain: webhookDomain.domain,
    eventFiles: webhookFiles,
    accountPrincipal: webhookPrincipal,
    onDelivery: (report) => reportWebhookDelivery?.(report),
  });
  const eventsRuntime = new HostEventsRuntime(events);
  signalIngress.handleWebhooks((input) => events.receive(input));
  githubRelay.handle({
    deliver: (delivery) => receiveGitHubDelivery(workflowRuntime, delivery),
    offline: (from, to) =>
      workflowRuntime
        .githubOffline(new Date(from), new Date(to))
        .pipe(
          Effect.catch((failure) =>
            Effect.sync(() =>
              logger.warn("The time without GitHub events was not recorded.", { cause: String(failure.cause) }),
            ),
          ),
        ),
  });
  await Effect.runPromise(
    workflowRuntime.githubRepositories().pipe(
      Effect.tap((repositories) => Effect.sync(() => githubRelay.setRepositories(repositories))),
      Effect.catch((failure) =>
        Effect.sync(() => logger.warn("The GitHub triggers were not read.", { cause: String(failure.cause) })),
      ),
    ),
  );
  teardown.push(TEARDOWN_ORDER.hostEvents, "the event service", async () => {
    webhookRelay.stop();
    githubRelay.stop();
    await Effect.runPromise(eventsRuntime.stop());
  });
  if (developmentRemoteRole && !defaultServerDeleted) {
    await runCauseEffect(
      applyDevelopmentRemoteAccount({
        role: developmentRemoteRole,
        testClientEnabled: developmentTestClientEnabled,
        clientTransport: readDevelopmentClientTransport(process.env.OPENBOT_DEV_CLIENT_TRANSPORT),
        hostEmail: readDevelopmentHostEmail(process.env.OPENBOT_DEV_HOST_EMAIL),
        centralAuth,
        teamStore,
        setupFile,
        setupCompleted: setupState.completed,
      }),
    );
  }
  let hostedServerSignedIn = false;
  const signInHostedServer = (
    environment: HostedServerEnvironment,
    initialization: Effect.Effect<CentralAuthState, RemoteWorkflowError>,
  ) =>
    applyHostedServerAccount({ environment, centralAuth, centralAuthInitialization: initialization, teamStore }).pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          hostedServerSignedIn = true;
        }),
      ),
      Effect.tap(() =>
        Effect.forkDetach(
          hostedServerStorageGb(centralAuth, environment.hostId).pipe(
            Effect.tap((storageGb) =>
              Effect.sync(() => {
                hostedStorageGb = storageGb;
              }),
            ),
            Effect.catch((error) =>
              Effect.sync(() =>
                logger.warn("Could not read the plan storage of the hosted server.", toLogValue(error)),
              ),
            ),
          ),
        ),
      ),
    );
  if (hostedServer) {
    await runCauseEffect(signInHostedServer(hostedServer, centralAuthInitialization)).catch((error) =>
      logger.error("The hosted server could not sign in:", toLogValue(error)),
    );
  }

  const teamChatStore = new TeamChatStore(store.database);
  performance.mark("openbot:services.hosted");
  const remoteDesktopRuntime = await Effect.runPromise(
    resolveRemoteDesktopRuntime({
      isPackaged: app.isPackaged,
      resourcesPath: process.resourcesPath,
      sourceRoot: resolve(__dirname, "../.."),
      platform: process.platform === "darwin" || process.platform === "win32" ? process.platform : "linux",
      architecture: process.arch,
      ...(process.env.OPENBOT_REMOTE_DESKTOP_RUNTIME_PATH === undefined
        ? {}
        : { overrideRoot: process.env.OPENBOT_REMOTE_DESKTOP_RUNTIME_PATH }),
    }),
  );
  const agentAdminSettings = createAgentAdminSettings({ agents: service, approvalAutomation });
  const agentDefaultsSettings = createAgentDefaultsSettings({ agents: service, agentDefaults, busyMessageMode });
  const agentFolders = createAgentFolders({ service, userDataPath: app.getPath("userData") });
  const channelFolders = createChannelFolders({
    service,
    userDataPath: app.getPath("userData"),
    browse: agentFolders.browse,
  });
  browserMemberName = (memberId) => {
    const member = teamStore.getMember(memberId);
    return member?.name || member?.username || null;
  };
  const browserProfiles = createBrowserProfileService({
    store: browserProfileStore,
    proxies: browserProxyStore,
    cipher: browserProxyCipher,
    agents: service,
    browser,
    memberName: (memberId) => browserMemberName(memberId),
    computerOnline: (memberId) => browserEgress.online(memberId),
    onChanged: () => service.notifyBrowserProfilesChanged(),
  });
  browserProxyStatusChanged = () => service.notifyBrowserProfilesChanged();
  agentBrowserProfiles = browserProfiles;
  browserEgress.on("connected", (memberId) => browser.forgetComputerFailures(memberId));
  browserEgress.on("changed", () => service.notifyBrowserProfilesChanged());
  const customProviderChanges = createCustomProviderChanges({
    service,
    customProviders,
    providerRuntimes,
    refreshModelReasoning: () => modelReasoning.refresh().pipe(Effect.map(({ changed }) => changed)),
  });
  modelReasoningWait = Effect.runFork(
    Effect.gen(function* () {
      for (const wait of MODEL_REASONING_RETRY_WAITS_MS) {
        yield* Effect.sleep(wait);
        const { changed, unreachable } = yield* modelReasoning.refresh();
        if (changed) yield* service.reloadCustomProviderConfig("opencode").pipe(Effect.ignore);
        if (!unreachable) return;
      }
    }),
  );
  const customAgentChanges = createCustomAgentChanges({ service, customAgents });
  const acpRegistry = createAcpRegistry({
    directory: app.getPath("userData"),
    customAgentChanges,
    withRuntimeRemoval: (ids, operation) =>
      service
        .withCustomAgentRuntimeRemoval(ids, () =>
          operation.pipe(
            Effect.mapError(
              (failure) => new AgentLifecycleFailed({ operation: "removeCustomAgentRuntime", cause: failure.cause }),
            ),
          ),
        )
        .pipe(toProviderRuntimeFailure),
  });
  teardown.push(TEARDOWN_ORDER.providerRuntimes - 1, "ACP registry installations", () =>
    runCauseEffect(acpRegistry.close()),
  );
  let requestedUpdate: RequestedUpdate | undefined;
  const installationMode =
    app.isPackaged && process.platform === "linux" ? await runCauseEffect(readInstallationMode()) : null;
  const hostRelease = new HostReleaseService({
    currentVersion: app.getVersion(),
    packaged: app.isPackaged,
    platform: process.platform,
    arch: process.arch,
    environment: process.env,
    installationMode,
    updateStatus: () => ({
      phase: requestedUpdate?.snapshot().phase ?? "unsupported",
      managedByHost: requestedUpdate?.snapshot().remoteUpdates === "managed",
    }),
  });
  const scheduledUpdate = (): RequestedUpdate => {
    if (!requestedUpdate) throw new RequestedUpdateRefusal("unsupported");
    return requestedUpdate;
  };
  const agentImport = new AgentImportService(
    service,
    {
      library: () => skills.requireLocalLibrary(),
      installLocal: (input) => skills.installLocal(input),
    },
    () => host.channelActor(),
    () => serverTimezone.effective(),
    join(app.getPath("userData"), "agent-import-uploads"),
  );
  const hermesImport = new HermesImportService(
    {
      listAgents: () => service.listAgents(),
      agentLimit: () => service.agentLimit(),
      createAgentProfile: (input) => service.createAgentProfile(input),
      updateAgent: (input) => service.updateAgent(input),
      deleteAgent: (agentId) => service.deleteAgent(agentId),
      createRoutine: (input, options) => service.createRoutine(input, options),
      listRoutines: (agentId) => service.listRoutines(agentId),
      createMemory: (input) => service.createMemory(input),
      listMemories: (agentId) => service.listMemories(agentId),
      memoryLimit: () => service.memoryLimit(),
      initializeMemorySelection: (agentId) => service.initializeMemorySelection(agentId),
      listMcpServers: () => service.listMcpServers(),
      saveMcpServer: (config) => service.saveMcpServer({ config }),
    },
    { library: () => skills.requireLocalLibrary(), installLocal: (input) => skills.installLocal(input) },
    join(app.getPath("userData"), HERMES_IMPORT_LINKS_FILE),
    () => serverTimezone.effective(),
  );
  const instanceTransfer = new InstanceTransferService({
    agents: service,
    userDataPath: workspaceData,
    skills: { library: () => skills.requireLocalLibrary(), installLocal: (input) => skills.installLocal(input) },
    sharedRoot: store.sharedRoot,
    channelActor: () => host.channelActor(),
    webhookRoutines: {
      list: (owner) => events.listRoutines({ owner }),
      save: (input) => events.saveRoutine(input),
    },
    preferences: {
      notificationLevel: (agentId) => agentNotificationLevels.levels(OWNER_NOTIFICATION_KEY).get(agentId) ?? null,
      setNotificationLevel: (agentId, level) => agentNotificationLevels.set(OWNER_NOTIFICATION_KEY, { agentId, level }),
      pinned: (agentId) =>
        sidebarPins.snapshot(OWNER_PIN_KEY).items.some((pin) => pin.kind === "agent" && pin.id === agentId),
      pin: (agentId) =>
        sidebarPins.set(OWNER_PIN_KEY, [...sidebarPins.snapshot(OWNER_PIN_KEY).items, { kind: "agent", id: agentId }]),
      folderPinned: (agentId) =>
        (sidebarPins.snapshot(OWNER_PIN_KEY).folderItems ?? []).some(
          (pin) => pin.kind === "agent" && pin.id === agentId,
        ),
      folderPin: (agentId) => {
        const current = sidebarPins.snapshot(OWNER_PIN_KEY);
        return sidebarPins.set(OWNER_PIN_KEY, current.items, undefined, [
          ...(current.folderItems ?? []),
          { kind: "agent", id: agentId },
        ]);
      },
      autoApproves: (agentId) => approvalAutomation.autoApproves(agentId),
      setAutoApprove: (agentId, autoApprove) => approvalAutomation.set({ agentId, autoApprove }),
      apiKeyNames: (agentId) =>
        agentApiKeys
          .list(agentId)
          .pipe(Effect.map((keys) => keys.filter((key) => key.source !== "vault").map((key) => key.name))),
    },
    ownerMemberId: () => (teamStore.configured ? teamStore.getOwnerMemberId() : null),
    memberPreferences: {
      read: () =>
        (teamStore.configured ? teamStore.memberAccounts() : [])
          .filter((member) => !member.owner)
          .map(({ memberId, accountId }) => ({
            accountId,
            server: agentNotificationLevels.serverLevel(memberId),
            agents: [...agentNotificationLevels.levels(memberId)].map(([agentId, level]) => ({ agentId, level })),
            pins: sidebarPins.snapshot(memberId).items,
            folderPins: sidebarPins.snapshot(memberId).folderItems ?? [],
          })),
      apply: (preferences, owner) =>
        Effect.gen(function* () {
          const member = (teamStore.configured ? teamStore.memberAccounts() : []).find(
            (candidate) => candidate.accountId === preferences.accountId,
          );
          if (!member || (member.owner && !owner)) return false;
          const levelKey = member.owner ? OWNER_NOTIFICATION_KEY : member.memberId;
          const pinKey = member.owner ? OWNER_PIN_KEY : member.memberId;
          if (preferences.server !== null) yield* agentNotificationLevels.setServer(levelKey, preferences.server);
          for (const choice of preferences.agents) yield* agentNotificationLevels.set(levelKey, choice);
          const current = sidebarPins.snapshot(pinKey);
          const added = newPins(current.items, preferences.pins);
          const folderCurrent = current.folderItems ?? [];
          const folderAdded = newPins(folderCurrent, preferences.folderPins);
          if (added.length > 0 || folderAdded.length > 0)
            yield* sidebarPins.set(
              pinKey,
              [...current.items, ...added],
              undefined,
              folderAdded.length > 0 ? [...folderCurrent, ...folderAdded] : undefined,
            );
          return true;
        }),
    },
    sharedSkills: (() => {
      const library = Effect.try({ try: () => skills.requireLocalLibrary(), catch: (cause) => cause });
      return {
        list: () =>
          library.pipe(
            Effect.flatMap((local) => local.listWithUnreadable()),
            Effect.map(({ skills, unreadable }) => ({
              skills: skills.map(({ id, slug, name, version }) => ({ id, slug, name, version })),
              unreadable: unreadable.map(({ skillId }) => skillId),
            })),
          ),
        assigned: (agentIds: readonly string[]) =>
          Effect.forEach(agentIds, (agentId) =>
            skills.lockedSkillIds(agentId).pipe(Effect.orElseSucceed(() => [])),
          ).pipe(Effect.map((ids) => new Set(ids.flat()))),
        bundle: (id: string, version: number) => library.pipe(Effect.flatMap((local) => local.bundle(id, version))),
        add: (bytes: Uint8Array) => library.pipe(Effect.flatMap((local) => local.createFromBundle(bytes))),
      };
    })(),
    serverIdentity: {
      read: () => {
        const identity = teamStore.configured ? teamStore.getIdentity() : null;
        if (!identity) return null;
        const logo = teamStore.resolveLogo();
        return { name: identity.serverName, logo: logo ? { path: logo.path, mimeType: logo.mimeType } : null };
      },
      save: (input) => host.updateIdentity(input),
    },
    serverPreferences: {
      timezone: { get: () => serverTimezone.get().timezone, set: (timezone) => serverTimezone.set(timezone) },
      personality: { get: () => serverPersonality.get(), set: (personality) => serverPersonality.set(personality) },
      sharedInstructions: {
        get: () => serverSharedInstructions.get(),
        set: (instructions) => serverSharedInstructions.set(instructions),
      },
      busyMessageMode: { get: () => busyMessageMode.get(), set: (mode) => busyMessageMode.set(mode) },
      agentDefaults: {
        get: () => agentDefaults.get(),
        set: (defaults) => {
          const previous = agentDefaults.get();
          return agentDefaults
            .set(defaults)
            .pipe(Effect.tap(() => Effect.sync(() => service.agentDefaultsChanged(previous))));
        },
      },
      memoryLimit: { get: () => agentMemoryLimit.get(), set: (limit) => agentMemoryLimit.set(limit) },
      memoryReview: { get: () => memoryReview.get(), set: (review) => memoryReview.set(review) },
      skillLearning: { get: () => skillLearning.get(), set: (mode) => skillLearning.set(mode) },
      promptCacheTtl: { get: () => promptCacheTtl.get().ttl, set: (ttl) => promptCacheTtl.set(ttl) },
      ownerNotificationLevel: {
        get: () => agentNotificationLevels.serverLevel(OWNER_NOTIFICATION_KEY),
        set: (level) => agentNotificationLevels.setServer(OWNER_NOTIFICATION_KEY, level),
      },
      browsingMemory: { get: () => browsingMemory.get(), set: (value) => browsingMemory.set(value) },
      claudeUserSetup: {
        get: () => claudeUserSetupSetting.get().enabled,
        set: (enabled) => claudeUserSetupSetting.set(enabled),
      },
      cacheExpiryCompaction: {
        get: () => cacheExpiryCompaction.get().enabled,
        set: (enabled) => cacheExpiryCompactionSetting.set(enabled),
      },
      backgroundCompaction: {
        get: () => backgroundCompaction.get().enabled,
        set: (enabled) => backgroundCompactionSetting.set(enabled),
      },
      promptSuggestions: {
        get: () => promptSuggestions.get().enabled,
        set: (enabled) => promptSuggestionsSetting.set(enabled),
      },
      mediaApprovalCredits: {
        get: () => mediaApprovalCredits.get(),
        set: (setting) => mediaApprovalCreditsSetting.set(setting),
      },
      claudeCompactWindow: {
        get: () => claudeCompactWindowSetting.get().tokens,
        set: (tokens) => claudeCompactWindowSetting.set(tokens),
      },
      contextCompactionSizes: {
        get: () =>
          transferredContextCompactionSizes(contextCompactionSizes.get().sizes, claudeCompactWindow.get().tokens),
        set: (sizes) =>
          Effect.forEach(sizes, (size) => contextCompactionSizesSetting.set(size.provider, size.tokens), {
            discard: true,
          }),
      },
      machineAlerts: { get: () => machineAlerts.alerts(), set: (settings) => machineAlerts.setAlerts(settings) },
      modelVisibility: {
        get: () => modelVisibility.hiddenModels(),
        set: (models) => modelVisibility.replaceHidden(models),
      },
      turnLimits: {
        get: () => {
          const { turnLimit, agentTaskLimit } = hostTurnLimits.get();
          return { turnLimit, agentTaskLimit };
        },
        set: (limits) => hostTurnLimits.set(limits),
      },
      googleAppsUsage: {
        get: () => googleAppsAllowance.transferState(),
        set: (state) => googleAppsAllowance.receiveTransfer(state),
      },
    },
    appVersion: app.getVersion(),
    uploadDirectory: join(app.getPath("userData"), "instance-transfer-uploads"),
    timezone: () => serverTimezone.effective(),
    settings: {
      mcpServers: () => service.listMcpServers(),
      listedMcpServers: () => pluginCatalog.servers().filter((server) => server.transport === "http"),
      saveMcpServer: (config) => service.saveMcpServer({ config }),
      customProviders: () => customProviderChanges.list(),
      saveCustomProvider: (input) => customProviderChanges.save(input),
      customAgents: () => customAgentChanges.list(),
      providersOff: () => providerUse.off(),
      sidebar: () => sidebarLayout.getSnapshot(),
      mutateSidebar: (action) => sidebarLayout.mutate(action, service.sidebarChatIds()),
      routineFlowLinks: (agentId) => routineFlowRuntime.canvas(agentId).pipe(Effect.map((canvas) => canvas.links)),
      connectRoutineFlow: (input) => routineFlowRuntime.connect(input),
      routineFlowPositions: (agentId) =>
        routineFlowRuntime.canvas(agentId).pipe(Effect.map((canvas) => canvas.positions)),
      saveRoutineFlowPosition: (input) => routineFlowRuntime.savePosition(input),
      workflows: {
        workflows: () =>
          workflowRuntime.listWithGraphs().pipe(
            Effect.map((list) =>
              list.map(({ summary, graph, needsNewerApp }) => ({
                title: summary.title,
                graph,
                ...(needsNewerApp ? { needsNewerApp } : {}),
              })),
            ),
          ),
        createWorkflow: (input) => workflowRuntime.createCopy(input),
      },
      signedInProviders: () =>
        (service.getStatus().providers ?? [])
          .filter((provider) => provider.state === "available" && !provider.off)
          .map((provider) => provider.id),
    },
  });
  const mcpHostSignIns = new McpHostSignIns({ service, browser });
  const providerSignIns = new ProviderHostSignIns({ service, browser });
  const localSignInPages = new LocalSignInPages(
    (provider) =>
      service.getStatus().providers?.some((row) => row.id === provider && row.connectionState === "connecting") ??
      false,
  );
  const providerAccountsHost = new ProviderAccountsHost({ service, browser });
  const signInRelayHost = new SignInRelayHost({
    mcp: mcpHostSignIns,
    providers: providerSignIns,
    accounts: providerAccountsHost,
    receiveMcpGrant: (state, code) => mcpOAuth.receiveAuthorizationCode(state, code),
    receiveMcpRefusal: (state) => mcpOAuth.refuseAuthorization(state),
    cancelMcpSignInPage: (state) => mcpOAuth.cancelSignInPage(state),
    printedLink: (agentId, url) =>
      agentPrintedLink(
        store.database.searchConversationMessages(url, agentId, undefined, 20).results.map(({ message }) => message),
        url,
        Date.now(),
      ),
    atHost: (sessionId) => localServerChild !== null && teamStore.isStoredOwnerSession(sessionId),
    returnOrigin: (client) => {
      const apiOrigin = new URL(centralAuthApiUrl()).origin;
      const phoneOrigin = readMobileConnectApiUrl(process.env.OPENBOT_MOBILE_AUTH_API_URL, apiOrigin);
      return client === "app" && phoneOrigin !== apiOrigin ? phoneOrigin : agentTemplateShareOrigin(apiOrigin);
    },
  });
  teardown.push(TEARDOWN_ORDER.mcpHostSignIns, "MCP sign-ins of joined servers", () =>
    Effect.runPromise(mcpHostSignIns.close()),
  );
  teardown.push(TEARDOWN_ORDER.providerAccountsHost, "Provider account sign-ins of joined servers", () =>
    Effect.runPromise(providerAccountsHost.close()),
  );
  teardown.push(TEARDOWN_ORDER.providerHostSignIns, "Provider sign-ins of joined servers", () =>
    Effect.runPromise(providerSignIns.close()),
  );
  const providerHostSignIns = process.platform === "linux" ? providerSignIns : undefined;
  const pushNotificationStore = new PushNotificationStore(join(app.getPath("userData"), PUSH_NOTIFICATION_FILE));
  await runCauseEffect(pushNotificationStore.load());
  let localServersForTeam: LocalServers | null = null;
  const availableLocalServers = () =>
    Effect.suspend(() =>
      localServersForTeam
        ? Effect.succeed(localServersForTeam)
        : Effect.fail(new RemoteWorkflowError({ cause: new Error(sourceText("error.team.localServersUnsupported")) })),
    );
  const awaySeconds = app.isPackaged ? Number.NaN : Number(process.env.OPENBOT_DEV_AWAY_SECONDS);
  const awayAfterMs = Number.isInteger(awaySeconds) && awaySeconds > 0 ? awaySeconds * 1_000 : DESKTOP_USE_MS;
  const computerIdle = createComputerIdle(
    (contents) =>
      windows.getMainWindow()?.webContents === contents ||
      windows.getSecondaryWindows().some((secondary) => secondary.webContents === contents),
  );
  const localServerMembers = new LocalServerMembers(() => process.stdout.write(formatLocalServerMembersRequest()));
  const mcpAccess: McpAccessControl = {
    revision: () => mcpAccessStore.revision(),
    get: (mcpServerId) => mcpAccessStore.get(mcpServerId),
    set: (change, existing) =>
      Effect.suspend(() => {
        const before = mcpAccessStore.get(change.mcpServerId).agents;
        return mcpAccessStore
          .set(change, existing)
          .pipe(
            Effect.andThen(
              sameMcpAgents(before, change.access.agents)
                ? Effect.void
                : service.refreshAllAgentRuntimes(
                    mcpAgentsOnlyAdded(before, change.access.agents) ? "after-background-work" : "now",
                  ),
            ),
          );
      }),
    remove: (mcpServerId) => mcpAccessStore.remove(mcpServerId),
    limitNewServer: (mcpServerId, agents) => mcpAccessStore.limitNewServer(mcpServerId, agents),
    memberServersLimited: () => mcpAccessStore.memberServersLimited(),
    limitMemberServers: (limits) => mcpAccessStore.limitMemberServers(limits),
  };
  const agentHostSettings = createAgentHostSettings({
    agents: service,
    busyMessageMode,
    agentDefaults,
    mcpAccess,
    voiceAudio,
    email,
  });
  const remoteDesktopRuntimeCredentials = { username: "openbot", password: randomBytes(32).toString("base64url") };
  const attachmentPreviews = new AttachmentPreviews(join(app.getPath("userData"), "attachment-previews"));
  const resolveHostOwner = () => {
    const state = centralAuth.getState();
    if (state.status !== "signed_in") return null;
    const storedOwner = teamStore.getOwnerAnalyticsIdentity();
    if (storedOwner) return storedOwner.id === state.user.id ? storedOwner : null;
    const ownerEmail = teamStore.getOwnerEmail();
    return !teamStore.configured || ownerEmail?.trim().toLowerCase() === state.user.email.trim().toLowerCase()
      ? state.user
      : null;
  };
  const accountActivity = new HostAccountActivity({
    analyticsOn: analyticsOnAtStart,
    resolveOwner: resolveHostOwner,
    memberAccountId: (memberId) => teamStore.getMemberAccountId(memberId),
    send: (accounts) =>
      centralAuth.requestAuthorized(
        ACCOUNT_ACTIVITY_PATH,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accounts }) },
        (value) => value,
      ),
  });
  const serverUsage = runsAsServer
    ? new ServerUsageReporter({
        path: join(app.getPath("userData"), "server-usage.json"),
        analyticsOn: analyticsOnAtStart,
        canSend: () => resolveHostOwner() !== null && Boolean(teamStore.getIdentity()?.serverId),
        send: (report) =>
          centralAuth.requestAuthorized(
            SERVER_USAGE_PATH,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ serverId: teamStore.getIdentity()?.serverId, ...report }),
            },
            (value) => value,
          ),
      })
    : null;
  if (serverUsage) {
    Effect.runFork(
      serverUsage
        .start()
        .pipe(
          Effect.catch((error) =>
            Effect.sync(() => logger.warn("The server usage counts could not start.", toLogValue(error))),
          ),
        ),
    );
    teardown.push(TEARDOWN_ORDER.serverUsage, "server usage counts", () => Effect.runPromise(serverUsage.stop()));
  }
  agentEventHandlers.push((event) => {
    if (event.type !== "turn-started") return;
    accountActivity.turnStarted();
    serverUsage?.aiTask();
  });
  let watchCommands: WatchRelayCommands | null = null;
  const watchRelay = new WatchRelayService({
    hostId: () => teamStore.getIdentity()?.serverId ?? null,
    key: loadWatchRelayKey(join(app.getPath("userData"), WATCH_RELAY_KEY_FILE), secretCipher),
    wanted: createWatchRelayWantedStore(join(app.getPath("userData"), WATCH_RELAY_WANTED_FILE)),
    ingress: signalIngress,
    verifyTicket: (ticket) => centralAuth.verifyWatchTicket(ticket),
    member: (membershipId, role) => {
      const ownerId = role === "owner" ? teamStore.getOwnerMemberId() : null;
      return teamStore.getMember(membershipId) ?? (ownerId ? teamStore.getMember(ownerId) : null);
    },
    commands: () => watchCommands,
  });
  teardown.push(TEARDOWN_ORDER.watchRelay, "the Apple Watch relay", () => Effect.runPromise(watchRelay.dispose()));
  let liveActivityOverSocket: (push: LiveActivityRelayPush) => Effect.Effect<HostLiveActivityResult | null> = () =>
    Effect.succeed(null);
  const geminiLive = geminiLiveHost(service, geminiLiveKeys);
  const host = new HostService({
    defaultServerDeleted,
    watchRelay,
    pluginCatalogLoaded: () => pluginCatalog.loaded(),
    onMemberUse: (memberId, client) => {
      accountActivity.memberUsed(memberId);
      serverUsage?.memberUsed(memberId, client);
    },
    onClientMessage: (client) => serverUsage?.clientMessage(client),
    appVersion: app.getVersion(),
    store: teamStore,
    agents: service,
    signInWaits: service.signInWaits,
    workflowNotices,
    taskReports: service,
    agentsReady: () => agentInitialization.awaitRoster(),
    events,
    skills,
    sidebarLayout,
    mailbox,
    attachmentPreviews,
    browser,
    chat: teamChatStore,
    channels: service.channels,
    mcpServers: service,
    mcpServerOwners,
    mcpAccess,
    openbotMcp,
    mcpSignIns: mcpHostSignIns,
    signInRelay: signInRelayHost,
    connectors: { github: githubConnector, messaging },
    onePasswordConnector,
    bitwardenConnector,
    passwordManagers,
    vault,
    nearWallet,
    providerHostSignIns,
    providerAccounts: providerAccountsHost,
    providerUsageResets: service,
    providerSignOut: service,
    storage: storageUsage,
    libraryFolders: libraryFoldersService,
    dashboard: dashboardService,
    dashboardPages: dashboardPagesService,
    customWidgets,
    workflowFolders: workflowFoldersService,
    machine: machineAlerts,
    backgroundProcesses: {
      list: () => listBackgroundProcesses(process.platform, service.listAgents()),
      stop: (id) => stopBackgroundProcess(process.platform, id),
    },
    liveVoice: {
      prepareVoiceAgent: (agentId) => service.prepareVoiceAgent(agentId),
      startLiveVoice: (input, voice, owner) => service.startLiveVoice(input, voice, owner),
      stopLiveVoice: (sessionId, memberId) => service.stopLiveVoice(sessionId, memberId),
      subscribe: (listener) => {
        service.on("liveVoice", listener);
        return () => service.off("liveVoice", listener);
      },
    },
    geminiLive,
    clientBrowser,
    clientComputer,
    voiceTranscription: {
      transcribe: (audio) => {
        if (voiceServer.dictates()) return voiceServer.transcribe(audio, voice.getSettings().language);
        return voice.getModelStatus().pipe(
          Effect.flatMap((status) => {
            if (status.phase === "ready" && (isLocalVoiceModelId(status.modelId) || isGroqVoiceModelId(status.modelId)))
              return voice.transcribe(audio);
            const local = isLocalVoiceModelId(status.modelId);
            const download =
              local && (status.phase === "missing" || (status.phase === "error" && voice.hasLocalRuntime()));
            const preparing = download || (local && status.phase === "downloading");
            const refusal = Effect.fail(
              new VoiceOperationError({
                cause: new Error(sourceText(preparing ? "error.voice.host.preparing" : "error.voice.host.notSetUp")),
              }),
            );
            return download
              ? Effect.forkDetach(Effect.ignore(voice.prepareModel())).pipe(Effect.andThen(refusal))
              : refusal;
          }),
        );
      },
    },
    hostedSites,
    agentImport,
    hermesImport: {
      read: () => hermesImport.stage(hermesRoot()),
      apply: (input) => hermesImport.apply(input),
      discard: (token) => hermesImport.discard(token),
    },
    instanceTransfer,
    routineFlows: routineFlowRuntime,
    workflows: {
      ...workflowRuntime,
      rotateWorkflowSecret: (input) => events.rotateWorkflowSecret(input),
      github: workflowGitHub,
      files: workflowFiles,
    },
    crm,
    email,
    hiddenAgents: service,
    routineRunPlaces: service.routineRecords,
    agentNotificationLevels,
    notificationRules,
    sidebarPins,
    agentAccess,
    serverAudit,
    agentTasks: service,
    workflowBuilder: service,
    browserProfiles,
    focusUse: hostedServer !== null,
    agentCount: () => store.agentCount(),
    admin: {
      agents: agentAdminSettings,
      agentHost: agentHostSettings,
      agentDefaults: agentDefaultsSettings,
      folders: agentFolders,
      channelFolders,
      instructions: agentInstructions,
      sessionSettings: service,
      acpRegistry,
      customAgents: customAgentChanges,
      skills,
      sharedTables: service,
      marketplaceAgents,
      agentTemplates,
      providers: {
        service,
        credentials: providerCredentials,
        runtimes: providerRuntimes,
        customProviders: customProviderChanges,
        pasteSignIn: pasteCodeLoginSupported(),
      },
      release: hostRelease,
      update: {
        snapshot: () => scheduledUpdate().snapshot(),
        check: () => scheduledUpdate().check(),
        start: (member, mode) => scheduledUpdate().start(member, mode),
        requestWhenIdle: (member) => scheduledUpdate().requestWhenIdle(member),
        cancel: () => scheduledUpdate().cancel(),
        changeSettings: (change) => scheduledUpdate().changeSettings(change),
        earlyAccess: () => scheduledUpdate().earlyAccess(),
        changeEarlyAccess: (earlyAccess) => scheduledUpdate().changeEarlyAccess(earlyAccess),
      },
      timezone: serverTimezone,
      signalHome: hostSignalHome,
      ...(hostedServer || serverModeEnvironment || localServerChild
        ? {
            voiceModel: {
              snapshot: () => hostVoiceModel.snapshot(),
              change: (change: HostVoiceModelChange) => hostVoiceModel.change(change),
            },
          }
        : {}),
      turnLimits: hostTurnLimits,
      agentLimit: hostAgentLimit,
      ...(serverModeEnvironment || hostedServer
        ? {
            restart: {
              request: (memberId) => {
                logger.info(`Member ${memberId} asked this server to restart.`);
                setImmediate(() => app.quit());
              },
            },
          }
        : {}),
      ...(serverModeEnvironment && !hostedServer ? { ownerTransfer: true as const } : {}),
      personality: serverPersonality,
      sharedInstructions: serverSharedInstructions,
      memoryLimit: agentMemoryLimitSetting,
      memoryReview,
      skillLearning,
      browsingMemory,
      remoteChatContent,
      promptCacheTtl,
      claudeUserSetup: claudeUserSetupSetting,
      cacheExpiryCompaction: cacheExpiryCompactionSetting,
      backgroundCompaction: backgroundCompactionSetting,
      promptSuggestions: promptSuggestionsSetting,
      voiceAudio,
      mediaApprovalCredits: mediaApprovalCreditsSetting,
      googleAppsUsage: googleAppsAllowance,
      creditAsks,
      claudeCompactWindow: claudeCompactWindowSetting,
      contextCompactionSizes: contextCompactionSizesSetting,
      providerEnvironment: providerEnvironmentSetting,
      providerDetection: { detection: providerDetection, settings: providerDetectionSettings },
      modelVisibility,
      defaultProvider: {
        get: () =>
          readSetupState(setupFile).pipe(
            Effect.map((state) => ({
              provider: service.preferredProvider(),
              model: state.preferredProvider === service.preferredProvider() ? state.preferredModel : null,
            })),
          ),
        set: (input) =>
          readSetupState(setupFile).pipe(
            Effect.flatMap((before) => saveAnalyticsDefault(analyticsPreferenceFile, before.completed)),
            Effect.flatMap(() => writeSetupState(setupFile, input)),
            Effect.tap(() => service.setPreferredProvider(input.preferredProvider, input.preferredModel)),
            Effect.tap((state) =>
              Effect.sync(() => {
                for (const window of BrowserWindow.getAllWindows())
                  sendToRenderer(window, IPC_ENDPOINTS.app.setupState, state);
              }),
            ),
            Effect.map((state) => ({ provider: state.preferredProvider, model: state.preferredModel })),
          ),
      },
      routineResults: routineResultRuntime,
      routineRunCommand: service,
      ...(localServerChild || serverModeEnvironment || hostedServer
        ? {}
        : {
            localServers: {
              list: () => Effect.suspend(() => availableLocalServers().pipe(Effect.map((servers) => servers.list()))),
              create: (name: string) =>
                availableLocalServers().pipe(
                  Effect.flatMap((servers) =>
                    servers.create(name, "device").pipe(
                      Effect.mapError(({ cause }) => new RemoteWorkflowError({ cause })),
                      Effect.map(
                        (summary) =>
                          servers.list().servers.find((server) => server.serverId === summary.id) ?? {
                            serverId: summary.id,
                            name: summary.name,
                            published: false,
                          },
                      ),
                    ),
                  ),
                ),
              delete: (serverId: string) =>
                availableLocalServers().pipe(
                  Effect.flatMap((servers) =>
                    servers
                      .delete(serverId, "device")
                      .pipe(Effect.mapError(({ cause }) => new RemoteWorkflowError({ cause }))),
                  ),
                ),
            },
          }),
    },
    mcpToolRuntimePreparation: {
      startToolRuntimes: () => {
        Effect.runFork(providerRuntimes.ensureToolRuntimes());
      },
      ensureToolRuntimesReady: () => providerRuntimes.ensureToolRuntimesReady(),
      toolRuntimes: () => providerRuntimes.mcpToolRuntimes(),
    },
    teamWebRtcBridge,
    peerMemberChanged: browserEgress.peerMemberChanged,
    privateNetwork: () => remoteNetworkRoute.get().route === "private",
    registerRemoteHost: (input) => {
      const account = centralAuth.getState();
      if (account.status === "signed_in" && defaultServer?.shouldRegister(account.user.id, input.hostId))
        return centralAuth.registerRemoteHost({ ...input, automatic: false }).pipe(
          toRemoteWorkflowError,
          Effect.tap(() => defaultServer.registered(input.hostId)),
        );
      return centralAuth.registerRemoteHost(input).pipe(toRemoteWorkflowError);
    },
    handOverRemoteHostKey: (hostId, handover) =>
      centralAuth.handOverRemoteHostKey(hostId, handover).pipe(toRemoteWorkflowError),
    onKeyRotated: () => remoteServers.requestDirectoryRefresh(),
    issueRemoteHostTicket: (hostId, home) =>
      centralAuth
        .issueRemoteHostTicket(hostId, home && { ...home, preferredSignalHome: hostSignalHome.preferred() })
        .pipe(toRemoteWorkflowError),
    preferredSignalHome: () => hostSignalHome.preferred(),
    signalHomeAnswers: (home) => hostSignalHome.answers(home),
    signalUrlAnswers: (signalUrl) => hostSignalHome.urlAnswers(signalUrl),
    ...(serverModeEnvironment && !hostedServer
      ? {
          requestTransferredOwnerSession: (hostId: string) =>
            centralAuth.requestTransferredOwnerSession(hostId).pipe(toRemoteWorkflowError),
          applyTransferredOwnerSession: (hostId: string, session: { sessionToken: string; user: CentralAuthUser }) =>
            centralAuth.applyTransferredOwnerSession(hostId, session).pipe(toRemoteWorkflowError),
        }
      : {}),
    sendLiveActivityPush: (hostId, push) =>
      sendLiveActivityWithFallback(
        Effect.suspend(() => liveActivityOverSocket(push)),
        centralAuth.sendLiveActivityPush(hostId, push).pipe(toRemoteWorkflowError),
        (cause) => new RemoteWorkflowError({ cause }),
      ),
    sendAndroidLiveUpdate: (hostId, push) =>
      centralAuth.sendAndroidLiveUpdate(hostId, push).pipe(toRemoteWorkflowError),
    sendPushNotification: (hostId, push) => centralAuth.sendPushNotification(hostId, push).pipe(toRemoteWorkflowError),
    pushNotificationStore,
    awayAfterMs,
    hostComputerInUse: (event, away) => {
      const window = windows.getMainWindow();
      if (!window || window.isDestroyed()) return false;
      if (powerMonitor.getSystemIdleState(Math.ceil(away / 1_000)) !== "active") return false;
      if (computerIdle.seconds() * 1_000 >= away) return false;
      if (window.isFocused()) return true;
      if (!event || !Notification.isSupported()) return false;
      const local = remoteServers.list().find((server) => server.id === LOCAL_SERVER_ID);
      const rules = notificationRules.savedRules(OWNER_NOTIFICATION_KEY);
      if (rules) {
        const thread = event.type === "thread-turn-completed" ? event : null;
        const shown = thread ? thread.turn : event;
        const threadId = agentEventRequestThread(shown);
        return (
          desktopRulesAgentEventLevel(shown, local, notificationPreference.get().desktopNotifications, rules, {
            now: Date.now(),
            sideThread: thread !== null && !thread.routine,
            channelId: threadId === null ? null : (host.channelForThread(threadId)?.id ?? null),
            hiddenAgentIds: new Set(service.listHiddenAgents().agents.map((agent) => agent.agentId)),
          }) !== null
        );
      }
      return desktopShowsAgentEvent(
        event,
        local,
        notificationPreference.get().desktopNotifications,
        agentNotificationLevels.levels(OWNER_NOTIFICATION_KEY),
      );
    },
    verifyRemoteSessionTicket: (ticket) => centralAuth.verifyRemoteSessionTicket(ticket).pipe(toRemoteWorkflowError),
    teamHostLink: {
      allowed: (peerHostId) => openbotMcp.linkAllowed(peerHostId),
      handle: (peerHostId, body) => openbotMcp.handleLink(peerHostId, body),
    },
    endRemoteSession: (sessionId) => centralAuth.endRemoteSession(sessionId).pipe(toRemoteWorkflowError),
    remoteControlPlaneUrl: centralAuth.resolveApiUrl("/"),
    createRemoteInvite: (hostId, input) => centralAuth.createRemoteInvite(hostId, input).pipe(toRemoteWorkflowError),
    listRemoteInvites: (hostId) => centralAuth.listRemoteInvites(hostId).pipe(toRemoteWorkflowError),
    revokeRemoteInvite: (inviteId) => centralAuth.revokeRemoteInvite(inviteId).pipe(toRemoteWorkflowError),
    listRemoteMembers: localServerChild
      ? () => localServerMembers.list()
      : (hostId) => centralAuth.listRemoteMembers(hostId).pipe(toRemoteWorkflowError),
    updateRemoteMember: (hostId, membershipId, role, reactivate) =>
      centralAuth.updateRemoteMember(hostId, membershipId, role, reactivate).pipe(toRemoteWorkflowError),
    removeRemoteMember: (hostId, membershipId) =>
      centralAuth.removeRemoteMember(hostId, membershipId).pipe(toRemoteWorkflowError),
    updateRemoteHostLogo: (hostId, image, version) =>
      centralAuth.updateRemoteHostLogo(hostId, image, version).pipe(toRemoteWorkflowError),
    updateRemoteHostAppearance: (hostId, appearance) =>
      centralAuth.updateRemoteHostAppearance(hostId, appearance).pipe(toRemoteWorkflowError),
    localDevelopmentHost: developmentRemoteRole === "host",
    passwordOwner: localServerChild !== null,
    logDirectory: join(app.getPath("userData"), "logs", "remote"),
    removeLegacyRemoteDesktopCredential: () =>
      Effect.tryPromise({
        try: async () => {
          const credentialPath = join(app.getPath("userData"), LEGACY_REMOTE_DESKTOP_CREDENTIAL_FILE);
          await Promise.all([rm(credentialPath, { force: true }), rm(`${credentialPath}.tmp`, { force: true })]);
        },
        catch: (cause) => new RemoteWorkflowError({ cause }),
      }),
    getSignedInUser: () => centralAuth.getSignedInUser(),
    redeemCentralTicket: (ticket, serverId) =>
      centralAuth.redeemTeamAuthTicket(ticket, serverId).pipe(toRemoteWorkflowError),
    sendTeamInviteEmail: (input) => centralAuth.sendTeamInviteEmail(input).pipe(toRemoteWorkflowError),
    platform: process.platform === "darwin" || process.platform === "win32" ? process.platform : "linux",
    unattended: false,
    remoteDesktopRuntimePaths: remoteDesktopRuntime,
    systemVersion: process.getSystemVersion(),
    remoteControlPolicy,
    ...(hostedServer || serverModeEnvironment || localServerChild
      ? {}
      : {
          askRemoteControl: createRemoteControlQuestion({
            translate: language.translate,
            ensureMainWindow: windows.ensureMainWindow,
            presentMainWindow: showMainWindow,
          }),
        }),
    openRemoteDesktopSetup: (action, appPath) =>
      Effect.tryPromise({
        try: async () => {
          if (action === "reveal") shell.showItemInFolder(appPath);
          else {
            await shell.openExternal(MAC_PERMISSION_URLS[action]);
            await Effect.runPromise(computerUsePermissionHelp.show(action, { sunshineAppPath: appPath }));
          }
        },
        catch: (cause) => new RemoteWorkflowError({ cause }),
      }),
    remoteDesktopStateDirectory: join(app.getPath("userData"), "remote-desktop-runtime"),
    getRemoteDesktopRuntimeCredentials: () => Effect.succeed(remoteDesktopRuntimeCredentials),
    remoteDesktopScreenLocked: () => powerMonitor.getSystemIdleState(1) === "locked",
    wakeRemoteDesktopScreen: () => {
      execFile("/usr/bin/caffeinate", ["-u", "-t", "5"], () => undefined).unref();
    },
    getRemoteDesktopDisplays: () => {
      const primaryId = screen.getPrimaryDisplay().id;
      return screen.getAllDisplays().map((display, index) => ({
        id: String(display.id),
        label: display.label || `Display ${index + 1}`,
        width: display.size.width,
        height: display.size.height,
        primary: display.id === primaryId,
      }));
    },
    getRemoteDesktopDisplayScreenOrigin: (displayId) => {
      if (process.platform !== "win32") return undefined;
      const display = screen.getAllDisplays().find((candidate) => String(candidate.id) === displayId);
      return display ? screen.dipToScreenPoint({ x: display.bounds.x, y: display.bounds.y }) : undefined;
    },
    writeRemoteDesktopClipboard: (text) => clipboard.writeText(text),
    getRemoteDesktopIceServers: () =>
      Effect.try({
        try: () => {
          if (developmentRemoteRole === "host" || remoteNetworkRoute.get().route === "private") return [];
          const identity = teamStore.getIdentity();
          if (!identity) throw new Error(sourceText("error.app.remoteIdentityUnavailable"));
          const iceServers = teamWebRtcBridge.getIceServers(identity.serverId);
          if (iceServers.length === 0) throw new Error(sourceText("error.app.iceServersMissing"));
          return iceServers;
        },
        catch: (cause) => new RemoteWorkflowError({ cause }),
      }),
  });
  teardown.push(TEARDOWN_ORDER.host, "the local host", () => runCauseEffect(host.shutdown()));
  providerAccountsHost.watchChanges(service, () => host.providerAccountsListening());
  const hostLive = ManagedRuntime.make(
    HostLiveConnection.layer({
      apiUrl: () => centralAuth.resolveApiUrl("/"),
      target: () => {
        if (localServerChild && !host.localServerPublished()) return null;
        const status = host.getStatus();
        if (status.phase !== "online" || !status.serverId) return null;
        const credential = centralAuth.hostSiteCredential(status.serverId);
        return credential ? { hostId: status.serverId, credential: credential.machineToken } : null;
      },
      resolveProxy: resolveSessionProxy,
      warn: (message) => logger.warn(message),
    }),
  );
  liveActivityOverSocket = (push) =>
    Effect.tryPromise((signal) =>
      hostLive.runPromise(
        HostLiveConnection.use((connection) => connection.sendLiveActivity(push)),
        { signal },
      ),
    ).pipe(Effect.orElseSucceed(() => null));
  let hostLiveSignedIn = centralAuth.getState().status === "signed_in";
  const refreshHostLive = (restart: boolean) =>
    void hostLive.runPromise(HostLiveConnection.use((connection) => connection.refresh(restart)));
  const hostLiveHostChanged = () => refreshHostLive(false);
  const wakeHostLive = () => void hostLive.runPromise(HostLiveConnection.use((connection) => connection.wake));
  const hostSignalReady = (peerId: string) => {
    if (peerId === host.getStatus().serverId) wakeHostLive();
  };
  const hostLiveAuthChanged = (state: CentralAuthState) => {
    const signedIn = state.status === "signed_in";
    const restart = signedIn !== hostLiveSignedIn;
    hostLiveSignedIn = signedIn;
    refreshHostLive(restart);
  };
  host.on("changed", hostLiveHostChanged);
  teamWebRtcBridge.on("signalReady", hostSignalReady);
  powerMonitor.on("resume", wakeHostLive);
  mainWindow.on("focus", wakeHostLive);
  centralAuth.on("hostCredentialChanged", hostLiveHostChanged);
  centralAuth.on("changed", hostLiveAuthChanged);
  refreshHostLive(false);
  teardown.push(TEARDOWN_ORDER.hostLive, "the host live socket", () => {
    host.off("changed", hostLiveHostChanged);
    teamWebRtcBridge.off("signalReady", hostSignalReady);
    powerMonitor.off("resume", wakeHostLive);
    mainWindow.off("focus", wakeHostLive);
    centralAuth.off("hostCredentialChanged", hostLiveHostChanged);
    centralAuth.off("changed", hostLiveAuthChanged);
    return hostLive.dispose();
  });
  const watchTeamApi = host.watchTeamApi();
  const watchPushHost = <T>(
    send: (hostId: string) => Effect.Effect<T, unknown>,
  ): Effect.Effect<T, WatchWidgetPushFailure> => {
    const hostId = teamStore.getIdentity()?.serverId;
    if (!hostId)
      return Effect.fail(
        new WatchWidgetPushFailure({ cause: new Error(sourceText("error.auth.hostCredentialUnavailable")) }),
      );
    return send(hostId).pipe(Effect.mapError((error) => new WatchWidgetPushFailure({ cause: error })));
  };
  const watchWidgetPush = new WatchWidgetPushService({
    agents: service,
    hiddenAgentIds: (member) => watchTeamApi.hiddenAgentIds(member),
    channels: (member) => visibleWatchChannels(watchTeamApi, member),
    member: (memberId) => teamStore.getMember(memberId),
    send: (push) => watchPushHost((hostId) => centralAuth.sendWatchWidgetPush(hostId, push)),
    sendWear: (push) => watchPushHost((hostId) => centralAuth.sendWatchWearPush(hostId, push)),
    logger,
  });
  teardown.push(TEARDOWN_ORDER.watchWidgetPush, "the watch widget pushes", () =>
    Effect.runPromise(watchWidgetPush.dispose()),
  );
  watchCommands = new WatchRelayCommands(watchTeamApi, { widgetPush: watchWidgetPush });
  signalIngress.handleWatch((delivery) => watchRelay.deliver(delivery));
  Effect.runFork(watchRelay.start());
  const signedInState = centralAuth.getState();
  if (localServerChild) {
  } else if (signedInState.status === "signed_in") {
    await runCauseEffect(host.applySignedInAccount(signedInState.user));
  } else if (signedInState.status === "signed_out") {
    await runCauseEffect(host.applySignedInAccount(null));
  }
  const analyticsPlatform = process.platform;
  if (analyticsPlatform !== "darwin" && analyticsPlatform !== "win32" && analyticsPlatform !== "linux") {
    throw new Error(`Unsupported analytics platform: ${analyticsPlatform}`);
  }
  performance.mark("openbot:services.remote-desktop");
  const analyticsEnabled = (app.isPackaged && appVariant === "production") || analyticsCaptureUrl !== null;
  const analyticsInstallIdFile = join(app.getPath("userData"), ANALYTICS_INSTALL_ID_FILE);
  const readInstallId = () =>
    analyticsEnabled ? readAnalyticsInstallId(analyticsInstallIdFile, Date.now()) : Effect.succeed(null);
  const analyticsInstallId = telemetryPreference.off ? null : await Effect.runPromise(readInstallId());
  const failureReports = analyticsEnabled
    ? new ReportQueue(
        fileReportStorage(join(app.getPath("userData"), "openbot-error-reports-v1.json")),
        openPanelTransport({
          clientId: "6c989975-87ef-4f0c-857e-ab449a65b5c2",
          origin: "openbot-app://app",
          ...(analyticsCaptureUrl ? { endpoint: `${analyticsCaptureUrl}/track` } : {}),
        }),
        {
          surface: "desktop_host",
          app_version: app.getVersion(),
          platform: analyticsPlatform,
          event_schema_version: ANALYTICS_GENERATIONS.desktop_host,
        },
      )
    : undefined;
  const trace = new TraceFile({ directory: join(app.getPath("userData"), "logs") });
  teardown.push(TEARDOWN_ORDER.trace, "the trace file", () => Effect.runPromise(trace.close()));
  const serverResources = hostedServer !== null || serverModeEnvironment !== null;
  if (serverResources) {
    const mainStallStack = MainStallStackCapture.start({
      workerPath: join(__dirname, "main-stall-stack-worker.js"),
      logsDirectory: join(app.getPath("userData"), "logs"),
      appRoot: app.getAppPath(),
    });
    teardown.push(TEARDOWN_ORDER.mainStallStack, "the main stall stack capture", () =>
      Effect.runPromise(mainStallStack.close()),
    );
  }
  const resourceMonitor = new ResourceMonitor({
    userDataPath: app.getPath("userData"),
    server: serverResources,
    trace,
    statementTimings,
    tabProcessIds: () => browser.tabProcessIds(),
    appWindowContents: () => BrowserWindow.getAllWindows().map((window) => window.webContents),
    turnRunning: () => service.earliestRunningTurnStartedAt() !== null,
    appPath: app.getAppPath(),
  });
  teardown.push(TEARDOWN_ORDER.resourceMonitor, "the resource monitor", () =>
    Effect.runPromise(resourceMonitor.close()),
  );
  agentEventHandlers.push((event) => resourceMonitor.observeAgentEvent(event));
  const analytics = new HostAnalytics({
    ...(failureReports ? { reports: failureReports } : {}),
    enabled: analyticsEnabled,
    ...(analyticsCaptureUrl ? { apiUrl: analyticsCaptureUrl } : {}),
    trackingEnabled: analyticsOnAtStart,
    installId: analyticsInstallId,
    appVersion: app.getVersion(),
    platform: analyticsPlatform,
    resolveOwner: resolveHostOwner,
    resolveAgent: (agentId) => service.listAgents().find((agent) => agent.id === agentId) ?? null,
    resolveProviderAuth: (agent) =>
      providerAuthKind(agent, {
        account: (provider) => service.getProviderAccountKind(provider),
        hasApiKey: (provider) => providerCredentials.status(provider) === "saved",
        customProviderIds: () => customProviders.list().map((provider) => provider.id),
        envKey: (name) => Boolean(process.env[name]?.trim()),
      }),
    resolveTurnUsage: (agentId, turnId, since) => service.getTurnUsage(agentId, turnId, since),
    resolveTurnTiming: (turnId) => service.takeTurnTiming(turnId),
    resolveMcpServer: (name) => {
      const configs = service.listMcpServers().filter((server) => isReportedMcpServerName(server.name, name));
      if (configs.length === 0) return null;
      const slugs = new Set(configs.map((config) => catalogPluginSlug(config, pluginCatalog.servers(), homedir())));
      const [slug] = slugs;
      return { slug: slugs.size === 1 && slug ? slug : null };
    },
    resolveRoutineRun: (agentId, routineId, runId) => {
      const run = service.listRoutineRuns({ agentId, routineId }).find((item) => item.id === runId);
      const routine = service.routineRecords.get({ kind: "agent", id: agentId }, routineId);
      if (!run || !routine) return null;
      return {
        runKind: run.kind,
        runSource: run.source ?? null,
        triggerType: routine.trigger.kind === "webhook" ? "webhook" : routine.trigger.schedule.kind,
      };
    },
    resolveInventory: () =>
      collectAnalyticsInventory({
        agents: () => service.listAgents(),
        routines: (agentId) => service.listRoutines(agentId),
        enabledWebhookRoutineCount: (agentId) =>
          service.routineRecords
            .list({ kind: "agent", id: agentId })
            .filter((routine) => routine.active && routine.trigger.kind === "webhook").length,
        webhookRouteCount: () => service.routineRecords.routes.list().length,
        workflowCount: () => workflowStore.list().length,
        skills: (agentId) => skills.listInstalledForChatTags(agentId),
        mcpServers: () => service.listMcpServers(),
        pluginSlug: (config) => catalogPluginSlug(config, pluginCatalog.servers(), homedir()),
        computerUseEnabled: () => cuaDriver.mcpServerForProviders() !== null,
      }),
    inventoryDay: analyticsInventoryDayStore(join(app.getPath("userData"), ANALYTICS_INVENTORY_FILE)),
    resources: resourceMonitor,
    uncleanExit: previousUncleanExit,
  });
  teardown.push(TEARDOWN_ORDER.analytics, "host analytics", () => Effect.runPromise(analytics.close()));
  const applyTelemetry = (state: TelemetryState) => {
    analytics.setInstallId(state.installId);
    accountActivity.setAnalyticsOn(state.analyticsOn);
    serverUsage?.setAnalyticsOn(state.analyticsOn);
    analytics.setTrackingEnabled(state.analyticsOn);
  };
  const telemetry = new TelemetrySwitch({
    path: join(app.getPath("userData"), TELEMETRY_PREFERENCE_FILE),
    off: telemetryPreference.off,
    analyticsWanted: analyticsPreference.enabled,
    installId: analyticsInstallId,
    readInstallId,
    removeInstallId: () => removeFileIfPresent(analyticsInstallIdFile),
    recordOff: () => (localServerChild ? Effect.void : analytics.recordTelemetryOff()),
    changed: (state) => {
      applyTelemetry(state);
      localServersForTeam?.setTelemetryOff(state.off);
      for (const window of BrowserWindow.getAllWindows())
        sendToRenderer(window, IPC_ENDPOINTS.app.telemetryPreference, { off: state.off });
    },
  });
  const analyticsPreferences = new AnalyticsPreferenceService({
    path: analyticsPreferenceFile,
    account: centralAuth,
    server: runsAsServer,
    setTrackingEnabled: (enabled) => applyTelemetry(telemetry.wantAnalytics(enabled)),
    followed: (enabled) => {
      for (const window of BrowserWindow.getAllWindows())
        sendToRenderer(window, IPC_ENDPOINTS.app.analyticsPreference, { enabled });
    },
  });
  teardown.push(TEARDOWN_ORDER.analytics, "the analytics region check", () => analyticsPreferences.dispose());
  analytics.flushPending();
  service.on("failure", (failure) => analytics.handleFailure(failure));
  reportWebhookDelivery = (report) => analytics.handleWebhookDelivery(report);
  resourceMonitor.start(
    () => analytics.checkResources(),
    (profile) => analytics.handleMainLoopProfile(profile),
    (profile) => analytics.handleRendererProfile(profile),
  );
  const startup = localServerChild
    ? null
    : new StartupTiming({
        userDataPath: app.getPath("userData"),
        appVersion: app.getVersion(),
        server: hostedServer !== null || serverModeEnvironment !== null,
        send: (properties) => analytics.handleStartup(properties),
      });
  if (startup) {
    Effect.runFork(startup.recordStart());
    teardown.push(TEARDOWN_ORDER.startupTiming, "the startup timing", () => startup.dispose());
  }
  const connectTrace = new RemoteConnectTrace(
    (span) => trace.record(span),
    (summary) => analytics.handleRemoteConnect(summary),
  );
  const developmentRoundTripMs = app.isPackaged ? 0 : Math.max(0, Number(process.env.OPENBOT_DEV_RTT_MS) || 0);
  const developmentDownlinkKbps = app.isPackaged ? 0 : Math.max(0, Number(process.env.OPENBOT_DEV_DOWNLINK_KBPS) || 0);
  installRemoteSyncProfileSink(
    remoteSyncProfileFile({
      isPackaged: app.isPackaged,
      setting: process.env.OPENBOT_DEV_SYNC_PROFILE,
      userData: app.getPath("userData"),
      roundTripMs: developmentRoundTripMs,
    }),
  );
  const remoteServers = new RemoteServerManager(
    join(app.getPath("userData"), REMOTE_SERVERS_FILE),
    safeStorageCipher("error.app.macSecureStorageUnavailable"),
    {
      createTeamAuthTicket: (serverId) => centralAuth.createTeamAuthTicket(serverId),
      getEmail: () => centralAuth.getSignedInUser().email,
      sendTeamInviteEmail: (input) => centralAuth.sendTeamInviteEmail(input),
    },
    {
      allowLocalDevelopmentInvites: developmentRemoteRole !== null,
      selfHostedApiOrigin: selfHostedApiOrigin(centralAuthApiUrl()),
      appVersion: app.getVersion(),
      connectTrace,
      localNotificationLevels: {
        snapshot: () => agentNotificationLevels.snapshot(OWNER_NOTIFICATION_KEY),
        setServer: (level) => agentNotificationLevels.setServer(OWNER_NOTIFICATION_KEY, level),
        setAgent: (input) => agentNotificationLevels.set(OWNER_NOTIFICATION_KEY, input),
        subscribe: (listener) =>
          agentNotificationLevels.subscribe((key) => {
            if (key === OWNER_NOTIFICATION_KEY) listener();
          }),
      },
      localNotificationRules: {
        rules: () => notificationRules.rules(OWNER_NOTIFICATION_KEY),
        setDefaults: (input) => notificationRules.setDefaults(OWNER_NOTIFICATION_KEY, input.defaults),
        setException: (input) => notificationRules.setException(OWNER_NOTIFICATION_KEY, input.exception),
        removeException: (input) => notificationRules.removeException(OWNER_NOTIFICATION_KEY, input),
        subscribe: (listener) =>
          notificationRules.subscribe((key) => {
            if (key === OWNER_NOTIFICATION_KEY) listener();
          }),
      },
      accountReady: centralAuthInitialization,
      headlessHost: Boolean(hostedServer || serverModeEnvironment),
      ...(hostedServer || serverModeEnvironment || localServerChild
        ? {}
        : {
            computerActivity: {
              awayAfterMs,
              idleSeconds: () => computerIdle.seconds(),
              showsEvents: (server) => {
                const window = windows.getMainWindow();
                if (!window || window.isDestroyed()) return false;
                if (window.isFocused() || windows.getSecondaryWindows().some((secondary) => secondary.isFocused()))
                  return true;
                return (
                  Notification.isSupported() &&
                  notificationPreference.get().desktopNotifications &&
                  !server.notificationsMuted &&
                  server.notificationLevel !== "nothing"
                );
              },
            },
          }),
      defaultServerDeleted,
      getLocalHostId: () => teamStore.getIdentity()?.serverId ?? null,
      removedLocalHostId: defaultServer?.removedHostId ?? null,
      hostedServers: {
        unavailable: (serverId, wake) => hostedServers.unavailableHost(serverId, wake),
        wake: (serverId) => hostedServers.wake(serverId),
        status: (serverId) => hostedServers.status(serverId),
      },
      webrtcTransport: new TeamWebRtcClientTransport({
        bridge: teamWebRtcBridge,
        listHosts: () => centralAuth.listRemoteHosts(),
        startSession: (hostId, clientPublicKey) => centralAuth.startRemoteSession(hostId, clientPublicKey),
        issueTicket: (sessionId, clientPublicKey) =>
          (accountLive?.requestTicket(sessionId, clientPublicKey) ?? Effect.succeed(null)).pipe(
            Effect.flatMap((ticket) =>
              ticket ? Effect.succeed(ticket) : centralAuth.issueRemoteSessionTicket(sessionId, clientPublicKey),
            ),
          ),
        endSession: (sessionId) => centralAuth.endRemoteSession(sessionId),
        createInvite: (hostId, input) => centralAuth.createRemoteInvite(hostId, input),
        listInvites: (hostId) => centralAuth.listRemoteInvites(hostId),
        previewInvite: (token) => centralAuth.previewRemoteInvite(token),
        acceptInvite: (token) => centralAuth.acceptRemoteInvite(token),
        revokeInvite: (inviteId) => centralAuth.revokeRemoteInvite(inviteId),
        listMembers: (hostId) => centralAuth.listRemoteMembers(hostId),
        updateMember: (hostId, membershipId, role, reactivate) =>
          centralAuth.updateRemoteMember(hostId, membershipId, role, reactivate),
        removeMember: (hostId, membershipId) => centralAuth.removeRemoteMember(hostId, membershipId),
        removeOwnedHost: (hostId) => centralAuth.removeOwnedRemoteHost(hostId),
        setHostHidden: (hostId, hidden) => centralAuth.setRemoteHostHidden(hostId, hidden),
        getPrincipalId: () => centralAuth.getSignedInUser().id,
        controlPlaneUrl: centralAuth.resolveApiUrl("/"),
        downloadHostLogo: (hostId, version) => centralAuth.downloadRemoteHostLogo(hostId, version),
        transferDirectory: join(app.getPath("userData"), "remote-transfers"),
        connectTrace,
        sessionCache: remoteSessionCache,
        developmentRoundTripMs,
        developmentDownlinkKbps,
      }),
    },
  );
  teamWebRtcBridge.on("accountServersChanged", () => void Effect.runPromise(remoteServers.invalidateDirectory()));
  const liveConnection = createAccountLiveConnection({
    apiUrl: () => centralAuth.resolveApiUrl("/"),
    bearer: () => centralAuth.liveSocketBearer(),
    refused: (bearer) => centralAuth.liveSocketRefused(bearer),
    resolveProxy: resolveSessionProxy,
    changed: (topics) => {
      if (topics.has("servers")) void Effect.runPromise(remoteServers.invalidateDirectory());
      if (topics.has("profile")) void refreshAccountProfile();
      if (topics.has("credits")) forwardAccountCreditsChanged();
    },
    presence: (presence) => remoteServers.acceptHostPresence(presence),
    presenceLost: () => remoteServers.hostPresenceLost(),
    signInRequests: () => centralAuth.extensionSignInRequestsChanged(),
  });
  accountLive = liveConnection;
  centralAuth.useLiveHostList(() => liveConnection.requestHosts());
  const accountLiveAuthChanged = (state: CentralAuthState) => liveConnection.authChanged(state);
  centralAuth.on("changed", accountLiveAuthChanged);
  liveConnection.authChanged(centralAuth.getState());
  powerMonitor.on("resume", wakeAccountLive);
  teardown.push(TEARDOWN_ORDER.remoteServers, "the account live socket", () => {
    centralAuth.off("changed", accountLiveAuthChanged);
    centralAuth.useLiveHostList(null);
    powerMonitor.removeListener("resume", wakeAccountLive);
    liveConnection.stop();
  });
  teardown.push(TEARDOWN_ORDER.remoteServers, "the remote servers", () => {
    serverClaimWatch.stop();
    return runCauseEffect(remoteServers.stop());
  });
  const browserEgressClient = new BrowserEgressClient(teamWebRtcBridge, {
    serverIds: () => remoteServers.list().map((server) => server.id),
    browserEgressWanted: (serverId) => remoteServers.browserEgressWanted(serverId),
  });
  remoteServers.on("changed", browserEgressClient.reconcile);
  teardown.push(TEARDOWN_ORDER.browserEgress, "the computer proxy of this computer", () => {
    remoteServers.off("changed", browserEgressClient.reconcile);
    browserEgressClient.dispose();
  });
  const clientComputerClient = new ClientComputerClient(
    {
      computerId: () => remoteServers.computerId(),
      computerName: () => remoteServers.computerName(),
      renameComputer: (name) => remoteServers.renameComputer(name),
      sharedServerIds: () => remoteServers.sharedComputerServerIds(),
      computerUseHost: (serverId) => remoteServers.supportsCapability(serverId, CLIENT_COMPUTER_USE_CAPABILITY),
      access: (serverId) => remoteServers.computerSharingAccess(serverId),
      serverName: (serverId) => remoteServers.list().find((server) => server.id === serverId)?.name ?? serverId,
      post: (serverId, route, body) => remoteServers.postClientComputer(serverId, route, body),
    },
    electronComputerDevice({
      dialog,
      shell,
      captureScreen: () => screenCapturer.capture({ target: "screen" }),
      translate: () => language.translate,
      attention: () => {
        if (process.platform === "darwin") app.dock?.bounce("informational");
        else windows.getMainWindow()?.flashFrame(true);
      },
    }),
    {
      platform: process.platform,
      home: homedir(),
      shell: process.env.SHELL,
      environment: process.env,
    },
    remoteComputerUse,
  );
  remoteServers.on("changed", clientComputerClient.reconcile);
  remoteServers.on("clientComputerCommand", clientComputerClient.receive);
  const stopComputerUseReconcile = cuaDriver.onMcpServerChanged(() => {
    if (!remoteComputerUse.available()) remoteComputerUse.endAll();
    clientComputerClient.reconcile();
  });
  clientComputerClient.reconcile();
  teardown.push(TEARDOWN_ORDER.computerSharing, "the shared computer of this member", () => {
    remoteServers.off("changed", clientComputerClient.reconcile);
    remoteServers.off("clientComputerCommand", clientComputerClient.receive);
    stopComputerUseReconcile();
    clientComputerClient.dispose();
    remoteComputerUse.dispose();
  });
  performance.mark("openbot:services.plugin-catalog");
  const localServers =
    defaultServer === null
      ? null
      : new LocalServers({
          defaultServer: {
            state: defaultServer,
            owner: {
              team: teamStore,
              user: () => centralAuth.getSignedInUser(),
              agents: () => store.list(),
              busy: () =>
                service.workBeforeRestart().length > 0 ||
                workflowRuntime.working() ||
                remoteServers.hasActiveTransfers(),
            },
            restartApp: restartAfterServerDeletion,
          },
          registryPath: join(app.getPath("userData"), LOCAL_SERVERS_FILE),
          userDataRoot: join(app.getPath("userData"), "local-servers"),
          agentRoot: join(configuredWorkspaceRoot, "Servers"),
          runtimeRoot: providerRuntimesRoot,
          cipher: safeStorageCipher("error.app.macSecureStorageUnavailable"),
          remoteServers,
          command: {
            executable: process.execPath,
            args: [
              ...(app.isPackaged ? [] : [app.getAppPath()]),
              ...ozonePlatformArguments(),
              ...sandboxArguments(process.argv.slice(1)),
            ],
          },
          trash: (path) => shell.trashItem(path),
          account: {
            accountId: () => {
              const state = centralAuth.getState();
              return state.status === "signed_in" ? state.user.id : null;
            },
            accountPending: () => {
              const state = centralAuth.getState();
              return (
                state.status === "loading" || (state.status === "error" && state.issue.code === "auth_api_unavailable")
              );
            },
            register: (input) => centralAuth.registerRemoteHost(input).pipe(Effect.asVoid, toRemoteWorkflowError),
            registerRetryAfterMs: (cause) =>
              isFinalClientError(cause) ? null : (authApiRateLimit(cause)?.retryAfterSeconds ?? 0) * 1_000,
            credential: (hostId) => centralAuth.hostSiteCredential(hostId)?.machineToken ?? null,
            listMembers: (hostId) => centralAuth.listRemoteMembers(hostId).pipe(toRemoteWorkflowError),
            remove: (hostId) =>
              centralAuth.removeOwnedRemoteHost(hostId).pipe(
                Effect.catch((error) => (isHostNotOnAccount(error.cause) ? Effect.void : Effect.fail(error))),
                toRemoteWorkflowError,
              ),
            apiOrigin: new URL(centralAuth.resolveApiUrl("/")).origin,
            requestAuthorized: (path, init) =>
              centralAuth.requestAuthorized(path, init, (value) => value).pipe(toRemoteWorkflowError),
            downloadAuthorized: (path) => centralAuth.downloadAuthorized(path).pipe(toRemoteWorkflowError),
          },
          log: {
            info: (message) => logger.info(message),
            warn: (message, detail) => logger.warn(message, detail === undefined ? "" : toLogValue(detail)),
          },
          platform: process.platform,
          telemetryOff: () => telemetry.state().off,
        });
  if (localServers) {
    localServersForTeam = localServers;
    teardown.push(TEARDOWN_ORDER.localServers, "the servers on this computer", () =>
      Effect.runPromise(localServers.stop()),
    );
    centralAuth.on("changed", () => {
      Effect.runFork(localServers.accountChanged());
    });
    remoteServers.setThisComputerMembersListener((serverId) => localServers.sendMembers(serverId));
    await Effect.runPromise(localServers.load());
  }
  await runCauseEffect(remoteServers.initialize());
  performance.mark("openbot:services.remote-servers");
  criticalActionTargets = { agents: service, host, remoteServers };
  if (developmentRemoteRole && !defaultServerDeleted) {
    await runCauseEffect(remoteServers.awaitHostDirectory());
    await runCauseEffect(
      startDevelopmentRemoteRole({
        role: developmentRemoteRole,
        testClientEnabled: developmentTestClientEnabled,
        clientTransport: readDevelopmentClientTransport(process.env.OPENBOT_DEV_CLIENT_TRANSPORT),
        host,
        remoteServers,
      }),
    );
  }
  if (localServers) {
    await Effect.runPromise(localServers.initialize());
    Effect.runFork(localServers.accountChanged());
  }
  if (localServerChild) {
    await runCauseEffect(
      startLocalServerChild({
        environment: localServerChild,
        teamStore,
        host,
        writeReady: (line) => process.stdout.write(line),
        members: localServerMembers,
        marketplace: localServerMarketplace,
        setTelemetryOff: (off) => telemetry.set(off),
        readCommands: (onLine) => {
          if (localServerControl) createInterface({ input: localServerControl }).on("line", onLine);
        },
        publisher: {
          publish: (machineToken) =>
            Effect.suspend(() => {
              const serverId = teamStore.getIdentity()?.serverId;
              if (!serverId)
                return Effect.fail(
                  new RemoteWorkflowError({ cause: new Error(sourceText("error.app.remoteIdentityUnavailable")) }),
                );
              registerSecretValue(machineToken);
              centralAuth.useHostCredential(serverId, machineToken);
              signalIngress.reconnect();
              eventsRuntime.setAccountPrincipal(webhookPrincipal());
              eventsRuntime.syncRoutes({ all: true });
              return host.publishLocalServer().pipe(Effect.tap(() => Effect.sync(hostLiveHostChanged)));
            }),
          unpublish: () =>
            host.unpublishLocalServer().pipe(
              Effect.ensuring(
                Effect.sync(() => {
                  const serverId = teamStore.getIdentity()?.serverId;
                  if (serverId) centralAuth.useHostCredential(serverId, null);
                  eventsRuntime.setAccountPrincipal(webhookPrincipal());
                  signalIngress.reconnect();
                }),
              ),
            ),
        },
        warn: (message, cause) => logger.warn(message, toLogValue(cause)),
      }),
    );
    reportLocalServerWorkingAgents({
      read: () => service.workingAgents(),
      subscribe: (listener) => service.on("event", listener),
      write: (line) => process.stdout.write(line),
    });
  }
  configureAttachmentProtocol({
    mailbox,
    agents: service,
    remoteServers,
    attachmentPreviews,
    translate: language.translate,
  });
  configureServerLogoProtocols({ teamStore, remoteServers });
  const browserView = new BrowserViewClient({
    servers: remoteServers,
    onEvent: (event, owner) => {
      const contents = webContents.fromId(owner);
      sendToRenderer(contents && BrowserWindow.fromWebContents(contents), IPC_ENDPOINTS.browser.liveViewEvent, event);
    },
    writeClipboard: (text) => clipboard.writeText(text),
    frameSize: (owner) => {
      const contents = webContents.fromId(owner);
      const window = contents && BrowserWindow.fromWebContents(contents);
      if (!window || window.isDestroyed()) return null;
      const [width = 0, height = 0] = window.getContentSize();
      const { scaleFactor } = screen.getDisplayMatching(window.getBounds());
      return { width: width * scaleFactor, height: height * scaleFactor };
    },
  });
  teardown.push(TEARDOWN_ORDER.browserView, "the live browser view", () => runCauseEffect(browserView.stop()));
  const remoteDesktop = new RemoteDesktopManager({
    createRemoteDesktopSession: (serverId) =>
      serverId === "local"
        ? host.createLocalRemoteDesktopTestSession()
        : remoteServers.createRemoteDesktopSession(serverId),
    closeRemoteDesktopSession: (serverId, sessionId) =>
      serverId === "local"
        ? host.closeLocalRemoteDesktopTestSession(sessionId)
        : remoteServers.closeRemoteDesktopSession(serverId, sessionId),
    selectRemoteDesktopDisplay: (serverId, displayId) => {
      if (serverId === "local")
        return Effect.fail(new RemoteWorkflowError({ cause: new Error(sourceText("error.app.finishLocalTest")) }));
      return remoteServers.selectRemoteDesktopDisplay(serverId, displayId);
    },
  });
  teardown.push(TEARDOWN_ORDER.remoteDesktop, "remote desktop", () => Effect.runPromise(remoteDesktop.stop()));
  const voicePreferences = new VoicePreferenceStore(join(app.getPath("userData"), "voice-preference.json"), () => {
    const chosen = language.preference.language;
    return defaultVoiceSettings(chosen === DEFAULT_APP_LANGUAGE ? app.getLocale() : chosen);
  });
  await runCauseEffect(voicePreferences.load());
  const voiceApiKeys = new VoiceApiKeyStore({
    path: join(app.getPath("userData"), "voice-api-key.json"),
    cipher: secretCipher,
  });
  await runCauseEffect(voiceApiKeys.load());
  const groqVoiceKeys = new VoiceApiKeyStore({
    path: join(app.getPath("userData"), "groq-api-key.json"),
    cipher: secretCipher,
  });
  await runCauseEffect(groqVoiceKeys.load());
  const voiceModelFetch = (input: string | URL | Request, init?: RequestInit) =>
    net.fetch(input instanceof URL ? input.href : input, init);
  const voice = new VoiceTranscriptionService({
    resourcesRoot: app.isPackaged ? join(process.resourcesPath, "voice") : resolve(".openbot-build/voice"),
    modelDirectories: {
      "parakeet-tdt-0.6b-v3": app.isPackaged
        ? join(app.getPath("userData"), "runtimes", PARAKEET_MODEL_DIRECTORY)
        : resolve(".openbot-build/voice/model"),
      "parakeet-unified-en-0.6b": app.isPackaged
        ? join(app.getPath("userData"), "runtimes", PARAKEET_UNIFIED_MODEL_DIRECTORY)
        : resolve(".openbot-build/voice", PARAKEET_UNIFIED_MODEL_DIRECTORY),
      "bark-3.0-plus": app.isPackaged
        ? join(app.getPath("userData"), "runtimes", BARK_PLUS_MODEL_DIRECTORY)
        : resolve(".openbot-build/voice", BARK_PLUS_MODEL_DIRECTORY),
      "whisper-turbo": app.isPackaged
        ? join(app.getPath("userData"), "runtimes", WHISPER_TURBO_MODEL_DIRECTORY)
        : resolve(".openbot-build/voice", WHISPER_TURBO_MODEL_DIRECTORY),
      "cohere-transcribe-03-2026": app.isPackaged
        ? join(app.getPath("userData"), "runtimes", COHERE_TRANSCRIBE_MODEL_DIRECTORY)
        : resolve(".openbot-build/voice", COHERE_TRANSCRIBE_MODEL_DIRECTORY),
      "parakeet-ultra": app.isPackaged
        ? join(app.getPath("userData"), "runtimes", PARAKEET_ULTRA_MODEL_DIRECTORY)
        : resolve(".openbot-build/voice", PARAKEET_ULTRA_MODEL_DIRECTORY),
      "qwen3-asr-0.6b": app.isPackaged
        ? join(app.getPath("userData"), "runtimes", QWEN3_ASR_MODEL_DIRECTORY)
        : resolve(".openbot-build/voice", QWEN3_ASR_MODEL_DIRECTORY),
      "sense-voice-small": app.isPackaged
        ? join(app.getPath("userData"), "runtimes", SENSE_VOICE_MODEL_DIRECTORY)
        : resolve(".openbot-build/voice", SENSE_VOICE_MODEL_DIRECTORY),
      "zipformer-thai": app.isPackaged
        ? join(app.getPath("userData"), "runtimes", ZIPFORMER_THAI_MODEL_DIRECTORY)
        : resolve(".openbot-build/voice", ZIPFORMER_THAI_MODEL_DIRECTORY),
      "lomasub-open": app.isPackaged
        ? join(app.getPath("userData"), "runtimes", LOMASUB_OPEN_MODEL_DIRECTORY)
        : resolve(".openbot-build/voice", LOMASUB_OPEN_MODEL_DIRECTORY),
    },
    preferences: voicePreferences,
    apiKeys: { elevenlabs: voiceApiKeys, groq: groqVoiceKeys },
    spawnHost: spawnVoiceTranscriptionHost,
    openStreamSocket: openScribeSocket,
    modelFetch: voiceModelFetch,
  });
  const hostVoiceModel = new HostVoiceModelService(voice);
  if (app.isPackaged) {
    void Effect.runPromise(removeLegacyWhisperCache(join(app.getPath("userData"), "runtimes", "whisper"))).catch(
      (error) => logger.warn("Could not remove the old Whisper model cache.", toLogValue(error)),
    );
  }
  void Effect.runPromise(voice.removeRetiredModelFiles()).catch((error) =>
    logger.warn("Could not remove the old voice model files.", toLogValue(error)),
  );
  teardown.push(TEARDOWN_ORDER.voice, "voice transcription", () => Effect.runPromise(voice.shutdown()));
  voice.on("modelStatus", forwardVoiceModelStatus);
  voice.on("streamTranscript", forwardVoiceStreamTranscript);
  const speechPreferences = new SpeechPreferenceStore(join(app.getPath("userData"), "speech-preference.json"));
  await runCauseEffect(speechPreferences.load());
  const xaiSpeechKeys = new VoiceApiKeyStore({
    path: join(app.getPath("userData"), "xai-api-key.json"),
    cipher: secretCipher,
  });
  await runCauseEffect(xaiSpeechKeys.load());
  const speech = new VoiceSpeechService({
    resourcesRoot: app.isPackaged ? join(process.resourcesPath, "voice") : resolve(".openbot-build/voice"),
    modelDirectory: app.isPackaged
      ? join(app.getPath("userData"), "runtimes", SUPERTONIC_MODEL_DIRECTORY)
      : resolve(".openbot-build/voice", SUPERTONIC_MODEL_DIRECTORY),
    preferences: speechPreferences,
    spawnHost: spawnVoiceSpeechHost,
    apiKeys: { elevenlabs: voiceApiKeys, xai: xaiSpeechKeys },
    modelFetch: voiceModelFetch,
  });
  teardown.push(TEARDOWN_ORDER.speech, "speech", () => Effect.runPromise(speech.shutdown()));
  speech.on("modelStatus", forwardSpeechModelStatus);
  const selectionSpeech = new SelectionSpeech({
    ...desktopShortcuts,
    speech,
    locale: () => language.locale,
    available: !hostedServer && !serverModeEnvironment && !localServerChild,
    getMainWindow: windows.getMainWindow,
    presentMainWindow: showMainWindow,
    popup:
      windowKind === null || hasSeparateAgentDisplay(process.platform)
        ? null
        : {
            screen,
            createWindow: createSelectionSpeechWindow,
            loadWindow: loadSelectionSpeechRenderer,
            watch: (changed) =>
              watchSelectedText(
                {
                  hasAccessibility: (prompt) => systemPreferences.isTrustedAccessibilityClient(prompt),
                  hasPrimaryText: () => clipboard.selection.has("text/plain"),
                  screen,
                },
                changed,
              ),
          },
    read: (expected) =>
      selectedText(
        {
          platform: process.platform,
          hasAccessibility: () => systemPreferences.isTrustedAccessibilityClient(true),
          linuxSelection: () => clipboard.selection.readText(),
        },
        expected,
      ),
    notify(reason) {
      const t = language.translate;
      const title = t("settings.shortcuts.command.readSelection");
      const body = t(
        (
          {
            permission: "settings.shortcuts.readSelection.permission",
            empty: "settings.shortcuts.readSelection.empty",
            "too-long": "settings.shortcuts.readSelection.tooLong",
            downloading: "composer.voice.preparing",
            model: "settings.voice.model.failed",
            runtime: "error.voice.speech.runtimeUnavailable",
            unsupported: "settings.shortcuts.readSelection.unsupported",
            failed: "settings.shortcuts.readSelection.failed",
          } as const
        )[reason],
      );
      if (!Notification.isSupported()) {
        void dialog.showMessageBox({ type: "info", message: title, detail: body });
        return;
      }
      const notification = new Notification({ title, body, silent: true });
      if (reason === "permission")
        notification.on("click", () => void shell.openExternal(MAC_PERMISSION_URLS.accessibility));
      showRetainedNotification(notification);
    },
  });
  teardown.push(TEARDOWN_ORDER.selectionSpeech, "selection speech", () => selectionSpeech.destroy());
  const voiceServerPreferences = createVoiceServerPreferenceStore(join(app.getPath("userData"), "voice-server.json"));
  await runCauseEffect(voiceServerPreferences.load());
  const voiceServerKeys = new VoiceApiKeyStore({
    path: join(app.getPath("userData"), "voice-server-key.json"),
    cipher: secretCipher,
  });
  await runCauseEffect(voiceServerKeys.load());
  const voiceServer = new VoiceServerService({ preferences: voiceServerPreferences, apiKeys: voiceServerKeys });
  voiceServer.on("settings", forwardVoiceServerSettings);
  const currentVersion = app.getVersion();
  const updateMetadataAvailable = app.isPackaged && existsSync(join(process.resourcesPath, "app-update.yml"));
  const containerInstaller =
    app.isPackaged &&
    process.platform === "linux" &&
    installationMode === "container" &&
    existsSync(CONTAINER_UPDATE_TRIGGER);
  const hostedInstaller =
    containerInstaller ||
    (app.isPackaged &&
      process.platform === "linux" &&
      (process.env.OPENBOT_HOSTED_SERVER === "1" || (serverModeEnvironment !== null && installationMode === "self")) &&
      existsSync(HOSTED_UPDATE_TRIGGER));
  const updatesEnabled =
    !localServerChild &&
    app.isPackaged &&
    !isNixStoreInstall() &&
    (hostedInstaller || (supportsInstalledUpdates(process.platform) && updateMetadataAvailable)) &&
    isValidSemver(currentVersion);
  if (app.isPackaged && updateMetadataAvailable && !isValidSemver(currentVersion)) {
    logger.warn(`OpenBot updates are disabled because the application version is not valid SemVer: ${currentVersion}`);
  }
  let updateAdapter: UpdateAdapter = createDisabledUpdateAdapter();
  let updaterEnabled = updatesEnabled;
  let updaterCacheDirectory: string | undefined;
  let appImagePath: string | undefined;
  if (updatesEnabled && hostedInstaller) {
    updateAdapter = new HostedUpdateAdapter({
      currentVersion,
      arch: process.arch,
      ...(containerInstaller ? { paths: CONTAINER_UPDATE_PATHS } : {}),
    });
  } else if (updatesEnabled) {
    const realAdapter = await loadElectronUpdater();
    if (realAdapter) {
      updateAdapter = realAdapter;
      updaterCacheDirectory = electronUpdaterCacheDirectory();
      appImagePath = process.env.APPIMAGE?.trim() || undefined;
    } else {
      updaterEnabled = false;
    }
  }
  const installRecordPath = recordsInstallAttempts(process.platform)
    ? join(app.getPath("userData"), UPDATE_INSTALL_RECORD_FILE)
    : null;
  const notInstalledUpdate = installRecordPath
    ? Effect.runSync(readNotInstalledUpdate(installRecordPath, app.getVersion()))
    : null;
  const updater = new UpdateService(updateAdapter, {
    currentVersion,
    enabled: updaterEnabled,
    autoDownload: updatePreference.autoDownload,
    earlyAccess: updatePreference.earlyAccess,
    beforeInstall: prepareForUpdateInstall,
    ...(app.isPackaged
      ? {
          checkSiblingInstances: () =>
            listSiblingOpenBotInstances({
              executablePath: app.getPath("exe"),
              currentPid: process.pid,
              platform: process.platform,
              ...(localServers ? { excludedPids: () => localServers.pids() } : {}),
            }).pipe(
              Effect.tap((siblings) =>
                Effect.sync(() => {
                  if (siblings.length === 0) return;
                  const list = siblings.map(({ pid, uid }) => `pid ${pid} (uid ${uid})`).join(", ");
                  logger.warn(
                    `OpenBot update install refused: other OpenBot processes run from this application: ${list}`,
                  );
                }),
              ),
            ),
        }
      : {}),
    ...(typeof process.getuid === "function" ? { currentUid: process.getuid() } : {}),
    platform: process.platform,
    logDirectory: join(app.getPath("userData"), "logs", "update"),
    ...(process.platform === "darwin"
      ? {
          shipItDirectory: macShipItDirectory(),
          stageInstall: () =>
            stageSquirrelUpdate(autoUpdater).pipe(Effect.mapError((cause) => new UpdateOperationFailure({ cause }))),
          handoverPath: join(app.getPath("userData"), UPDATE_HANDOVER_FILE),
          appBundlePath: join(app.getPath("exe"), "..", "..", ".."),
          restartFromInstalledCopy: (bundlePath: string) => restartFromInstalledCopy(app, bundlePath, currentVersion),
        }
      : {}),
    ...(installRecordPath
      ? {
          installRecordPath,
          notInstalledUpdate,
          openDownloadPage: () =>
            externalLinks.open(DOWNLOAD_URL).pipe(Effect.mapError((cause) => new UpdateOperationFailure({ cause }))),
        }
      : {}),
    appImagePath,
    updaterCacheDirectory,
  });
  teardown.push(TEARDOWN_ORDER.updater, "the update service", () => Effect.runPromise(updater.stop()));
  const agentInitialization = new AgentInitializationGate((rosterLoaded) =>
    Effect.gen(function* () {
      yield* service.initialize({
        heldRoutines: takeRoutineHold(routineHoldFile, (message) => logger.warn(message)),
        rosterLoaded: rosterLoaded.pipe(Effect.andThen(host.limitEarlierMemberMcpServers())),
        beforeProviderStart: Fiber.join(computerUseWarmUp).pipe(Effect.asVoid),
      });
      if (quitting()) return;
      yield* eventsRuntime.start();
      yield* automation.sync();
      yield* openbotMcp.start();
      yield* routineFlowRuntime.sweep();
      yield* workflowRuntime.sweep();
      yield* routineResultRuntime.recover();
    }),
  );
  const restartReadinessWith = (agentServiceWork: readonly string[]): RestartReadiness =>
    checkRestartReadiness({
      agentWork: [
        ...agentServiceWork,
        ...(workflowRuntime.working() ? ["routine-run"] : []),
        ...(localServers && localServers.workingAgents().length > 0 ? ["agent-turn"] : []),
      ],
      hostBlockers: host.describeRestartBlockers(),
      activeBrowserControls: browser.getControlState().sessions.length,
      activeFileTransfers: remoteServers.hasActiveTransfers(),
      updaterBusy: !updater.getStatus().managedByHost && isUpdateBusyPhase(updater.getStatus().phase),
      initializationPending: !agentInitialization.succeeded,
    });
  const describeRestartReadiness = (): RestartReadiness => restartReadinessWith(service.workBeforeRestart());
  const describeStuckSetupRestartWork = (): string[] =>
    workBlockingStuckSetupRestart({
      turnRunning: service.hasRunningTurn() || (localServers?.workingAgents().length ?? 0) > 0,
      agentServiceWork: service.workBeforeRestart(),
      restartReasons: (agentServiceWork) => restartReadinessWith(agentServiceWork).reasons,
    });
  const hostUpdateCoordinator = new HostUpdateCoordinator({
    uid: typeof process.getuid === "function" ? process.getuid() : 0,
    pid: process.pid,
    currentVersion,
    describeReadiness: () => withoutOpenQuestions(describeRestartReadiness()),
    setManagedByHost: (managed) => updater.setManagedByHost(managed),
    setHostState: (state) => updater.setHostState(state),
    onDiagnostic: (message) => logger.warn(message),
    checkHealth: () =>
      Effect.sync(() => {
        if (!agentInitialization.succeeded) return { ok: false, checks: ["initialization-not-ready"] };
        try {
          service.listAgents();
        } catch {
          return { ok: false, checks: ["agent-list-failed"] };
        }
        return { ok: true, checks: ["initialization-succeeded", "agent-list"] };
      }),
  });
  const clientInUse = () =>
    host.connectedClientCount() > 0 && Date.now() - (host.lastClientUseAt() ?? 0) < CLIENT_USE_WINDOW_MS;
  const startedAt = Date.now();
  const clientInUseSinceStart = () =>
    clientInUse() || (host.connectedClientCount() > 0 && Date.now() - startedAt < CLIENT_USE_WINDOW_MS);
  requestedUpdate = new RequestedUpdate({
    updater,
    describeReadiness: describeRestartReadiness,
    preference: updatePreference,
    savePreference: (change) => writeUpdatePreference(updatePreferenceFile, change),
    log: (message) => logger.info(message),
    announce: (state, version) => host.announceRestart(state, version),
    notInstalledVersion: notInstalledUpdate?.version ?? null,
    clientInUse: hostedServer ? clientInUseSinceStart : undefined,
    maximumIdleWait: hostedServer
      ? { afterMs: HOSTED_UPDATE_MAXIMUM_IDLE_WAIT_MS, providerOperationPending: () => service.hasProviderOperation() }
      : undefined,
  });
  const remoteUpdate = requestedUpdate;
  teardown.push(TEARDOWN_ORDER.requestedUpdate, "the requested update", () =>
    Effect.runPromise(remoteUpdate.dispose()),
  );
  const idleRestart = new IdleRestart({
    updater,
    describeReadiness: describeRestartReadiness,
    holdRoutines: () => service.holdRoutines(),
    releaseRoutines: () => service.releaseRoutines(),
    recordHold: (window) => {
      try {
        if (window) writeRoutineHold(routineHoldFile, window);
        else clearRoutineHold(routineHoldFile);
      } catch (error) {
        logger.warn("The routine hold could not be saved.", toLogValue(error));
      }
    },
    relaunch: () => {
      if (app.isPackaged) relaunchApp(app, [...process.argv.slice(1), ...windowsGpuRelaunchArguments()]);
      app.quit();
    },
    log: (message) => logger.info(message),
  });
  teardown.push(TEARDOWN_ORDER.idleRestart, "the restart when idle", () => idleRestart.dispose());
  const requiredUpdate =
    app.isPackaged && !localServerChild
      ? new RequiredUpdate({
          surface: hostedServer || serverModeEnvironment ? "host" : "desktop",
          currentVersion,
          resolveApiUrl: (path) => centralAuth.resolveApiUrl(path),
          updater,
          setRequired: (required) => remoteUpdate.setRequired(required),
          log: (message) => logger.info(message),
        })
      : null;
  if (requiredUpdate) {
    teardown.push(TEARDOWN_ORDER.requiredUpdate, "the minimum version check", () =>
      Effect.runPromise(requiredUpdate.dispose()),
    );
  }
  if (hostedServer) {
    const hostedServerStartRetry = new HostedServerStartRetry({
      hostPhase: () => host.phase(),
      startHost: () =>
        Effect.gen(function* () {
          if (centralAuth.getState().status !== "signed_in") yield* centralAuth.retry().pipe(toRemoteWorkflowError);
          if (!hostedServerSignedIn) yield* signInHostedServer(hostedServer, Effect.succeed(centralAuth.getState()));
          return yield* host.start();
        }),
      onError: (message, error) => logger.warn(message, toLogValue(error)),
    });
    hostedServerStartRetry.start();
    teardown.push(TEARDOWN_ORDER.hostedServerStartRetry, "the hosted server start retry", () =>
      Effect.runPromise(hostedServerStartRetry.stop()),
    );
    const hostedServerActivity = new HostedServerActivity({
      hostId: hostedServer.hostId,
      inUse: () =>
        service.hasActiveWork().length > 0 ||
        (messaging.hasLiveConnection() && !signalIngress.queueReady()) ||
        host.describeRestartBlockers().some((reason) => reason !== "browser-view") ||
        clientInUse(),
      nextRunAt: () => {
        const dueAt = service.nextRoutineDueAt();
        return dueAt ? Date.parse(dueAt) : null;
      },
      report: (path, report) =>
        centralAuth
          .requestAuthorized(
            path,
            { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(report) },
            () => undefined,
          )
          .pipe(toRemoteWorkflowError),
      onError: (message, error) => logger.warn(message, toLogValue(error)),
    });
    hostedServerActivity.start();
    teardown.push(TEARDOWN_ORDER.hostedServerActivity, "the hosted server activity report", () =>
      Effect.runPromise(hostedServerActivity.stop()),
    );
  } else if (!serverModeEnvironment && !localServerChild) {
    const launchPublishRetry = new HostedServerStartRetry({
      hostPhase: () => host.phase(),
      startHost: () =>
        Effect.gen(function* () {
          if (!shouldAutoStartHost({ ...host.getStatus(), remoteRole: developmentRemoteRole })) return;
          const auth = centralAuth.getState();
          if (auth.status === "error" && auth.issue.code === "auth_api_unavailable")
            yield* centralAuth.retry().pipe(toRemoteWorkflowError);
          if (centralAuth.getState().status !== "signed_in") return;
          return yield* host.start(true);
        }),
      onError: (message, error) => logger.warn(message, toLogValue(error)),
    });
    launchPublishRetry.start();
    teardown.push(TEARDOWN_ORDER.launchPublishRetry, "the launch publish retry", () =>
      Effect.runPromise(launchPublishRetry.stop()),
    );
  }
  const serverMode = serverModeEnvironment
    ? new ServerMode({
        environment: serverModeEnvironment,
        version: app.getVersion(),
        centralAuth,
        host,
        memory: hostMemory && {
          level: () => hostMemory.level(),
          sample: () => hostMemory.sample(),
          turnLimit: () => hostTurnLimits.turnLimit() ?? hostMemory.turnLimit(),
        },
        onError: (message, error) => logger.warn(message, toLogValue(error)),
      })
    : null;
  if (serverMode) {
    await runCauseEffect(serverMode.listen()).catch((error) =>
      logger.error("The server control socket did not start:", toLogValue(error)),
    );
    const serverStartRetry = new HostedServerStartRetry({
      hostPhase: () => host.phase(),
      startHost: () =>
        Effect.gen(function* () {
          if (host.getStatus().message === sourceText("status.host.removed")) return;
          if (centralAuth.getState().status === "error") yield* centralAuth.retry().pipe(toRemoteWorkflowError);
          yield* serverMode.publish(true);
        }),
      onError: (message, error) => logger.warn(message, toLogValue(error)),
    });
    serverStartRetry.start();
    const setupPagePort = serverModeEnvironment?.setupPagePort ?? null;
    let setupPage: ServerSetupPage | null = null;
    if (setupPagePort !== null && installationMode !== "container") {
      logger.warn("OPENBOT_SETUP_PAGE_PORT works only in the OpenBot container. The setup page did not start.");
    } else if (setupPagePort !== null) {
      const page = new ServerSetupPage({
        port: setupPagePort,
        address: "0.0.0.0",
        rendererRoot: resolve(__dirname, "../renderer"),
        request: serverMode.setupRequest,
        onError: (message, error) => logger.warn(message, toLogValue(error)),
      });
      await runCauseEffect(page.listen()).then(
        () => {
          setupPage = page;
        },
        (error) => logger.error("The server setup page did not start:", toLogValue(error)),
      );
    }
    teardown.push(TEARDOWN_ORDER.serverMode, "the server control socket", async () => {
      await Effect.runPromise(serverStartRetry.stop());
      if (setupPage) await Effect.runPromise(setupPage.close());
      await Effect.runPromise(serverMode.close());
    });
  }
  performance.mark("openbot:services.updates");
  await runCauseEffect(hostUpdateCoordinator.tick());
  performance.mark("openbot:services.host-update");
  hostUpdateCoordinator.start();
  teardown.push(TEARDOWN_ORDER.hostUpdateCoordinator, "the host update coordinator", () =>
    Effect.runPromise(hostUpdateCoordinator.stop()),
  );
  email.start();

  return {
    service,
    pluginCatalog,
    workflows: workflowRuntime,
    workflowFiles,
    workflowGitHub,
    crm,
    email,
    routineResults: routineResultRuntime,
    providerRuntimes,
    closeDatabase,
    providerCredentials,
    messaging,
    teamWebRtcBridge,
    mcpOAuth,
    signInRelayClient,
    localSignInPages,
    relayedMessagingInstalls: new RelayedMessagingInstalls(remoteServers),
    relayedNearSignatures: new RelayedNearSignatures(remoteServers),
    nearSigningPageOrigin,
    githubConnector,
    linkAccount,
    nearWallet,
    onePasswordConnector,
    bitwardenConnector,
    passwordManagers,
    vault,
    mailbox,
    storageUsage,
    libraryFoldersService,
    dashboardService,
    dashboardPagesService,
    workflowFoldersService,
    browser,
    browserPictureInPicture,
    detachedBrowserWindow,
    localSignIn,
    humanCheck,
    browserDock,
    browserView,
    updater,
    setupFile,
    analyticsPreferences,
    telemetry,
    updatePreferenceFile,
    approvalAutomation,
    agentAdminSettings,
    agentHostSettings,
    agentDefaultsSettings,
    agentFolders,
    channelFolders,
    agentInstructions,
    browserProfiles,
    language,
    logoColor,
    appearance,
    interfaceSize,
    notificationPreference,
    busyMessageMode,
    agentDefaults,
    agentMemoryLimit: agentMemoryLimitSetting,
    memoryReview,
    skillLearning,
    browsingMemory,
    remoteChatContent,
    agentNotificationLevels,
    notificationRules,
    sidebarPins,
    agentAccess,
    mcpAccess,
    openbotMcp,
    serverAudit,
    serverTimezone,
    hostSignalHome,
    hostTurnLimits,
    hostAgentLimit,
    serverPersonality,
    serverSharedInstructions,
    promptCacheTtl,
    claudeUserSetup: claudeUserSetupSetting,
    cacheExpiryCompaction: cacheExpiryCompactionSetting,
    backgroundCompaction: backgroundCompactionSetting,
    promptSuggestions: promptSuggestionsSetting,
    voiceAudio,
    mediaApprovalCredits: mediaApprovalCreditsSetting,
    googleAppsUsage: googleAppsAllowance,
    creditAsks,
    contextCompactionSizes: contextCompactionSizesSetting,
    providerEnvironment: providerEnvironmentSetting,
    modelVisibility,
    remoteSessionReuse,
    externalLinkPreference,
    externalLinks,
    openLink,
    remoteNetworkRoute,
    remoteSessionCache,
    appBehavior,
    workspaceRootPreference,
    agentInitialization,
    hostUpdateCoordinator,
    requestedUpdate: remoteUpdate,
    idleRestart,
    requiredUpdate,
    describeRestartReadiness,
    describeStuckSetupRestartWork,
    sidebarLayout,
    host,
    remoteDesktop,
    remoteServers,
    localServers,
    centralAuth,
    accountLive: liveConnection,
    skills,
    hostedSites,
    billing,
    referral,
    license,
    credits,
    hostedServers,
    routineFeed,
    events,
    eventsRuntime,
    webhookPrincipal,
    serverMode,
    customProviders,
    customProviderChanges,
    customAgentChanges,
    acpRegistry,
    providerDetection,
    providerDetectionSettings,
    marketplaceAgents,
    agentTemplates,
    agentImport,
    hermesImport,
    instanceTransfer,
    voice,
    hostVoiceModel,
    speech,
    voiceServer,
    geminiLive,
    dynamicIsland,
    agentDock,
    screenAsk,
    selectionSpeech,
    hyprlandWorkAreas,
    agentTerminals,
    cuaDriver,
    remoteComputerUse,
    computerUseHighlight,
    computerUsePermissionHelp,
    analytics,
    prewarmAgentDatabase: tables.prewarm(),
    trace,
    resourceMonitor,
    startup,
    machineAlerts,
    teamStore,
    appliedAccount: signedInState,
    centralAuthInitialization,
  };
}

function newPins(current: readonly SidebarPin[], incoming: readonly SidebarPin[]): SidebarPin[] {
  const known = new Set(current.map(sidebarPinKey));
  return incoming.filter((pin) => !known.has(sidebarPinKey(pin)));
}

function computerUseHighlightAgent(agent: AgentSummary | undefined): { agent?: ComputerUseHighlightAgent } {
  if (!agent) return {};
  const color = avatarHeadColor(agent.avatarSeed, agent.avatarHue, agent.avatarColor ?? null);
  return isAvatarColor(color) ? { agent: { name: agent.name, color } } : {};
}

function browserAgentChat(store: AgentStore, threads: AgentThreadStore, threadId: string): BrowserAgentChat | null {
  const mainAgentId = store.mainThreadAgentId(threadId);
  if (mainAgentId !== null) return { agentId: mainAgentId, sideThread: null };
  const thread = threads.taskForThread(threadId);
  return thread ? { agentId: thread.agentId, sideThread: { taskId: thread.taskId, title: thread.title } } : null;
}
