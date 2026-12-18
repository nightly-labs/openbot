import type { AgentTask } from "@openbot/contracts/ipc";
import type { MobileTranslate } from "@openbot/i18n/mobile";
import { Typography } from "heroui-native";
import { memo, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, FadeIn, ReduceMotion } from "react-native-reanimated";
import { useCSSVariable, useUniwind } from "uniwind";
import { AGENT_WAIT_STATE } from "@/features/agents/components/agent-wait-badge";
import { ThinkingTextGradient } from "@/features/chat/components/thinking-text-gradient";
import { useContextCompaction } from "@/features/chat/components/use-context-usage";
import { leafActions, sameMenu } from "@/features/servers/components/task-list-row";
import { ThreadAgentAvatar } from "@/features/servers/components/thread-agent-avatar";
import { agentTaskHoldText, agentTaskStatus } from "@/features/servers/model/agent-task-text";
import { type ThreadLiveState, threadLiveState } from "@/features/servers/model/thread-list";
import type { MobileAgentWaitReason } from "@/features/workspace/model/agent-activity";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";
import { type MenuAction, type MenuComponentRef, MenuView } from "@/shared/components/menu-view";
import { formatUpdatedAt } from "@/shared/lib/format-updated-at";
import { haptics } from "@/shared/lib/haptics";
import { isAndroid, longPressDelay } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";

export const THREAD_ROW_EDGE = 20;
const ROW_MIN_HEIGHT = 44;
const ARCHIVED_AVATAR = 22;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const TITLE_IN = FadeIn.duration(260).easing(EASE_OUT).reduceMotion(ReduceMotion.System);

interface ThreadRowMenu {
  actions: MenuAction[];
  onAction: (task: AgentTask, id: string) => void;
}

interface ThreadListRowProps {
  serverId: string;
  task: AgentTask;
  unread: number;
  wait: MobileAgentWaitReason | null;
  placement: "grouped" | "plain" | "archived";
  agent?: MobileAgent;
  onPress: (task: AgentTask) => void;
  menu?: ThreadRowMenu;
  slotWidth?: number;
}

export const ThreadListRow = memo(
  ThreadListRowContent,
  (previous, next) =>
    previous.serverId === next.serverId &&
    previous.task === next.task &&
    previous.unread === next.unread &&
    previous.wait === next.wait &&
    previous.placement === next.placement &&
    previous.agent === next.agent &&
    previous.onPress === next.onPress &&
    previous.slotWidth === next.slotWidth &&
    sameMenu(previous.menu, next.menu),
);

function threadStatusText(
  task: AgentTask,
  state: ThreadLiveState,
  unread: number,
  wait: MobileAgentWaitReason | null,
  compacting: boolean,
  t: MobileTranslate,
  errorMessage: (error: unknown, fallback: string) => string,
): string {
  if (state === "needsYou" && wait) return t(AGENT_WAIT_STATE[wait]);
  if (state === "working") return task.progress?.trim() || t("mobile.server.threads.state.running");
  if (state === "unread") return t("mobile.server.threads.newReplies", { count: unread });
  if (state === "problem")
    return task.error?.trim() ? errorMessage(task.error, agentTaskStatus(task, t)) : agentTaskStatus(task, t);
  if (state === "waiting")
    return (
      (task.hold && task.hold !== "task-limit" ? agentTaskHoldText(task, 0, t, compacting) : null) ??
      agentTaskStatus(task, t)
    );
  return task.outcome === "completed" ? t("mobile.server.threads.state.done") : agentTaskStatus(task, t);
}

