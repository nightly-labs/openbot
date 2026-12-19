import { KeyboardAwareLegendList } from "@legendapp/list/keyboard";
import type { AnchoredEndSpaceConfig } from "@legendapp/list/react-native";
import { avatarHeadColor } from "@openbot/brand/bloub-avatar";
import type { AgentProviderId } from "@openbot/contracts/agent-providers";
import { expandAttachmentReferences } from "@openbot/contracts/attachment-references";
import { expandChatTagReferences } from "@openbot/contracts/chat-tag-references";
import {
  type AgentModelChoice,
  type AttachmentSummary,
  agentProviderName,
  type BrowserTakeoverRequest,
  type TurnRetryOffer,
} from "@openbot/contracts/ipc";
import { markdownInlinePlainText, markdownPlainText } from "@openbot/contracts/markdown-preview-text";
import { type MeetAction, meetLine } from "@openbot/team-client/meet-transcript";
import * as Crypto from "expo-crypto";
import { router, useIsFocused } from "expo-router";
import { Button, Spinner, Typography } from "heroui-native";
import {
  type ComponentProps,
  createContext,
  memo,
  type PropsWithChildren,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewInstance,
  type ViewStyle,
} from "react-native";
import { GestureDetector, type PanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  FadeInDown,
  interpolate,
  Keyframe,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCSSVariable, useUniwind } from "uniwind";
import { BloubAvatarThumbnail } from "@/features/agents/components/bloub-avatar";
import { ChatActivityGroup } from "@/features/chat/components/chat-activity-group";
import { ChatActivityRow, type ChatActivitySpec } from "@/features/chat/components/chat-activity-row";
import { ChatAppSuggestion, ChatMcpSignIn } from "@/features/chat/components/chat-app-suggestion";
import {
  type ApprovalDecision,
  type ApprovalScope,
  ChatApprovalCard,
} from "@/features/chat/components/chat-approval-card";
import {
  type ChatEventActions,
  ChatEventActionsContext,
  CompactionRow,
  NoticeRow,
  SiteEventRow,
  SkillEventRow,
} from "@/features/chat/components/chat-event-rows";
import { ChatExchangeGroup, ChatExchangeMarker } from "@/features/chat/components/chat-exchange-marker";
import { ChatMarkdown, chatMarkdownHasTable, openMessageLink } from "@/features/chat/components/chat-markdown";
import { ChatMemoryChanges } from "@/features/chat/components/chat-memory-changes";
import { ChatPlan } from "@/features/chat/components/chat-plan";
import { ChatQuestionPrompt } from "@/features/chat/components/chat-question-prompt";
import {
  RoutineGroupsContext,
  type RoutineGroupsState,
  RoutineMarkerRow,
  RoutineOpenContext,
  RoutineRunGroupRow,
  routineGroupKind,
} from "@/features/chat/components/chat-routine-marker";
import { ChatSubagents } from "@/features/chat/components/chat-subagents";
import { ChatTurnStepsRow } from "@/features/chat/components/chat-turn-steps-row";
import { useActivityPresence, useHeldActivitySpace } from "@/features/chat/components/use-activity-presence";
import { CHAT_ROW_GAP, type ChatMotion } from "@/features/chat/components/use-chat-motion";
import { useFoldScrollAnchor } from "@/features/chat/components/use-fold-scroll-anchor";
import {
  ArrivalEntrancesContext,
  useArrivalEntrance,
  useMessageArrivals,
} from "@/features/chat/components/use-message-arrivals";
import type { QuestionPromptController } from "@/features/chat/components/use-question-prompt";
import { approvalTitle } from "@/features/chat/model/approval-text";
import { chatListView } from "@/features/chat/model/chat-list-view";
import {
  type ChatBubbleMessage,
  type ChatMarkerGroup,
  type ChatMessage,
  chatRowHolding,
  chatRowIndex,
  firstChatRowOf,
  indexChatMessages,
} from "@/features/chat/model/chat-messages";
import type { TurnStepsSummary } from "@/features/chat/model/turn-thinking";
import { ChatCustomWidgetCard } from "@/features/custom-widgets/components/chat-custom-widget-card";
import { readableOn } from "@/features/onboarding/model/onboarding-colors";
import { MeetModelMenu } from "@/features/servers/components/meet-model-menu";
import { useRemoteChatContent } from "@/features/servers/model/use-remote-chat-content";
import { useAgentAccessLevels } from "@/features/servers/model/use-server-roles";
import { useChatBackdrop } from "@/features/settings/model/chat-backdrop";
import { useChatRowShown, useThinkingDisplayPreference } from "@/features/settings/model/chat-details";
import {
  MEMBER_BUBBLE_SHARE,
  mixColor,
  PLAIN_BUBBLE_SHARE,
  tintedMessageColor,
  useCustomMessageColor,
  useMessageColor,
} from "@/features/settings/model/message-color";
import { useRoutineCollapsePreference } from "@/features/settings/model/routine-collapse";
import { stopReadAloud } from "@/features/voice/model/message-reading";
import { useConnectionAppearance } from "@/features/workspace/components/use-connection-appearance";
import { type MobileAgent, useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { agentActivityMood, type MobileAgentActivity } from "@/features/workspace/model/agent-activity";
import type { PendingApproval } from "@/features/workspace/model/pending-approvals";
import { useColumnWidth } from "@/shared/components/adaptive-split";
import { MenuView } from "@/shared/components/menu-view";
import { LoadFailedView, RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { useMotionPreference, useReducedMotion } from "@/shared/lib/motion";
import { useText } from "@/shared/lib/text";
import { END_X, lineDirectionStyle, MIRROR_IN_RTL } from "@/shared/lib/text-direction";
import { CirclePause, CircleX, CornerUpRight, GitFork, MessageCircleX, TriangleAlert } from "@/shared/ui/icons";
import { type BubbleTone, bubbleTone } from "../model/bubble-tone";
import { preloadChatMarkdown } from "../model/chat-markdown-parser";
import { mentionDraft } from "../model/chat-mentions";
import type { ChatTarget } from "../model/chat-target";
import {
  type MessageFileTarget,
  messageChipFileNames,
  messageFileDirectory,
  messageFileTarget,
  messageLinkFileTargets,
  messageTargetFileName,
} from "../model/message-file-target";
import { messageTime } from "../model/message-time";
import { isOutboxRowId } from "../model/outbox";
import { isStreamingReply } from "../model/reply-reveal";
import { uploadProgressAt } from "../model/upload-progress";
import { ChatAgentNotice } from "./chat-agent-notice";
import { type AttachmentTint, ChatAttachmentView } from "./chat-attachment";
import { useChatBackdropBase } from "./chat-backdrop-layer";
import { ChatSolidSurfaceProvider } from "./chat-bubble-fill";
import { ChatFileActionsContext, type OpenMessageFile, useMessageFileOpener } from "./chat-file-actions";
import { ChatImageGallery } from "./chat-image-gallery";
import { ChatImageGeneration, imageGenerationStatus } from "./chat-image-generation";
import { ChatImageViewerProvider, isStackImage, isViewableImage } from "./chat-image-viewer";
import { ChatMessageActionsButton, ChatMessageReactions, useMessageActions } from "./chat-message-actions";
import { ChatMessageGesture } from "./chat-message-gesture";
import { ChatOutboxStatus, OutboxMessageMenu, type OutboxRowStatus } from "./chat-outbox-status";
import { ChatSelectableText } from "./chat-selectable-text";
import {
  type ChatSwipeGesture,
  ChatSwipeGestureContext,
  type ChatTimeReveal,
  ChatTimeRevealContext,
  ChatTimesMountedContext,
  MESSAGE_TIME_WIDTH,
} from "./chat-swipe-gesture";
import { ChatTagActionsContext, useTaggedTabOpener } from "./chat-tag-actions";
import { CHAT_TEXT_STYLES } from "./chat-text-styles";
import { ChatVideoGeneration } from "./chat-video-generation";
import { HistoryShownContext } from "./use-history-shown";
import { KeptOpenContext } from "./use-kept-open";
import { PreviewListContext } from "./use-list-settled";
import { turnUpdateKey, useProviderSilentMinutes } from "./use-provider-silence";
import { useReplyHaptics } from "./use-reply-haptics";

const TAP_SLOP = 10;
const TAP_DURATION_MS = 400;
const HANDLE_MARGIN = 24;

type ThinkingRow = Extract<ChatMessage, { kind: "thinking" }>;
type MessageRowMessage = Exclude<ChatMessage, ThinkingRow> | ChatMarkerGroup;
type VisibleMessage = MessageRowMessage | ThinkingRow;
const ROW_STYLE = { paddingBottom: CHAT_ROW_GAP };
const LIST_PADDING = 16;
const ANCHOR_SHOWN_SHARE = 0.25;
const USER_BUBBLE_WIDTH = 0.92;
const AGENT_CHART_WIDTH = 0.92;
const ACTIVITY_LINE_CHARACTERS = 400;

function activityLine(text: string): string {
  const characters = Array.from(
    text
      .slice(0, ACTIVITY_LINE_CHARACTERS * 4)
      .replace(/\s+/gu, " ")
      .trim(),
  );
  const cut = characters.length > ACTIVITY_LINE_CHARACTERS || text.length > ACTIVITY_LINE_CHARACTERS * 4;
  if (!cut) return characters.join("");
  const kept = characters.slice(0, ACTIVITY_LINE_CHARACTERS);
  if (/^[\uD800-\uDBFF]$/u.test(kept.at(-1) ?? "")) kept.pop();
  return `${kept.join("").trimEnd()}…`;
}

function rowKey(message: VisibleMessage): string {
  return message.id;
}
function rowType(message: VisibleMessage, routineGroups: RoutineGroupsState): string {
  if (message.kind === "message") return message.author;
  if (message.kind === "routine-run-group") return routineGroupKind(routineGroups, message);
  return message.kind;
}
const ESTIMATED_ROW_SIZE = 150;

function estimatedRowSize(rows: VisibleMessage[], width: number, height: number) {
  const recent = rows.slice(-8);
  const { fontSize, lineHeight } = CHAT_TEXT_STYLES.body;
  const charactersPerLine = Math.max(1, Math.floor((width - 2 * LIST_PADDING - 32) / (fontSize / 2)));
  let total = 0;
  for (const row of recent) {
    total +=
      row.kind === "message"
        ? Math.min(height * 2, CHAT_ROW_GAP + 24 + lineHeight * Math.ceil(row.body.length / charactersPerLine))
        : ESTIMATED_ROW_SIZE;
  }
  return recent.length
    ? Math.max(ESTIMATED_ROW_SIZE, Math.min(height / 2, Math.round(total / recent.length)))
    : ESTIMATED_ROW_SIZE;
}

const DRAW_SCREENS = 1;
const PRELOAD_ROWS = 16;
const PRELOAD_CHARACTERS = 6000;

function useNearbyMarkdown(
  rows: VisibleMessage[],
  listRows: VisibleMessage[],
  enabled: boolean,
  listRef: ChatMotion["listRef"],
) {
  const latestRows = useLatest(rows);
  useEffect(() => {
    if (!enabled) return;
    const list = listRef.current;
    if (!list) return;
    let idle: number | undefined;
    const prepare = () => {
      if (idle !== undefined) cancelIdleCallback(idle);
      const { start, end } = list.getState();
      let step = 0;
      const next = () => {
        while (step < PRELOAD_ROWS * 2) {
          const distance = Math.floor(step / 2) + 1;
          const index = step % 2 === 0 ? start - distance : end + distance;
          const row = latestRows.current[index];
          step += 1;
          if (
            row?.kind !== "message" ||
            row.id !== listRows[index]?.id ||
            row.status !== "completed" ||
            row.body.length > PRELOAD_CHARACTERS
          )
            continue;
          if (!preloadChatMarkdown(row.body)) continue;
          idle = requestIdleCallback(next);
          return;
        }
        idle = undefined;
      };
      idle = requestIdleCallback(next);
    };
    if (Math.abs(list.getState().scrollVelocity) < ADAPTIVE_RENDER.enterVelocity) prepare();
    const stop = list.getState().listen("adaptiveRender", (mode) => {
      if (mode === "light") {
        if (idle !== undefined) cancelIdleCallback(idle);
        idle = undefined;
      } else prepare();
    });
    return () => {
      stop();
      if (idle !== undefined) cancelIdleCallback(idle);
    };
  }, [latestRows, listRows, enabled, listRef]);
}

const OPENING_DRAW_SCREENS = 0.1;
const ADAPTIVE_RENDER = { enterVelocity: 1.5, exitVelocity: 0.5 };
const FOLLOW_END = { animated: false, on: { dataChange: true, itemLayout: true, footerLayout: true, layout: true } };

const USER_MESSAGE_ENTRANCE = FadeInDown.duration(240)
  .easing(Easing.bezier(0.23, 1, 0.32, 1))
  .withInitialValues({ opacity: 0, transform: [{ translateY: 12 }] })
  .reduceMotion(ReduceMotion.System);
const PROGRESS_UPDATE_ENTRANCE = FadeIn.duration(220)
  .easing(Easing.bezier(0.23, 1, 0.32, 1))
  .reduceMotion(ReduceMotion.System);
const REPLY_APPEAR = { duration: 220, easing: Easing.bezier(0.23, 1, 0.32, 1), reduceMotion: ReduceMotion.Never };
const BUBBLE_CORNER = { borderCurve: "circular", borderRadius: 22 } as const;

function ChatBubble({
  children,
  agent,
  collapsed = false,
  className,
  style,
  fill,
}: PropsWithChildren<{
  agent: boolean;
  fill: string | undefined;
  collapsed?: boolean;
  className: string;
  style: ComponentProps<typeof Animated.View>["style"];
}>) {
  const shown = useSharedValue(collapsed ? 0 : 1);
  useLayoutEffect(() => {
    shown.set(collapsed ? 0 : withTiming(1, REPLY_APPEAR));
  }, [collapsed, shown]);
  const background = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return (
    <Animated.View className={className} style={[style, BUBBLE_CORNER]}>
      {agent ? (
        <Animated.View
          pointerEvents="none"
          className={fill ? undefined : "bg-control/60"}
          style={[BUBBLE_CORNER, StyleSheet.absoluteFill, fill ? { backgroundColor: fill } : null, background]}
        />
      ) : null}
      {children}
    </Animated.View>
  );
}

interface ChatMessageListProps {
  target: ChatTarget;
  bubbleSurface: string;
  swipeGesture?: ChatSwipeGesture;
  pullShift?: SharedValue<number>;
  pullGesture?: PanGesture;
  accessibilityHidden?: boolean;
  activity?: MobileAgentActivity;
  activities?: MobileAgentActivity[];
  agents: MobileAgent[];
  motion: ChatMotion;
  sending: boolean;
  awaitingTurn: boolean;
  keyboardOffset: number;
  canSend: boolean;
  online: boolean;
  appActive: boolean;
  activeTurnId: string | null;
  turnSummaries?: ReadonlyMap<string, TurnStepsSummary>;
  onOpenTurn?: (turnId: string) => void;
  onOpenSubagents?: (messageId: string) => void;
  onOpenMemoryChanges?: (messageId: string) => void;
  onKeepWorking?: () => void;
  questionForm?: QuestionPromptController;
  onSelectQuestion?: (messageId: string) => void;
  selectableQuestionIds?: ReadonlySet<string>;
  activityAccessory?: ReactNode;
  approvals?: readonly PendingApproval[];
  browserRequests?: readonly BrowserTakeoverRequest[];
  serverName?: string;
  onRespondApproval?: (approval: PendingApproval, decision: ApprovalDecision, scope?: ApprovalScope) => Promise<void>;
  allowsApprovalForRequest?: boolean;
  readsWholeApprovals?: boolean;
  onLoadWholeApproval?: (approval: PendingApproval) => Promise<void>;
  foreground: ViewStyle["backgroundColor"];
  historyState: "ready" | "connecting" | "waiting" | "loading" | "error";
  catchingUp?: boolean;
  messages: ChatMessage[];
  messageAliases: ReadonlyMap<string, string>;
  referenceMessages: ChatMessage[];
  hasOlder: boolean;
  olderCursor: string | number | null;
  olderLoading: boolean;
  olderError: boolean;
  onLoadOlder: () => void;
  muted: ViewStyle["backgroundColor"];
  showStarter: boolean;
  topInset: number;
  onRetryHistory: () => void;
  onReply?: (message: ChatBubbleMessage) => void;
  onBranch?: (message: ChatBubbleMessage) => void;
  onDeleteMessage?: (message: ChatBubbleMessage) => Promise<void>;
  deletesAnyMessage?: boolean;
  onMarkUnread?: (message: ChatBubbleMessage) => void;
  markUnreadMessageIds?: ReadonlySet<string>;
  onTogglePin?: (message: ChatBubbleMessage, pinned: boolean) => Promise<void>;
  pinnedMessageIds?: ReadonlySet<string>;
  unreadLineMessageIds?: ReadonlySet<string> | null;
  sendChannels?: readonly { id: string; name: string }[];
  onSendToChannel?: (message: ChatBubbleMessage, channelId: string) => void;
  branchPoints?: ReadonlySet<string>;
  branchDivider?: { afterId: string; label: string | null } | null;
  onOpenBranchSource?: () => void;
  onReact?: (message: ChatBubbleMessage, emoji: string | null) => Promise<void>;
  selectingMessageId?: string | null;
  onSelectText?: (message: ChatBubbleMessage) => void;
  onSelectionChange?: (selected: string) => void;
  onDismissSelection?: () => void;
  upload?: {
    messageId: string;
    completed: number;
    current: number;
    cancelling: boolean;
    cancel: () => void;
  } | null;
  outboxStatuses?: ReadonlyMap<string, OutboxRowStatus>;
  focusMessageId?: string | null;
  focusUnread?: boolean;
  onFocusPlaced?: () => void;
}

type ChatUpload = NonNullable<ChatMessageListProps["upload"]>;

interface MessageRowShared {
  agents: MobileAgent[];
  agentsById: ReadonlyMap<string, MobileAgent>;
  serverId: string;
  remoteContent: boolean;
  muted: ViewStyle["backgroundColor"];
  themeMuted: string;
  foreground: ViewStyle["backgroundColor"];
  userForeground: string;
  userBubbleStyle: ComponentProps<typeof Animated.View>["style"] | undefined;
  attachmentTint: AttachmentTint | undefined;
  bubbleTone: BubbleTone | undefined;
  plainBubbleFill: string | undefined;
  solidBubbleSurface: string | undefined;
  firstMessageStyle: ComponentProps<typeof Animated.View>["style"];
  screenReaderEnabled: boolean;
  replySession: { progress: Map<string, number>; revealed: Set<string> };
  markRevealed: (id: string) => void;
  replyHaptics: ReturnType<typeof useReplyHaptics>;
  canReply: boolean;
  canReact: boolean;
  canDelete: boolean;
  deletesAny: boolean;
  canMarkUnread: boolean;
  canPin: boolean;
  sendChannels: readonly { id: string; name: string }[];
  canSelectText: boolean;
  canSelectQuestion: boolean;
  selectableQuestionIds: ReadonlySet<string> | undefined;
  listWidth: number;
  fileAgentId: string | undefined;
  turnAttachments: (turnId: string, speakerId: string | undefined) => AttachmentSummary[];
  chatAttachments: () => AttachmentSummary[];
  openSubagents: ((messageId: string) => void) | undefined;
  openMemoryChanges: ((messageId: string) => void) | undefined;
  keepWorking: (() => void) | undefined;
  openFile: (
    file: MessageFileTarget,
    written: MessageFileTarget | null,
    attachment: AttachmentSummary | undefined,
    missingFileAttachment: AttachmentSummary | undefined,
  ) => Promise<void>;
  actions: {
    reply: (message: ChatBubbleMessage) => void;
    branch: (message: ChatBubbleMessage) => void;
    selectQuestion: (messageId: string) => void;
    react: (message: ChatBubbleMessage, emoji: string | null) => Promise<void>;
    delete: (message: ChatBubbleMessage) => Promise<void>;
    markUnread: (message: ChatBubbleMessage) => void;
    togglePin: (message: ChatBubbleMessage, pinned: boolean) => Promise<void>;
    marksUnread: (message: ChatBubbleMessage) => boolean;
    sendToChannel: (message: ChatBubbleMessage, channelId: string) => void;
    selectText: (message: ChatBubbleMessage) => void;
    selectionChange: (selected: string) => void;
    selectionArea: (view: ViewInstance | null) => void;
  };
}

function ContextResetMarkerRow({ muted }: { muted: ViewStyle["backgroundColor"] }) {
  const { t } = useText();
  return (
    <View accessible className="flex-row items-center gap-3 py-2">
      <View className="h-px flex-1" style={{ backgroundColor: muted, opacity: 0.35 }} />
      <Typography.Paragraph type="body-sm" style={{ color: muted }}>
        {t("mobile.chat.contextReset")}
      </Typography.Paragraph>
      <View className="h-px flex-1" style={{ backgroundColor: muted, opacity: 0.35 }} />
    </View>
  );
}

const LINE_EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const UNREAD_BADGE_IN = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.9 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: LINE_EASE_OUT },
})
  .duration(200)
  .reduceMotion(ReduceMotion.System);
