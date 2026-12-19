import { FEEDBACK_CHECK_CAPABILITY } from "../feedback";
import { BROWSER_SECRET_CAPABILITY } from "../ipc-browser-secret";
import {
  CHANNEL_DELETE_CAPABILITY,
  CHANNEL_PARALLEL_LIMIT_CAPABILITY,
  CHANNEL_TASK_CANCEL_CAPABILITY,
  CHANNEL_TASK_RETRY_CAPABILITY,
} from "../ipc-chat-channels";
import { MCP_SERVERS_CAPABILITY } from "../ipc-mcp-servers";
import { STORAGE_CAPABILITY } from "../ipc-storage";
import { ACP_REGISTRY_CAPABILITY } from "./acp-registry-v1";
import { AGENT_ACCESS_CAPABILITY } from "./agent-access-v1";
import { AGENT_ACTIVE_QUEUES_CAPABILITY } from "./agent-active-queues-v1";
import { AGENT_ADMIN_CAPABILITY } from "./agent-admin-v1";
import { AGENT_ARCHIVED_THREADS_CAPABILITY } from "./agent-archived-threads-v1";
import { AGENT_BACKGROUND_WORK_CAPABILITY } from "./agent-background-work-v1";
import { AGENT_BACKUP_MODEL_EFFORT_CAPABILITY, AGENT_BACKUP_MODELS_CAPABILITY } from "./agent-backup-models-v1";
import { AGENT_BUILTIN_MEMORY_CAPABILITY } from "./agent-builtin-memory-v1";
import { AGENT_COLORS_CAPABILITY } from "./agent-colors-v1";
import { AGENT_CREATE_OPERATION_CAPABILITY } from "./agent-create-operation-v1";
import { AGENT_DEFAULTS_CAPABILITY } from "./agent-defaults-v1";
import { AGENT_EMAIL_SEND_CAPABILITY } from "./agent-email-send-v1";
import { AGENT_ERROR_LINK_CAPABILITY } from "./agent-error-link-v1";
import { AGENT_FAST_MODE_CAPABILITY } from "./agent-fast-mode-v1";
import { AGENT_FOLDERS_CAPABILITY } from "./agent-folders-v1";
import { AGENT_HIDDEN_CAPABILITY } from "./agent-hidden-v1";
import { AGENT_HOST_SETTINGS_CAPABILITY } from "./agent-host-settings-v1";
import { AGENT_IMPORT_CAPABILITY } from "./agent-import-v1";
import { AGENT_IMPORT_V2_CAPABILITY } from "./agent-import-v2";
import { AGENT_INSTALL_CAPABILITY, MARKETPLACE_INSTALL_PIN_CAPABILITY } from "./agent-install-v1";
import { AGENT_INSTRUCTIONS_CAPABILITY } from "./agent-instructions-v1";
import { AGENT_MEET_MODEL_CAPABILITY } from "./agent-meet-model-v1";
import { AGENT_MEMORIES_CAPABILITY } from "./agent-memories-v1";
import { AGENT_MEMORY_ARCHIVE_CAPABILITY } from "./agent-memory-archive-v1";
import { AGENT_MEMORY_LIMIT_CAPABILITY } from "./agent-memory-limit-v1";
import { AGENT_MEMORY_SOURCE_CAPABILITY, AGENT_MEMORY_SOURCE_SELF_HOSTED_CAPABILITY } from "./agent-memory-source-v1";
import { AGENT_MODEL_INPUTS_CAPABILITY } from "./agent-model-inputs-v1";
import { AGENT_NEW_CHAT_CAPABILITY } from "./agent-new-chat-v1";
import { AGENT_NOTIFICATION_LEVELS_CAPABILITY } from "./agent-notification-levels-v1";
import { AGENT_PENDING_RUNTIME_CAPABILITY } from "./agent-pending-runtime-v1";
import { AGENT_PLAN_CARD_CAPABILITY } from "./agent-plan-card-v1";
import { AGENT_PLAN_STEPS_CAPABILITY } from "./agent-plan-steps-v1";
import { AGENT_PUBLISH_CAPABILITY } from "./agent-publish-v1";
import { AGENT_QUEUE_TASK_CAPABILITY } from "./agent-queue-task-v1";
import { AGENT_SESSION_SETTINGS_CAPABILITY } from "./agent-session-settings-v1";
import { AGENT_SPEED_CAPABILITY } from "./agent-speed-v1";
import { AGENT_TASK_LIMIT_CAPABILITY } from "./agent-task-limit-v1";
import { AGENT_TASK_UI_BLOCKS_CAPABILITY } from "./agent-task-ui-blocks-v1";
import { AGENT_TASKS_CAPABILITY } from "./agent-tasks-v1";
import { AGENT_THREAD_BRANCHES_CAPABILITY } from "./agent-thread-branches-v1";
import { AGENT_THREAD_FILES_CAPABILITY } from "./agent-thread-files-v1";
import { AGENT_THREAD_NAMING_CAPABILITY } from "./agent-thread-naming-v1";
import { AGENT_THREAD_PAGES_CAPABILITY } from "./agent-thread-pages-v1";
import { AGENT_THREAD_QUEUE_CAPABILITY } from "./agent-thread-queue-v1";
import { AGENT_THREAD_READS_EVENTS_CAPABILITY } from "./agent-thread-reads-events-v1";
import { AGENT_THREAD_READS_CAPABILITY } from "./agent-thread-reads-v1";
import { AGENT_THREAD_REPLIES_CAPABILITY } from "./agent-thread-replies-v1";
import { AGENT_THREAD_REQUESTS_EVENTS_CAPABILITY } from "./agent-thread-requests-events-v1";
import { AGENT_THREAD_REQUESTS_CAPABILITY } from "./agent-thread-requests-v1";
import { AGENT_THREAD_UNREAD_CAPABILITY } from "./agent-thread-unread-v1";
import { AGENT_THREADS_CAPABILITY } from "./agent-threads-v1";
import { AGENT_TURN_RETRY_CAPABILITY } from "./agent-turn-retry-v1";
import { AGENT_UPDATE_CAPABILITY } from "./agent-update-v1";
import { AGENT_USAGE_LIMIT_CAPABILITY } from "./agent-usage-limit-v1";
import { AGENT_VOICES_CAPABILITY } from "./agent-voices-v1";
import { AGENT_WAITS_CAPABILITY } from "./agent-waits-v1";
import { AGENT_WELCOME_CAPABILITY } from "./agent-welcome-v1";
import { ANTIGRAVITY_ACCOUNT_CODE_SIGN_IN_CAPABILITY } from "./antigravity-account-code-sign-in-v1";
import { ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY } from "./antigravity-code-sign-in-v1";
import { APPROVAL_REQUEST_SCOPE_CAPABILITY } from "./approval-request-scope-v1";
import { TEAM_ATTACHMENT_DIMENSIONS_CAPABILITY } from "./attachment-dimensions-v1";
import { ATTACHMENT_PREVIEW_CAPABILITY } from "./attachment-preview-v1";
import { ATTACHMENT_RANGES_CAPABILITY } from "./attachment-ranges-v1";
import { ATTACHMENT_THUMBHASH_CAPABILITY } from "./attachment-thumbhash-v1";
import { ATTENTION_QUEUE_CAPABILITY } from "./attention-queue-v1";
import { BACKGROUND_COMPACTION_CAPABILITY } from "./background-compaction-v1";
import { BACKGROUND_PROCESSES_CAPABILITY } from "./background-processes-v1";
import { BITWARDEN_CONNECTOR_CAPABILITY } from "./bitwarden-connector-v1";
import { BROWSER_EGRESS_CAPABILITY } from "./browser-egress-v1";
import { BROWSER_ELEMENT_NOTES_CAPABILITY } from "./browser-element-notes-v1";
import { BROWSER_HTTP_SIGN_IN_CAPABILITY } from "./browser-http-sign-in-v1";
import { TEAM_BROWSER_NAVIGATION_CAPABILITY } from "./browser-navigation-v1";
import { BROWSER_PAGE_STATE_CAPABILITY } from "./browser-page-state-v1";
import { BROWSER_PERMISSIONS_CAPABILITY } from "./browser-permissions-v1";
import { BROWSER_PROFILES_EVENTS_CAPABILITY } from "./browser-profiles-events-v1";
import { BROWSER_PROFILES_CAPABILITY } from "./browser-profiles-v1";
import { BROWSER_PROXIES_CAPABILITY } from "./browser-proxies-v1";
import { BROWSER_SECRET_VAULT_CAPABILITY } from "./browser-secret-vault-v1";
import { BROWSER_SIGN_IN_STORAGE_CAPABILITY } from "./browser-sign-in-storage-v1";
import { BROWSER_SIGN_IN_CAPABILITY } from "./browser-sign-in-v1";
import { BROWSER_TEACH_CAPABILITY } from "./browser-teach-v1";
import { BROWSER_USER_CONTROL_CAPABILITY } from "./browser-user-control-v1";
import { BROWSER_VAULT_SKIP_CAPABILITY } from "./browser-vault-skip-v1";
import {
  TEAM_BROWSER_VIEW_CAPABILITY,
  TEAM_BROWSER_VIEW_CLIPBOARD_CAPABILITY,
  TEAM_BROWSER_VIEW_CONTEXT_MENU_CAPABILITY,
  TEAM_BROWSER_VIEW_CURSOR_CAPABILITY,
  TEAM_BROWSER_VIEW_DIALOG_CAPABILITY,
  TEAM_BROWSER_VIEW_FRAME_POINT_CAPABILITY,
  TEAM_BROWSER_VIEW_FRAME_SIZE_CAPABILITY,
  TEAM_BROWSER_VIEW_PAGE_COPY_CAPABILITY,
  TEAM_BROWSER_VIEW_VIEWPORT_CAPABILITY,
} from "./browser-view-v1";
import { BROWSING_MEMORY_CAPABILITY } from "./browsing-memory-v1";
import { CACHE_EXPIRY_COMPACTION_CAPABILITY } from "./cache-expiry-compaction-v1";
import { CAPABILITY_SESSION_CAPABILITY } from "./capability-session-v1";
import { TEAM_CHANNEL_ATTENTION_CAPABILITY } from "./channel-attention-v1";
import { CHANNEL_BROWSER_CAPABILITY } from "./channel-browser-v1";
import { CHANNEL_COMPACT_AVAILABILITY_CAPABILITY } from "./channel-compact-availability-v1";
import { CHANNEL_FOLDERS_CAPABILITY } from "./channel-folders-v1";
import { CHANNEL_ISOLATION_CAPABILITY } from "./channel-isolation-v1";
import { CHANNEL_PAGE_TASKS_CAPABILITY } from "./channel-page-tasks-v1";
import { CHANNEL_PICTURE_CAPABILITY } from "./channel-picture-v1";
import { CHANNEL_SEEN_SUBTASKS_CAPABILITY } from "./channel-seen-subtasks-v1";
import { CHANNEL_TASK_STARTS_CAPABILITY } from "./channel-task-starts-v1";
import { CHANNEL_TASK_WAITS_CAPABILITY } from "./channel-task-waits-v1";
import { CHANNEL_TASK_WAITS_V2_CAPABILITY } from "./channel-task-waits-v2";
import { CHAT_COLORS_CAPABILITY } from "./chat-colors-v1";
import { CHAT_HISTORY_CAPABILITY } from "./chat-history-v1";
import { CLAUDE_API_KEY_CAPABILITY } from "./claude-api-key-v1";
import { CLAUDE_COMPACT_WINDOW_CAPABILITY } from "./claude-compact-window-v1";
import { CLAUDE_USER_SETUP_CAPABILITY } from "./claude-user-setup-v1";
import { CLIENT_BROWSER_CAPABILITY } from "./client-browser-v1";
import { CLIENT_COMPUTER_CAPABILITY, CLIENT_COMPUTER_USE_CAPABILITY } from "./client-computer-v1";
import { CODEX_API_KEY_CAPABILITY } from "./codex-api-key-v1";
import { COMPUTER_ACTIVITY_CAPABILITY } from "./computer-activity-v1";
import { CONDITIONAL_READ_CAPABILITY, SYNC_ONLY_RELOAD_CAPABILITY } from "./conditional-read-v1";
import { CONNECTORS_CAPABILITY, GITHUB_ACCOUNTS_CAPABILITY } from "./connectors-v1";
import { CONTEXT_COMPACT_CAPABILITY } from "./context-compact-v1";
import { CONTEXT_COMPACTION_SIZES_CAPABILITY } from "./context-compaction-sizes-v1";
import { CONTEXT_RESET_CAPABILITY } from "./context-reset-v1";
import { TEAM_CONTEXT_USAGE_CAPABILITY } from "./context-usage-v1";
import { CONVERSATION_DELTA_ITEM_TYPE_CAPABILITY } from "./conversation-delta-item-type-v1";
import { CONVERSATION_FILE_SEARCH_CAPABILITY } from "./conversation-file-search-v1";
import { CONVERSATION_UNREAD_FROM_CAPABILITY } from "./conversation-unread-from-v1";
import { CREDITS_HOLD_OWN_CAPABILITY } from "./credits-hold-own-v1";
import { CRM_CAPABILITY } from "./crm-v1";
import { CUSTOM_AGENTS_CAPABILITY } from "./custom-agents-v1";
import { CUSTOM_PROVIDER_EDIT_CAPABILITY } from "./custom-provider-edit-v1";
import { CUSTOM_PROVIDER_HARNESS_CHOICE_CAPABILITY } from "./custom-provider-harness-choice-v1";
import { CUSTOM_PROVIDER_HARNESS_CAPABILITY } from "./custom-provider-harness-v1";
import { CUSTOM_PROVIDER_MODEL_SETTINGS_CAPABILITY } from "./custom-provider-model-settings-v1";
import { CUSTOM_WIDGETS_CAPABILITY } from "./custom-widgets-v1";
import { DASHBOARD_PAGE_IMPORT_CAPABILITY, DASHBOARD_PAGES_CAPABILITY } from "./dashboard-pages-v1";
import { DASHBOARD_CAPABILITY, DASHBOARD_NUMBER_FORMS_CAPABILITY } from "./dashboard-v1";
import { DISCORD_ACCESS_CAPABILITY } from "./discord-access-v1";
import { EMAIL_DRAFTS_CAPABILITY } from "./email-drafts-v1";
import {
  EMAIL_BCC_CAPABILITY,
  EMAIL_CAPABILITY,
  EMAIL_DOMAIN_RULES_CAPABILITY,
  EMAIL_FILES_CAPABILITY,
  EMAIL_LINKS_CAPABILITY,
  EMAIL_MULTI_ACCOUNT_CAPABILITY,
  EMAIL_ORDER_CAPABILITY,
  EMAIL_SIGNATURE_CARDS_CAPABILITY,
  EMAIL_SUGGEST_CAPABILITY,
  EMAIL_SYNC_CAPABILITY,
  EMAIL_TEMPLATES_CAPABILITY,
} from "./email-v1";
import { EVENTS_CAPABILITY } from "./events-v1";
import { FEEDBACK_WITHDRAW_CAPABILITY } from "./feedback-withdraw-v1";
import { FOCUS_USE_CAPABILITY } from "./focus-use-v1";
import { FOLLOW_UPS_CAPABILITY } from "./follow-ups-v1";
import { FRAME_DEFLATE_CAPABILITY } from "./frame-deflate-v1";
import { GEMINI_LIVE_VOICE_CAPABILITY } from "./gemini-live-voice-v1";
import { GITHUB_SKILLS_CAPABILITY } from "./github-skills-v1";
import { GOOGLE_APPS_USAGE_CAPABILITY } from "./google-apps-usage-v1";
import { HERMES_IMPORT_CAPABILITY } from "./hermes-import-v1";
import { TEAM_HISTORY_EXTENT_CAPABILITY } from "./history-extent-v1";
import { HOST_ADMIN_CAPABILITY } from "./host-admin-v1";
import { HOST_AGENT_LIMIT_CAPABILITY } from "./host-agent-limit-v1";
import { HOST_APPEARANCE_CAPABILITY } from "./host-appearance-v1";
import { HOST_KEY_ROTATION_CAPABILITY } from "./host-key-rotation-v1";
import { HOST_MEMBER_UPDATE_CAPABILITY } from "./host-member-update-v1";
import { HOST_PERSONALITY_CAPABILITY } from "./host-personality-v1";
import { HOST_RELEASE_CAPABILITY } from "./host-release-v1";
import { HOST_RESTART_CAPABILITY } from "./host-restart-v1";
import { HOST_SHARED_INSTRUCTIONS_CAPABILITY } from "./host-shared-instructions-v1";
import { HOST_SIGNAL_HOME_CAPABILITY } from "./host-signal-home-v1";
import { HOST_TIMEZONE_CAPABILITY } from "./host-timezone-v1";
import { HOST_TURN_LIMITS_EVENTS_CAPABILITY } from "./host-turn-limits-events-v1";
import { HOST_TURN_LIMITS_CAPABILITY } from "./host-turn-limits-v1";
import { HOST_UPDATE_EARLY_ACCESS_CAPABILITY } from "./host-update-early-access-v1";
import { HOST_UPDATE_CAPABILITY } from "./host-update-v1";
import { HOST_VOICE_MODEL_CAPABILITY } from "./host-voice-model-v1";
import { HOSTED_SITES_CAPABILITY } from "./hosted-sites-v1";
import { INLINE_FILE_BODIES_CAPABILITY } from "./inline-file-bodies-v1";
import { INSTANCE_TRANSFER_CHUNKS_CAPABILITY } from "./instance-transfer-chunks-v1";
import { INSTANCE_TRANSFER_FULL_COPY_CAPABILITY } from "./instance-transfer-full-copy-v1";
import { INSTANCE_TRANSFER_LARGE_CAPABILITY } from "./instance-transfer-large-v1";
import { INSTANCE_TRANSFER_CAPABILITY } from "./instance-transfer-v1";
import { LARGE_AGENT_LISTS_CAPABILITY } from "./large-agent-lists-v1";
import { LIBRARY_FOLDERS_EVENTS_CAPABILITY } from "./library-folders-events-v1";
import { LIBRARY_FOLDERS_CAPABILITY } from "./library-folders-v1";
import { ANDROID_LIVE_ACTIVITY_PUSH_CAPABILITY } from "./live-activity-push-android-v1";
import { LIVE_ACTIVITY_PUSH_CAPABILITY } from "./live-activity-push-v1";
import { LIVE_VOICE_ACCOUNT_CAPABILITY } from "./live-voice-account-v1";
import { LIVE_VOICE_CAPABILITY } from "./live-voice-v1";
import { LOCAL_SERVERS_CAPABILITY } from "./local-servers-v1";
import { MAC_APPS_LIMIT_CAPABILITY } from "./mac-apps-limit-v1";
import { MACHINE_RESOURCES_CAPABILITY } from "./machine-resources-v1";
import { MCP_ACCESS_CAPABILITY } from "./mcp-access-v1";
import { MCP_MANY_SERVERS_CAPABILITY } from "./mcp-many-servers-v1";
import { MCP_SIGN_IN_APP_CAPABILITY } from "./mcp-sign-in-app-v1";
import { MCP_SIGN_IN_CAPABILITY } from "./mcp-sign-in-v1";
import { MEDIA_APPROVAL_CHOICE_CAPABILITY } from "./media-approval-choice-v1";
import { MEDIA_APPROVAL_CREDITS_CAPABILITY } from "./media-approval-credits-v1";
import { MEMBER_MESSAGE_STATS_CAPABILITY } from "./member-message-stats-v1";
import { TEAM_MEMORY_CHANGES_CAPABILITY } from "./memory-changes-v1";
import { MEMORY_REVIEW_CAPABILITY } from "./memory-review-v1";
import { TEAM_MESSAGE_CLIENT_ID_CAPABILITY } from "./message-client-id-v1";
import { MESSAGE_DELETE_CAPABILITY } from "./message-delete-v1";
import { MESSAGE_PINS_CAPABILITY } from "./message-pins-v1";
import { MESSAGING_STATUS_CAPABILITY } from "./messaging-status-v1";
import { MISTRAL_CODE_SIGN_IN_CAPABILITY } from "./mistral-code-sign-in-v1";
import { MODEL_STEERING_CAPABILITY } from "./model-steering-v1";
import { MODEL_SWITCH_ERROR_CAPABILITY } from "./model-switch-error-v1";
import { MODEL_VISIBILITY_KEPT_CAPABILITY } from "./model-visibility-kept-v1";
import { MODEL_VISIBILITY_CAPABILITY } from "./model-visibility-v1";
import { TEAM_NEAR_PAYMENT_CAPABILITY } from "./near-payment-v1";
import { NEAR_WALLET_CAPABILITY } from "./near-wallet-v1";
import { NOTIFICATION_ONLY_MY_AGENTS_CAPABILITY, NOTIFICATION_RULES_CAPABILITY } from "./notification-rules-v1";
import { ONEPASSWORD_CONNECTOR_CAPABILITY } from "./onepassword-connector-v1";
import { OPENBOT_CREDITS_EVENTS_CAPABILITY } from "./openbot-credits-events-v1";
import { OPENBOT_MCP_CAPABILITY } from "./openbot-mcp-v1";
import { OUTLOOK_MCP_CAPABILITY } from "./outlook-mcp-v1";
import { OWNER_TRANSFER_CAPABILITY } from "./owner-transfer-v1";
import { PASSWORD_MANAGERS_CAPABILITY } from "./password-managers-v1";
import { PENDING_APPROVAL_CAPABILITY } from "./pending-approval-v1";
import { PENDING_PROMPTS_CAPABILITY } from "./pending-prompts-v1";
import { PHONE_FEEDBACK_CAPABILITY } from "./phone-feedback-v1";
import { PLUGIN_CATALOG_CAPABILITY } from "./plugin-catalog-v1";
import { ASSISTANCE_CAPABILITY } from "./proactive-assistance-v1";
import { PROMPT_CACHE_TTL_CAPABILITY, PROMPT_CACHE_TTL_PI_CAPABILITY } from "./prompt-cache-ttl-v1";
import { TEAM_PROMPT_DETAIL_CAPABILITY } from "./prompt-detail-v1";
import { TEAM_PROMPT_MULTI_SELECT_CAPABILITY } from "./prompt-multi-select-v1";
import { PROMPT_SUGGESTION_CAPABILITY } from "./prompt-suggestion-v1";
import { PROVIDER_ACCOUNT_CODE_CAPABILITY } from "./provider-account-code-v1";
import { PROVIDER_ACCOUNT_API_KEYS_CAPABILITY, PROVIDER_ACCOUNT_KEYS_CAPABILITY } from "./provider-account-keys-v1";
import { PROVIDER_ACCOUNT_MODELS_CAPABILITY } from "./provider-account-models-v1";
import { PROVIDER_ACCOUNT_POOL_MODELS_CAPABILITY } from "./provider-account-pool-models-v1";
import { PROVIDER_ACCOUNT_POOL_STRATEGY_CAPABILITY } from "./provider-account-pool-strategy-v1";
import { PROVIDER_ACCOUNT_POOL_CAPABILITY } from "./provider-account-pool-v1";
import { PROVIDER_ACCOUNT_RELAY_CAPABILITY } from "./provider-account-relay-v1";
import { PROVIDER_ACCOUNT_RELAY_V2_CAPABILITY } from "./provider-account-relay-v2";
import { PROVIDER_ACCOUNTS_EVENTS_CAPABILITY } from "./provider-accounts-events-v1";
import { PROVIDER_ACCOUNTS_CAPABILITY } from "./provider-accounts-v1";
import { PROVIDER_DEFAULT_CAPABILITY } from "./provider-default-v1";
import { PROVIDER_DETECTION_CAPABILITY } from "./provider-detection-v1";
import { PROVIDER_ENVIRONMENT_CAPABILITY } from "./provider-environment-v1";
import { PROVIDER_HOST_SIGN_IN_CAPABILITY } from "./provider-host-sign-in-v1";
import { PROVIDER_MANY_ACCOUNTS_CAPABILITY } from "./provider-many-accounts-v1";
import { PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY } from "./provider-many-accounts-v2";
import { PROVIDER_MODEL_SOURCE_CAPABILITY } from "./provider-model-source-v1";
import { PROVIDER_SIGN_IN_RELAY_V2_CAPABILITY } from "./provider-sign-in-relay-v2";
import { PROVIDER_SIGN_OUT_CAPABILITY, PROVIDER_SIGN_OUT_KEEPS_ACCOUNTS_CAPABILITY } from "./provider-sign-out-v1";
import { PROVIDER_USAGE_RESET_CAPABILITY } from "./provider-usage-reset-v1";
import { PROVIDER_USE_CAPABILITY } from "./provider-use-v1";
import { PROVIDERS_ADMIN_CAPABILITY } from "./providers-v1";
import { PROVIDERS_RUNTIMES_V2_CAPABILITY } from "./providers-v2";
import { PROVIDERS_SIGN_IN_V3_CAPABILITY } from "./providers-v3";
import { PROVIDERS_V4_CAPABILITY } from "./providers-v4";
import { PROVIDERS_V5_CAPABILITY } from "./providers-v5";
import { PROVIDERS_V8_CAPABILITY } from "./providers-v8";
import { PUSH_NOTIFICATION_THREADS_CAPABILITY } from "./push-notification-threads-v1";
import { PUSH_NOTIFICATION_VOICE_CALL_CAPABILITY } from "./push-notification-voice-call-v1";
import { PUSH_NOTIFICATION_WORKFLOWS_CAPABILITY } from "./push-notification-workflows-v1";
import { ANDROID_PUSH_NOTIFICATIONS_CAPABILITY } from "./push-notifications-android-v1";
import { PUSH_NOTIFICATIONS_CAPABILITY } from "./push-notifications-v1";
import { TEAM_QUEUE_EDIT_CAPABILITY } from "./queue-edit-v1";
import { QUEUE_HOLD_CAPABILITY, QUEUE_HOLD_SIGN_IN_CAPABILITY } from "./queue-hold-v1";
import { QUEUE_WELCOME_CAPABILITY } from "./queue-welcome-v1";
import { QUIET_TURN_CAPABILITY } from "./quiet-turn-v1";
import { TEAM_REASONING_EFFORTS_CAPABILITY } from "./reasoning-efforts-v1";
import { TEAM_PERSISTENT_REASONING_CAPABILITY } from "./reasoning-efforts-v2";
import { REMOTE_CHAT_CONTENT_CAPABILITY } from "./remote-chat-content-v1";
import { teamRoutePathname } from "./route-pathname";
import { ROUTINE_CALENDAR_CAPABILITY } from "./routine-calendar-v1";
import { ROUTINE_CALENDAR_WORKFLOWS_CAPABILITY } from "./routine-calendar-workflows-v1";
import { ROUTINE_CARDS_CAPABILITY } from "./routine-cards-v1";
import { ROUTINE_CHECK_SCRIPTS_CAPABILITY } from "./routine-check-scripts-v1";
import { ROUTINE_FLOW_STOP_CAPABILITY } from "./routine-flow-stop-v1";
import { ROUTINE_FLOWS_CAPABILITY } from "./routine-flows-v1";
import { ROUTINE_PAUSE_REASONS_CAPABILITY } from "./routine-pause-reasons-v1";
import { ROUTINE_QUIET_ANSWERS_CAPABILITY } from "./routine-quiet-answers-v1";
import { ROUTINE_RECOVERY_CAPABILITY } from "./routine-recovery-v1";
import { ROUTINE_RESULTS_CAPABILITY } from "./routine-results-v1";
import { ROUTINE_RESULTS_WHATSAPP_CAPABILITY } from "./routine-results-whatsapp-v1";
import { ROUTINE_RUN_COMMAND_CAPABILITY } from "./routine-run-command-v1";
import { ROUTINE_RUN_PLACE_CAPABILITY } from "./routine-run-place-v1";
import { ROUTINE_THREAD_TURN_CAPABILITY } from "./routine-thread-turn-v1";
import { ROUTINES_ONCE_CAPABILITY } from "./routines-once-v1";
import { SERVER_AUDIT_CAPABILITY } from "./server-audit-v1";
import { SERVER_RECAP_CAPABILITY } from "./server-recap-v1";
import { SERVER_SAFE_MODE_CAPABILITY } from "./server-safe-mode-v1";
import { SETTING_LINK_MARKERS_CAPABILITY } from "./setting-link-markers-v1";
import { SHARED_TABLES_CAPABILITY } from "./shared-tables-v1";
import { SIDE_QUESTION_CAPABILITY, SIDE_QUESTION_THREADS_CAPABILITY } from "./side-question-v1";
import { SIDEBAR_FOLDERS_CAPABILITY } from "./sidebar-folders-v1";
import { SIDEBAR_FOLDER_PINS_CAPABILITY, SIDEBAR_PINS_CAPABILITY } from "./sidebar-pins-v1";
import { SIGN_IN_RELAY_DEEP_LINK_CAPABILITY } from "./sign-in-relay-deep-link-v1";
import { SIGN_IN_RELAY_RETURN_CAPABILITY } from "./sign-in-relay-return-v1";
import { SIGN_IN_RELAY_CAPABILITY } from "./sign-in-relay-v1";
import { SKILL_LEARNING_CAPABILITY } from "./skill-learning-v1";
import { SKILL_LIBRARY_CAPABILITY } from "./skill-library-v1";
import { SKILL_PROBLEMS_CAPABILITY } from "./skill-problems-v1";
import { SKILLS_ADMIN_CAPABILITY } from "./skills-admin-v1";
import { SKILLS_EVENTS_CAPABILITY } from "./skills-events-v1";
import { SPOKEN_MESSAGE_CAPABILITY } from "./spoken-message-v1";
import { SPREADSHEET_CELLS_CAPABILITY } from "./spreadsheet-cells-v1";
import { STOPPED_NOTICE_TURN_CAPABILITY } from "./stopped-notice-turn-v1";
import { STORAGE_CHANNEL_CAPABILITY } from "./storage-channel-v1";
import { STORAGE_DISK_CAPABILITY } from "./storage-disk-v1";
import { STORAGE_USER_FILES_CAPABILITY } from "./storage-user-files-v1";
import { STORAGE_WORKFLOW_FILES_CAPABILITY } from "./storage-workflow-files-v1";
import { TEAM_SUBAGENTS_CAPABILITY } from "./subagents-v1";
import { SYNC_LOG_META_CAPABILITY } from "./sync-log-meta-v1";
import { SYNC_CAPABILITY } from "./sync-v1";
import { T3_CODE_CAPABILITY } from "./t3-code-v1";
import { THREAD_MESSAGE_SEARCH_CAPABILITY } from "./thread-message-search-v1";
import { TEAM_TURN_STARTED_AT_CAPABILITY } from "./turn-started-at-v1";
import { TEAM_UI_BLOCK_AUTO_ANSWER_CAPABILITY } from "./ui-block-auto-answer-v1";
import { TEAM_UI_BLOCK_HEALTH_CAPABILITY } from "./ui-block-health-v1";
import { TEAM_UI_BLOCK_LOCATION_CAPABILITY } from "./ui-block-location-v1";
import { UI_BLOCK_PREVIEW_EDIT_CAPABILITY } from "./ui-block-preview-edit-v1";
import { TEAM_UI_BLOCK_VAULT_CAPABILITY } from "./ui-block-vault-v1";
import { TEAM_UI_BLOCKS_CAPABILITY } from "./ui-blocks-v1";
import { USAGE_CREDITS_CAPABILITY } from "./usage-credits-v1";
import { TEAM_USAGE_GROUPS_CAPABILITY } from "./usage-groups-v1";
import { USAGE_LIMIT_EVENT_CAPABILITY } from "./usage-limit-event-v1";
import { TEAM_USAGE_READ_FAILED_REASON_CAPABILITY } from "./usage-read-failed-reason-v1";
import { TEAM_USAGE_READ_FAILED_CAPABILITY } from "./usage-read-failed-v1";
import { TEAM_USAGE_TERTIARY_CAPABILITY } from "./usage-tertiary-v1";
import { USER_ANSWER_TURN_CAPABILITY } from "./user-answer-turn-v1";
import {
  highestCommonTeamProtocol,
  TEAM_CAPABILITIES_HEADER,
  type TeamProtocolSupportV1,
  teamProtocolUpdateDirection,
} from "./v1";
import { TEAM_PROTOCOL_V3 } from "./v3";
import { TEAM_OPEN_PROVIDERS_CAPABILITY } from "./v8";
import {
  decodeTeamProtocolSupportV9,
  TEAM_LONG_CAPABILITY_LISTS_CAPABILITY,
  TEAM_PROTOCOL_V9,
  type TeamProtocolSupportV9,
} from "./v9";
import {
  decodeTeamProtocolSupportV10,
  hasTeamProtocolV10Lists,
  TEAM_ABSENT_CAPABILITIES_HEADER,
  TEAM_CAPABILITY_BASELINE_CAPABILITY,
  TEAM_PROTOCOL_V10,
  type TeamCapabilitiesV10,
} from "./v10";
import { VAULT_IMPORT_CAPABILITY } from "./vault-import-v1";
import { VAULT_MEMBER_SAVE_CAPABILITY } from "./vault-member-save-v1";
import { VAULT_CAPABILITY } from "./vault-v1";
import { VAULT_V2_CAPABILITY } from "./vault-v2";
import { VAULT_V3_CAPABILITY } from "./vault-v3";
import { VAULT_V4_CAPABILITY } from "./vault-v4";
import { TEAM_VIDEO_GENERATION_CAPABILITY } from "./video-generation-v1";
import { VOICE_AGENT_PREPARE_CAPABILITY } from "./voice-agent-prepare-v1";
import { VOICE_MESSAGE_AUDIO_CAPABILITY } from "./voice-message-audio-v1";
import { VOICE_TRANSCRIPTION_CAPABILITY } from "./voice-transcription-v1";
import { WATCH_RELAY_TEAM_CAPABILITY } from "./watch-relay-v1";
import { WEBHOOK_AGENT_SECRET_CAPABILITY } from "./webhook-agent-secret-v1";
import { WEBHOOK_DOMAIN_CAPABILITY } from "./webhook-domain-v1";
import { WEBHOOK_SENDER_FORMATS_CAPABILITY } from "./webhook-sender-formats-v1";
import { WEBHOOK_SENDER_SECRET_CAPABILITY } from "./webhook-sender-secret-v1";
import { WEBHOOK_TESTS_CAPABILITY } from "./webhook-tests-v1";
import { FILE_REQUEST_ID_CAPABILITY } from "./webrtc-framing";
import { WHATSAPP_AGENT_CONNECTOR_CAPABILITY } from "./whatsapp-agent-connector-v1";
import { WHATSAPP_CONNECTOR_CAPABILITY } from "./whatsapp-connector-v1";
import { WHATSAPP_EVERY_MESSAGE_CAPABILITY } from "./whatsapp-every-message-v1";
import { WHATSAPP_FAILURE_NOTICES_CAPABILITY } from "./whatsapp-failure-notices-v1";
import { WHATSAPP_READ_ONLY_CAPABILITY } from "./whatsapp-read-only-v1";
import { WHATSAPP_STATUS_REACTIONS_CAPABILITY } from "./whatsapp-status-reactions-v1";
import { WHATSAPP_WORKING_MESSAGE_CAPABILITY } from "./whatsapp-working-message-v1";
import { WORKFLOW_BUILDER_CAPABILITY } from "./workflow-builder-v1";
import { WORKFLOW_FOLDERS_CAPABILITY } from "./workflow-folders-v1";
import { WORKFLOW_PRESENCE_CAPABILITY } from "./workflow-presence-v1";
import { WORKFLOWS_AGENT_FILES_CAPABILITY } from "./workflows-agent-files-v1";
import { WORKFLOWS_ANSWERS_CAPABILITY } from "./workflows-answers-v1";
import { WORKFLOWS_CHANNELS_CAPABILITY } from "./workflows-channels-v1";
import { WORKFLOWS_CHATS_CAPABILITY } from "./workflows-chats-v1";
import { WORKFLOWS_CONCURRENCY_CAPABILITY } from "./workflows-concurrency-v1";
import { WORKFLOWS_CREDIT_MEDIA_UNAVAILABLE_CAPABILITY } from "./workflows-credit-media-unavailable-v1";
import { WORKFLOWS_CREDIT_MEDIA_CAPABILITY } from "./workflows-credit-media-v1";
import { WORKFLOWS_EMAIL_CAPABILITY } from "./workflows-email-v1";
import { WORKFLOWS_GITHUB_CAPABILITY } from "./workflows-github-v1";
import { WORKFLOWS_HIGGSFIELD_CAPABILITY } from "./workflows-higgsfield-v1";
import { WORKFLOWS_MEDIA_ACCOUNT_CAPABILITY } from "./workflows-media-account-v1";
import { WORKFLOWS_MEDIA_CATALOG_CAPABILITY } from "./workflows-media-catalog-v1";
import { WORKFLOWS_MEDIA_CATALOG_V2_CAPABILITY } from "./workflows-media-catalog-v2";
import { WORKFLOWS_MEDIA_CLIPS_CAPABILITY } from "./workflows-media-clips-v1";
import { WORKFLOWS_MEDIA_SERVICE_ACCOUNT_CAPABILITY } from "./workflows-media-service-account-v1";
import { WORKFLOWS_MEDIA_SIZE_CAPABILITY } from "./workflows-media-size-v1";
import { WORKFLOWS_MEDIA_TRANSPARENT_CAPABILITY } from "./workflows-media-transparent-v1";
import { WORKFLOWS_MEDIA_CAPABILITY } from "./workflows-media-v1";
import { WORKFLOWS_PAUSE_CAPABILITY } from "./workflows-pause-v1";
import { WORKFLOWS_PORTABLE_CAPABILITY } from "./workflows-portable-v1";
import { WORKFLOWS_STEP_SETTINGS_CAPABILITY } from "./workflows-step-settings-v1";
import { WORKFLOWS_SUNRA_CAPABILITY } from "./workflows-sunra-v1";
import { WORKFLOWS_CAPABILITY } from "./workflows-v1";
import { WORKSPACE_DIRECTORY_CAPABILITY } from "./workspace-directory-v1";
import { WORKSPACE_ONLY_PROCESS_LIMIT_CAPABILITY } from "./workspace-only-process-limit-v1";

