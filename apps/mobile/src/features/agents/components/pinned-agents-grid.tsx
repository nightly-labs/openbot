import { Link } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { Children, createContext, memo, type PropsWithChildren, useContext, useMemo, useState } from "react";
import { View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, LinearTransition, ReduceMotion } from "react-native-reanimated";
import { useAgentChatPreview } from "@/features/agents/components/agent-chat-preview";
import { AgentAndroidMenu, AgentContextMenuLink } from "@/features/agents/components/agent-context-menu";
import { type AgentListRevealState, AgentListRowReveal } from "@/features/agents/components/agent-list-reveal";
import { pinnedTileEntering, pinnedTileExiting } from "@/features/agents/components/agent-pin-motion";
import { AgentUnreadBadge } from "@/features/agents/components/agent-unread-badge";
import { AgentWaitBadge, agentListStateLabel } from "@/features/agents/components/agent-wait-badge";
import { AgentWorkingBadge } from "@/features/agents/components/agent-working-badge";
import { AvatarCutout } from "@/features/agents/components/avatar-cutout";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import {
  AgentDragPreview,
  ChatDragArea,
  PIN_AREA_KEY,
  useChatDrag,
  useChatDropTarget,
  useHoldMenu,
} from "@/features/agents/components/chat-drag";
import { ChatLinkPressable } from "@/features/agents/components/chat-link-pressable";
import { PINNED_AVATAR_SIZE } from "@/features/agents/components/chat-row";
import { useAgentChatPrefetch } from "@/features/agents/components/use-agent-chat-prefetch";
import { agentOpenHref, useAgentOpenThread } from "@/features/agents/components/use-waiting-thread";
import {
  agentListWaitReason,
  useAgentListUnreadCount,
  useAgentListUnreadThreadCount,
  useAgentRowActivity,
} from "@/features/workspace/components/use-agent-activity";
import { useAgentRecord } from "@/features/workspace/components/use-agent-record";
import type { MobileAgent } from "@/features/workspace/context/mobile-workspace-context";
import { agentActivityMood } from "@/features/workspace/model/agent-activity";
import { isAndroid, longPressDelay } from "@/shared/lib/platform";
import { fitTallScript } from "@/shared/lib/tall-script";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const PINNED_LAYOUT = LinearTransition.duration(240).easing(EASE_OUT).reduceMotion(ReduceMotion.System);
const PINNED_ENTER = FadeIn.duration(180).easing(EASE_OUT).reduceMotion(ReduceMotion.System);
const PINNED_EXIT = FadeOut.duration(140).easing(EASE_OUT).reduceMotion(ReduceMotion.System);
const PINNED_COLUMNS = 4;
const PINNED_PADDING_X = 12;
const TILE_REVEAL_STYLE = { width: "100%", alignItems: "center" } as const;

const PinnedRevealContext = createContext<{ reveal: AgentListRevealState; index: number } | null>(null);

function PinnedReveal({
  reveal,
  index,
  children,
}: PropsWithChildren<{ reveal: AgentListRevealState | undefined; index: number }>) {
  const value = useMemo(() => (reveal ? { reveal, index } : null), [reveal, index]);
  return <PinnedRevealContext.Provider value={value}>{children}</PinnedRevealContext.Provider>;
}

export function PinnedAgentsGrid({
  agents,
  animateLayout = true,
  dropZone = false,
  reveal,
  revealOffset = 0,
  children,
}: PropsWithChildren<{
  agents: MobileAgent[];
  animateLayout?: boolean;
  dropZone?: boolean;
  reveal?: AgentListRevealState;
  revealOffset?: number;
}>) {
  const dropTarget = useChatDropTarget(PIN_AREA_KEY);
  return (
    <Animated.View layout={animateLayout ? PINNED_LAYOUT : undefined}>
      {agents.length > 0 || children ? (
        <Animated.View exiting={PINNED_EXIT} style={{ width: "100%" }}>
          <View
            ref={dropTarget}
            collapsable={false}
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              rowGap: 18,
              paddingHorizontal: PINNED_PADDING_X,
              paddingTop: 14,
              paddingBottom: 18,
            }}
          >
            {agents.map((agent, index) => (
              <PinnedReveal key={agent.id} reveal={reveal} index={revealOffset + index}>
                <PinnedAgentItem agent={agent} />
              </PinnedReveal>
            ))}
            {Children.map(children, (child, index) => (
              <PinnedReveal reveal={reveal} index={revealOffset + agents.length + index}>
                {child}
              </PinnedReveal>
            ))}
          </View>
        </Animated.View>
      ) : dropZone ? (
        <PinDropZone dropTarget={dropTarget} />
      ) : null}
    </Animated.View>
  );
}

function PinDropZone({ dropTarget }: { dropTarget: ReturnType<typeof useChatDropTarget> }) {
  const { t } = useText();
  const [border] = useThemeColor(["border"]);
  return (
    <Animated.View entering={PINNED_ENTER} exiting={PINNED_EXIT} style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
      <View
        ref={dropTarget}
        collapsable={false}
        className="h-24 items-center justify-center rounded-3xl border-2"
        style={{ borderColor: border, borderStyle: "dashed" }}
      >
        <Typography.Paragraph className="text-muted" style={typeScale.caption}>
          {t("mobile.agent.drag.pinHere")}
        </Typography.Paragraph>
      </View>
    </Animated.View>
  );
}

