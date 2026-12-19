import { avatarHeadColor } from "@openbot/brand/bloub-avatar";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { AgentTask, RespondToPromptInput } from "@openbot/contracts/ipc";
import { isAgentTaskListed } from "@openbot/team-client/agent-tasks";
import { retryOperationIds } from "@openbot/team-client/retry-operation-id";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Keyboard, Pressable, useColorScheme, View } from "react-native";
import { KeyboardGestureArea } from "react-native-keyboard-controller";
import Animated, { useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMobileSession, useQueryScope } from "@/features/auth/context/mobile-session-context";
import { useBrowserFeature } from "@/features/browser/components/use-browser-feature";
import {
  asksForSecret,
  BrowserSecretComposer,
  BrowserTakeoverCard,
  QuestionSecretComposer,
} from "@/features/chat/components/browser-secret-card";
import type { ApprovalDecision, ApprovalScope } from "@/features/chat/components/chat-approval-card";
import { ChatAttachmentPanel } from "@/features/chat/components/chat-attachment-panel";
import { ChatComposer } from "@/features/chat/components/chat-composer";
import { ChatEndPullRing, useChatEndPull } from "@/features/chat/components/chat-end-pull";
import { ChatGlassIconButton } from "@/features/chat/components/chat-glass-icon-button";
import { ChatHeader } from "@/features/chat/components/chat-header";
import { ChatMessageList } from "@/features/chat/components/chat-message-list";
import { ChatSyncStatus } from "@/features/chat/components/chat-sync-status";
import { DRAFT_THREAD_ID, useChatThreadMenu } from "@/features/chat/components/chat-thread-menu";
import { addPastedFiles, ChatDropTarget } from "@/features/chat/components/composer-paste-target";
import { useMarkThreadRead, useThreadOpeningUnread } from "@/features/chat/components/use-agent-thread-reads";
import { useBranchThread } from "@/features/chat/components/use-branch-thread";
import { type ChatAttachments, useChatAttachments } from "@/features/chat/components/use-chat-attachments";
import { useChatMotion } from "@/features/chat/components/use-chat-motion";
import {
  useComposerDictation,
  useComposerDictationWithSettings,
} from "@/features/chat/components/use-composer-dictation";
import { useComposerContextMeter, useContextCompaction } from "@/features/chat/components/use-context-usage";
import { useLeaveChat } from "@/features/chat/components/use-leave-chat";
import { useMessageDelete } from "@/features/chat/components/use-message-delete";
import { useMessagePins } from "@/features/chat/components/use-message-pins";
import { useQuestionPrompt } from "@/features/chat/components/use-question-prompt";
import { branchDividerRowId } from "@/features/chat/model/branch-points";
import { mentionDraft } from "@/features/chat/model/chat-mentions";
import {
  type ChatBubbleMessage,
  chatRowIndex,
  keptIdSet,
  latestReadBoundaryMessage,
  projectChatMessages,
  withCompactionMarker,
  withQuestionContext,
} from "@/features/chat/model/chat-messages";
import type { AgentChatTarget } from "@/features/chat/model/chat-target";
import { promptAskedByThisPerson } from "@/features/chat/model/location-request";
import {
  answerlessTurnSummaries,
  finishedTurnSummaries,
  type TurnStepsSummary,
} from "@/features/chat/model/turn-thinking";
import { uploadChatAttachments } from "@/features/chat/model/upload-chat-attachments";
import { useAgentMentionReferences } from "@/features/chat/model/use-agent-mention-references";
import { useAgentMentionSkills } from "@/features/chat/model/use-agent-mention-skills";
import { useProgressUpdates } from "@/features/chat/model/use-progress-updates";
import { voiceAccent, voicePalette } from "@/features/chat/model/voice-palette";
import { agentTaskHoldText } from "@/features/servers/model/agent-task-text";
import { taskStartId } from "@/features/servers/model/task-start-id";
import { useAgentAccessLevels } from "@/features/servers/model/use-server-roles";
import { useThreadActions } from "@/features/servers/model/use-thread-actions";
import { useThreadOlderMessages } from "@/features/servers/model/use-thread-older-messages";
import { useChatRowShown, useThinkingDisplayPreference } from "@/features/settings/model/chat-details";
import { useChatPullPreference } from "@/features/settings/model/chat-swipe";
import { ConnectionStatus } from "@/features/workspace/components/connection-status";
import { useTurnStepLines } from "@/features/workspace/components/use-agent-activity";
import {
  useApprovalRequests,
  useBrowserRequests,
  useThreadWaits,
} from "@/features/workspace/components/use-live-workspace";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import type { MobileAgentActivity } from "@/features/workspace/model/agent-activity";
import type { PendingApproval } from "@/features/workspace/model/pending-approvals";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { showsOnline } from "@/features/workspace/model/server-status";
import { addStartedTask, loadNewestTaskConversation } from "@/features/workspace/model/task-cache";
import { hostAwaitsQuestion } from "@/features/workspace/model/thread-waits";
import type { MenuAction } from "@/shared/components/menu-view";
import { InlineAction, LoadFailedView } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { MIRROR_IN_RTL } from "@/shared/lib/text-direction";
import { useAppActive } from "@/shared/lib/use-app-active";
import { useAppForeground } from "@/shared/lib/use-app-foreground";
import { useReducedTransparency } from "@/shared/lib/use-reduced-transparency";
import { ArrowDown, ArrowLeft } from "@/shared/ui/icons";

const NO_MESSAGES: never[] = [];
const PINS_ACTION = "pinned-messages";
const BROWSER_ACTION = "open-browser";
const NO_ALIASES: ReadonlyMap<string, string> = new Map();
const AWAIT_TURN_MS = 10_000;
const OPENING_TARGET_PAGES = 4;
const OPENING_TARGET_SEEK_MS = 5_000;
const taskMessageId = retryOperationIds(() => Crypto.randomUUID());