export const TEAM_SEMANTIC_TAGS_CAPABILITY = "installed-skills";
export const TEAM_AGENT_ACTIVITY_CAPABILITY = "agent-activity";
export const TEAM_CONVERSATION_UNREAD_CAPABILITY = "conversation-unread";
export const TEAM_MODEL_SCOPED_USAGE_CAPABILITY = "model-scoped-usage";
export const TEAM_AGENT_CREATE_MODEL_CAPABILITY = "agent-create-model";
export const TEAM_MEDIA_ATTACHMENTS_CAPABILITY = "media-attachments";
export const TEAM_EML_ATTACHMENTS_CAPABILITY = "eml-attachments";
export const TEAM_ZIP_ATTACHMENTS_CAPABILITY = "zip-attachments";
export const TEAM_MP4_ATTACHMENTS_CAPABILITY = "mp4-attachments";
export const TEAM_SVG_ATTACHMENTS_CAPABILITY = "svg-attachments";
export const AGENT_HIDDEN_WORK_CAPABILITY = "agent-hidden-work";
export const TEAM_ANY_FILE_ATTACHMENTS_CAPABILITY = "any-file-attachments";
export const MCP_ACCOUNTS_CAPABILITY = "mcp-accounts-v1";
export const MCP_MEMBER_ACCESS_CAPABILITY = "mcp-member-access-v1";
export const TEAM_MEMBER_LEAVE_CAPABILITY = "member-leave-v1";
export const TEAM_QUEUE_WINDOW_CAPABILITY = "queue-window-v1";
export const AGENT_MEET_CAPABILITY = "agent-meet-v1";
export const AGENT_MEET_RECOVERY_CAPABILITY = "agent-meet-recovery-v1";
export {
  ACP_REGISTRY_CAPABILITY,
  AGENT_ACCESS_CAPABILITY,
  AGENT_ACTIVE_QUEUES_CAPABILITY,
  AGENT_ADMIN_CAPABILITY,
  AGENT_BACKGROUND_WORK_CAPABILITY,
  AGENT_BACKUP_MODEL_EFFORT_CAPABILITY,
  AGENT_BACKUP_MODELS_CAPABILITY,
  AGENT_BUILTIN_MEMORY_CAPABILITY,
  AGENT_COLORS_CAPABILITY,
  AGENT_CREATE_OPERATION_CAPABILITY,
  AGENT_DEFAULTS_CAPABILITY,
  AGENT_EMAIL_SEND_CAPABILITY,
  AGENT_ERROR_LINK_CAPABILITY,
  AGENT_FAST_MODE_CAPABILITY,
  AGENT_FOLDERS_CAPABILITY,
  AGENT_HIDDEN_CAPABILITY,
  AGENT_HOST_SETTINGS_CAPABILITY,
  AGENT_IMPORT_CAPABILITY,
  AGENT_IMPORT_V2_CAPABILITY,
  AGENT_INSTALL_CAPABILITY,
  AGENT_INSTRUCTIONS_CAPABILITY,
  AGENT_MEMORIES_CAPABILITY,
  AGENT_MEMORY_LIMIT_CAPABILITY,
  AGENT_MEMORY_SOURCE_CAPABILITY,
  AGENT_MEMORY_SOURCE_SELF_HOSTED_CAPABILITY,
  AGENT_MODEL_INPUTS_CAPABILITY,
  AGENT_NEW_CHAT_CAPABILITY,
  AGENT_NOTIFICATION_LEVELS_CAPABILITY,
  AGENT_PENDING_RUNTIME_CAPABILITY,
  AGENT_PLAN_CARD_CAPABILITY,
  AGENT_PLAN_STEPS_CAPABILITY,
  AGENT_PUBLISH_CAPABILITY,
  AGENT_QUEUE_TASK_CAPABILITY,
  AGENT_SESSION_SETTINGS_CAPABILITY,
  AGENT_SPEED_CAPABILITY,
  AGENT_TASK_LIMIT_CAPABILITY,
  AGENT_TASK_UI_BLOCKS_CAPABILITY,
  AGENT_TASKS_CAPABILITY,
  AGENT_THREAD_BRANCHES_CAPABILITY,
  AGENT_THREAD_FILES_CAPABILITY,
  AGENT_THREAD_NAMING_CAPABILITY,
  AGENT_THREAD_PAGES_CAPABILITY,
  AGENT_THREAD_READS_CAPABILITY,
  AGENT_THREAD_REPLIES_CAPABILITY,
  AGENT_THREAD_REQUESTS_CAPABILITY,
  AGENT_THREADS_CAPABILITY,
  AGENT_TURN_RETRY_CAPABILITY,
  AGENT_UPDATE_CAPABILITY,
  AGENT_VOICES_CAPABILITY,
  AGENT_WAITS_CAPABILITY,
  AGENT_WELCOME_CAPABILITY,
  ANDROID_PUSH_NOTIFICATIONS_CAPABILITY,
  ATTACHMENT_PREVIEW_CAPABILITY,
  ATTACHMENT_RANGES_CAPABILITY,
  BACKGROUND_COMPACTION_CAPABILITY,
  BACKGROUND_PROCESSES_CAPABILITY,
  BITWARDEN_CONNECTOR_CAPABILITY,
  BROWSER_EGRESS_CAPABILITY,
  BROWSER_ELEMENT_NOTES_CAPABILITY,
  BROWSER_HTTP_SIGN_IN_CAPABILITY,
  BROWSER_PAGE_STATE_CAPABILITY,
  BROWSER_PERMISSIONS_CAPABILITY,
  BROWSER_PROFILES_CAPABILITY,
  BROWSER_PROFILES_EVENTS_CAPABILITY,
  BROWSER_PROXIES_CAPABILITY,
  BROWSER_SECRET_VAULT_CAPABILITY,
  BROWSER_SIGN_IN_CAPABILITY,
  BROWSER_SIGN_IN_STORAGE_CAPABILITY,
  BROWSER_TEACH_CAPABILITY,
  BROWSER_USER_CONTROL_CAPABILITY,
  BROWSER_VAULT_SKIP_CAPABILITY,
  BROWSING_MEMORY_CAPABILITY,
  CACHE_EXPIRY_COMPACTION_CAPABILITY,
  CHANNEL_BROWSER_CAPABILITY,
  CHANNEL_COMPACT_AVAILABILITY_CAPABILITY,
  CHANNEL_DELETE_CAPABILITY,
  CHANNEL_FOLDERS_CAPABILITY,
  CHANNEL_ISOLATION_CAPABILITY,
  CHANNEL_PAGE_TASKS_CAPABILITY,
  CHANNEL_PARALLEL_LIMIT_CAPABILITY,
  CHANNEL_PICTURE_CAPABILITY,
  CHANNEL_SEEN_SUBTASKS_CAPABILITY,
  CHANNEL_TASK_CANCEL_CAPABILITY,
  CHANNEL_TASK_RETRY_CAPABILITY,
  CHANNEL_TASK_WAITS_CAPABILITY,
  CHANNEL_TASK_WAITS_V2_CAPABILITY,
  CHAT_COLORS_CAPABILITY,
  CHAT_HISTORY_CAPABILITY,
  COMPUTER_ACTIVITY_CAPABILITY,
  CONNECTORS_CAPABILITY,
  CONTEXT_COMPACT_CAPABILITY,
  CONTEXT_RESET_CAPABILITY,
  CONVERSATION_DELTA_ITEM_TYPE_CAPABILITY,
  CONVERSATION_FILE_SEARCH_CAPABILITY,
  CONVERSATION_UNREAD_FROM_CAPABILITY,
  CRM_CAPABILITY,
  CUSTOM_AGENTS_CAPABILITY,
  CUSTOM_PROVIDER_EDIT_CAPABILITY,
  CUSTOM_PROVIDER_HARNESS_CAPABILITY,
  CUSTOM_PROVIDER_HARNESS_CHOICE_CAPABILITY,
  CUSTOM_WIDGETS_CAPABILITY,
  DASHBOARD_CAPABILITY,
  DASHBOARD_PAGE_IMPORT_CAPABILITY,
  DASHBOARD_PAGES_CAPABILITY,
  DISCORD_ACCESS_CAPABILITY,
  EVENTS_CAPABILITY,
  FEEDBACK_CHECK_CAPABILITY,
  FEEDBACK_WITHDRAW_CAPABILITY,
  FOCUS_USE_CAPABILITY,
  HOST_ADMIN_CAPABILITY,
  HOST_AGENT_LIMIT_CAPABILITY,
  HOST_APPEARANCE_CAPABILITY,
  HOST_KEY_ROTATION_CAPABILITY,
  HOST_MEMBER_UPDATE_CAPABILITY,
  HOST_RELEASE_CAPABILITY,
  HOST_RESTART_CAPABILITY,
  HOST_TIMEZONE_CAPABILITY,
  HOST_TURN_LIMITS_CAPABILITY,
  HOST_TURN_LIMITS_EVENTS_CAPABILITY,
  HOST_UPDATE_CAPABILITY,
  HOST_UPDATE_EARLY_ACCESS_CAPABILITY,
  HOSTED_SITES_CAPABILITY,
  INSTANCE_TRANSFER_CAPABILITY,
  INSTANCE_TRANSFER_CHUNKS_CAPABILITY,
  INSTANCE_TRANSFER_FULL_COPY_CAPABILITY,
  INSTANCE_TRANSFER_LARGE_CAPABILITY,
  LARGE_AGENT_LISTS_CAPABILITY,
  LIBRARY_FOLDERS_CAPABILITY,
  LIBRARY_FOLDERS_EVENTS_CAPABILITY,
  LIVE_ACTIVITY_PUSH_CAPABILITY,
  LOCAL_SERVERS_CAPABILITY,
  MAC_APPS_LIMIT_CAPABILITY,
  MACHINE_RESOURCES_CAPABILITY,
  MARKETPLACE_INSTALL_PIN_CAPABILITY,
  MCP_ACCESS_CAPABILITY,
  MCP_MANY_SERVERS_CAPABILITY,
  MCP_SERVERS_CAPABILITY,
  MCP_SIGN_IN_APP_CAPABILITY,
  MCP_SIGN_IN_CAPABILITY,
  MEDIA_APPROVAL_CHOICE_CAPABILITY,
  MEDIA_APPROVAL_CREDITS_CAPABILITY,
  MEMBER_MESSAGE_STATS_CAPABILITY,
  MEMORY_REVIEW_CAPABILITY,
  MESSAGE_DELETE_CAPABILITY,
  MESSAGE_PINS_CAPABILITY,
  MODEL_STEERING_CAPABILITY,
  MODEL_SWITCH_ERROR_CAPABILITY,
  MODEL_VISIBILITY_CAPABILITY,
  NEAR_WALLET_CAPABILITY,
  ONEPASSWORD_CONNECTOR_CAPABILITY,
  OPENBOT_CREDITS_EVENTS_CAPABILITY,
  OPENBOT_MCP_CAPABILITY,
  OUTLOOK_MCP_CAPABILITY,
  PASSWORD_MANAGERS_CAPABILITY,
  PENDING_APPROVAL_CAPABILITY,
  PHONE_FEEDBACK_CAPABILITY,
  PLUGIN_CATALOG_CAPABILITY,
  PROMPT_CACHE_TTL_CAPABILITY,
  PROMPT_CACHE_TTL_PI_CAPABILITY,
  PROVIDER_ACCOUNT_RELAY_CAPABILITY,
  PROVIDER_ACCOUNT_RELAY_V2_CAPABILITY,
  PROVIDER_ACCOUNTS_CAPABILITY,
  PROVIDER_ACCOUNTS_EVENTS_CAPABILITY,
  PROVIDER_DEFAULT_CAPABILITY,
  PROVIDER_HOST_SIGN_IN_CAPABILITY,
  PROVIDER_MODEL_SOURCE_CAPABILITY,
  PROVIDER_SIGN_IN_RELAY_V2_CAPABILITY,
  PROVIDER_SIGN_OUT_CAPABILITY,
  PROVIDER_SIGN_OUT_KEEPS_ACCOUNTS_CAPABILITY,
  PROVIDER_USAGE_RESET_CAPABILITY,
  PROVIDER_USE_CAPABILITY,
  PROVIDERS_ADMIN_CAPABILITY,
  PROVIDERS_RUNTIMES_V2_CAPABILITY,
  PROVIDERS_SIGN_IN_V3_CAPABILITY,
  PROVIDERS_V4_CAPABILITY,
  PROVIDERS_V5_CAPABILITY,
  PROVIDERS_V8_CAPABILITY,
  PUSH_NOTIFICATION_THREADS_CAPABILITY,
  PUSH_NOTIFICATIONS_CAPABILITY,
  QUIET_TURN_CAPABILITY,
  ROUTINE_CALENDAR_CAPABILITY,
  ROUTINE_CALENDAR_WORKFLOWS_CAPABILITY,
  ROUTINE_CARDS_CAPABILITY,
  ROUTINE_CHECK_SCRIPTS_CAPABILITY,
  ROUTINE_FLOW_STOP_CAPABILITY,
  ROUTINE_FLOWS_CAPABILITY,
  ROUTINE_PAUSE_REASONS_CAPABILITY,
  ROUTINE_QUIET_ANSWERS_CAPABILITY,
  ROUTINE_RECOVERY_CAPABILITY,
  ROUTINE_RESULTS_CAPABILITY,
  ROUTINE_RUN_PLACE_CAPABILITY,
  ROUTINES_ONCE_CAPABILITY,
  SERVER_AUDIT_CAPABILITY,
  SERVER_RECAP_CAPABILITY,
  SERVER_SAFE_MODE_CAPABILITY,
  SETTING_LINK_MARKERS_CAPABILITY,
  SHARED_TABLES_CAPABILITY,
  SIDE_QUESTION_CAPABILITY,
  SIDE_QUESTION_THREADS_CAPABILITY,
  SIDEBAR_FOLDER_PINS_CAPABILITY,
  SIDEBAR_FOLDERS_CAPABILITY,
  SIDEBAR_PINS_CAPABILITY,
  SIGN_IN_RELAY_CAPABILITY,
  SIGN_IN_RELAY_DEEP_LINK_CAPABILITY,
  SIGN_IN_RELAY_RETURN_CAPABILITY,
  SKILL_LEARNING_CAPABILITY,
  SKILL_LIBRARY_CAPABILITY,
  SKILL_PROBLEMS_CAPABILITY,
  SKILLS_ADMIN_CAPABILITY,
  SKILLS_EVENTS_CAPABILITY,
  STORAGE_CAPABILITY,
  STORAGE_CHANNEL_CAPABILITY,
  STORAGE_DISK_CAPABILITY,
  STORAGE_USER_FILES_CAPABILITY,
  SYNC_CAPABILITY,
  SYNC_LOG_META_CAPABILITY,
  T3_CODE_CAPABILITY,
  TEAM_BROWSER_NAVIGATION_CAPABILITY,
  TEAM_BROWSER_VIEW_CAPABILITY,
  TEAM_BROWSER_VIEW_CLIPBOARD_CAPABILITY,
  TEAM_BROWSER_VIEW_CONTEXT_MENU_CAPABILITY,
  TEAM_BROWSER_VIEW_CURSOR_CAPABILITY,
  TEAM_BROWSER_VIEW_DIALOG_CAPABILITY,
  TEAM_BROWSER_VIEW_FRAME_POINT_CAPABILITY,
  TEAM_BROWSER_VIEW_FRAME_SIZE_CAPABILITY,
  TEAM_BROWSER_VIEW_PAGE_COPY_CAPABILITY,
  TEAM_BROWSER_VIEW_VIEWPORT_CAPABILITY,
  TEAM_CHANNEL_ATTENTION_CAPABILITY,
  TEAM_CONTEXT_USAGE_CAPABILITY,
  TEAM_HISTORY_EXTENT_CAPABILITY,
  TEAM_MEMORY_CHANGES_CAPABILITY,
  TEAM_MESSAGE_CLIENT_ID_CAPABILITY,
  TEAM_NEAR_PAYMENT_CAPABILITY,
  TEAM_PERSISTENT_REASONING_CAPABILITY,
  TEAM_PROMPT_DETAIL_CAPABILITY,
  TEAM_PROMPT_MULTI_SELECT_CAPABILITY,
  TEAM_REASONING_EFFORTS_CAPABILITY,
  TEAM_SUBAGENTS_CAPABILITY,
  TEAM_TURN_STARTED_AT_CAPABILITY,
  TEAM_UI_BLOCK_AUTO_ANSWER_CAPABILITY,
  TEAM_UI_BLOCK_LOCATION_CAPABILITY,
  TEAM_UI_BLOCK_VAULT_CAPABILITY,
  TEAM_UI_BLOCKS_CAPABILITY,
  TEAM_USAGE_GROUPS_CAPABILITY,
  TEAM_USAGE_READ_FAILED_CAPABILITY,
  TEAM_USAGE_READ_FAILED_REASON_CAPABILITY,
  TEAM_USAGE_TERTIARY_CAPABILITY,
  TEAM_VIDEO_GENERATION_CAPABILITY,
  THREAD_MESSAGE_SEARCH_CAPABILITY,
  UI_BLOCK_PREVIEW_EDIT_CAPABILITY,
  USAGE_CREDITS_CAPABILITY,
  VAULT_CAPABILITY,
  VAULT_IMPORT_CAPABILITY,
  VAULT_MEMBER_SAVE_CAPABILITY,
  VAULT_V2_CAPABILITY,
  VAULT_V3_CAPABILITY,
  VAULT_V4_CAPABILITY,
  WATCH_RELAY_TEAM_CAPABILITY,
  WEBHOOK_AGENT_SECRET_CAPABILITY,
  WEBHOOK_DOMAIN_CAPABILITY,
  WEBHOOK_SENDER_FORMATS_CAPABILITY,
  WEBHOOK_SENDER_SECRET_CAPABILITY,
  WEBHOOK_TESTS_CAPABILITY,
  WHATSAPP_CONNECTOR_CAPABILITY,
  WHATSAPP_STATUS_REACTIONS_CAPABILITY,
  WHATSAPP_WORKING_MESSAGE_CAPABILITY,
  WORKFLOW_FOLDERS_CAPABILITY,
  WORKFLOW_PRESENCE_CAPABILITY,
  WORKFLOWS_AGENT_FILES_CAPABILITY,
  WORKFLOWS_ANSWERS_CAPABILITY,
  WORKFLOWS_CAPABILITY,
  WORKFLOWS_CHANNELS_CAPABILITY,
  WORKFLOWS_CHATS_CAPABILITY,
  WORKFLOWS_CREDIT_MEDIA_CAPABILITY,
  WORKFLOWS_CREDIT_MEDIA_UNAVAILABLE_CAPABILITY,
  WORKFLOWS_EMAIL_CAPABILITY,
  WORKFLOWS_GITHUB_CAPABILITY,
  WORKFLOWS_HIGGSFIELD_CAPABILITY,
  WORKFLOWS_MEDIA_ACCOUNT_CAPABILITY,
  WORKFLOWS_MEDIA_CAPABILITY,
  WORKFLOWS_MEDIA_CATALOG_CAPABILITY,
  WORKFLOWS_MEDIA_CATALOG_V2_CAPABILITY,
  WORKFLOWS_MEDIA_CLIPS_CAPABILITY,
  WORKFLOWS_MEDIA_SERVICE_ACCOUNT_CAPABILITY,
  WORKFLOWS_MEDIA_SIZE_CAPABILITY,
  WORKFLOWS_MEDIA_TRANSPARENT_CAPABILITY,
  WORKFLOWS_PAUSE_CAPABILITY,
  WORKFLOWS_PORTABLE_CAPABILITY,
  WORKFLOWS_STEP_SETTINGS_CAPABILITY,
  WORKFLOWS_SUNRA_CAPABILITY,
  WORKSPACE_DIRECTORY_CAPABILITY,
  WORKSPACE_ONLY_PROCESS_LIMIT_CAPABILITY,
};

