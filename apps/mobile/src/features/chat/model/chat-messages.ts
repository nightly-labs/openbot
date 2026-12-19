import type { AgentProviderId, AgentProviderRef } from "@openbot/contracts/agent-providers";
import { chatVisualReply } from "@openbot/contracts/chat-visual";
import {
  claudeAsideNotesWithLaterNote,
  isAcpNoteItemId,
  isChatProgressItemId,
  isNarrationItemId,
  liftsVisualBlock,
  narrationKey,
  showsNarration,
} from "@openbot/contracts/conversation-narration";
import { sortConversationMessages } from "@openbot/contracts/conversation-order";
import { itemTypeCountsAsUnread } from "@openbot/contracts/conversation-read";
import { coordinatorText } from "@openbot/contracts/coordinator-text";
import { type CustomWidgetEventAction, customWidgetEvent } from "@openbot/contracts/custom-widgets";
import { feedbackRequest, feedbackSentIssue } from "@openbot/contracts/feedback";
import type {
  AgentContextState,
  AgentExchangeSummary,
  AttachmentSummary,
  ChannelMessage,
  ChannelRoutingConversationEvent,
  ChannelTask,
  ConversationMemoryChange,
  ConversationMessage,
  ConversationMessageSender,
  ConversationQuestionPrompt,
  ConversationReaction,
  ConversationSubagent,
  HostedSiteConversationEvent,
  ImageGenerationInfo,
  QueueDelivery,
  RoutineConversationEventAction,
  RoutineRunStatus,
  SkillConversationEvent,
  TurnRetryOffer,
  VideoGenerationInfo,
} from "@openbot/contracts/ipc";
import {
  AGENT_INSTRUCTIONS_CHANGE_ITEM_TYPE,
  CONVERSATION_MEMORY_CHANGES_ITEM_TYPE,
  CONVERSATION_PLAN_ITEM_TYPE,
  CONVERSATION_SUBAGENTS_ITEM_TYPE,
  channelRoutineRequest,
  channelRoutingConversationEvent,
  DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX,
  hostedSiteConversationEvent,
  isAgentAnswer,
  isChannelChangeMarker,
  isContextResetMarker,
  isNoAnswerNotice,
  isPlanContinuationMarker,
  isPlanStoppedNotice,
  isTurnFailureNotice,
  isVaultChangeMarker,
  marketplaceSuggestionEvent,
  mcpSignInEvent,
  modelSwitchReason,
  parseConversationPlanText,
  ROUTINE_QUIET_ANSWER_ITEM_TYPE,
  replacedConversationPlans,
  routineCardMessageId,
  routineConversationEvent,
  routineRunConversationEvent,
  SETTING_LINK_ITEM_TYPE_PREFIX,
  settingLinkEvent,
  signInFailureProvider,
  skillConversationEvent,
} from "@openbot/contracts/ipc";
import { OUTLOOK_MCP_PLUGINS } from "@openbot/contracts/outlook-mcp";
import type { ConversationUiBlock } from "@openbot/contracts/ui-blocks";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { cleanAgentMessageText } from "@openbot/team-client/agent-message-text";
import { isNextStepContinuationNotice } from "@openbot/team-client/conversation-visibility";
import {
  appendMeetMessage,
  type MeetTranscript,
  markMeetWindowEnd,
  meetWorkNote,
} from "@openbot/team-client/meet-transcript";
import { MOBILE_PLUGINS } from "../../marketplace/model/plugin-catalog.generated";
import { isMobileConnectorId } from "../../servers/model/connectors";
import { thinkingRowId } from "./turn-thinking";

export type RoutineMarkerEvent = RoutineConversationEventAction | RoutineRunStatus;

export type ContextCompactionState = NonNullable<AgentContextState["compaction"]>;

export type ChatPlanStepState = "pending" | "active" | "done";

export type ChatNoticeKind =
  | "meet-work"
  | "model-switch"
  | "channel-change"
  | "vault-change"
  | "plan-continuation"
  | "sign-in-failure"
  | "instructions-change"
  | "feedback-request"
  | "feedback-sent"
  | "feedback-withdrawn";

interface RoutineQuietAnswer {
  id: string;
  body: string;
}

export type ChatMessage =
  | { id: string; kind: "meet"; call: MeetTranscript<ConversationMessage>; createdAt: string }
  | {
      id: string;
      kind: "channel-routing";
      event:
        | ChannelRoutingConversationEvent
        | {
            action: ChannelRoutingConversationEvent["action"];
            agentId: null;
            agentName: string;
          };
    }
  | {
      id: string;
      kind: "exchange";
      exchange: AgentExchangeSummary;
      standalone: boolean;
    }
  | { id: string; kind: "context-reset" }
  | {
      id: string;
      kind: "compaction";
      status: ContextCompactionState["status"];
      reason?: ContextCompactionState["reason"];
      tokens?: { before: number; after: number };
    }
  | { id: string; kind: "no-answer"; text: string }
  | { id: string; kind: "plan-stopped"; text: string }
  | { id: string; kind: "app-suggestion"; appId: string }
  | { id: string; kind: "proactivity-setting" }
  | { id: string; kind: "mcp-sign-in"; mcpServerId: string }
  | { id: string; kind: "custom-widget"; action: CustomWidgetEventAction; widgetId: string; name: string }
  | {
      id: string;
      kind: "skill";
      action: SkillConversationEvent["action"];
      skillId: string;
      revision: number;
      skillName: string;
      agentCount: number;
    }
  | {
      id: string;
      kind: "site";
      action: HostedSiteConversationEvent["action"];
      status: HostedSiteConversationEvent["status"];
      name: string;
      url: string | null;
    }
  | {
      id: string;
      kind: "notice";
      notice: ChatNoticeKind;
      text: string;
      url?: string;
      problem?: true;
      provider?: AgentProviderId;
    }
  | {
      id: string;
      kind: "routine";
      card?: { runId: string; createdAt: string };
      event: RoutineMarkerEvent;
      label: MobileTextKey;
      routineId: string;
      routineName: string;
      quietAnswers?: readonly RoutineQuietAnswer[];
    }
  | {
      id: string;
      kind: "question";
      turnId: string | undefined;
      prompt: ConversationQuestionPrompt;
      createdAt?: string;
      uiBlock?: ConversationUiBlock | undefined;
    }
  | {
      id: string;
      kind: "message";
      author: "agent" | "user";
      turnId?: string;
      speaker?: ChannelMessage["author"];
      sender?: ConversationMessageSender;
      mine?: boolean;
      superseded?: boolean;
      body: string;
      streaming: boolean;
      status?: ConversationMessage["status"];
      replyToMessageId?: string | null | undefined;
      attachments?: AttachmentSummary[] | undefined;
      visual?: { height?: number };
      imageGeneration?: ImageGenerationInfo | undefined;
      videoGeneration?: VideoGenerationInfo | undefined;
      failureReason?: string;
      failureLink?: string;
      failureRetry?: TurnRetryOffer;
      createdAt?: string;
      reactions?: readonly ConversationReaction[] | undefined;
      progress?: true;
    }
  | {
      id: string;
      kind: "plan";
      heading: string | null;
      explanation: string | null;
      stopped: boolean;
      steps: { id: string; text: string; state: ChatPlanStepState }[];
    }
  | {
      id: string;
      kind: "subagents";
      subagents: ConversationSubagent[];
    }
  | {
      id: string;
      kind: "memory-changes";
      changes: ConversationMemoryChange[];
    }
  | {
      id: string;
      kind: "thinking";
      turnId: string | undefined;
      steps: { id: string; text: string; progress?: true; createdAt?: string }[];
    };

export type ChatBubbleMessage = Extract<ChatMessage, { kind: "message" }>;

export type ExchangeMarker = Extract<ChatMessage, { kind: "exchange" }>;

export type RoutineMarker = Extract<ChatMessage, { kind: "routine" }>;

function messageReactions(message: ConversationMessage): readonly ConversationReaction[] | undefined {
  if (message.reactions?.length) return message.reactions;
  return message.reaction ? [{ emoji: message.reaction, actor: { kind: "user" } }] : undefined;
}

