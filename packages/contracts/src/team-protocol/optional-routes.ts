import { ACP_REGISTRY_CODECS } from "./acp-registry-v1";
import type { OptionalRouteCodec } from "./admin-wire";
import { AGENT_ACCESS_CODECS } from "./agent-access-v1";
import { AGENT_ACTIVE_QUEUES_CODECS } from "./agent-active-queues-v1";
import { AGENT_ADMIN_CODECS } from "./agent-admin-v1";
import { AGENT_ARCHIVED_THREADS_CODECS } from "./agent-archived-threads-v1";
import { AGENT_BACKUP_MODELS_CODECS } from "./agent-backup-models-v1";
import { AGENT_BUILTIN_MEMORY_CODECS } from "./agent-builtin-memory-v1";
import { AGENT_COLORS_CODECS } from "./agent-colors-v1";
import { AGENT_DEFAULTS_CODECS } from "./agent-defaults-v1";
import { AGENT_EMAIL_SEND_CODECS } from "./agent-email-send-v1";
import { AGENT_FAST_MODE_CODECS } from "./agent-fast-mode-v1";
import { AGENT_FOLDERS_CODECS } from "./agent-folders-v1";
import { AGENT_HIDDEN_CODECS } from "./agent-hidden-v1";
import { AGENT_HOST_SETTINGS_CODECS } from "./agent-host-settings-v1";
import { AGENT_IDLE_THREAD_ACTIONS_CODECS } from "./agent-idle-thread-actions-v1";
import { AGENT_IMPORT_CODECS } from "./agent-import-v1";
import { AGENT_IMPORT_V2_CODECS } from "./agent-import-v2";
import { AGENT_INSTALL_CODECS } from "./agent-install-v1";
import { AGENT_INSTRUCTIONS_CODECS } from "./agent-instructions-v1";
import { AGENT_MEET_MODEL_CODECS } from "./agent-meet-model-v1";
import { AGENT_MEMORIES_CODECS } from "./agent-memories-v1";
import { AGENT_MEMORY_ARCHIVE_CODECS } from "./agent-memory-archive-v1";
import { AGENT_MEMORY_LIMIT_CODECS } from "./agent-memory-limit-v1";
import { AGENT_MEMORY_SOURCE_CODECS } from "./agent-memory-source-v1";
import { AGENT_MODEL_INPUTS_CODECS } from "./agent-model-inputs-v1";
import { AGENT_NEW_CHAT_CODECS } from "./agent-new-chat-v1";
import { AGENT_NOTIFICATION_LEVELS_CODECS } from "./agent-notification-levels-v1";
import { AGENT_PENDING_RUNTIME_CODECS } from "./agent-pending-runtime-v1";
import { AGENT_PLAN_CARD_CODECS } from "./agent-plan-card-v1";
import { AGENT_PUBLISH_CODECS } from "./agent-publish-v1";
import { AGENT_QUEUE_TASK_CODECS } from "./agent-queue-task-v1";
import { AGENT_SESSION_SETTINGS_CODECS } from "./agent-session-settings-v1";
import { AGENT_SPEED_CODECS } from "./agent-speed-v1";
import { AGENT_TASK_LIMIT_CODECS } from "./agent-task-limit-v1";
import { AGENT_TASKS_CODECS } from "./agent-tasks-v1";
import { AGENT_THREAD_BRANCHES_CODECS } from "./agent-thread-branches-v1";
import { AGENT_THREAD_FILES_CODECS } from "./agent-thread-files-v1";
import { AGENT_THREAD_PAGES_CODECS } from "./agent-thread-pages-v1";
import { AGENT_THREAD_QUEUE_CODECS } from "./agent-thread-queue-v1";
import { AGENT_THREAD_READS_CODECS } from "./agent-thread-reads-v1";
import { AGENT_THREAD_REPLIES_CODECS } from "./agent-thread-replies-v1";
import { AGENT_THREAD_REQUESTS_CODECS } from "./agent-thread-requests-v1";
import { AGENT_THREAD_UNREAD_CODECS } from "./agent-thread-unread-v1";
import { AGENT_THREADS_CODECS } from "./agent-threads-v1";
import { AGENT_UPDATE_CODECS } from "./agent-update-v1";
import { AGENT_USAGE_LIMIT_CODECS } from "./agent-usage-limit-v1";
import { AGENT_VOICES_CODECS } from "./agent-voices-v1";
import { AGENT_WAITS_CODECS } from "./agent-waits-v1";
import { ATTENTION_QUEUE_CODECS } from "./attention-queue-v1";
import { BACKGROUND_COMPACTION_CODECS } from "./background-compaction-v1";
import { BACKGROUND_PROCESSES_CODECS } from "./background-processes-v1";
import { BITWARDEN_CONNECTOR_CODECS } from "./bitwarden-connector-v1";
import { BROWSER_ELEMENT_NOTES_CODECS } from "./browser-element-notes-v1";
import { BROWSER_HTTP_SIGN_IN_CODECS } from "./browser-http-sign-in-v1";
import { BROWSER_PAGE_STATE_CODECS } from "./browser-page-state-v1";
import { BROWSER_PERMISSIONS_CODECS } from "./browser-permissions-v1";
import { BROWSER_PROFILES_CODECS } from "./browser-profiles-v1";
import { BROWSER_PROXIES_CODECS } from "./browser-proxies-v1";
import { BROWSER_SECRET_VAULT_CODECS } from "./browser-secret-vault-v1";
import { BROWSER_SIGN_IN_STORAGE_CODECS } from "./browser-sign-in-storage-v1";
import { BROWSER_SIGN_IN_CODECS } from "./browser-sign-in-v1";
import { BROWSER_TEACH_CODECS } from "./browser-teach-v1";
import { BROWSER_USER_CONTROL_CODECS } from "./browser-user-control-v1";
import { BROWSING_MEMORY_CODECS } from "./browsing-memory-v1";
import { CACHE_EXPIRY_COMPACTION_CODECS } from "./cache-expiry-compaction-v1";
import { CHANNEL_COMPACT_AVAILABILITY_CODECS } from "./channel-compact-availability-v1";
import { CHANNEL_FOLDERS_CODECS } from "./channel-folders-v1";
import { CHAT_COLORS_CODECS } from "./chat-colors-v1";
import { CHAT_HISTORY_CODECS } from "./chat-history-v1";
import { CLAUDE_COMPACT_WINDOW_CODECS } from "./claude-compact-window-v1";
import { CLAUDE_USER_SETUP_CODECS } from "./claude-user-setup-v1";
import { CLIENT_BROWSER_CODECS } from "./client-browser-v1";
import { CLIENT_COMPUTER_CODECS } from "./client-computer-v1";
import { COMPUTER_ACTIVITY_CODECS } from "./computer-activity-v1";
import { CONNECTORS_CODECS } from "./connectors-v1";
import { CONTEXT_COMPACT_CODECS } from "./context-compact-v1";
import { CONTEXT_COMPACTION_SIZES_CODECS } from "./context-compaction-sizes-v1";
import { CONTEXT_RESET_CODECS } from "./context-reset-v1";
import { CONVERSATION_FILE_SEARCH_CODECS } from "./conversation-file-search-v1";
import { CONVERSATION_UNREAD_FROM_CODECS } from "./conversation-unread-from-v1";
import { CREDITS_HOLD_OWN_CODECS } from "./credits-hold-own-v1";
import { CRM_CODECS } from "./crm-v1";
import { CUSTOM_AGENTS_CODECS } from "./custom-agents-v1";
import { CUSTOM_PROVIDER_EDIT_CODECS } from "./custom-provider-edit-v1";
import { CUSTOM_PROVIDER_HARNESS_CHOICE_CODECS } from "./custom-provider-harness-choice-v1";
import { CUSTOM_PROVIDER_HARNESS_CODECS } from "./custom-provider-harness-v1";
import { CUSTOM_PROVIDER_MODEL_SETTINGS_CODECS } from "./custom-provider-model-settings-v1";
import { CUSTOM_WIDGETS_CODECS } from "./custom-widgets-v1";
import { DASHBOARD_PAGES_CODECS } from "./dashboard-pages-v1";
import { DASHBOARD_CODECS } from "./dashboard-v1";
import { DISCORD_ACCESS_CODECS } from "./discord-access-v1";
import { EMAIL_DRAFTS_CODECS } from "./email-drafts-v1";
import { EMAIL_CODECS } from "./email-v1";
import { EVENTS_CODECS } from "./events-v1";
import { FEEDBACK_WITHDRAW_CODECS } from "./feedback-withdraw-v1";
import { FOCUS_USE_CODECS } from "./focus-use-v1";
import { FOLLOW_UP_CODECS } from "./follow-ups-v1";
import { GEMINI_LIVE_VOICE_CODECS } from "./gemini-live-voice-v1";
import { GITHUB_SKILLS_CODECS } from "./github-skills-v1";
import { GOOGLE_APPS_USAGE_CODECS } from "./google-apps-usage-v1";
import { HERMES_IMPORT_CODECS } from "./hermes-import-v1";
import { HOST_ADMIN_CODECS } from "./host-admin-v1";
import { HOST_AGENT_LIMIT_CODECS } from "./host-agent-limit-v1";
import { HOST_APPEARANCE_CODECS } from "./host-appearance-v1";
import { HOST_KEY_ROTATION_CODECS } from "./host-key-rotation-v1";
import { HOST_MEMBER_UPDATE_CODECS } from "./host-member-update-v1";
import { HOST_PERSONALITY_CODECS } from "./host-personality-v1";
import { HOST_RELEASE_CODECS } from "./host-release-v1";
import { HOST_RESTART_CODECS } from "./host-restart-v1";
import { HOST_SHARED_INSTRUCTIONS_CODECS } from "./host-shared-instructions-v1";
import { HOST_SIGNAL_HOME_CODECS } from "./host-signal-home-v1";
import { HOST_TIMEZONE_CODECS } from "./host-timezone-v1";
import { HOST_TURN_LIMITS_CODECS } from "./host-turn-limits-v1";
import { HOST_UPDATE_EARLY_ACCESS_CODECS } from "./host-update-early-access-v1";
import { HOST_UPDATE_CODECS } from "./host-update-v1";
import { HOST_VOICE_MODEL_CODECS } from "./host-voice-model-v1";
import { HOSTED_SITES_CODECS } from "./hosted-sites-v1";
import { INSTANCE_TRANSFER_CHUNKS_CODECS } from "./instance-transfer-chunks-v1";
import { INSTANCE_TRANSFER_FULL_COPY_CODECS } from "./instance-transfer-full-copy-v1";
import { INSTANCE_TRANSFER_LARGE_CODECS } from "./instance-transfer-large-v1";
import { INSTANCE_TRANSFER_CODECS } from "./instance-transfer-v1";
import { LIBRARY_FOLDERS_CODECS } from "./library-folders-v1";
import { ANDROID_LIVE_ACTIVITY_PUSH_CODECS } from "./live-activity-push-android-v1";
import { LIVE_ACTIVITY_PUSH_CODECS } from "./live-activity-push-v1";
import { LIVE_VOICE_ACCOUNT_CODECS } from "./live-voice-account-v1";
import { LIVE_VOICE_CODECS } from "./live-voice-v1";
import { LOCAL_SERVERS_CODECS } from "./local-servers-v1";
import { MACHINE_RESOURCES_CODECS } from "./machine-resources-v1";
import { MCP_ACCESS_CODECS } from "./mcp-access-v1";
import { MCP_SIGN_IN_APP_CODECS } from "./mcp-sign-in-app-v1";
import { MCP_SIGN_IN_CODECS } from "./mcp-sign-in-v1";
import { MEDIA_APPROVAL_CHOICE_CODECS } from "./media-approval-choice-v1";
import { MEDIA_APPROVAL_CREDITS_CODECS } from "./media-approval-credits-v1";
import { MEMBER_MESSAGE_STATS_CODECS } from "./member-message-stats-v1";
import { MEMORY_REVIEW_CODECS } from "./memory-review-v1";
import { MESSAGE_DELETE_CODECS } from "./message-delete-v1";
import { MESSAGE_PINS_CODECS } from "./message-pins-v1";
import { MESSAGING_STATUS_CODECS } from "./messaging-status-v1";
import { MODEL_STEERING_CODECS } from "./model-steering-v1";
import { MODEL_VISIBILITY_KEPT_CODECS } from "./model-visibility-kept-v1";
import { MODEL_VISIBILITY_CODECS } from "./model-visibility-v1";
import { NEAR_WALLET_CODECS } from "./near-wallet-v1";
import { NOTIFICATION_RULES_CODECS } from "./notification-rules-v1";
import { ONEPASSWORD_CONNECTOR_CODECS } from "./onepassword-connector-v1";
import { OPENBOT_MCP_CODECS } from "./openbot-mcp-v1";
import { PASSWORD_MANAGERS_CODECS } from "./password-managers-v1";
import { PENDING_APPROVAL_CODECS } from "./pending-approval-v1";
import { PENDING_PROMPTS_CODECS } from "./pending-prompts-v1";
import { PHONE_FEEDBACK_CODECS } from "./phone-feedback-v1";
import { ASSISTANCE_CODECS } from "./proactive-assistance-v1";
import { PROMPT_CACHE_TTL_CODECS } from "./prompt-cache-ttl-v1";
import { PROMPT_SUGGESTION_CODECS } from "./prompt-suggestion-v1";
import { PROVIDER_ACCOUNT_CODE_CODECS } from "./provider-account-code-v1";
import { PROVIDER_ACCOUNT_KEYS_CODECS } from "./provider-account-keys-v1";
import { PROVIDER_ACCOUNT_MODELS_CODECS } from "./provider-account-models-v1";
import { PROVIDER_ACCOUNT_POOL_STRATEGY_CODECS } from "./provider-account-pool-strategy-v1";
import { PROVIDER_ACCOUNT_POOL_CODECS } from "./provider-account-pool-v1";
import { PROVIDER_ACCOUNT_RELAY_CODECS } from "./provider-account-relay-v1";
import { PROVIDER_ACCOUNT_RELAY_V2_CODECS } from "./provider-account-relay-v2";
import { PROVIDER_ACCOUNTS_CODECS } from "./provider-accounts-v1";
import { PROVIDER_DEFAULT_CODECS } from "./provider-default-v1";
import { PROVIDER_DETECTION_CODECS } from "./provider-detection-v1";
import { PROVIDER_ENVIRONMENT_CODECS } from "./provider-environment-v1";
import { PROVIDER_HOST_SIGN_IN_CODECS } from "./provider-host-sign-in-v1";
import { PROVIDER_MODEL_SOURCE_CODECS } from "./provider-model-source-v1";
import { PROVIDER_SIGN_IN_RELAY_V2_CODECS } from "./provider-sign-in-relay-v2";
import { PROVIDER_SIGN_OUT_CODECS } from "./provider-sign-out-v1";
import { PROVIDER_USAGE_RESET_CODECS } from "./provider-usage-reset-v1";
import { PROVIDER_USE_CODECS } from "./provider-use-v1";
import { PROVIDERS_ADMIN_CODECS } from "./providers-v1";
import { PROVIDERS_RUNTIMES_V2_CODECS } from "./providers-v2";
import { PROVIDERS_SIGN_IN_V3_CODECS } from "./providers-v3";
import { PROVIDERS_V4_CODECS } from "./providers-v4";
import { PROVIDERS_V5_CODECS } from "./providers-v5";
import { PROVIDERS_V8_CODECS } from "./providers-v8";
import { PUSH_NOTIFICATION_THREADS_CODECS } from "./push-notification-threads-v1";
import { PUSH_NOTIFICATION_VOICE_CALL_CODECS } from "./push-notification-voice-call-v1";
import { ANDROID_PUSH_NOTIFICATIONS_CODECS } from "./push-notifications-android-v1";
import { PUSH_NOTIFICATIONS_CODECS } from "./push-notifications-v1";
import { REMOTE_CHAT_CONTENT_CODECS } from "./remote-chat-content-v1";
import { teamRoutePathname } from "./route-pathname";
import { ROUTINE_CALENDAR_CODECS } from "./routine-calendar-v1";
import { ROUTINE_CALENDAR_WORKFLOWS_CODECS } from "./routine-calendar-workflows-v1";
import { ROUTINE_CARDS_CODECS } from "./routine-cards-v1";
import { ROUTINE_CHECK_SCRIPTS_CODECS } from "./routine-check-scripts-v1";
import { ROUTINE_FLOW_STOP_CODECS } from "./routine-flow-stop-v1";
import { ROUTINE_FLOWS_CODECS } from "./routine-flows-v1";
import { ROUTINE_PAUSE_REASONS_CODECS } from "./routine-pause-reasons-v1";
import { ROUTINE_RECOVERY_CODECS } from "./routine-recovery-v1";
import { ROUTINE_RESULTS_CODECS } from "./routine-results-v1";
import { ROUTINE_RUN_COMMAND_CODECS } from "./routine-run-command-v1";
import { ROUTINE_RUN_PLACE_CODECS } from "./routine-run-place-v1";
import { ROUTINES_ONCE_CODECS } from "./routines-once-v1";
import { SERVER_AUDIT_CODECS } from "./server-audit-v1";
import { SERVER_RECAP_CODECS } from "./server-recap-v1";
import { SERVER_SAFE_MODE_CODECS } from "./server-safe-mode-v1";
import { SHARED_TABLES_CODECS } from "./shared-tables-v1";
import { SIDE_QUESTION_CODECS } from "./side-question-v1";
import { SIDEBAR_FOLDERS_CODECS } from "./sidebar-folders-v1";
import { SIDEBAR_PINS_CODECS } from "./sidebar-pins-v1";
import { SIGN_IN_RELAY_DEEP_LINK_CODECS } from "./sign-in-relay-deep-link-v1";
import { SIGN_IN_RELAY_RETURN_CODECS } from "./sign-in-relay-return-v1";
import { SIGN_IN_RELAY_CODECS } from "./sign-in-relay-v1";
import { SKILL_LEARNING_CODECS } from "./skill-learning-v1";
import { SKILL_LIBRARY_CODECS } from "./skill-library-v1";
import { SKILLS_ADMIN_CODECS } from "./skills-admin-v1";
import { SPOKEN_MESSAGE_CODECS } from "./spoken-message-v1";
import { SPREADSHEET_CELLS_CODECS } from "./spreadsheet-cells-v1";
import { STORAGE_CHANNEL_CODECS } from "./storage-channel-v1";
import { STORAGE_DISK_CODECS } from "./storage-disk-v1";
import { STORAGE_USER_FILES_CODECS } from "./storage-user-files-v1";
import { T3_CODE_CODECS } from "./t3-code-v1";
import { THREAD_MESSAGE_SEARCH_CODECS } from "./thread-message-search-v1";
import { USAGE_CREDITS_CODECS } from "./usage-credits-v1";
import { VAULT_IMPORT_CODECS } from "./vault-import-v1";
import { VAULT_CODECS } from "./vault-v1";
import { VAULT_V2_CODECS } from "./vault-v2";
import { VAULT_V3_CODECS } from "./vault-v3";
import { VAULT_V4_CODECS } from "./vault-v4";
import { VOICE_AGENT_PREPARE_CODEC, VOICE_AGENT_PREPARE_ROUTE } from "./voice-agent-prepare-v1";
import { VOICE_MESSAGE_AUDIO_CODECS } from "./voice-message-audio-v1";
import { VOICE_TRANSCRIPTION_CODECS } from "./voice-transcription-v1";
import { WATCH_RELAY_CODECS } from "./watch-relay-v1";
import { WEBHOOK_AGENT_SECRET_CODECS } from "./webhook-agent-secret-v1";
import { WEBHOOK_DOMAIN_CODECS } from "./webhook-domain-v1";
import { WEBHOOK_SENDER_SECRET_CODECS } from "./webhook-sender-secret-v1";
import { WEBHOOK_TESTS_CODECS } from "./webhook-tests-v1";
import { WHATSAPP_AGENT_CONNECTOR_CODECS } from "./whatsapp-agent-connector-v1";
import { WHATSAPP_CONNECTOR_CODECS } from "./whatsapp-connector-v1";
import { WHATSAPP_EVERY_MESSAGE_CODECS } from "./whatsapp-every-message-v1";
import { WHATSAPP_FAILURE_NOTICES_CODECS } from "./whatsapp-failure-notices-v1";
import { WHATSAPP_READ_ONLY_CODECS } from "./whatsapp-read-only-v1";
import { WHATSAPP_STATUS_REACTIONS_CODECS } from "./whatsapp-status-reactions-v1";
import { WHATSAPP_WORKING_MESSAGE_CODECS } from "./whatsapp-working-message-v1";
import { WORKFLOW_BUILDER_CODECS } from "./workflow-builder-v1";
import { WORKFLOW_FOLDERS_CODECS } from "./workflow-folders-v1";
import { WORKFLOWS_CONCURRENCY_CODECS } from "./workflows-concurrency-v1";
import { WORKFLOWS_CREDIT_MEDIA_UNAVAILABLE_CODECS } from "./workflows-credit-media-unavailable-v1";
import { WORKFLOWS_CREDIT_MEDIA_CODECS } from "./workflows-credit-media-v1";
import { WORKFLOWS_GITHUB_CODECS } from "./workflows-github-v1";
import { WORKFLOWS_HIGGSFIELD_CODECS } from "./workflows-higgsfield-v1";
import { WORKFLOWS_MEDIA_CATALOG_CODECS } from "./workflows-media-catalog-v1";
import { WORKFLOWS_MEDIA_CATALOG_V2_CODECS } from "./workflows-media-catalog-v2";
import { WORKFLOWS_MEDIA_SERVICE_ACCOUNT_CODECS } from "./workflows-media-service-account-v1";
import { WORKFLOWS_MEDIA_CODECS } from "./workflows-media-v1";
import { WORKFLOWS_PAUSE_CODECS } from "./workflows-pause-v1";
import { WORKFLOWS_PORTABLE_CODECS } from "./workflows-portable-v1";
import { WORKFLOWS_STEP_SETTINGS_CODECS } from "./workflows-step-settings-v1";
import { WORKFLOWS_SUNRA_CODECS } from "./workflows-sunra-v1";
import { WORKFLOWS_CODECS } from "./workflows-v1";
import { WORKSPACE_DIRECTORY_CODECS } from "./workspace-directory-v1";