interface TeamCapabilityPlacement {
  readonly since: 1 | 7 | 8 | 9 | 10;
  readonly bootstrap: boolean;
}

const ALL_BOOTSTRAP = { since: 1, bootstrap: true } as const satisfies TeamCapabilityPlacement;
const ALL = { since: 1, bootstrap: false } as const satisfies TeamCapabilityPlacement;
const V7_BOOTSTRAP = { since: 7, bootstrap: true } as const satisfies TeamCapabilityPlacement;
const V7 = { since: 7, bootstrap: false } as const satisfies TeamCapabilityPlacement;
const V8 = { since: 8, bootstrap: false } as const satisfies TeamCapabilityPlacement;
const V9_BOOTSTRAP = { since: 9, bootstrap: true } as const satisfies TeamCapabilityPlacement;
const V9 = { since: 9, bootstrap: false } as const satisfies TeamCapabilityPlacement;
const V10 = { since: 10, bootstrap: false } as const satisfies TeamCapabilityPlacement;

const TEAM_CAPABILITY_REGISTRY = [
  [BROWSER_SECRET_CAPABILITY, ALL_BOOTSTRAP],
  ["agent-runtime-snapshots", ALL_BOOTSTRAP],
  ["browser-control", ALL_BOOTSTRAP],
  ["conversation-pagination", ALL_BOOTSTRAP],
  ["direct-messages", ALL_BOOTSTRAP],
  ["hosted-site-event-markers", ALL_BOOTSTRAP],
  ["remote-desktop", ALL_BOOTSTRAP],
  ["routine-event-markers", ALL_BOOTSTRAP],
  ["routine-run-event-markers", ALL_BOOTSTRAP],
  ["sidebar-layout", ALL_BOOTSTRAP],
  ["agent-duplication", ALL_BOOTSTRAP],
  ["opencode", ALL_BOOTSTRAP],
  ["local-providers", ALL_BOOTSTRAP],
  ["local-providers-v2", ALL_BOOTSTRAP],
  ["local-providers-v3", V7_BOOTSTRAP],
  [TEAM_OPEN_PROVIDERS_CAPABILITY, V8],
  [TEAM_LONG_CAPABILITY_LISTS_CAPABILITY, V9_BOOTSTRAP],
  ["remote-desktop-setup", ALL_BOOTSTRAP],
  [TEAM_QUEUE_EDIT_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_BROWSER_NAVIGATION_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_BROWSER_VIEW_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_BROWSER_VIEW_FRAME_POINT_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_BROWSER_VIEW_CURSOR_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_BROWSER_VIEW_CLIPBOARD_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_BROWSER_VIEW_VIEWPORT_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_BROWSER_VIEW_CONTEXT_MENU_CAPABILITY, ALL_BOOTSTRAP],
  ["agent-profile-generation", ALL_BOOTSTRAP],
  ["agent-analytics", ALL_BOOTSTRAP],
  ["host-analytics", ALL_BOOTSTRAP],
  [TEAM_SEMANTIC_TAGS_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_AGENT_ACTIVITY_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_CONVERSATION_UNREAD_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_MODEL_SCOPED_USAGE_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_AGENT_CREATE_MODEL_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_EML_ATTACHMENTS_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_MEDIA_ATTACHMENTS_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_ZIP_ATTACHMENTS_CAPABILITY, ALL],
  [TEAM_MP4_ATTACHMENTS_CAPABILITY, V7],
  ["channel-chats-v1", ALL_BOOTSTRAP],
  [CHANNEL_DELETE_CAPABILITY, ALL_BOOTSTRAP],
  [MCP_SERVERS_CAPABILITY, ALL_BOOTSTRAP],
  [STORAGE_CAPABILITY, ALL_BOOTSTRAP],
  [AGENT_ADMIN_CAPABILITY, ALL_BOOTSTRAP],
  [AGENT_MEMORIES_CAPABILITY, V7],
  [AGENT_SESSION_SETTINGS_CAPABILITY, V7],
  [ACP_REGISTRY_CAPABILITY, V7],
  [SKILLS_ADMIN_CAPABILITY, ALL_BOOTSTRAP],
  [SKILLS_EVENTS_CAPABILITY, ALL_BOOTSTRAP],
  [SHARED_TABLES_CAPABILITY, ALL_BOOTSTRAP],
  [AGENT_INSTALL_CAPABILITY, ALL_BOOTSTRAP],
  [PROVIDERS_ADMIN_CAPABILITY, ALL_BOOTSTRAP],
  [PROVIDERS_RUNTIMES_V2_CAPABILITY, ALL_BOOTSTRAP],
  [PROVIDERS_SIGN_IN_V3_CAPABILITY, ALL_BOOTSTRAP],
  [PROVIDERS_V4_CAPABILITY, ALL_BOOTSTRAP],
  [PROVIDERS_V5_CAPABILITY, V7],
  [PROVIDERS_V8_CAPABILITY, V8],
  [HOST_ADMIN_CAPABILITY, ALL_BOOTSTRAP],
  [AGENT_UPDATE_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_MEMBER_LEAVE_CAPABILITY, ALL_BOOTSTRAP],
  [CONTEXT_RESET_CAPABILITY, ALL_BOOTSTRAP],
  [EVENTS_CAPABILITY, ALL_BOOTSTRAP],
  [HOST_UPDATE_CAPABILITY, ALL_BOOTSTRAP],
  [HOST_RELEASE_CAPABILITY, ALL_BOOTSTRAP],
  [QUIET_TURN_CAPABILITY, ALL_BOOTSTRAP],
  [HOST_MEMBER_UPDATE_CAPABILITY, ALL_BOOTSTRAP],
  [AGENT_IMPORT_CAPABILITY, ALL_BOOTSTRAP],
  [INSTANCE_TRANSFER_CAPABILITY, V7],
  [AGENT_PUBLISH_CAPABILITY, ALL_BOOTSTRAP],
  [LIVE_ACTIVITY_PUSH_CAPABILITY, ALL_BOOTSTRAP],
  [HOSTED_SITES_CAPABILITY, ALL_BOOTSTRAP],
  [TEAM_MESSAGE_CLIENT_ID_CAPABILITY, ALL_BOOTSTRAP],
  [WORKSPACE_DIRECTORY_CAPABILITY, ALL_BOOTSTRAP],
  [AGENT_HOST_SETTINGS_CAPABILITY, ALL],
  [MCP_SIGN_IN_CAPABILITY, ALL],
  [PROVIDER_HOST_SIGN_IN_CAPABILITY, V7],
  [MCP_SIGN_IN_APP_CAPABILITY, V7],
  [SIGN_IN_RELAY_CAPABILITY, V7],
  [CONNECTORS_CAPABILITY, V7],
  [CONVERSATION_FILE_SEARCH_CAPABILITY, V7],
  [ROUTINE_FLOWS_CAPABILITY, V7],
  [TEAM_HISTORY_EXTENT_CAPABILITY, V7],
  [PUSH_NOTIFICATIONS_CAPABILITY, V7],
  [ANDROID_PUSH_NOTIFICATIONS_CAPABILITY, V7],
  [PROVIDER_ACCOUNTS_CAPABILITY, V7],
  [ONEPASSWORD_CONNECTOR_CAPABILITY, V7],
  [HOST_TIMEZONE_CAPABILITY, V7],
  [ROUTINE_RECOVERY_CAPABILITY, V7],
  [FOCUS_USE_CAPABILITY, V7],
  [AGENT_HIDDEN_CAPABILITY, V7],
  [TEAM_QUEUE_WINDOW_CAPABILITY, V7],
  [TEAM_UI_BLOCKS_CAPABILITY, V7],
  [AGENT_TASKS_CAPABILITY, V7],
  [BROWSER_USER_CONTROL_CAPABILITY, V7],
  [BROWSER_PAGE_STATE_CAPABILITY, V7],
  [BROWSER_SIGN_IN_CAPABILITY, V7],
  [AGENT_MEMORY_LIMIT_CAPABILITY, V7],
  [DISCORD_ACCESS_CAPABILITY, V7],
  [SIDE_QUESTION_CAPABILITY, V7],
  [TEAM_SUBAGENTS_CAPABILITY, V7],
  [AGENT_ACCESS_CAPABILITY, V7],
  [TEAM_PROMPT_MULTI_SELECT_CAPABILITY, V7],
  [TEAM_CHANNEL_ATTENTION_CAPABILITY, V7],
  [AGENT_BACKUP_MODELS_CAPABILITY, V7],
  [ROUTINE_RESULTS_CAPABILITY, V7],
  [WEBHOOK_TESTS_CAPABILITY, V7],
  [PROVIDER_USAGE_RESET_CAPABILITY, V7],
  [BITWARDEN_CONNECTOR_CAPABILITY, V7],
  [AGENT_TASK_LIMIT_CAPABILITY, V7],
  [BROWSER_PROFILES_CAPABILITY, V7],
  [PROVIDER_ACCOUNT_RELAY_CAPABILITY, V7],
  [PROVIDER_ACCOUNT_RELAY_V2_CAPABILITY, V7],
  [STORAGE_DISK_CAPABILITY, V7],
  [MACHINE_RESOURCES_CAPABILITY, V7],
  [PROMPT_CACHE_TTL_CAPABILITY, V7],
  [PROVIDER_DEFAULT_CAPABILITY, V7],
  [CLAUDE_API_KEY_CAPABILITY, V7],
  [WORKFLOWS_CAPABILITY, V7],
  [AGENT_THREADS_CAPABILITY, V7],
  [AGENT_THREAD_READS_CAPABILITY, V7],
  [AGENT_THREAD_FILES_CAPABILITY, V7],
  [VAULT_CAPABILITY, V7],
  [BROWSER_SECRET_VAULT_CAPABILITY, V7],
  [VAULT_IMPORT_CAPABILITY, V7],
  [VAULT_V2_CAPABILITY, V7],
  [AGENT_TASK_UI_BLOCKS_CAPABILITY, V7],
  [TEAM_CONTEXT_USAGE_CAPABILITY, V8],
  [MEMORY_REVIEW_CAPABILITY, V7],
  [AGENT_NOTIFICATION_LEVELS_CAPABILITY, V9],
  [PROVIDER_SIGN_OUT_CAPABILITY, V7],
  [CUSTOM_PROVIDER_HARNESS_CAPABILITY, V7],
  [AGENT_NEW_CHAT_CAPABILITY, V9],
  [BROWSER_PROFILES_EVENTS_CAPABILITY, V9],
  [AGENT_PLAN_CARD_CAPABILITY, V9],
  [TEAM_UI_BLOCK_AUTO_ANSWER_CAPABILITY, V9],
  [AGENT_FOLDERS_CAPABILITY, V9],
  [HOST_KEY_ROTATION_CAPABILITY, V9],
  [AGENT_THREAD_BRANCHES_CAPABILITY, V9],
  [CUSTOM_AGENTS_CAPABILITY, V9],
  [CHANNEL_TASK_CANCEL_CAPABILITY, V9],
  [WORKFLOWS_GITHUB_CAPABILITY, V9],
  [TEAM_SVG_ATTACHMENTS_CAPABILITY, V9],
  [AGENT_HIDDEN_WORK_CAPABILITY, V9],
  [MCP_ACCOUNTS_CAPABILITY, V9],
  [SIDEBAR_PINS_CAPABILITY, V9],
  [SIDEBAR_FOLDERS_CAPABILITY, V9],
  [TEAM_REASONING_EFFORTS_CAPABILITY, V9],
  [SERVER_AUDIT_CAPABILITY, V9],
  [AGENT_FAST_MODE_CAPABILITY, V9],
  [CONTEXT_COMPACT_CAPABILITY, V9],
  [AGENT_INSTRUCTIONS_CAPABILITY, V9],
  [TEAM_UI_BLOCK_VAULT_CAPABILITY, V9],
  [LOCAL_SERVERS_CAPABILITY, V9],
  [COMPUTER_ACTIVITY_CAPABILITY, V9],
  [MODEL_VISIBILITY_CAPABILITY, V9],
  [AGENT_THREAD_REPLIES_CAPABILITY, V9],
  [AGENT_COLORS_CAPABILITY, V9],
  [CHAT_COLORS_CAPABILITY, V9],
  [WEBHOOK_SENDER_SECRET_CAPABILITY, V9],
  [WHATSAPP_CONNECTOR_CAPABILITY, V9],
  [MESSAGE_DELETE_CAPABILITY, V9],
  [CONVERSATION_UNREAD_FROM_CAPABILITY, V9],
  [WORKFLOWS_CHATS_CAPABILITY, V9],
  [PASSWORD_MANAGERS_CAPABILITY, V9],
  [BROWSER_PROXIES_CAPABILITY, V9],
  [BROWSER_EGRESS_CAPABILITY, V9],
  [CODEX_API_KEY_CAPABILITY, V9],
  [CHANNEL_ISOLATION_CAPABILITY, V9],
  [AGENT_THREAD_PAGES_CAPABILITY, V9],
  [TEAM_ANY_FILE_ATTACHMENTS_CAPABILITY, V9],
  [ROUTINE_RUN_PLACE_CAPABILITY, V9],
  [HOST_PERSONALITY_CAPABILITY, V9],
  [MCP_MEMBER_ACCESS_CAPABILITY, V9],
  [MCP_ACCESS_CAPABILITY, V9],
  [LIVE_VOICE_CAPABILITY, V9],
  [AGENT_WELCOME_CAPABILITY, V9],
  [SKILL_LEARNING_CAPABILITY, V9],
  [CUSTOM_PROVIDER_EDIT_CAPABILITY, V9],
  [MCP_MANY_SERVERS_CAPABILITY, V9],
  [VAULT_V3_CAPABILITY, V9],
  [INSTANCE_TRANSFER_CHUNKS_CAPABILITY, V9],
  [CHAT_HISTORY_CAPABILITY, V9],
  [BROWSING_MEMORY_CAPABILITY, V9],
  [BROWSER_TEACH_CAPABILITY, V9],
  [CHANNEL_PICTURE_CAPABILITY, V9],
  [AGENT_IMPORT_V2_CAPABILITY, V9],
  [THREAD_MESSAGE_SEARCH_CAPABILITY, V9],
  [WORKFLOWS_CHANNELS_CAPABILITY, V9],
  [AGENT_WAITS_CAPABILITY, V9],
  [MESSAGE_PINS_CAPABILITY, V9],
  [AGENT_QUEUE_TASK_CAPABILITY, V9],
  [BACKGROUND_PROCESSES_CAPABILITY, V9],
  [PROVIDER_USE_CAPABILITY, V9],
  [ROUTINES_ONCE_CAPABILITY, V9],
  [ROUTINE_RUN_COMMAND_CAPABILITY, V9],
  [CLAUDE_USER_SETUP_CAPABILITY, V9],
  [AGENT_THREAD_QUEUE_CAPABILITY, V9],
  [AGENT_USAGE_LIMIT_CAPABILITY, V9],
  [HERMES_IMPORT_CAPABILITY, V9],
  [PROVIDER_DETECTION_CAPABILITY, V9],
  [PUSH_NOTIFICATION_THREADS_CAPABILITY, V9],
  [CLAUDE_COMPACT_WINDOW_CAPABILITY, V9],
  [PROVIDER_ACCOUNT_MODELS_CAPABILITY, V9],
  [CHANNEL_BROWSER_CAPABILITY, V9],
  [STORAGE_CHANNEL_CAPABILITY, V9],
  [WHATSAPP_WORKING_MESSAGE_CAPABILITY, V9],
  [LIBRARY_FOLDERS_CAPABILITY, V9],
  [LIBRARY_FOLDERS_EVENTS_CAPABILITY, V9],
  [PROVIDER_ACCOUNT_POOL_CAPABILITY, V9],
  [TEAM_VIDEO_GENERATION_CAPABILITY, V9],
  [CHANNEL_SEEN_SUBTASKS_CAPABILITY, V9],
  [MISTRAL_CODE_SIGN_IN_CAPABILITY, V9],
  [INSTANCE_TRANSFER_FULL_COPY_CAPABILITY, V9],
  [GITHUB_SKILLS_CAPABILITY, V9],
  [HOST_RESTART_CAPABILITY, V9],
  [VAULT_V4_CAPABILITY, V9],
  [WORKFLOWS_MEDIA_CAPABILITY, V9],
  [AGENT_DEFAULTS_CAPABILITY, V9],
  [AGENT_SPEED_CAPABILITY, V9],
  [WORKFLOWS_SUNRA_CAPABILITY, V9],
  [WORKFLOWS_MEDIA_ACCOUNT_CAPABILITY, V9],
  [TEAM_USAGE_TERTIARY_CAPABILITY, V9],
  [HOST_TURN_LIMITS_CAPABILITY, V9],
  [STORAGE_USER_FILES_CAPABILITY, V9],
  [WORKFLOWS_MEDIA_TRANSPARENT_CAPABILITY, V9],
  [PENDING_APPROVAL_CAPABILITY, V9],
  [PROVIDER_ACCOUNT_KEYS_CAPABILITY, V9],
  [USAGE_CREDITS_CAPABILITY, V9],
  [CHANNEL_TASK_WAITS_CAPABILITY, V9],
  [ROUTINE_FLOW_STOP_CAPABILITY, V9],
  [AGENT_PENDING_RUNTIME_CAPABILITY, V9],
  [BROWSER_SIGN_IN_STORAGE_CAPABILITY, V9],
  [HOST_APPEARANCE_CAPABILITY, V9],
  [SIGN_IN_RELAY_DEEP_LINK_CAPABILITY, V9],
  [PROVIDER_ACCOUNT_CODE_CAPABILITY, V9],
  [BROWSER_VAULT_SKIP_CAPABILITY, V9],
  [MODEL_STEERING_CAPABILITY, V9],
  [TEAM_MEMORY_CHANGES_CAPABILITY, V9],
  [PHONE_FEEDBACK_CAPABILITY, V9],
  [WORKFLOWS_HIGGSFIELD_CAPABILITY, V9],
  [PROVIDER_ENVIRONMENT_CAPABILITY, V9],
  [CUSTOM_PROVIDER_HARNESS_CHOICE_CAPABILITY, V9],
  [FEEDBACK_WITHDRAW_CAPABILITY, V9],
  [WHATSAPP_STATUS_REACTIONS_CAPABILITY, V9],
  [CRM_CAPABILITY, V9],
  [SETTING_LINK_MARKERS_CAPABILITY, V9],
  [WORKSPACE_ONLY_PROCESS_LIMIT_CAPABILITY, V9],
  [MAC_APPS_LIMIT_CAPABILITY, V9],
  [PROVIDER_MODEL_SOURCE_CAPABILITY, V9],
  [WORKFLOWS_MEDIA_SIZE_CAPABILITY, V9],
  [ROUTINE_PAUSE_REASONS_CAPABILITY, V9],
  [AGENT_THREAD_REQUESTS_CAPABILITY, V9],
  [TEAM_BROWSER_VIEW_PAGE_COPY_CAPABILITY, V9],
  [UI_BLOCK_PREVIEW_EDIT_CAPABILITY, V9],
  [WORKFLOWS_MEDIA_CATALOG_CAPABILITY, V9],
  [AGENT_ACTIVE_QUEUES_CAPABILITY, V9],
  [AGENT_CREATE_OPERATION_CAPABILITY, V9],
  [TEAM_CAPABILITY_BASELINE_CAPABILITY, V10],
  [SERVER_SAFE_MODE_CAPABILITY, V10],
  [WEBHOOK_AGENT_SECRET_CAPABILITY, V10],
  [AGENT_BACKGROUND_WORK_CAPABILITY, V10],
  [ATTACHMENT_PREVIEW_CAPABILITY, V10],
  [WORKFLOWS_MEDIA_SERVICE_ACCOUNT_CAPABILITY, V10],
  [ROUTINE_QUIET_ANSWERS_CAPABILITY, V10],
  [SKILL_PROBLEMS_CAPABILITY, V10],
  [ROUTINE_RESULTS_WHATSAPP_CAPABILITY, V10],
  [QUEUE_HOLD_CAPABILITY, V10],
  [OWNER_TRANSFER_CAPABILITY, V10],
  [VAULT_MEMBER_SAVE_CAPABILITY, V10],
  [WORKFLOWS_AGENT_FILES_CAPABILITY, V10],
  [WORKFLOWS_MEDIA_CATALOG_V2_CAPABILITY, V10],
  [WORKFLOWS_STEP_SETTINGS_CAPABILITY, V10],
  [TEAM_USAGE_GROUPS_CAPABILITY, V10],
  [QUEUE_HOLD_SIGN_IN_CAPABILITY, V10],
  [PROVIDER_SIGN_IN_RELAY_V2_CAPABILITY, V10],
  [PENDING_PROMPTS_CAPABILITY, V10],
  [LIVE_VOICE_ACCOUNT_CAPABILITY, V10],
  [SIDE_QUESTION_THREADS_CAPABILITY, V10],
  [WORKFLOW_FOLDERS_CAPABILITY, V10],
  [AGENT_BUILTIN_MEMORY_CAPABILITY, V10],
  [WORKFLOWS_ANSWERS_CAPABILITY, V10],
  [STORAGE_WORKFLOW_FILES_CAPABILITY, V10],
  [PROVIDER_MANY_ACCOUNTS_CAPABILITY, V10],
  [CHANNEL_FOLDERS_CAPABILITY, V10],
  [WORKFLOWS_CREDIT_MEDIA_CAPABILITY, V10],
  [PROMPT_CACHE_TTL_PI_CAPABILITY, V10],
  [CACHE_EXPIRY_COMPACTION_CAPABILITY, V10],
  [AGENT_ARCHIVED_THREADS_CAPABILITY, V10],
  [HOST_VOICE_MODEL_CAPABILITY, V10],
  [TEAM_USAGE_READ_FAILED_CAPABILITY, V10],
  [WORKFLOWS_PAUSE_CAPABILITY, V10],
  [WORKFLOWS_PORTABLE_CAPABILITY, V10],
  [MODEL_VISIBILITY_KEPT_CAPABILITY, V10],
  [TEAM_UI_BLOCK_LOCATION_CAPABILITY, V10],
  [HOST_SIGNAL_HOME_CAPABILITY, V10],
  [WORKFLOWS_CREDIT_MEDIA_UNAVAILABLE_CAPABILITY, V10],
  [ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY, V10],
  [WHATSAPP_READ_ONLY_CAPABILITY, V10],
  [VOICE_TRANSCRIPTION_CAPABILITY, V10],
  [CLIENT_BROWSER_CAPABILITY, V10],
  [CHANNEL_PAGE_TASKS_CAPABILITY, V10],
  [PUSH_NOTIFICATION_WORKFLOWS_CAPABILITY, V10],
  [TEAM_PROMPT_DETAIL_CAPABILITY, V10],
  [HOST_TURN_LIMITS_EVENTS_CAPABILITY, V10],
  [MEDIA_APPROVAL_CREDITS_CAPABILITY, V10],
  [MEDIA_APPROVAL_CHOICE_CAPABILITY, V10],
  [OPENBOT_CREDITS_EVENTS_CAPABILITY, V10],
  [TEAM_BROWSER_VIEW_FRAME_SIZE_CAPABILITY, V10],
  [AGENT_ERROR_LINK_CAPABILITY, V10],
  [BROWSER_PERMISSIONS_CAPABILITY, V10],
  [TEAM_BROWSER_VIEW_DIALOG_CAPABILITY, V10],
  [BROWSER_HTTP_SIGN_IN_CAPABILITY, V10],
  [CHANNEL_COMPACT_AVAILABILITY_CAPABILITY, V10],
  [WORKFLOW_PRESENCE_CAPABILITY, V10],
  [TEAM_NEAR_PAYMENT_CAPABILITY, V10],
  [PROVIDER_ACCOUNT_POOL_STRATEGY_CAPABILITY, V10],
  [WATCH_RELAY_TEAM_CAPABILITY, V10],
  [WORKFLOWS_MEDIA_CLIPS_CAPABILITY, V10],
  [SYNC_CAPABILITY, V10],
  [REMOTE_CHAT_CONTENT_CAPABILITY, V10],
  [PLUGIN_CATALOG_CAPABILITY, V10],
  [TEAM_ATTACHMENT_DIMENSIONS_CAPABILITY, V10],
  [PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY, V10],
  [MODEL_SWITCH_ERROR_CAPABILITY, V10],
  [PUSH_NOTIFICATION_VOICE_CALL_CAPABILITY, V10],
  [AGENT_PLAN_STEPS_CAPABILITY, V10],
  [HOST_AGENT_LIMIT_CAPABILITY, V10],
  [LARGE_AGENT_LISTS_CAPABILITY, V10],
  [PROVIDER_ACCOUNT_POOL_MODELS_CAPABILITY, V10],
  [AGENT_MODEL_INPUTS_CAPABILITY, V10],
  [ROUTINE_THREAD_TURN_CAPABILITY, V10],
  [ANDROID_LIVE_ACTIVITY_PUSH_CAPABILITY, V10],
  [EMAIL_CAPABILITY, V10],
  [NEAR_WALLET_CAPABILITY, V10],
  [AGENT_BACKUP_MODEL_EFFORT_CAPABILITY, V10],
  [SKILL_LIBRARY_CAPABILITY, V10],
  [EMAIL_SYNC_CAPABILITY, V10],
  [EMAIL_DRAFTS_CAPABILITY, V10],
  [EMAIL_ORDER_CAPABILITY, V10],
  [BROWSER_ELEMENT_NOTES_CAPABILITY, V10],
  [EMAIL_SUGGEST_CAPABILITY, V10],
  [EMAIL_FILES_CAPABILITY, V10],
  [EMAIL_TEMPLATES_CAPABILITY, V10],
  [USER_ANSWER_TURN_CAPABILITY, V10],
  [AGENT_VOICES_CAPABILITY, V10],
  [EMAIL_SIGNATURE_CARDS_CAPABILITY, V10],
  [NOTIFICATION_RULES_CAPABILITY, V10],
  [HOST_UPDATE_EARLY_ACCESS_CAPABILITY, V10],
  [EMAIL_DOMAIN_RULES_CAPABILITY, V10],
  [ATTENTION_QUEUE_CAPABILITY, V10],
  [AGENT_THREAD_READS_EVENTS_CAPABILITY, V10],
  [DASHBOARD_CAPABILITY, V10],
  [ATTACHMENT_THUMBHASH_CAPABILITY, V10],
  [CHANNEL_TASK_WAITS_V2_CAPABILITY, V10],
  [ATTACHMENT_RANGES_CAPABILITY, V10],
  [PROVIDER_ACCOUNTS_EVENTS_CAPABILITY, V10],
  [AGENT_TURN_RETRY_CAPABILITY, V10],
  [PROVIDER_ACCOUNT_API_KEYS_CAPABILITY, V10],
  [SIDEBAR_FOLDER_PINS_CAPABILITY, V10],
  [CONTEXT_COMPACTION_SIZES_CAPABILITY, V10],
  [ROUTINE_CHECK_SCRIPTS_CAPABILITY, V10],
  [WHATSAPP_EVERY_MESSAGE_CAPABILITY, V10],
  [QUEUE_WELCOME_CAPABILITY, V10],
  [FILE_REQUEST_ID_CAPABILITY, V10],
  [WHATSAPP_AGENT_CONNECTOR_CAPABILITY, V10],
  [CONVERSATION_DELTA_ITEM_TYPE_CAPABILITY, V10],
  [TEAM_UI_BLOCK_HEALTH_CAPABILITY, V10],
  [TEAM_USAGE_READ_FAILED_REASON_CAPABILITY, V10],
  [CHANNEL_TASK_STARTS_CAPABILITY, V10],
  [SERVER_RECAP_CAPABILITY, V10],
  [AGENT_THREAD_NAMING_CAPABILITY, V10],
  [INLINE_FILE_BODIES_CAPABILITY, V10],
  [AGENT_MEMORY_SOURCE_CAPABILITY, V10],
  [WEBHOOK_DOMAIN_CAPABILITY, V10],
  [EMAIL_MULTI_ACCOUNT_CAPABILITY, V10],
  [HOST_SHARED_INSTRUCTIONS_CAPABILITY, V10],
  [CREDITS_HOLD_OWN_CAPABILITY, V10],
  [AGENT_THREAD_UNREAD_CAPABILITY, V10],
  [USAGE_LIMIT_EVENT_CAPABILITY, V10],
  [GOOGLE_APPS_USAGE_CAPABILITY, V10],
  [GEMINI_LIVE_VOICE_CAPABILITY, V10],
  [WORKFLOW_BUILDER_CAPABILITY, V10],
  [AGENT_THREAD_REQUESTS_EVENTS_CAPABILITY, V10],
  [DASHBOARD_NUMBER_FORMS_CAPABILITY, V10],
  [CAPABILITY_SESSION_CAPABILITY, V10],
  [FRAME_DEFLATE_CAPABILITY, V10],
  [CONDITIONAL_READ_CAPABILITY, V10],
  [SYNC_ONLY_RELOAD_CAPABILITY, V10],
  [DASHBOARD_PAGES_CAPABILITY, V10],
  [SYNC_LOG_META_CAPABILITY, V10],
  [FEEDBACK_CHECK_CAPABILITY, V10],
  [PROMPT_SUGGESTION_CAPABILITY, V10],
  [INSTANCE_TRANSFER_LARGE_CAPABILITY, V10],
  [TEAM_PERSISTENT_REASONING_CAPABILITY, V10],
  [ANTIGRAVITY_ACCOUNT_CODE_SIGN_IN_CAPABILITY, V10],
  [VOICE_AGENT_PREPARE_CAPABILITY, V10],
  [CLIENT_COMPUTER_CAPABILITY, V10],
  [WORKFLOWS_EMAIL_CAPABILITY, V10],
  [VOICE_MESSAGE_AUDIO_CAPABILITY, V10],
  [ROUTINE_CALENDAR_CAPABILITY, V10],
  [BACKGROUND_COMPACTION_CAPABILITY, V10],
  [MEMBER_MESSAGE_STATS_CAPABILITY, V10],
  [CLIENT_COMPUTER_USE_CAPABILITY, V10],
  [T3_CODE_CAPABILITY, V10],
  [CHANNEL_TASK_RETRY_CAPABILITY, V10],
  [OPENBOT_MCP_CAPABILITY, V10],
  [AGENT_EMAIL_SEND_CAPABILITY, V10],
  [SPOKEN_MESSAGE_CAPABILITY, V10],
  [STOPPED_NOTICE_TURN_CAPABILITY, V10],
  [CUSTOM_WIDGETS_CAPABILITY, V10],
  [WEBHOOK_SENDER_FORMATS_CAPABILITY, V10],
  [EMAIL_BCC_CAPABILITY, V10],
  [TEAM_TURN_STARTED_AT_CAPABILITY, V10],
  [CUSTOM_PROVIDER_MODEL_SETTINGS_CAPABILITY, V10],
  [WORKFLOWS_CONCURRENCY_CAPABILITY, V10],
  [ROUTINE_CALENDAR_WORKFLOWS_CAPABILITY, V10],
  [APPROVAL_REQUEST_SCOPE_CAPABILITY, V10],
  [EMAIL_LINKS_CAPABILITY, V10],
  [PROVIDER_SIGN_OUT_KEEPS_ACCOUNTS_CAPABILITY, V10],
  [NOTIFICATION_ONLY_MY_AGENTS_CAPABILITY, V10],
  [FOLLOW_UPS_CAPABILITY, V10],
  [GITHUB_ACCOUNTS_CAPABILITY, V10],
  [SIGN_IN_RELAY_RETURN_CAPABILITY, V10],
  [ROUTINE_CARDS_CAPABILITY, V10],
  [AGENT_MEET_CAPABILITY, V10],
  [AGENT_MEET_RECOVERY_CAPABILITY, V10],
  [AGENT_MEET_MODEL_CAPABILITY, V10],
  [CHANNEL_PARALLEL_LIMIT_CAPABILITY, V10],
  [AGENT_MEMORY_ARCHIVE_CAPABILITY, V10],
  [OUTLOOK_MCP_CAPABILITY, V10],
  [AGENT_MEMORY_SOURCE_SELF_HOSTED_CAPABILITY, V10],
  [SPREADSHEET_CELLS_CAPABILITY, V10],
  [ASSISTANCE_CAPABILITY, V10],
  [WHATSAPP_FAILURE_NOTICES_CAPABILITY, V10],
  [MESSAGING_STATUS_CAPABILITY, V10],
  [DASHBOARD_PAGE_IMPORT_CAPABILITY, V10],
  [MARKETPLACE_INSTALL_PIN_CAPABILITY, V10],
] as const satisfies readonly (readonly [string, TeamCapabilityPlacement])[];

