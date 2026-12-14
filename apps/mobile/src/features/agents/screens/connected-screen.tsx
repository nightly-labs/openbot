import type { LegendListRef } from "@legendapp/list/react-native";
import { AnimatedLegendList } from "@legendapp/list/reanimated";
import type { ChannelSummary, SidebarLayoutSnapshot } from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { GlassView } from "expo-glass-effect";
import { type Href, router, Stack, useIsFocused } from "expo-router";
import { Button, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import Ellipsis from "lucide-react-native/icons/ellipsis";
import EllipsisVertical from "lucide-react-native/icons/ellipsis-vertical";
import Layers3 from "lucide-react-native/icons/layers";
import MessagesSquare from "lucide-react-native/icons/messages-square";
import PanelLeft from "lucide-react-native/icons/panel-left";
import WifiOff from "lucide-react-native/icons/wifi-off";
import { memo, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewInstance,
  type ViewStyle,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { CROWD_TOP } from "@/features/agents/components/agent-crowd";
import {
  type AgentListRevealState,
  AgentListRowReveal,
  useAgentListReveal,
} from "@/features/agents/components/agent-list-reveal";
import { AgentListRow } from "@/features/agents/components/agent-list-row";
import { chatRowSlideIn, chatRowSlideOut, usePinMotion } from "@/features/agents/components/agent-pin-motion";
import { AgentUnreadGroupHeader, AgentWaitingGroupHeader } from "@/features/agents/components/agent-wait-badge";
import {
  AgentThreadReplies,
  AttentionQueueSection,
  attentionQueueEntries,
  type QueueEntry,
  splitAttentionQueue,
} from "@/features/agents/components/attention-queue-section";
import {
  ChatDragProvider,
  type ChatDragScreen,
  sectionDragKey,
  useChatDropTarget,
} from "@/features/agents/components/chat-drag";
import { ChatListRail } from "@/features/agents/components/chat-list-rail";
import { ChatRowActivationContext, createChatRowActivation } from "@/features/agents/components/chat-row-activation";
import { EmptyAgentsScene, type WelcomeHandOff } from "@/features/agents/components/empty-agents-scene";
import {
  HOME_CARD_RADIUS,
  HomeCardBackdrop,
  HomeCardRow,
  HomeCardTop,
  useHomeCard,
} from "@/features/agents/components/home-backdrop-card";
import {
  HomeListLiveSnapshotProvider,
  HomeThreadReadsPrefetch,
  useHomeListAgentSlice,
} from "@/features/agents/components/home-list-live-snapshot";
import { PinnedAgentsGrid } from "@/features/agents/components/pinned-agents-grid";
import { SidebarSectionHeader } from "@/features/agents/components/sidebar-section-header";
import { type ListDrag, useListOrderHold } from "@/features/agents/components/use-list-order-hold";
import {
  type ChatListRow as ChatListRowOf,
  channelAgentLookup,
  chatListRows,
  chatListSectionIds,
  sameChannelFace,
} from "@/features/agents/model/chat-list-rows";
import { useAttentionQueue } from "@/features/agents/model/use-attention-queue";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { serverOpenShown } from "@/features/analytics/server-open";
import {
  AppUpdateBlock,
  AppUpdateSpacer,
  useAppUpdateHeader,
} from "@/features/app-update/components/app-update-header";
import {
  OtaUpdateBlock,
  OtaUpdateSpacer,
  useOtaUpdateBanner,
} from "@/features/app-update/components/ota-update-banner";
import { useAppUpdate } from "@/features/app-update/model/app-update";
import { ChannelListRow } from "@/features/channels/components/channel-list";
import { useChannels } from "@/features/channels/components/use-channels";
import { useApplyThreadRead } from "@/features/chat/components/use-agent-thread-reads";
import { OnboardingFlow } from "@/features/onboarding/components/onboarding-flow";
import { useHomeOnboarding } from "@/features/onboarding/context/home-onboarding-context";
import { useRatingAskGate } from "@/features/rating-ask/model/use-rating-ask-gate";
import { perfMarks } from "@/features/screen-metrics/perf-marks";
import { workloadProbe } from "@/features/screen-metrics/workload-probe";
import {
  HOME_SEARCH_HEIGHT,
  HomeSearchBar,
  HomeSearchList,
  HomeSearchResults,
  useHomeSearch,
} from "@/features/search/components/home-search";
import { setHomeSearchUnavailable } from "@/features/search/model/home-search-request";
import { useAppDrawer } from "@/features/servers/components/app-drawer-shell";
import { PlanLimitsHeaderButton } from "@/features/servers/components/plan-limits-header-button";
import { usePlanLimits } from "@/features/servers/model/plan-limits";
import { saveChatOrderPreference, useChatOrderPreference } from "@/features/settings/model/chat-order";
import { useMutedAgentIds } from "@/features/settings/model/notification-levels";
import { ConnectionHeaderStatus } from "@/features/workspace/components/connection-header-status";
import { useWaitingAgentIds } from "@/features/workspace/components/use-agent-activity";
import { useHomeThreadState } from "@/features/workspace/components/use-home-thread-state";
import { useUnreadAgentIds, useUnreadCounts } from "@/features/workspace/components/use-live-workspace";
import {
  type MobileAgent,
  type MobileWorkspaceActions,
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { canAddChatPin } from "@/features/workspace/model/agent-pins";
import type { DropChange } from "@/features/workspace/model/chat-drag";
import { sameAgentsApartFromMessage, sameAgentsApartFromPreview } from "@/features/workspace/model/directory-agents";
import { showsOnline } from "@/features/workspace/model/server-status";
import {
  MOBILE_CHAT_ORDERS,
  type MobileChatOrder,
  type MobileSidebarItem,
  mobileChatOrderSortsSections,
  mobileChatsOutsideFolders,
  mobileSidebarItems,
  mobileUnreadItems,
  mobileWaitingItems,
} from "@/features/workspace/model/sidebar-layout";
import { SplitPaneLayers, useColumnWidth, useSplitLayout } from "@/shared/components/adaptive-split";
import { AndroidBlurTarget } from "@/shared/components/android-header-blur";
import { useAppLoadingOverlay, useScreenLoadingLabel } from "@/shared/components/app-loading-overlay";
import { CornerSafeArea } from "@/shared/components/corner-safe-area";
import { ElementSlot, useElementSlot } from "@/shared/components/element-slot";
import { LargeTitleBar, useLargeTitleScroll } from "@/shared/components/large-title";
import { type MenuAction, MenuView } from "@/shared/components/menu-view";
import { LoadFailedView, RetryLine } from "@/shared/components/states/state-views";
import { useChromeGlass } from "@/shared/lib/chrome-glass";
import { haptics } from "@/shared/lib/haptics";
import { BAR_BUTTON_SIZE, NATIVE_BAR_HEIGHT, useBarTop } from "@/shared/lib/native-bar";
import { isAndroid, isIOS } from "@/shared/lib/platform";
import { currentText, useText } from "@/shared/lib/text";
import { MIRROR_IN_RTL } from "@/shared/lib/text-direction";
import { useLiquidGlass } from "@/shared/lib/use-liquid-glass";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const ONBOARDING_EXIT = FadeOut.duration(220).easing(EASE_OUT);
const LIST_REFLOW = LinearTransition.duration(240).easing(EASE_OUT).reduceMotion(ReduceMotion.System);
const CARD_MOVE = { duration: 240, easing: EASE_OUT, reduceMotion: ReduceMotion.Never };
const LIST_DRAW_DISTANCE = 800;
const LIST_DRAG_DRAW_DISTANCE = 4000;
const LIST_ROW_SIZE = 68;

interface ChatRowTarget {
  agent?: MobileAgent;
  channel?: ChannelSummary;
  serverId?: string;
  channelAgents?: ReadonlyMap<string, MobileAgent>;
}

function CollapsingRow({ collapsed, children }: { collapsed: boolean; children: ReactNode }) {
  const [initiallyExpanded] = useState(!collapsed);
  const [contentMounted, setContentMounted] = useState(!collapsed);
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null);
  const [settled, setSettled] = useState(!collapsed);
  const height = useSharedValue(0);
  useLayoutEffect(() => {
    if (!collapsed) setContentMounted(true);
    else setSettled(false);
    if (measuredHeight === null) return;
    let active = true;
    const releaseContent = () => {
      if (active) setContentMounted(false);
    };
    const settle = () => {
      if (active) setSettled(true);
    };
    height.set(
      withTiming(
        collapsed ? 0 : measuredHeight,
        {
          duration: 240,
          easing: EASE_OUT,
          reduceMotion: ReduceMotion.System,
        },
        (finished) => {
          if (!finished) return;
          scheduleOnRN(collapsed ? releaseContent : settle);
        },
      ),
    );
    return () => {
      active = false;
      cancelAnimation(height);
    };
  }, [collapsed, height, measuredHeight]);
  const bodyStyle = useAnimatedStyle(() => ({
    height: measuredHeight === null && initiallyExpanded ? undefined : height.get(),
    overflow: "hidden",
  }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity:
      measuredHeight !== null && measuredHeight > 0
        ? Math.min(1, Math.max(0, height.get() / measuredHeight))
        : initiallyExpanded
          ? 1
          : 0,
  }));

  const resting = !collapsed && (settled || (measuredHeight === null && initiallyExpanded));

  return (
    <Animated.View
      style={resting ? undefined : bodyStyle}
      pointerEvents={collapsed ? "none" : "auto"}
      accessibilityElementsHidden={collapsed}
      importantForAccessibility={collapsed ? "no-hide-descendants" : "auto"}
    >
      {contentMounted ? (
        <Animated.View
          style={resting ? undefined : [{ position: "absolute", top: 0, left: 0, right: 0 }, contentStyle]}
          onLayout={({ nativeEvent }) => {
            const nextHeight = nativeEvent.layout.height;
            if (resting) height.set(nextHeight);
            setMeasuredHeight(nextHeight);
          }}
        >
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const HomeAgentListRow = memo(function HomeAgentListRow({
  agent,
  leftInset,
  rightInset,
}: {
  agent: MobileAgent;
  leftInset: number;
  rightInset: number;
}) {
  const liveSlice = useHomeListAgentSlice(agent.id);
  return <AgentListRow agent={agent} leftInset={leftInset} rightInset={rightInset} liveSlice={liveSlice} />;
});

const TransitioningChatRow = memo(function TransitioningChatRow({
  agent,
  channel,
  serverId,
  channelAgents,
  index,
  reveal,
  collapsed,
  replies,
}: ChatRowTarget & {
  index: number;
  reveal: AgentListRevealState;
  collapsed: boolean;
  replies?: readonly QueueEntry[] | undefined;
}) {
  const motion = usePinMotion(agent?.id ?? channel?.id ?? "");
  return (
    <CollapsingRow collapsed={collapsed}>
      <Animated.View
        collapsable={false}
        entering={motion === "unpin" ? chatRowSlideIn : undefined}
        exiting={motion === "pin" ? chatRowSlideOut : undefined}
      >
        <AgentListRowReveal index={index} reveal={reveal} skip={motion === "unpin"}>
          {agent ? (
            <>
              <HomeAgentListRow agent={agent} leftInset={15} rightInset={24} />
              {replies && serverId ? <AgentThreadReplies serverId={serverId} entries={replies} /> : null}
            </>
          ) : channel && serverId && channelAgents ? (
            <ChannelListRow
              channel={channel}
              serverId={serverId}
              agents={channelAgents}
              leftInset={15}
              rightInset={24}
            />
          ) : null}
        </AgentListRowReveal>
      </Animated.View>
    </CollapsingRow>
  );
});

function SectionDropTarget({ sectionId, children }: { sectionId: string; children: ReactNode }) {
  const ref = useChatDropTarget(sectionDragKey(sectionId));
  return (
    <View ref={ref} collapsable={false}>
      {children}
    </View>
  );
}

function applyChatDrop(workspace: MobileWorkspaceActions, serverId: string, change: DropChange) {
  if (change.pins && !workspace.setChatPins(serverId, change.pins)) return;
  if (!change.move) return;
  workspace.moveSidebarChat(serverId, change.move).catch((error: unknown) => {
    const text = currentText();
    showFailureAlert(
      error,
      "turn",
      text.t("mobile.agent.section.moveFailed"),
      text.errorMessage(error, text.t("mobile.agent.section.tryAgain")),
    );
  });
}

const CHAT_ORDER_LABEL = {
  manual: "mobile.agent.home.sort.manual",
  recent: "mobile.agent.home.sort.recent",
  "unread-group": "mobile.agent.home.sort.unreadGroup",
  "unread-first": "mobile.agent.home.sort.unreadFirst",
} as const satisfies Record<MobileChatOrder, MobileTextKey>;

function changeChatOrder(order: MobileChatOrder): void {
  if (order === useChatOrderPreference.getState().order) return;
  void haptics.selection();
  void saveChatOrderPreference(order).catch(() => undefined);
}

type ChatListRow = ChatListRowOf<MobileSidebarItem>;

const NO_CHAT_IDS: ReadonlySet<string> = new Set();
const NO_ROWS: readonly ChatListRow[] = [];
const NO_SECTION_IDS: readonly string[] = [];
const NO_REPLY_ENTRIES: ReadonlyMap<string, readonly QueueEntry[]> = new Map();

function sameReplyEntries(
  previous: ReadonlyMap<string, readonly QueueEntry[]>,
  next: ReadonlyMap<string, readonly QueueEntry[]>,
): boolean {
  if (previous === next) return true;
  if (previous.size !== next.size) return false;
  for (const [agentId, entries] of next) {
    const kept = previous.get(agentId);
    if (
      !kept ||
      kept.length !== entries.length ||
      entries.some(
        (entry, index) =>
          entry.item !== kept[index]?.item ||
          entry.kind !== kept[index]?.kind ||
          !sameChannelFace(kept[index]?.agent, entry.agent),
      )
    )
      return false;
  }
  return true;
}
const NO_WAITING_AGENT_IDS: ReadonlySet<string> = new Set();

function listRowKey(row: ChatListRow) {
  return row.key;
}

const HEADER_RIPPLE = { borderless: true, radius: 20 } as const;
const PANE_BAR_HEIGHT = NATIVE_BAR_HEIGHT;

function HeaderGlass({
  glass,
  capsule = false,
  children,
}: {
  glass: ViewStyle;
  capsule?: boolean;
  children: ReactNode;
}) {
  const liquidGlass = useLiquidGlass();
  if (isAndroid) {
    return (
      <View className="size-10 items-center justify-center overflow-hidden rounded-full" style={glass}>
        {children}
      </View>
    );
  }
  return (
    <GlassView
      glassEffectStyle={liquidGlass ? "regular" : "none"}
      style={{
        alignItems: "center",
        backgroundColor: liquidGlass ? "transparent" : glass.backgroundColor,
        borderCurve: "continuous",
        borderRadius: BAR_BUTTON_SIZE / 2,
        height: BAR_BUTTON_SIZE,
        justifyContent: "center",
        minWidth: BAR_BUTTON_SIZE,
        overflow: "hidden",
        paddingHorizontal: capsule ? 4 : 0,
      }}
    >
      {children}
    </GlassView>
  );
}

function HeaderIconButton({
  accessibilityLabel,
  glass,
  children,
  onPress,
}: {
  accessibilityLabel: string;
  glass: ViewStyle;
  children: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={HEADER_RIPPLE}
      className="size-12 items-center justify-center rounded-full"
      style={({ pressed }) => (isIOS && pressed ? { opacity: 0.6 } : undefined)}
      onPress={onPress}
    >
      <HeaderGlass glass={glass}>{children}</HeaderGlass>
    </Pressable>
  );
}

function openFromMenu(href: Href): void {
  void haptics.impact("soft");
  router.push(href);
}

export function ConnectedScreen({ variant = "screen" }: { variant?: "screen" | "pane" }) {
  const pane = variant === "pane";
  const { t, sourceText } = useText();
  const { isLoaderPresent } = useAppLoadingOverlay();
  const { openDrawer } = useAppDrawer();
  const workspace = useMobileWorkspaceReader();
  const chatOrder = useChatOrderPreference((state) => state.order);
  const sameListedAgents = chatOrder === "manual" ? sameAgentsApartFromMessage : sameAgentsApartFromPreview;
  const sidebarByServer = useMobileWorkspaceSelector((current) => current.sidebarByServer);
  const agents = useMobileWorkspaceSelector((current) => current.agents, sameListedAgents);
  const activeAgents = useMobileWorkspaceSelector((current) => current.activeAgents, sameListedAgents);
  const activeServer = useMobileWorkspaceSelector((current) => current.activeServer);
  const hiddenAgents = useMobileWorkspaceSelector((current) => current.hiddenAgents, sameListedAgents);
  const markAllRead = useMobileWorkspaceSelector((current) => current.markAllRead);
  const applyThreadRead = useApplyThreadRead();
  const pinnedAgentIds = useMobileWorkspaceSelector((current) => current.pinnedAgentIds);
  const pinnedChannelIds = useMobileWorkspaceSelector((current) => current.pinnedChannelIds);
  const folderPins = useMobileWorkspaceSelector((current) => current.folderPinsByServer[current.activeServer.id]);
  const hiddenChannelIds = useMobileWorkspaceSelector((current) => current.hiddenChannelIds);
  const serverDirectoryError = useMobileWorkspaceSelector((current) => current.serverDirectoryError);
  const serverDirectoryState = useMobileWorkspaceSelector((current) => current.serverDirectoryState);
  const servers = useMobileWorkspaceSelector((current) => current.servers);
  const collapsedSectionIds = useMobileWorkspaceSelector((current) => current.collapsedSectionIds);
  const channels = useChannels(activeServer.id);
  const keptChannelAgents = useRef<ReadonlyMap<string, MobileAgent> | null>(null);
  const channelAgents = useMemo(() => {
    keptChannelAgents.current = channelAgentLookup(keptChannelAgents.current, agents, activeServer.id);
    return keptChannelAgents.current;
  }, [agents, activeServer.id]);
  const [foreground, muted] = useThemeColor(["foreground", "muted"]);
  const buttonGlass = useChromeGlass({ shadow: isIOS });
  const barBlurTarget = useRef<ViewInstance>(null);
  const iconColor = String(foreground);
  const mutedColor = String(muted);
  const hasSelectedServer = servers.some((server) => server.id === activeServer.id);
  const planLimits = usePlanLimits(activeServer.id);
  const showsPlanLimits = hasSelectedServer && planLimits.rows.length > 0;
  const showLoader =
    (serverDirectoryState === "loading" && servers.length === 0) ||
    (hasSelectedServer && activeServer.initialConnectionPending && channelAgents.size === 0);
  const chatOrderReady = useChatOrderPreference((state) => state.ready);
  const listReady = !showLoader && !isLoaderPresent && chatOrderReady;
  const onboarding = useHomeOnboarding();
  const onboardingReady = onboarding.active && !isLoaderPresent;
  const [welcomeHandOff, setWelcomeHandOff] = useState<WelcomeHandOff | null>(null);
  useEffect(() => {
    if (welcomeHandOff) setWelcomeHandOff(null);
  }, [welcomeHandOff]);
  const headerActions = listReady && !onboarding.active;
  useScreenLoadingLabel(
    "/connected",
    showLoader && !onboarding.active
      ? t(hasSelectedServer ? "mobile.agent.home.connecting" : "mobile.agent.home.loadingServers")
      : null,
  );
  const pinnedAgents = useMemo(() => {
    const byId = new Map(activeAgents.map((agent) => [agent.id, agent]));
    return pinnedAgentIds.flatMap((agentId) => byId.get(agentId) ?? []);
  }, [activeAgents, pinnedAgentIds]);
  const openChannels = useMemo(
    () => channels.channels.filter((channel) => !channel.archived && !hiddenChannelIds.includes(channel.id)),
    [channels.channels, hiddenChannelIds],
  );
  const pinnedChannels = useMemo(() => {
    const byId = new Map(openChannels.map((channel) => [channel.id, channel]));
    return pinnedChannelIds.flatMap((channelId) => byId.get(channelId) ?? []);
  }, [openChannels, pinnedChannelIds]);
  const hasHiddenChats =
    hiddenAgents.length > 0 ||
    channels.channels.some((channel) => !channel.archived && hiddenChannelIds.includes(channel.id));
  const hasPins = pinnedAgents.length + pinnedChannels.length > 0;
  const hasDeletedChannels = channels.supported && channels.channels.some((channel) => channel.archived);
  const unreadAgentIds = useUnreadAgentIds();
  const hasUnread = useMemo(() => {
    const unread = new Set(unreadAgentIds);
    return (
      channels.channels.some((channel) => channel.unreadCount > 0) ||
      agents.some((agent) => agent.serverId === activeServer.id && unread.has(agent.id))
    );
  }, [agents, activeServer.id, unreadAgentIds, channels.channels]);
  const mutedAgentIds = useMutedAgentIds(activeServer.id);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const activeServerOnline = showsOnline(activeServer);
  const homeThreadReadsEnabled = useMobileWorkspaceSelector(
    (current) =>
      current.servers.some((server) => server.id === activeServer.id && server.state === "online") &&
      current.canReadThreads(activeServer.id),
  );
  const showsPublishHint =
    activeServer.role === "owner" &&
    activeServer.hosted === false &&
    !activeServer.initialConnectionPending &&
    (activeServer.state === "offline" || activeServer.state === "connecting");
  const markAllChatsRead = () => {
    if (!canMarkAllRead) return;
    void haptics.impact("soft");
    setMarkingAllRead(true);
    const threadReads = [...replyEntries.values()].flat().flatMap(({ item }) =>
      item.taskId && item.messageId
        ? [
            workspace()
              .markAgentThreadRead(
                { agentId: item.agentId, taskId: item.taskId, throughMessageId: item.messageId },
                activeServer.id,
              )
              .then((state) => applyThreadRead(activeServer.id, item.agentId, state)),
          ]
        : [],
    );
    void Promise.all([markAllRead(), ...threadReads])
      .catch((error: unknown) =>
        showFailureAlert(
          error,
          "settings",
          currentText().t("mobile.workspace.alert.markAllReadTitle"),
          currentText().t("mobile.workspace.alert.markAllReadBody"),
        ),
      )
      .finally(() => setMarkingAllRead(false));
  };
  const unpinnedAgents = useMemo(() => {
    const pinned = new Set(pinnedAgentIds);
    return activeAgents.filter((agent) => !pinned.has(agent.id));
  }, [activeAgents, pinnedAgentIds]);
  const sidebar = sidebarByServer[activeServer.id];
  const attentionQueue = useAttentionQueue(activeServer.id);
  const { needs: queueEntries, replies: allReplyEntries } = useMemo(
    () => splitAttentionQueue(attentionQueueEntries(attentionQueue.data, activeAgents)),
    [attentionQueue.data, activeAgents],
  );
  const keptReplyEntries = useRef<ReadonlyMap<string, readonly QueueEntry[]>>(NO_REPLY_ENTRIES);
  const replyEntries = useMemo<ReadonlyMap<string, readonly QueueEntry[]>>(() => {
    const next =
      mutedAgentIds.size === 0
        ? allReplyEntries
        : new Map([...allReplyEntries].filter(([agentId]) => !mutedAgentIds.has(agentId)));
    keptReplyEntries.current = sameReplyEntries(keptReplyEntries.current, next) ? keptReplyEntries.current : next;
    return keptReplyEntries.current;
  }, [allReplyEntries, mutedAgentIds]);
  const listedUnreadAgentIds = useMemo(() => {
    const unread = replyEntries.size === 0 ? unreadAgentIds : [...new Set([...unreadAgentIds, ...replyEntries.keys()])];
    return mutedAgentIds.size === 0 ? unread : unread.filter((agentId) => !mutedAgentIds.has(agentId));
  }, [unreadAgentIds, replyEntries, mutedAgentIds]);
  const canMarkAllRead = (hasUnread || replyEntries.size > 0) && !markingAllRead && activeServerOnline;
  const queueAgentIds = useMemo<ReadonlySet<string>>(
    () => (queueEntries.length > 0 ? new Set(queueEntries.map((entry) => entry.agent.id)) : NO_WAITING_AGENT_IDS),
    [queueEntries],
  );
  const listedWaitingAgentIds = useWaitingAgentIds();
  const queueShown =
    attentionQueue.supported &&
    !attentionQueue.isPending &&
    (attentionQueue.online || attentionQueue.data !== undefined);
  const waitingAgentIds = queueShown ? NO_WAITING_AGENT_IDS : listedWaitingAgentIds;
  const agentIdsOutOfList = queueShown ? queueAgentIds : listedWaitingAgentIds;
  const unreadChatIds = useMemo(
    () =>
      chatOrder === "manual" || chatOrder === "recent"
        ? NO_CHAT_IDS
        : new Set<string>([
            ...listedUnreadAgentIds,
            ...openChannels.filter((channel) => channel.unreadCount > 0).map((channel) => channel.id),
          ]),
    [chatOrder, listedUnreadAgentIds, openChannels],
  );
  const [dragging, setDragging] = useState(false);
  const sortedItems = useMemo(() => {
    const layout = sidebar?.layout ?? null;
    const listedAgents = unpinnedAgents.filter((agent) => !agentIdsOutOfList.has(agent.id));
    const listedChannels = openChannels.filter((channel) => !pinnedChannelIds.includes(channel.id));
    const unread = unreadChatIds;
    const aside = chatOrder === "unread-group" ? mobileChatsOutsideFolders(layout, unread) : null;
    return [
      ...mobileWaitingItems(
        layout,
        unpinnedAgents.filter((agent) => waitingAgentIds.has(agent.id)),
      ),
      ...(aside
        ? mobileUnreadItems(
            layout,
            listedAgents.filter((agent) => aside.has(agent.id)),
            listedChannels.filter((channel) => aside.has(channel.id)),
          )
        : []),
      ...mobileSidebarItems(layout, listedAgents, listedChannels, undefined, t, {
        recent: chatOrder === "recent",
        unreadFirst: chatOrder === "unread-first" ? unread : null,
        aside,
        folderPins,
      }),
    ];
  }, [
    sidebar?.layout,
    unpinnedAgents,
    waitingAgentIds,
    agentIdsOutOfList,
    openChannels,
    pinnedChannelIds,
    folderPins,
    chatOrder,
    unreadChatIds,
    t,
  ]);
  const listDrag: ListDrag = dragging ? (chatOrder === "manual" ? "live" : "frozen") : null;
  const { hold: orderHold, items } = useListOrderHold(sortedItems, listDrag);
  const insets = useSafeAreaInsets();
  const barTop = useBarTop();
  const focused = useIsFocused();
  const homeCard = useHomeCard();
  const cardBackground = String(useThemeColor("background"));
  const [stageHeight, setStageHeight] = useState(0);
  const cardEdge = useSharedValue(-1);
  const cardServer = useSharedValue("");
  const scroll = useLargeTitleScroll(pane ? { headerHeight: barTop + PANE_BAR_HEIGHT } : undefined);
  const { headerHeight } = scroll;
  const search = useHomeSearch();
  const searchBarOffset = Math.max(0, headerHeight - insets.top);
  const listServerId = activeServer.id;
  useEffect(() => {
    if (listServerId) scroll.scrolled.set(0);
  }, [listServerId, scroll.scrolled]);
  useEffect(() => {
    if (listReady && hasSelectedServer) serverOpenShown(listServerId, activeServerOnline ? "live" : "saved");
  }, [listReady, hasSelectedServer, listServerId, activeServerOnline]);
  const showAgentsScene =
    hasSelectedServer &&
    activeServerOnline &&
    activeAgents.length === 0 &&
    items.length === 0 &&
    !hasPins &&
    !sidebar?.error;
  const addAgent = () => {
    void haptics.impact("soft");
    router.push("/add-agent");
  };
  const sceneShows = listReady && showAgentsScene;
  const searchShows = listReady && hasSelectedServer && !onboarding.active && !sceneShows;
  const appUpdate = useAppUpdate();
  const updateHeader = useAppUpdateHeader(searchShows && appUpdate?.kind === "store" ? appUpdate : null);
  const otaBanner = useOtaUpdateBanner(searchShows && appUpdate?.kind === "ready" ? appUpdate : null);
  useRatingAskGate(!pane && searchShows && !search.open && !updateHeader.shown && !otaBanner.update);
  const { open: searchOpen, closeSearch } = search;
  useEffect(() => {
    if (!searchShows && searchOpen) closeSearch();
  }, [searchShows, searchOpen, closeSearch]);
  const updateExpanded = updateHeader.expanded;
  useEffect(() => {
    setHomeSearchUnavailable(listReady && (!searchShows || updateExpanded));
    return () => setHomeSearchUnavailable(false);
  }, [listReady, searchShows, updateExpanded]);
  const finishGate = onboarding.finish;
  const finishOnboarding = useCallback(
    (welcome?: WelcomeHandOff) => {
      setWelcomeHandOff(welcome ?? null);
      finishGate();
    },
    [finishGate],
  );
  const listReveal = useAgentListReveal(listReady, activeServer.id);
  const cardMotionOff = listReveal.reducedMotion;
  const layoutStage = useCallback(
    (height: number) => {
      const edge = height - HOME_CARD_RADIUS;
      const serverId = activeServer.id;
      if (cardServer.get() === serverId || cardEdge.get() < 0 || cardMotionOff) {
        cancelAnimation(cardEdge);
        cardEdge.set(edge);
        cardServer.set(serverId);
        setStageHeight(height);
        return;
      }
      setStageHeight((current) => Math.max(current, height));
      cardEdge.set(
        withTiming(edge, CARD_MOVE, (finished) => {
          if (!finished) return;
          cardServer.set(serverId);
          scheduleOnRN(setStageHeight, height);
        }),
      );
    },
    [activeServer.id, cardEdge, cardMotionOff, cardServer],
  );
  const [collapseLayout, setCollapseLayout] = useState<SidebarLayoutSnapshot | null>(null);
  const unreadCounts = useUnreadCounts();
  const activeAgentIds = useMemo(() => activeAgents.map((agent) => agent.id), [activeAgents]);
  useHomeThreadState(activeServer.id, activeAgentIds);
  const keptRows = useRef<{ serverId: string; rows: readonly ChatListRow[] }>({ serverId: "", rows: NO_ROWS });
  const rowsServerId = activeServer.id;
  const rows = useMemo(() => {
    const previous = keptRows.current.serverId === rowsServerId ? keptRows.current.rows : NO_ROWS;
    const next = chatListRows(
      { items, collapsedSectionIds, unreadAgentIds: listedUnreadAgentIds, unreadCounts },
      previous,
    );
    keptRows.current = { serverId: rowsServerId, rows: next };
    return next;
  }, [items, collapsedSectionIds, listedUnreadAgentIds, unreadCounts, rowsServerId]);
  const [rowActivation] = useState(createChatRowActivation);
  useEffect(() => {
    if (!listServerId) return;
    rowActivation.reset();
    orderHold.cancel();
  }, [rowActivation, orderHold, listServerId]);
  useEffect(() => {
    rowActivation.setKeys(rows.map(listRowKey));
  }, [rowActivation, rows]);
  const startListTouch = useCallback(() => {
    rowActivation.onTouchStart();
    orderHold.onTouchStart();
  }, [rowActivation, orderHold]);
  const endListTouch = useCallback(
    (event: GestureResponderEvent) => {
      rowActivation.onTouchEnd(event);
      orderHold.onTouchEnd(event);
    },
    [rowActivation, orderHold],
  );
  const keptSectionIds = useRef<readonly string[]>(NO_SECTION_IDS);
  const visibleSectionIds = useMemo(() => {
    keptSectionIds.current = chatListSectionIds(rows, keptSectionIds.current);
    return keptSectionIds.current;
  }, [rows]);
  const sidebarLayout = sidebar?.layout ?? null;
  const serverId = activeServer.id;
  const toggleSection = useCallback(
    (sectionId: string) => {
      setCollapseLayout(sidebarLayout);
      workspace().toggleSectionCollapsed(serverId, sectionId, sidebarLayout?.order ?? []);
    },
    [serverId, sidebarLayout, workspace],
  );
  const rowOffset = hasPins ? 1 + pinnedAgents.length + pinnedChannels.length : 0;
  const renderRow = useCallback(
    ({ item: row, index }: { item: ChatListRow; index: number }) => {
      const { item } = row;
      return item.kind === "waiting" ? (
        <AgentListRowReveal index={index + rowOffset} reveal={listReveal}>
          <AgentWaitingGroupHeader count={item.count} />
        </AgentListRowReveal>
      ) : item.kind === "unread" ? (
        <AgentListRowReveal index={index + rowOffset} reveal={listReveal}>
          <AgentUnreadGroupHeader count={item.count} />
        </AgentListRowReveal>
      ) : item.kind === "section" ? (
        <CollapsingRow collapsed={row.hidden}>
          <AgentListRowReveal index={index + rowOffset} reveal={listReveal}>
            <SectionDropTarget sectionId={item.id}>
              <SidebarSectionHeader
                key={`${serverId}:${item.id}`}
                id={item.id}
                name={item.name}
                title={item.title}
                parentName={item.parentName}
                custom={item.custom}
                empty={item.empty}
                unread={row.unread}
                visibleSectionIds={visibleSectionIds}
                collapsed={row.folderCollapsed}
                first={row.first}
                onToggle={toggleSection}
              />
            </SectionDropTarget>
          </AgentListRowReveal>
        </CollapsingRow>
      ) : item.kind === "channel" ? (
        <TransitioningChatRow
          channel={item.channel}
          serverId={serverId}
          channelAgents={channelAgents}
          index={index + rowOffset}
          reveal={listReveal}
          collapsed={row.hidden}
        />
      ) : (
        <TransitioningChatRow
          agent={item.agent}
          serverId={serverId}
          replies={replyEntries.get(item.agent.id)}
          index={index + rowOffset}
          reveal={listReveal}
          collapsed={row.hidden}
        />
      );
    },
    [serverId, channelAgents, listReveal, rowOffset, toggleSection, visibleSectionIds, replyEntries],
  );
  const renderItem = useCallback(
    (info: { item: ChatListRow; index: number }) => (
      <HomeCardRow
        card={homeCard}
        background={cardBackground}
        serverId={serverId}
        cardServer={cardServer}
        settled={listReveal.finished}
      >
        {renderRow(info)}
      </HomeCardRow>
    ),
    [renderRow, homeCard, cardBackground, serverId, cardServer, listReveal.finished],
  );
  const listRef = useRef<LegendListRef>(null);
  const listOffset = useSharedValue(Number.NaN);
  const listSharedValues = useMemo(() => ({ scrollOffset: listOffset }), [listOffset]);
  const columnWidth = useColumnWidth();
  const windowSize = useWindowDimensions();
  const estimatedListSize = useMemo(
    () => ({ width: columnWidth, height: windowSize.height }),
    [columnWidth, windowSize.height],
  );
  const scrolledValue = scroll.scrolled;
  const offsetRest = scroll.ownsInset ? 0 : -headerHeight;
  useAnimatedReaction(
    () => listOffset.get(),
    (offset, previous) => {
      if (previous === null || Number.isNaN(previous)) return;
      scrolledValue.set(offset - offsetRest);
    },
    [offsetRest],
  );
  const dragScroll = useRef({ offset: 0, content: 0, viewport: 0 });
  const scrollRest = scroll.ownsInset ? 0 : -headerHeight;
  const pinCount = pinnedAgentIds.length + pinnedChannelIds.length;
  const editableLayout = activeServerOnline ? sidebarLayout : null;
  const dragScreen = useMemo<ChatDragScreen>(
    () => ({
      items,
      pins: [
        ...pinnedAgents.map((agent) => ({ kind: "agent" as const, id: agent.id })),
        ...pinnedChannels.map((channel) => ({ kind: "channel" as const, id: channel.id })),
      ],
      collapsedSectionIds,
      drops: editableLayout === null ? "none" : mobileChatOrderSortsSections(chatOrder) ? "folders" : "positions",
      canPin: canAddChatPin(pinCount),
      scrollInsets: { top: headerHeight, bottom: insets.bottom + HOME_SEARCH_HEIGHT },
      beginScroll: () => {
        dragScroll.current.offset = scroll.scrolled.get() + scrollRest;
      },
      scrollBy: (delta) => {
        const state = dragScroll.current;
        const end = Math.max(scrollRest, state.content - state.viewport + (scroll.ownsInset ? 0 : insets.bottom));
        const offset = Math.min(end, Math.max(scrollRest, state.offset + delta));
        if (Math.abs(offset - state.offset) < 0.5) return false;
        state.offset = offset;
        void listRef.current?.scrollToOffset({ offset, animated: false });
        return true;
      },
      onDraggingChange: setDragging,
      onDrop: (_dragged, _target, change) => applyChatDrop(workspace(), serverId, change),
      readPins: () => workspace().readChatPins(serverId),
      layout: () => editableLayout,
    }),
    [
      items,
      pinnedAgents,
      pinnedChannels,
      collapsedSectionIds,
      editableLayout,
      chatOrder,
      pinCount,
      headerHeight,
      insets.bottom,
      scroll.scrolled,
      scroll.ownsInset,
      scrollRest,
      serverId,
      workspace,
    ],
  );
  const optionsActions = useMemo<MenuAction[]>(() => {
    const chatActions: MenuAction[] = [
      ...(hasSelectedServer
        ? [
            {
              id: "sort",
              title: t("mobile.agent.home.sort.title"),
              subactions: MOBILE_CHAT_ORDERS.map(
                (order): MenuAction => ({
                  id: `sort:${order}`,
                  title: t(CHAT_ORDER_LABEL[order]),
                  state: order === chatOrder ? "on" : "off",
                }),
              ),
            } satisfies MenuAction,
            {
              id: "mark-all-read",
              title: t("mobile.agent.home.markAllRead"),
              attributes: { disabled: !canMarkAllRead },
            },
          ]
        : []),
      ...(hasHiddenChats ? [{ id: "hidden-chats", title: t("mobile.agent.hidden.title") }] : []),
      ...(hasDeletedChannels ? [{ id: "deleted-chats", title: t("mobile.app.route.deletedChannels") }] : []),
    ];
    return [
      {
        id: "add",
        title: "",
        displayInline: true,
        subactions: [
          { id: "add-agent", title: t("mobile.agent.home.addAgent") },
          ...(sidebar?.layout ? [{ id: "add-section", title: t("mobile.agent.sectionForm.newTitle") }] : []),
          ...(channels.supported ? [{ id: "add-channel", title: t("mobile.agent.home.newChannel") }] : []),
        ],
      },
      ...(chatActions.length > 0 ? [{ id: "chats", title: "", displayInline: true, subactions: chatActions }] : []),
    ];
  }, [
    hasHiddenChats,
    hasDeletedChannels,
    hasSelectedServer,
    canMarkAllRead,
    channels.supported,
    sidebar?.layout,
    chatOrder,
    t,
  ]);

  const onPressOption = (event: string) => {
    if (event === "add-section") router.push({ pathname: "/section-form", params: { serverId: activeServer.id } });
    if (event === "add-agent") router.push("/add-agent");
    if (event === "add-channel") router.push({ pathname: "/add-channel", params: { serverId: activeServer.id } });
    if (event === "hidden-chats") router.push("/hidden-chats");
    if (event === "deleted-chats") router.push({ pathname: "/deleted-chats", params: { serverId: activeServer.id } });
    if (event === "mark-all-read") markAllChatsRead();
    const order = MOBILE_CHAT_ORDERS.find((candidate) => event === `sort:${candidate}`);
    if (order) changeChatOrder(order);
  };
  const openServersButton = (
    <HeaderIconButton accessibilityLabel={t("mobile.agent.home.openServers")} glass={buttonGlass} onPress={openDrawer}>
      <PanelLeft color={iconColor} size={22} style={MIRROR_IN_RTL} />
    </HeaderIconButton>
  );
  const headerLeading = (
    <View className={pane ? "min-w-0 flex-1 flex-row items-center gap-2" : "flex-row items-center gap-2"}>
      {openServersButton}
      <ConnectionHeaderStatus server={hasSelectedServer ? activeServer : undefined} fill={pane} />
    </View>
  );
  const headerTrailing = (
    <View className="shrink-0 flex-row items-center gap-1">
      {showsPlanLimits ? (
        isAndroid ? (
          <PlanLimitsHeaderButton
            serverId={activeServer.id}
            rows={planLimits.rows}
            accounts={planLimits.accounts}
            disabled={!planLimits.online}
            androidGlass={buttonGlass}
          />
        ) : (
          <HeaderGlass glass={buttonGlass} capsule>
            <PlanLimitsHeaderButton
              serverId={activeServer.id}
              rows={planLimits.rows}
              accounts={planLimits.accounts}
              disabled={!planLimits.online}
              androidGlass={buttonGlass}
            />
          </HeaderGlass>
        )
      ) : null}
      <MenuView
        actions={optionsActions}
        onPressAction={(event) => onPressOption(event.nativeEvent.event)}
        style={{ height: 48, width: 48 }}
      >
        <View
          accessibilityLabel={t("mobile.agent.home.chatOptions")}
          accessibilityRole="button"
          accessible
          className="size-12 items-center justify-center"
        >
          <HeaderGlass glass={buttonGlass}>
            {isAndroid ? <EllipsisVertical color={iconColor} size={22} /> : <Ellipsis color={iconColor} size={22} />}
          </HeaderGlass>
        </View>
      </MenuView>
    </View>
  );

  const leadingSlot = useElementSlot(headerLeading);
  const trailingSlot = useElementSlot(headerTrailing);
  const renderHeaderLeading = useCallback(() => <ElementSlot slot={leadingSlot} />, [leadingSlot]);
  const renderHeaderTrailing = useCallback(() => <ElementSlot slot={trailingSlot} />, [trailingSlot]);
  const headerActionsShown = isAndroid && headerActions && !search.open;
  const onboardingShown = onboarding.active;
  const screenOptions = useMemo(
    () => ({
      headerShown: !onboardingShown,
      headerLeft: headerActionsShown ? renderHeaderLeading : undefined,
      headerRight: headerActionsShown ? renderHeaderTrailing : undefined,
      headerTintColor: foreground,
      headerTransparent: true,
      scrollEdgeEffects: { top: "hidden" as const },
      title: "",
    }),
    [onboardingShown, headerActionsShown, renderHeaderLeading, renderHeaderTrailing, foreground],
  );

  const railTree = pane ? (
    <ChatListRail
      header={openServersButton}
      pinnedAgents={pinnedAgents}
      pinnedChannels={pinnedChannels}
      items={items}
      serverId={activeServer.id}
      channelAgents={channelAgents}
      headerHeight={PANE_BAR_HEIGHT}
    />
  ) : null;

  const listTree = (
    <View className="flex-1 bg-background">
      <AndroidBlurTarget target={barBlurTarget} surface="canvas">
        {homeCard && !onboarding.active && !sceneShows ? (
          <HomeCardBackdrop
            height={headerHeight + stageHeight}
            top={headerHeight}
            edge={cardEdge}
            scrolled={scroll.scrolled}
            background={cardBackground}
            active={focused}
          />
        ) : null}
        <HomeSearchList search={search} barHeight={searchBarOffset}>
          {onboarding.active ? null : sceneShows ? (
            <EmptyAgentsScene
              onAddAgent={addAgent}
              style={{ paddingTop: insets.top + CROWD_TOP, paddingBottom: insets.bottom + 12 }}
              afterWelcome={welcomeHandOff}
            />
          ) : listReady ? (
            <HomeListLiveSnapshotProvider
              serverId={activeServer.id}
              online={activeServerOnline}
              agentIds={activeAgentIds}
              threadReadsEnabled={homeThreadReadsEnabled}
            >
              <HomeThreadReadsPrefetch serverId={activeServer.id} agentIds={activeAgentIds} />
              <ChatDragProvider screen={dragScreen}>
                <ChatRowActivationContext value={rowActivation}>
                  <AnimatedLegendList
                    key={activeServer.id}
                    ref={listRef}
                    scrollEnabled={!dragging}
                    onLayout={(event) => {
                      dragScroll.current.viewport = event.nativeEvent.layout.height;
                      listReveal.onLayout();
                    }}
                    onContentSizeChange={(_width, height) => {
                      dragScroll.current.content = height;
                      if (rows.length > 0) {
                        workloadProbe?.listShown();
                        perfMarks.cacheStage("list");
                      }
                    }}
                    itemLayoutAnimation={
                      listReveal.finished && sidebar?.layout !== collapseLayout ? LIST_REFLOW : undefined
                    }
                    className={homeCard ? "flex-1" : "flex-1 bg-background"}
                    style={{ marginLeft: insets.left, marginRight: insets.right }}
                    alwaysBounceVertical={false}
                    contentContainerStyle={{
                      paddingTop: scroll.ownsInset ? headerHeight : 0,
                      paddingBottom: insets.bottom + HOME_SEARCH_HEIGHT + 24,
                      ...(items.length > 0 ? null : { flexGrow: 1 }),
                    }}
                    sharedValues={listSharedValues}
                    contentInsetAdjustmentBehavior={scroll.ownsInset ? "never" : "always"}
                    data={rows}
                    keyExtractor={listRowKey}
                    renderItem={renderItem}
                    recycleItems={false}
                    estimatedItemSize={LIST_ROW_SIZE}
                    estimatedListSize={estimatedListSize}
                    drawDistance={dragging ? LIST_DRAG_DRAW_DISTANCE : LIST_DRAW_DISTANCE}
                    onViewableItemsChanged={rowActivation.showVisible}
                    onTouchStart={startListTouch}
                    onTouchEnd={endListTouch}
                    onTouchCancel={endListTouch}
                    onScrollBeginDrag={orderHold.onScrollBeginDrag}
                    onScrollEndDrag={orderHold.onScrollEndDrag}
                    onMomentumScrollBegin={orderHold.onMomentumScrollBegin}
                    onMomentumScrollEnd={orderHold.onMomentumScrollEnd}
                    ListHeaderComponent={
                      <View onLayout={(event) => layoutStage(event.nativeEvent.layout.height)}>
                        <AgentListRowReveal index={0} reveal={listReveal}>
                          {hasSelectedServer ? (
                            <AppUpdateSpacer header={updateHeader} headerHeight={headerHeight} />
                          ) : null}
                          {hasSelectedServer ? <OtaUpdateSpacer banner={otaBanner} /> : null}
                          {sidebar?.error ? (
                            <View className="px-4">
                              <RetryLine
                                message={sourceText(sidebar.error)}
                                onRetry={() =>
                                  void workspace()
                                    .refreshServer(activeServer.id)
                                    .catch(() => undefined)
                                }
                              />
                            </View>
                          ) : null}
                          {channels.supported && channels.error && !channels.listed ? (
                            <View className="px-4">
                              <RetryLine
                                message={t("mobile.channel.list.loadFailed")}
                                retrying={channels.loading}
                                onRetry={() => void channels.store.refresh(activeServer.id)}
                              />
                            </View>
                          ) : null}
                        </AgentListRowReveal>
                        <PinnedAgentsGrid
                          agents={pinnedAgents}
                          animateLayout={!updateHeader.moving && !otaBanner.moving}
                          dropZone={dragging && !hasPins}
                          reveal={listReveal}
                          revealOffset={1}
                        >
                          {pinnedChannels.length > 0
                            ? pinnedChannels.map((channel) => (
                                <ChannelListRow
                                  key={channel.id}
                                  channel={channel}
                                  serverId={activeServer.id}
                                  agents={channelAgents}
                                  pinned
                                />
                              ))
                            : null}
                        </PinnedAgentsGrid>
                        {queueShown ? (
                          <AttentionQueueSection
                            serverId={activeServer.id}
                            queue={attentionQueue}
                            entries={queueEntries}
                            replies={replyEntries}
                          />
                        ) : null}
                        <HomeCardTop
                          card={homeCard}
                          background={cardBackground}
                          serverId={activeServer.id}
                          cardServer={cardServer}
                          settled={listReveal.finished}
                        />
                      </View>
                    }
                    ListEmptyComponent={
                      serverDirectoryState === "error" && servers.length === 0 ? (
                        <LoadFailedView
                          icon={WifiOff}
                          title={t("mobile.agent.home.serversFailed")}
                          message={
                            serverDirectoryError
                              ? sourceText(serverDirectoryError)
                              : t("mobile.agent.home.serversFailedBody")
                          }
                          onRetry={() =>
                            void workspace()
                              .refreshServers()
                              .catch(() => undefined)
                          }
                        />
                      ) : servers.length === 0 ? (
                        <View className="flex-1 items-center justify-center gap-5 px-8 py-16">
                          <View className="size-16 items-center justify-center rounded-3xl bg-control">
                            <Layers3 color={mutedColor} size={28} />
                          </View>
                          <View className="items-center gap-1.5">
                            <Typography.Heading type="h4">{t("mobile.agent.home.noServers")}</Typography.Heading>
                            <Typography.Paragraph align="center" className="text-text-secondary">
                              {t("mobile.agent.home.noServersBody")}
                            </Typography.Paragraph>
                          </View>
                          <Button size="md" variant="secondary" onPress={openDrawer}>
                            <Button.Label>{t("mobile.agent.home.openServers")}</Button.Label>
                          </Button>
                        </View>
                      ) : !hasSelectedServer ? (
                        <View className="flex-1 items-center justify-center gap-5 px-8 py-16">
                          <Typography.Heading type="h4">{t("mobile.agent.home.chooseServer")}</Typography.Heading>
                          <Button size="md" variant="secondary" onPress={openDrawer}>
                            <Button.Label>{t("mobile.agent.home.openServers")}</Button.Label>
                          </Button>
                        </View>
                      ) : activeAgents.length === 0 && !activeServerOnline ? (
                        <View className="flex-1 items-center justify-center gap-5 px-8 py-16">
                          <WifiOff color={mutedColor} size={28} />
                          <View className="items-center gap-1.5">
                            <Typography.Heading type="h4">{t("mobile.agent.home.waiting")}</Typography.Heading>
                            <Typography.Paragraph align="center" className="text-text-secondary">
                              {showsPublishHint
                                ? t("mobile.agent.home.waitingOwnerBody", { name: activeServer.name })
                                : t("mobile.agent.home.waitingBody")}
                            </Typography.Paragraph>
                          </View>
                        </View>
                      ) : activeAgents.length === 0 ? (
                        <EmptyAgentsScene onAddAgent={addAgent} />
                      ) : undefined
                    }
                  />
                </ChatRowActivationContext>
              </ChatDragProvider>
            </HomeListLiveSnapshotProvider>
          ) : null}
        </HomeSearchList>
      </AndroidBlurTarget>

      {onboarding.active ? null : (
        <LargeTitleBar scroll={scroll} blurTarget={barBlurTarget} androidSurfaceOnScroll={homeCard}>
          <AppUpdateBlock header={updateHeader} scroll={scroll} hidden={search.open} />
          <OtaUpdateBlock banner={otaBanner} scroll={scroll} hidden={search.open} />
        </LargeTitleBar>
      )}

      {searchShows ? <HomeSearchResults search={search} barHeight={searchBarOffset} /> : null}

      {searchShows && !updateHeader.expanded ? <HomeSearchBar search={search} /> : null}

      {onboardingReady ? (
        <Animated.View exiting={ONBOARDING_EXIT} style={StyleSheet.absoluteFill}>
          <OnboardingFlow onFinish={finishOnboarding} />
        </Animated.View>
      ) : null}

      {pane ? (
        headerActions && !search.open ? (
          <CornerSafeArea
            cornerAdaptation="horizontal"
            style={{ position: "absolute", top: barTop, left: 0, right: 0, height: PANE_BAR_HEIGHT }}
          >
            {(barInsets) => (
              <View
                className="flex-1 flex-row items-center justify-between gap-2"
                pointerEvents="box-none"
                style={{
                  paddingLeft: barInsets.left + (isIOS ? 16 : 4),
                  paddingRight: barInsets.right + (isIOS ? 16 : 4),
                }}
              >
                {headerLeading}
                {headerTrailing}
              </View>
            )}
          </CornerSafeArea>
        ) : null
      ) : null}

      {pane ? null : <Stack.Screen options={screenOptions} />}

      {isIOS && headerActions && !pane ? (
        <>
          <Stack.Toolbar placement="left">
            <Stack.Toolbar.Button icon="sidebar.leading" hidden={search.open} onPress={openDrawer} />
            <Stack.Toolbar.View hidesSharedBackground hidden={search.open}>
              <ConnectionHeaderStatus server={hasSelectedServer ? activeServer : undefined} />
            </Stack.Toolbar.View>
          </Stack.Toolbar>
          <Stack.Toolbar placement="right">
            <Stack.Toolbar.View hidden={search.open || !showsPlanLimits}>
              <PlanLimitsHeaderButton
                serverId={activeServer.id}
                rows={planLimits.rows}
                accounts={planLimits.accounts}
                disabled={!planLimits.online}
                androidGlass={buttonGlass}
              />
            </Stack.Toolbar.View>
            <Stack.Toolbar.Menu
              icon="ellipsis"
              accessibilityLabel={t("mobile.agent.home.chatOptions")}
              separateBackground
              hidden={search.open}
            >
              <Stack.Toolbar.Menu inline>
                <Stack.Toolbar.MenuAction icon="plus.circle" onPress={() => openFromMenu("/add-agent")}>
                  {t("mobile.agent.home.addAgent")}
                </Stack.Toolbar.MenuAction>
                {sidebar?.layout ? (
                  <Stack.Toolbar.MenuAction
                    icon="folder.badge.plus"
                    onPress={() => openFromMenu({ pathname: "/section-form", params: { serverId: activeServer.id } })}
                  >
                    {t("mobile.agent.sectionForm.newTitle")}
                  </Stack.Toolbar.MenuAction>
                ) : null}
                {channels.supported ? (
                  <Stack.Toolbar.MenuAction
                    icon="number"
                    onPress={() => openFromMenu({ pathname: "/add-channel", params: { serverId: activeServer.id } })}
                  >
                    {t("mobile.agent.home.newChannel")}
                  </Stack.Toolbar.MenuAction>
                ) : null}
              </Stack.Toolbar.Menu>
              {hasSelectedServer || hasHiddenChats || hasDeletedChannels ? (
                <Stack.Toolbar.Menu inline>
                  {hasSelectedServer ? (
                    <Stack.Toolbar.Menu icon="arrow.up.arrow.down" title={t("mobile.agent.home.sort.title")}>
                      {MOBILE_CHAT_ORDERS.map((order) => (
                        <Stack.Toolbar.MenuAction
                          key={order}
                          isOn={order === chatOrder}
                          onPress={() => changeChatOrder(order)}
                        >
                          {t(CHAT_ORDER_LABEL[order])}
                        </Stack.Toolbar.MenuAction>
                      ))}
                    </Stack.Toolbar.Menu>
                  ) : null}
                  {hasSelectedServer ? (
                    <Stack.Toolbar.MenuAction
                      icon="envelope.open"
                      disabled={!canMarkAllRead}
                      onPress={markAllChatsRead}
                    >
                      {t("mobile.agent.home.markAllRead")}
                    </Stack.Toolbar.MenuAction>
                  ) : null}
                  {hasHiddenChats ? (
                    <Stack.Toolbar.MenuAction icon="eye.slash" onPress={() => openFromMenu("/hidden-chats")}>
                      {t("mobile.agent.hidden.title")}
                    </Stack.Toolbar.MenuAction>
                  ) : null}
                  {hasDeletedChannels ? (
                    <Stack.Toolbar.MenuAction
                      icon="trash"
                      onPress={() =>
                        openFromMenu({ pathname: "/deleted-chats", params: { serverId: activeServer.id } })
                      }
                    >
                      {t("mobile.app.route.deletedChannels")}
                    </Stack.Toolbar.MenuAction>
                  ) : null}
                </Stack.Toolbar.Menu>
              ) : null}
            </Stack.Toolbar.Menu>
          </Stack.Toolbar>
        </>
      ) : null}
    </View>
  );
  return pane ? <SplitPaneLayers list={listTree} rail={railTree} /> : listTree;
}

function NoChatOpen() {
  const { t } = useText();
  const muted = useThemeColor("muted");
  return (
    <View className="flex-1 items-center justify-center gap-5 bg-background px-8">
      <Stack.Screen options={{ headerShown: false, title: "" }} />
      <View className="size-16 items-center justify-center rounded-3xl bg-control">
        <MessagesSquare color={String(muted)} size={28} />
      </View>
      <View className="items-center gap-1.5">
        <Typography.Heading type="h4">{t("mobile.agent.home.noChatOpen")}</Typography.Heading>
        <Typography.Paragraph align="center" className="text-text-secondary">
          {t("mobile.agent.home.noChatOpenBody")}
        </Typography.Paragraph>
      </View>
    </View>
  );
}

export function ConnectedRoute() {
  return useSplitLayout() ? <NoChatOpen /> : <ConnectedScreen />;
}