const UNREAD_LINE_IN = new Keyframe({
  0: { opacity: 0, transform: [{ scaleX: 0 }] },
  100: { opacity: 1, transform: [{ scaleX: 1 }], easing: LINE_EASE_OUT },
})
  .duration(340)
  .delay(60)
  .reduceMotion(ReduceMotion.System);
const LINE_BEFORE_ORIGIN = END_X === 1 ? "100% 50%" : "0% 50%";
const LINE_AFTER_ORIGIN = END_X === 1 ? "0% 50%" : "100% 50%";

function UnreadLineRow({
  rowId,
  color,
  animated,
}: {
  rowId: string;
  color: string | undefined;
  animated: Set<string>;
}) {
  const { t } = useText();
  const [arrives] = useState(() => !animated.has(rowId));
  useEffect(() => {
    animated.add(rowId);
  }, [animated, rowId]);
  const line = color ? { backgroundColor: color } : undefined;
  return (
    <View
      accessible
      accessibilityLabel={t("mobile.chat.unread.lineLabel")}
      className="flex-row items-center gap-2 pt-1 pb-3"
    >
      <Animated.View
        entering={arrives ? UNREAD_LINE_IN : undefined}
        className="h-px flex-1 bg-accent"
        style={[{ transformOrigin: LINE_BEFORE_ORIGIN }, line]}
      />
      <Animated.View entering={arrives ? UNREAD_BADGE_IN : undefined}>
        <Typography.Paragraph
          type="body-xs"
          className="font-semibold text-accent"
          style={color ? { color } : undefined}
        >
          {t("mobile.chat.unread.line")}
        </Typography.Paragraph>
      </Animated.View>
      <Animated.View
        entering={arrives ? UNREAD_LINE_IN : undefined}
        className="h-px flex-1 bg-accent"
        style={[{ transformOrigin: LINE_AFTER_ORIGIN }, line]}
      />
    </View>
  );
}

function BranchDividerRow({
  label,
  onOpen,
  muted,
}: {
  label: string | null;
  onOpen: (() => void) | undefined;
  muted: ViewStyle["backgroundColor"];
}) {
  const { t } = useText();
  const text =
    label === null
      ? t("mobile.chat.threads.branchedFromDeleted")
      : t("mobile.chat.threads.branchedFrom", { title: label });
  const content = (
    <>
      <View className="h-px flex-1" style={{ backgroundColor: muted, opacity: 0.35 }} />
      <GitFork size={14} color={String(muted)} />
      <Typography.Paragraph type="body-sm" numberOfLines={1} className="shrink" style={{ color: muted }}>
        {text}
      </Typography.Paragraph>
      <View className="h-px flex-1" style={{ backgroundColor: muted, opacity: 0.35 }} />
    </>
  );
  if (label === null || !onOpen)
    return (
      <View accessible accessibilityLabel={text} className="flex-row items-center gap-2 pt-4 pb-2">
        {content}
      </View>
    );
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={text}
      onPress={() => {
        void haptics.selection();
        onOpen();
      }}
      className="flex-row items-center gap-2 pt-4 pb-2"
      style={({ pressed }) => (pressed ? { opacity: 0.6 } : undefined)}
    >
      {content}
    </Pressable>
  );
}

function playbackEligible(message: VisibleMessage) {
  return (
    message.kind === "message" &&
    message.author === "agent" &&
    (message.streaming || message.status === "completed") &&
    !message.superseded &&
    !message.progress &&
    (!message.speaker || message.speaker.kind === "agent")
  );
}

function isBareReply(message: VisibleMessage): boolean {
  return (
    message.kind === "message" &&
    message.author === "agent" &&
    !message.speaker &&
    !message.sender &&
    !message.replyToMessageId &&
    !message.attachments?.length &&
    !message.imageGeneration &&
    !message.videoGeneration
  );
}

function awaitingFirstWord(
  message: VisibleMessage,
  playing: boolean,
  revealed: boolean,
  progress: ReadonlyMap<string, number>,
) {
  return (
    playing &&
    !revealed &&
    message.kind === "message" &&
    playbackEligible(message) &&
    (progress.get(message.id) ?? 0) === 0 &&
    message.body.trim().length > 0
  );
}

function ProactivitySetting({ serverId }: { serverId: string }) {
  const { t } = useText();
  const supported = useMobileWorkspaceSelector((workspace) => workspace.canUseFollowUps(serverId));
  if (!supported) return null;
  return (
    <Button size="sm" variant="secondary" className="self-start" onPress={() => router.push("/settings/proactivity")}>
      <Button.Label>{t("followUps.title")}</Button.Label>
    </Button>
  );
}