export const TEAM_CURRENT_CAPABILITIES = TEAM_CAPABILITY_REGISTRY.map(([capability]) => capability);

const TEAM_CAPABILITY_PLACEMENTS: ReadonlyMap<string, TeamCapabilityPlacement> = new Map<
  string,
  TeamCapabilityPlacement
>(TEAM_CAPABILITY_REGISTRY);

export type TeamCurrentCapability = (typeof TEAM_CURRENT_CAPABILITIES)[number];

const TEAM_DESKTOP_CURRENT_CAPABILITIES: readonly TeamCurrentCapability[] = TEAM_CURRENT_CAPABILITIES.filter(
  (capability) => capability !== SYNC_ONLY_RELOAD_CAPABILITY,
);

const TEAM_CURRENT_CAPABILITY_SET = new Set<string>(TEAM_CURRENT_CAPABILITIES);

export function isTeamCurrentCapability(value: string): value is TeamCurrentCapability {
  return TEAM_CURRENT_CAPABILITY_SET.has(value);
}

export function supportsTeamSemanticTags(capabilities: readonly string[] | ReadonlySet<string>): boolean {
  return [...capabilities].includes(TEAM_SEMANTIC_TAGS_CAPABILITY);
}

export function isConversationUnreadRoute(method: string, path: string): boolean {
  return method === "POST" && /^\/v1\/agents\/[^/]+\/conversation\/unread$/u.test(teamRoutePathname(path));
}