function onThreadDeleted(task: AgentTask, serverId: string) {
  router.dismissTo({ pathname: "/chat/[agentId]", params: { agentId: task.agentId, serverId } });
}

export function AgentTaskScreen() {
  const { t } = useText();
  const { serverId, agentId, taskId, messageId, routineRunId, focusAt } = useLocalSearchParams<{
    serverId: string;
    agentId: string;
    taskId: string;
    messageId?: string;
    routineRunId?: string;
    focusAt?: string;
  }>();
  const agent = useMobileWorkspaceSelector((workspace) =>
    workspace.agents.find((item) => item.id === agentId && item.serverId === serverId),
  );
  if (agent)
    return (
      <AgentTaskChat
        key={`${serverId}:${taskId}:${focusAt ?? routineRunId ?? messageId ?? ""}`}
        target={{ ...agent, kind: "agent" }}
        taskId={taskId}
        focusMessageId={messageId || null}
        focusRunId={routineRunId || null}
      />
    );
  return <TaskNote note={t("mobile.server.threads.notFound")} />;
}

function TaskLoadFailed({ error, retrying, onRetry }: { error: unknown; retrying: boolean; onRetry: () => void }) {
  const { t } = useText();
  const leaveTask = useLeaveChat();
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 items-center justify-center bg-background"
      style={{ paddingLeft: insets.left, paddingRight: insets.right }}
    >
      <LoadFailedView
        title={t("mobile.server.threads.threadLoadFailed")}
        error={error}
        retrying={retrying}
        onRetry={onRetry}
      />
      <View className="pb-safe-offset-5">
        <InlineAction label={t("common.back")} onPress={leaveTask} />
      </View>
    </View>
  );
}

function TaskNote({ note }: { note: string }) {
  const { t } = useText();
  const leaveTask = useLeaveChat();
  const foreground = useThemeColor("foreground");
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 items-center justify-center gap-5 bg-background"
      style={{ paddingLeft: insets.left + 32, paddingRight: insets.right + 32 }}
    >
      <Typography.Paragraph align="center" className="text-text-secondary">
        {note}
      </Typography.Paragraph>
      <Pressable
        accessibilityRole="button"
        className="min-h-12 flex-row items-center gap-2 rounded-full bg-control px-5"
        onPress={() => {
          void haptics.impact("soft");
          leaveTask();
        }}
      >
        <ArrowLeft color={String(foreground)} size={20} style={MIRROR_IN_RTL} />
        <Typography.Paragraph weight="semibold">{t("common.back")}</Typography.Paragraph>
      </Pressable>
    </View>
  );
}

function ThreadDropFrame({
  background,
  dropEnabled,
  attachments,
  panel,
  children,
}: {
  background: string;
  dropEnabled: boolean;
  attachments: ChatAttachments;
  panel: ReactNode;
  children: ReactNode;
}) {
  return (
    <View className="flex-1" style={{ backgroundColor: background }}>
      <ChatDropTarget enabled={dropEnabled} onDropFiles={(dropped) => addPastedFiles(attachments, dropped)}>
        {children}
      </ChatDropTarget>
      {panel}
    </View>
  );
}