const MessageRow = memo(function MessageRow({
  message,
  isFirstUser,
  source,
  questionForm,
  upload,
  outbox,
  selecting = false,
  arriving,
  animate,
  playing,
  playbackResumes,
  playbackPaused,
  revealed,
  pinned,
  branchable,
  canAnswer,
  shared,
}: {
  message: MessageRowMessage;
  isFirstUser: boolean;
  arriving: boolean;
  animate: boolean;
  playing: boolean;
  playbackResumes: boolean;
  playbackPaused: boolean;
  revealed: boolean;
  pinned: boolean;
  branchable: boolean;
  canAnswer: boolean;
  source?: ChatMessage;
  questionForm?: QuestionPromptController;
  upload?: ChatUpload;
  outbox?: OutboxRowStatus;
  selecting?: boolean;
  shared: MessageRowShared;
}) {
  const { t } = useText();
  const [selectionHeight, setSelectionHeight] = useState(0);
  const waiting = awaitingFirstWord(message, playing, revealed, shared.replySession.progress);
  const entrance = useArrivalEntrance(message.id, arriving);
  const bubble = message.kind === "message" && !outbox && !message.streaming && !waiting ? message : null;
  const selectable = Boolean(bubble?.body.trim()) && shared.canSelectText;
  const messageActions = useMessageActions(
    bubble?.progress
      ? // A progress update is a step of its turn, as on desktop: no reply, reaction or delete.
        {
          messageId: bubble.id,
          copyText: () => messageCopyText(bubble),
          createdAt: bubble.createdAt,
          onSelectText: selectable ? () => shared.actions.selectText(bubble) : undefined,
          readAloudId: bubble.id,
        }
      : bubble
        ? {
            messageId: bubble.id,
            copyText: () => messageCopyText(bubble),
            createdAt: bubble.createdAt,
            reactions: bubble.reactions,
            onReact: shared.canReact ? (emoji) => shared.actions.react(bubble, emoji) : undefined,
            onReply: shared.canReply ? () => shared.actions.reply(bubble) : undefined,
            onBranch: branchable ? () => shared.actions.branch(bubble) : undefined,
            onSelectText: selectable ? () => shared.actions.selectText(bubble) : undefined,
            onDelete:
              shared.canDelete && (shared.deletesAny || bubble.mine) ? () => shared.actions.delete(bubble) : undefined,
            onMarkUnread:
              shared.canMarkUnread && bubble.author === "agent" && shared.actions.marksUnread(bubble)
                ? () => shared.actions.markUnread(bubble)
                : undefined,
            pinned,
            onTogglePin: shared.canPin ? () => shared.actions.togglePin(bubble, !pinned) : undefined,
            sendToChannel:
              shared.sendChannels.length > 0 && bubble.body.trim()
                ? {
                    channels: shared.sendChannels,
                    onSend: (channelId) => shared.actions.sendToChannel(bubble, channelId),
                  }
                : undefined,
            readAloudId: bubble.author === "agent" ? bubble.id : undefined,
            files: bubble.attachments?.length
              ? { serverId: shared.serverId, attachments: bubble.attachments }
              : undefined,
          }
        : null,
  );
  const {
    agents,
    agentsById,
    serverId,
    muted,
    themeMuted,
    foreground,
    userForeground,
    userBubbleStyle,
    plainBubbleFill,
    solidBubbleSurface,
    firstMessageStyle,
    replySession,
    markRevealed,
    replyHaptics,
    actions,
  } = shared;
  const eligible = playbackEligible(message);
  const enabled = eligible && playing;
  const complete = message.kind === "message" && message.status === "completed";
  const playback = useMemo(
    () =>
      eligible
        ? {
            id: message.id,
            complete,
            progress: replySession.progress,
            enabled,
            active: playbackResumes,
            paused: playbackPaused,
            revealed,
            onWord: (word: string, index: number) => {
              markRevealed(message.id);
              replyHaptics.onWord(word, index);
            },
            onFlush: () => {
              markRevealed(message.id);
              replyHaptics.onFlush();
            },
            onComplete: replyHaptics.onComplete,
          }
        : undefined,
    [
      eligible,
      message.id,
      complete,
      replySession.progress,
      enabled,
      playbackResumes,
      playbackPaused,
      revealed,
      markRevealed,
      replyHaptics,
    ],
  );
  const speaker = message.kind === "message" && message.speaker ? agentsById.get(message.speaker.id) : undefined;
  const fileAgentId = message.kind !== "message" ? undefined : message.speaker ? speaker?.id : shared.fileAgentId;
  const fileBody = message.kind === "message" ? message.body : "";
  const finishedBody = message.kind !== "message" || !isStreamingReply(message);
  const looseTables = message.kind === "message";
  const tableOutside = useMemo(
    () => chatMarkdownHasTable(fileBody, finishedBody, looseTables),
    [fileBody, finishedBody, looseTables],
  );
  const openFile = shared.openFile;
  const turnAttachments = shared.turnAttachments;
  const chatAttachments = shared.chatAttachments;
  const agentMessage = message.kind === "message" && message.author === "agent" ? message : undefined;
  const fileAttachments = agentMessage?.attachments;
  const fileTurnId = agentMessage?.turnId;
  const fileSpeakerId = agentMessage?.speaker?.id;
  const bodyDirectory = useMemo(() => messageFileDirectory(fileBody), [fileBody]);
  const directoryPath = bodyDirectory?.path;
  const directoryKind = bodyDirectory?.kind;
  const openMessageFile = useMemo<OpenMessageFile>(() => {
    const directory = directoryPath && directoryKind ? { path: directoryPath, kind: directoryKind } : null;
    const turnAttachmentNamed = (name: string) =>
      fileTurnId ? onlyAttachmentNamed(turnAttachments(fileTurnId, fileSpeakerId), name) : undefined;
    const attachmentOf = (file: MessageFileTarget) => {
      const name = messageTargetFileName(file);
      return fileAttachments?.find((attachment) => attachment.name === name) ?? turnAttachmentNamed(name);
    };
    const chatAttachmentOf = (file: MessageFileTarget) =>
      onlyAttachmentNamed(chatAttachments(), messageTargetFileName(file));
    const shownInMessage = (file: MessageFileTarget | null) =>
      file !== null && fileAttachments?.some((attachment) => attachment.name === messageTargetFileName(file)) === true;
    const link = (href: string) => {
      const target = messageLinkFileTargets(href, fileAgentId);
      if (!target) return null;
      return () =>
        void openFile(
          target.file,
          target.written,
          (target.written && attachmentOf(target.written)) || attachmentOf(target.file),
          (target.written && chatAttachmentOf(target.written)) || chatAttachmentOf(target.file),
        );
    };
    return {
      code: (text) => {
        const target = messageFileTarget(text, directory, fileAgentId);
        return target
          ? () => void openFile(target.file, target.written, attachmentOf(target.file), chatAttachmentOf(target.file))
          : null;
      },
      link,
      image: (href) => {
        const target = messageLinkFileTargets(href, fileAgentId);
        if (!target || shownInMessage(target.file) || shownInMessage(target.written)) return null;
        return link(href);
      },
    };
  }, [
    directoryPath,
    directoryKind,
    fileAgentId,
    fileAttachments,
    fileTurnId,
    fileSpeakerId,
    turnAttachments,
    chatAttachments,
    openFile,
  ]);
  const memberColor =
    message.kind === "message" && message.sender ? avatarHeadColor(message.sender.id, null) : undefined;
  const tone =
    message.kind === "message" && message.author === "user" && userBubbleStyle && !memberColor
      ? shared.bubbleTone
      : undefined;
  const textColor = tone ? userForeground : foreground;
  const chipFiles = useMemo(
    () =>
      message.kind === "message" && message.author === "agent" && finishedBody && message.attachments?.length
        ? messageChipFileNames(fileBody, fileAgentId)
        : null,
    [message, finishedBody, fileBody, fileAgentId],
  );
  const files =
    message.kind === "message"
      ? (
          (message.imageGeneration || message.videoGeneration ? message.attachments?.slice(1) : message.attachments) ??
          []
        ).filter((attachment) => !chipFiles?.has(attachment.name))
      : [];
  const gallery = message.kind === "message" ? files.filter(isStackImage) : [];
  const fileUpload = (attachment: AttachmentSummary) =>
    upload ? uploadProgressAt(files.indexOf(attachment), upload.completed, upload.current) : undefined;
  const markdownProps = {
    agents,
    body: fileBody,
    finished: finishedBody,
    selectable: message.kind === "message" && message.author === "user" && !bubble,
    color: textColor,
    tone,
    playback,
    animationEnabled: animate,
    align: message.kind === "message" && message.author === "user" ? ("end" as const) : ("start" as const),
    literalWordStars: message.kind === "message" && message.author === "user",
    looseTables,
    remoteContent: shared.remoteContent,
  };
  const bubbleFor = useCallback(
    (children: ReactNode, key?: string) =>
      message.kind === "message" ? (
        <ChatBubble
          key={key}
          agent={message.author === "agent"}
          fill={plainBubbleFill}
          collapsed={waiting}
          className={
            message.author === "user"
              ? `max-w-full self-end px-4 py-3 ${userBubbleStyle || memberColor || plainBubbleFill ? "" : "bg-control/60"}`
              : `max-w-full self-start ${waiting ? "" : "px-4 py-3"}`
          }
          style={[
            { borderCurve: "circular", overflow: "hidden" },
            message.author === "user" && message.attachments?.length
              ? { maxWidth: shared.listWidth * USER_BUBBLE_WIDTH }
              : undefined,
            message.author === "user"
              ? memberColor
                ? {
                    backgroundColor:
                      (solidBubbleSurface && mixColor(solidBubbleSurface, memberColor, MEMBER_BUBBLE_SHARE)) ||
                      `${memberColor}38`,
                  }
                : (userBubbleStyle ?? (plainBubbleFill ? { backgroundColor: plainBubbleFill } : undefined))
              : undefined,
          ]}
        >
          {children}
        </ChatBubble>
      ) : null,
    [message, waiting, shared.listWidth, userBubbleStyle, memberColor, plainBubbleFill, solidBubbleSurface],
  );
  const sentTable = useCallback(
    (table: ReactNode, key: string) => (
      <View key={key} className="self-end" style={{ width: shared.listWidth * USER_BUBBLE_WIDTH }}>
        {table}
      </View>
    ),
    [shared.listWidth],
  );
  const tableOnColor = useCallback(
    (card: ReactNode) => (
      <Animated.View style={[{ borderRadius: 16, borderCurve: "continuous", overflow: "hidden" }, userBubbleStyle]}>
        {card}
      </Animated.View>
    ),
    [userBubbleStyle],
  );
  const rendered =
    message.kind === "routine" ? (
      <RoutineMarkerRow key={message.id} message={message} />
    ) : message.kind === "routine-run-group" ? (
      <RoutineRunGroupRow key={message.id} group={message} />
    ) : message.kind === "context-reset" ? (
      <ContextResetMarkerRow key={message.id} muted={muted} />
    ) : message.kind === "meet" ? (
      <MeetCallRow key={message.id} call={message.call} agentId={shared.fileAgentId} serverId={serverId} />
    ) : message.kind === "no-answer" ? (
      <NoAnswerNotice key={message.id} text={message.text} />
    ) : message.kind === "plan-stopped" ? (
      <PlanStoppedNotice
        key={message.id}
        text={message.text}
        onKeepWorking={canAnswer ? shared.keepWorking : undefined}
      />
    ) : message.kind === "app-suggestion" ? (
      <ChatAppSuggestion key={message.id} serverId={serverId} messageId={message.id} appId={message.appId} />
    ) : message.kind === "proactivity-setting" ? (
      <ProactivitySetting key={message.id} serverId={serverId} />
    ) : message.kind === "mcp-sign-in" ? (
      <ChatMcpSignIn key={message.id} serverId={serverId} messageId={message.id} mcpServerId={message.mcpServerId} />
    ) : message.kind === "custom-widget" ? (
      <ChatCustomWidgetCard
        key={message.id}
        serverId={serverId}
        widgetId={message.widgetId}
        action={message.action}
        name={message.name}
      />
    ) : message.kind === "skill" ? (
      <SkillEventRow key={message.id} message={message} />
    ) : message.kind === "site" ? (
      <SiteEventRow key={message.id} message={message} />
    ) : message.kind === "notice" ? (
      <NoticeRow key={message.id} message={message} />
    ) : message.kind === "compaction" ? (
      <CompactionRow key={message.id} message={message} />
    ) : message.kind === "activity-group" ? (
      <ChatActivityGroup key={message.id} group={message} agents={agents} agentsById={agentsById} />
    ) : message.kind === "exchange-group" ? (
      <ChatExchangeGroup key={message.id} group={message} agents={agents} agentsById={agentsById} />
    ) : message.kind === "exchange" || message.kind === "channel-routing" ? (
      <ChatExchangeMarker key={message.id} message={message} agents={agents} agentsById={agentsById} />
    ) : message.kind === "plan" ? (
      <ChatPlan key={message.id} message={message} />
    ) : message.kind === "subagents" ? (
      <ChatSubagents key={message.id} message={message} onOpen={shared.openSubagents} />
    ) : message.kind === "memory-changes" ? (
      <ChatMemoryChanges key={message.id} message={message} onOpen={shared.openMemoryChanges} />
    ) : message.kind === "question" ? (
      <ChatQuestionPrompt
        key={message.id}
        serverId={serverId}
        prompt={message.prompt}
        uiBlock={message.uiBlock}
        controller={questionForm}
        canSend={canAnswer}
        onActivate={
          shared.canSelectQuestion && (shared.selectableQuestionIds?.has(message.id) ?? true)
            ? () => actions.selectQuestion(message.id)
            : undefined
        }
      />
    ) : (
      <Animated.View
        key={message.id}
        entering={
          entrance && !isFirstUser
            ? message.author === "user"
              ? USER_MESSAGE_ENTRANCE
              : message.progress && playing
                ? PROGRESS_UPDATE_ENTRANCE
                : undefined
            : undefined
        }
        className={
          message.author === "user" ? "max-w-full items-end self-end gap-2" : "max-w-full items-start self-start gap-2"
        }
        style={[{ borderCurve: "circular" }, isFirstUser ? firstMessageStyle : undefined]}
      >
        {memberColor && message.sender ? (
          <Typography.Paragraph type="body-xs" className="shrink px-1" numberOfLines={1} style={{ color: memberColor }}>
            {message.sender.name.trim() || t("mobile.chat.speaker.memberFallback")}
          </Typography.Paragraph>
        ) : null}
        {message.speaker && message.author !== "user" ? (
          <View className="flex-row items-center gap-1 px-1">
            {message.speaker.kind === "agent" ? (
              <BloubAvatarThumbnail
                agentId={speaker?.id}
                serverId={speaker?.serverId}
                seed={speaker?.avatarSeed ?? message.speaker.id}
                hue={speaker?.avatarHue ?? null}
                color={speaker?.avatarColor ?? null}
                size={20}
              />
            ) : null}
            <Typography.Paragraph type="body-xs" className="shrink text-muted" numberOfLines={1}>
              {message.superseded
                ? t("mobile.chat.speaker.superseded", { name: message.speaker.name })
                : message.speaker.name}
            </Typography.Paragraph>
          </View>
        ) : null}
        {message.imageGeneration ? (
          <ChatImageGeneration
            generation={message.imageGeneration}
            status={imageGenerationStatus(message.streaming, message.status)}
            attachment={message.attachments?.[0]}
            serverId={serverId}
          />
        ) : null}
        {message.videoGeneration ? (
          <ChatVideoGeneration
            generation={message.videoGeneration}
            status={imageGenerationStatus(message.streaming, message.status)}
            attachment={message.attachments?.[0]}
            serverId={serverId}
          />
        ) : null}
        {gallery.length > 1 ? (
          <ChatImageGallery
            attachments={gallery}
            uploads={upload ? gallery.map(fileUpload) : undefined}
            serverId={serverId}
            alignment={message.author === "user" ? "right" : "left"}
          />
        ) : null}
        {(gallery.length > 1 ? files.filter((attachment) => !isStackImage(attachment)) : files).map((attachment) => (
          <ChatAttachmentView
            key={attachment.id}
            attachment={attachment}
            serverId={serverId}
            alignment={message.author === "user" ? "right" : "left"}
            upload={fileUpload(attachment)}
            tint={shared.attachmentTint}
            visual={message.visual}
          />
        ))}
        {upload && upload.completed < (message.attachments?.length ?? 0) ? (
          <Button variant="ghost" size="sm" className="self-end" isDisabled={upload.cancelling} onPress={upload.cancel}>
            <Button.Label>
              {upload.cancelling
                ? t("mobile.chat.upload.cancelling")
                : t("mobile.chat.upload.cancel", {
                    completed: upload.completed,
                    total: message.attachments?.length ?? 0,
                  })}
            </Button.Label>
          </Button>
        ) : null}
        {message.body.trim() ? (
          tableOutside && !selecting ? (
            <ChatFileActionsContext value={openMessageFile}>
              <ChatMarkdown
                {...markdownProps}
                renderText={bubbleFor}
                renderTable={message.kind === "message" && message.author === "user" ? sentTable : undefined}
                tableFrame={tone ? tableOnColor : undefined}
                chartWidth={
                  message.kind === "message" && message.author === "user"
                    ? undefined
                    : shared.listWidth * AGENT_CHART_WIDTH
                }
              />
            </ChatFileActionsContext>
          ) : (
            bubbleFor(
              <View style={selecting ? { minHeight: selectionHeight } : undefined}>
                <View
                  style={selecting ? { opacity: 0 } : undefined}
                  accessibilityElementsHidden={selecting}
                  importantForAccessibility={selecting ? "no-hide-descendants" : "auto"}
                >
                  <ChatFileActionsContext value={openMessageFile}>
                    <ChatMarkdown {...markdownProps} />
                  </ChatFileActionsContext>
                </View>
                {selecting ? (
                  <ChatSelectableText
                    text={markdownPlainText(message.body)}
                    color={textColor}
                    onHeight={setSelectionHeight}
                    onSelectionChange={actions.selectionChange}
                  />
                ) : null}
              </View>,
            )
          )
        ) : null}
      </Animated.View>
    );
  if (message.kind !== "message") return rendered;
  const withReactions =
    messageActions.open && messageActions.shown.length > 0 ? (
      <View className="mb-5">
        {rendered}
        <ChatMessageReactions
          align={message.author === "user" ? "end" : "start"}
          reactions={messageActions.shown}
          addingReaction={messageActions.addingReaction}
          agentsById={agentsById}
          onReact={messageActions.react}
        />
      </View>
    ) : (
      rendered
    );
  const replyPreview =
    source?.kind === "message"
      ? mentionDraft(source.body).text || t("mobile.chat.reply.attachment")
      : source?.kind === "routine" && source.card
        ? source.routineName
        : t("mobile.chat.reply.unavailable");
  return (
    <View
      key={message.id}
      ref={selecting ? actions.selectionArea : undefined}
      className={
        message.author === "agent"
          ? "max-w-full self-start gap-1"
          : message.attachments?.length
            ? "max-w-full self-end gap-1"
            : "max-w-[92%] self-end gap-1"
      }
    >
      {message.replyToMessageId ? (
        <View className={`flex-row items-center gap-1 ${message.author === "user" ? "self-end" : "self-start"}`}>
          <CornerUpRight size={14} color={themeMuted} style={MIRROR_IN_RTL} />
          <Typography.Paragraph
            type="body-xs"
            numberOfLines={1}
            className="shrink text-muted"
            style={lineDirectionStyle(replyPreview)}
            accessibilityLabel={t("mobile.chat.reply.to", { text: replyPreview })}
          >
            {replyPreview}
          </Typography.Paragraph>
        </View>
      ) : null}
      {message.author === "agent" ? (
        <ChatMessageGesture
          selecting={selecting}
          onReply={shared.canReply && !message.progress ? () => actions.reply(message) : undefined}
          onHold={messageActions.open}
        >
          {withReactions}
        </ChatMessageGesture>
      ) : outbox ? (
        <OutboxMessageMenu
          status={outbox}
          maxWidth={message.attachments?.length ? shared.listWidth : shared.listWidth * USER_BUBBLE_WIDTH}
        >
          {rendered}
        </OutboxMessageMenu>
      ) : (
        <ChatMessageGesture
          align="end"
          selecting={selecting}
          onReply={shared.canReply ? () => actions.reply(message) : undefined}
          onHold={messageActions.open}
        >
          {withReactions}
        </ChatMessageGesture>
      )}
      {message.author === "user" && message.status === "failed" ? (
        <TurnFailure
          reason={message.failureReason}
          link={message.failureLink}
          retry={message.failureRetry}
          serverId={shared.serverId}
          agentId={shared.fileAgentId}
        />
      ) : null}
      {message.author === "agent" && replyStopped(message.status) ? (
        <ReplyStoppedNotice onKeepWorking={canAnswer ? shared.keepWorking : undefined} />
      ) : null}
      {outbox ? <ChatOutboxStatus status={outbox} /> : null}
      {messageActions.open && shared.screenReaderEnabled ? (
        <ChatMessageActionsButton align={message.author === "user" ? "end" : "start"} onOpen={messageActions.open} />
      ) : null}
    </View>
  );
});