export { isQueueSnapshotRoute } from "./current-adapter-routes";

export function isConversationRoute(method: string, path: string): boolean {
  return method === "GET" && /^\/v1\/agents\/[^/]+\/conversation(?:-page)?$/u.test(teamRoutePathname(path));
}

export function isAgentProfileRoute(method: string, path: string): boolean {
  return method === "POST" && /^\/v1\/agents\/profile\/(generate|save)$/u.test(teamRoutePathname(path));
}

export function isAgentAnalyticsRoute(method: string, path: string): boolean {
  return method === "GET" && /^\/v1\/agents\/[^/]+\/analytics$/u.test(teamRoutePathname(path));
}

export function isHostAnalyticsRoute(method: string, path: string): boolean {
  return method === "GET" && teamRoutePathname(path) === "/v1/analytics";
}

export function isAgentCreateRoute(method: string, path: string): boolean {
  return method === "POST" && teamRoutePathname(path) === "/v1/agents";
}

export function isAgentMessageRoute(method: string, path: string): boolean {
  return method === "POST" && /^\/v1\/agents\/[^/]+\/messages$/u.test(teamRoutePathname(path));
}

export const TEAM_BOOTSTRAP_CAPABILITIES = capabilitiesWhere((placement) => placement.bootstrap);
export const TEAM_PROTOCOL_V9_ONLY_CAPABILITIES: ReadonlySet<string> = new Set<string>(
  capabilitiesWhere((placement) => placement.since === 9),
);
const TEAM_PROTOCOL_V7_CURRENT_CAPABILITIES = capabilitiesWhere((placement) => placement.since <= 7);
const TEAM_PROTOCOL_V8_CURRENT_CAPABILITIES = capabilitiesWhere((placement) => placement.since <= 8);
export const TEAM_PROTOCOL_V10_BASELINE_CAPABILITIES = capabilitiesWhere((placement) => placement.since <= 9);
const TEAM_PROTOCOL_V10_BASELINE_SET: ReadonlySet<string> = new Set<string>(TEAM_PROTOCOL_V10_BASELINE_CAPABILITIES);
export const TEAM_WEBRTC_CLIENT_PROTOCOL: TeamProtocolSupportV1["protocol"] = {
  minimum: TEAM_PROTOCOL_V3,
  maximum: TEAM_PROTOCOL_V9,
};
export const TEAM_WEB_CLIENT_PROTOCOL: TeamProtocolSupportV1["protocol"] = {
  minimum: TEAM_PROTOCOL_V3,
  maximum: TEAM_PROTOCOL_V10,
};

