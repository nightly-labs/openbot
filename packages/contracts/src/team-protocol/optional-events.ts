import type { RoutineReportTarget } from "../ipc-agent-events";
import { type AgentAccessEvent, agentAccessEvent } from "./agent-access-v1";
import { type AgentColorsEvent, agentColorsEvent } from "./agent-colors-v1";
import { type AgentHiddenEvent, agentHiddenEvent } from "./agent-hidden-v1";
import { type AgentNotificationLevelsEvent, agentNotificationLevelsEvent } from "./agent-notification-levels-v1";
import { type AgentSessionSettingsEvent, agentSessionSettingsEvent } from "./agent-session-settings-v1";
import { withAgentTaskEventUiBlocks } from "./agent-task-ui-blocks-v1";
import { type AgentTasksEvent, agentTasksEvent } from "./agent-tasks-v1";
import { type AgentThreadReadsEvent, agentThreadReadsEvent } from "./agent-thread-reads-events-v1";
import { type AgentThreadRequestsEvent, agentThreadRequestsEvent } from "./agent-thread-requests-events-v1";
import { type AgentVoicesEvent, agentVoicesEvent } from "./agent-voices-v1";
import { type BrowserElementNotesEvent, browserElementNotesEvent } from "./browser-element-notes-v1";
import { type BrowserHttpSignInEvent, browserHttpSignInEvent } from "./browser-http-sign-in-v1";
import { type BrowserPageStateEvent, browserPageStateEvent } from "./browser-page-state-v1";
import { type BrowserPermissionsEvent, browserPermissionsEvent } from "./browser-permissions-v1";
import { type BrowserProfilesEvent, browserProfilesEvent } from "./browser-profiles-events-v1";
import { type BrowserUserControlEvent, browserUserControlEvent } from "./browser-user-control-v1";
import { type ChannelEvent, channelEvent } from "./channels-v1";
import { type ChatColorsEvent, chatColorsEvent } from "./chat-colors-v1";
import { type ClientBrowserCommandEvent, clientBrowserCommandEvent } from "./client-browser-v1";
import { type ClientComputerEvent, clientComputerEvent } from "./client-computer-v1";
import { withAgentTaskDeltaItemType } from "./conversation-delta-item-type-v1";
import { type CrmEvent, crmEvent } from "./crm-v1";
import { type CustomWidgetsEvent, customWidgetsEvent } from "./custom-widgets-v1";
import { type DashboardPagesEvent, dashboardPagesEvent } from "./dashboard-pages-v1";
import { type DashboardEvent, dashboardEvent } from "./dashboard-v1";
import {
  type EmailEvent,
  type EmailSyncEvent,
  type EmailTemplatesEvent,
  emailEvent,
  emailSyncEvent,
  emailTemplatesEvent,
} from "./email-v1";
import { type FollowUpsEvent, followUpsEvent } from "./follow-ups-v1";
import { type GeminiLiveVoiceEvent, geminiLiveVoiceEvent } from "./gemini-live-voice-v1";
import { type HostAppearanceEvent, hostAppearanceEvent } from "./host-appearance-v1";
import { type HostTurnLimitsEvent, hostTurnLimitsEvent } from "./host-turn-limits-events-v1";
import { type HostRestartEvent, hostRestartEvent } from "./host-update-v1";
import { type LibraryFoldersEvent, libraryFoldersEvent } from "./library-folders-events-v1";
import { type LiveVoiceEvent, liveVoiceEvent } from "./live-voice-v1";
import { type MachineAlertEvent, machineAlertEvent } from "./machine-resources-v1";
import { type McpServersEvent, mcpServersEvent } from "./mcp-servers-events-v1";
import { type MessagePinsEvent, messagePinsEvent } from "./message-pins-v1";
import { type ModelSwitchErrorEvent, modelSwitchErrorEvent } from "./model-switch-error-v1";
import { type NearWalletEvent, nearWalletEvent } from "./near-wallet-v1";
import { type NotificationRulesEvent, notificationRulesEvent } from "./notification-rules-v1";
import { type OpenBotCreditsEvent, openBotCreditsEvent } from "./openbot-credits-events-v1";
import { withAgentTaskEventPromptMultiSelect } from "./prompt-multi-select-v1";
import { type PromptSuggestionEvent, promptSuggestionEvent } from "./prompt-suggestion-v1";
import { type ProviderAccountsEvent, providerAccountsEvent } from "./provider-accounts-events-v1";
import { type QuietTurnCompletedEvent, quietTurnEvent } from "./quiet-turn-v1";
import { type RemoteChatContentEvent, remoteChatContentEvent } from "./remote-chat-content-v1";
import { routineCardTaskEvent, withRoutineCardThreadEvent } from "./routine-cards-v1";
import { type RoutineFlowsEvent, routineFlowsEvent } from "./routine-flows-v1";
import {
  type RoutineThreadTurnCompletedEvent,
  routineThreadTurnEvent,
  routineThreadTurnToCurrent,
} from "./routine-thread-turn-v1";
import { type SidebarFoldersEvent, sidebarFoldersEvent } from "./sidebar-folders-v1";
import { type SidebarPinsEvent, sidebarPinsEvent } from "./sidebar-pins-v1";
import { type SkillsEvent, skillsEvent } from "./skills-events-v1";
import { type UsageCreditsEvent, usageCreditsEvent } from "./usage-credits-v1";
import { type UsageLimitReachedEvent, usageLimitReachedEvent } from "./usage-limit-event-v1";
import { type UserAnswerTurnCompletedEvent, userAnswerTurnEvent, userAnswerTurnToCurrent } from "./user-answer-turn-v1";
import { type VaultEvent, vaultEvent } from "./vault-v1";
import { type WorkflowFoldersEvent, workflowFoldersEvent } from "./workflow-folders-v1";
import { type WorkflowSpotEvent, workflowSpotEvent } from "./workflow-presence-v1";
import { type WorkflowsEvent, workflowsEvent } from "./workflows-v1";

