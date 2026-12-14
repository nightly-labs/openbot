import { agentNotificationLevelMap } from "@openbot/contracts/ipc";
import type { MobileTranslate } from "@openbot/i18n/mobile";
import { type Href, Link, router } from "expo-router";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useUniwind } from "uniwind";
import { useChatFolderPin } from "@/features/agents/components/use-chat-folder-pin";
import { useChatPinToggle } from "@/features/agents/components/use-chat-pin-toggle";
import { useChatSectionMenu } from "@/features/agents/components/use-chat-section-menu";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import {
  setSyncedNotificationLevels,
  showAgentNotificationLevel,
  useSyncedNotificationLevels,
} from "@/features/settings/model/notification-levels";
import { useAgentUnread } from "@/features/workspace/components/use-live-workspace";
import {
  type MobileAgent,
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { canToggleChatPin } from "@/features/workspace/model/agent-pins";
import { type MenuAction, type MenuComponentRef, MenuView } from "@/shared/components/menu-view";
import { copyWithHaptic } from "@/shared/lib/clipboard";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";

type AgentMenuTarget = Pick<MobileAgent, "id" | "serverId" | "name">;

function useAgentMenuActions(agent: AgentMenuTarget, sectionMenuMounted = true) {
  const workspace = useMobileWorkspaceReader();
  const { toggleAgentPin } = useChatPinToggle();
  const sectionMenu = useChatSectionMenu(agent.serverId, agent.id, sectionMenuMounted);
  const isPinned = useMobileWorkspaceSelector(({ pinnedAgentIds }) => pinnedAgentIds.includes(agent.id));
  const canPin = useMobileWorkspaceSelector(({ pinnedAgentIds, pinnedChannelIds }) =>
    canToggleChatPin(pinnedAgentIds, pinnedChannelIds, agent.id),
  );
  const { folderPinShown, folderPinned, toggleFolderPin } = useChatFolderPin(
    agent.serverId,
    "agent",
    agent.id,
    isPinned,
  );
  const canPublish = useMobileWorkspaceSelector(({ canPublishAgent }) => canPublishAgent(agent.serverId));
  const isUnread = useAgentUnread(agent.id);
  const levels = useSyncedNotificationLevels((state) => state.servers[agent.serverId]);
  const canMute =
    useMobileWorkspaceSelector(({ canSetAgentNotificationLevel }) => canSetAgentNotificationLevel(agent.serverId)) &&
    levels !== undefined;
  const isMuted = levels ? agentNotificationLevelMap(levels).get(agent.id) === "nothing" : false;
  const actionPending = useRef(false);
  const { t } = useText();

  const { id: agentId, serverId, name } = agent;
  const runAgentAction = useCallback(
    async (action: "delete" | "duplicate") => {
      if (actionPending.current) return;
      actionPending.current = true;
      try {
        if (action === "delete") await workspace().deleteAgent(agentId, serverId);
        else await workspace().duplicateAgent(agentId);
        void haptics.notification();
      } catch (error) {
        const text = currentText();
        showFailureAlert(
          error,
          "agent",
          text.t(action === "delete" ? "mobile.agent.menu.deleteFailed" : "mobile.agent.menu.duplicateFailed"),
          text.errorMessage(error, text.t("mobile.agent.menu.actionFailed")),
        );
      } finally {
        actionPending.current = false;
      }
    },
    [workspace, agentId, serverId],
  );

  const handlePin = useCallback(() => toggleAgentPin(agentId), [toggleAgentPin, agentId]);

  const handleCopyId = useCallback(() => copyWithHaptic(agentId), [agentId]);

  const handleDelete = useCallback(() => {
    showConfirmSheet(t("mobile.agent.menu.deleteTitle", { name }), t("mobile.agent.menu.deleteBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () => {
          void runAgentAction("delete");
        },
      },
    ]);
  }, [t, name, runAgentAction]);

  const handleRead = useCallback(() => {
    if (isUnread) workspace().markAgentRead(agentId);
    else workspace().markAgentUnread(agentId);
    void haptics.selection();
  }, [isUnread, workspace, agentId]);
  const handleMute = useCallback(() => {
    void haptics.selection();
    const level = isMuted ? null : "nothing";
    const undo = showAgentNotificationLevel(serverId, agentId, level);
    workspace()
      .setAgentNotificationLevel({ agentId, level }, serverId)
      .then((snapshot) => setSyncedNotificationLevels(serverId, snapshot))
      .catch((error: unknown) => {
        undo();
        const text = currentText();
        showFailureAlert(
          error,
          "agent",
          text.t("mobile.agent.notifications.failed"),
          text.errorMessage(error, text.t("mobile.agent.notifications.failedBody")),
        );
      });
  }, [isMuted, serverId, agentId, workspace]);
  const handleHide = useCallback(() => {
    workspace().hideAgent(agentId);
    void haptics.impact();
  }, [workspace, agentId]);
  const handleInfo = useCallback(
    () => router.push({ pathname: "/agent-info/[agentId]", params: { agentId, serverId } }),
    [agentId, serverId],
  );
  const handlePublish = useCallback(
    () => router.push({ pathname: "/agent-info/[agentId]/publish", params: { agentId, serverId } }),
    [agentId, serverId],
  );
  const handleDuplicate = useCallback(() => {
    void runAgentAction("duplicate");
  }, [runAgentAction]);
  return {
    isPinned,
    isUnread,
    canPin,
    folderPinShown,
    folderPinned,
    toggleFolderPin,
    canMute,
    isMuted,
    sectionMenu,
    handleRead,
    handlePin,
    handleMute,
    handleHide,
    handleInfo,
    handleCopyId,
    canPublish,
    handlePublish,
    handleDuplicate,
    handleDelete,
  };
}

