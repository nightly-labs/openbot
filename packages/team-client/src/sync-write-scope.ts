import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_ACCESS_ROUTES } from "@openbot/contracts/team-protocol/agent-access-v1";
import { AGENT_ACTIVE_QUEUES_ROUTES } from "@openbot/contracts/team-protocol/agent-active-queues-v1";
import { AGENT_ADMIN_ROUTES } from "@openbot/contracts/team-protocol/agent-admin-v1";
import { AGENT_ARCHIVED_THREADS_ROUTES } from "@openbot/contracts/team-protocol/agent-archived-threads-v1";
import { AGENT_BACKUP_MODELS_ROUTES } from "@openbot/contracts/team-protocol/agent-backup-models-v1";
import { AGENT_BUILTIN_MEMORY_ROUTES } from "@openbot/contracts/team-protocol/agent-builtin-memory-v1";
import { AGENT_COLORS_ROUTES } from "@openbot/contracts/team-protocol/agent-colors-v1";
import { AGENT_DEFAULTS_ROUTES } from "@openbot/contracts/team-protocol/agent-defaults-v1";
import { AGENT_EMAIL_SEND_ROUTES } from "@openbot/contracts/team-protocol/agent-email-send-v1";
import { AGENT_FAST_MODE_ROUTES } from "@openbot/contracts/team-protocol/agent-fast-mode-v1";
import { AGENT_FOLDERS_ROUTES } from "@openbot/contracts/team-protocol/agent-folders-v1";
import { AGENT_HIDDEN_ROUTES } from "@openbot/contracts/team-protocol/agent-hidden-v1";
import { AGENT_HOST_SETTINGS_ROUTES } from "@openbot/contracts/team-protocol/agent-host-settings-v1";
import { AGENT_IMPORT_ROUTES } from "@openbot/contracts/team-protocol/agent-import-v1";
import { AGENT_INSTRUCTIONS_ROUTES } from "@openbot/contracts/team-protocol/agent-instructions-v1";
import {
  AGENT_MEMORIES_PAGE_ROUTE,
  AGENT_MEMORY_SELECTION_PAGE_ROUTE,
} from "@openbot/contracts/team-protocol/agent-memories-v1";
import { AGENT_MEMORY_LIMIT_ROUTES } from "@openbot/contracts/team-protocol/agent-memory-limit-v1";
import { AGENT_MEMORY_SOURCE_ROUTES } from "@openbot/contracts/team-protocol/agent-memory-source-v1";
import { AGENT_MODEL_INPUTS_ROUTES } from "@openbot/contracts/team-protocol/agent-model-inputs-v1";
import { AGENT_NEW_CHAT_ROUTES } from "@openbot/contracts/team-protocol/agent-new-chat-v1";
import { AGENT_NOTIFICATION_LEVELS_ROUTES } from "@openbot/contracts/team-protocol/agent-notification-levels-v1";
import { AGENT_PENDING_RUNTIME_ROUTES } from "@openbot/contracts/team-protocol/agent-pending-runtime-v1";
import { AGENT_PLAN_CARD_ROUTES } from "@openbot/contracts/team-protocol/agent-plan-card-v1";
import { AGENT_PUBLISH_ROUTES } from "@openbot/contracts/team-protocol/agent-publish-v1";
import { AGENT_SESSION_SETTINGS_ROUTES } from "@openbot/contracts/team-protocol/agent-session-settings-v1";
import { AGENT_SPEED_ROUTES } from "@openbot/contracts/team-protocol/agent-speed-v1";
import { AGENT_TASK_LIMIT_ROUTES } from "@openbot/contracts/team-protocol/agent-task-limit-v1";
import { AGENT_TASKS_ROUTES } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import { AGENT_THREAD_BRANCHES_ROUTES } from "@openbot/contracts/team-protocol/agent-thread-branches-v1";
import { AGENT_THREAD_PAGES_ROUTES } from "@openbot/contracts/team-protocol/agent-thread-pages-v1";
import { AGENT_THREAD_QUEUE_ROUTES } from "@openbot/contracts/team-protocol/agent-thread-queue-v1";
import { AGENT_THREAD_READS_ROUTES } from "@openbot/contracts/team-protocol/agent-thread-reads-v1";
import { AGENT_THREAD_REQUESTS_ROUTES } from "@openbot/contracts/team-protocol/agent-thread-requests-v1";
import { AGENT_THREAD_UNREAD_ROUTE } from "@openbot/contracts/team-protocol/agent-thread-unread-v1";
import { AGENT_USAGE_LIMIT_ROUTES } from "@openbot/contracts/team-protocol/agent-usage-limit-v1";
import { AGENT_VOICES_ROUTES } from "@openbot/contracts/team-protocol/agent-voices-v1";
import { AGENT_WAITS_ROUTES } from "@openbot/contracts/team-protocol/agent-waits-v1";
import { ATTENTION_QUEUE_ROUTES } from "@openbot/contracts/team-protocol/attention-queue-v1";
import { BACKGROUND_COMPACTION_ROUTES } from "@openbot/contracts/team-protocol/background-compaction-v1";
import { BACKGROUND_PROCESSES_ROUTES } from "@openbot/contracts/team-protocol/background-processes-v1";
import { BITWARDEN_CONNECTOR_ROUTES } from "@openbot/contracts/team-protocol/bitwarden-connector-v1";
import { BROWSER_ELEMENT_NOTES_ROUTES } from "@openbot/contracts/team-protocol/browser-element-notes-v1";
import { BROWSER_HTTP_SIGN_IN_ROUTES } from "@openbot/contracts/team-protocol/browser-http-sign-in-v1";
import { BROWSER_PAGE_STATE_ROUTES } from "@openbot/contracts/team-protocol/browser-page-state-v1";
import { BROWSER_PERMISSIONS_ROUTES } from "@openbot/contracts/team-protocol/browser-permissions-v1";
import { BROWSER_PROFILES_ROUTES } from "@openbot/contracts/team-protocol/browser-profiles-v1";
import { BROWSER_USER_CONTROL_ROUTES } from "@openbot/contracts/team-protocol/browser-user-control-v1";
import { BROWSING_MEMORY_ROUTES } from "@openbot/contracts/team-protocol/browsing-memory-v1";
import { CACHE_EXPIRY_COMPACTION_ROUTES } from "@openbot/contracts/team-protocol/cache-expiry-compaction-v1";
import { CHANNEL_COMPACT_AVAILABILITY_ROUTE } from "@openbot/contracts/team-protocol/channel-compact-availability-v1";
import { CHANNEL_FOLDERS_ROUTES } from "@openbot/contracts/team-protocol/channel-folders-v1";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { CHAT_COLORS_ROUTES } from "@openbot/contracts/team-protocol/chat-colors-v1";
import { CLAUDE_COMPACT_WINDOW_ROUTES } from "@openbot/contracts/team-protocol/claude-compact-window-v1";
import { CLIENT_BROWSER_ROUTES } from "@openbot/contracts/team-protocol/client-browser-v1";
import { COMPUTER_ACTIVITY_ROUTES } from "@openbot/contracts/team-protocol/computer-activity-v1";
import { CONNECTORS_ROUTES } from "@openbot/contracts/team-protocol/connectors-v1";
import { CONTEXT_COMPACTION_SIZES_ROUTES } from "@openbot/contracts/team-protocol/context-compaction-sizes-v1";
import { CONVERSATION_FILE_SEARCH_ROUTES } from "@openbot/contracts/team-protocol/conversation-file-search-v1";
import { CRM_ROUTES } from "@openbot/contracts/team-protocol/crm-v1";
import { CUSTOM_AGENTS_ROUTES } from "@openbot/contracts/team-protocol/custom-agents-v1";
import { CUSTOM_PROVIDER_EDIT_ROUTES } from "@openbot/contracts/team-protocol/custom-provider-edit-v1";
import { CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES } from "@openbot/contracts/team-protocol/custom-provider-harness-choice-v1";
import { CUSTOM_PROVIDER_HARNESS_ROUTES } from "@openbot/contracts/team-protocol/custom-provider-harness-v1";
import { CUSTOM_PROVIDER_MODEL_SETTINGS_ROUTES } from "@openbot/contracts/team-protocol/custom-provider-model-settings-v1";
import { CUSTOM_WIDGETS_ROUTES } from "@openbot/contracts/team-protocol/custom-widgets-v1";
import { DASHBOARD_PAGES_ROUTES } from "@openbot/contracts/team-protocol/dashboard-pages-v1";
import { DASHBOARD_ROUTES } from "@openbot/contracts/team-protocol/dashboard-v1";
import { DISCORD_ACCESS_ROUTES } from "@openbot/contracts/team-protocol/discord-access-v1";
import { EMAIL_LINK_ROUTES, EMAIL_ROUTES } from "@openbot/contracts/team-protocol/email-v1";
import { EVENTS_ROUTES } from "@openbot/contracts/team-protocol/events-v1";
import { FOCUS_USE_ROUTES } from "@openbot/contracts/team-protocol/focus-use-v1";
import { GEMINI_LIVE_VOICE_ROUTES } from "@openbot/contracts/team-protocol/gemini-live-voice-v1";
import { GOOGLE_APPS_USAGE_ROUTES } from "@openbot/contracts/team-protocol/google-apps-usage-v1";
import { HERMES_IMPORT_ROUTES } from "@openbot/contracts/team-protocol/hermes-import-v1";
import { HOST_AGENT_LIMIT_ROUTES } from "@openbot/contracts/team-protocol/host-agent-limit-v1";
import { HOST_MEMBER_UPDATE_ROUTES } from "@openbot/contracts/team-protocol/host-member-update-v1";
import { HOST_PERSONALITY_ROUTES } from "@openbot/contracts/team-protocol/host-personality-v1";
import { HOST_RELEASE_ROUTES } from "@openbot/contracts/team-protocol/host-release-v1";
import { HOST_SHARED_INSTRUCTIONS_ROUTES } from "@openbot/contracts/team-protocol/host-shared-instructions-v1";
import { HOST_SIGNAL_HOME_ROUTES } from "@openbot/contracts/team-protocol/host-signal-home-v1";
import { HOST_TIMEZONE_ROUTES } from "@openbot/contracts/team-protocol/host-timezone-v1";
import { HOST_TURN_LIMITS_ROUTES } from "@openbot/contracts/team-protocol/host-turn-limits-v1";
import { HOST_UPDATE_EARLY_ACCESS_ROUTES } from "@openbot/contracts/team-protocol/host-update-early-access-v1";
import { HOST_UPDATE_STATUS_V2_ROUTES } from "@openbot/contracts/team-protocol/host-update-status-v2";
import { HOST_UPDATE_ROUTES } from "@openbot/contracts/team-protocol/host-update-v1";
import { HOST_VOICE_MODEL_ROUTES } from "@openbot/contracts/team-protocol/host-voice-model-v1";
import { HOSTED_SITES_ROUTES } from "@openbot/contracts/team-protocol/hosted-sites-v1";
import { LIBRARY_FOLDERS_ROUTES } from "@openbot/contracts/team-protocol/library-folders-v1";
import { LIVE_ACTIVITY_PUSH_ROUTES } from "@openbot/contracts/team-protocol/live-activity-push-v1";
import { LIVE_VOICE_ACCOUNT_ROUTES } from "@openbot/contracts/team-protocol/live-voice-account-v1";
import { LOCAL_SERVERS_ROUTES } from "@openbot/contracts/team-protocol/local-servers-v1";
import { MACHINE_RESOURCES_ROUTES } from "@openbot/contracts/team-protocol/machine-resources-v1";
import { MCP_SIGN_IN_ROUTES } from "@openbot/contracts/team-protocol/mcp-sign-in-v1";
import { MEDIA_APPROVAL_CHOICE_ROUTES } from "@openbot/contracts/team-protocol/media-approval-choice-v1";
import { MEDIA_APPROVAL_CREDITS_ROUTES } from "@openbot/contracts/team-protocol/media-approval-credits-v1";
import { MEMORY_REVIEW_ROUTES } from "@openbot/contracts/team-protocol/memory-review-v1";
import { MESSAGE_PINS_ROUTES } from "@openbot/contracts/team-protocol/message-pins-v1";
import { MODEL_STEERING_ROUTES } from "@openbot/contracts/team-protocol/model-steering-v1";
import { MODEL_VISIBILITY_KEPT_ROUTES } from "@openbot/contracts/team-protocol/model-visibility-kept-v1";
import { MODEL_VISIBILITY_ROUTES } from "@openbot/contracts/team-protocol/model-visibility-v1";
import { NOTIFICATION_RULES_ROUTES } from "@openbot/contracts/team-protocol/notification-rules-v1";
import { ONEPASSWORD_CONNECTOR_ROUTES } from "@openbot/contracts/team-protocol/onepassword-connector-v1";
import { PASSWORD_MANAGERS_ROUTES } from "@openbot/contracts/team-protocol/password-managers-v1";
import { PENDING_APPROVAL_ROUTES } from "@openbot/contracts/team-protocol/pending-approval-v1";
import { PENDING_PROMPTS_ROUTES } from "@openbot/contracts/team-protocol/pending-prompts-v1";
import { PROMPT_CACHE_TTL_ROUTES } from "@openbot/contracts/team-protocol/prompt-cache-ttl-v1";
import { PROMPT_SUGGESTION_ROUTES } from "@openbot/contracts/team-protocol/prompt-suggestion-v1";
import { PROVIDER_ACCOUNT_MODELS_ROUTES } from "@openbot/contracts/team-protocol/provider-account-models-v1";
import { PROVIDER_ACCOUNT_POOL_STRATEGY_ROUTES } from "@openbot/contracts/team-protocol/provider-account-pool-strategy-v1";
import { PROVIDER_ACCOUNT_POOL_ROUTES } from "@openbot/contracts/team-protocol/provider-account-pool-v1";
import { PROVIDER_ACCOUNTS_ROUTES } from "@openbot/contracts/team-protocol/provider-accounts-v1";
import { PROVIDER_DEFAULT_ROUTES } from "@openbot/contracts/team-protocol/provider-default-v1";
import { PROVIDER_ENVIRONMENT_ROUTES } from "@openbot/contracts/team-protocol/provider-environment-v1";
import { PROVIDER_MODEL_SOURCE_ROUTES } from "@openbot/contracts/team-protocol/provider-model-source-v1";
import { PROVIDER_SIGN_OUT_ROUTES } from "@openbot/contracts/team-protocol/provider-sign-out-v1";
import { PROVIDER_USE_ROUTES } from "@openbot/contracts/team-protocol/provider-use-v1";
import { PROVIDERS_ADMIN_ROUTES } from "@openbot/contracts/team-protocol/providers-v1";
import { PROVIDERS_RUNTIMES_V2_ROUTES } from "@openbot/contracts/team-protocol/providers-v2";
import { PUSH_NOTIFICATION_THREADS_ROUTES } from "@openbot/contracts/team-protocol/push-notification-threads-v1";
import { PUSH_NOTIFICATION_VOICE_CALL_ROUTES } from "@openbot/contracts/team-protocol/push-notification-voice-call-v1";
import { ANDROID_PUSH_NOTIFICATIONS_ROUTES } from "@openbot/contracts/team-protocol/push-notifications-android-v1";
import { PUSH_NOTIFICATIONS_ROUTES } from "@openbot/contracts/team-protocol/push-notifications-v1";
import { ROUTINE_CALENDAR_ROUTES } from "@openbot/contracts/team-protocol/routine-calendar-v1";
import { ROUTINE_CALENDAR_WORKFLOWS_ROUTES } from "@openbot/contracts/team-protocol/routine-calendar-workflows-v1";
import { ROUTINE_CHECK_SCRIPTS_ROUTES } from "@openbot/contracts/team-protocol/routine-check-scripts-v1";
import { ROUTINE_FLOW_STOP_ROUTES } from "@openbot/contracts/team-protocol/routine-flow-stop-v1";
import { ROUTINE_FLOWS_ROUTES } from "@openbot/contracts/team-protocol/routine-flows-v1";
import { ROUTINE_PAUSE_REASONS_ROUTES } from "@openbot/contracts/team-protocol/routine-pause-reasons-v1";
import { ROUTINE_RECOVERY_ROUTES } from "@openbot/contracts/team-protocol/routine-recovery-v1";
import { ROUTINE_RESULTS_ROUTES } from "@openbot/contracts/team-protocol/routine-results-v1";
import { ROUTINE_RUN_COMMAND_ROUTES } from "@openbot/contracts/team-protocol/routine-run-command-v1";
import { ROUTINE_RUN_PLACE_ROUTES } from "@openbot/contracts/team-protocol/routine-run-place-v1";
import { ROUTINES_ONCE_ROUTES } from "@openbot/contracts/team-protocol/routines-once-v1";
import { SERVER_AUDIT_ROUTES } from "@openbot/contracts/team-protocol/server-audit-v1";
import { SERVER_RECAP_ROUTES } from "@openbot/contracts/team-protocol/server-recap-v1";
import { SHARED_TABLES_ROUTES } from "@openbot/contracts/team-protocol/shared-tables-v1";
import { SIDEBAR_FOLDERS_ROUTES } from "@openbot/contracts/team-protocol/sidebar-folders-v1";
import { SIDEBAR_PINS_ROUTES } from "@openbot/contracts/team-protocol/sidebar-pins-v1";
import { SKILL_LEARNING_ROUTES } from "@openbot/contracts/team-protocol/skill-learning-v1";
import { SKILL_LIBRARY_ROUTES } from "@openbot/contracts/team-protocol/skill-library-v1";
import { SKILLS_ADMIN_ROUTES } from "@openbot/contracts/team-protocol/skills-admin-v1";
import { SPOKEN_MESSAGE_ROUTES } from "@openbot/contracts/team-protocol/spoken-message-v1";
import { STORAGE_CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/storage-channel-v1";
import { STORAGE_DISK_ROUTES } from "@openbot/contracts/team-protocol/storage-disk-v1";
import { STORAGE_USER_FILES_ROUTES } from "@openbot/contracts/team-protocol/storage-user-files-v1";
import { STORAGE_ROUTES } from "@openbot/contracts/team-protocol/storage-v1";
import { THREAD_MESSAGE_SEARCH_ROUTES } from "@openbot/contracts/team-protocol/thread-message-search-v1";
import { USAGE_CREDITS_ROUTES } from "@openbot/contracts/team-protocol/usage-credits-v1";
import { VAULT_ROUTES } from "@openbot/contracts/team-protocol/vault-v1";
import { VAULT_V2_ROUTES } from "@openbot/contracts/team-protocol/vault-v2";
import { VAULT_V3_ROUTES } from "@openbot/contracts/team-protocol/vault-v3";
import { VAULT_V4_ROUTES } from "@openbot/contracts/team-protocol/vault-v4";
import { VOICE_MESSAGE_AUDIO_ROUTES } from "@openbot/contracts/team-protocol/voice-message-audio-v1";
import { WHATSAPP_AGENT_CONNECTOR_ROUTES } from "@openbot/contracts/team-protocol/whatsapp-agent-connector-v1";
import { WHATSAPP_CONNECTOR_ROUTES } from "@openbot/contracts/team-protocol/whatsapp-connector-v1";
import { WHATSAPP_EVERY_MESSAGE_ROUTES } from "@openbot/contracts/team-protocol/whatsapp-every-message-v1";
import { WHATSAPP_FAILURE_NOTICES_ROUTES } from "@openbot/contracts/team-protocol/whatsapp-failure-notices-v1";
import { WHATSAPP_READ_ONLY_ROUTES } from "@openbot/contracts/team-protocol/whatsapp-read-only-v1";
import { WHATSAPP_STATUS_REACTIONS_ROUTES } from "@openbot/contracts/team-protocol/whatsapp-status-reactions-v1";
import { WHATSAPP_WORKING_MESSAGE_ROUTES } from "@openbot/contracts/team-protocol/whatsapp-working-message-v1";
import { WORKFLOW_FOLDERS_ROUTES } from "@openbot/contracts/team-protocol/workflow-folders-v1";
import { WORKFLOWS_CREDIT_MEDIA_UNAVAILABLE_ROUTES } from "@openbot/contracts/team-protocol/workflows-credit-media-unavailable-v1";
import { WORKFLOWS_CREDIT_MEDIA_ROUTES } from "@openbot/contracts/team-protocol/workflows-credit-media-v1";
import { WORKFLOWS_GITHUB_ROUTES } from "@openbot/contracts/team-protocol/workflows-github-v1";
import { WORKFLOWS_HIGGSFIELD_ROUTES } from "@openbot/contracts/team-protocol/workflows-higgsfield-v1";
import { WORKFLOWS_MEDIA_CATALOG_ROUTES } from "@openbot/contracts/team-protocol/workflows-media-catalog-v1";
import { WORKFLOWS_MEDIA_CATALOG_V2_ROUTES } from "@openbot/contracts/team-protocol/workflows-media-catalog-v2";
import { WORKFLOWS_MEDIA_SERVICE_ACCOUNT_ROUTES } from "@openbot/contracts/team-protocol/workflows-media-service-account-v1";
import { WORKFLOWS_STEP_SETTINGS_ROUTES } from "@openbot/contracts/team-protocol/workflows-step-settings-v1";
import { WORKFLOWS_SUNRA_ROUTES } from "@openbot/contracts/team-protocol/workflows-sunra-v1";
import { WORKFLOWS_ROUTES } from "@openbot/contracts/team-protocol/workflows-v1";

export type SyncWriteScope = "workflows" | "crm" | "channels" | "messages" | "workspace";

const READ_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

const PASSIVE_READ_POSTS: readonly string[] = [
  TEAM_API_ROUTES.browser.preview,
  TEAM_API_ROUTES.browser.visible,
  CHANNEL_ROUTES.read,
  CHANNEL_ROUTES.memories,
  CHANNEL_ROUTES.routines,
  CHANNEL_ROUTES.routineRuns,
  ROUTINE_RECOVERY_ROUTES.listRoutines,
  ROUTINE_RECOVERY_ROUTES.listRuns,
  ROUTINE_RESULTS_ROUTES.options,
  ROUTINE_RESULTS_ROUTES.destination,
  ROUTINE_RUN_PLACE_ROUTES.list,
  ROUTINE_PAUSE_REASONS_ROUTES.list,
  ROUTINE_CHECK_SCRIPTS_ROUTES.list,
  AGENT_ACTIVE_QUEUES_ROUTES.list,
  ROUTINES_ONCE_ROUTES.list,
  HOST_UPDATE_ROUTES.status,
  HOST_UPDATE_STATUS_V2_ROUTES.admin,
  HOST_UPDATE_STATUS_V2_ROUTES.member,
  HOST_UPDATE_EARLY_ACCESS_ROUTES.read,
  HOST_RELEASE_ROUTES.status,
  HOST_MEMBER_UPDATE_ROUTES.status,
  HOST_TIMEZONE_ROUTES.settings,
  HOST_VOICE_MODEL_ROUTES.settings,
  HOST_SIGNAL_HOME_ROUTES.settings,
  HOST_TURN_LIMITS_ROUTES.settings,
  HOST_AGENT_LIMIT_ROUTES.settings,
  HOST_PERSONALITY_ROUTES.settings,
  HOST_SHARED_INSTRUCTIONS_ROUTES.settings,
  AGENT_MEMORY_LIMIT_ROUTES.settings,
  MEMORY_REVIEW_ROUTES.settings,
  SKILL_LEARNING_ROUTES.settings,
  BROWSING_MEMORY_ROUTES.settings,
  PROMPT_CACHE_TTL_ROUTES.settings,
  CLAUDE_COMPACT_WINDOW_ROUTES.settings,
  CONTEXT_COMPACTION_SIZES_ROUTES.settings,
  CACHE_EXPIRY_COMPACTION_ROUTES.settings,
  BACKGROUND_COMPACTION_ROUTES.settings,
  PROMPT_SUGGESTION_ROUTES.settings,
  MEDIA_APPROVAL_CREDITS_ROUTES.settings,
  GOOGLE_APPS_USAGE_ROUTES.usage,
  MEDIA_APPROVAL_CHOICE_ROUTES.read,
  MEDIA_APPROVAL_CHOICE_ROUTES.mutedRead,
  PROVIDER_ENVIRONMENT_ROUTES.settings,
  MODEL_VISIBILITY_ROUTES.settings,
  MODEL_VISIBILITY_ROUTES.listing,
  MODEL_VISIBILITY_KEPT_ROUTES.list,
  MODEL_STEERING_ROUTES.list,
  VOICE_MESSAGE_AUDIO_ROUTES.models,
  VOICE_MESSAGE_AUDIO_ROUTES.settings,
  AGENT_MODEL_INPUTS_ROUTES.list,
  PROVIDER_MODEL_SOURCE_ROUTES.list,
  PROVIDER_ACCOUNT_MODELS_ROUTES.list,
  PROVIDER_ACCOUNT_POOL_ROUTES.list,
  PROVIDER_ACCOUNT_POOL_STRATEGY_ROUTES.list,
  LIVE_VOICE_ACCOUNT_ROUTES.settings,
  GEMINI_LIVE_VOICE_ROUTES.status,
  PROVIDER_DEFAULT_ROUTES.settings,
  PROVIDER_USE_ROUTES.list,
  LOCAL_SERVERS_ROUTES.list,
  DISCORD_ACCESS_ROUTES.access,
  WHATSAPP_CONNECTOR_ROUTES.overview,
  WHATSAPP_CONNECTOR_ROUTES.linkState,
  WHATSAPP_WORKING_MESSAGE_ROUTES.list,
  WHATSAPP_STATUS_REACTIONS_ROUTES.list,
  WHATSAPP_FAILURE_NOTICES_ROUTES.list,
  WHATSAPP_READ_ONLY_ROUTES.list,
  WHATSAPP_EVERY_MESSAGE_ROUTES.list,
  WHATSAPP_AGENT_CONNECTOR_ROUTES.overview,
  AGENT_NOTIFICATION_LEVELS_ROUTES.read,
  SIDEBAR_PINS_ROUTES.read,
  AGENT_COLORS_ROUTES.read,
  AGENT_VOICES_ROUTES.read,
  CHAT_COLORS_ROUTES.read,
  SERVER_AUDIT_ROUTES.read,
  SERVER_RECAP_ROUTES.recap,
  ROUTINE_CALENDAR_ROUTES.calendar,
  ROUTINE_CALENDAR_WORKFLOWS_ROUTES.workflows,
  STORAGE_ROUTES.usage,
  STORAGE_DISK_ROUTES.disk,
  STORAGE_USER_FILES_ROUTES.disk,
  LIBRARY_FOLDERS_ROUTES.read,
  DASHBOARD_ROUTES.read,
  DASHBOARD_PAGES_ROUTES.list,
  DASHBOARD_PAGES_ROUTES.read,
  CUSTOM_WIDGETS_ROUTES.read,
  CUSTOM_WIDGETS_ROUTES.picture,
  STORAGE_CHANNEL_ROUTES.files,
  MACHINE_RESOURCES_ROUTES.metrics,
  MACHINE_RESOURCES_ROUTES.alerts,
  BACKGROUND_PROCESSES_ROUTES.list,
  AGENT_WAITS_ROUTES.list,
  PENDING_APPROVAL_ROUTES.read,
  MESSAGE_PINS_ROUTES.list,
  AGENT_ADMIN_ROUTES.settings,
  AGENT_HOST_SETTINGS_ROUTES.settings,
  AGENT_BACKUP_MODELS_ROUTES.settings,
  AGENT_TASK_LIMIT_ROUTES.settings,
  AGENT_NEW_CHAT_ROUTES.settings,
  AGENT_PLAN_CARD_ROUTES.settings,
  AGENT_EMAIL_SEND_ROUTES.settings,
  AGENT_BUILTIN_MEMORY_ROUTES.settings,
  CHANNEL_COMPACT_AVAILABILITY_ROUTE,
  AGENT_DEFAULTS_ROUTES.settings,
  AGENT_FAST_MODE_ROUTES.settings,
  AGENT_FAST_MODE_ROUTES.models,
  AGENT_SPEED_ROUTES.settings,
  AGENT_SPEED_ROUTES.models,
  WORKFLOWS_SUNRA_ROUTES.providers,
  WORKFLOWS_SUNRA_ROUTES.credits,
  WORKFLOWS_HIGGSFIELD_ROUTES.providers,
  WORKFLOWS_HIGGSFIELD_ROUTES.credits,
  WORKFLOWS_MEDIA_CATALOG_ROUTES.catalog,
  WORKFLOWS_MEDIA_CATALOG_ROUTES.price,
  WORKFLOWS_MEDIA_CATALOG_V2_ROUTES.catalog,
  WORKFLOWS_MEDIA_CATALOG_V2_ROUTES.price,
  WORKFLOWS_MEDIA_SERVICE_ACCOUNT_ROUTES.accounts,
  WORKFLOWS_MEDIA_SERVICE_ACCOUNT_ROUTES.credits,
  WORKFLOWS_STEP_SETTINGS_ROUTES.read,
  WORKFLOW_FOLDERS_ROUTES.read,
  AGENT_FOLDERS_ROUTES.read,
  AGENT_FOLDERS_ROUTES.browse,
  CHANNEL_FOLDERS_ROUTES.read,
  CHANNEL_FOLDERS_ROUTES.browse,
  BROWSER_PROFILES_ROUTES.list,
  BROWSER_PROFILES_ROUTES.agent,
  BROWSER_PROFILES_ROUTES.tabs,
  VAULT_ROUTES.list,
  VAULT_V2_ROUTES.list,
  VAULT_V3_ROUTES.list,
  VAULT_V3_ROUTES.codes,
  VAULT_V4_ROUTES.list,
  VAULT_V4_ROUTES.codes,
  AGENT_MEMORIES_PAGE_ROUTE,
  AGENT_MEMORY_SELECTION_PAGE_ROUTE,
  SKILLS_ADMIN_ROUTES.list,
  SKILL_LIBRARY_ROUTES.list,
  AGENT_PUBLISH_ROUTES.preview,
  SHARED_TABLES_ROUTES.list,
  HOSTED_SITES_ROUTES.list,
  PROVIDERS_ADMIN_ROUTES.apiKeyState,
  PROVIDERS_ADMIN_ROUTES.customList,
  CUSTOM_PROVIDER_HARNESS_ROUTES.customList,
  CUSTOM_PROVIDER_EDIT_ROUTES.customList,
  CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customList,
  CUSTOM_PROVIDER_MODEL_SETTINGS_ROUTES.customList,
  CUSTOM_AGENTS_ROUTES.list,
  PROVIDERS_ADMIN_ROUTES.runtimesStatus,
  PROVIDERS_RUNTIMES_V2_ROUTES.runtimesStatus,
  USAGE_CREDITS_ROUTES.list,
  AGENT_USAGE_LIMIT_ROUTES.list,
  AGENT_HIDDEN_ROUTES.read,
  SIDEBAR_FOLDERS_ROUTES.read,
  AGENT_TASKS_ROUTES.list,
  AGENT_TASKS_ROUTES.read,
  AGENT_THREAD_READS_ROUTES.list,
  AGENT_THREAD_BRANCHES_ROUTES.list,
  AGENT_THREAD_REQUESTS_ROUTES.list,
  AGENT_THREAD_QUEUE_ROUTES.list,
  BROWSER_USER_CONTROL_ROUTES.state,
  BROWSER_PAGE_STATE_ROUTES.state,
  BROWSER_PERMISSIONS_ROUTES.state,
  CRM_ROUTES.settings,
  CRM_ROUTES.overview,
  CRM_ROUTES.customers,
  CRM_ROUTES.payments,
  CRM_ROUTES.activity,
  EMAIL_ROUTES.overview,
  EMAIL_ROUTES.list,
  EMAIL_ROUTES.thread,
  EMAIL_LINK_ROUTES.messageLink,
  EMAIL_LINK_ROUTES.locate,
  PROVIDER_ACCOUNTS_ROUTES.list,
  PROVIDER_ACCOUNTS_ROUTES.usage,
  PROVIDER_ACCOUNTS_ROUTES.signInStatus,
  AGENT_ACCESS_ROUTES.read,
  PENDING_PROMPTS_ROUTES.list,
  ATTENTION_QUEUE_ROUTES.list,
  WORKFLOWS_ROUTES.list,
  WORKFLOWS_ROUTES.get,
  WORKFLOWS_ROUTES.runs,
  WORKFLOWS_ROUTES.versions,
  WORKFLOWS_ROUTES.versionGraph,
  WORKFLOWS_ROUTES.run,
  WORKFLOWS_GITHUB_ROUTES.catalog,
  WORKFLOWS_GITHUB_ROUTES.history,
  WORKFLOWS_GITHUB_ROUTES.options,
  WORKFLOWS_CREDIT_MEDIA_ROUTES.catalog,
  WORKFLOWS_CREDIT_MEDIA_UNAVAILABLE_ROUTES.list,
  WORKFLOWS_CREDIT_MEDIA_ROUTES.credits,
  CONNECTORS_ROUTES.githubStatus,
  CONNECTORS_ROUTES.githubRepositories,
  CONNECTORS_ROUTES.messagingOverview,
  ONEPASSWORD_CONNECTOR_ROUTES.status,
  BITWARDEN_CONNECTOR_ROUTES.status,
  PASSWORD_MANAGERS_ROUTES.list,
  EVENTS_ROUTES.status,
  EVENTS_ROUTES.listRoutines,
  EVENTS_ROUTES.listActivity,
  MCP_SIGN_IN_ROUTES.list,
  MCP_SIGN_IN_ROUTES.status,
  BROWSER_HTTP_SIGN_IN_ROUTES.state,
  BROWSER_ELEMENT_NOTES_ROUTES.state,
];

export const READ_POSTS: ReadonlySet<string> = new Set([
  ...PASSIVE_READ_POSTS,
  AGENT_THREAD_UNREAD_ROUTE,
  CHANNEL_ROUTES.list,
  AGENT_ARCHIVED_THREADS_ROUTES.list,
  AGENT_THREAD_PAGES_ROUTES.readOlder,
  MESSAGE_PINS_ROUTES.readThread,
  THREAD_MESSAGE_SEARCH_ROUTES.search,
  CONVERSATION_FILE_SEARCH_ROUTES.search,
  TEAM_API_ROUTES.agents.generateProfile,
  AGENT_SESSION_SETTINGS_ROUTES.read,
  AGENT_INSTRUCTIONS_ROUTES.read,
  AGENT_MEMORY_SOURCE_ROUTES.settings,
  HERMES_IMPORT_ROUTES.read,
  NOTIFICATION_RULES_ROUTES.read,
  ROUTINE_FLOWS_ROUTES.canvas,
]);

const UNSYNCED_POSTS: ReadonlySet<string> = new Set([
  FOCUS_USE_ROUTES.ping,
  COMPUTER_ACTIVITY_ROUTES.report,
  CLIENT_BROWSER_ROUTES.presence,
  CLIENT_BROWSER_ROUTES.result,
  LIVE_ACTIVITY_PUSH_ROUTES.register,
  LIVE_ACTIVITY_PUSH_ROUTES.remove,
  PUSH_NOTIFICATIONS_ROUTES.register,
  PUSH_NOTIFICATIONS_ROUTES.remove,
  ANDROID_PUSH_NOTIFICATIONS_ROUTES.register,
  ANDROID_PUSH_NOTIFICATIONS_ROUTES.remove,
  PUSH_NOTIFICATION_THREADS_ROUTES.set,
  PUSH_NOTIFICATION_VOICE_CALL_ROUTES.set,
]);

export const PASSIVE_TEAM_API_ROUTES: ReadonlySet<string> = new Set([
  ...PASSIVE_READ_POSTS,
  ...UNSYNCED_POSTS,
  AGENT_THREAD_READS_ROUTES.mark,
  AGENT_THREAD_UNREAD_ROUTE,
]);

const WORKFLOW_PATHS: ReadonlySet<string> = new Set(Object.values(WORKFLOWS_ROUTES));
const WORKFLOW_PREFIXES = ["/v1/workflows/", "/v1/workflow-folders/", "/v1/workflow-builder/"] as const;
const CRM_PATHS: ReadonlySet<string> = new Set(Object.values(CRM_ROUTES));
const CRM_PREFIXES = ["/v1/crm/"] as const;
const CHANNEL_PREFIXES = [`${CHANNEL_ROUTES.list}/`, "/v1/admin/channels/"] as const;
const MESSAGE_PATHS: ReadonlySet<string> = new Set([
  ...Object.values(TEAM_API_ROUTES.respond),
  GEMINI_LIVE_VOICE_ROUTES.ask,
  SKILL_LEARNING_ROUTES.save,
  VOICE_MESSAGE_AUDIO_ROUTES.send,
  SPOKEN_MESSAGE_ROUTES.send,
]);
const MESSAGE_PREFIXES = [
  "/v1/agent-context/",
  "/v1/agent-threads/",
  "/v1/agent-thread-queue/",
  "/v1/agent-tasks/",
  "/v1/agent-approvals/",
  "/v1/agent-history/",
  "/v1/agent-waits/",
  "/v1/messages/",
  "/v1/conversations/",
  "/v1/browser-secrets/",
] as const;
const WORKSPACE_PATHS: ReadonlySet<string> = new Set([
  TEAM_API_ROUTES.agents.all,
  TEAM_API_ROUTES.agents.saveProfile,
  TEAM_API_ROUTES.sidebarLayout.state,
  TEAM_API_ROUTES.sidebarLayout.actions,
  TEAM_API_ROUTES.team.members,
  TEAM_API_ROUTES.team.leave,
  ...Object.values(AGENT_HIDDEN_ROUTES),
  ...Object.values(SIDEBAR_FOLDERS_ROUTES),
  ...Object.values(SIDEBAR_PINS_ROUTES),
  ...Object.values(AGENT_NOTIFICATION_LEVELS_ROUTES),
  ...Object.values(NOTIFICATION_RULES_ROUTES),
  ...Object.values(AGENT_ACCESS_ROUTES),
  ...Object.values(AGENT_COLORS_ROUTES),
  ...Object.values(AGENT_VOICES_ROUTES),
  ...Object.values(CHAT_COLORS_ROUTES),
  ...Object.values(AGENT_FAST_MODE_ROUTES),
  ...Object.values(AGENT_SPEED_ROUTES),
  ...Object.values(AGENT_USAGE_LIMIT_ROUTES),
  ...Object.values(AGENT_PENDING_RUNTIME_ROUTES),
  AGENT_IMPORT_ROUTES.apply,
  HERMES_IMPORT_ROUTES.apply,
  CUSTOM_AGENTS_ROUTES.save,
  CUSTOM_AGENTS_ROUTES.delete,
  HOST_AGENT_LIMIT_ROUTES.update,
  ...Object.values(ROUTINES_ONCE_ROUTES),
  ...Object.values(ROUTINE_FLOWS_ROUTES),
  ...Object.values(ROUTINE_FLOW_STOP_ROUTES),
  ...Object.values(ROUTINE_RUN_PLACE_ROUTES),
  ...Object.values(ROUTINE_CHECK_SCRIPTS_ROUTES),
  ...Object.values(ROUTINE_RECOVERY_ROUTES),
  ...Object.values(ROUTINE_RESULTS_ROUTES),
  ...Object.values(ROUTINE_RUN_COMMAND_ROUTES),
  PROVIDER_ACCOUNTS_ROUTES.agent,
  PROVIDER_ACCOUNTS_ROUTES.remove,
  PROVIDER_ACCOUNT_POOL_ROUTES.update,
  PROVIDER_SIGN_OUT_ROUTES.signOut,
  PROVIDERS_ADMIN_ROUTES.customDelete,
  CUSTOM_PROVIDER_EDIT_ROUTES.customDelete,
  CUSTOM_PROVIDER_HARNESS_ROUTES.customDelete,
  CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customDelete,
  CUSTOM_PROVIDER_MODEL_SETTINGS_ROUTES.customDelete,
  BROWSER_PROFILES_ROUTES.delete,
]);
const WORKSPACE_PREFIXES = [
  `${TEAM_API_ROUTES.agents.all}/`,
  "/v1/admin/agents/",
  "/v1/admin/events/routines/",
  `${TEAM_API_ROUTES.team.members}/`,
] as const;
const AGENT_MESSAGE_PATH =
  /^\/v1\/agents\/[^/]+\/(?:conversation(?:\/read|\/unread)?|messages|reactions|interrupt|retry-turn(?:\/model)?|failures\/acknowledge|queue(?:\/[a-z]+)?)$/u;

function pathname(path: string): string {
  const end = path.search(/[?#]/u);
  return end === -1 ? path : path.slice(0, end);
}

function startsWithAny(path: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => path.startsWith(prefix));
}

export function classifySyncWriteScope(method: string, path: string): SyncWriteScope | null {
  const route = pathname(path);
  if (READ_METHODS.has(method.toUpperCase()) || READ_POSTS.has(route) || UNSYNCED_POSTS.has(route)) return null;
  if (WORKFLOW_PATHS.has(route) || startsWithAny(route, WORKFLOW_PREFIXES)) return "workflows";
  if (CRM_PATHS.has(route) || startsWithAny(route, CRM_PREFIXES)) return "crm";
  if (startsWithAny(route, CHANNEL_PREFIXES)) return "channels";
  if (MESSAGE_PATHS.has(route) || AGENT_MESSAGE_PATH.test(route) || startsWithAny(route, MESSAGE_PREFIXES))
    return "messages";
  if (WORKSPACE_PATHS.has(route) || startsWithAny(route, WORKSPACE_PREFIXES)) return "workspace";
  return null;
}

function scopeList(scope: SyncWriteScope | readonly SyncWriteScope[]): readonly SyncWriteScope[] {
  return typeof scope === "string" ? [scope] : scope;
}

export class WriteBarrierTracker {
  readonly #writes = new Map<SyncWriteScope, number>();
  readonly #settled = new Map<string, number>();
  readonly #pending = new Map<string, { count: number; done: Promise<boolean> }>();
  #epoch = 0;

  noteWrite(method: string, path: string): SyncWriteScope | null {
    const scope = classifySyncWriteScope(method, path);
    if (scope) this.#writes.set(scope, (this.#writes.get(scope) ?? 0) + 1);
    return scope;
  }

  writes(scope: SyncWriteScope | readonly SyncWriteScope[]): number {
    return scopeList(scope).reduce((total, each) => total + (this.#writes.get(each) ?? 0), 0);
  }

  pending(scope: SyncWriteScope | readonly SyncWriteScope[], reader: string): boolean {
    return (this.#settled.get(reader) ?? 0) < this.writes(scope);
  }

  async settle(
    scope: SyncWriteScope | readonly SyncWriteScope[],
    reader: string,
    barrier: () => Promise<boolean>,
  ): Promise<boolean> {
    const count = this.writes(scope);
    if ((this.#settled.get(reader) ?? 0) >= count) return true;
    const running = this.#pending.get(reader);
    if (running && running.count >= count) return running.done;
    const done = this.#barrier(reader, count, barrier);
    this.#pending.set(reader, { count, done });
    return done;
  }

  clear(): void {
    this.#epoch += 1;
    this.#writes.clear();
    this.#settled.clear();
    this.#pending.clear();
  }

  async #barrier(reader: string, count: number, barrier: () => Promise<boolean>): Promise<boolean> {
    const epoch = this.#epoch;
    const settled = await Promise.resolve()
      .then(barrier)
      .then(
        (answered) => answered === true,
        () => false,
      );
    if (epoch !== this.#epoch) return false;
    if (this.#pending.get(reader)?.count === count) this.#pending.delete(reader);
    if (settled) this.#settled.set(reader, Math.max(this.#settled.get(reader) ?? 0, count));
    return settled;
  }
}