export interface ExchangeGroup {
  id: string;
  kind: "exchange-group";
  exchanges: ExchangeMarker[];
}

export interface PendingChatMessage {
  message: Extract<ChatMessage, { kind: "message" }>;
  baseline: ReadonlySet<string> | null;
  serverId: string | null;
}

export function indexChatMessages(
  messages: readonly ChatMessage[],
  aliases: ReadonlyMap<string, string>,
  references: readonly ChatMessage[] = [],
) {
  const index = new Map([...references, ...messages].map((message) => [message.id, message]));
  for (const [hostId, localId] of aliases) {
    const message = index.get(localId);
    if (message) index.set(hostId, message);
  }
  return index;
}

export function presentChatMessages(
  messages: ChatMessage[],
  pending: readonly PendingChatMessage[],
  aliases: ReadonlyMap<string, string>,
): ChatMessage[] {
  if (pending.length === 0 && aliases.size === 0) return messages;
  const baseline = pending.find((item) => !item.serverId && item.baseline)?.baseline;
  const visible = baseline ? messages.filter((message) => baseline.has(message.id)) : messages;
  const received = new Map<string, PendingChatMessage["message"]>();
  for (const item of pending) if (item.serverId) received.set(item.serverId, item.message);
  const drawn = new Set(visible.map((message) => message.id));
  const placed = new Map<number, ChatMessage[]>();
  const tail: ChatMessage[] = [];
  for (const item of pending) {
    if (item.serverId && drawn.has(item.serverId)) continue;
    const at = item.serverId && item.baseline ? afterBaseline(visible, item.baseline) : -1;
    if (at < 0) tail.push(item.message);
    else placed.set(at, [...(placed.get(at) ?? []), item.message]);
  }
  const result: ChatMessage[] = [];
  for (const [index, message] of visible.entries()) {
    const before = placed.get(index);
    if (before) result.push(...before);
    result.push(presentedMessage(message, received, aliases));
  }
  result.push(...tail);
  return result;
}

function afterBaseline(messages: readonly ChatMessage[], baseline: ReadonlySet<string>): number {
  const last = messages.findLastIndex((message) => baseline.has(message.id));
  return last + 1 < messages.length ? last + 1 : -1;
}

function presentedMessage(
  message: ChatMessage,
  received: ReadonlyMap<string, ChatMessage>,
  aliases: ReadonlyMap<string, string>,
): ChatMessage {
  const local = received.get(message.id);
  if (local) return local;
  const alias = aliases.get(message.id);
  if (alias === undefined) return message;
  let aliased = aliasedMessages.get(message);
  if (aliased?.id !== alias) {
    aliased = { ...message, id: alias };
    aliasedMessages.set(message, aliased);
  }
  return aliased;
}

const projectedBubbles = new WeakMap<
  ConversationMessage,
  { readerKey: string; replaced: boolean; bubble: ChatMessage }
>();
const projectedExchanges = new WeakMap<ConversationMessage, ChatMessage>();
const projectedQuestions = new WeakMap<ConversationMessage, ChatMessage>();
const projectedMemoryChanges = new WeakMap<ConversationMessage, ChatMessage>();
const projectedRoutines = new WeakMap<ConversationMessage, ChatMessage>();
const projectedQuietRoutines = new WeakMap<ConversationMessage, { key: string; item: ChatMessage }>();
const projectedResets = new WeakMap<ConversationMessage, ChatMessage>();
const projectedNoAnswers = new WeakMap<ConversationMessage, ChatMessage>();
const projectedPlanStops = new WeakMap<ConversationMessage, ChatMessage>();
const projectedUpdates = new WeakMap<ConversationMessage, ChatMessage>();

export interface ProgressUpdates {
  provider: (agentId: string | undefined) => AgentProviderRef | undefined;
  acpNotes?: boolean;
}

const NO_ASIDE_NOTES: ReadonlySet<string> = new Set();

function shownProgressUpdate(
  message: ConversationMessage,
  progressUpdates: ProgressUpdates,
  provider: AgentProviderRef | undefined,
  shown: Set<string>,
  asidesWithLaterNote: ReadonlySet<string>,
): boolean {
  return (
    message.status !== "streaming" &&
    (isChatProgressItemId(message.id, provider, asidesWithLaterNote) ||
      (progressUpdates.acpNotes === true && isAcpNoteItemId(message.id, provider))) &&
    showsNarration(message.text, shown)
  );
}

function shownVisualUpdate(message: ConversationMessage, shown: Set<string>): boolean {
  const item = { id: message.id, text: message.text, streaming: message.status === "streaming" };
  return liftsVisualBlock(item, shown) && showsNarration(message.text, shown);
}

function shownUpdate(
  message: ConversationMessage,
  progressUpdates: ProgressUpdates | undefined,
  provider: AgentProviderRef | undefined,
  shown: Set<string>,
  asidesWithLaterNote: ReadonlySet<string> = NO_ASIDE_NOTES,
): boolean {
  return (
    (progressUpdates !== undefined &&
      shownProgressUpdate(message, progressUpdates, provider, shown, asidesWithLaterNote)) ||
    shownVisualUpdate(message, shown)
  );
}

const answerNarrationKeys = new WeakMap<ConversationMessage, { text: string; key: string }>();

function answerNarrationKey(message: ConversationMessage): string {
  const known = answerNarrationKeys.get(message);
  if (known?.text === message.text) return known.key;
  const key = narrationKey(message.text);
  answerNarrationKeys.set(message, { text: message.text, key });
  return key;
}

function turnShownNotes(messages: Iterable<ConversationMessage>): (turnKey: string) => Set<string> {
  const byTurn = new Map<string, Set<string>>();
  for (const message of messages) {
    if (!message.turnId || !isAgentAnswer(message)) continue;
    const answers = byTurn.get(message.turnId) ?? new Set<string>();
    answers.add(answerNarrationKey(message));
    byTurn.set(message.turnId, answers);
  }
  return (turnKey) => {
    let shown = byTurn.get(turnKey);
    if (!shown) {
      shown = new Set();
      byTurn.set(turnKey, shown);
    }
    return shown;
  };
}

function answerTimes(messages: Iterable<ConversationMessage>): ReadonlyMap<string, string> {
  const times = new Map<string, string>();
  for (const message of messages)
    if (message.turnId && isAgentAnswer(message) && !times.has(message.turnId))
      times.set(message.turnId, message.createdAt);
  return times;
}

function beforeAnswer(message: ConversationMessage, answered: ReadonlyMap<string, string>): boolean {
  const answer = message.turnId ? answered.get(message.turnId) : undefined;
  return !answer || message.createdAt <= answer;
}

function progressBubble(id: string, message: ConversationMessage): Extract<ChatMessage, { kind: "message" }> {
  return {
    id,
    kind: "message",
    author: "agent",
    body: cleanAgentMessageText(message.text),
    streaming: false,
    status: message.status,
    createdAt: message.createdAt,
    progress: true,
  };
}

const projectedSuggestions = new WeakMap<ConversationMessage, ChatMessage>();
const projectedProactivity = new WeakMap<ConversationMessage, ChatMessage>();
const projectedSignIns = new WeakMap<ConversationMessage, ChatMessage>();
const projectedWidgets = new WeakMap<ConversationMessage, ChatMessage>();

function suggestedApp(message: ConversationMessage): string | null {
  const appId = marketplaceSuggestionEvent(message)?.appId;
  if (!appId) return null;
  return isMobileConnectorId(appId) ||
    MOBILE_PLUGINS.some((plugin) => plugin.slug === appId) ||
    OUTLOOK_MCP_PLUGINS.some((plugin) => plugin.slug === appId)
    ? appId
    : null;
}

function desktopOnlyCard(message: ConversationMessage): boolean {
  const itemType = message.itemType;
  return (
    message.author === "system" &&
    (itemType?.startsWith(SETTING_LINK_ITEM_TYPE_PREFIX) === true ||
      itemType?.startsWith(DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX) === true)
  );
}