export function teamWebRtcClientProtocol(
  host: TeamProtocolSupportV1["protocol"],
  client: TeamProtocolSupportV1["protocol"] = TEAM_WEBRTC_CLIENT_PROTOCOL,
) {
  return { protocol: highestCommonTeamProtocol(client, host), update: teamProtocolUpdateDirection(client, host) };
}

export function teamCapabilitiesForProtocol(protocol: number | null | undefined): readonly TeamCurrentCapability[] {
  if (protocol === null || protocol === undefined || protocol < 7) return TEAM_BOOTSTRAP_CAPABILITIES;
  if (protocol >= 10) return TEAM_DESKTOP_CURRENT_CAPABILITIES;
  if (protocol === 9) return TEAM_PROTOCOL_V10_BASELINE_CAPABILITIES;
  return protocol === 8 ? TEAM_PROTOCOL_V8_CURRENT_CAPABILITIES : TEAM_PROTOCOL_V7_CURRENT_CAPABILITIES;
}
export function teamCapabilitiesVisibleToProtocol<T extends string>(capabilities: readonly T[], protocol: number): T[] {
  const newest = protocol >= 10 ? 10 : protocol >= 9 ? 9 : 8;
  return capabilities.filter((capability) => capabilitySince(capability) <= newest);
}
export function legacyTeamCapabilities(capabilities: readonly string[]): string[] {
  return capabilities.filter((capability) => capabilitySince(capability) === 1);
}