function AgentTaskChat({
  target,
  taskId,
  focusMessageId,
  focusRunId,
}: {
  target: AgentChatTarget;
  taskId: string;
  focusMessageId: string | null;
  focusRunId: string | null;
}) {
  const { t, errorMessage } = useText();
  const leaveTask = useLeaveChat();
  const { serverId, id: agentId } = target;
  const queryScope = useQueryScope();
  const queryClient = useQueryClient();
  const isDraft = taskId === DRAFT_THREAD_ID;
  const threadMenu = useChatThreadMenu(target, taskId);
  const mentionReferences = useAgentMentionReferences(serverId, agentId, taskId);
  const threadActions = useThreadActions(target.serverId, onThreadDeleted);
  const pins = useMessagePins(serverId, agentId);
  const pinsEnabled = pins.enabled;
  const pinnedMessageIds = useMemo(
    () => new Set(pins.pins.filter((pin) => pin.taskId === taskId).map((pin) => pin.messageId)),
    [pins.pins, taskId],
  );
  const server = useMobileWorkspaceSelector((workspace) => workspace.servers.find((item) => item.id === serverId));
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const tasksAllowed = useMobileWorkspaceSelector((workspace) => workspace.canUseTasks(serverId));
  const access = useAgentAccessLevels(serverId);
  const level = access.level(agentId);
  const canChat = !access.limited || level === "chat" || level === "manage";
  const filesAllowed = useMobileWorkspaceSelector((workspace) => workspace.canAttachThreadFiles(serverId));
  const repliesAllowed = useMobileWorkspaceSelector((workspace) => workspace.canReplyInThreads(serverId));
  const browserViewAvailable = useMobileWorkspaceSelector((workspace) => workspace.browserViewSupport(serverId).view);
  const wholeApprovals = useMobileWorkspaceSelector((workspace) => workspace.readsWholeApprovals(serverId));
  const approvalsForRequest = useMobileWorkspaceSelector((workspace) => workspace.allowsApprovalForRequest(serverId));
  const readWorkspace = useMobileWorkspaceReader();
  const {
    uploadAttachment,
    discardAttachment,
    startAgentTask,
    loadAgentTasks,
    loadArchivedRoutineTask,
    loadAgentTaskConversation,
    sendAgentTaskMessage,
    respondToTaskPrompt,
    respondToApproval,
    readWholeApproval,
    respondToBrowserTakeover,
    respondToBrowserSecret,
  } = useMobileWorkspaceActions();
  const online = showsOnline(server);
  const enabled = server?.state === "online" && tasksAllowed;
  const serverAgents = useMemo(() => agents.filter((item) => item.serverId === serverId), [agents, serverId]);
  const list = useQuery({
    queryKey: queryKeys.agentTasks(queryScope, serverId, agentId),
    enabled,
    retry: false,
    queryFn: () => loadAgentTasks(agentId, serverId),
  });
  const isFocused = useIsFocused();
  const foregroundVisit = useAppForeground();
  const openingChat = isFocused && foregroundVisit;
  const requestedChat = useRef(false);
  const conversationKey = queryKeys.agentTaskConversation(queryScope, serverId, taskId);
  const conversation = useQuery({
    queryKey: conversationKey,
    enabled: enabled && !isDraft,
    retry: false,
    queryFn: () => {
      if (openingChat) requestedChat.current = true;
      return loadNewestTaskConversation(queryClient, conversationKey, () =>
        loadAgentTaskConversation({ agentId, taskId }, serverId, openingChat),
      );
    },
  });
  const keptConversation = conversation.data !== undefined;
  const [openingRefreshDone, setOpeningRefreshDone] = useState(false);
  const catchingUp = !openingRefreshDone && keptConversation && conversation.isFetching;
  useEffect(() => {
    if (enabled && keptConversation && !conversation.isFetching) setOpeningRefreshDone(true);
  }, [enabled, keptConversation, conversation.isFetching]);
  const recentTask = list.data?.tasks.find((item) => item.id === taskId);
  const archived = useQuery({
    queryKey: queryKeys.archivedRoutineTask(queryScope, serverId, agentId, { taskId }),
    enabled: enabled && !isDraft && !recentTask && (list.data?.tasks.length ?? 0) >= INPUT_LIMITS.agentTasks,
    retry: false,
    queryFn: () => loadArchivedRoutineTask(agentId, { taskId }, serverId),
  });
  const task = recentTask ?? archived.data ?? undefined;
  const needsVisit = enabled && openingChat && !!task && !isAgentTaskListed(task);
  const { isFetching, refetch } = conversation;
  useEffect(() => {
    if (needsVisit && !isFetching && !requestedChat.current) void refetch();
  }, [needsVisit, isFetching, refetch]);
  const older = useThreadOlderMessages({
    serverId,
    agentId,
    taskId,
    snapshot: conversation.data,
    enabled: enabled && !isDraft,
  });
  const threadMessages = older.messages;
  const memberId = server?.membershipId ?? null;
  const accountUserId = useMobileSession().session?.user.id ?? null;
  const progressUpdates = useProgressUpdates(serverId, serverAgents, agentId);
  const activeTurnId = task?.activeTurnId ?? null;
  const messages = useMemo(
    () =>
      threadMessages
        ? withQuestionContext(
            projectChatMessages(threadMessages, memberId, accountUserId, progressUpdates),
            activeTurnId,
          )
        : NO_MESSAGES,
    [threadMessages, memberId, accountUserId, progressUpdates, activeTurnId],
  );
  const branching = useBranchThread({
    serverId,
    agentId,
    sourceTaskId: taskId,
    messages: task ? threadMessages : undefined,
    activeTurnId,
  });
  const branch = branching.branch;
  const link = task?.branch ?? null;
  const dividerAfterId =
    link && threadMessages ? branchDividerRowId(threadMessages, messages, link.throughMessageId) : null;
  const sourceTitle =
    link === null
      ? null
      : link.sourceTaskId === null
        ? target.name
        : (list.data?.tasks.find((entry) => entry.id === link.sourceTaskId)?.title ?? link.sourceTitle);
  const branchDivider = useMemo(
    () => (dividerAfterId ? { afterId: dividerAfterId, label: sourceTitle } : null),
    [dividerAfterId, sourceTitle],
  );
  const openBranchSource = useMemo(
    () =>
      link && sourceTitle !== null
        ? () => {
            if (link.sourceTaskId === null)
              router.dismissTo({
                pathname: "/chat/[agentId]",
                params: { agentId, serverId, messageId: link.sourceMessageId },
              });
            else router.setParams<"/task/[taskId]">({ taskId: link.sourceTaskId, messageId: link.sourceMessageId });
          }
        : undefined,
    [link, sourceTitle, agentId, serverId],
  );
  const [focusing, setFocusing] = useState(Boolean(focusMessageId || focusRunId));
  const focus = focusing
    ? (focusMessageId ?? threadMessages?.find((message) => message.routine?.runId === focusRunId)?.id ?? null)
    : null;
  const openingUnread = useThreadOpeningUnread(serverId, agentId, isDraft ? null : taskId);
  const [unreadLine, setUnreadLine] = useState<{ messageId: string | null } | null>(null);
  const connecting = Boolean(server?.initialConnectionPending) || (online && server?.state !== "online");
  if (unreadLine === null && openingUnread.firstUnread !== undefined && !connecting && (isDraft || conversation.data))
    setUnreadLine({ messageId: openingUnread.firstUnread });
  const unreadLineMessageId = unreadLine?.messageId ?? null;
  const lastUnreadLineIds = useRef<ReadonlySet<string> | null>(null);
  const unreadLineMessageIds = useMemo(() => {
    const entries = threadMessages ?? [];
    const start = unreadLineMessageId ? entries.findIndex((message) => message.id === unreadLineMessageId) : -1;
    lastUnreadLineIds.current =
      start < 0
        ? null
        : keptIdSet(
            lastUnreadLineIds.current,
            entries.slice(start).map((message) => message.id),
          );
    return lastUnreadLineIds.current;
  }, [unreadLineMessageId, threadMessages]);
  const [unreadOpening, setUnreadOpening] = useState<"pending" | "done">("pending");
  const openingTargetId = focusing ? focus : unreadOpening === "pending" ? unreadLineMessageId : null;
  const openingTargetMissing =
    (focusing || openingTargetId !== null) &&
    threadMessages !== undefined &&
    !threadMessages.some((message) => message.id === openingTargetId);
  const [openingPagesRead, setOpeningPagesRead] = useState(0);
  const [openingSeekExpired, setOpeningSeekExpired] = useState(false);
  const loadOlderMessages = older.loadOlder;
  const seekingRun = focusing && focusRunId !== null;
  const olderMayHoldTarget =
    (seekingRun || openingPagesRead < OPENING_TARGET_PAGES) &&
    !older.olderError &&
    (older.olderChecking || older.olderLoading || older.hasOlder);
  const seekingOpeningTarget =
    openingTargetMissing && online && (seekingRun || !openingSeekExpired) && (catchingUp || olderMayHoldTarget);
  useEffect(() => {
    if (!seekingOpeningTarget || seekingRun) return;
    const timer = setTimeout(() => setOpeningSeekExpired(true), OPENING_TARGET_SEEK_MS);
    return () => clearTimeout(timer);
  }, [seekingOpeningTarget, seekingRun]);
  useEffect(() => {
    if (!seekingOpeningTarget || catchingUp || older.olderChecking || older.olderLoading || !older.hasOlder) return;
    setOpeningPagesRead((read) => read + 1);
    void loadOlderMessages();
  }, [seekingOpeningTarget, catchingUp, older.olderChecking, older.olderLoading, older.hasOlder, loadOlderMessages]);
  const opensAtUnread =
    !focusing &&
    unreadOpening === "pending" &&
    online &&
    (unreadLine === null
      ? !isDraft && !connecting && openingUnread.keptUnread
      : unreadLineMessageIds !== null || seekingOpeningTarget);
  const clearFocus = useCallback(() => {
    setFocusing(false);
    setUnreadOpening("done");
  }, []);
  const turnLines = useTurnStepLines(serverId);
  const lastTurnSummaries = useRef<ReadonlyMap<string, TurnStepsSummary> | undefined>(undefined);
  const showThinking = useThinkingDisplayPreference((state) => state.enabled);
  const allTurnSummaries = useMemo(() => {
    lastTurnSummaries.current = threadMessages
      ? finishedTurnSummaries(threadMessages, activeTurnId, turnLines, lastTurnSummaries.current)
      : undefined;
    return lastTurnSummaries.current;
  }, [threadMessages, activeTurnId, turnLines]);
  const answerlessSummaries = useMemo(() => answerlessTurnSummaries(allTurnSummaries), [allTurnSummaries]);
  const turnSummaries = showThinking ? allTurnSummaries : answerlessSummaries;
  const rowShown = useChatRowShown(turnSummaries);
  const openTurn = useCallback(
    (turnId: string) => router.push({ pathname: "/turn-thinking", params: { agentId, serverId, taskId, turnId } }),
    [agentId, serverId, taskId],
  );
  const threadWaits = useThreadWaits(serverId);
  const activePrompt = messages.findLast(
    (row) =>
      row.kind === "question" &&
      !row.prompt.resolution &&
      ((activeTurnId !== null && row.turnId === activeTurnId) ||
        hostAwaitsQuestion(threadWaits, agentId, row.turnId, row.prompt.requestId)),
  );
  const respond = useCallback(
    (_agentId: string, input: RespondToPromptInput) => respondToTaskPrompt(input, serverId),
    [respondToTaskPrompt, serverId],
  );
  const questionForm = useQuestionPrompt(
    agentId,
    canChat && activePrompt?.kind === "question" ? activePrompt : undefined,
    online,
    respond,
    (text) => setDraft((current) => (current.trim() ? `${current.trimEnd()}\n${text}` : text)),
    promptAskedByThisPerson(messages, activePrompt?.id),
  );
  const answersQuestion = Boolean(questionForm.question && !questionForm.question.isSecret && questionForm.replyInChat);
  const threadId = conversation.data?.threadId ?? null;
  const contextChat = { serverId, agentId, task: { taskId, threadId: isDraft ? null : threadId } };
  const contextMeter = useComposerContextMeter(contextChat);
  const compaction = useContextCompaction(contextChat, threadId);
  const listMessages = useMemo(() => withCompactionMarker(messages, compaction), [messages, compaction]);
  const browserRequests = useBrowserRequests(serverId);
  const taskBrowserRequests = useMemo(
    () =>
      !canChat || threadId === null
        ? []
        : browserRequests.filter((request) => request.agentId === agentId && request.threadId === threadId),
    [browserRequests, agentId, threadId, canChat],
  );
  const waitReason = questionForm.question ? "question" : taskBrowserRequests.length > 0 ? "takeover" : null;
  const activity = useMemo<MobileAgentActivity | undefined>(
    () =>
      task?.state === "running"
        ? waitReason
          ? { agentId, turnId: activeTurnId, phase: "waiting", detail: null, reason: waitReason }
          : { agentId, turnId: activeTurnId, phase: "working", detail: null }
        : undefined,
    [task?.state, waitReason, agentId, activeTurnId],
  );
  const serverApprovals = useApprovalRequests(serverId);
  const approvals = useMemo(
    () =>
      !canChat || threadId === null
        ? []
        : serverApprovals.filter((approval) => approval.agentId === agentId && approval.threadId === threadId),
    [serverApprovals, agentId, threadId, canChat],
  );

  const browserAllowed = useBrowserFeature();
  const insets = useSafeAreaInsets();
  const keyboardOffset = Math.max(insets.bottom, 10) - 10;
  const reducedTransparency = useReducedTransparency();
  const liquidGlassAvailable = isLiquidGlassAvailable() && !reducedTransparency;
  const [foreground, muted, fieldBackground, raised, action, actionForeground, background] = useThemeColor([
    "foreground",
    "muted",
    "default",
    "surface-tertiary",
    "accent",
    "accent-foreground",
    "background",
  ]);
  const appActive = useAppActive();
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ChatBubbleMessage | null>(null);
  const [replyFocusVersion, setReplyFocusVersion] = useState(0);
  const replyToMessage = useCallback((message: ChatBubbleMessage) => {
    setReplyTarget(message);
    setReplyFocusVersion((version) => version + 1);
  }, []);
  const cancelReply = useCallback(() => setReplyTarget(null), []);
  const [selectingMessageId, setSelectingMessageId] = useState<string | null>(null);
  const selectText = useCallback((message: ChatBubbleMessage) => {
    Keyboard.dismiss();
    setSelectingMessageId((current) => (current === message.id ? null : message.id));
  }, []);
  const dismissSelection = useCallback(() => setSelectingMessageId(null), []);
  const attachments = useChatAttachments([], undefined, () => readWorkspace().attachmentSupport(serverId));
  const menuProgress = useSharedValue(0);
  const [awaitingTurn, setAwaitingTurn] = useState(false);
  const ready = isDraft || Boolean(conversation.data);
  const lastUserId = messages.findLast((row) => row.kind === "message" && row.author === "user")?.id ?? null;
  const motion = useChatMotion(
    insets.top + 84,
    keyboardOffset,
    ready,
    messages.some(rowShown),
    lastUserId,
    questionForm.question ? (questionForm.messageId ?? null) : null,
    focusing || opensAtUnread,
    catchingUp,
  );
  const seesLatest = motion.atLatest || (motion.historyVisible && !motion.userScrolled);
  useMarkThreadRead(
    serverId,
    agentId,
    task ? taskId : null,
    isFocused && appActive && seesLatest && !focusing && !opensAtUnread && conversation.data && unreadLine !== null
      ? (latestReadBoundaryMessage(conversation.data.messages)?.id ?? null)
      : null,
    task?.updatedAt ?? null,
  );
  const focusMissing =
    focusing &&
    Boolean(conversation.data) &&
    !seekingOpeningTarget &&
    (focus === null || chatRowIndex(messages, focus) < 0);
  useEffect(() => {
    if (!focusMissing) return;
    setFocusing(false);
    setUnreadOpening("done");
  }, [focusMissing]);
  const shownWithoutFocus = motion.historyVisible && !focusing && !opensAtUnread;
  useEffect(() => {
    if (shownWithoutFocus) setUnreadOpening("done");
  }, [shownWithoutFocus]);
  const closed = task?.state === "closed";
  const canSend = canChat && online && !closed && (!isDraft || enabled);
  const messageDelete = useMessageDelete(serverId, { kind: "agent", agentId, taskId });
  const removeMessage = messageDelete.deleteMessage;
  const forgetOlderMessage = older.forget;
  const deleteTaskMessage = useCallback(
    async (message: ChatBubbleMessage) => {
      await removeMessage?.(message.id);
      forgetOlderMessage(message.id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.agentTaskConversation(queryScope, serverId, taskId) });
    },
    [removeMessage, forgetOlderMessage, queryClient, queryScope, serverId, taskId],
  );
  const deleteMessage = canChat && removeMessage && !isDraft && !closed ? deleteTaskMessage : undefined;
  const replyMessage = canChat && repliesAllowed && !isDraft && !closed ? replyToMessage : undefined;
  const dictation = useComposerDictation({
    enabled: isFocused && canSend,
    focused: isFocused,
    readDraft: () => draft,
    onDraft: setDraft,
  });
  const dictating = dictation.active;
  const composerDictation = useComposerDictationWithSettings(dictation);
  const mentionSkills = useAgentMentionSkills(agentId, serverId, canSend);
  const [skillPickerVersion, setSkillPickerVersion] = useState(0);
  const pullOn = useChatPullPreference((state) => state.enabled);
  const openInfo = useCallback(
    () => router.push({ pathname: "/agent-info/[agentId]", params: { agentId, serverId } }),
    [agentId, serverId],
  );
  const endPull = useChatEndPull({
    motion,
    enabled: pullOn && !selectingMessageId && !attachments.menuOpen && !dictating,
    onOpen: openInfo,
  });
  const showBrowserRequests = online && foregroundVisit && isFocused;
  const keepsComposer = dictating || attachments.menuOpen;
  const secretRequest = showBrowserRequests && !keepsComposer ? taskBrowserRequests.find(asksForSecret) : undefined;
  const secretQuestion =
    !secretRequest && !keepsComposer && questionForm.question?.isSecret && !questionForm.buttonsOnly
      ? questionForm
      : undefined;
  const dark = useColorScheme() === "dark";
  const palette = useMemo(
    () => voicePalette([avatarHeadColor(target.avatarSeed, target.avatarHue, target.avatarColor)], dark),
    [target.avatarSeed, target.avatarHue, target.avatarColor, dark],
  );
  const accent = useMemo(() => voiceAccent(palette), [palette]);

  const tailUserIndex = messages.findLastIndex((row) => row.kind === "message" && row.author === "user");
  const turnShown = Boolean(activity || activeTurnId) || tailUserIndex < messages.length - 1;
  useEffect(() => {
    if (awaitingTurn && turnShown) setAwaitingTurn(false);
  }, [awaitingTurn, turnShown]);
  useEffect(() => {
    if (!awaitingTurn) return;
    const timer = setTimeout(() => setAwaitingTurn(false), AWAIT_TURN_MS);
    return () => clearTimeout(timer);
  }, [awaitingTurn]);

  async function send(value: string): Promise<boolean> {
    const text = value.trim();
    const files = filesAllowed ? attachments.items : [];
    if ((!text && files.length === 0) || !canSend || (sending && (isDraft || files.length > 0))) return false;
    if (answersQuestion && files.length === 0 && questionForm.disabled) return false;
    if (files.length > INPUT_LIMITS.attachments) {
      void haptics.notification("error");
      setSendError(t("mobile.chat.attachment.limit", { limit: INPUT_LIMITS.attachments }));
      return false;
    }
    setDraft("");
    setSendError(null);
    setSelectingMessageId(null);
    Keyboard.dismiss();
    void haptics.impact();
    if (answersQuestion && files.length === 0) {
      return questionForm.answerText(mentionDraft(text).text);
    }
    const withFiles = <R,>(deliver: (attachmentDraftIds: string[]) => Promise<R>) =>
      uploadChatAttachments(files, {
        upload: (file, onProgress) => uploadAttachment(agentId, file, serverId, onProgress),
        discard: (id) => discardAttachment(agentId, id, serverId),
        send: deliver,
      });
    if (isDraft) {
      setSending(true);
      const start = taskStartId(
        serverId,
        agentId,
        text,
        files.map((file) => file.id),
      );
      try {
        const started = await withFiles((attachmentDraftIds) =>
          startAgentTask({ agentId, text, attachmentDraftIds, clientMessageId: start.id }, serverId),
        );
        attachments.clear();
        addStartedTask(queryClient, queryScope, serverId, started);
        router.setParams<"/task/[taskId]">({ taskId: started.id });
      } catch (error) {
        start.failed();
        void haptics.notification("error");
        setDraft((current) => (current.trim() ? current : value));
        setSendError(errorMessage(error, t("mobile.server.threads.error.start")));
        setSending(false);
        return false;
      }
      return true;
    }
    const startsTurn = activeTurnId === null;
    if (startsTurn && ready) motion.beginSend();
    else motion.scrollToLatest();
    setSending(true);
    const submittedReply = replyMessage ? replyTarget : null;
    setReplyTarget(null);
    const message = taskMessageId([
      serverId,
      agentId,
      taskId,
      text,
      files.map((file) => file.id),
      submittedReply?.id ?? null,
    ]);
    try {
      await withFiles((attachmentDraftIds) =>
        sendAgentTaskMessage(
          {
            agentId,
            taskId,
            text,
            attachmentDraftIds,
            clientMessageId: message.id,
            ...(submittedReply ? { replyToMessageId: submittedReply.id } : {}),
          },
          serverId,
        ),
      );
      attachments.clear();
      if (startsTurn) setAwaitingTurn(true);
      return true;
    } catch (error) {
      message.failed();
      motion.cancelSend();
      void haptics.notification("error");
      setDraft((current) => (current.trim() ? current : value));
      if (submittedReply) setReplyTarget((current) => current ?? submittedReply);
      setSendError(errorMessage(error, t("mobile.server.threads.error.send")));
      return false;
    } finally {
      setSending(false);
    }
  }

  const respondToListApproval = useCallback(
    (approval: PendingApproval, decision: ApprovalDecision, scope?: ApprovalScope) =>
      respondToApproval(serverId, { requestId: approval.requestId, decision, ...(scope ? { scope } : {}) }),
    [respondToApproval, serverId],
  );
  const loadWholeListApproval = useCallback(
    (approval: PendingApproval) => readWholeApproval(serverId, approval),
    [readWholeApproval, serverId],
  );
  const branchMessage = useMemo(
    () => (branch ? (message: ChatBubbleMessage) => void branch(message.id) : undefined),
    [branch],
  );
  const setPinned = pins.setPinned;
  const togglePinMessage = useMemo(
    () =>
      pinsEnabled && !isDraft
        ? (message: ChatBubbleMessage, pinned: boolean) => setPinned(taskId, message.id, pinned)
        : undefined,
    [pinsEnabled, isDraft, setPinned, taskId],
  );
  const refetchConversation = conversation.refetch;
  const retryHistory = useCallback(() => void refetchConversation(), [refetchConversation]);
  const listLimit = list.data?.limit ?? 1;
  const taskNotes = useMemo(() => {
    const hold = task ? agentTaskHoldText(task, listLimit, t, compaction?.status === "running") : null;
    return isDraft ? (
      <Typography.Paragraph type="body-xs" align="center" className="px-6 pb-3 text-text-secondary">
        {t("mobile.chat.threads.draftNote", { name: target.name })}
      </Typography.Paragraph>
    ) : task ? (
      <View className="gap-3 pb-3">
        {hold ? (
          <Typography.Paragraph type="body-xs" className="px-1 text-text-secondary">
            {hold}
          </Typography.Paragraph>
        ) : null}
        {task.queuedMessages.length > 0 ? (
          <View className="gap-2">
            <Typography.Paragraph type="body-xs" weight="semibold" className="px-1 text-text-secondary">
              {t("mobile.server.threads.queued")}
            </Typography.Paragraph>
            {task.queuedMessages.map((queued) => (
              <View
                key={queued.deliveryId}
                className="max-w-[92%] self-end rounded-[30px] bg-control/40 px-4 py-3"
                style={{ borderCurve: "circular" }}
              >
                <Typography.Paragraph numberOfLines={3} className="text-text-secondary">
                  {queued.text}
                </Typography.Paragraph>
              </View>
            ))}
          </View>
        ) : null}
        {task.state === "idle" && task.outcome === "failed" ? (
          <View accessibilityRole="alert" className="gap-1 px-1">
            <Typography.Paragraph weight="medium" className="text-danger-text">
              {t("mobile.server.threads.failedTitle")}
            </Typography.Paragraph>
            <Typography.Paragraph type="body-xs" className="text-danger-text">
              {task.error?.trim()
                ? errorMessage(task.error, t("mobile.chat.failure.fallback"))
                : t("mobile.server.threads.failedBody")}
            </Typography.Paragraph>
          </View>
        ) : null}
      </View>
    ) : null;
  }, [isDraft, task, listLimit, t, errorMessage, target.name, compaction?.status]);

  const { menu: threadMenuActions, run: runThreadAction } = threadActions;
  const browserShown = browserAllowed && online && browserViewAvailable;
  const actionsMenu = useMemo(() => {
    if (!task || !canChat) return null;
    const browserAction: MenuAction = { id: BROWSER_ACTION, title: t("mobile.browser.open"), image: "globe" };
    const pinsAction: MenuAction = { id: PINS_ACTION, title: t("mobile.chat.pins.title"), image: "pin" };
    return {
      label: t("mobile.server.threads.actions"),
      actions: [
        ...threadMenuActions(task),
        ...(browserShown ? [browserAction] : []),
        ...(pinsEnabled && !isDraft ? [pinsAction] : []),
      ],
      onPressAction: (id: string) => {
        if (id === BROWSER_ACTION) {
          void haptics.impact("soft");
          router.push({ pathname: "/browser/[agentId]", params: { agentId, serverId } });
          return;
        }
        if (id !== PINS_ACTION) {
          runThreadAction(task, id);
          return;
        }
        void haptics.impact("soft");
        router.push({ pathname: "/pinned-messages", params: { agentId, serverId, taskId } });
      },
    };
  }, [
    task,
    t,
    browserShown,
    pinsEnabled,
    isDraft,
    threadMenuActions,
    runThreadAction,
    agentId,
    serverId,
    taskId,
    canChat,
  ]);

  if (!task && !isDraft) {
    if (list.isError)
      return <TaskLoadFailed error={list.error} retrying={list.isFetching} onRetry={() => void list.refetch()} />;
    if (!enabled || (list.data && !archived.isFetching))
      return <TaskNote note={t(enabled ? "mobile.server.threads.notFound" : "mobile.server.threads.offline")} />;
  }

  return (
    <ThreadDropFrame
      background={background}
      dropEnabled={isFocused && filesAllowed && canSend && !secretRequest && !secretQuestion && !dictating}
      attachments={attachments}
      panel={
        canChat && filesAllowed && attachments.menuAnchor && isFocused ? (
          <ChatAttachmentPanel
            anchor={attachments.menuAnchor}
            appActive={appActive}
            attachments={attachments}
            context={contextMeter}
            fallbackBackground={fieldBackground}
            foreground={foreground}
            keyboardHeight={motion.keyboardHeight}
            keyboardOffset={keyboardOffset}
            liquidGlassAvailable={liquidGlassAvailable}
            onClose={attachments.closeMenu}
            onUseSkill={mentionSkills.length ? () => setSkillPickerVersion((version) => version + 1) : undefined}
            progress={menuProgress}
          />
        ) : null
      }
    >
      <KeyboardGestureArea
        style={{ flex: 1 }}
        textInputNativeID="chat-composer-input"
        interpolator="ios"
        enableSwipeToDismiss
      >
        <ChatHeader
          target={target}
          kicker={target.name}
          title={isDraft ? t("mobile.chat.threads.new") : (task?.title ?? "")}
          threadMenu={threadMenu}
          actionsMenu={actionsMenu}
          fallbackBackground={fieldBackground}
          foreground={foreground}
          liquidGlassAvailable={liquidGlassAvailable}
          topInset={insets.top}
          onBack={leaveTask}
        />
        <ChatMessageList
          bubbleSurface={String(background)}
          pullGesture={endPull.gesture}
          pullShift={endPull.shift}
          agents={serverAgents}
          target={target}
          motion={motion}
          sending={sending}
          awaitingTurn={awaitingTurn}
          keyboardOffset={keyboardOffset}
          canSend={canSend}
          online={online}
          activity={activity}
          historyState={
            ready
              ? "ready"
              : server?.initialConnectionPending
                ? "connecting"
                : !enabled
                  ? "waiting"
                  : conversation.isError
                    ? "error"
                    : "loading"
          }
          catchingUp={catchingUp}
          appActive={appActive}
          activeTurnId={activeTurnId}
          questionForm={questionForm.messageId ? questionForm : undefined}
          activityAccessory={taskNotes}
          approvals={approvals}
          browserRequests={taskBrowserRequests}
          serverName={server?.name ?? ""}
          onRespondApproval={respondToListApproval}
          readsWholeApprovals={wholeApprovals}
          allowsApprovalForRequest={approvalsForRequest}
          onLoadWholeApproval={loadWholeListApproval}
          foreground={foreground}
          messages={listMessages}
          turnSummaries={turnSummaries}
          onOpenTurn={isDraft ? undefined : openTurn}
          messageAliases={NO_ALIASES}
          referenceMessages={NO_MESSAGES}
          hasOlder={older.hasOlder}
          olderCursor={older.olderCursor}
          olderLoading={older.olderLoading}
          olderError={older.olderError}
          onLoadOlder={older.loadOlder}
          onReply={replyMessage}
          onBranch={branchMessage}
          onDeleteMessage={deleteMessage}
          deletesAnyMessage={messageDelete.deletesAny}
          onTogglePin={togglePinMessage}
          pinnedMessageIds={pinnedMessageIds}
          branchPoints={branching.branchPoints}
          branchDivider={branchDivider}
          onOpenBranchSource={openBranchSource}
          unreadLineMessageIds={unreadLineMessageIds}
          focusMessageId={focus ?? (opensAtUnread && unreadLineMessageIds ? unreadLineMessageId : null)}
          focusUnread={focus === null && opensAtUnread}
          onFocusPlaced={clearFocus}
          selectingMessageId={selectingMessageId}
          onSelectText={selectText}
          onDismissSelection={dismissSelection}
          muted={muted}
          showStarter={false}
          topInset={insets.top}
          onRetryHistory={retryHistory}
        />
        <Animated.View
          style={[{ position: "absolute", left: 0, right: 0, bottom: 0 }, motion.composerStyle]}
          pointerEvents="box-none"
          onLayout={motion.onComposerLayout}
        >
          {pullOn ? <ChatEndPullRing pull={endPull} target={target} /> : null}
          {!motion.atBottom && motion.historyVisible && listMessages.length > 0 ? (
            <View className="absolute -top-14 self-center">
              <ChatGlassIconButton
                accessibilityLabel={t("mobile.chat.scrollToLatest")}
                fallbackBackground={fieldBackground}
                liquidGlassAvailable={liquidGlassAvailable}
                onPress={motion.pinToLatest}
              >
                <ArrowDown color={String(foreground)} size={22} />
              </ChatGlassIconButton>
            </View>
          ) : null}
          <View style={{ paddingLeft: insets.left, paddingRight: insets.right }}>
            <ConnectionStatus server={server} />
            <ChatSyncStatus syncing={ready && online && (server?.resuming === true || catchingUp)} />
          </View>
          {showBrowserRequests
            ? taskBrowserRequests
                .filter((request) => !asksForSecret(request))
                .map((request) => (
                  <BrowserTakeoverCard
                    key={`${serverId}:${request.requestId}`}
                    request={request}
                    respondToTakeover={(decision) =>
                      respondToBrowserTakeover(serverId, { requestId: request.requestId, decision })
                    }
                    openBrowser={
                      browserAllowed && browserViewAvailable
                        ? () =>
                            router.push({
                              pathname: "/browser/[agentId]",
                              params: { agentId: request.agentId, serverId, tabId: request.tabId },
                            })
                        : undefined
                    }
                  />
                ))
            : null}
          {sendError ? (
            <Typography.Paragraph
              accessibilityRole="alert"
              className="bg-background py-2 text-danger-text"
              style={{ paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }}
            >
              {sendError}
            </Typography.Paragraph>
          ) : null}
          {closed ? (
            <Typography.Paragraph
              type="body-xs"
              align="center"
              className="pt-2 text-text-secondary"
              style={{
                paddingLeft: insets.left + 24,
                paddingRight: insets.right + 24,
                paddingBottom: Math.max(insets.bottom, 10) + 6,
              }}
            >
              {t("mobile.server.threads.closedNote")}
            </Typography.Paragraph>
          ) : !canChat ? null : secretRequest ? (
            <BrowserSecretComposer
              key={`${serverId}:${secretRequest.requestId}`}
              request={secretRequest}
              respond={(input) => respondToBrowserSecret(serverId, input)}
              bottomInset={insets.bottom}
              liquidGlassAvailable={liquidGlassAvailable}
              fallbackBackground={fieldBackground}
              foreground={foreground}
              muted={muted}
              action={action}
              actionForeground={actionForeground}
            />
          ) : secretQuestion ? (
            <QuestionSecretComposer
              key={`${serverId}:${secretQuestion.messageId}:${secretQuestion.question?.id}`}
              controller={secretQuestion}
              bottomInset={insets.bottom}
              liquidGlassAvailable={liquidGlassAvailable}
              fallbackBackground={fieldBackground}
              foreground={foreground}
              muted={muted}
              action={action}
              actionForeground={actionForeground}
            />
          ) : (
            <ChatComposer
              sendRetryVersion={0}
              replyTarget={replyMessage ? replyTarget : null}
              replyFocusVersion={replyFocusVersion}
              onCancelReply={cancelReply}
              mentionAgents={serverAgents.filter((item) => item.id !== agentId)}
              mentionReferences={mentionReferences}
              mentionSkills={mentionSkills}
              skillPickerVersion={skillPickerVersion}
              action={action}
              actionForeground={actionForeground}
              agentName={target.name}
              placeholder={
                answersQuestion
                  ? t("mobile.chat.question.answerPlaceholder")
                  : isDraft
                    ? t("mobile.chat.threads.draftPlaceholder", { name: target.name })
                    : t(
                        task?.state === "running" || task?.state === "queued"
                          ? "mobile.server.threads.messagePlaceholder"
                          : "mobile.server.threads.continuePlaceholder",
                      )
              }
              bottomInset={insets.bottom}
              disabled={!canSend || (sending && (isDraft || attachments.items.length > 0))}
              attachments={filesAllowed ? attachments : undefined}
              menuOpen={attachments.menuOpen}
              menuProgress={menuProgress}
              draft={draft}
              fallbackBackground={fieldBackground}
              foreground={foreground}
              liquidGlassAvailable={liquidGlassAvailable}
              muted={muted}
              raised={raised}
              onChangeDraft={setDraft}
              onSend={send}
              onStop={task?.state === "running" && !answersQuestion ? () => threadActions.run(task, "stop") : undefined}
              stopping={task ? threadActions.acting(task) : false}
              keyboardProgress={motion.keyboardProgress}
              dictation={composerDictation}
              voiceAccent={accent}
              contextMeter={contextMeter}
            />
          )}
        </Animated.View>
      </KeyboardGestureArea>
    </ThreadDropFrame>
  );
}