const ROUTINE_RUN_LABELS = {
  queued: "mobile.chat.routine.invoked",
  running: "mobile.chat.routine.running",
  "needs-attention": "mobile.chat.routine.needsAttention",
  succeeded: "mobile.chat.routine.completed",
  failed: "mobile.chat.routine.failed",
  interrupted: "mobile.chat.routine.interrupted",
  cancelled: "mobile.chat.routine.cancelled",
} as const satisfies Record<RoutineRunStatus, MobileTextKey>;

const SETTLED_HANDOFF_EVENTS: Partial<Record<QueueDelivery["status"], RoutineRunStatus>> = {
  completed: "succeeded",
  failed: "failed",
  interrupted: "interrupted",
  cancelled: "cancelled",
};

function handoffRunEvent(message: ConversationMessage): RoutineRunStatus {
  const status = message.delivery?.status;
  return (status && SETTLED_HANDOFF_EVENTS[status]) ?? "queued";
}

const ROUTINE_ACTION_LABELS = {
  created: "mobile.chat.routine.created",
  updated: "mobile.chat.routine.updated",
  deleted: "mobile.chat.routine.deleted",
} as const satisfies Record<RoutineConversationEventAction, MobileTextKey>;

function routineMarker(message: ConversationMessage) {
  const lifecycle = routineConversationEvent(message);
  if (lifecycle) {
    return {
      runId: null,
      routineId: lifecycle.routineId,
      event: lifecycle.action,
      label: ROUTINE_ACTION_LABELS[lifecycle.action],
      routineName: lifecycle.routineName,
    };
  }
  const run = routineRunConversationEvent(message);
  if (run)
    return {
      runId: run.runId,
      routineId: run.routineId,
      event: run.status,
      label: ROUTINE_RUN_LABELS[run.status],
      routineName: run.routineName,
    };
  if (message.routine) {
    const event = handoffRunEvent(message);
    return {
      runId: message.routine.runId,
      routineId: message.routine.routineId,
      event,
      label: ROUTINE_RUN_LABELS[event],
      routineName: message.routine.name,
    };
  }
  return null;
}

function latestRoutineRunMessages(messages: readonly ConversationMessage[]) {
  const latest = new Map<string, string>();
  for (const message of messages) {
    const runId = routineMarker(message)?.runId;
    if (runId) latest.set(runId, message.id);
  }
  return new Set(latest.values());
}

function quietAnswersByRun(messages: readonly ConversationMessage[]): ReadonlyMap<string, RoutineQuietAnswer[]> {
  const runByTurn = new Map<string, string>();
  const sharedTurns = new Set<string>();
  for (const message of messages) {
    if (!message.turnId) continue;
    const runId = message.routine?.runId;
    if (runId) {
      const known = runByTurn.get(message.turnId);
      if (known !== undefined && known !== runId) sharedTurns.add(message.turnId);
      runByTurn.set(message.turnId, runId);
    } else if (
      message.author === "user" ||
      (message.senderAgentId !== undefined && message.exchange?.direction !== "outgoing")
    )
      sharedTurns.add(message.turnId);
  }
  const answers = new Map<string, RoutineQuietAnswer[]>();
  for (const message of messages) {
    if (message.itemType !== ROUTINE_QUIET_ANSWER_ITEM_TYPE || !message.turnId || sharedTurns.has(message.turnId))
      continue;
    const runId = runByTurn.get(message.turnId);
    if (!runId || !message.text.trim()) continue;
    const run = answers.get(runId) ?? [];
    run.push({ id: message.id, body: cleanAgentMessageText(message.text) });
    answers.set(runId, run);
  }
  return answers;
}

function quietAnswersKey(answers: readonly RoutineQuietAnswer[]): string {
  return answers.map(({ id, body }) => `${id}\n${body}`).join("\u0000");
}

function projectRoutineMarker(
  message: ConversationMessage,
  latestRuns: ReadonlySet<string>,
  quietAnswers: ReadonlyMap<string, RoutineQuietAnswer[]>,
): ChatMessage | null {
  const marker = routineMarker(message);
  if (!marker || (marker.runId && !latestRuns.has(message.id))) return null;
  const answers = marker.runId ? quietAnswers.get(marker.runId) : undefined;
  const card =
    marker.runId && message.id === routineCardMessageId(marker.runId)
      ? { runId: marker.runId, createdAt: message.createdAt }
      : undefined;
  const project = (): ChatMessage => ({
    id: card ? message.id : `routine:${message.id}`,
    kind: "routine",
    event: marker.event,
    label: marker.label,
    routineId: marker.routineId,
    routineName: marker.routineName,
    ...(card ? { card } : {}),
    ...(answers ? { quietAnswers: answers } : {}),
  });
  if (!answers) return projectedMarker(projectedRoutines, message, project);
  const key = quietAnswersKey(answers);
  const cached = projectedQuietRoutines.get(message);
  if (cached?.key === key) return cached.item;
  const item = project();
  projectedQuietRoutines.set(message, { key, item });
  return item;
}
const aliasedMessages = new WeakMap<ChatMessage, ChatMessage>();

const projectedEvents = new WeakMap<ConversationMessage, ChatMessage>();
const groupedSkillInstalls = new WeakMap<ChatMessage, ChatMessage>();

type SkillRow = Extract<ChatMessage, { kind: "skill" }>;

function projectSkillEvent(message: ConversationMessage): ChatMessage | null {
  const event = skillConversationEvent(message);
  if (!event) return null;
  return projectedMarker(projectedEvents, message, () => ({
    id: message.id,
    kind: "skill",
    action: event.action,
    skillId: event.skillId,
    revision: event.revision,
    skillName: event.skillName,
    agentCount: 1,
  }));
}

function joinsSkillInstall(previous: ChatMessage | undefined, row: SkillRow): previous is SkillRow {
  return (
    previous?.kind === "skill" &&
    previous.action === "installed" &&
    row.action === "installed" &&
    previous.skillId === row.skillId &&
    previous.revision === row.revision
  );
}

function withSkillInstall(previous: SkillRow): SkillRow {
  const cached = groupedSkillInstalls.get(previous);
  if (cached?.kind === "skill") return cached;
  const grouped: SkillRow = { ...previous, agentCount: previous.agentCount + 1 };
  groupedSkillInstalls.set(previous, grouped);
  return grouped;
}

function latestHostedSiteMessages(messages: readonly ConversationMessage[]): ReadonlySet<string> {
  const latest = new Map<string, { id: string; running: boolean }>();
  for (const message of messages) {
    const event = hostedSiteConversationEvent(message);
    if (!event) continue;
    const known = latest.get(event.operationId);
    const running = event.status === "running";
    if (known && !known.running && running) continue;
    latest.set(event.operationId, { id: message.id, running });
  }
  return new Set([...latest.values()].map((entry) => entry.id));
}

function projectSiteEvent(
  message: ConversationMessage,
  latestSites: ReadonlySet<string>,
): ChatMessage | "hidden" | null {
  const event = hostedSiteConversationEvent(message);
  if (!event) return null;
  if (!latestSites.has(message.id)) return "hidden";
  return projectedMarker(projectedEvents, message, () => ({
    id: message.id,
    kind: "site",
    action: event.action,
    status: event.status,
    name: event.hostname ?? event.title,
    url: event.url,
  }));
}

type NoticeKind = { notice: ChatNoticeKind; url?: string; problem?: true; provider?: AgentProviderId };

const RECOVERED_MODEL_SWITCHES: ReadonlySet<string> = new Set(["usage-limit-ended", "provider-error-ended"]);

function noticeKind(message: ConversationMessage): NoticeKind | null {
  if (meetWorkNote(message)) return { notice: "meet-work" };
  const switchReason = modelSwitchReason(message);
  if (switchReason)
    return RECOVERED_MODEL_SWITCHES.has(switchReason)
      ? { notice: "model-switch" }
      : { notice: "model-switch", problem: true };
  if (isChannelChangeMarker(message)) return { notice: "channel-change" };
  if (isVaultChangeMarker(message)) return { notice: "vault-change" };
  if (isPlanContinuationMarker(message)) return { notice: "plan-continuation" };
  const signInProvider = signInFailureProvider(message);
  if (signInProvider) return { notice: "sign-in-failure", problem: true, provider: signInProvider };
  if (message.author === "system" && message.itemType === AGENT_INSTRUCTIONS_CHANGE_ITEM_TYPE)
    return { notice: "instructions-change" };
  if (feedbackRequest(message)) return { notice: "feedback-request" };
  const issue = feedbackSentIssue(message);
  if (issue) return { notice: issue.withdrawn ? "feedback-withdrawn" : "feedback-sent", url: issue.url };
  return null;
}

