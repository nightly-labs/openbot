import { markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import { type Href, Link } from "expo-router";
import { Typography } from "heroui-native";
import { memo, useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { useAgentChatPreview } from "@/features/agents/components/agent-chat-preview";
import { AgentAndroidMenu, AgentContextMenuLink } from "@/features/agents/components/agent-context-menu";
import { AgentPinSwipeRow } from "@/features/agents/components/agent-pin-swipe-row";
import { AgentUnreadBadge } from "@/features/agents/components/agent-unread-badge";
import { AgentWaitBadge, AgentWaitChip, agentListStateLabel } from "@/features/agents/components/agent-wait-badge";
import { AgentWorkingBadge } from "@/features/agents/components/agent-working-badge";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { AgentDragPreview, useChatDrag, useHoldMenu } from "@/features/agents/components/chat-drag";
import { ChatLinkPressable } from "@/features/agents/components/chat-link-pressable";
import { useChatRowBackground } from "@/features/agents/components/chat-list-pane-context";
import { CHAT_ROW_AVATAR_SIZE, ChatRowHeading, ChatRowTime } from "@/features/agents/components/chat-row";
import { useChatRowDormant } from "@/features/agents/components/chat-row-activation";
import type { HomeListAgentLiveSlice } from "@/features/agents/components/home-list-live-snapshot";
import { useAgentChatPrefetch } from "@/features/agents/components/use-agent-chat-prefetch";
import { useChatFolderPinMark } from "@/features/agents/components/use-chat-folder-pin";
import { useChatPinToggle } from "@/features/agents/components/use-chat-pin-toggle";
import { agentOpenHref, useAgentOpenThread } from "@/features/agents/components/use-waiting-thread";
import { useWaitingChannel, waitingChannelHref } from "@/features/channels/components/use-waiting-channel";
import {
  agentListWaitReason,
  useAgentListUnreadCount,
  useAgentListUnreadThreadCount,
  useAgentRowActivity,
} from "@/features/workspace/components/use-agent-activity";
import { useAgentRecord } from "@/features/workspace/components/use-agent-record";
import { type MobileAgent, useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { agentActivityMood, type MobileAgentActivity } from "@/features/workspace/model/agent-activity";
import { canToggleChatPin } from "@/features/workspace/model/agent-pins";
import { isAndroid, longPressDelay } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { lineDirectionStyle } from "@/shared/lib/text-direction";
import { typeScale } from "@/shared/lib/type-scale";

function agentRowHref(
  agent: MobileAgent,
  waitingChannelId: string | undefined,
  waitingThreadTaskId: string | null,
  activity: MobileAgentActivity | undefined,
): Href {
  if (waitingChannelId && activity) return waitingChannelHref(waitingChannelId, agent.serverId, agent.id, activity);
  return agentOpenHref(agent, waitingThreadTaskId);
}

interface AgentListRowProps {
  agent: MobileAgent;
  leftInset?: number;
  rightInset?: number;
  liveSlice?: HomeListAgentLiveSlice;
}

export const AgentListRow = memo(function AgentListRow({
  agent: listed,
  leftInset = 20,
  rightInset = 20,
  liveSlice,
}: AgentListRowProps) {
  const agent = useAgentRecord(listed);
  const pinBlocked = useMobileWorkspaceSelector(
    ({ pinnedAgentIds, pinnedChannelIds }) => !canToggleChatPin(pinnedAgentIds, pinnedChannelIds, agent.id),
  );
  const { toggleAgentPin } = useChatPinToggle();
  const dormant = useChatRowDormant(`agent:${agent.id}`);
  const [menuKey, setMenuKey] = useState(0);
  const drag = useChatDrag("row", () => ({
    chat: { kind: "agent", id: agent.id },
    pinned: false,
    name: agent.name,
    preview: <AgentDragPreview agent={agent} />,
  }));
  const openMenu = useCallback(() => setMenuKey((key) => key + 1), []);
  const closeMenu = useCallback(() => setMenuKey(0), []);
  const holdMenu = useHoldMenu(drag, openMenu);
  const agentId = agent.id;
  const pinFromSwipe = useCallback(
    (withHaptic: boolean) => toggleAgentPin(agentId, { haptic: withHaptic }),
    [toggleAgentPin, agentId],
  );
  const pinFromAccessibility = useCallback(() => toggleAgentPin(agentId), [toggleAgentPin, agentId]);
  return (
    <AgentPinSwipeRow agentName={agent.name} pinBlocked={pinBlocked} onPin={pinFromSwipe} drag={drag} dormant={dormant}>
      {liveSlice ? (
        <AgentRowBody
          agent={agent}
          dormant={dormant}
          leftInset={leftInset}
          rightInset={rightInset}
          menuKey={menuKey}
          onMenuClose={closeMenu}
          onLongPress={holdMenu.onLongPress}
          onPressOut={holdMenu.onPressOut}
          onPin={pinFromAccessibility}
          activity={liveSlice.activity}
          unreadCount={liveSlice.unreadCount}
          unreadThreads={liveSlice.threadUnreadCount}
        />
      ) : (
        <AgentRowBodyWithHooks
          agent={agent}
          dormant={dormant}
          leftInset={leftInset}
          rightInset={rightInset}
          menuKey={menuKey}
          onMenuClose={closeMenu}
          onLongPress={holdMenu.onLongPress}
          onPressOut={holdMenu.onPressOut}
          onPin={pinFromAccessibility}
        />
      )}
    </AgentPinSwipeRow>
  );
});

type AgentRowBodyProps = {
  agent: MobileAgent;
  dormant: boolean;
  leftInset: number;
  rightInset: number;
  menuKey: number;
  onMenuClose: () => void;
  onLongPress: () => void;
  onPressOut: () => void;
  onPin: () => void;
  activity: MobileAgentActivity | undefined;
  unreadCount: number;
  unreadThreads: number;
};

function AgentRowBodyWithHooks(props: Omit<AgentRowBodyProps, "activity" | "unreadCount" | "unreadThreads">) {
  const activity = useAgentRowActivity(props.agent.id);
  const unreadCount = useAgentListUnreadCount(props.agent.id);
  const unreadThreads = useAgentListUnreadThreadCount(props.agent.id);
  return <AgentRowBody {...props} activity={activity} unreadCount={unreadCount} unreadThreads={unreadThreads} />;
}

const AgentRowBody = memo(function AgentRowBody({
  agent,
  dormant,
  leftInset,
  rightInset,
  menuKey,
  onMenuClose,
  onLongPress,
  onPressOut,
  onPin,
  activity,
  unreadCount,
  unreadThreads,
}: AgentRowBodyProps) {
  const { t } = useText();
  const background = useChatRowBackground(agent.id);
  const folderPinned = useChatFolderPinMark(agent.serverId, "agent", agent.id);
  const agentChatPreview = useAgentChatPreview(agent);
  const waitingChannel = useWaitingChannel(activity, agent.serverId);
  const lastMessage = useMemo(() => markdownPreviewText(agent.preview), [agent.preview]);
  const unreadTotal = unreadCount + unreadThreads;
  const waitReason = agentListWaitReason(activity);
  const mood = agentActivityMood(activity);
  const { taskId: openThreadTaskId, unreadInThreads } = useAgentOpenThread(agent, activity, unreadCount, unreadThreads);
  const previewLine = waitingChannel
    ? t("mobile.chat.channelWork.waiting", { channel: waitingChannel.name })
    : unreadInThreads
      ? t("mobile.agent.list.unreadThreads", { count: unreadThreads })
      : lastMessage;
  const opensMainChat = !waitingChannel && !openThreadTaskId;
  const openHref = agentRowHref(agent, waitingChannel?.id, openThreadTaskId, activity);
  const prefetchChat = useAgentChatPrefetch(agent.id, agent.serverId, opensMainChat);
  const bloub = (
    <BloubAvatar
      agentId={agent.id}
      serverId={agent.serverId}
      hue={agent.avatarHue}
      color={agent.avatarColor}
      seed={agent.avatarSeed}
      avatarUrl={agent.avatarUrl}
      size={CHAT_ROW_AVATAR_SIZE}
      animateIdle={false}
      paused={dormant}
      rings
      thinkingDots={false}
      activityMood={mood}
    />
  );
  const waitBadge = waitReason ? (
    <AgentWaitBadge reason={waitReason} />
  ) : mood === "working" ? (
    <AgentWorkingBadge avatarSize={CHAT_ROW_AVATAR_SIZE} ringColor={background} still={dormant} />
  ) : unreadTotal > 0 ? (
    <AgentUnreadBadge count={unreadTotal} avatarSize={CHAT_ROW_AVATAR_SIZE} ringColor={background} />
  ) : null;
  const avatar = (
    <View style={{ width: CHAT_ROW_AVATAR_SIZE, height: CHAT_ROW_AVATAR_SIZE }}>
      {bloub}
      {waitBadge}
    </View>
  );
  const openLabel = agent.title.trim()
    ? t("mobile.agent.list.openWithTitle", { name: agent.name, title: agent.title.trim() })
    : t("mobile.agent.list.open", { name: agent.name });

  const row = (
    <ChatLinkPressable
      chatId={waitingChannel?.id ?? openThreadTaskId ?? agent.id}
      accessibilityLabel={
        folderPinned
          ? `${agentListStateLabel(t, openLabel, waitReason, unreadTotal, unreadInThreads)}, ${t("mobile.agent.pin.pinnedInFolder")}`
          : agentListStateLabel(t, openLabel, waitReason, unreadTotal, unreadInThreads)
      }
      accessibilityRole="button"
      accessibilityActions={[{ name: "pin", label: t("mobile.agent.pin.pinNamed", { name: agent.name }) }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === "pin") onPin();
      }}
      className="w-full"
      onPressIn={opensMainChat ? agentChatPreview.onPressIn : undefined}
      onOpen={prefetchChat}
      delayLongPress={longPressDelay}
      onLongPress={onLongPress}
      onPressOut={onPressOut}
    >
      {({ pressed }) => (
        <View
          className="min-h-17 w-full flex-row items-center gap-3.5 py-1"
          style={{
            backgroundColor: background,
            opacity: pressed ? 0.58 : 1,
            paddingLeft: leftInset,
            paddingRight: rightInset,
          }}
        >
          {avatar}
          <View className="min-w-0 flex-1 gap-0.5">
            <ChatRowHeading
              name={agent.name}
              title={agent.title.trim()}
              folderPinned={folderPinned}
              trailing={waitReason ? <AgentWaitChip reason={waitReason} /> : <ChatRowTime label={agent.updatedLabel} />}
            />
            <Typography.Paragraph
              className="text-text-secondary"
              numberOfLines={1}
              style={[typeScale.chatDetail, lineDirectionStyle(previewLine)]}
            >
              {previewLine}
            </Typography.Paragraph>
          </View>
          {agentChatPreview.measurer}
        </View>
      )}
    </ChatLinkPressable>
  );
  return isAndroid ? (
    <View>
      <Link href={openHref} asChild>
        <Link.Trigger>{row}</Link.Trigger>
      </Link>
      {menuKey > 0 ? <AgentAndroidMenu key={menuKey} agent={agent} onClose={onMenuClose} /> : null}
    </View>
  ) : (
    <AgentContextMenuLink
      agent={agent}
      href={openHref}
      preview={opensMainChat ? agentChatPreview.preview : null}
      dormant={dormant}
    >
      {row}
    </AgentContextMenuLink>
  );
});
