import type { AgentTask } from "@openbot/contracts/ipc";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useNavigationState, useRoute } from "expo-router/react-navigation";
import { Separator, Typography } from "heroui-native";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, LinearTransition, ReduceMotion } from "react-native-reanimated";
import { useAttentionQueue } from "@/features/agents/model/use-attention-queue";
import { DRAFT_THREAD_ID } from "@/features/chat/components/chat-thread-menu";
import { useServerThreadReads } from "@/features/chat/components/use-agent-thread-reads";
import { ServerUnavailableView } from "@/features/servers/components/server-unavailable-view";
import { ThreadAgentAvatar } from "@/features/servers/components/thread-agent-avatar";
import { ThreadAgentHeading } from "@/features/servers/components/thread-agent-heading";
import { THREAD_ROW_EDGE, ThreadListRow } from "@/features/servers/components/thread-list-row";
import { agentThreadItems, serverThreadItems, type ThreadListItem } from "@/features/servers/model/thread-list";
import { useServerTasks } from "@/features/servers/model/use-server-tasks";
import { useThreadActions } from "@/features/servers/model/use-thread-actions";
import { useThreadWaits } from "@/features/workspace/components/use-live-workspace";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import type { MobileAgentWaitReason } from "@/features/workspace/model/agent-activity";
import { AndroidHeaderButton } from "@/shared/components/android-header-button";
import { LargeTitleScrollView } from "@/shared/components/large-title";
import { RetryLine, type UnavailableCause } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { isAndroid } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";
import { Plus } from "@/shared/ui/icons";

const INITIAL_ROWS = 16;
const TITLE_AVATAR = 40;
const LIST_REFLOW = LinearTransition.duration(240)
  .easing(Easing.bezier(0.23, 1, 0.32, 1))
  .reduceMotion(ReduceMotion.System);

const itemKey = (item: ThreadListItem) => item.key;

function sameTasks(previous: readonly AgentTask[], next: readonly AgentTask[]): boolean {
  return previous.length === next.length && previous.every((task, index) => task === next[index]);
}

const WAIT_REASONS: readonly MobileAgentWaitReason[] = ["question", "approval", "takeover"];

const isWaitReason = (value: string): value is MobileAgentWaitReason => WAIT_REASONS.some((reason) => reason === value);

function keyEntries(key: string): [string, string][] {
  return (key ? key.split("\n") : []).map((entry) => {
    const split = entry.lastIndexOf(":");
    return [entry.slice(0, split), entry.slice(split + 1)];
  });
}

function unreadCounts(key: string): Map<string, number> {
  return new Map(keyEntries(key).map(([taskId, count]) => [taskId, Number(count)]));
}

function waitReasons(key: string): Map<string, MobileAgentWaitReason> {
  const waits = new Map<string, MobileAgentWaitReason>();
  for (const [taskId, reason] of keyEntries(key)) if (isWaitReason(reason)) waits.set(taskId, reason);
  return waits;
}