interface RowContextValue {
  shared: MessageRowShared;
  rows: readonly VisibleMessage[];
  canSend: boolean;
  keepWorkingRowId: string | null;
  pinnedIds: ReadonlySet<string>;
  branchPoints: ReadonlySet<string>;
  animationActive: boolean;
  playbackActive: boolean;
  playbackResumes: boolean;
  playbackPaused: boolean;
  arrivals: ReadonlySet<string>;
  revealedIds: ReadonlySet<string>;
  responseIds: ReadonlySet<string>;
  responseVisible: boolean;
  responseStyle: ComponentProps<typeof Animated.View>["style"];
  firstUserId: string | null;
  messagesById: ReadonlyMap<string, ChatMessage>;
  promptController: QuestionPromptController | undefined;
  upload: ChatUpload | null | undefined;
  outboxStatuses: ReadonlyMap<string, OutboxRowStatus> | undefined;
  selectingMessageId: string | null;
  turnSummaries: ReadonlyMap<string, TurnStepsSummary> | undefined;
  onOpenTurn: ((turnId: string) => void) | undefined;
  dayLabels: ReadonlyMap<string, string>;
  branchDivider: { rowId: string; label: string | null; onOpen: (() => void) | undefined } | null;
  unreadLineRowId: string | null;
  unreadLine: { color: string | undefined; animated: Set<string> };
  highlightedRowId: string | null;
  highlight: { color: string; shown: Set<string> };
}

const FOCUS_HIGHLIGHT_OPACITY = 0.16;
const FOCUS_HIGHLIGHT_IN_MS = 180;
const FOCUS_HIGHLIGHT_HOLD_MS = 900;
const FOCUS_HIGHLIGHT_OUT_MS = 700;
const FOCUS_HIGHLIGHT_IN = {
  duration: FOCUS_HIGHLIGHT_IN_MS,
  easing: Easing.out(Easing.cubic),
  reduceMotion: ReduceMotion.Never,
};
const FOCUS_HIGHLIGHT_OUT = {
  duration: FOCUS_HIGHLIGHT_OUT_MS,
  easing: Easing.out(Easing.cubic),
  reduceMotion: ReduceMotion.Never,
};

function FocusHighlight({ rowId, color, shown }: { rowId: string; color: string; shown: Set<string> }) {
  const opacity = useSharedValue(0);
  const [first] = useState(() => !shown.has(rowId));
  useEffect(() => {
    if (!first) return;
    shown.add(rowId);
    opacity.set(
      withSequence(
        withTiming(FOCUS_HIGHLIGHT_OPACITY, FOCUS_HIGHLIGHT_IN),
        withDelay(FOCUS_HIGHLIGHT_HOLD_MS, withTiming(0, FOCUS_HIGHLIGHT_OUT)),
      ),
    );
  }, [first, rowId, shown, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  if (!first) return null;
  return (
    <Animated.View
      pointerEvents="none"
      className="absolute -inset-x-2 -top-1 rounded-2xl"
      style={[{ backgroundColor: color, bottom: CHAT_ROW_GAP - 4, borderCurve: "continuous" }, style]}
    />
  );
}

const RowContext = createContext<RowContextValue | null>(null);

const MESSAGE_TIME = { hour: "numeric", minute: "2-digit" } as const;

function MessageTime({ createdAt, reveal }: { createdAt: string; reveal: SharedValue<number> }) {
  const mounted = useContext(ChatTimesMountedContext);
  return mounted ? <MessageTimeLabel createdAt={createdAt} reveal={reveal} /> : null;
}

function MessageTimeLabel({ createdAt, reveal }: { createdAt: string; reveal: SharedValue<number> }) {
  const { format } = useText();
  const label = useMemo(() => {
    const at = messageTime(createdAt);
    return Number.isNaN(at) ? null : format.date(new Date(at), MESSAGE_TIME);
  }, [createdAt, format]);
  const style = useAnimatedStyle(() => {
    const distance = reveal.get();
    return {
      opacity: interpolate(distance, [MESSAGE_TIME_WIDTH * 0.25, MESSAGE_TIME_WIDTH], [0, 1], Extrapolation.CLAMP),
      transform: [{ translateX: Math.max(0, MESSAGE_TIME_WIDTH - distance) * END_X }],
    };
  });
  if (!label) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute top-0 bottom-0 items-end justify-center"
      style={[{ end: -(LIST_PADDING - 12), width: MESSAGE_TIME_WIDTH }, style]}
    >
      <Typography.Paragraph type="body-xs" numberOfLines={1} className="text-muted">
        {label}
      </Typography.Paragraph>
    </Animated.View>
  );
}

function MessageWithTime({
  createdAt,
  reveal,
  children,
}: PropsWithChildren<{ createdAt: string | undefined; reveal: SharedValue<number> }>) {
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: -reveal.get() * END_X }] }));
  return (
    <View>
      <Animated.View style={moved}>{children}</Animated.View>
      {createdAt ? <MessageTime createdAt={createdAt} reveal={reveal} /> : null}
    </View>
  );
}

interface ChatRowBodyProps {
  message: VisibleMessage;
  hidden: boolean;
  responseStyle: RowContextValue["responseStyle"] | undefined;
  highlight: { color: string; shown: Set<string> } | null;
  day: string | undefined;
  unreadLine: { color: string | undefined; animated: Set<string> } | null;
  turn: TurnStepsSummary | undefined;
  onOpenTurn: ((turnId: string) => void) | undefined;
  branchDivider: RowContextValue["branchDivider"];
  isFirstUser: boolean;
  source: ChatMessage | undefined;
  questionForm: QuestionPromptController | undefined;
  upload: ChatUpload | undefined;
  outbox: OutboxRowStatus | undefined;
  selecting: boolean;
  arriving: boolean;
  animate: boolean;
  playing: boolean;
  playbackResumes: boolean;
  playbackPaused: boolean;
  revealed: boolean;
  pinned: boolean;
  branchable: boolean;
  canAnswer: boolean;
  shared: MessageRowShared;
}

const ChatRowBody = memo(function ChatRowBody({
  message,
  hidden,
  responseStyle,
  highlight,
  day,
  unreadLine,
  turn,
  onOpenTurn,
  branchDivider,
  isFirstUser,
  source,
  questionForm,
  upload,
  outbox,
  selecting,
  arriving,
  animate,
  playing,
  playbackResumes,
  playbackPaused,
  revealed,
  pinned,
  branchable,
  canAnswer,
  shared,
}: ChatRowBodyProps) {
  const timeReveal = useContext(ChatTimeRevealContext);
  const turnId = turn?.turnId;
  const openTurn = useMemo(() => (onOpenTurn && turnId ? () => onOpenTurn(turnId) : undefined), [onOpenTurn, turnId]);
  const messageRow =
    message.kind === "thinking" ? null : (
      <MessageRow
        message={message}
        isFirstUser={isFirstUser}
        source={source}
        questionForm={questionForm}
        upload={upload}
        outbox={outbox}
        selecting={selecting}
        arriving={arriving}
        animate={animate}
        playing={playing}
        playbackResumes={playbackResumes}
        playbackPaused={playbackPaused}
        revealed={revealed}
        pinned={pinned}
        branchable={branchable}
        canAnswer={canAnswer}
        shared={shared}
      />
    );
  return (
    <Animated.View
      style={[ROW_STYLE, responseStyle]}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
    >
      {highlight ? <FocusHighlight rowId={message.id} color={highlight.color} shown={highlight.shown} /> : null}
      {day ? (
        <Typography.Paragraph type="body-xs" align="center" className="pb-3 pt-1 text-muted">
          {day}
        </Typography.Paragraph>
      ) : null}
      {unreadLine ? <UnreadLineRow rowId={message.id} color={unreadLine.color} animated={unreadLine.animated} /> : null}
      {turn ? <ChatTurnStepsRow summary={turn} muted={shared.themeMuted} onPress={openTurn} /> : null}
      {message.kind === "message" && timeReveal ? (
        <MessageWithTime createdAt={message.createdAt} reveal={timeReveal.offset}>
          {messageRow}
        </MessageWithTime>
      ) : (
        messageRow
      )}
      {branchDivider ? (
        <BranchDividerRow label={branchDivider.label} onOpen={branchDivider.onOpen} muted={shared.muted} />
      ) : null}
    </Animated.View>
  );
});

function ChatRow({ item, index }: { item: VisibleMessage; index: number }) {
  const row = useContext(RowContext);
  if (!row) return null;
  const latest = row.rows[index];
  const message = latest?.id === item.id ? latest : item;
  const response = row.responseIds.has(message.id);
  const arriving = row.arrivals.has(message.id);
  const revealed = row.revealedIds.has(message.id);
  return (
    <ChatRowBody
      message={message}
      hidden={response && !row.responseVisible}
      responseStyle={response ? row.responseStyle : undefined}
      highlight={message.id === row.highlightedRowId ? row.highlight : null}
      day={row.dayLabels.get(message.id)}
      unreadLine={message.id === row.unreadLineRowId ? row.unreadLine : null}
      turn={row.turnSummaries?.get(message.id)}
      onOpenTurn={row.onOpenTurn}
      branchDivider={row.branchDivider?.rowId === message.id ? row.branchDivider : null}
      isFirstUser={message.id === row.firstUserId}
      source={
        message.kind === "message" && message.replyToMessageId
          ? row.messagesById.get(message.replyToMessageId)
          : undefined
      }
      questionForm={message.id === row.promptController?.messageId ? row.promptController : undefined}
      upload={row.upload?.messageId === message.id ? row.upload : undefined}
      outbox={row.outboxStatuses?.get(message.id)}
      selecting={message.id === row.selectingMessageId}
      arriving={arriving}
      animate={row.animationActive && (arriving || revealed)}
      playing={arriving && row.playbackActive}
      playbackResumes={revealed && row.playbackResumes}
      playbackPaused={revealed && row.playbackPaused}
      revealed={revealed}
      pinned={row.pinnedIds.has(message.id)}
      branchable={row.branchPoints.has(message.id)}
      canAnswer={(message.kind === "question" && row.canSend) || message.id === row.keepWorkingRowId}
      shared={row.shared}
    />
  );
}