function projectNotice(message: ConversationMessage): ChatMessage | "hidden" | null {
  const kind = noticeKind(message);
  if (!kind) return null;
  if (isNextStepContinuationNotice(message)) return "hidden";
  if (!message.text.trim()) return "hidden";
  return projectedMarker(projectedEvents, message, () => ({
    id: message.id,
    kind: "notice",
    notice: kind.notice,
    text: message.text,
    ...(kind.url ? { url: kind.url } : {}),
    ...(kind.problem ? { problem: true as const } : {}),
    ...(kind.provider ? { provider: kind.provider } : {}),
  }));
}

const PLAN_HEADING_LIMIT = 80;

function startedUserTurn(message: ConversationMessage): boolean {
  const status = message.delivery?.status;
  return message.author === "user" && status !== "queued" && status !== "cancelled";
}

function planTurnAgent(message: ConversationMessage): string | null {
  if (message.exchange || message.routine) return null;
  if (message.author === "assistant") return message.senderAgentId ?? "";
  return startedUserTurn(message) ? "" : null;
}

function projectPlan(message: ConversationMessage, replaced: boolean): ChatMessage | null {
  if (message.author !== "assistant" || message.itemType !== CONVERSATION_PLAN_ITEM_TYPE) return null;
  const streaming = message.status === "streaming";
  const lastLine = message.text.lastIndexOf("\n");
  const plan =
    message.plan ??
    parseConversationPlanText(message.text) ??
    (streaming && lastLine > 0 ? parseConversationPlanText(message.text.slice(0, lastLine)) : null);
  if (!plan?.steps.length) return null;
  const steps = plan.steps.map((step) => {
    const state: ChatPlanStepState =
      step.status === "completed" ? "done" : step.status === "inProgress" && streaming ? "active" : "pending";
    return { id: step.id, text: state === "active" ? (step.activeText ?? step.text) : step.text, state };
  });
  const short = plan.explanation !== null && plan.explanation.length <= PLAN_HEADING_LIMIT;
  return {
    id: message.id,
    kind: "plan",
    heading: short ? plan.explanation : null,
    explanation: short ? null : plan.explanation,
    stopped:
      !replaced &&
      (message.status === "interrupted" || message.status === "failed") &&
      steps.some((step) => step.state !== "done"),
    steps,
  };
}

function projectSubagents(message: ConversationMessage): ChatMessage | null {
  if (message.author !== "assistant" || message.itemType !== CONVERSATION_SUBAGENTS_ITEM_TYPE) return null;
  if (!message.subagents?.length) return null;
  return { id: message.id, kind: "subagents", subagents: message.subagents };
}

function projectedMarker(
  cache: WeakMap<ConversationMessage, ChatMessage>,
  message: ConversationMessage,
  project: () => ChatMessage,
) {
  let item = cache.get(message);
  if (!item) {
    item = project();
    cache.set(message, item);
  }
  return item;
}

let lastOrder: { input: readonly ConversationMessage[]; order: number[] } | null = null;

function sameSortFields(before: ConversationMessage | undefined, after: ConversationMessage): boolean {
  if (before === after) return true;
  return (
    before !== undefined &&
    before.id === after.id &&
    before.turnId === after.turnId &&
    before.createdAt === after.createdAt &&
    before.author === after.author &&
    before.itemType === after.itemType &&
    before.exchange?.direction === after.exchange?.direction
  );
}

export function sortedConversationMessages(messages: readonly ConversationMessage[]) {
  const last = lastOrder;
  if (last && last.input.length === messages.length) {
    const { input } = last;
    if (messages.every((message, index) => sameSortFields(input[index], message))) {
      lastOrder = { input: messages, order: last.order };
      return last.order.flatMap((index) => messages[index] ?? []);
    }
  }
  const sorted = sortConversationMessages([...messages]);
  const indices = new Map(messages.map((message, index) => [message, index]));
  const order = sorted.flatMap((message) => indices.get(message) ?? []);
  lastOrder = order.length === messages.length && indices.size === messages.length ? { input: messages, order } : null;
  return sorted;
}