function useAgentContextMenu(agent: MobileAgent, dormant: boolean) {
  const { t } = useText();
  const {
    isPinned,
    isUnread,
    canPin,
    folderPinShown,
    folderPinned,
    toggleFolderPin,
    canMute,
    isMuted,
    sectionMenu,
    handleRead,
    handlePin,
    handleMute,
    handleHide,
    handleInfo,
    handleCopyId,
    canPublish,
    handlePublish,
    handleDuplicate,
    handleDelete,
  } = useAgentMenuActions(agent, !dormant);
  return (
    <Link.Menu>
      <Link.MenuAction icon={isUnread ? "envelope.open" : "envelope.badge"} onPress={handleRead}>
        {t(isUnread ? "mobile.agent.menu.markRead" : "mobile.agent.menu.markUnread")}
      </Link.MenuAction>
      {folderPinShown ? (
        <Link.Menu icon="pin" title={t("mobile.agent.pin.pin")}>
          <Link.MenuAction icon="arrow.up.to.line" onPress={handlePin} disabled={!canPin}>
            {t("mobile.agent.pin.pinToTop")}
          </Link.MenuAction>
          <Link.MenuAction icon={folderPinned ? "pin.slash" : "pin"} onPress={toggleFolderPin}>
            {t(folderPinned ? "mobile.agent.pin.unpinFromFolder" : "mobile.agent.pin.pinInFolder")}
          </Link.MenuAction>
        </Link.Menu>
      ) : (
        <Link.MenuAction icon={isPinned ? "pin.slash" : "pin"} isOn={isPinned} onPress={handlePin} disabled={!canPin}>
          {t(isPinned ? "mobile.agent.pin.unpin" : "mobile.agent.pin.pin")}
        </Link.MenuAction>
      )}
      {canMute ? (
        <Link.MenuAction icon={isMuted ? "bell" : "bell.slash"} onPress={handleMute}>
          {t(isMuted ? "mobile.agent.menu.unmute" : "mobile.agent.menu.mute")}
        </Link.MenuAction>
      ) : null}
      <Link.MenuAction icon="eye.slash" onPress={handleHide}>
        {t("mobile.agent.menu.hide")}
      </Link.MenuAction>
      {sectionMenu.menu}
      <Link.MenuAction icon="info.circle" onPress={handleInfo}>
        {t("mobile.agent.menu.info")}
      </Link.MenuAction>
      <Link.Menu icon="ellipsis" title={t("mobile.agent.menu.more")}>
        {canPublish ? (
          <Link.MenuAction icon="square.and.arrow.up" onPress={handlePublish}>
            {t("mobile.agent.publish.title")}
          </Link.MenuAction>
        ) : null}
        <Link.MenuAction icon="doc.on.doc" onPress={handleCopyId}>
          {t("mobile.agent.menu.copyId")}
        </Link.MenuAction>
        <Link.MenuAction icon="plus.square.on.square" onPress={handleDuplicate}>
          {t("mobile.agent.menu.duplicate")}
        </Link.MenuAction>
        <Link.MenuAction destructive icon="trash" onPress={handleDelete}>
          {t("common.delete")}
        </Link.MenuAction>
      </Link.Menu>
    </Link.Menu>
  );
}

export function agentChatHref(agent: MobileAgent): Href {
  return { pathname: "/chat/[agentId]", params: { agentId: agent.id, serverId: agent.serverId } };
}

export function AgentContextMenuLink({
  agent,
  href = agentChatHref(agent),
  preview,
  dormant = false,
  children,
}: {
  agent: MobileAgent;
  href?: Href;
  preview: ReactNode;
  dormant?: boolean;
  children: ReactNode;
}) {
  const agentContextMenu = useAgentContextMenu(agent, dormant);
  return (
    <Link href={href} asChild>
      <Link.Trigger>{children}</Link.Trigger>
      {preview}
      {agentContextMenu}
    </Link>
  );
}