function renderRow({ item, index }: { item: VisibleMessage; index: number }) {
  return <ChatRow item={item} index={index} />;
}

function sameRowStructure(
  previous: readonly VisibleMessage[],
  next: readonly VisibleMessage[],
  type: (message: VisibleMessage) => string,
): boolean {
  if (previous.length !== next.length) return false;
  for (let index = 0; index < next.length; index += 1) {
    const before = previous[index];
    const after = next[index];
    if (before === after) continue;
    if (!before || !after || before.id !== after.id || type(before) !== type(after)) return false;
  }
  return true;
}

function useKeptValue<T>(value: T, same: (kept: T, next: T) => boolean): T {
  const [kept, setKept] = useState(value);
  if (kept === value || same(kept, value)) return kept;
  setKept(value);
  return value;
}

function onlyAttachmentNamed(attachments: readonly AttachmentSummary[], name: string) {
  const matches = new Map(
    attachments
      .filter((attachment) => attachment.name === name)
      .map((attachment) => [attachment.id, attachment] as const),
  );
  return matches.size === 1 ? matches.values().next().value : undefined;
}

function useLatest<T>(value: T) {
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  });
  return latest;
}

function useListRows(rows: VisibleMessage[], type: (message: VisibleMessage) => string): VisibleMessage[] {
  return useKeptValue(rows, (kept, next) => sameRowStructure(kept, next, type));
}

function sameRowAgents(kept: readonly MobileAgent[], next: readonly MobileAgent[]): boolean {
  return (
    kept.length === next.length &&
    next.every((agent, index) => {
      const before = kept[index];
      return (
        before !== undefined &&
        before.id === agent.id &&
        before.serverId === agent.serverId &&
        before.name === agent.name &&
        before.avatarSeed === agent.avatarSeed &&
        before.avatarHue === agent.avatarHue &&
        before.avatarColor === agent.avatarColor
      );
    })
  );
}

const ListHeaderContext = createContext<ReactNode>(null);
const ListFooterContext = createContext<ReactNode>(null);

function ChatListHeader() {
  return useContext(ListHeaderContext);
}

function ChatListFooter() {
  return useContext(ListFooterContext);
}

const LIST_HEADER = <ChatListHeader />;
const LIST_FOOTER = <ChatListFooter />;
const LIST_STYLE = { flex: 1 } as const;

function messageCopyText(message: ChatBubbleMessage): string {
  const attachmentNames = new Map((message.attachments ?? []).map((attachment) => [attachment.id, attachment.name]));
  return expandAttachmentReferences(expandChatTagReferences(message.body), (reference) =>
    attachmentNames.get(reference.attachmentId),
  ).trim();
}

function replyStopped(status: ChatBubbleMessage["status"]): boolean {
  return status === "failed" || status === "interrupted";
}

function offersKeepWorking(message: ChatMessage): boolean {
  if (message.kind === "plan-stopped") return true;
  return message.kind === "message" && message.author === "agent" && replyStopped(message.status);
}

function TurnFailure({
  reason,
  link,
  retry,
  serverId,
  agentId,
}: {
  reason: string | undefined;
  link: string | undefined;
  retry: TurnRetryOffer | undefined;
  serverId: string;
  agentId: string | undefined;
}) {
  const { t, errorMessage } = useText();
  const text = errorMessage(reason, t("mobile.chat.failure.fallback"));
  const notice = (
    <ChatAgentNotice
      icon={CircleX}
      tone="danger"
      text={text}
      accessibilityLabel={`${t("mobile.chat.failure.title")}. ${text}`}
      alert
      action={link ? { label: t("mobile.chat.failure.verifyAccount"), onPress: () => openMessageLink(link) } : null}
    />
  );
  if (!retry || !agentId) return notice;
  return (
    <View className="items-end gap-2 self-end">
      {notice}
      <TurnRetryActions offer={retry} serverId={serverId} agentId={agentId} />
    </View>
  );
}

function MeetCallRow({
  call,
  agentId,
  serverId,
}: {
  call: Extract<ChatMessage, { kind: "meet" }>["call"];
  agentId: string | undefined;
  serverId: string;
}) {
  const { t, sourceText, errorMessage, format } = useText();
  const canControl = useMobileWorkspaceSelector((workspace) => workspace.canControlMeet(serverId));
  const canRetry = useMobileWorkspaceSelector((workspace) => workspace.canRetryMeet(serverId));
  const canRead = useMobileWorkspaceSelector((workspace) => workspace.canReadThreads(serverId));
  const send = useMobileWorkspaceSelector((workspace) => workspace.sendMessage);
  const [pending, setPending] = useState<MeetAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState(0);
  const phase = call.phase;
  const labels = {
    partial: "mobile.chat.meet.partial",
    joining: "mobile.chat.meet.joining",
    live: "mobile.chat.meet.live",
    leaving: "mobile.chat.meet.leaving",
    ended: call.lines.length ? "mobile.chat.meet.saved" : "mobile.chat.meet.ended",
    failed: "mobile.chat.meet.failed",
  } as const;
  const notice = call.progress ?? (phase === "failed" ? call.notice : undefined);
  const tone =
    phase === "live"
      ? "text-success-text"
      : phase === "failed"
        ? "text-warning-text"
        : phase === "ended" && call.lines.length
          ? "text-accent"
          : "text-muted";
  const control = (action: MeetAction) => {
    if (!canControl || pending || !call.id || !agentId || phase === "partial") return;
    setPending(action);
    setError(null);
    send(agentId, `/meet ${action}`, [], call.id, serverId, Crypto.randomUUID())
      .catch((cause: unknown) => setError(errorMessage(cause, t("mobile.chat.meet.controlFailed"))))
      .finally(() => setPending(null));
  };
  return (
    <View className="gap-2 py-2">
      <View className="flex-row flex-wrap items-center gap-2">
        <Typography.Paragraph type="body-sm" weight="semibold">
          {t("mobile.chat.meet.transcript")}
        </Typography.Paragraph>
        <Typography.Paragraph type="body-xs" className={tone}>
          {t(labels[phase])}
        </Typography.Paragraph>
      </View>
      {notice ? (
        <Typography.Paragraph type="body-sm" className="text-muted">
          {sourceText(notice)}
        </Typography.Paragraph>
      ) : null}
      <View className="flex-row flex-wrap items-center gap-2">
        {call.lines.length ? (
          <Button size="sm" variant="tertiary" onPress={() => setVisible(visible ? 0 : 20)}>
            <Button.Label>
              {visible ? t("mobile.chat.meet.hide") : t("mobile.chat.meet.lines", { count: call.lines.length })}
            </Button.Label>
          </Button>
        ) : null}
        {agentId && call.taskId && canRead ? (
          <Button
            size="sm"
            variant="tertiary"
            onPress={() => {
              if (call.taskId)
                router.push({ pathname: "/task/[taskId]", params: { taskId: call.taskId, agentId, serverId } });
            }}
          >
            <Button.Label>{t("mobile.chat.meet.thread")}</Button.Label>
          </Button>
        ) : null}
        {agentId && call.id && canControl && phase !== "leaving" && phase !== "partial" ? (
          <>
            {phase !== "joining" ? (
              <Button size="sm" variant="tertiary" isDisabled={!!pending} onPress={() => control("reconnect")}>
                {pending === "reconnect" ? <Spinner size="sm" /> : null}
                <Button.Label>{t("mobile.chat.meet.reconnect")}</Button.Label>
              </Button>
            ) : null}
            {phase === "joining" || phase === "live" ? (
              <Button size="sm" variant="danger-soft" isDisabled={!!pending} onPress={() => control("leave")}>
                {pending === "leave" ? <Spinner size="sm" /> : null}
                <Button.Label>{phase === "joining" ? t("common.cancel") : t("mobile.chat.meet.leave")}</Button.Label>
              </Button>
            ) : null}
          </>
        ) : null}
      </View>
      {error ? (
        <Typography.Paragraph type="body-xs" accessibilityRole="alert" className="text-danger-text">
          {error}
        </Typography.Paragraph>
      ) : null}
      {agentId && call.id && canControl && phase === "live" ? (
        <MeetModelMenu key={call.id} serverId={serverId} callId={call.id} modelId={call.modelId} disabled={!!pending} />
      ) : null}
      {phase === "live" && call.modelFallback ? (
        <Typography.Paragraph type="body-xs" className="text-muted">
          {t("status.agent.meetModelFallback")}
        </Typography.Paragraph>
      ) : null}
      {canControl && canRetry && agentId && call.id && phase === "live"
        ? call.interrupted?.map((item) => (
            <View key={item.id} className="gap-1">
              <Typography.Paragraph type="body-sm">
                {t("mobile.chat.meet.interruptedRequest", { text: item.text })}
              </Typography.Paragraph>
              <Button size="sm" variant="secondary" isDisabled={!!pending} onPress={() => control(`retry ${item.id}`)}>
                <Button.Label>{t("common.retry")}</Button.Label>
              </Button>
            </View>
          ))
        : null}
      {visible > 0 && call.lines.length > visible ? (
        <Button size="sm" variant="ghost" onPress={() => setVisible((count) => count + 20)}>
          <Button.Label>{t("mobile.chat.meet.earlier")}</Button.Label>
        </Button>
      ) : null}
      {visible > 0
        ? call.lines.slice(-visible).map((line) => {
            const entry = meetLine(line.itemType, line.text, call.guest);
            const speaker =
              entry.speaker ??
              (line.itemType === "call-status" ? t("mobile.chat.meet.openbot") : t("mobile.chat.meet.unknownSpeaker"));
            const at = messageTime(line.createdAt);
            return (
              <View key={line.id} className="gap-1">
                <View className="flex-row flex-wrap items-baseline gap-2">
                  <Typography.Paragraph type="body-xs" weight="semibold">
                    {speaker}
                  </Typography.Paragraph>
                  {Number.isNaN(at) ? null : (
                    <Typography.Paragraph type="body-xs" className="text-muted">
                      {format.date(new Date(at), { ...MESSAGE_TIME, second: "2-digit" })}
                    </Typography.Paragraph>
                  )}
                </View>
                <Typography.Paragraph type="body-sm" selectable>
                  {entry.notice ? sourceText(entry.text) : entry.text}
                </Typography.Paragraph>
              </View>
            );
          })
        : null}
    </View>
  );
}

function TurnRetryActions({ offer, serverId, agentId }: { offer: TurnRetryOffer; serverId: string; agentId: string }) {
  const { t, errorMessage } = useText();
  const { theme } = useUniwind();
  const canRetry = useMobileWorkspaceSelector((workspace) => workspace.canRetryTurn(serverId));
  const picksModel = useMobileWorkspaceSelector((workspace) => workspace.canRetryTurnOnModel(serverId));
  const retryTurn = useMobileWorkspaceSelector((workspace) => workspace.retryTurn);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  if (!canRetry) return null;
  const models = picksModel ? offer.models : [];
  const modelName = (choice: AgentModelChoice) =>
    t("mobile.agent.backupModels.withProvider", { model: choice.model, provider: agentProviderName(choice.provider) });
  const start = (model?: AgentModelChoice) => {
    if (retrying) return;
    void haptics.selection();
    setRetrying(true);
    setRetryError(null);
    retryTurn(serverId, { agentId, turnId: offer.turnId, ...(model ? { model } : {}) })
      .catch((error: unknown) => {
        void haptics.notification("error");
        setRetryError(errorMessage(error, t("mobile.chat.failure.retryFailed")));
      })
      .finally(() => setRetrying(false));
  };
  return (
    <View className="items-end gap-1.5">
      <View className="flex-row items-center gap-2">
        {models.length > 0 ? (
          <MenuView
            colorScheme={theme === "dark" ? "dark" : "light"}
            actions={models.map((model, index) => ({ id: String(index), title: modelName(model) }))}
            onPressAction={({ nativeEvent }) => {
              const model = models[Number(nativeEvent.event)];
              if (model) start(model);
            }}
          >
            <View
              accessible
              accessibilityRole="button"
              accessibilityState={{ disabled: retrying }}
              className="min-h-9 justify-center rounded-full bg-default px-3.5"
            >
              <Typography.Paragraph type="body-sm" weight="semibold" className="text-default-foreground">
                {t("mobile.chat.failure.retryOn")}
              </Typography.Paragraph>
            </View>
          </MenuView>
        ) : null}
        <Button size="sm" variant="tertiary" className="rounded-full" isDisabled={retrying} onPress={() => start()}>
          {retrying ? <Spinner size="sm" /> : null}
          <Button.Label className="font-sans font-semibold">{t("common.retry")}</Button.Label>
        </Button>
      </View>
      {retryError ? (
        <Typography.Paragraph
          type="body-xs"
          accessibilityRole="alert"
          numberOfLines={4}
          className="px-1 text-danger-text"
        >
          {retryError}
        </Typography.Paragraph>
      ) : null}
    </View>
  );
}

function PlanStoppedNotice({ text, onKeepWorking }: { text: string; onKeepWorking: (() => void) | undefined }) {
  const { t, sourceText } = useText();
  return (
    <ChatAgentNotice
      icon={CirclePause}
      tone="muted"
      text={sourceText(text)}
      action={onKeepWorking ? { label: t("mobile.chat.keepWorking"), onPress: onKeepWorking } : null}
    />
  );
}

function ReplyStoppedNotice({ onKeepWorking }: { onKeepWorking: (() => void) | undefined }) {
  const { t } = useText();
  return (
    <ChatAgentNotice
      icon={CirclePause}
      tone="muted"
      text={t("mobile.chat.replyStopped")}
      action={onKeepWorking ? { label: t("mobile.chat.keepWorking"), onPress: onKeepWorking } : null}
    />
  );
}