export function projectChatMessages(
  messages: ConversationMessage[],
  memberId: string | null = null,
  accountUserId: string | null = null,
  progressUpdates?: ProgressUpdates,
  detached = false,
): ChatMessage[] {
  const member = memberId || null;
  const account = accountUserId ? `local-user:${accountUserId}` : null;
  const reader: Reader = { key: `${member ?? ""}\n${account ?? ""}\n${detached}`, member, account };
  const streamed = streamedProjection(messages, reader, progressUpdates);
  if (streamed) return streamed;
  const result: ChatMessage[] = [];
  const thinkingByTurn = new Map<string, Extract<ChatMessage, { kind: "thinking" }>>();
  const sorted = sortedConversationMessages(messages);
  const latestRuns = latestRoutineRunMessages(sorted);
  const latestSites = latestHostedSiteMessages(sorted);
  const quietAnswers = quietAnswersByRun(sorted);
  const answered = answerTimes(sorted);
  const shownNotes = turnShownNotes(sorted);
  const asidesWithLaterNote = progressUpdates
    ? claudeAsideNotesWithLaterNote(sorted.map((message) => message.id))
    : NO_ASIDE_NOTES;
  const replacedIds = replacedConversationPlans(
    sorted.map((message) => ({
      id: message.id,
      turnId: message.turnId,
      agent: planTurnAgent(message),
      plan: message.itemType === CONVERSATION_PLAN_ITEM_TYPE,
    })),
  );
  let meeting: MeetTranscript<ConversationMessage> | undefined;
  for (const message of sorted) {
    if (message.author === "system") {
      const next = appendMeetMessage(meeting, message, message.text);
      if (next) {
        if (next !== meeting) {
          meeting = next;
          result.push({ id: next.id ?? message.id, kind: "meet", call: next, createdAt: message.createdAt });
        }
        continue;
      }
    }
    const routine = projectRoutineMarker(message, latestRuns, quietAnswers);
    if (routine) result.push(routine);
    if (message.routine) continue;
    if (isContextResetMarker(message)) {
      result.push(
        projectedMarker(projectedResets, message, () => ({ id: `context-reset:${message.id}`, kind: "context-reset" })),
      );
      continue;
    }
    if (isNoAnswerNotice(message) || isTurnFailureNotice(message)) {
      result.push(
        projectedMarker(projectedNoAnswers, message, () => ({ id: message.id, kind: "no-answer", text: message.text })),
      );
      continue;
    }
    if (isPlanStoppedNotice(message)) {
      result.push(
        projectedMarker(projectedPlanStops, message, () => ({
          id: message.id,
          kind: "plan-stopped",
          text: message.text,
        })),
      );
      continue;
    }
    if (marketplaceSuggestionEvent(message)) {
      const appId = suggestedApp(message);
      if (appId)
        result.push(
          projectedMarker(projectedSuggestions, message, () => ({ id: message.id, kind: "app-suggestion", appId })),
        );
      continue;
    }
    const signIn = mcpSignInEvent(message);
    if (signIn) {
      result.push(
        projectedMarker(projectedSignIns, message, () => ({
          id: message.id,
          kind: "mcp-sign-in",
          mcpServerId: signIn.mcpServerId,
        })),
      );
      continue;
    }
    const widget = customWidgetEvent(message);
    if (widget) {
      result.push(
        projectedMarker(projectedWidgets, message, () => ({
          id: message.id,
          kind: "custom-widget",
          action: widget.action,
          widgetId: widget.widgetId,
          name: message.text.trim(),
        })),
      );
      continue;
    }
    const skill = projectSkillEvent(message);
    if (skill?.kind === "skill") {
      const previous = result.at(-1);
      if (joinsSkillInstall(previous, skill)) result[result.length - 1] = withSkillInstall(previous);
      else result.push(skill);
      continue;
    }
    const site = projectSiteEvent(message, latestSites);
    if (site) {
      if (site !== "hidden") result.push(site);
      continue;
    }
    const notice = projectNotice(message);
    if (notice) {
      if (notice !== "hidden") result.push(notice);
      continue;
    }
    if (settingLinkEvent(message)?.settingId === "proactivity.enabled") {
      result.push(
        projectedMarker(projectedProactivity, message, () => ({ id: message.id, kind: "proactivity-setting" })),
      );
      continue;
    }
    if (desktopOnlyCard(message)) continue;
    if (message.itemType === ROUTINE_QUIET_ANSWER_ITEM_TYPE) continue;
    if (message.delivery?.status === "queued" || message.delivery?.status === "cancelled") continue;
    if (message.exchange) {
      const { exchange } = message;
      result.push(
        projectedMarker(projectedExchanges, message, () => ({
          id: `exchange:${message.id}`,
          kind: "exchange",
          exchange,
          standalone: exchange.direction === "incoming" && Boolean(message.attachments?.length),
        })),
      );
      if (message.exchange.direction !== "incoming" || !message.attachments?.length) continue;
    }
    if (message.questionPrompt) {
      const prompt = message.questionPrompt;
      result.push(
        projectedMarker(projectedQuestions, message, () => ({
          id: message.id,
          kind: "question",
          turnId: message.turnId,
          prompt,
          uiBlock: message.uiBlock,
          createdAt: message.createdAt,
        })),
      );
      continue;
    }
    if (
      message.author === "system" &&
      message.itemType === CONVERSATION_MEMORY_CHANGES_ITEM_TYPE &&
      message.memoryChanges?.length
    ) {
      const changes = message.memoryChanges;
      result.push(
        projectedMarker(projectedMemoryChanges, message, () => ({ id: message.id, kind: "memory-changes", changes })),
      );
      continue;
    }
    if (
      (!message.text.trim() && !message.attachments?.length && !message.imageGeneration && !message.videoGeneration) ||
      message.author === "system"
    )
      continue;
    if (message.author === "assistant" && message.itemType === "commentary") {
      const key = message.turnId ?? message.id;
      let thinking = thinkingByTurn.get(key);
      if (!thinking) {
        thinking = { id: thinkingRowId(key), kind: "thinking", turnId: message.turnId, steps: [] };
        thinkingByTurn.set(key, thinking);
        result.push(thinking);
      }
      const update =
        beforeAnswer(message, answered) &&
        shownUpdate(
          message,
          progressUpdates,
          progressUpdates?.provider(undefined),
          shownNotes(key),
          asidesWithLaterNote,
        );
      thinking.steps.push({
        id: message.id,
        text: cleanedStepText(message),
        createdAt: message.createdAt,
        ...(update ? { progress: true as const } : {}),
      });
      if (update) result.push(projectedMarker(projectedUpdates, message, () => progressBubble(message.id, message)));
    } else {
      result.push(projectBubble(message, reader, replacedIds.has(message.id)));
    }
  }
  if (detached) markMeetWindowEnd(meeting);
  const keptRows = keptThinkingRows(thinkingByTurn);
  for (let index = 0; index < result.length; index += 1) {
    const row = result[index];
    const kept = row?.kind === "thinking" ? keptRows.get(row) : undefined;
    if (kept) result[index] = kept;
  }
  const projected = progressUpdates ? withStepsAfterUpdates(result, thinkingByTurn) : result;
  rememberProjection({ messages, readerKey: reader.key, progressUpdates, replacedIds, result: projected });
  return projected;
}

interface Reader {
  key: string;
  member: string | null;
  account: string | null;
}

const cleanedSteps = new WeakMap<ConversationMessage, { text: string; cleaned: string }>();

function cleanedStepText(message: ConversationMessage): string {
  const known = cleanedSteps.get(message);
  if (known?.text === message.text) return known.cleaned;
  const cleaned = cleanAgentMessageText(message.text);
  cleanedSteps.set(message, { text: message.text, cleaned });
  return cleaned;
}

function messageBody(message: ConversationMessage): string {
  return message.author === "user" ? message.text : cleanAgentMessageText(message.text);
}

function projectBubble(message: ConversationMessage, reader: Reader, replaced: boolean): ChatMessage {
  const cached = projectedBubbles.get(message);
  if (cached?.readerKey === reader.key && cached.replaced === replaced) return cached.bubble;
  const sender = message.author === "user" ? message.senderMember : undefined;
  const ownSender = sender !== undefined && (sender.id === reader.member || sender.id === reader.account);
  const otherMember = sender !== undefined && reader.member !== null && !ownSender;
  const bubble: ChatMessage = projectPlan(message, replaced) ??
    projectSubagents(message) ?? {
      id: message.id,
      kind: "message",
      author: message.author === "user" ? "user" : "agent",
      ...(message.turnId ? { turnId: message.turnId } : {}),
      ...(otherMember ? { sender } : {}),
      ...(ownSender ? { mine: true } : {}),
      body: message.exchange ? "" : messageBody(message),
      streaming: message.status === "streaming",
      status: message.status,
      attachments: message.attachments,
      ...visualReply(message),
      imageGeneration: message.imageGeneration,
      videoGeneration: message.videoGeneration,
      replyToMessageId: message.replyToMessageId,
      createdAt: message.createdAt,
      reactions: messageReactions(message),
    };
  projectedBubbles.set(message, { readerKey: reader.key, replaced, bubble });
  return bubble;
}

type ThinkingRow = Extract<ChatMessage, { kind: "thinking" }>;

const KNOWN_THINKING_LIMIT = 4000;
const knownThinkingRows = new Map<string, ThinkingRow>();

function sameThinking(before: ThinkingRow, after: ThinkingRow): boolean {
  return (
    before.turnId === after.turnId &&
    before.steps.length === after.steps.length &&
    before.steps.every((step, index) => {
      const next = after.steps[index];
      return (
        next !== undefined &&
        step.id === next.id &&
        step.text === next.text &&
        step.createdAt === next.createdAt &&
        step.progress === next.progress
      );
    })
  );
}

function keptThinkingRows(thinkingByTurn: Map<string, ThinkingRow>): ReadonlyMap<ThinkingRow, ThinkingRow> {
  const replaced = new Map<ThinkingRow, ThinkingRow>();
  for (const [key, thinking] of thinkingByTurn) {
    const kept = knownThinkingRows.get(thinking.id);
    if (kept && sameThinking(kept, thinking)) {
      replaced.set(thinking, kept);
      thinkingByTurn.set(key, kept);
      continue;
    }
    if (knownThinkingRows.size >= KNOWN_THINKING_LIMIT) knownThinkingRows.clear();
    knownThinkingRows.set(thinking.id, thinking);
  }
  return replaced;
}

interface ProjectionEntry {
  messages: readonly ConversationMessage[];
  readerKey: string;
  progressUpdates: ProgressUpdates | undefined;
  replacedIds: ReadonlySet<string>;
  result: ChatMessage[];
}

const RECENT_PROJECTIONS = 4;
const recentProjections: ProjectionEntry[] = [];

function rememberProjection(entry: ProjectionEntry) {
  const known = recentProjections.findIndex((item) => item.messages === entry.messages);
  if (known >= 0) recentProjections.splice(known, 1);
  recentProjections.unshift(entry);
  recentProjections.length = Math.min(recentProjections.length, RECENT_PROJECTIONS);
}

export const NO_CHANGED_INDEX = -1;

export function oneChangedIndex<T>(before: readonly T[], after: readonly T[]): number | null {
  if (before.length !== after.length) return null;
  let changed = NO_CHANGED_INDEX;
  for (let index = 0; index < after.length; index += 1) {
    if (before[index] === after[index]) continue;
    if (changed !== NO_CHANGED_INDEX) return null;
    changed = index;
  }
  return changed;
}