export function AgentAndroidMenu({ agent, onClose }: { agent: MobileAgent; onClose: () => void }) {
  return <AndroidRowMenu>{(size) => <OpenAgentMenu agent={agent} size={size} onClose={onClose} />}</AndroidRowMenu>;
}

export function folderPinAction(folderPinned: boolean, t: MobileTranslate): MenuAction {
  return {
    id: "folder-pin",
    title: t(folderPinned ? "mobile.agent.pin.unpinFromFolder" : "mobile.agent.pin.pinInFolder"),
    image: folderPinned ? "pin.slash" : "pin",
  };
}

export function AndroidRowMenu({ children }: { children: (size: { width: number; height: number }) => ReactNode }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent }) => setSize({ width: nativeEvent.layout.width, height: nativeEvent.layout.height })}
    >
      {size ? children(size) : null}
    </View>
  );
}

export function OpenRowMenu({
  actions,
  size,
  onClose,
  onAction,
}: {
  actions: MenuAction[];
  size: { width: number; height: number };
  onClose: () => void;
  onAction: (id: string) => void;
}) {
  const { theme } = useUniwind();
  const menu = useRef<MenuComponentRef>(null);
  useEffect(() => {
    menu.current?.show();
  }, []);
  return (
    <MenuView
      ref={menu}
      colorScheme={theme === "dark" ? "dark" : "light"}
      shouldOpenOnLongPress
      actions={actions}
      onCloseMenu={onClose}
      onPressAction={({ nativeEvent }) => onAction(nativeEvent.event)}
    >
      <View style={size} />
    </MenuView>
  );
}

function OpenAgentMenu({
  agent,
  size,
  onClose,
}: {
  agent: MobileAgent;
  size: { width: number; height: number };
  onClose: () => void;
}) {
  const { t } = useText();
  const {
    isPinned,
    isUnread,
    canPin,
    folderPinShown,
    folderPinned,
    toggleFolderPin,
    canMute,
    isMuted,
    sectionMenu,
    handleRead,
    handlePin,
    handleMute,
    handleHide,
    handleInfo,
    handleCopyId,
    canPublish,
    handlePublish,
    handleDuplicate,
    handleDelete,
  } = useAgentMenuActions(agent);
  const muteAction: MenuAction = {
    id: "mute",
    title: t(isMuted ? "mobile.agent.menu.unmute" : "mobile.agent.menu.mute"),
    image: isMuted ? "bell" : "bell.slash",
  };
  const publishAction: MenuAction = {
    id: "publish",
    title: t("mobile.agent.publish.title"),
    image: "square.and.arrow.up",
  };
  const actions: MenuAction[] = [
    {
      id: "read",
      title: t(isUnread ? "mobile.agent.menu.markRead" : "mobile.agent.menu.markUnread"),
      image: isUnread ? "envelope.open" : "envelope.badge",
    },
    folderPinShown
      ? {
          id: "pin-menu",
          title: t("mobile.agent.pin.pin"),
          image: "pin",
          subactions: [
            {
              id: "pin",
              title: t("mobile.agent.pin.pinToTop"),
              image: "arrow.up.to.line",
              attributes: { disabled: !canPin },
            },
            folderPinAction(folderPinned, t),
          ],
        }
      : {
          id: "pin",
          title: t(isPinned ? "mobile.agent.pin.unpin" : "mobile.agent.pin.pin"),
          image: isPinned ? "pin.slash" : "pin",
          attributes: { disabled: !canPin },
        },
    ...(canMute ? [muteAction] : []),
    { id: "hide", title: t("mobile.agent.menu.hide"), image: "eye.slash" },
    ...sectionMenu.androidActions,
    { id: "info", title: t("mobile.agent.menu.info"), image: "info.circle" },
    {
      id: "more",
      title: t("mobile.agent.menu.more"),
      image: "ellipsis",
      subactions: [
        ...(canPublish ? [publishAction] : []),
        { id: "copy", title: t("mobile.agent.menu.copyId"), image: "doc.on.doc" },
        { id: "duplicate", title: t("mobile.agent.menu.duplicate"), image: "plus.square.on.square" },
        { id: "delete", title: t("common.delete"), image: "trash", attributes: { destructive: true } },
      ],
    },
  ];
  const handlers: Record<string, () => void> = {
    read: handleRead,
    pin: handlePin,
    "folder-pin": toggleFolderPin,
    mute: handleMute,
    hide: handleHide,
    info: handleInfo,
    copy: handleCopyId,
    publish: handlePublish,
    duplicate: handleDuplicate,
    delete: handleDelete,
  };
  return (
    <OpenRowMenu
      actions={actions}
      size={size}
      onClose={onClose}
      onAction={(id) => {
        sectionMenu.onAction(id);
        handlers[id]?.();
      }}
    />
  );
}