export type OptionalTeamEvent =
  | AgentAccessEvent
  | AgentColorsEvent
  | AgentHiddenEvent
  | AgentNotificationLevelsEvent
  | NotificationRulesEvent
  | FollowUpsEvent
  | AgentSessionSettingsEvent
  | AgentVoicesEvent
  | AgentThreadReadsEvent
  | AgentThreadRequestsEvent
  | ChatColorsEvent
  | ClientBrowserCommandEvent
  | ClientComputerEvent
  | BrowserElementNotesEvent
  | BrowserHttpSignInEvent
  | BrowserPageStateEvent
  | BrowserPermissionsEvent
  | BrowserProfilesEvent
  | BrowserUserControlEvent
  | AgentTasksEvent
  | ChannelEvent
  | DashboardEvent
  | DashboardPagesEvent
  | CustomWidgetsEvent
  | HostAppearanceEvent
  | RemoteChatContentEvent
  | HostRestartEvent
  | HostTurnLimitsEvent
  | LibraryFoldersEvent
  | LiveVoiceEvent
  | GeminiLiveVoiceEvent
  | MachineAlertEvent
  | McpServersEvent
  | MessagePinsEvent
  | ModelSwitchErrorEvent
  | UsageLimitReachedEvent
  | PromptSuggestionEvent
  | OpenBotCreditsEvent
  | ProviderAccountsEvent
  | SidebarPinsEvent
  | SidebarFoldersEvent
  | SkillsEvent
  | QuietTurnCompletedEvent
  | UserAnswerTurnCompletedEvent
  | (RoutineThreadTurnCompletedEvent & { routineReport?: RoutineReportTarget })
  | RoutineFlowsEvent
  | UsageCreditsEvent
  | VaultEvent
  | NearWalletEvent
  | WorkflowsEvent
  | WorkflowFoldersEvent
  | WorkflowSpotEvent
  | CrmEvent
  | EmailEvent
  | EmailSyncEvent
  | EmailTemplatesEvent;