function standaloneBubble(message: ConversationMessage): boolean {
  return (
    message.author !== "system" &&
    !message.routine &&
    !message.exchange &&
    !message.questionPrompt &&
    message.itemType !== "commentary" &&
    message.itemType !== ROUTINE_QUIET_ANSWER_ITEM_TYPE &&
    message.delivery?.status !== "queued" &&
    message.delivery?.status !== "cancelled" &&
    Boolean(message.text.trim() || message.attachments?.length || message.imageGeneration || message.videoGeneration) &&
    routineMarker(message) === null &&
    !isContextResetMarker(message) &&
    !isNoAnswerNotice(message) &&
    !marketplaceSuggestionEvent(message) &&
    !mcpSignInEvent(message)
  );
}

function sameBubbleContext(before: ConversationMessage, after: ConversationMessage): boolean {
  return (
    sameSortFields(before, after) &&
    before.status === after.status &&
    before.senderAgentId === after.senderAgentId &&
    isAgentAnswer(before) === isAgentAnswer(after) &&
    standaloneBubble(before) &&
    standaloneBubble(after)
  );
}

function streamedProjection(
  messages: readonly ConversationMessage[],
  reader: Reader,
  progressUpdates: ProgressUpdates | undefined,
): ChatMessage[] | null {
  for (const entry of recentProjections) {
    if (entry.readerKey !== reader.key || entry.progressUpdates !== progressUpdates) continue;
    const index = oneChangedIndex(entry.messages, messages);
    if (index === null) continue;
    if (index === NO_CHANGED_INDEX) return entry.result;
    const before = entry.messages[index];
    const after = messages[index];
    if (!before || !after || !sameBubbleContext(before, after)) return null;
    const replaced = entry.replacedIds.has(after.id);
    const previous = projectBubble(before, reader, replaced);
    const position = entry.result.indexOf(previous);
    if (position < 0) return null;
    const result = entry.result.slice();
    result[position] = projectBubble(after, reader, replaced);
    rememberProjection({ ...entry, messages, result });
    return result;
  }
  return null;
}

function withStepsAfterUpdates(
  rows: ChatMessage[],
  thinkingByTurn: ReadonlyMap<string, Extract<ChatMessage, { kind: "thinking" }>>,
): ChatMessage[] {
  const afterUpdate = new Map<string, ChatMessage>();
  const moved = new Set<ChatMessage>();
  for (const thinking of thinkingByTurn.values()) {
    const lastUpdate = thinking.steps.findLast((step) => step.progress)?.id;
    if (!lastUpdate) continue;
    afterUpdate.set(lastUpdate, thinking);
    moved.add(thinking);
  }
  if (moved.size === 0) return rows;
  const placed: ChatMessage[] = [];
  for (const row of rows) {
    if (moved.has(row)) continue;
    placed.push(row);
    const thinking = afterUpdate.get(row.id);
    if (thinking) placed.push(thinking);
  }
  return placed;
}

export function withQuestionContext(rows: ChatMessage[], activeTurnId: string | null | undefined): ChatMessage[] {
  if (!activeTurnId) return rows;
  const at = rows.findLastIndex(
    (row) => row.kind === "question" && !row.prompt.resolution && row.turnId === activeTurnId,
  );
  if (at < 0) return rows;
  const thinking = rows.findLast((row) => row.kind === "thinking" && row.turnId === activeTurnId);
  if (thinking?.kind !== "thinking") return rows;
  const turnText = thinking.steps.filter((item) => item.text.trim() && isNarrationItemId(item.id, "codex"));
  const since = questionContextStart(rows.slice(0, at), activeTurnId);
  const recent = turnText.filter((item) => !since || !item.createdAt || item.createdAt > since);
  const shown = new Set<string>();
  for (const item of turnText) if (item.progress) showsNarration(item.text, shown);
  const context = (recent.length > 0 ? recent : turnText.slice(-1)).flatMap((step): ChatBubbleMessage[] =>
    step.progress || !showsNarration(step.text, shown)
      ? []
      : [
          {
            id: step.id,
            kind: "message",
            author: "agent",
            body: step.text,
            streaming: false,
            status: "completed",
            ...(step.createdAt ? { createdAt: step.createdAt } : {}),
            progress: true,
          },
        ],
  );
  if (context.length === 0) return rows;
  return [...rows.slice(0, at), ...context, ...rows.slice(at)];
}

function questionContextStart(rows: readonly ChatMessage[], turnId: string): string | undefined {
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index];
    if (row?.kind === "message" && row.author === "user") return row.createdAt;
    if (row?.kind === "question" && row.turnId === turnId && row.prompt.resolution) return row.createdAt;
  }
  return undefined;
}

const exchangeGroups = new WeakMap<ExchangeMarker, ExchangeGroup>();

export function groupExchangeMarkers<T extends ChatMessage>(messages: readonly T[]): (T | ExchangeGroup)[] {
  const rows: (T | ExchangeGroup)[] = [];
  let run: (T & ExchangeMarker)[] = [];
  const closeRun = () => {
    const [first] = run;
    if (first) rows.push(run.length === 1 ? first : exchangeGroup(first, run));
    run = [];
  };
  for (const message of messages) {
    if (groupableExchange(message)) {
      run.push(message);
      continue;
    }
    closeRun();
    rows.push(message);
  }
  closeRun();
  return rows;
}

export interface RoutineRunGroup {
  id: string;
  kind: "routine-run-group";
  routineName: string | null;
  runs: RoutineMarker[];
}

export type ActivityItem = RoutineMarker | RoutineRunGroup | ExchangeMarker | ExchangeGroup;

export interface ActivityGroup {
  id: string;
  kind: "activity-group";
  items: ActivityItem[];
}

export type ChatMarkerGroup = ExchangeGroup | RoutineRunGroup | ActivityGroup;

type ChatRow = ChatMessage | ChatMarkerGroup;

function rowMarkers(row: ChatRow): readonly { id: string }[] {
  if (row.kind === "meet") return row.call.ids.map((id) => ({ id }));
  if (row.kind === "activity-group") return row.items.flatMap(rowMarkers);
  return row.kind === "exchange-group" ? row.exchanges : row.kind === "routine-run-group" ? row.runs : [row];
}

const routineRunGroups = new WeakMap<RoutineMarker, RoutineRunGroup>();
const routineRowIds = new Map<string, string>();

export interface RoutineRunGroupStops {
  unreadMessageIds?: ReadonlySet<string> | null;
  focusMessageId?: string | null;
  branchRowId?: string | null;
}

function groupStarts(
  rows: readonly ChatRow[],
  { unreadMessageIds = null, focusMessageId = null, branchRowId = null }: RoutineRunGroupStops,
): Set<number> {
  const starts = new Set<number>();
  if (unreadMessageIds) starts.add(firstChatRowOf(rows, unreadMessageIds));
  if (focusMessageId) {
    const focus = chatRowIndex(rows, focusMessageId);
    if (focus >= 0) starts.add(focus).add(focus + 1);
  }
  if (branchRowId) {
    const branch = chatRowHolding(rows, branchRowId);
    if (branch >= 0) starts.add(branch + 1);
  }
  return starts;
}

export function groupRoutineRunMarkers<T extends ChatRow>(
  rows: readonly T[],
  stops: RoutineRunGroupStops = {},
): (T | RoutineRunGroup)[] {
  const starts = groupStarts(rows, stops);
  const result: (T | RoutineRunGroup)[] = [];
  const markerIds = new Set(rows.flatMap((row) => (row.kind === "routine" ? [row.id] : [])));
  const usedIds = new Set<string>();
  let run: (T & RoutineMarker)[] = [];
  const closeRun = () => {
    const [first] = run;
    if (!first) return;
    const id = run.length === 1 ? first.id : routineRowId(first, run, markerIds, usedIds);
    usedIds.add(id);
    for (const marker of run) routineRowIds.set(marker.id, id);
    result.push(run.length === 1 ? first : routineRunGroup(id, first, run));
    run = [];
  };
  rows.forEach((row, index) => {
    if (!groupableRoutine(row)) {
      closeRun();
      result.push(row);
      return;
    }
    if (starts.has(index)) closeRun();
    run.push(row);
  });
  closeRun();
  return result;
}

