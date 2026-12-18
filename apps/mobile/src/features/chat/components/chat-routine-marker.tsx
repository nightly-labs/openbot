import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { routineRunDetails } from "@openbot/team-client/agent-tasks";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Button, Typography } from "heroui-native";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import type { RoutineMarker, RoutineMarkerEvent, RoutineRunGroup } from "@/features/chat/model/chat-messages";
import { useThreadWaits } from "@/features/workspace/components/use-live-workspace";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { loadNewestTaskConversation } from "@/features/workspace/model/task-cache";
import { useText } from "@/shared/lib/text";
import {
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  CirclePause,
  CircleX,
  Clock3,
  LoaderCircle,
  type OpenBotIcon,
  TriangleAlert,
} from "@/shared/ui/icons";
import {
  ACTIVITY_ICON_SIZE,
  type ActivityColors,
  ChatActivityLine,
  ExpandChevron,
  useActivityColors,
} from "./chat-activity-line";
import { ChatMarkdown } from "./chat-markdown";
import { Spinner } from "./chat-subagents";

const ROUTINE_MARKER_ICONS: Record<RoutineMarkerEvent, OpenBotIcon> = {
  created: CalendarPlus,
  updated: CalendarClock,
  deleted: CalendarX2,
  queued: Clock3,
  running: LoaderCircle,
  "needs-attention": TriangleAlert,
  succeeded: CalendarCheck,
  failed: CircleX,
  interrupted: CirclePause,
  cancelled: CirclePause,
};

const OPEN_MS = 280;
const CLOSE_MS = 200;
const STAGGER_MS = 24;
const STAGGER_ROWS = 8;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_CLOSE = Easing.bezier(0.32, 0.08, 0.24, 1);

export interface RoutineGroupsState {
  collapse: boolean;
  groups: Map<string, { open: boolean; height: number; toggled: boolean }>;
}

export const RoutineGroupsContext = createContext<RoutineGroupsState>({ collapse: true, groups: new Map() });

function routineGroupOpen({ collapse, groups }: RoutineGroupsState, id: string): boolean {
  return groups.get(id)?.open ?? !collapse;
}

export function routineGroupKind(state: RoutineGroupsState, group: RoutineRunGroup): string {
  if (state.groups.get(group.id)?.toggled) return `routine-run-group:toggled:${group.id}`;
  return routineGroupOpen(state, group.id) ? `routine-run-group:${group.runs.length}` : "routine-run-group";
}

function markerColor(event: RoutineMarkerEvent, colors: ActivityColors) {
  if (event === "running") return colors.running;
  if (event === "failed" || event === "needs-attention") return colors.danger;
  return colors.muted;
}

function MarkerIcon({ event, colors }: { event: RoutineMarkerEvent; colors: ActivityColors }) {
  if (event === "running") return <Spinner color={colors.running} size={ACTIVITY_ICON_SIZE} />;
  const Icon = ROUTINE_MARKER_ICONS[event];
  return <Icon size={ACTIVITY_ICON_SIZE} color={markerColor(event, colors)} />;
}

interface RoutineChat {
  canReadRuns: boolean;
  canControlRuns: boolean;
  serverId: string;
  agentId: string;
  openRoutine: ((routineId: string) => void) | undefined;
}

export const RoutineOpenContext = createContext<RoutineChat | null>(null);

const OPENABLE_ROUTINE_EVENTS: ReadonlySet<RoutineMarkerEvent> = new Set(["created", "updated"]);