const PinnedAgentItem = memo(function PinnedAgentItem({ agent: listed }: { agent: MobileAgent }) {
  const agent = useAgentRecord(listed);
  const { t } = useText();
  const agentChatPreview = useAgentChatPreview(agent);
  const [menuKey, setMenuKey] = useState(0);
  const drag = useChatDrag("pin", () => ({
    chat: { kind: "agent", id: agent.id },
    pinned: true,
    name: agent.name,
    preview: <AgentDragPreview agent={agent} />,
  }));
  const holdMenu = useHoldMenu(drag, () => setMenuKey((key) => key + 1));
  const unreadCount = useAgentListUnreadCount(agent.id);
  const unreadThreads = useAgentListUnreadThreadCount(agent.id);
  const unreadTotal = unreadCount + unreadThreads;
  const activity = useAgentRowActivity(agent.id);
  const waitReason = agentListWaitReason(activity);
  const mood = agentActivityMood(activity);
  const { taskId: openThreadTaskId, unreadInThreads } = useAgentOpenThread(agent, activity, unreadCount, unreadThreads);
  const openHref = agentOpenHref(agent, openThreadTaskId);
  const prefetchChat = useAgentChatPrefetch(agent.id, agent.serverId, !openThreadTaskId);

  const openLabel = agent.title.trim()
    ? t("mobile.agent.list.openPinnedWithTitle", { name: agent.name, title: agent.title.trim() })
    : t("mobile.agent.list.openPinned", { name: agent.name });
  const trigger = (
    <ChatLinkPressable
      chatId={openThreadTaskId ?? agent.id}
      accessibilityLabel={agentListStateLabel(t, openLabel, waitReason, unreadTotal, unreadInThreads)}
      accessibilityRole="button"
      className="w-full items-center gap-2 px-1"
      onPressIn={openThreadTaskId ? undefined : agentChatPreview.onPressIn}
      onOpen={prefetchChat}
      delayLongPress={longPressDelay}
      onLongPress={holdMenu.onLongPress}
      onPressOut={holdMenu.onPressOut}
      style={({ pressed }) => ({ opacity: pressed ? 0.58 : 1 })}
    >
      <View style={{ width: PINNED_AVATAR_SIZE, height: PINNED_AVATAR_SIZE }}>
        <AvatarCutout
          size={PINNED_AVATAR_SIZE}
          badge={
            waitReason ? (
              <AgentWaitBadge reason={waitReason} size={22} />
            ) : mood === "working" ? (
              <AgentWorkingBadge avatarSize={PINNED_AVATAR_SIZE} />
            ) : unreadTotal > 0 ? (
              <AgentUnreadBadge count={unreadTotal} avatarSize={PINNED_AVATAR_SIZE} />
            ) : null
          }
        >
          <BloubAvatar
            agentId={agent.id}
            serverId={agent.serverId}
            hue={agent.avatarHue}
            color={agent.avatarColor}
            seed={agent.avatarSeed}
            avatarUrl={agent.avatarUrl}
            size={PINNED_AVATAR_SIZE}
            animateIdle={false}
            rings
            thinkingDots={false}
            activityMood={mood}
          />
        </AvatarCutout>
      </View>
      <Typography.Paragraph
        align="center"
        className="w-full text-text-secondary"
        numberOfLines={1}
        style={fitTallScript(typeScale.pinnedName, agent.name)}
      >
        {agent.name}
      </Typography.Paragraph>
      {agentChatPreview.measurer}
    </ChatLinkPressable>
  );
  return (
    <PinnedChatItem chatId={agent.id}>
      <ChatDragArea drag={drag} fill>
        {isAndroid ? (
          <View className="w-full">
            <Link href={openHref} asChild>
              <Link.Trigger>{trigger}</Link.Trigger>
            </Link>
            {menuKey > 0 ? <AgentAndroidMenu key={menuKey} agent={agent} onClose={() => setMenuKey(0)} /> : null}
          </View>
        ) : (
          <AgentContextMenuLink
            agent={agent}
            href={openHref}
            preview={openThreadTaskId ? null : agentChatPreview.preview}
          >
            {trigger}
          </AgentContextMenuLink>
        )}
      </ChatDragArea>
    </PinnedChatItem>
  );
});

export function PinnedChatItem({ chatId, children }: PropsWithChildren<{ chatId: string }>) {
  const place = useContext(PinnedRevealContext);
  const entering = useMemo(() => pinnedTileEntering(chatId), [chatId]);
  const exiting = useMemo(() => pinnedTileExiting(chatId), [chatId]);
  return (
    <Animated.View
      entering={entering}
      exiting={exiting}
      layout={PINNED_LAYOUT}
      style={{ width: `${100 / PINNED_COLUMNS}%`, alignItems: "center" }}
    >
      {place ? (
        <AgentListRowReveal index={place.index} reveal={place.reveal} style={TILE_REVEAL_STYLE}>
          {children}
        </AgentListRowReveal>
      ) : (
        children
      )}
    </Animated.View>
  );
}