const LIVE_ROUTINE_EVENTS: ReadonlySet<RoutineMarkerEvent> = new Set(["queued", "running", "needs-attention"]);

function groupableRoutine<T extends ChatRow>(row: T): row is T & RoutineMarker {
  return row.kind === "routine" && !row.card && !LIVE_ROUTINE_EVENTS.has(row.event);
}

function routineRowId(
  first: RoutineMarker,
  run: readonly RoutineMarker[],
  markerIds: ReadonlySet<string>,
  usedIds: ReadonlySet<string>,
): string {
  for (const marker of run) {
    const id = routineRowIds.get(marker.id);
    if (id === undefined || usedIds.has(id)) continue;
    if (!markerIds.has(id) || run.some((item) => item.id === id)) return id;
  }
  return first.id;
}

function routineRunGroup(id: string, first: RoutineMarker, runs: RoutineMarker[]): RoutineRunGroup {
  const cached = routineRunGroups.get(first);
  if (
    cached?.id === id &&
    cached.runs.length === runs.length &&
    cached.runs.every((item, index) => item === runs[index])
  )
    return cached;
  const newest = runs.at(-1) ?? first;
  const group: RoutineRunGroup = {
    id,
    kind: "routine-run-group",
    routineName: runs.every((item) => item.routineId === first.routineId) ? newest.routineName : null,
    runs,
  };
  routineRunGroups.set(first, group);
  return group;
}

const ACTIVITY_GROUP_MIN_ROWS = 3;
const ROUTINE_RUN_EVENTS: ReadonlySet<RoutineMarkerEvent> = new Set([
  "succeeded",
  "failed",
  "interrupted",
  "cancelled",
]);
const activityGroups = new WeakMap<ActivityItem, ActivityGroup>();
const activityRowIds = new Map<string, string>();

export function groupActivityRows<T extends ChatRow>(
  rows: readonly T[],
  stops: RoutineRunGroupStops = {},
): (T | ActivityGroup)[] {
  const starts = groupStarts(rows, stops);
  const result: (T | ActivityGroup)[] = [];
  const rowIds = new Set(rows.map((row) => row.id));
  const usedIds = new Set<string>();
  let run: (T & ActivityItem)[] = [];
  const closeRun = () => {
    const [first] = run;
    if (first && run.length >= ACTIVITY_GROUP_MIN_ROWS) {
      const id = activityRowId(first, run, rowIds, usedIds);
      usedIds.add(id);
      for (const marker of run.flatMap(rowMarkers)) activityRowIds.set(marker.id, id);
      result.push(activityGroup(id, first, run));
    } else result.push(...run);
    run = [];
  };
  rows.forEach((row, index) => {
    if (!activityItem(row)) {
      closeRun();
      result.push(row);
      return;
    }
    if (starts.has(index)) closeRun();
    run.push(row);
  });
  closeRun();
  return result;
}

function activityItem<T extends ChatRow>(row: T): row is T & ActivityItem {
  if (row.kind === "routine") return !row.card && ROUTINE_RUN_EVENTS.has(row.event);
  if (row.kind === "routine-run-group") return row.runs.every((run) => ROUTINE_RUN_EVENTS.has(run.event));
  return row.kind === "exchange-group" || groupableExchange(row);
}

function activityRowId(
  first: ActivityItem,
  items: readonly ActivityItem[],
  rowIds: ReadonlySet<string>,
  usedIds: ReadonlySet<string>,
): string {
  for (const marker of items.flatMap(rowMarkers)) {
    const id = activityRowIds.get(marker.id);
    if (id === undefined || usedIds.has(id)) continue;
    if (!rowIds.has(id) || items.some((item) => item.id === id)) return id;
  }
  return first.id;
}

function activityGroup(id: string, first: ActivityItem, items: ActivityItem[]): ActivityGroup {
  const cached = activityGroups.get(first);
  if (
    cached?.id === id &&
    cached.items.length === items.length &&
    cached.items.every((item, index) => item === items[index])
  )
    return cached;
  const group: ActivityGroup = { id, kind: "activity-group", items };
  activityGroups.set(first, group);
  return group;
}

export function activityRuns(group: ActivityGroup): RoutineMarker[] {
  return group.items.flatMap((item) =>
    item.kind === "routine" ? [item] : item.kind === "routine-run-group" ? item.runs : [],
  );
}

export function activityExchanges(group: ActivityGroup): ExchangeMarker[] {
  return group.items.flatMap((item) =>
    item.kind === "exchange" ? [item] : item.kind === "exchange-group" ? item.exchanges : [],
  );
}

export function chatRowIndex(rows: readonly ChatRow[], messageId: string): number {
  const ids = new Set([messageId, `exchange:${messageId}`, `routine:${messageId}`, `context-reset:${messageId}`]);
  return rows.findIndex((row) => rowMarkers(row).some((marker) => ids.has(marker.id)));
}

export function chatRowHolding(rows: readonly ChatRow[], id: string): number {
  return rows.findIndex((row) => rowMarkers(row).some((marker) => marker.id === id));
}

const MARKER_ROW_PREFIX = /^(?:exchange|routine|context-reset):/u;

export function firstChatRowOf(rows: readonly ChatRow[], messageIds: ReadonlySet<string>): number {
  return rows.findIndex((row) =>
    rowMarkers(row).some((marker) => messageIds.has(marker.id.replace(MARKER_ROW_PREFIX, ""))),
  );
}

function groupableExchange<T extends ChatRow>(message: T): message is T & ExchangeMarker {
  return message.kind === "exchange" && !message.standalone;
}

function exchangeGroup(first: ExchangeMarker, exchanges: ExchangeMarker[]): ExchangeGroup {
  const cached = exchangeGroups.get(first);
  if (
    cached?.exchanges.length === exchanges.length &&
    cached.exchanges.every((item, index) => item === exchanges[index])
  )
    return cached;
  const group: ExchangeGroup = { id: first.id, kind: "exchange-group", exchanges };
  exchangeGroups.set(first, group);
  return group;
}

export type CompactionMarker = Extract<ChatMessage, { kind: "compaction" }>;

const compactionMarkers = new WeakMap<ContextCompactionState, CompactionMarker>();

function compactionMarker(compaction: ContextCompactionState): CompactionMarker {
  const cached = compactionMarkers.get(compaction);
  if (cached) return cached;
  const { beforeTokens, afterTokens } = compaction;
  const marker: CompactionMarker = {
    id: `compaction:${compaction.id}`,
    kind: "compaction",
    status: compaction.status,
    ...(compaction.reason ? { reason: compaction.reason } : {}),
    ...(beforeTokens !== undefined && afterTokens !== undefined
      ? { tokens: { before: beforeTokens, after: afterTokens } }
      : {}),
  };
  compactionMarkers.set(compaction, marker);
  return marker;
}

function rowStartedAt(row: ChatMessage): string | undefined {
  if (row.kind === "thinking") return row.steps[0]?.createdAt;
  return "createdAt" in row ? row.createdAt : undefined;
}

export function withCompactionMarker(
  messages: ChatMessage[],
  compaction: ContextCompactionState | null | undefined,
): ChatMessage[] {
  if (!compaction) return messages;
  const marker = compactionMarker(compaction);
  const after = messages.findIndex((row) => {
    const startedAt = rowStartedAt(row);
    return startedAt !== undefined && Date.parse(startedAt) > compaction.startedAt;
  });
  return after < 0 ? [...messages, marker] : [...messages.slice(0, after), marker, ...messages.slice(after)];
}

const failedBubbles = new WeakMap<ChatMessage, ChatMessage>();

