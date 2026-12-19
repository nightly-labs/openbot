import type { AvatarMood } from "@openbot/brand/bloub-avatar-motion";
import type { AttachmentSummary } from "@openbot/contracts/ipc";
import { markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import {
  type AttentionQueueItem,
  type AttentionQueueKind,
  type AttentionQueuePicture,
  type AttentionQueueSnapshot,
  isAttentionQueueKind,
} from "@openbot/contracts/team-protocol/attention-queue-v1";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { type Href, Link, router } from "expo-router";
import { Button, Spinner, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useCSSVariable } from "uniwind";
import {
  AgentAndroidMenu,
  AgentContextMenuLink,
  AndroidRowMenu,
  agentChatHref,
  OpenRowMenu,
} from "@/features/agents/components/agent-context-menu";
import { AgentUnreadBadge } from "@/features/agents/components/agent-unread-badge";
import {
  AGENT_WAIT_ACTION,
  AGENT_WAIT_STATE,
  agentListStateLabel,
} from "@/features/agents/components/agent-wait-badge";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { CHAT_ROW_AVATAR_SIZE, ChatRowHeading, ChatRowTime } from "@/features/agents/components/chat-row";
import { FeltCount, FeltSurface } from "@/features/agents/components/felt-surface";
import type { AttentionQueueState } from "@/features/agents/model/use-attention-queue";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { useWaitingChannel, waitingChannelHref } from "@/features/channels/components/use-waiting-channel";
import { useAttachmentFile } from "@/features/chat/components/attachment-preview";
import { useApplyThreadRead } from "@/features/chat/components/use-agent-thread-reads";
import { confirmThreadDeletion, useThreadChatAccess } from "@/features/servers/model/use-thread-actions";
import {
  agentListWaitReason,
  useAgentListActivity,
  useAgentListUnreadCount,
  useAgentListUnreadThreadCount,
} from "@/features/workspace/components/use-agent-activity";
import { useAgentRecord } from "@/features/workspace/components/use-agent-record";
import {
  type MobileAgent,
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { agentActivityMood, type MobileAgentActivity } from "@/features/workspace/model/agent-activity";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { showsOnline } from "@/features/workspace/model/server-status";
import { refreshThreadUnread } from "@/features/workspace/model/task-cache";
import type { MenuAction } from "@/shared/components/menu-view";
import { formatUpdatedAt } from "@/shared/lib/format-updated-at";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { isAndroid, longPressDelay } from "@/shared/lib/platform";
import { fitTallScript } from "@/shared/lib/tall-script";
import { currentText, useText } from "@/shared/lib/text";
import { END_X } from "@/shared/lib/text-direction";
import { typeScale } from "@/shared/lib/type-scale";
import {
  ChevronDown,
  MessageCircle,
  MessageCircleQuestionMark,
  MousePointer2,
  type OpenBotIcon,
  ShieldCheck,
  TriangleAlert,
} from "@/shared/ui/icons";

const UNDO_MS = 5000;
const BADGE_RING = 3;
const PRESSED_OPACITY = 0.58;
const PICTURE_HEIGHT = 84;
const SHOWN_PICTURES = 3;
const ROW_INSET = 15;
const ROW_END_INSET = 24;
const AVATAR_GAP = 14;
const ITEM_INSET = ROW_INSET + CHAT_ROW_AVATAR_SIZE + AVATAR_GAP;

const KIND_ICON = {
  failed: TriangleAlert,
  question: MessageCircleQuestionMark,
  approval: ShieldCheck,
  takeover: MousePointer2,
  reply: MessageCircle,
} as const satisfies Record<AttentionQueueKind, OpenBotIcon>;

const KIND_CHIP = {
  failed: "mobile.server.threads.state.failed",
  question: AGENT_WAIT_ACTION.question,
  approval: AGENT_WAIT_ACTION.approval,
  takeover: AGENT_WAIT_ACTION.takeover,
  reply: "mobile.agent.attention.state.reply",
} as const satisfies Record<AttentionQueueKind, MobileTextKey>;

const KIND_STATE = {
  failed: "mobile.server.threads.failedTitle",
  question: AGENT_WAIT_STATE.question,
  approval: AGENT_WAIT_STATE.approval,
  takeover: AGENT_WAIT_STATE.takeover,
  reply: "mobile.agent.attention.state.reply",
} as const satisfies Record<AttentionQueueKind, MobileTextKey>;

export interface QueueEntry {
  item: AttentionQueueItem;
  kind: AttentionQueueKind;
  agent: MobileAgent;
}

interface AgentGroupEntries {
  agent: MobileAgent;
  entries: QueueEntry[];
}

const WAIT_KINDS: ReadonlySet<AttentionQueueKind> = new Set(["question", "approval", "takeover"]);

export function attentionQueueEntries(
  snapshot: AttentionQueueSnapshot | undefined,
  agents: readonly MobileAgent[],
): QueueEntry[] {
  const byId = new Map(agents.map((agent) => [agent.id, agent]));
  return (snapshot?.items ?? []).flatMap((item): QueueEntry[] => {
    const agent = byId.get(item.agentId);
    return agent && isAttentionQueueKind(item.kind) ? [{ item, kind: item.kind, agent }] : [];
  });
}

function byAgent(entries: readonly QueueEntry[]): AgentGroupEntries[] {
  const groups = new Map<string, AgentGroupEntries>();
  for (const entry of entries) {
    const group = groups.get(entry.agent.id);
    if (group) group.entries.push(entry);
    else groups.set(entry.agent.id, { agent: entry.agent, entries: [entry] });
  }
  return [...groups.values()];
}

function groupMood(entries: readonly QueueEntry[], live: AvatarMood) {
  if (entries.some((entry) => WAIT_KINDS.has(entry.kind))) return "waiting";
  if (live === "working") return "working";
  return "failed";
}

interface QueueActions {
  serverId: string;
  offline: boolean;
  pendingId: string | null;
  canChat: (agentId: string) => boolean;
  manage: ((entry: QueueEntry, action: "archive" | "delete") => void) | null;
  markRead: ((entry: QueueEntry) => void) | null;
}

const managedThread = (entry: QueueEntry, actions: QueueActions) =>
  entry.item.taskId !== null && actions.manage !== null && actions.canChat(entry.item.agentId);

const readable = (entry: QueueEntry) =>
  entry.item.taskId !== null && entry.item.messageId !== null && (entry.kind === "failed" || entry.kind === "reply");

function entryHref(serverId: string, entry: QueueEntry, chatHref: Href): Href {
  const { taskId, agentId } = entry.item;
  if (!taskId) return chatHref;
  const thread: Href = { pathname: "/task/[taskId]", params: { serverId, agentId, taskId } };
  return thread;
}

function showInThreads(serverId: string, entry: QueueEntry) {
  router.push({ pathname: "/server-tasks", params: { serverId, agentId: entry.item.agentId } });
}

function withoutItem(snapshot: AttentionQueueSnapshot | undefined, id: string) {
  return snapshot ? { items: snapshot.items.filter((item) => item.id !== id) } : snapshot;
}

export function splitAttentionQueue(entries: readonly QueueEntry[]): {
  needs: QueueEntry[];
  replies: ReadonlyMap<string, readonly QueueEntry[]>;
} {
  const needs: QueueEntry[] = [];
  const replies = new Map<string, QueueEntry[]>();
  for (const entry of entries) {
    if (entry.kind !== "reply") needs.push(entry);
    else replies.set(entry.agent.id, [...(replies.get(entry.agent.id) ?? []), entry]);
  }
  return { needs, replies };
}

function useQueueMarkRead(serverId: string): ((entry: QueueEntry) => void) | null {
  const queryScope = useQueryScope();
  const queryClient = useQueryClient();
  const { markAgentThreadRead } = useMobileWorkspaceActions();
  const applyThreadRead = useApplyThreadRead();
  const canMarkRead = useMobileWorkspaceSelector((workspace) => workspace.canReadThreads(serverId));
  const queryKey = useMemo(() => queryKeys.attentionQueue(queryScope, serverId), [queryScope, serverId]);
  const markRead = useCallback(
    (entry: QueueEntry) => {
      const { taskId, agentId, messageId, id } = entry.item;
      if (!taskId || !messageId) return;
      void haptics.selection();
      const before = queryClient.getQueryData<AttentionQueueSnapshot>(queryKey);
      queryClient.setQueryData<AttentionQueueSnapshot>(queryKey, (stored) => withoutItem(stored, id));
      markAgentThreadRead({ agentId, taskId, throughMessageId: messageId }, serverId)
        .then((state) => {
          applyThreadRead(serverId, agentId, state);
          refreshThreadUnread(queryClient, queryScope, serverId);
          return queryClient.invalidateQueries({ queryKey: queryKeys.agentThreadReads(queryScope, serverId, agentId) });
        })
        .catch(() => {
          if (before) queryClient.setQueryData(queryKey, before);
          void haptics.notification("error");
        });
    },
    [markAgentThreadRead, applyThreadRead, queryClient, queryKey, queryScope, serverId],
  );
  return canMarkRead ? markRead : null;
}

export function AgentThreadReplies({ serverId, entries }: { serverId: string; entries: readonly QueueEntry[] }) {
  const online = useMobileWorkspaceSelector((workspace) =>
    workspace.servers.some((server) => server.id === serverId && showsOnline(server)),
  );
  const { actions, archived, restore } = useQueueActions(serverId, !online);
  return (
    <View className="gap-4 pt-2.5 pb-3" style={{ paddingStart: ITEM_INSET, paddingEnd: ROW_END_INSET }}>
      {archived ? <UndoBar onUndo={() => restore(archived)} /> : null}
      {entries.map((entry) => (
        <ItemBlock key={entry.item.id} entry={entry} actions={actions} />
      ))}
    </View>
  );
}

function useQueueActions(serverId: string, offline: boolean) {
  const queryScope = useQueryScope();
  const queryClient = useQueryClient();
  const { controlAgentTask, archiveIdleThread, deleteIdleThread } = useMobileWorkspaceActions();
  const canChat = useThreadChatAccess(serverId);
  const supported = useMobileWorkspaceSelector((workspace) => workspace.canManageIdleThreads(serverId));
  const markRead = useQueueMarkRead(serverId);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [archived, setArchived] = useState<QueueEntry | null>(null);
  const queryKey = useMemo(() => queryKeys.attentionQueue(queryScope, serverId), [queryScope, serverId]);

  useEffect(() => {
    if (!archived) return;
    const timer = setTimeout(() => setArchived(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [archived]);

  const busy = useRef(false);
  const changeThread = useCallback(
    (entry: QueueEntry, action: "archive" | "delete") => {
      const { taskId, agentId, id } = entry.item;
      if (!taskId || busy.current || offline || !supported || !canChat(agentId) || WAIT_KINDS.has(entry.kind)) return;
      busy.current = true;
      void haptics.impact("light");
      setPendingId(id);
      const request =
        action === "archive"
          ? archiveIdleThread({ agentId, taskId }, serverId)
          : deleteIdleThread({ agentId, taskId, closedAt: null }, serverId);
      request
        .then(() => {
          queryClient.setQueryData<AttentionQueueSnapshot>(queryKey, (stored) => withoutItem(stored, id));
          if (action === "archive") setArchived(entry);
          void queryClient.invalidateQueries({ queryKey: queryKeys.agentTasks(queryScope, serverId, agentId) });
        })
        .catch((cause: unknown) => {
          const text = currentText();
          const title = text.t(
            action === "archive" ? "mobile.server.threads.error.close" : "mobile.chat.threads.error.delete",
          );
          showFailureAlert(cause, "team", title, text.errorMessage(cause, title));
        })
        .finally(() => {
          busy.current = false;
          setPendingId(null);
        });
    },
    [archiveIdleThread, deleteIdleThread, offline, supported, queryClient, queryKey, queryScope, serverId, canChat],
  );

  const restore = useCallback(
    (entry: QueueEntry) => {
      const { taskId, agentId } = entry.item;
      setArchived(null);
      if (!taskId) return;
      void haptics.selection();
      controlAgentTask("reopen", { agentId, taskId }, serverId)
        .then(() => queryClient.invalidateQueries({ queryKey, exact: true }))
        .catch((cause: unknown) => {
          const text = currentText();
          const title = text.t("mobile.server.threads.error.reopen");
          showFailureAlert(cause, "team", title, text.errorMessage(cause, title));
        });
    },
    [controlAgentTask, queryClient, queryKey, serverId],
  );

  const manage = (entry: QueueEntry, action: "archive" | "delete") => {
    if (action === "delete") confirmThreadDeletion(() => changeThread(entry, action));
    else changeThread(entry, action);
  };
  const actions: QueueActions = { serverId, offline, pendingId, canChat, manage: supported ? manage : null, markRead };
  return { actions, archived, restore };
}

export function AttentionQueueSection({
  serverId,
  queue,
  entries,
  replies,
}: {
  serverId: string;
  queue: AttentionQueueState;
  entries: readonly QueueEntry[];
  replies: ReadonlyMap<string, readonly QueueEntry[]>;
}) {
  const { t } = useText();
  const reduced = useReducedMotion();
  const offline = !queue.online;
  const { actions, archived, restore } = useQueueActions(serverId, offline);
  const [expanded, setExpanded] = useState(true);
  const groups = useMemo(
    () =>
      byAgent(entries).map((group) => ({
        ...group,
        entries: [...group.entries, ...(replies.get(group.agent.id) ?? [])],
      })),
    [entries, replies],
  );
  if (!queue.supported) return null;
  const failed = queue.error !== null && queue.data === undefined;
  if (!failed && entries.length === 0 && !archived) return null;

  return (
    <Animated.View
      entering={reduced ? undefined : FadeIn.duration(200)}
      layout={reduced ? undefined : LinearTransition.duration(220)}
      className="pb-2"
    >
      <QueueHeader count={entries.length} expanded={expanded} onToggle={() => setExpanded((value) => !value)} />
      {expanded ? (
        <Animated.View
          entering={reduced ? undefined : FadeIn.duration(180)}
          exiting={reduced ? undefined : FadeOut.duration(120)}
        >
          {offline ? <Note>{t("mobile.agent.attention.offline")}</Note> : null}
          {archived ? <UndoBar onUndo={() => restore(archived)} /> : null}
          {failed ? (
            <ErrorBody onRetry={queue.refetch} />
          ) : (
            groups.map((group) => (
              <Animated.View
                key={group.agent.id}
                entering={reduced ? undefined : FadeIn.duration(200)}
                exiting={reduced ? undefined : FadeOut.duration(160)}
                layout={reduced ? undefined : LinearTransition.duration(220)}
              >
                <AgentGroup group={group} actions={actions} />
              </Animated.View>
            ))
          )}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

function QueueHeader({ count, expanded, onToggle }: { count: number; expanded: boolean; onToggle: () => void }) {
  const { t, format } = useText();
  const [muted] = useThemeColor(["muted"]);
  const reduced = useReducedMotion();
  const rotation = useSharedValue(expanded ? 0 : -90 * END_X);
  useEffect(() => {
    const target = expanded ? 0 : -90 * END_X;
    rotation.set(reduced ? target : withTiming(target, { duration: 200 }));
  }, [expanded, reduced, rotation]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.get()}deg` }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={t("mobile.agent.attention.label", { total: format.number(count) })}
      onPress={onToggle}
      className="flex-row items-center gap-1.5 px-5 pt-5 pb-1.5"
    >
      <Typography.Paragraph className="font-medium text-muted" style={typeScale.caption}>
        {t("mobile.agent.list.waiting.title")}
      </Typography.Paragraph>
      {count > 0 ? <FeltCount tone="amber" count={count} /> : null}
      <View className="flex-1" />
      <Animated.View style={chevron}>
        <ChevronDown color={String(muted)} size={16} />
      </Animated.View>
    </Pressable>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <Typography.Paragraph className="px-5 pb-1 text-muted" style={typeScale.caption}>
      {children}
    </Typography.Paragraph>
  );
}

function UndoBar({ onUndo }: { onUndo: () => void }) {
  const { t } = useText();
  const reduced = useReducedMotion();
  return (
    <Animated.View
      entering={reduced ? undefined : FadeIn.duration(200)}
      exiting={reduced ? undefined : FadeOut.duration(150)}
      accessibilityLiveRegion="polite"
      className="mx-5 mb-1 h-10 flex-row items-center gap-1 self-start rounded-full bg-control ps-4 pe-1"
    >
      <Typography type="body-sm" numberOfLines={1} className="shrink">
        {t("mobile.agent.attention.archived")}
      </Typography>
      <Button size="sm" variant="ghost" onPress={onUndo}>
        <Button.Label>{t("mobile.agent.attention.undo")}</Button.Label>
      </Button>
    </Animated.View>
  );
}

function ErrorBody({ onRetry }: { onRetry: () => void }) {
  const { t } = useText();
  return (
    <View className="items-start gap-2 px-5 pt-1">
      <Typography.Paragraph className="text-danger-text" style={typeScale.caption}>
        {t("mobile.agent.attention.loadFailed")}
      </Typography.Paragraph>
      <Button size="sm" variant="secondary" onPress={onRetry}>
        <Button.Label>{t("common.tryAgain")}</Button.Label>
      </Button>
    </View>
  );
}

function useKindColors(kind: AttentionQueueKind): { strong: string; soft: string } {
  const [warning, warningSoft, danger, dangerSoft] = useCSSVariable([
    "--openbot-warning",
    "--openbot-warning-soft",
    "--openbot-danger",
    "--openbot-danger-soft",
  ]);
  return kind === "failed"
    ? { strong: String(danger), soft: String(dangerSoft) }
    : { strong: String(warning), soft: String(warningSoft) };
}

function KindBadge({ kind }: { kind: AttentionQueueKind }) {
  const [background] = useThemeColor(["background"]);
  const [cream] = useCSSVariable(["--openbot-felt-cream"]);
  const { strong } = useKindColors(kind);
  const Icon = KIND_ICON[kind];
  const size = 20;
  return (
    <View
      pointerEvents="none"
      className="absolute rounded-full"
      style={{ right: -1 - BADGE_RING, bottom: -1 - BADGE_RING, padding: BADGE_RING, backgroundColor: background }}
    >
      <View
        className="items-center justify-center rounded-full"
        style={{ width: size - 4, height: size - 4, backgroundColor: strong }}
      >
        <FeltSurface tone={kind === "failed" ? "failed" : "amber"} />
        {kind === "failed" ? null : <Icon color={String(cream)} size={Math.round(size * 0.58)} />}
      </View>
    </View>
  );
}

function ThreadMark() {
  const [muted] = useThemeColor(["muted"]);
  const Icon = KIND_ICON.reply;
  return <Icon color={String(muted)} size={15} strokeWidth={1.75} />;
}

function KindChip({ kind }: { kind: AttentionQueueKind }) {
  const { t } = useText();
  const { strong, soft } = useKindColors(kind);
  const Icon = KIND_ICON[kind];
  return (
    <View className="flex-row items-center gap-1 rounded-full py-0.5 pr-2 pl-1.5" style={{ backgroundColor: soft }}>
      <Icon color={strong} size={13} strokeWidth={1.75} />
      <Typography.Paragraph className="font-bold" style={[typeScale.small, { color: strong }]} numberOfLines={1}>
        {t(KIND_CHIP[kind])}
      </Typography.Paragraph>
    </View>
  );
}

function pictureAttachment(picture: AttentionQueuePicture): AttachmentSummary {
  return {
    id: picture.id,
    name: picture.name,
    size: picture.size,
    kind: "image",
    mimeType: picture.mimeType,
    previewKind: "image",
    previewUrl: null,
    ...(picture.width === null ? {} : { width: picture.width }),
    ...(picture.height === null ? {} : { height: picture.height }),
  };
}

function QueuePicture({
  serverId,
  picture,
  extra,
}: {
  serverId: string;
  picture: AttentionQueuePicture;
  extra: number;
}) {
  const attachment = useMemo(() => pictureAttachment(picture), [picture]);
  const { uri } = useAttachmentFile(serverId, attachment, true, false, true);
  return (
    <View
      className="flex-1 overflow-hidden rounded-xl border border-grouped-border bg-control"
      style={{ height: PICTURE_HEIGHT }}
    >
      {uri ? (
        <Image source={uri} contentFit="cover" recyclingKey={picture.id} style={{ width: "100%", height: "100%" }} />
      ) : null}
      {extra > 0 ? (
        <View className="absolute inset-0 items-center justify-center bg-black/45">
          <Typography.Paragraph className="font-semibold text-white" style={typeScale.taskHeading}>
            {`+${extra}`}
          </Typography.Paragraph>
        </View>
      ) : null}
    </View>
  );
}

function PictureStrip({ serverId, pictures }: { serverId: string; pictures: readonly AttentionQueuePicture[] }) {
  const { t, format } = useText();
  if (pictures.length === 0) return null;
  const shown = pictures.slice(0, SHOWN_PICTURES);
  const extra = pictures.length - shown.length;
  return (
    <View
      className="flex-row gap-1.5 pt-2"
      accessible
      accessibilityLabel={t("mobile.agent.attention.pictures", { total: format.number(pictures.length) })}
    >
      {shown.map((picture, index) => (
        <QueuePicture
          key={picture.id}
          serverId={serverId}
          picture={picture}
          extra={index === shown.length - 1 ? extra : 0}
        />
      ))}
    </View>
  );
}

function menuActions(entry: QueueEntry, actions: QueueActions, disabled: boolean): MenuAction[] {
  const { t } = currentText();
  return [
    ...(actions.markRead && readable(entry)
      ? [
          {
            id: "markRead",
            title: t("mobile.agent.menu.markRead"),
            image: "envelope.open",
            attributes: { disabled: actions.offline },
          } satisfies MenuAction,
        ]
      : []),
    ...(managedThread(entry, actions)
      ? [
          {
            id: "archive",
            title: t("mobile.server.threads.close"),
            image: "archivebox",
            attributes: { disabled },
          } satisfies MenuAction,
          {
            id: "delete",
            title: t("mobile.chat.threads.delete.action"),
            image: "trash",
            attributes: { disabled, destructive: true },
          } satisfies MenuAction,
        ]
      : []),
    { id: "open", title: t("mobile.agent.attention.open"), image: "bubble.left.and.bubble.right" },
    ...(entry.item.taskId
      ? [{ id: "threads", title: t("mobile.agent.attention.showInThreads"), image: "list.bullet" } satisfies MenuAction]
      : []),
  ];
}

function AgentGroup({ group, actions }: { group: AgentGroupEntries; actions: QueueActions }) {
  const reduced = useReducedMotion();
  const { agent } = group;
  const activity = useAgentListActivity(agent.id);
  const waitingChannel = useWaitingChannel(activity, agent.serverId);
  let chatHref: Href = agentChatHref(agent);
  if (waitingChannel && activity) chatHref = waitingChannelHref(waitingChannel.id, agent.serverId, agent.id, activity);
  return (
    <View className="pb-3">
      <GroupHeader agent={agent} entries={group.entries} activity={activity} href={chatHref} />
      <View className="gap-4 pt-2.5" style={{ paddingStart: ITEM_INSET, paddingEnd: ROW_END_INSET }}>
        {group.entries.map((entry) => (
          <Animated.View
            key={entry.item.id}
            entering={reduced ? undefined : FadeIn.duration(200)}
            exiting={reduced ? undefined : FadeOut.duration(160)}
            layout={reduced ? undefined : LinearTransition.duration(220)}
          >
            <ItemBlock entry={entry} actions={actions} chatHref={chatHref} />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

function GroupHeader({
  agent: listed,
  entries,
  activity,
  href,
}: {
  agent: MobileAgent;
  entries: readonly QueueEntry[];
  activity: MobileAgentActivity | undefined;
  href: Href;
}) {
  const agent = useAgentRecord(listed);
  const { t } = useText();
  const [background] = useThemeColor(["background"]);
  const unreadCount = useAgentListUnreadCount(agent.id) + useAgentListUnreadThreadCount(agent.id);
  const [menuKey, setMenuKey] = useState(0);
  const first = entries[0];
  const preview = markdownPreviewText(agent.preview);
  const openLabel = agent.title.trim()
    ? t("mobile.agent.list.openWithTitle", { name: agent.name, title: agent.title.trim() })
    : t("mobile.agent.list.open", { name: agent.name });
  const row = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={agentListStateLabel(t, openLabel, agentListWaitReason(activity), unreadCount)}
      className="w-full"
      delayLongPress={longPressDelay}
      onLongPress={isAndroid ? () => setMenuKey((key) => key + 1) : undefined}
    >
      {({ pressed }) => (
        <View
          className="min-h-17 w-full flex-row items-center gap-3.5 py-1"
          style={{ paddingStart: ROW_INSET, paddingEnd: ROW_END_INSET, opacity: pressed ? PRESSED_OPACITY : 1 }}
        >
          <View
            style={{ width: CHAT_ROW_AVATAR_SIZE, height: CHAT_ROW_AVATAR_SIZE }}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <BloubAvatar
              agentId={agent.id}
              serverId={agent.serverId}
              hue={agent.avatarHue}
              color={agent.avatarColor}
              seed={agent.avatarSeed}
              avatarUrl={agent.avatarUrl}
              size={CHAT_ROW_AVATAR_SIZE}
              animateIdle={false}
              rings
              activityMood={groupMood(entries, agentActivityMood(activity))}
            />
            {unreadCount > 0 ? (
              <AgentUnreadBadge count={unreadCount} avatarSize={CHAT_ROW_AVATAR_SIZE} ringColor={background} />
            ) : first ? (
              <KindBadge kind={first.kind} />
            ) : null}
          </View>
          <View className="min-w-0 flex-1 gap-0.5">
            <ChatRowHeading
              name={agent.name}
              title={agent.title.trim()}
              trailing={<ChatRowTime label={agent.updatedLabel} />}
            />
            {preview ? (
              <Typography.Paragraph
                className={unreadCount > 0 ? "font-semibold" : "text-text-secondary"}
                numberOfLines={1}
                style={fitTallScript(typeScale.chatDetail, preview)}
              >
                {preview}
              </Typography.Paragraph>
            ) : null}
          </View>
        </View>
      )}
    </Pressable>
  );
  if (!isAndroid)
    return (
      <AgentContextMenuLink agent={agent} href={href} preview={null}>
        {row}
      </AgentContextMenuLink>
    );
  return (
    <View>
      <Link href={href} asChild>
        <Link.Trigger>{row}</Link.Trigger>
      </Link>
      {menuKey > 0 ? <AgentAndroidMenu key={menuKey} agent={agent} onClose={() => setMenuKey(0)} /> : null}
    </View>
  );
}

function ItemBlock({
  entry,
  actions,
  chatHref = agentChatHref(entry.agent),
}: {
  entry: QueueEntry;
  actions: QueueActions;
  chatHref?: Href;
}) {
  const { t } = useText();
  const { serverId, offline } = actions;
  const { item, kind } = entry;
  const href = entryHref(serverId, entry, chatHref);
  const pending = actions.pendingId === item.id;
  const [menuKey, setMenuKey] = useState(0);
  const title = item.title || t(KIND_STATE[kind]);
  const manageable = managedThread(entry, actions);
  const disabled = offline || actions.pendingId !== null || WAIT_KINDS.has(kind);
  const canMarkReadNow = actions.markRead !== null && readable(entry) && !offline;
  const onMenu = (id: string) => {
    if (manageable && !disabled && (id === "archive" || id === "delete")) actions.manage?.(entry, id);
    if (id === "markRead") actions.markRead?.(entry);
    if (id === "open") router.push(href);
    if (id === "threads") showInThreads(serverId, entry);
  };
  const block = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("mobile.agent.list.withState", { label: title, state: t(KIND_STATE[kind]) })}
      accessibilityActions={[
        ...(canMarkReadNow ? [{ name: "markRead", label: t("mobile.agent.menu.markRead") }] : []),
        ...(manageable && !disabled
          ? [
              { name: "archive", label: t("mobile.server.threads.close") },
              { name: "delete", label: t("mobile.chat.threads.delete.action") },
            ]
          : []),
      ]}
      onAccessibilityAction={({ nativeEvent }) => onMenu(nativeEvent.actionName)}
      className="w-full"
      delayLongPress={longPressDelay}
      onLongPress={isAndroid ? () => setMenuKey((key) => key + 1) : undefined}
    >
      {({ pressed }) => (
        <View className="w-full gap-1" style={{ opacity: pending ? 0.5 : pressed ? PRESSED_OPACITY : 1 }}>
          <View className="flex-row items-center gap-2">
            {pending ? <Spinner size="sm" /> : kind === "reply" ? <ThreadMark /> : <KindChip kind={kind} />}
            <Typography.Paragraph
              numberOfLines={1}
              className="min-w-0 flex-1 font-medium"
              style={fitTallScript(typeScale.chatDetail, title)}
            >
              {title}
            </Typography.Paragraph>
            {item.updatedAt ? <ChatRowTime label={formatUpdatedAt(item.updatedAt)} /> : null}
          </View>
          {item.summary ? (
            <Typography.Paragraph
              numberOfLines={2}
              className="text-text-secondary"
              style={fitTallScript(typeScale.chatDetail, item.summary)}
            >
              {item.summary}
            </Typography.Paragraph>
          ) : null}
          <PictureStrip serverId={serverId} pictures={item.pictures} />
        </View>
      )}
    </Pressable>
  );
  const canMarkRead = actions.markRead !== null && readable(entry);
  const hasMenu = canMarkRead || item.taskId !== null;
  if (!isAndroid)
    return hasMenu ? (
      <Link href={href} asChild>
        <Link.Trigger>{block}</Link.Trigger>
        <Link.Menu>
          {canMarkRead ? (
            <Link.MenuAction icon="envelope.open" disabled={offline} onPress={() => actions.markRead?.(entry)}>
              {t("mobile.agent.menu.markRead")}
            </Link.MenuAction>
          ) : null}
          {manageable ? (
            <Link.MenuAction icon="archivebox" disabled={disabled} onPress={() => onMenu("archive")}>
              {t("mobile.server.threads.close")}
            </Link.MenuAction>
          ) : null}
          {manageable ? (
            <Link.MenuAction destructive icon="trash" disabled={disabled} onPress={() => onMenu("delete")}>
              {t("mobile.chat.threads.delete.action")}
            </Link.MenuAction>
          ) : null}
          {item.taskId ? (
            <Link.MenuAction icon="list.bullet" onPress={() => showInThreads(serverId, entry)}>
              {t("mobile.agent.attention.showInThreads")}
            </Link.MenuAction>
          ) : null}
        </Link.Menu>
      </Link>
    ) : (
      <Link href={href} asChild>
        <Link.Trigger>{block}</Link.Trigger>
      </Link>
    );
  return (
    <View>
      <Link href={href} asChild>
        <Link.Trigger>{block}</Link.Trigger>
      </Link>
      {menuKey > 0 ? (
        <AndroidRowMenu key={menuKey}>
          {(size) => (
            <OpenRowMenu
              actions={menuActions(entry, actions, disabled)}
              size={size}
              onClose={() => setMenuKey(0)}
              onAction={onMenu}
            />
          )}
        </AndroidRowMenu>
      ) : null}
    </View>
  );
}