function ThreadListRowContent({
  serverId,
  task,
  unread,
  wait,
  placement,
  agent,
  onPress,
  menu,
  slotWidth,
}: ThreadListRowProps) {
  const { t, format, errorMessage } = useText();
  const { theme } = useUniwind();
  const [primaryColor, secondaryColor, mutedColor, accentColor, dangerColor, warningColor] = useCSSVariable([
    "--openbot-text-primary",
    "--openbot-text-secondary",
    "--openbot-text-muted",
    "--openbot-accent-text",
    "--openbot-danger-text",
    "--openbot-warning-text",
  ]);
  const grouped = placement === "grouped";
  const titleColor = grouped || unread > 0 ? String(primaryColor) : String(secondaryColor);
  const muted = String(mutedColor);
  const accent = String(accentColor);
  const danger = String(dangerColor);
  const warning = String(warningColor);
  const menuRef = useRef<MenuComponentRef | null>(null);
  const settled = useRef(false);
  useEffect(() => {
    settled.current = true;
  }, []);
  const [measuredWidth, setMeasuredWidth] = useState<number>();
  const width = slotWidth ?? measuredWidth;
  const state = threadLiveState(task, unread, wait);
  const compaction = useContextCompaction(
    { serverId, agentId: task.agentId, task: { taskId: task.id, threadId: task.threadId } },
    task.threadId,
  );
  const status = threadStatusText(task, state, unread, wait, compaction?.status === "running", t, errorMessage);
  const statusColor =
    state === "needsYou" ? warning : state === "unread" ? accent : state === "problem" ? danger : muted;
  const when = formatUpdatedAt(task.closedAt ?? task.updatedAt, format);
  const menuItems = menu ? leafActions(menu.actions) : [];
  const row = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("mobile.chat.threads.open", {
        title: task.title,
        status,
      })}
      accessibilityActions={menuItems.map((action) => ({ name: action.id, label: action.title }))}
      onAccessibilityAction={(event) => menu?.onAction(task, event.nativeEvent.actionName)}
      className={grouped ? "flex-row items-center gap-3 py-2.5" : "flex-row items-center gap-3 py-3"}
      style={({ pressed }) => ({
        width: menu ? width : undefined,
        minHeight: ROW_MIN_HEIGHT,
        paddingHorizontal: THREAD_ROW_EDGE,
        opacity: pressed ? 0.58 : 1,
      })}
      onPress={() => {
        void haptics.selection();
        onPress(task);
      }}
      delayLongPress={longPressDelay}
      onLongPress={
        menu
          ? () => {
              void haptics.longPress();
              if (isAndroid) menuRef.current?.show();
            }
          : undefined
      }
    >
      {placement === "archived" && agent ? <ThreadAgentAvatar agent={agent} size={ARCHIVED_AVATAR} /> : null}
      <View className="min-w-0 flex-1 gap-0.5">
        <View className={grouped ? "flex-row items-center gap-3" : "flex-row items-center gap-2"}>
          <Animated.View key={task.title} entering={settled.current ? TITLE_IN : undefined} className="min-w-0 flex-1">
            <ThinkingTextGradient
              text={task.title}
              enabled={task.naming === true}
              foreground={task.state === "closed" ? muted : titleColor}
              muted={muted}
              numberOfLines={1}
              className={unread > 0 ? "font-semibold" : "font-normal"}
              textStyle={grouped ? typeScale.rowTitle : typeScale.body}
            />
          </Animated.View>
          <Typography.Paragraph
            className={unread > 0 ? "tabular-nums text-accent-text" : "tabular-nums text-muted"}
            numberOfLines={1}
            style={typeScale.caption}
          >
            {when}
          </Typography.Paragraph>
        </View>
        {state === "working" ? (
          <ThinkingTextGradient
            text={status}
            enabled
            foreground={accent}
            muted={muted}
            numberOfLines={1}
            textStyle={typeScale.caption}
          />
        ) : (
          <Typography.Paragraph numberOfLines={1} style={[typeScale.caption, { color: statusColor }]}>
            {status}
          </Typography.Paragraph>
        )}
      </View>
    </Pressable>
  );
  if (!menu) return row;
  return (
    <View onLayout={slotWidth === undefined ? (event) => setMeasuredWidth(event.nativeEvent.layout.width) : undefined}>
      {width === undefined ? (
        row
      ) : (
        <MenuView
          {...(isAndroid
            ? { ref: menuRef, colorScheme: theme === "dark" ? ("dark" as const) : ("light" as const) }
            : null)}
          shouldOpenOnLongPress
          actions={menu.actions}
          onPressAction={(event) => menu.onAction(task, event.nativeEvent.event)}
        >
          {row}
        </MenuView>
      )}
    </View>
  );
}