export function withFailureReasons(
  messages: ChatMessage[],
  deliveries: readonly QueueDelivery[],
  agentError?: { message: string; link?: string; retry?: TurnRetryOffer },
): ChatMessage[] {
  const failures = new Map<string, { reason: string; turnId: string | null }>();
  for (const delivery of deliveries) {
    if (delivery.status === "failed" && delivery.error)
      failures.set(delivery.id, { reason: delivery.error, turnId: delivery.turnId });
  }
  if (failures.size === 0) return messages;
  return messages.map((message) => {
    if (message.kind !== "message" || message.author !== "user" || message.status !== "failed") return message;
    const failure = failures.get(message.id);
    if (!failure) return message;
    const failureReason = failure.reason;
    const failureLink = agentError?.message === failureReason ? agentError.link : undefined;
    const failureRetry = failure.turnId && agentError?.retry?.turnId === failure.turnId ? agentError.retry : undefined;
    let failed = failedBubbles.get(message);
    if (
      failed?.kind !== "message" ||
      failed.failureReason !== failureReason ||
      failed.failureLink !== failureLink ||
      failed.failureRetry !== failureRetry
    ) {
      failed = {
        ...message,
        failureReason,
        ...(failureLink ? { failureLink } : {}),
        ...(failureRetry ? { failureRetry } : {}),
      };
      failedBubbles.set(message, failed);
    }
    return failed;
  });
}

function visualReply(message: Parameters<typeof chatVisualReply>[0]): { visual?: { height?: number } } {
  const visual = chatVisualReply(message);
  if (!visual) return {};
  return { visual: visual.height === undefined ? {} : { height: visual.height } };
}

export function latestReadBoundaryMessage(messages: ConversationMessage[]) {
  return messages.findLast((message) => message.author !== "user" && itemTypeCountsAsUnread(message.itemType));
}

const projectedChannelMessages = new WeakMap<
  ChannelMessage,
  {
    self: boolean;
    latest: boolean;
    progress: boolean;
    replaced: boolean;
    run: RoutineRunStatus | null;
    localize: (text: string) => string;
    rows: readonly ChatMessage[];
  }
>();

function projectChannelMessage(
  entry: ChannelMessage,
  self: boolean,
  latestRuns: ReadonlySet<string>,
  progress: boolean,
  replaced: boolean,
  request: ReturnType<typeof channelRoutineRequest>,
  localize: (text: string) => string,
): ChatMessage | null {
  if (request)
    return {
      id: entry.id,
      kind: "routine",
      event: request.status,
      label: ROUTINE_RUN_LABELS[request.status],
      routineId: request.routineId,
      routineName: request.routineName,
    };
  const routine = routineMarker(entry.message);
  if (routine) {
    if (routine.runId && !latestRuns.has(entry.message.id)) return null;
    return {
      id: entry.id,
      kind: "routine",
      event: routine.event,
      label: routine.label,
      routineId: routine.routineId,
      routineName: routine.routineName,
    };
  }
  if (entry.message.questionPrompt) {
    return {
      id: entry.id,
      kind: "question",
      turnId: entry.message.turnId,
      uiBlock: entry.message.uiBlock,
      prompt:
        entry.superseded && !entry.message.questionPrompt.resolution
          ? { ...entry.message.questionPrompt, resolution: { status: "expired" } }
          : entry.message.questionPrompt,
    };
  }
  if (marketplaceSuggestionEvent(entry.message)) {
    const appId = suggestedApp(entry.message);
    return appId ? { id: entry.id, kind: "app-suggestion", appId } : null;
  }
  if (settingLinkEvent(entry.message)?.settingId === "proactivity.enabled")
    return { id: entry.id, kind: "proactivity-setting" };
  if (desktopOnlyCard(entry.message)) return null;
  const routing = channelRoutingConversationEvent(entry.message);
  if (routing) return { id: entry.id, kind: "channel-routing", event: routing };
  if (
    !entry.message.itemType &&
    entry.author.kind === "agent" &&
    entry.message.author === "system" &&
    entry.message.status === "completed" &&
    entry.taskId
  ) {
    const assigned = /^Assigned to (.+)\.$/.exec(entry.message.text);
    const continued = /^Continuing existing work with (.+)\.$/.exec(entry.message.text);
    const name = assigned?.[1] ?? continued?.[1];
    if (name)
      return {
        id: entry.id,
        kind: "channel-routing",
        event: { action: assigned ? "assigned" : "continued", agentId: null, agentName: name },
      };
  }
  const plan = entry.author.kind === "agent" ? projectPlan(entry.message, replaced) : null;
  if (plan) return { ...plan, id: entry.id };
  if (entry.author.kind === "agent" && entry.message.itemType === "commentary" && !entry.superseded) {
    if (progress) return { ...progressBubble(entry.id, entry.message), speaker: entry.author };
    return {
      id: entry.id,
      kind: "thinking",
      turnId: entry.message.turnId,
      steps: [{ id: entry.id, text: entry.message.text }],
    };
  }
  return {
    id: entry.id,
    kind: "message",
    author: self ? "user" : "agent",
    ...(entry.message.turnId ? { turnId: entry.message.turnId } : {}),
    ...(self ? { mine: true } : {}),
    speaker: entry.author,
    superseded: entry.superseded,
    body: coordinatorText(entry.author, entry.message.text, localize),
    streaming: entry.message.status === "streaming" && !entry.superseded,
    status: entry.message.status,
    replyToMessageId: entry.message.replyToMessageId,
    attachments: entry.message.attachments,
    ...visualReply(entry.message),
    imageGeneration: entry.message.imageGeneration,
    videoGeneration: entry.message.videoGeneration,
    createdAt: entry.message.createdAt,
  };
}

export function projectChannelMessages(
  messages: ChannelMessage[],
  tasks: readonly ChannelTask[],
  memberId: string | null,
  localize: (text: string) => string,
  progressUpdates?: ProgressUpdates,
): ChatMessage[] {
  const latestRuns = latestRoutineRunMessages(messages.map((entry) => entry.message));
  const answered = answerTimes(messages.map((entry) => entry.message));
  const shownNotes = turnShownNotes(messages.map((entry) => entry.message));
  const replacedIds = replacedConversationPlans(
    messages.map((entry) => ({
      id: entry.id,
      turnId: entry.message.turnId,
      agent: entry.author.kind === "agent" && !entry.message.routine ? entry.author.id : null,
      plan: entry.message.itemType === CONVERSATION_PLAN_ITEM_TYPE,
    })),
  );
  const showsUpdate = (entry: ChannelMessage) =>
    entry.author.kind === "agent" &&
    !entry.superseded &&
    entry.message.itemType === "commentary" &&
    beforeAnswer(entry.message, answered) &&
    shownUpdate(
      entry.message,
      progressUpdates,
      progressUpdates?.provider(entry.author.id),
      shownNotes(entry.message.turnId ?? entry.message.id),
    );
  return messages
    .filter(
      (entry) =>
        entry.message.questionPrompt ||
        entry.message.imageGeneration ||
        entry.message.videoGeneration ||
        entry.message.text.trim() ||
        entry.message.attachments?.length,
    )
    .flatMap((entry) => {
      const self = entry.author.kind === "member" && entry.author.id === memberId;
      const cached = projectedChannelMessages.get(entry);
      const latest = latestRuns.has(entry.message.id);
      const progress = showsUpdate(entry);
      const replaced = replacedIds.has(entry.id);
      const request = channelRoutineRequest(entry, tasks);
      const run = request?.status ?? null;
      if (
        cached &&
        cached.self === self &&
        cached.latest === latest &&
        cached.progress === progress &&
        cached.replaced === replaced &&
        cached.run === run &&
        cached.localize === localize
      )
        return cached.rows;
      const message = projectChannelMessage(entry, self, latestRuns, progress, replaced, request, localize);
      const rows: readonly ChatMessage[] = !message
        ? []
        : progress
          ? [
              message,
              {
                id: `${entry.id}:step`,
                kind: "thinking",
                turnId: entry.message.turnId,
                steps: [{ id: entry.id, text: entry.message.text, progress: true }],
              },
            ]
          : [message];
      projectedChannelMessages.set(entry, { self, latest, progress, replaced, run, localize, rows });
      return rows;
    });
}

export function keptIdSet(previous: ReadonlySet<string> | null, ids: readonly string[]): ReadonlySet<string> {
  if (previous && previous.size === ids.length && ids.every((id) => previous.has(id))) return previous;
  return new Set(ids);
}