export function supportsTeamCapability(
  capabilities: ReadonlySet<string> | readonly string[],
  capability: TeamCurrentCapability,
): boolean {
  return "has" in capabilities ? capabilities.has(capability) : capabilities.includes(capability);
}

export function expandTeamCapabilitiesV10(lists: TeamCapabilitiesV10): string[] {
  const absent = new Set(lists.absent);
  return [
    ...new Set([
      ...TEAM_PROTOCOL_V10_BASELINE_CAPABILITIES.filter((capability) => !absent.has(capability)),
      ...lists.capabilities,
    ]),
  ];
}

export function encodeTeamCapabilitiesV10(capabilities: readonly string[]): TeamCapabilitiesV10 {
  const served = new Set(capabilities);
  return {
    capabilities: [...served].filter(
      (capability) =>
        !TEAM_PROTOCOL_V10_BASELINE_SET.has(capability) || capability === TEAM_LONG_CAPABILITY_LISTS_CAPABILITY,
    ),
    absent: TEAM_PROTOCOL_V10_BASELINE_CAPABILITIES.filter((capability) => !served.has(capability)),
  };
}

export function teamCapabilityHeaders(
  protocol: number | null | undefined,
  capabilities: readonly string[],
): Record<string, string> {
  const lists = teamCapabilityLists(protocol, capabilities);
  return {
    [TEAM_CAPABILITIES_HEADER]: lists.capabilities.join(","),
    ...(lists.absent ? { [TEAM_ABSENT_CAPABILITIES_HEADER]: lists.absent.join(",") } : {}),
  };
}