export function ServerTasksScreen() {
  const { t, format } = useText();
  const { serverId, agentId } = useLocalSearchParams<{ serverId: string; agentId?: string }>();
  const serverName = useMobileWorkspaceSelector(
    (workspace) => workspace.servers.find((item) => item.id === serverId)?.name,
  );
  const hasServer = serverName !== undefined;
  const { agents, tasks, online, supported, ready, retry } = useServerTasks(serverId, { agentId });
  const [showAllClosed, setShowAllClosed] = useState(false);
  const threadActions = useThreadActions(serverId);
  const threadReads = useServerThreadReads(serverId, tasks).reads;
  const agentById = useMemo(() => new Map(agents.map((item) => [item.id, item])), [agents]);
  const agent = agentId ? agentById.get(agentId) : undefined;
  const title = agent ? t("mobile.server.threads.agentTitle", { name: agent.name }) : t("mobile.app.route.threads");
  const canStart = hasServer && online && supported && agents.length > 0;
  const [listWidth, setListWidth] = useState<number>();

  const route = useRoute();
  const overAgentChat = useNavigationState((state) => {
    const below = state.routes[state.routes.findIndex((candidate) => candidate.key === route.key) - 1];
    const params = below?.params;
    return (
      below?.name === "chat/[agentId]" && params !== undefined && "agentId" in params && params.agentId === agentId
    );
  });
  const show = agentId && overAgentChat ? router.replace : router.push;
  const newTask = () => {
    void haptics.impact("soft");
    if (agentId) show({ pathname: "/task/[taskId]", params: { serverId, agentId, taskId: DRAFT_THREAD_ID } });
    else router.push({ pathname: "/new-task", params: { serverId } });
  };
  const open = (task: AgentTask) =>
    show({ pathname: "/task/[taskId]", params: { serverId, agentId: task.agentId, taskId: task.id } });
  const latest = useRef({ open, run: threadActions.run });
  useLayoutEffect(() => {
    latest.current = { open, run: threadActions.run };
  });
  const openTask = useCallback((task: AgentTask) => latest.current.open(task), []);
  const runAction = useCallback((task: AgentTask, id: string) => latest.current.run(task, id), []);

  const unavailable: UnavailableCause | null = !hasServer
    ? null
    : !supported
      ? online
        ? "update"
        : "offline"
      : agents.length > 0 && !online && tasks.length === 0
        ? "offline"
        : null;
  const note = !hasServer
    ? t("mobile.server.unavailable")
    : unavailable
      ? t(unavailable === "update" ? "mobile.server.threads.unsupported" : "mobile.server.threads.offline")
      : agents.length === 0
        ? t("mobile.server.threads.noAgents")
        : !ready && tasks.length === 0
          ? t("mobile.server.threads.loading")
          : null;
  const [shownTasks, setShownTasks] = useState(tasks);
  if (shownTasks !== tasks && !sameTasks(shownTasks, tasks)) setShownTasks(tasks);
  const unreadKey = threadReads
    ? shownTasks
        .flatMap((task) => {
          const count = threadReads.get(task.id)?.unreadCount ?? 0;
          return count > 0 ? [`${task.id}:${count}`] : [];
        })
        .join("\n")
    : "";
  const queue = useAttentionQueue(serverId).data;
  const liveWaits = useThreadWaits(serverId);
  const queuedWaits = (queue?.items ?? [])
    .flatMap((item) => (item.taskId !== null && isWaitReason(item.kind) ? [`${item.taskId}:${item.kind}`] : []))
    .sort();
  const liveTaskWaits = liveWaits
    .flatMap((wait) => {
      const task = wait.task
        ? shownTasks.find((candidate) => candidate.agentId === wait.agentId && candidate.threadId === wait.threadId)
        : undefined;
      return task ? [`${task.id}:${wait.reason}`] : [];
    })
    .sort();
  const waitKey = [...queuedWaits, ...liveTaskWaits].join("\n");
  const signals = useMemo(
    () => ({ unread: unreadCounts(unreadKey), waits: waitReasons(waitKey) }),
    [unreadKey, waitKey],
  );
  const items = useMemo(() => {
    if (note) return [];
    return agentId
      ? agentThreadItems(shownTasks, signals, showAllClosed)
      : serverThreadItems(shownTasks, signals, showAllClosed);
  }, [note, agentId, shownTasks, signals, showAllClosed]);
  const agentWorking = agentId ? shownTasks.some((task) => task.state === "running") : false;
  const agentUnread = agentId
    ? shownTasks.reduce((sum, task) => sum + (task.state === "closed" ? 0 : (signals.unread.get(task.id) ?? 0)), 0)
    : 0;
  const agentWait = agentId
    ? (shownTasks.map((task) => (task.state === "closed" ? undefined : signals.waits.get(task.id))).find(Boolean) ??
      null)
    : null;
  const openAgent = useCallback(
    (id: string) => router.push({ pathname: "/server-tasks", params: { serverId, agentId: id } }),
    [serverId],
  );

  const renderItem = ({ item, index }: { item: ThreadListItem; index: number }) => {
    if (item.kind === "agent") {
      const owner = agentById.get(item.group.agentId);
      return owner ? (
        <>
          {index > 0 ? <Separator className="mx-5 my-3 bg-grouped-border" /> : null}
          <ThreadAgentHeading agent={owner} group={item.group} onOpen={openAgent} />
        </>
      ) : null;
    }
    if (item.kind === "task")
      return (
        <>
          {item.placement !== "grouped" && items[index - 1]?.kind === "task" ? (
            <Separator className="mx-5 bg-grouped-border" />
          ) : null}
          <ThreadListRow
            serverId={serverId}
            task={item.task}
            unread={item.unread}
            wait={item.wait}
            placement={item.placement}
            agent={item.placement === "archived" ? agentById.get(item.task.agentId) : undefined}
            onPress={openTask}
            menu={{ actions: threadActions.menu(item.task), onAction: runAction }}
            slotWidth={listWidth}
          />
        </>
      );
    if (item.kind === "archived")
      return (
        <View className="flex-row items-center gap-1.5 px-5 pt-6 pb-1.5">
          <Typography.Paragraph
            accessibilityRole="header"
            className="font-semibold text-text-secondary"
            style={typeScale.rowTitle}
          >
            {t("mobile.server.threads.section.closed")}
          </Typography.Paragraph>
          <Typography.Paragraph className="text-muted" style={typeScale.caption}>
            {format.number(item.count)}
          </Typography.Paragraph>
        </View>
      );
    return (
      <Pressable
        accessibilityRole="button"
        className="min-h-11 justify-center self-start"
        style={({ pressed }) => ({
          paddingHorizontal: THREAD_ROW_EDGE,
          opacity: pressed ? 0.6 : 1,
        })}
        onPress={() => {
          void haptics.selection();
          if (item.kind === "more") openAgent(item.agentId);
          else setShowAllClosed(true);
        }}
      >
        <Typography.Paragraph
          className={item.kind === "more" ? "font-medium text-muted" : "font-medium text-accent-text"}
          style={typeScale.preview}
        >
          {item.kind === "more"
            ? t("mobile.server.threads.more", { count: item.count })
            : t("mobile.server.threads.showAll", { count: item.count })}
        </Typography.Paragraph>
      </Pressable>
    );
  };

  return (
    <>
      {isAndroid ? (
        <AndroidHeaderButton
          placement="right"
          glass
          icon={Plus}
          accessibilityLabel={t("mobile.server.threads.new")}
          hidden={!canStart}
          onPress={newTask}
        />
      ) : (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button
            icon="plus"
            accessibilityLabel={t("mobile.server.threads.new")}
            hidden={!canStart}
            onPress={newTask}
          />
        </Stack.Toolbar>
      )}
      <LargeTitleScrollView
        title={title}
        leading={
          agent ? (
            <ThreadAgentAvatar
              agent={agent}
              size={TITLE_AVATAR}
              working={agentWorking}
              unread={agentUnread}
              wait={agentWait}
            />
          ) : undefined
        }
        renderScroll={(scrollProps, largeTitle) => (
          <Animated.FlatList
            {...scrollProps}
            removeClippedSubviews={false}
            onLayout={(event) => setListWidth(event.nativeEvent.layout.width)}
            data={items}
            keyExtractor={itemKey}
            renderItem={renderItem}
            initialNumToRender={INITIAL_ROWS}
            itemLayoutAnimation={LIST_REFLOW}
            ListHeaderComponent={
              <>
                {largeTitle}
                <View className="pt-1">
                  {unavailable ? (
                    <ServerUnavailableView serverId={serverId} cause={unavailable} message={note ?? undefined} />
                  ) : note ? (
                    <EmptyNote text={note} />
                  ) : null}
                  {retry ? (
                    <View className="px-5 py-2">
                      <RetryLine message={t("mobile.server.threads.loadFailed")} onRetry={retry} />
                    </View>
                  ) : null}
                  {!note && items.length === 0 && !retry ? (
                    <EmptyNote
                      text={t(canStart ? "mobile.server.threads.emptyStart" : "mobile.server.threads.emptyList")}
                    />
                  ) : null}
                </View>
              </>
            }
          />
        )}
      />
    </>
  );
}

function EmptyNote({ text }: { text: string }) {
  return (
    <Typography.Paragraph className="px-5 py-4 text-muted" style={typeScale.preview}>
      {text}
    </Typography.Paragraph>
  );
}