function ProviderSilenceNotice({ provider, minutes }: { provider: string; minutes: number }) {
  const { t } = useText();
  return (
    <View className="pb-3">
      <ChatAgentNotice
        icon={TriangleAlert}
        tone="warning"
        text={t("mobile.chat.providerSilent", { provider, count: minutes })}
      />
    </View>
  );
}

function NoAnswerNotice({ text }: { text: string }) {
  const { sourceText } = useText();
  return <ChatAgentNotice icon={MessageCircleX} tone="muted" text={sourceText(text)} />;
}

const SCREEN_MOTION = new Set(["atLatest", "atBottom", "userScrolled"]);

function sameValues<T extends Omit<ChatMessageListProps, "motion"> | ChatMotion>(
  a: T,
  b: T,
  ignored?: ReadonlySet<string>,
): boolean {
  const before = new Map<string, unknown>(Object.entries(a));
  const after = Object.entries(b);
  return (
    after.length === before.size &&
    after.every(([key, value]) => ignored?.has(key) || (before.has(key) && Object.is(before.get(key), value)))
  );
}

function sameListProps(previous: ChatMessageListProps, next: ChatMessageListProps): boolean {
  const { motion: previousMotion, ...previousRest } = previous;
  const { motion: nextMotion, ...nextRest } = next;
  return sameValues(previousRest, nextRest) && sameValues(previousMotion, nextMotion, SCREEN_MOTION);
}

const NO_APPROVALS: readonly PendingApproval[] = [];
const NO_BROWSER_REQUESTS: readonly BrowserTakeoverRequest[] = [];
const NO_IDS: ReadonlySet<string> = new Set();
const NO_CHANNELS: readonly { id: string; name: string }[] = [];