export function RoutineMarkerRow({ message }: { message: RoutineMarker }) {
  const { t } = useText();
  const colors = useActivityColors();
  const chat = useContext(RoutineOpenContext);
  const openRoutine = chat?.openRoutine;
  const [open, setOpen] = useState(false);
  if (message.card && chat) return <RoutineRunRow message={message} card={message.card} chat={chat} />;
  const answers = message.quietAnswers ?? [];
  const showRoutine =
    openRoutine && OPENABLE_ROUTINE_EVENTS.has(message.event) ? () => openRoutine(message.routineId) : null;
  const line = (
    <ChatActivityLine
      icon={<MarkerIcon event={message.event} colors={colors} />}
      label={t(message.label)}
      name={message.routineName}
      accessibilityLabel={`${t(message.label)}, ${message.routineName}`}
      {...(answers.length > 0
        ? {
            accessibilityState: { expanded: open },
            onPress: () => setOpen(!open),
            trailing: <ExpandChevron open={open} />,
          }
        : showRoutine
          ? { onPress: showRoutine }
          : {})}
    />
  );
  if (answers.length === 0) return line;
  return (
    <View>
      {line}
      {open ? (
        <View className="gap-2 ps-5 pe-1 pt-1">
          {answers.map((answer) => (
            <ChatMarkdown key={answer.id} body={answer.body} color={colors.name} compact finished />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function RoutineRunRow({
  message,
  card,
  chat,
}: {
  message: RoutineMarker;
  card: NonNullable<RoutineMarker["card"]>;
  chat: RoutineChat;
}) {
  const { agentId, serverId } = chat;
  const { t, format, errorMessage } = useText();
  const colors = useActivityColors();
  const scope = useQueryScope();
  const queryClient = useQueryClient();
  const { loadAgentTasks, loadArchivedRoutineTask, loadAgentTaskConversation, controlAgentTask, stopRoutineRun } =
    useMobileWorkspaceActions();
  const available = chat.canReadRuns;
  const [expanded, setExpanded] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [opening, setOpening] = useState(false);
  const recent = useQuery({
    queryKey: queryKeys.agentTasks(scope, serverId, agentId),
    enabled: available && expanded,
    queryFn: () => loadAgentTasks(agentId, serverId),
    select: (data) => ({
      task: data.tasks.find((item) => item.routineId === message.routineId),
      full: data.tasks.length >= INPUT_LIMITS.agentTasks,
    }),
  }).data;
  const target = { routineId: message.routineId };
  const archived = useQuery({
    queryKey: queryKeys.archivedRoutineTask(scope, serverId, agentId, target),
    enabled: available && expanded && !!recent?.full && !recent.task,
    retry: false,
    queryFn: () => loadArchivedRoutineTask(agentId, target, serverId),
  });
  const task = recent?.task ?? archived.data;
  const taskId = task?.id;
  const waits = useThreadWaits(serverId);
  const running = message.event === "running" || message.event === "needs-attention";
  const pending =
    chat.canControlRuns && running && task
      ? waits.find((wait) => wait.threadId === task.threadId && wait.agentId === agentId)
      : undefined;
  const request = pending?.reason;
  const prompt = pending?.questions?.[0];
  const needsAttention = chat.canControlRuns && (message.event === "needs-attention" || !!request);
  const canStop = chat.canControlRuns && (running || message.event === "queued");
  const threadKey = queryKeys.agentTaskConversation(scope, serverId, taskId ?? "");
  const details = useQuery({
    queryKey: threadKey,
    enabled: available && !!taskId && expanded,
    retry: false,
    queryFn: () =>
      loadNewestTaskConversation(queryClient, threadKey, () =>
        loadAgentTaskConversation({ agentId, taskId: taskId ?? "" }, serverId),
      ),
    select: (snapshot) => routineRunDetails(snapshot.messages, card.runId),
  }).data;
  const stop = async () => {
    if (!canStop || stopping) return;
    setStopping(true);
    try {
      await stopRoutineRun({ agentId, routineId: message.routineId, runId: card.runId }, serverId);
    } catch (error) {
      const title = t("mobile.server.threads.error.stop");
      showFailureAlert(error, "team", title, errorMessage(error, title));
    } finally {
      setStopping(false);
    }
  };
  const time = format.date(new Date(card.createdAt), { hour: "2-digit", minute: "2-digit" });
  const action =
    request === "question"
      ? t("mobile.agent.list.waiting.action.question")
      : request === "takeover"
        ? t("mobile.agent.list.waiting.action.takeover")
        : needsAttention
          ? t("mobile.agent.list.waiting.action.approval")
          : t("mobile.chat.routine.openThread");
  const open = async () => {
    if (!taskId || opening) return;
    setOpening(true);
    try {
      if (task?.state === "closed" && chat.canControlRuns)
        await controlAgentTask("reopen", { agentId, taskId }, serverId);
      const focus =
        running || message.event === "queued"
          ? {}
          : details?.messageId
            ? { messageId: details.messageId }
            : { routineRunId: card.runId };
      router.push({ pathname: "/task/[taskId]", params: { agentId, serverId, taskId, ...focus } });
    } catch (error) {
      const title = t("mobile.server.threads.error.reopen");
      showFailureAlert(error, "team", title, errorMessage(error, title));
    } finally {
      setOpening(false);
    }
  };
  return (
    <View className="my-1 gap-2 rounded-2xl border border-border bg-surface p-3">
      <ChatActivityLine
        icon={<MarkerIcon event={message.event} colors={colors} />}
        label={t(message.label)}
        name={message.routineName}
        meta={time}
        accessibilityLabel={`${message.routineName}, ${t(message.label)}, ${time}`}
        {...(available && (taskId || recent?.full || !recent)
          ? {
              accessibilityState: { expanded },
              onPress: () => setExpanded(!expanded),
              trailing: <ExpandChevron open={expanded} />,
            }
          : {})}
      />
      {prompt?.question && !prompt.isSecret ? (
        <Typography.Paragraph type="body-sm" numberOfLines={3}>
          {prompt.question}
        </Typography.Paragraph>
      ) : null}
      {running && !needsAttention && task?.progress ? (
        <Typography.Paragraph type="body-sm" className="text-text-secondary" numberOfLines={2}>
          {task.progress}
        </Typography.Paragraph>
      ) : null}
      {expanded && details ? (
        <View className="gap-1">
          <Typography.Paragraph type="body-sm" numberOfLines={4}>
            {details.instruction}
          </Typography.Paragraph>
          {details.steps.map((step) => (
            <Typography.Paragraph key={step.id} type="body-xs" className="text-text-muted" numberOfLines={2}>
              {step.text}
            </Typography.Paragraph>
          ))}
          {(message.event === "succeeded" || message.event === "failed") && details.answer ? (
            <Typography.Paragraph type="body-sm" numberOfLines={4}>
              {details.answer}
            </Typography.Paragraph>
          ) : null}
        </View>
      ) : null}
      {available && (canStop || (taskId && expanded)) ? (
        <View className="flex-row flex-wrap items-center gap-2">
          {taskId && (expanded || needsAttention) ? (
            <Button size="sm" variant="secondary" isDisabled={opening} onPress={() => void open()}>
              <Button.Label>{action}</Button.Label>
            </Button>
          ) : null}
          {canStop ? (
            <Button size="sm" variant="ghost" isDisabled={stopping} onPress={() => void stop()}>
              <Button.Label className="text-danger-text">{t("mobile.workflow.run.stop")}</Button.Label>
            </Button>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function GroupedMarker({
  message,
  index,
  openness,
  opening,
}: {
  message: RoutineMarker;
  index: number;
  openness: SharedValue<number>;
  opening: SharedValue<boolean>;
}) {
  const start = (Math.min(index, STAGGER_ROWS) * STAGGER_MS) / OPEN_MS;
  const style = useAnimatedStyle(() => {
    const value = openness.get();
    const shown = opening.get() ? interpolate(value, [start, 1], [0, 1], "clamp") : value;
    return { opacity: shown, transform: [{ translateY: -4 * (1 - shown) }] };
  });
  return (
    <Animated.View style={style}>
      <RoutineMarkerRow message={message} />
    </Animated.View>
  );
}

export function RoutineRunGroupRow({ group }: { group: RoutineRunGroup }) {
  const { t, format } = useText();
  const colors = useActivityColors();
  const groupsState = useContext(RoutineGroupsContext);
  const { groups } = groupsState;
  const [saved] = useState(() => groups.get(group.id));
  const [open, setOpen] = useState(() => routineGroupOpen(groupsState, group.id));
  const [mounted, setMounted] = useState(open);
  const [initialHeight] = useState(saved?.height ?? (open ? -1 : 0));
  const [floating, setFloating] = useState(initialHeight >= 0);
  const openOnLayout = useRef(false);
  const openness = useSharedValue(open ? 1 : 0);
  const opening = useSharedValue(open);
  const contentHeight = useSharedValue(initialHeight);
  useEffect(() => {
    opening.set(open);
    openness.set(
      withTiming(open ? 1 : 0, {
        duration: open ? OPEN_MS : CLOSE_MS,
        easing: open ? EASE_OUT : EASE_CLOSE,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [open, opening, openness]);
  const panelStyle = useAnimatedStyle(() => {
    const height = contentHeight.get();
    return height < 0 ? {} : { height: height * openness.get() };
  });
  const lead = group.runs.find((run) => run.event === "failed") ?? group.runs.at(-1);
  const title = group.routineName ?? t("mobile.chat.routine.group.title");
  const count = group.runs.length;
  return (
    <View>
      <ChatActivityLine
        icon={<MarkerIcon event={lead?.event ?? "updated"} colors={colors} />}
        name={title}
        accessibilityState={{ expanded: open }}
        accessibilityLabel={[
          title,
          lead?.event === "failed" ? t(lead.label) : null,
          t("mobile.chat.routine.group.count", { count }),
        ]
          .filter(Boolean)
          .join(", ")}
        onPress={() => {
          if (!mounted) {
            openOnLayout.current = true;
            setMounted(true);
            return;
          }
          groups.set(group.id, { open: !open, height: contentHeight.get(), toggled: true });
          setOpen(!open);
        }}
        trailing={
          <>
            <View className="min-w-5 items-center rounded-full bg-control px-1.5">
              <Typography.Paragraph
                type="body-xs"
                className="font-medium"
                maxFontSizeMultiplier={1.4}
                style={{ color: colors.muted, fontVariant: ["tabular-nums"] }}
              >
                {format.number(count)}
              </Typography.Paragraph>
            </View>
            <ExpandChevron open={open} />
          </>
        }
      />
      <Animated.View
        style={[{ overflow: "hidden", alignSelf: "stretch" }, panelStyle]}
        pointerEvents={open ? "auto" : "none"}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? "auto" : "no-hide-descendants"}
      >
        {mounted ? (
          <View
            className={floating ? "absolute inset-x-0 top-0 ps-5" : "ps-5"}
            onLayout={(event) => {
              const { height } = event.nativeEvent.layout;
              contentHeight.set(height);
              const opens = openOnLayout.current;
              openOnLayout.current = false;
              const toggled = opens || Boolean(groups.get(group.id)?.toggled);
              groups.set(group.id, { open: open || opens, height, toggled });
              if (!floating) setFloating(true);
              if (opens) setOpen(true);
            }}
          >
            {group.runs.map((run, index) => (
              <GroupedMarker key={run.id} message={run} index={index} openness={openness} opening={opening} />
            ))}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}