export interface OptionalTeamEventOptions {
  routineCards?: boolean;
  agentTaskUiBlocks?: boolean;
  promptMultiSelect?: boolean;
  deltaItemType?: boolean;
}

export function optionalTeamEvent(value: unknown, options?: OptionalTeamEventOptions): OptionalTeamEvent | null {
  const event =
    agentAccessEvent(value) ??
    agentColorsEvent(value) ??
    agentHiddenEvent(value) ??
    agentNotificationLevelsEvent(value) ??
    notificationRulesEvent(value) ??
    followUpsEvent(value) ??
    agentSessionSettingsEvent(value) ??
    agentVoicesEvent(value) ??
    chatColorsEvent(value) ??
    clientBrowserCommandEvent(value) ??
    clientComputerEvent(value) ??
    browserElementNotesEvent(value) ??
    browserHttpSignInEvent(value) ??
    browserPageStateEvent(value) ??
    browserPermissionsEvent(value) ??
    browserProfilesEvent(value) ??
    browserUserControlEvent(value) ??
    (options?.routineCards ? routineCardTaskEvent(value) : agentTasksEvent(value)) ??
    channelEvent(value) ??
    dashboardEvent(value) ??
    dashboardPagesEvent(value) ??
    customWidgetsEvent(value) ??
    hostAppearanceEvent(value) ??
    remoteChatContentEvent(value) ??
    hostRestartEvent(value) ??
    hostTurnLimitsEvent(value) ??
    libraryFoldersEvent(value) ??
    liveVoiceEvent(value) ??
    geminiLiveVoiceEvent(value) ??
    machineAlertEvent(value) ??
    mcpServersEvent(value) ??
    messagePinsEvent(value) ??
    modelSwitchErrorEvent(value) ??
    usageLimitReachedEvent(value) ??
    promptSuggestionEvent(value) ??
    openBotCreditsEvent(value) ??
    providerAccountsEvent(value) ??
    sidebarPinsEvent(value) ??
    sidebarFoldersEvent(value) ??
    skillsEvent(value) ??
    quietTurnEvent(value) ??
    userAnswerTurnEvent(value) ??
    agentThreadReadsEvent(value) ??
    agentThreadRequestsEvent(value) ??
    routineThreadTurnEvent(value) ??
    routineFlowsEvent(value) ??
    usageCreditsEvent(value) ??
    vaultEvent(value) ??
    nearWalletEvent(value) ??
    workflowsEvent(value) ??
    workflowFoldersEvent(value) ??
    workflowSpotEvent(value) ??
    crmEvent(value) ??
    emailEvent(value) ??
    emailSyncEvent(value) ??
    emailTemplatesEvent(value);
  const withThreads = event && options?.routineCards ? withRoutineCardThreadEvent(event, value) : event;
  const withBlocks =
    withThreads && options?.agentTaskUiBlocks ? withAgentTaskEventUiBlocks(withThreads, value) : withThreads;
  const withMultiSelect =
    withBlocks && options?.promptMultiSelect ? withAgentTaskEventPromptMultiSelect(withBlocks, value) : withBlocks;
  return withMultiSelect && options?.deltaItemType
    ? withAgentTaskDeltaItemType(withMultiSelect, value)
    : withMultiSelect;
}

export function optionalTeamEventToCurrent(event: OptionalTeamEvent) {
  if (event.type === "sidebar-folders-changed")
    return { type: "sidebar-layout-changed" as const, layout: event.layout };
  if (event.type === "routine-thread-turn-completed") {
    const current = routineThreadTurnToCurrent(event);
    if (event.routineReport) current.turn.routineReport = event.routineReport;
    return current;
  }
  if (event.type === "user-answer-turn-completed") return userAnswerTurnToCurrent(event);
  return event.type === "quiet-turn-completed"
    ? { ...event, type: "turn-completed" as const, quiet: true as const }
    : event;
}