export const ChatMessageList = memo(function ChatMessageList({
  bubbleSurface,
  upload,
  outboxStatuses,
  target,
  accessibilityHidden = false,
  activity,
  activities,
  agents,
  motion,
  sending,
  awaitingTurn,
  keyboardOffset,
  canSend,
  online,
  appActive,
  activeTurnId,
  turnSummaries,
  onOpenTurn,
  onOpenSubagents,
  onOpenMemoryChanges,
  onKeepWorking,
  questionForm,
  onSelectQuestion,
  selectableQuestionIds,
  activityAccessory,
  approvals = NO_APPROVALS,
  browserRequests = NO_BROWSER_REQUESTS,
  serverName = "",
  onRespondApproval,
  readsWholeApprovals = false,
  allowsApprovalForRequest = false,
  onLoadWholeApproval,
  foreground,
  historyState,
  catchingUp = false,
  messages,
  messageAliases,
  referenceMessages,
  hasOlder,
  olderCursor,
  olderLoading,
  olderError,
  onLoadOlder,
  muted,
  showStarter,
  topInset,
  onRetryHistory,
  onReply,
  onBranch,
  onDeleteMessage,
  deletesAnyMessage = false,
  onMarkUnread,
  markUnreadMessageIds,
  onTogglePin,
  pinnedMessageIds = NO_IDS,
  unreadLineMessageIds = null,
  sendChannels = NO_CHANNELS,
  onSendToChannel,
  branchPoints = NO_IDS,
  branchDivider = null,
  onOpenBranchSource,
  onReact,
  selectingMessageId = null,
  onSelectText,
  onSelectionChange,
  onDismissSelection,
  focusMessageId = null,
  focusUnread = false,
  onFocusPlaced,
  swipeGesture,
  pullShift,
  pullGesture,
}: ChatMessageListProps) {
  const { t, format, sourceText } = useText();
  const isFocused = useIsFocused();
  const timeOffset = useSharedValue(0);
  const [timesMounted, setTimesMounted] = useState(false);
  const timeReveal = useMemo<ChatTimeReveal>(
    () => ({ offset: timeOffset, mount: () => setTimesMounted(true) }),
    [timeOffset],
  );
  const agentsById = useMemo(() => new Map(agents.map((agent) => [agent.id, agent])), [agents]);
  const rowAgents = useKeptValue(agents, sameRowAgents);
  const rowAgentsById = useMemo(() => new Map(rowAgents.map((agent) => [agent.id, agent])), [rowAgents]);
  const messagesById = useMemo(
    () => indexChatMessages(messages, messageAliases, referenceMessages),
    [messages, messageAliases, referenceMessages],
  );
  const [screenReaderEnabled, setScreenReaderEnabled] = useState(false);
  useEffect(() => stopReadAloud, []);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((enabled) => {
      if (active) setScreenReaderEnabled(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener("screenReaderChanged", setScreenReaderEnabled);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  const announcedPromptId = useRef<string | null>(null);
  useEffect(() => {
    const promptId = questionForm?.messageId ?? null;
    if (!questionForm?.question || !promptId || announcedPromptId.current === promptId) return;
    announcedPromptId.current = promptId;
    AccessibilityInfo.announceForAccessibility(
      t("mobile.chat.question.inputRequired", { question: markdownInlinePlainText(questionForm.question.question) }),
    );
  }, [questionForm?.messageId, questionForm?.question, t]);
  const announcedApprovals = useRef(new Set<string>());
  useEffect(() => {
    for (const approval of approvals) {
      const key = String(approval.requestId);
      if (announcedApprovals.current.has(key)) continue;
      announcedApprovals.current.add(key);
      AccessibilityInfo.announceForAccessibility(
        t("mobile.chat.approval.inputRequired", {
          name: agentsById.get(approval.agentId)?.name ?? target.name,
          title: approvalTitle(approval, t),
        }),
      );
    }
  }, [approvals, agentsById, target.name, t]);
  const [themeForegroundColor, themeMutedColor] = useCSSVariable(["--openbot-text-primary", "--openbot-text-muted"]);
  const themeForeground = String(themeForegroundColor);
  const themeMuted = String(themeMutedColor);
  const reducedMotion = useReducedMotion();
  const textReveal = useMotionPreference("textReveal");
  const animateActivity = isFocused && online;
  const animateMessages = animateActivity && appActive;
  const watchesArrivals = animateMessages && historyState === "ready" && !catchingUp;
  const replyHaptics = useReplyHaptics(watchesArrivals && motion.responseVisible);
  const conversationKey = JSON.stringify([target.serverId, target.kind, target.id]);
  const replySession = useMemo(
    () => ({
      key: conversationKey,
      progress: new Map<string, number>(),
      revealed: new Set<string>(),
      keptOpen: new Map<string, boolean>(),
    }),
    [conversationKey],
  );
  const [revealedState, setRevealedState] = useState<{ session: typeof replySession; ids: ReadonlySet<string> }>({
    session: replySession,
    ids: NO_IDS,
  });
  const revealedIds = revealedState.session === replySession ? revealedState.ids : NO_IDS;
  const markRevealed = useCallback(
    (id: string) => {
      if (replySession.revealed.has(id)) return;
      replySession.revealed.add(id);
      setRevealedState({ session: replySession, ids: new Set(replySession.revealed) });
    },
    [replySession],
  );
  const { arriving: arrivals, entrances } = useMessageArrivals(replySession.key, messages, watchesArrivals);
  const messageColorMode = useMessageColor((state) => state.mode);
  const customMessageColor = useCustomMessageColor();
  const messageColorStyle = useMessageColor((state) => state.style);
  const backdropBubbleColor = useChatBackdrop((state) =>
    state.choice === "agent" ? state.agentPage?.bubbles?.yours : undefined,
  );
  const [themeSurface, controlFill] = useCSSVariable(["--openbot-bg-surface", "--openbot-bg-control"]);
  const seeThroughSetting = useMessageColor((state) => state.seeThrough);
  const backdropShown = useChatBackdropBase() !== null;
  const seeThrough = seeThroughSetting && backdropShown;
  const solidBubbleSurface = seeThrough ? undefined : bubbleSurface;
  const plainBubbleFill = seeThrough
    ? undefined
    : (mixColor(bubbleSurface, String(controlFill), PLAIN_BUBBLE_SHARE) ?? String(controlFill));
  const dark = useUniwind().theme === "dark";
  const solidBubbleColor =
    backdropBubbleColor ??
    (messageColorMode === "custom"
      ? customMessageColor
      : avatarHeadColor(
          target.kind === "agent" ? target.avatarSeed : target.id,
          target.kind === "agent" ? target.avatarHue : null,
          target.kind === "agent" ? target.avatarColor : null,
        ));
  const userBubbleColor =
    messageColorStyle === "tint" ? tintedMessageColor(solidBubbleColor, String(themeSurface), dark) : solidBubbleColor;
  const coloredMessages = messageColorMode === "custom" || (messageColorMode === "agent" && target.kind === "agent");
  const userForeground = readableOn(userBubbleColor);
  const appearance = useConnectionAppearance(!canSend);
  const red = Number.parseInt(userBubbleColor.slice(1, 3), 16);
  const green = Number.parseInt(userBubbleColor.slice(3, 5), 16);
  const blue = Number.parseInt(userBubbleColor.slice(5, 7), 16);
  const gray = red * 0.213 + green * 0.715 + blue * 0.072;
  const userBubbleStyle = useAnimatedStyle(() => {
    const { saturation } = appearance.get();
    const r = Math.round(gray + (red - gray) * saturation);
    const g = Math.round(gray + (green - gray) * saturation);
    const b = Math.round(gray + (blue - gray) * saturation);
    return { backgroundColor: `rgb(${r}, ${g}, ${b})` };
  });

  const rowShown = useChatRowShown(turnSummaries);
  const listView = useMemo(
    () =>
      chatListView({
        messages,
        shown: rowShown,
        focusMessageId,
        focusUnread,
        unreadMessageIds: unreadLineMessageIds,
        branchRowId: branchDivider?.afterId,
        text: { t, format },
        hasOlder,
        viewableImage: isViewableImage,
      }),
    [
      messages,
      rowShown,
      unreadLineMessageIds,
      focusMessageId,
      focusUnread,
      branchDivider?.afterId,
      t,
      format,
      hasOlder,
    ],
  );
  const visibleMessages: VisibleMessage[] = listView.rows;
  const { dayLabels, images } = listView;
  const rows = visibleMessages;
  const tailIndex = rows.findLastIndex((message) => message.kind === "message" && message.author === "user");
  const focusIndex = !focusMessageId
    ? -1
    : focusUnread
      ? unreadLineMessageIds
        ? firstChatRowOf(rows, unreadLineMessageIds)
        : -1
      : chatRowIndex(rows, focusMessageId);
  const canLoadOlder = online && hasOlder && !olderLoading;
  useFoldScrollAnchor(motion.listRef);
  const [placedFocus, setPlacedFocus] = useState<string | null>(null);
  const focusId = historyState === "ready" && focusIndex >= 0 ? (rows[focusIndex]?.id ?? null) : null;
  const focusHandlers = useLatest({ openAt: motion.openAt, onFocusPlaced });
  const [highlightedRowId, setHighlightedRowId] = useState<string | null>(null);
  const [highlightShown] = useState(() => new Set<string>());
  const highlightColor = String(useCSSVariable("--openbot-accent"));
  useEffect(() => {
    if (focusUnread && motion.userScrolled && placedFocus === null) {
      focusHandlers.current.onFocusPlaced?.();
      return;
    }
    if (!focusId || !motion.listPlaced || placedFocus === focusId) return;
    setPlacedFocus(focusId);
    void focusHandlers.current.openAt(focusIndex, focusUnread).then(() => {
      if (!focusUnread) setHighlightedRowId(focusId);
      focusHandlers.current.onFocusPlaced?.();
    });
  }, [focusId, focusIndex, focusUnread, motion.listPlaced, motion.userScrolled, placedFocus, focusHandlers]);
  const unreadRowMissing = focusUnread && Boolean(focusMessageId) && historyState === "ready" && focusIndex < 0;
  const shownWithoutUnread = focusUnread && !online && !focusId && motion.historyVisible && placedFocus === null;
  useEffect(() => {
    if (unreadRowMissing || shownWithoutUnread) focusHandlers.current.onFocusPlaced?.();
  }, [unreadRowMissing, shownWithoutUnread, focusHandlers]);
  const header = topInset + 84;
  const screen = useWindowDimensions();
  const tailRow = rows[tailIndex];
  const tailHasImages = tailRow?.kind === "message" && Boolean(tailRow.attachments?.some(isStackImage));
  const anchorMaxSize = tailHasImages ? undefined : Math.round(screen.height * ANCHOR_SHOWN_SHARE);
  const { onAnchorReady, onEndSpaceChange } = motion;
  const anchored = tailIndex >= 0;
  const anchoredEndSpace = useMemo<AnchoredEndSpaceConfig | undefined>(
    () =>
      anchored
        ? {
            anchorIndex: tailIndex,
            anchorOffset: header,
            anchorMaxSize,
            onReady: (info) => onAnchorReady(info, anchorMaxSize),
            onSizeChanged: onEndSpaceChange,
          }
        : undefined,
    [anchored, tailIndex, header, anchorMaxSize, onAnchorReady, onEndSpaceChange],
  );
  useEffect(() => {
    if (!anchored) onEndSpaceChange(0);
  }, [anchored, onEndSpaceChange]);
  const sharedValues = useMemo(
    () => ({ scrollOffset: motion.scrollOffset, isAtEnd: motion.atEnd }),
    [motion.scrollOffset, motion.atEnd],
  );
  const columnWidth = useColumnWidth();
  const insets = useSafeAreaInsets();
  const estimatedListSize = useMemo(
    () => ({ width: columnWidth, height: screen.height }),
    [columnWidth, screen.height],
  );
  const onListReady = motion.onListReady;
  const hasRows = rows.length > 0;
  const onReady = useCallback(() => onListReady(hasRows), [onListReady, hasRows]);
  const selectionArea = useRef<ViewInstance | null>(null);
  const actionHandlers = useLatest({
    onReply,
    onBranch,
    onReact,
    onDeleteMessage,
    onMarkUnread,
    markUnreadMessageIds,
    onTogglePin,
    onSendToChannel,
    onSelectText,
    onSelectionChange,
    onSelectQuestion,
  });
  const actions = useMemo<MessageRowShared["actions"]>(
    () => ({
      reply: (message) => actionHandlers.current.onReply?.(message),
      branch: (message) => actionHandlers.current.onBranch?.(message),
      selectQuestion: (messageId) => actionHandlers.current.onSelectQuestion?.(messageId),
      react: async (message, emoji) => actionHandlers.current.onReact?.(message, emoji),
      delete: async (message) => actionHandlers.current.onDeleteMessage?.(message),
      markUnread: (message) => actionHandlers.current.onMarkUnread?.(message),
      togglePin: async (message, pinned) => actionHandlers.current.onTogglePin?.(message, pinned),
      marksUnread: (message) => actionHandlers.current.markUnreadMessageIds?.has(message.id) ?? true,
      sendToChannel: (message, channelId) => actionHandlers.current.onSendToChannel?.(message, channelId),
      selectText: (message) => actionHandlers.current.onSelectText?.(message),
      selectionChange: (selected) => actionHandlers.current.onSelectionChange?.(selected),
      selectionArea: (view) => {
        selectionArea.current = view;
      },
    }),
    [actionHandlers],
  );
  const touchStart = useRef<{ x: number; y: number; time: number } | null>(null);
  const dismissSelection = useLatest(onDismissSelection);
  const onTouchStart = ({ nativeEvent }: GestureResponderEvent) => {
    touchStart.current = { x: nativeEvent.pageX, y: nativeEvent.pageY, time: nativeEvent.timestamp };
  };
  const onTouchEnd = ({ nativeEvent }: GestureResponderEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    const area = selectionArea.current;
    if (!start || !area || !dismissSelection.current) return;
    const moved = Math.hypot(nativeEvent.pageX - start.x, nativeEvent.pageY - start.y);
    if (moved > TAP_SLOP || nativeEvent.timestamp - start.time > TAP_DURATION_MS) return;
    const { pageX, pageY } = nativeEvent;
    area.measureInWindow((x, y, width, height) => {
      const inside =
        pageX >= x - HANDLE_MARGIN &&
        pageX <= x + width + HANDLE_MARGIN &&
        pageY >= y - HANDLE_MARGIN &&
        pageY <= y + height + HANDLE_MARGIN;
      if (!inside) dismissSelection.current?.();
    });
  };
  const animationActive = animateMessages && motion.responseVisible;
  const playbackShown = isFocused && appActive && motion.responseVisible;
  const canReply = Boolean(onReply);
  const canReact = Boolean(onReact);
  const canDelete = Boolean(onDeleteMessage);
  const canMarkUnread = Boolean(onMarkUnread);
  const canPin = Boolean(onTogglePin);
  const shownPinnedIds = onTogglePin ? pinnedMessageIds : NO_IDS;
  const shownSendChannels = onSendToChannel ? sendChannels : NO_CHANNELS;
  const canSelectText = Boolean(onSelectText);
  const canSelectQuestion = Boolean(onSelectQuestion);
  const shownBranchPoints = onBranch ? branchPoints : NO_IDS;
  const listWidth = columnWidth - insets.left - insets.right - LIST_PADDING * 2;
  const messageFiles = useMessageFileOpener(target.serverId);
  const latestMessages = useLatest(messages);
  const turnAttachments = useCallback(
    (turnId: string, speakerId: string | undefined) =>
      latestMessages.current.flatMap((row) =>
        row.kind === "message" && row.author === "agent" && row.turnId === turnId && row.speaker?.id === speakerId
          ? (row.attachments ?? [])
          : [],
      ),
    [latestMessages],
  );
  const chatAttachments = useCallback(
    () =>
      latestMessages.current.flatMap((row) =>
        row.kind === "message" && !isOutboxRowId(row.id) ? (row.attachments ?? []) : [],
      ),
    [latestMessages],
  );
  const remoteContent = useRemoteChatContent(target.serverId);
  const playbackActive = animationActive && textReveal && !screenReaderEnabled;
  const playbackResumes = playbackShown && textReveal && !screenReaderEnabled;
  const playbackPaused = !playbackShown && textReveal && !screenReaderEnabled;
  const shared = useMemo<MessageRowShared>(
    () => ({
      agents: rowAgents,
      agentsById: rowAgentsById,
      serverId: target.serverId,
      remoteContent,
      muted,
      themeMuted,
      foreground,
      userForeground,
      userBubbleStyle: coloredMessages ? userBubbleStyle : undefined,
      plainBubbleFill,
      solidBubbleSurface,
      attachmentTint: coloredMessages ? { color: userBubbleColor, foreground: userForeground } : undefined,
      bubbleTone: coloredMessages ? bubbleTone(userForeground) : undefined,
      firstMessageStyle: motion.firstMessageStyle,
      screenReaderEnabled,
      replySession,
      markRevealed,
      replyHaptics,
      canReply,
      canReact,
      canDelete,
      deletesAny: deletesAnyMessage,
      canMarkUnread,
      canPin,
      sendChannels: shownSendChannels,
      canSelectText,
      canSelectQuestion,
      selectableQuestionIds,
      listWidth,
      fileAgentId: target.kind === "agent" ? target.id : undefined,
      turnAttachments,
      chatAttachments,
      openSubagents: onOpenSubagents,
      openMemoryChanges: onOpenMemoryChanges,
      keepWorking: onKeepWorking,
      openFile: messageFiles.open,
      actions,
    }),
    [
      rowAgents,
      rowAgentsById,
      target.kind,
      target.serverId,
      remoteContent,
      muted,
      themeMuted,
      foreground,
      userForeground,
      userBubbleStyle,
      userBubbleColor,
      coloredMessages,
      plainBubbleFill,
      solidBubbleSurface,
      motion.firstMessageStyle,
      screenReaderEnabled,
      replySession,
      markRevealed,
      replyHaptics,
      canReply,
      canReact,
      canDelete,
      deletesAnyMessage,
      canMarkUnread,
      canPin,
      shownSendChannels,
      canSelectText,
      canSelectQuestion,
      selectableQuestionIds,
      listWidth,
      target.id,
      turnAttachments,
      chatAttachments,
      onOpenSubagents,
      onOpenMemoryChanges,
      onKeepWorking,
      messageFiles.open,
      actions,
    ],
  );
  const pendingReveal =
    playbackActive &&
    visibleMessages.some((message) =>
      awaitingFirstWord(message, arrivals.has(message.id), revealedIds.has(message.id), replySession.progress),
    );
  const { responseStyle, responseVisible } = motion;
  const promptController = questionForm?.messageId ? questionForm : undefined;
  const responseIds = useMemo(() => new Set(rows.slice(tailIndex + 1).map((row) => row.id)), [rows, tailIndex]);
  const firstUserId = tailIndex === 0 && !hasOlder ? (rows[0]?.id ?? null) : null;
  const openBranchSource = useLatest(onOpenBranchSource);
  const canOpenBranchSource = Boolean(onOpenBranchSource);
  const dividerRowId = useMemo(() => {
    const afterId = branchDivider?.afterId;
    if (!afterId) return null;
    return visibleMessages[chatRowHolding(visibleMessages, afterId)]?.id ?? null;
  }, [branchDivider?.afterId, visibleMessages]);
  const unreadLineColor = coloredMessages ? userBubbleColor : undefined;
  const [unreadLineAnimated] = useState(() => new Set<string>());
  const unreadLineRowId = useMemo(() => {
    if (!unreadLineMessageIds) return null;
    return visibleMessages[firstChatRowOf(visibleMessages, unreadLineMessageIds)]?.id ?? null;
  }, [unreadLineMessageIds, visibleMessages]);
  const rowBranchDivider = useMemo<RowContextValue["branchDivider"]>(
    () =>
      dividerRowId && branchDivider
        ? {
            rowId: dividerRowId,
            label: branchDivider.label,
            onOpen: canOpenBranchSource ? () => openBranchSource.current?.() : undefined,
          }
        : null,
    [dividerRowId, branchDivider, canOpenBranchSource, openBranchSource],
  );
  const [routineGroupsState] = useState<RoutineGroupsState>(() => ({
    collapse: useRoutineCollapsePreference.getState().enabled,
    groups: new Map(),
  }));
  const managesRoutines = useMobileWorkspaceSelector((current) => current.canManageEvents(target.serverId));
  const access = useAgentAccessLevels(target.serverId);
  const level = target.kind === "agent" ? access.level(target.id) : null;
  const cardsAvailable = useMobileWorkspaceSelector(
    (workspace) =>
      workspace.canUseRoutineCards(target.serverId) &&
      workspace.servers.some((server) => server.id === target.serverId && server.state === "online"),
  );
  const canControlRuns = cardsAvailable && (!access.limited || level === "chat" || level === "manage");
  const routineChat = useMemo(
    () =>
      target.kind === "agent"
        ? {
            agentId: target.id,
            serverId: target.serverId,
            canReadRuns: canControlRuns || (cardsAvailable && level === "view"),
            canControlRuns,
            openRoutine: managesRoutines
              ? (routineId: string) =>
                  router.push({
                    pathname: "/agent-info/[agentId]/routine",
                    params: { agentId: target.id, serverId: target.serverId, recordId: routineId },
                  })
              : undefined,
          }
        : null,
    [target.kind, target.id, target.serverId, managesRoutines, cardsAvailable, level, canControlRuns],
  );
  const canManageInstructions = useMobileWorkspaceSelector((current) =>
    current.canManageAgentInstructions(target.serverId),
  );
  const canManageProviders = useMobileWorkspaceSelector((current) => current.canManageProviders(target.serverId));
  const eventActions = useMemo<ChatEventActions>(() => {
    const openProvider = canManageProviders
      ? (provider: AgentProviderId) =>
          router.push({ pathname: "/server-settings/provider", params: { serverId: target.serverId, provider } })
      : null;
    if (target.kind !== "agent") return { openSkills: null, openInstructions: null, openProvider };
    const params = { agentId: target.id, serverId: target.serverId };
    return {
      openSkills: () => router.push({ pathname: "/agent-info/[agentId]/skills", params }),
      openInstructions: canManageInstructions
        ? () => router.push({ pathname: "/agent-info/[agentId]/instructions", params })
        : null,
      openProvider,
    };
  }, [target.kind, target.id, target.serverId, canManageInstructions, canManageProviders]);
  const routineRowType = useCallback(
    (message: VisibleMessage) => rowType(message, routineGroupsState),
    [routineGroupsState],
  );
  const listRows = useListRows(rows, routineRowType);
  const emptyReplyKey = playbackActive
    ? rows
        .slice(tailIndex + 1)
        .filter(
          (row) =>
            isBareReply(row) &&
            awaitingFirstWord(row, arrivals.has(row.id), revealedIds.has(row.id), replySession.progress) &&
            !dayLabels.has(row.id) &&
            !turnSummaries?.has(row.id) &&
            row.id !== unreadLineRowId &&
            row.id !== rowBranchDivider?.rowId &&
            row.id !== highlightedRowId,
        )
        .map((row) => row.id)
        .join("\n")
    : "";
  const emptyReplySize = useMemo(() => {
    const ids = new Set(emptyReplyKey ? emptyReplyKey.split("\n") : []);
    return (row: VisibleMessage) => (ids.has(row.id) ? CHAT_ROW_GAP : undefined);
  }, [emptyReplyKey]);
  const unreadLine = useMemo(
    () => ({ color: unreadLineColor, animated: unreadLineAnimated }),
    [unreadLineColor, unreadLineAnimated],
  );
  const highlight = useMemo(() => ({ color: highlightColor, shown: highlightShown }), [highlightColor, highlightShown]);
  const lastMessage = messages.findLast(
    (message) =>
      message.kind !== "skill" && message.kind !== "site" && message.kind !== "notice" && message.kind !== "compaction",
  );
  const keepWorkingRowId =
    onKeepWorking &&
    canSend &&
    !activeTurnId &&
    !sending &&
    !awaitingTurn &&
    lastMessage &&
    offersKeepWorking(lastMessage)
      ? lastMessage.id
      : null;
  const rowContext = useMemo<RowContextValue>(
    () => ({
      shared,
      rows,
      canSend,
      keepWorkingRowId,
      pinnedIds: shownPinnedIds,
      branchPoints: shownBranchPoints,
      animationActive,
      playbackActive,
      playbackResumes,
      playbackPaused,
      arrivals,
      revealedIds,
      responseIds,
      responseVisible,
      responseStyle,
      firstUserId,
      messagesById,
      promptController,
      upload,
      outboxStatuses,
      selectingMessageId,
      turnSummaries,
      onOpenTurn,
      dayLabels,
      branchDivider: rowBranchDivider,
      unreadLineRowId,
      unreadLine,
      highlightedRowId,
      highlight,
    }),
    [
      shared,
      rows,
      canSend,
      keepWorkingRowId,
      shownPinnedIds,
      shownBranchPoints,
      animationActive,
      playbackActive,
      playbackResumes,
      playbackPaused,
      arrivals,
      revealedIds,
      responseIds,
      responseVisible,
      responseStyle,
      firstUserId,
      messagesById,
      promptController,
      upload,
      outboxStatuses,
      selectingMessageId,
      turnSummaries,
      onOpenTurn,
      dayLabels,
      rowBranchDivider,
      unreadLineRowId,
      unreadLine,
      highlightedRowId,
      highlight,
    ],
  );
  const showThinking = useThinkingDisplayPreference((state) => state.enabled);
  const silenceProvider = target.kind === "agent" ? agentsById.get(target.id)?.provider : undefined;
  const silenceTurnId = activity?.turnId ?? activeTurnId;
  const watchesProvider =
    silenceProvider !== undefined &&
    silenceTurnId !== null &&
    online &&
    appActive &&
    historyState === "ready" &&
    activity?.phase !== "waiting" &&
    !activity?.running &&
    approvals.length === 0 &&
    browserRequests.length === 0 &&
    !messages.some((message) => message.kind === "compaction" && message.status === "running");
  const providerSilentMinutes = useProviderSilentMinutes(
    watchesProvider && silenceTurnId !== null
      ? turnUpdateKey(messages, silenceTurnId, [activity?.phase, activity?.detail])
      : null,
  );
  const silentProviderName =
    providerSilentMinutes !== null && silenceProvider ? agentProviderName(silenceProvider) : null;
  const activitySpec = (activity?: MobileAgentActivity): ChatActivitySpec | null => {
    const latestThinking = messages.findLast(
      (message) => message.kind === "thinking" && message.turnId === (activity?.turnId ?? activeTurnId),
    );
    const replying = messages.some(
      (message) =>
        isStreamingReply(message) &&
        message.kind === "message" &&
        message.body.trim() &&
        (!activity?.agentId || !message.speaker || message.speaker.id === activity.agentId),
    );
    const latestStep =
      showThinking && !replying && latestThinking?.kind === "thinking" ? latestThinking.steps.at(-1) : undefined;
    const thinkingDetail = latestStep && !latestStep.progress ? activityLine(latestStep.text) : null;
    const silentLabel =
      silentProviderName && (activity?.agentId ?? target.id) === target.id
        ? t("mobile.chat.activity.waitingForProvider", { provider: silentProviderName })
        : null;
    const activityLabel =
      sending && !activity
        ? t("common.sending")
        : activity?.phase === "waiting"
          ? // The reason of the wait names it first. A channel has no active turn of its own.
            activity.reason === "question" ||
            messages.some(
              (message) =>
                message.kind === "question" &&
                !message.prompt.resolution &&
                message.turnId === (activity.turnId ?? activeTurnId),
            )
            ? t("mobile.chat.activity.waitingForAnswer")
            : activity.reason === "approval" ||
                approvals.some((approval) => approval.agentId === (activity.agentId ?? target.id))
              ? t("mobile.chat.activity.waitingForApproval")
              : activity.reason === "takeover" ||
                  browserRequests.some((request) => request.agentId === (activity.agentId ?? target.id))
                ? t("mobile.chat.activity.waitingForBrowser")
                : t("mobile.chat.activity.waitingOnDesktop")
          : silentLabel
            ? silentLabel
            : thinkingDetail
              ? thinkingDetail
              : activity?.phase === "responding"
                ? t("mobile.chat.activity.responding")
                : activity?.detail
                  ? activityLine(sourceText(activity.detail))
                  : replying
                    ? t("mobile.chat.activity.responding")
                    : t("mobile.chat.activity.thinking");
    const activityAgent = activity?.agentId
      ? agentsById.get(activity.agentId)
      : target.kind === "agent"
        ? target
        : undefined;
    const turnId = activity?.turnId ?? activeTurnId;
    if (!(activity || sending || awaitingTurn || activeTurnId || messages.some(isStreamingReply) || pendingReveal))
      return null;
    return {
      key: activity?.agentId ?? activityAgent?.id ?? target.id,
      label: activityLabel,
      accessibilityLabel: `${activityAgent?.name ?? target.name}: ${activityLabel}`,
      agent: activityAgent,
      mood: animateActivity ? agentActivityMood(activity) : "idle",
      online,
      animateAvatar: animateActivity,
      onPress: onOpenTurn && turnId ? () => onOpenTurn(turnId) : undefined,
      shimmer:
        animateActivity &&
        motion.historyVisible &&
        motion.responseVisible &&
        !reducedMotion &&
        activity?.phase !== "waiting" &&
        !silentLabel,
    };
  };
  const openTaggedTab = useTaggedTabOpener(target.serverId);
  const activityRows = useActivityPresence(
    (activities?.length ? activities : [activity]).flatMap((entry) => activitySpec(entry) ?? []),
    motion.sendSettling,
  );
  const activitySpace = useHeldActivitySpace(activityRows.length > 0, tailRow?.id ?? null);

  const historyVisible = motion.historyVisible;
  const startReached = useLatest(() => {
    if (historyVisible && canLoadOlder && !olderError) onLoadOlder();
  });
  const onStartReached = useCallback(() => startReached.current(), [startReached]);
  const { listRef: startListRef } = motion;
  useEffect(() => {
    if (historyVisible && online && startListRef.current?.getState().isNearStart) startReached.current();
  }, [historyVisible, online, startListRef, startReached]);
  useNearbyMarkdown(rows, listRows, historyVisible && isFocused && appActive, startListRef);
  const olderPageFrom = useRef<string | number | null>(null);
  useEffect(() => {
    if (olderLoading) {
      olderPageFrom.current ??= olderCursor;
      return;
    }
    const from = olderPageFrom.current;
    if (from === null || from === olderCursor) return;
    const frame = requestAnimationFrame(() => {
      olderPageFrom.current = null;
      if (startListRef.current?.getState().isNearStart) startReached.current();
    });
    return () => cancelAnimationFrame(frame);
  }, [olderLoading, olderCursor, startListRef, startReached]);
  const sizedFontScale = useRef(screen.fontScale);
  useLayoutEffect(() => {
    if (sizedFontScale.current === screen.fontScale) return;
    sizedFontScale.current = screen.fontScale;
    startListRef.current?.clearCaches({ mode: "sizes" });
  }, [screen.fontScale, startListRef]);
  const contentContainerStyle = useMemo(
    () => ({
      paddingLeft: insets.left + LIST_PADDING,
      paddingRight: insets.right + LIST_PADDING,
      paddingTop: header,
    }),
    [insets.left, insets.right, header],
  );
  const dataKey = `${conversationKey}:${motion.latestGeneration}`;
  const estimatedItemSize = useMemo(
    () => estimatedRowSize(listRows, columnWidth, screen.height),
    [listRows, columnWidth, screen.height],
  );
  const drawDistance = Math.round(screen.height * (historyVisible ? DRAW_SCREENS : OPENING_DRAW_SCREENS));
  const {
    listRef,
    startsAtEnd: listStartsAtEnd,
    followsEnd,
    composerHeight,
    keyboardFreeze,
    keyboardLiftBehavior,
    onContentSizeChange,
    onViewportLayout,
    onScrollBeginDrag,
    onScrollEndDrag,
  } = motion;
  const followArrival = motion.followArrival;
  const firstRowId = useLatest(listRows[0]?.id);
  const keepPosition = useMemo(
    () => ({
      data: true,
      size: true,
      shouldRestorePosition: () => {
        const first = firstRowId.current;
        const state = listRef.current?.getState();
        return !state || !first || state.start > 0 || state.indexByKey(first) !== undefined;
      },
    }),
    [firstRowId, listRef],
  );
  const lastRowId = useRef<string | null>(null);
  useLayoutEffect(() => {
    const previousId = lastRowId.current;
    lastRowId.current = rows.at(-1)?.id ?? null;
    if (!previousId || !watchesArrivals || !historyVisible || followsEnd) return;
    const previousIndex = rows.findLastIndex((row) => row.id === previousId);
    const firstNew = previousIndex >= 0 ? rows[previousIndex + 1] : undefined;
    if (firstNew) followArrival(firstNew.id, previousIndex === tailIndex);
  }, [rows, tailIndex, watchesArrivals, historyVisible, followsEnd, followArrival]);
  const list = useMemo(
    () => (
      <KeyboardAwareLegendList
        ref={listRef}
        data={listRows}
        dataKey={dataKey}
        keyExtractor={rowKey}
        getItemType={routineRowType}
        getFixedItemSize={emptyReplySize}
        renderItem={renderRow}
        recycleItems={false}
        estimatedItemSize={estimatedItemSize}
        estimatedListSize={estimatedListSize}
        drawDistance={drawDistance}
        experimental_adaptiveRender={ADAPTIVE_RENDER}
        experimental_hideItemsUntilMeasured
        initialScrollAtEnd={listStartsAtEnd}
        anchoredEndSpace={anchoredEndSpace}
        maintainVisibleContentPosition={keepPosition}
        maintainScrollAtEnd={followsEnd ? FOLLOW_END : false}
        sharedValues={sharedValues}
        contentInsetEndAdjustment={composerHeight}
        keyboardOffset={keyboardOffset}
        freeze={keyboardFreeze}
        keyboardLiftBehavior={keyboardLiftBehavior}
        applyWorkaroundForContentInsetHitTestBug
        automaticallyAdjustKeyboardInsets={false}
        onReady={onReady}
        onStartReached={onStartReached}
        onStartReachedThreshold={0.5}
        style={LIST_STYLE}
        contentContainerStyle={contentContainerStyle}
        contentInsetAdjustmentBehavior="never"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        alwaysBounceVertical
        onContentSizeChange={onContentSizeChange}
        onLayout={onViewportLayout}
        onScrollBeginDrag={onScrollBeginDrag}
        onScrollEndDrag={onScrollEndDrag}
        onMomentumScrollEnd={onScrollEndDrag}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={LIST_HEADER}
        ListFooterComponent={LIST_FOOTER}
      />
    ),
    [
      listRef,
      listRows,
      keepPosition,
      dataKey,
      routineRowType,
      emptyReplySize,
      estimatedListSize,
      estimatedItemSize,
      drawDistance,
      listStartsAtEnd,
      anchoredEndSpace,
      followsEnd,
      sharedValues,
      composerHeight,
      keyboardOffset,
      keyboardFreeze,
      keyboardLiftBehavior,
      onReady,
      onStartReached,
      contentContainerStyle,
      onContentSizeChange,
      onViewportLayout,
      onScrollBeginDrag,
      onScrollEndDrag,
    ],
  );
  const listHeader = (
    <>
      {hasOlder ? (
        <View className="h-13 items-center justify-center">
          {olderLoading ? (
            <View
              accessible
              accessibilityLabel={t("mobile.chat.history.loadingOlder")}
              accessibilityState={{ busy: true }}
            >
              <Spinner size="sm" color={themeMuted} />
            </View>
          ) : olderError ? (
            <View className="self-stretch px-4">
              <RetryLine
                message={t("mobile.chat.history.olderLoadFailed")}
                onRetry={onLoadOlder}
                retrying={!canLoadOlder}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      {historyState === "connecting" || historyState === "loading" ? (
        <View
          className="h-13 items-center justify-center"
          accessible
          accessibilityLabel={
            historyState === "connecting" ? t("mobile.chat.history.connecting") : t("mobile.chat.history.loading")
          }
          accessibilityState={{ busy: true }}
        >
          <Spinner size="sm" color={themeMuted} />
        </View>
      ) : historyState === "error" ? (
        <LoadFailedView title={t("mobile.chat.history.loadFailed")} onRetry={onRetryHistory} />
      ) : null}
    </>
  );
  const listFooter = (
    <>
      <Animated.View
        style={[motion.responseStyle, activitySpace.minHeight ? { minHeight: activitySpace.minHeight } : null]}
        onLayout={activitySpace.onLayout}
      >
        {activityRows.map((spec) => (
          <ChatActivityRow
            key={spec.key}
            spec={spec}
            foreground={foreground ?? themeForeground}
            muted={muted ?? themeMuted}
          />
        ))}
      </Animated.View>
      {silentProviderName && providerSilentMinutes !== null ? (
        <ProviderSilenceNotice provider={silentProviderName} minutes={providerSilentMinutes} />
      ) : null}
      {activityAccessory}
      {onRespondApproval && approvals.length ? (
        <View className="gap-3 pb-3">
          {approvals.map((approval) => (
            <ChatApprovalCard
              key={String(approval.requestId)}
              approval={approval}
              agentName={agentsById.get(approval.agentId)?.name ?? target.name}
              showAgentName={target.kind === "channel"}
              serverName={serverName}
              canAnswer={canSend}
              respond={(decision, scope) => onRespondApproval(approval, decision, scope)}
              allowsForRequest={allowsApprovalForRequest}
              readsWhole={readsWholeApprovals && onLoadWholeApproval !== undefined}
              loadWhole={() => onLoadWholeApproval?.(approval) ?? Promise.resolve()}
            />
          ))}
        </View>
      ) : null}
      {showStarter ? (
        <View className="gap-1 px-1 py-4">
          <Typography.Heading type="h4">{t("mobile.chat.starter.title")}</Typography.Heading>
          <Typography.Paragraph className="text-text-secondary">{t("mobile.chat.starter.body")}</Typography.Paragraph>
        </View>
      ) : null}
    </>
  );

  const pullStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -(pullShift?.get() ?? 0) }] }));
  const body = (
    <Animated.View
      onTouchStart={selectingMessageId ? onTouchStart : undefined}
      onTouchEnd={selectingMessageId ? onTouchEnd : undefined}
      style={[{ flex: 1 }, historyState === "ready" ? motion.historyStyle : undefined, pullStyle]}
      accessibilityElementsHidden={accessibilityHidden || (historyState === "ready" && !motion.historyVisible)}
      importantForAccessibility={
        !accessibilityHidden && (historyState !== "ready" || motion.historyVisible) ? "auto" : "no-hide-descendants"
      }
    >
      <ChatSolidSurfaceProvider surface={solidBubbleSurface}>
        <ChatImageViewerProvider serverId={target.serverId} images={images}>
          <ChatTagActionsContext value={openTaggedTab}>
            <HistoryShownContext value={historyState !== "ready" || motion.historyVisible}>
              <RoutineGroupsContext value={routineGroupsState}>
                <KeptOpenContext value={replySession.keptOpen}>
                  <ArrivalEntrancesContext value={entrances}>
                    <RowContext value={rowContext}>
                      <ChatSwipeGestureContext value={swipeGesture ?? null}>
                        <ChatTimeRevealContext value={timeReveal}>
                          <ChatTimesMountedContext value={timesMounted}>
                            <ListHeaderContext value={listHeader}>
                              <ListFooterContext value={listFooter}>
                                <RoutineOpenContext value={routineChat}>
                                  <ChatEventActionsContext value={eventActions}>
                                    <PreviewListContext value={listRef}>{list}</PreviewListContext>
                                  </ChatEventActionsContext>
                                </RoutineOpenContext>
                              </ListFooterContext>
                            </ListHeaderContext>
                          </ChatTimesMountedContext>
                        </ChatTimeRevealContext>
                      </ChatSwipeGestureContext>
                    </RowContext>
                  </ArrivalEntrancesContext>
                </KeptOpenContext>
              </RoutineGroupsContext>
            </HistoryShownContext>
          </ChatTagActionsContext>
        </ChatImageViewerProvider>
      </ChatSolidSurfaceProvider>
      {messageFiles.sheet}
    </Animated.View>
  );
  const pulled = pullGesture ? <GestureDetector gesture={pullGesture}>{body}</GestureDetector> : body;
  return swipeGesture ? (
    <GestureDetector gesture={swipeGesture}>
      <View style={{ flex: 1 }}>{pulled}</View>
    </GestureDetector>
  ) : (
    pulled
  );
}, sameListProps);