const CAPABILITY_LIST_CACHE_LIMIT = 16;
const encodedCapabilityLists = new Map<string, TeamCapabilitiesV10>();

function cachedTeamCapabilitiesV10(capabilities: readonly string[]): TeamCapabilitiesV10 {
  const key = capabilities.join(",");
  const known = encodedCapabilityLists.get(key);
  if (known) return known;
  if (encodedCapabilityLists.size >= CAPABILITY_LIST_CACHE_LIMIT) encodedCapabilityLists.clear();
  const lists = encodeTeamCapabilitiesV10(capabilities);
  encodedCapabilityLists.set(key, lists);
  return lists;
}

export function teamCapabilityLists(
  protocol: number | null | undefined,
  capabilities: readonly string[],
): { capabilities: string[]; absent?: string[] } {
  if (protocol === null || protocol === undefined || protocol < TEAM_PROTOCOL_V10)
    return { capabilities: [...capabilities] };
  const lists = cachedTeamCapabilitiesV10(capabilities);
  return lists.absent.length
    ? { capabilities: [...lists.capabilities], absent: [...lists.absent] }
    : { capabilities: [...lists.capabilities] };
}

export function decodeTeamProtocolSupportExpanded(value: unknown): TeamProtocolSupportV9 {
  if (!hasTeamProtocolV10Lists(value)) return decodeTeamProtocolSupportV9(value);
  const support = decodeTeamProtocolSupportV10(value);
  return {
    appVersion: support.appVersion,
    protocol: support.protocol,
    capabilities: expandTeamCapabilitiesV10(support),
  };
}

export async function readTeamHostCompatibility(
  read: () => Promise<unknown>,
  client: TeamProtocolSupportV1["protocol"] = TEAM_WEBRTC_CLIENT_PROTOCOL,
) {
  const first = await read();
  const support = decodeTeamProtocolSupportExpanded(first);
  const negotiated = teamWebRtcClientProtocol(support.protocol, client);
  if (hasTeamProtocolV10Lists(first) || negotiated.update || (negotiated.protocol ?? 0) < TEAM_PROTOCOL_V10)
    return { support, negotiated };
  return { support: decodeTeamProtocolSupportExpanded(await read()), negotiated };
}

function capabilitySince(capability: string): TeamCapabilityPlacement["since"] {
  return TEAM_CAPABILITY_PLACEMENTS.get(capability)?.since ?? 1;
}

function capabilitiesWhere(test: (placement: TeamCapabilityPlacement) => boolean): readonly TeamCurrentCapability[] {
  return TEAM_CAPABILITY_REGISTRY.filter(([, placement]) => test(placement)).map(([capability]) => capability);
}