export type { OptionalRouteCodec } from "./admin-wire";

const CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  ...AGENT_ADMIN_CODECS,
  ...AGENT_MEMORIES_CODECS,
  ...AGENT_MEMORY_ARCHIVE_CODECS,
  ...SKILLS_ADMIN_CODECS,
  ...SKILL_LIBRARY_CODECS,
  ...SHARED_TABLES_CODECS,
  ...AGENT_INSTALL_CODECS,
  ...AGENT_UPDATE_CODECS,
  ...PROVIDERS_ADMIN_CODECS,
  ...PROVIDERS_RUNTIMES_V2_CODECS,
  ...PROVIDERS_SIGN_IN_V3_CODECS,
  ...PROVIDERS_V4_CODECS,
  ...PROVIDERS_V5_CODECS,
  ...PROVIDERS_V8_CODECS,
  ...CUSTOM_PROVIDER_HARNESS_CODECS,
  ...CUSTOM_PROVIDER_EDIT_CODECS,
  ...CUSTOM_PROVIDER_HARNESS_CHOICE_CODECS,
  ...CUSTOM_PROVIDER_MODEL_SETTINGS_CODECS,
  ...FEEDBACK_WITHDRAW_CODECS,
  ...CUSTOM_AGENTS_CODECS,
  ...AGENT_MEET_MODEL_CODECS,
  ...AGENT_SESSION_SETTINGS_CODECS,
  ...ACP_REGISTRY_CODECS,
  ...HOST_ADMIN_CODECS,
  ...HOST_UPDATE_CODECS,
  ...HOST_UPDATE_EARLY_ACCESS_CODECS,
  ...HOST_TIMEZONE_CODECS,
  ...HOST_VOICE_MODEL_CODECS,
  ...HOST_SIGNAL_HOME_CODECS,
  ...HOST_TURN_LIMITS_CODECS,
  ...HOST_AGENT_LIMIT_CODECS,
  ...ATTENTION_QUEUE_CODECS,
  ...FOLLOW_UP_CODECS,
  ...ASSISTANCE_CODECS,
  ...HOST_PERSONALITY_CODECS,
  ...HOST_SHARED_INSTRUCTIONS_CODECS,
  ...HOST_KEY_ROTATION_CODECS,
  ...LOCAL_SERVERS_CODECS,
  ...AGENT_MEMORY_LIMIT_CODECS,
  ...MEMORY_REVIEW_CODECS,
  ...SKILL_LEARNING_CODECS,
  ...BROWSING_MEMORY_CODECS,
  ...REMOTE_CHAT_CONTENT_CODECS,
  ...PROMPT_CACHE_TTL_CODECS,
  ...MODEL_STEERING_CODECS,
  ...VOICE_MESSAGE_AUDIO_CODECS,
  ...SPOKEN_MESSAGE_CODECS,
  ...AGENT_MODEL_INPUTS_CODECS,
  ...PROVIDER_MODEL_SOURCE_CODECS,
  ...MODEL_VISIBILITY_CODECS,
  ...MODEL_VISIBILITY_KEPT_CODECS,
  ...SERVER_AUDIT_CODECS,
  ...PROVIDER_DEFAULT_CODECS,
  ...DISCORD_ACCESS_CODECS,
  ...HOST_RELEASE_CODECS,
  ...HOST_RESTART_CODECS,
  ...SERVER_SAFE_MODE_CODECS,
  ...HOST_APPEARANCE_CODECS,
  ...HOST_MEMBER_UPDATE_CODECS,
  ...CONTEXT_RESET_CODECS,
  ...EVENTS_CODECS,
  ...AGENT_IMPORT_CODECS,
  ...AGENT_IMPORT_V2_CODECS,
  ...INSTANCE_TRANSFER_CODECS,
  ...AGENT_PUBLISH_CODECS,
  ...LIVE_ACTIVITY_PUSH_CODECS,
  ...ANDROID_LIVE_ACTIVITY_PUSH_CODECS,
  ...PUSH_NOTIFICATIONS_CODECS,
  ...ANDROID_PUSH_NOTIFICATIONS_CODECS,
  ...PUSH_NOTIFICATION_THREADS_CODECS,
  ...PUSH_NOTIFICATION_VOICE_CALL_CODECS,
  ...HOSTED_SITES_CODECS,
  ...WORKSPACE_DIRECTORY_CODECS,
  ...SPREADSHEET_CELLS_CODECS,
  ...AGENT_HOST_SETTINGS_CODECS,
  ...AGENT_BACKUP_MODELS_CODECS,
  ...AGENT_TASK_LIMIT_CODECS,
  ...AGENT_NEW_CHAT_CODECS,
  ...AGENT_FOLDERS_CODECS,
  ...CHANNEL_FOLDERS_CODECS,
  ...AGENT_FAST_MODE_CODECS,
  ...AGENT_SPEED_CODECS,
  ...WATCH_RELAY_CODECS,
  ...CONTEXT_COMPACT_CODECS,
  ...AGENT_INSTRUCTIONS_CODECS,
  ...MCP_SIGN_IN_CODECS,
  ...PROVIDER_HOST_SIGN_IN_CODECS,
  ...MCP_SIGN_IN_APP_CODECS,
  ...SIGN_IN_RELAY_CODECS,
  ...SIGN_IN_RELAY_DEEP_LINK_CODECS,
  ...SIGN_IN_RELAY_RETURN_CODECS,
  ...FOCUS_USE_CODECS,
  ...COMPUTER_ACTIVITY_CODECS,
  ...CONNECTORS_CODECS,
  ...CONVERSATION_FILE_SEARCH_CODECS,
  ...THREAD_MESSAGE_SEARCH_CODECS,
  ...BACKGROUND_PROCESSES_CODECS,
  ...PROVIDER_USE_CODECS,
  ...ROUTINES_ONCE_CODECS,
  ...ROUTINE_RUN_COMMAND_CODECS,
  ...CLAUDE_USER_SETUP_CODECS,
  ...CLAUDE_COMPACT_WINDOW_CODECS,
  ...CONTEXT_COMPACTION_SIZES_CODECS,
  ...CACHE_EXPIRY_COMPACTION_CODECS,
  ...BACKGROUND_COMPACTION_CODECS,
  ...PROMPT_SUGGESTION_CODECS,
  ...MEDIA_APPROVAL_CREDITS_CODECS,
  ...GOOGLE_APPS_USAGE_CODECS,
  ...MEDIA_APPROVAL_CHOICE_CODECS,
  ...CREDITS_HOLD_OWN_CODECS,
  ...PROVIDER_ENVIRONMENT_CODECS,
  ...PROVIDER_ACCOUNT_MODELS_CODECS,
  ...PROVIDER_ACCOUNT_POOL_CODECS,
  ...PROVIDER_ACCOUNT_POOL_STRATEGY_CODECS,
  ...PROVIDER_ACCOUNT_KEYS_CODECS,
  ...PROVIDER_ACCOUNT_CODE_CODECS,
  ...GITHUB_SKILLS_CODECS,
  ...AGENT_ARCHIVED_THREADS_CODECS,
  ...AGENT_IDLE_THREAD_ACTIONS_CODECS,
  ...AGENT_THREAD_QUEUE_CODECS,
  ...AGENT_THREAD_REQUESTS_CODECS,
  ...AGENT_ACTIVE_QUEUES_CODECS,
  ...AGENT_USAGE_LIMIT_CODECS,
  ...AGENT_PENDING_RUNTIME_CODECS,
  ...HERMES_IMPORT_CODECS,
  ...PROVIDER_DETECTION_CODECS,
  ...AGENT_QUEUE_TASK_CODECS,
  ...AGENT_WAITS_CODECS,
  ...PENDING_APPROVAL_CODECS,
  ...PENDING_PROMPTS_CODECS,
  ...PHONE_FEEDBACK_CODECS,
  ...MESSAGE_PINS_CODECS,
  ...ROUTINE_FLOWS_CODECS,
  ...ROUTINE_FLOW_STOP_CODECS,
  ...ROUTINE_RECOVERY_CODECS,
  ...ROUTINE_CARDS_CODECS,
  ...ROUTINE_RUN_PLACE_CODECS,
  ...ROUTINE_CHECK_SCRIPTS_CODECS,
  ...ROUTINE_PAUSE_REASONS_CODECS,
  ...ROUTINE_RESULTS_CODECS,
  ...WEBHOOK_TESTS_CODECS,
  ...WEBHOOK_DOMAIN_CODECS,
  ...WEBHOOK_SENDER_SECRET_CODECS,
  ...WEBHOOK_AGENT_SECRET_CODECS,
  ...STORAGE_DISK_CODECS,
  ...STORAGE_USER_FILES_CODECS,
  ...STORAGE_CHANNEL_CODECS,
  ...MACHINE_RESOURCES_CODECS,
  ...PROVIDER_ACCOUNTS_CODECS,
  ...PROVIDER_ACCOUNT_RELAY_CODECS,
  ...PROVIDER_ACCOUNT_RELAY_V2_CODECS,
  ...PROVIDER_USAGE_RESET_CODECS,
  ...USAGE_CREDITS_CODECS,
  ...PROVIDER_SIGN_OUT_CODECS,
  ...PROVIDER_SIGN_IN_RELAY_V2_CODECS,
  ...ONEPASSWORD_CONNECTOR_CODECS,
  ...BITWARDEN_CONNECTOR_CODECS,
  ...AGENT_ACCESS_CODECS,
  ...MCP_ACCESS_CODECS,
  ...OPENBOT_MCP_CODECS,
  ...AGENT_HIDDEN_CODECS,
  ...AGENT_COLORS_CODECS,
  ...CHAT_COLORS_CODECS,
  ...AGENT_VOICES_CODECS,
  ...WHATSAPP_CONNECTOR_CODECS,
  ...WHATSAPP_WORKING_MESSAGE_CODECS,
  ...MESSAGING_STATUS_CODECS,
  ...WHATSAPP_STATUS_REACTIONS_CODECS,
  ...WHATSAPP_READ_ONLY_CODECS,
  ...WHATSAPP_EVERY_MESSAGE_CODECS,
  ...WHATSAPP_FAILURE_NOTICES_CODECS,
  ...WHATSAPP_AGENT_CONNECTOR_CODECS,
  ...MESSAGE_DELETE_CODECS,
  ...CHAT_HISTORY_CODECS,
  ...CHANNEL_COMPACT_AVAILABILITY_CODECS,
  ...CONVERSATION_UNREAD_FROM_CODECS,
  ...PASSWORD_MANAGERS_CODECS,
  ...BROWSER_PROXIES_CODECS,
  ...AGENT_NOTIFICATION_LEVELS_CODECS,
  ...NOTIFICATION_RULES_CODECS,
  ...SIDEBAR_PINS_CODECS,
  ...AGENT_PLAN_CARD_CODECS,
  ...AGENT_EMAIL_SEND_CODECS,
  ...AGENT_BUILTIN_MEMORY_CODECS,
  ...AGENT_MEMORY_SOURCE_CODECS,
  ...AGENT_DEFAULTS_CODECS,
  ...BROWSER_USER_CONTROL_CODECS,
  ...BROWSER_TEACH_CODECS,
  ...BROWSER_PAGE_STATE_CODECS,
  ...BROWSER_PERMISSIONS_CODECS,
  ...BROWSER_HTTP_SIGN_IN_CODECS,
  ...BROWSER_ELEMENT_NOTES_CODECS,
  ...BROWSER_SIGN_IN_CODECS,
  ...BROWSER_SIGN_IN_STORAGE_CODECS,
  ...AGENT_TASKS_CODECS,
  ...AGENT_THREADS_CODECS,
  ...AGENT_THREAD_READS_CODECS,
  ...AGENT_THREAD_FILES_CODECS,
  ...AGENT_THREAD_REPLIES_CODECS,
  ...AGENT_THREAD_BRANCHES_CODECS,
  ...AGENT_THREAD_PAGES_CODECS,
  ...SIDE_QUESTION_CODECS,
  ...LIVE_VOICE_CODECS,
  [VOICE_AGENT_PREPARE_ROUTE, VOICE_AGENT_PREPARE_CODEC],
  ...LIVE_VOICE_ACCOUNT_CODECS,
  ...GEMINI_LIVE_VOICE_CODECS,
  ...VOICE_TRANSCRIPTION_CODECS,
  ...CLIENT_BROWSER_CODECS,
  ...CLIENT_COMPUTER_CODECS,
  ...BROWSER_PROFILES_CODECS,
  ...WORKFLOWS_CODECS,
  ...CRM_CODECS,
  ...EMAIL_CODECS,
  ...EMAIL_DRAFTS_CODECS,
  ...WORKFLOWS_GITHUB_CODECS,
  ...WORKFLOWS_MEDIA_CODECS,
  ...WORKFLOWS_SUNRA_CODECS,
  ...WORKFLOWS_HIGGSFIELD_CODECS,
  ...WORKFLOWS_MEDIA_SERVICE_ACCOUNT_CODECS,
  ...WORKFLOWS_MEDIA_CATALOG_CODECS,
  ...WORKFLOWS_MEDIA_CATALOG_V2_CODECS,
  ...WORKFLOWS_CREDIT_MEDIA_CODECS,
  ...WORKFLOWS_CREDIT_MEDIA_UNAVAILABLE_CODECS,
  ...WORKFLOWS_STEP_SETTINGS_CODECS,
  ...WORKFLOWS_PAUSE_CODECS,
  ...WORKFLOWS_CONCURRENCY_CODECS,
  ...WORKFLOW_BUILDER_CODECS,
  ...WORKFLOWS_PORTABLE_CODECS,
  ...SIDEBAR_FOLDERS_CODECS,
  ...LIBRARY_FOLDERS_CODECS,
  ...DASHBOARD_CODECS,
  ...DASHBOARD_PAGES_CODECS,
  ...CUSTOM_WIDGETS_CODECS,
  ...WORKFLOW_FOLDERS_CODECS,
  ...VAULT_CODECS,
  ...BROWSER_SECRET_VAULT_CODECS,
  ...VAULT_IMPORT_CODECS,
  ...VAULT_V2_CODECS,
  ...VAULT_V3_CODECS,
  ...VAULT_V4_CODECS,
  ...NEAR_WALLET_CODECS,
  ...INSTANCE_TRANSFER_CHUNKS_CODECS,
  ...INSTANCE_TRANSFER_FULL_COPY_CODECS,
  ...INSTANCE_TRANSFER_LARGE_CODECS,
  ...MEMBER_MESSAGE_STATS_CODECS,
  ...T3_CODE_CODECS,
  ...SERVER_RECAP_CODECS,
  ...AGENT_THREAD_UNREAD_CODECS,
  ...ROUTINE_CALENDAR_CODECS,
  ...ROUTINE_CALENDAR_WORKFLOWS_CODECS,
]);

export function optionalRouteCodec(path: string): OptionalRouteCodec | undefined {
  return CODECS.get(teamRoutePathname(path));
}
