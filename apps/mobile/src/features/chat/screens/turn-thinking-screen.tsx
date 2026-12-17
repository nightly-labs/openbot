import type { AgentTasksSnapshot, ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { skipToken, useQuery } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { Button, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import ArrowDown from "lucide-react-native/icons/arrow-down";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Puzzle from "lucide-react-native/icons/puzzle";
import {
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  View,
} from "react-native";
import type { KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LayoutAnimationConfig,
  ReduceMotion,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { channelTaskActivities } from "@/features/channels/model/channel-task-actions";
import { useRemoteChatContent } from "@/features/servers/model/use-remote-chat-content";
import { useThreadOlderMessages } from "@/features/servers/model/use-thread-older-messages";
import { useTurnStepLinesOf } from "@/features/workspace/components/use-agent-activity";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { SheetScrollView } from "@/shared/components/sheet-scroll-view";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { ChatMarkdown } from "../components/chat-markdown";
import { turnDuration } from "../components/chat-turn-steps-row";
import { firstParam, useAgentConversation } from "../components/use-conversation-message";
import { type TurnThinkingStep, turnStartLoaded, turnThinkingSteps, turnTimes } from "../model/turn-thinking";

const FOLLOW_SLACK = 48;
const STEP_PAGE = 30;
const WINDOW_EDGE = 600;
const ANCHOR_WAIT_MS = 1000;
const FOLLOW_STEPS = STEP_PAGE * 2;
const NO_MESSAGES: never[] = [];

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const STEP_FADE = { duration: 280, easing: EASE_OUT, reduceMotion: ReduceMotion.Never };
const STEP_MOVE = { duration: 360, easing: EASE_OUT, reduceMotion: ReduceMotion.System };
const DOT_POP = { duration: 320, easing: EASE_OUT, reduceMotion: ReduceMotion.System };

function stepEntering() {
  "worklet";
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 12 }] },
    animations: {
      opacity: withTiming(1, STEP_FADE),
      transform: [{ translateY: withTiming(0, STEP_MOVE) }],
    },
  };
}

function stepFading() {
  "worklet";
  return {
    initialValues: { opacity: 0 },
    animations: { opacity: withTiming(1, STEP_FADE) },
  };
}

function dotEntering() {
  "worklet";
  return {
    initialValues: { transform: [{ scale: 0.3 }] },
    animations: { transform: [{ scale: withDelay(80, withTiming(1, DOT_POP)) }] },
  };
}

function useElapsedSeconds(startedAt: number | null, running: boolean): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return startedAt === null ? null : Math.max(0, Math.round((now - startedAt) / 1000));
}

function StepError({ error, muted }: { error: string; muted: string }) {
  const { t } = useText();
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <View className="mt-1.5 gap-1.5">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={8}
        className="flex-row items-center gap-1 self-start py-0.5"
        onPress={() => {
          void haptics.selection();
          setOpen((current) => !current);
        }}
      >
        <Chevron size={12} color={muted} />
        <Typography.Paragraph type="body-xs" className="font-medium text-muted">
          {open ? t("mobile.chat.thinking.hideError") : t("mobile.chat.thinking.showError")}
        </Typography.Paragraph>
      </Pressable>
      {open ? (
        <View className="rounded-xl bg-control px-3 py-2.5">
          <Typography.Paragraph type="body-xs" selectable className="font-mono text-muted">
            {error}
          </Typography.Paragraph>
        </View>
      ) : null}
    </View>
  );
}

interface TimelineStepProps {
  step: TurnThinkingStep;
  last: boolean;
  arrived: boolean;
  foreground: string;
  muted: string;
  accent: string;
  rail: string;
  reducedMotion: boolean;
  remoteContent: boolean;
  onLayout: (id: string, y: number) => void;
}

function sameStep(left: TurnThinkingStep, right: TurnThinkingStep): boolean {
  if (left.id !== right.id || left.kind !== right.kind || left.text !== right.text) return false;
  if (left.kind === "progress" && right.kind === "progress") return left.error === right.error;
  return left.kind !== "thought" || right.kind !== "thought" || left.streaming === right.streaming;
}

const TimelineStep = memo(
  function TimelineStep({
    step,
    last,
    arrived,
    foreground,
    muted,
    accent,
    rail,
    reducedMotion,
    remoteContent,
    onLayout,
  }: TimelineStepProps) {
    const { sourceText } = useText();
    return (
      <Animated.View
        entering={arrived ? (reducedMotion ? stepFading : stepEntering) : undefined}
        onLayout={(event) => onLayout(step.id, event.nativeEvent.layout.y)}
        className="flex-row gap-3"
      >
        <View className="w-5 items-center">
          {step.kind === "thought" ? (
            <Animated.View
              entering={arrived && !reducedMotion ? dotEntering : undefined}
              className="mt-1.5 size-2.5 rounded-full border-2"
              style={{ borderColor: accent }}
            />
          ) : (
            <View className="mt-0.5">
              <Puzzle size={14} color={muted} />
            </View>
          )}
          {last ? null : <View className="mt-1.5 w-px flex-1" style={{ backgroundColor: rail }} />}
        </View>
        <View className={step.kind === "thought" ? "min-w-0 flex-1 pb-5" : "min-w-0 flex-1 pb-4"}>
          {step.kind === "thought" ? (
            <ChatMarkdown
              body={step.text}
              color={foreground}
              streaming={step.streaming}
              finished={!step.streaming}
              animationEnabled={step.streaming}
              selectable={isIOS || !step.streaming}
              linkFavicons={false}
              remoteContent={remoteContent}
            />
          ) : (
            <>
              <Typography.Paragraph type="body-sm" className="text-muted">
                {sourceText(step.text)}
              </Typography.Paragraph>
              {step.error ? <StepError error={step.error} muted={muted} /> : null}
            </>
          )}
        </View>
      </Animated.View>
    );
  },
  (left, right) =>
    sameStep(left.step, right.step) &&
    left.last === right.last &&
    left.arrived === right.arrived &&
    left.foreground === right.foreground &&
    left.muted === right.muted &&
    left.accent === right.accent &&
    left.rail === right.rail &&
    left.reducedMotion === right.reducedMotion &&
    left.remoteContent === right.remoteContent &&
    left.onLayout === right.onLayout,
);

interface TurnConversation {
  messages: readonly ConversationMessage[];
  activeTurnId: string | null;
  hasOlder: boolean;
  olderLoading: boolean;
  olderError: boolean;
  loadOlder: () => Promise<unknown>;
  agentId?: string;
}

function useChannelTurnConversation(
  serverId: string,
  channelId: string | undefined,
  turnId: string,
): TurnConversation | null {
  const { channelStore } = useMobileWorkspaceActions();
  const subscribe = useCallback(
    (listener: () => void) => (channelId === undefined ? () => undefined : channelStore.subscribe(serverId, listener)),
    [channelStore, serverId, channelId],
  );
  const view = useSyncExternalStore(
    subscribe,
    useCallback(
      () => (channelId === undefined ? undefined : channelStore.channelView(serverId, channelId)),
      [channelStore, serverId, channelId],
    ),
  );
  useEffect(
    () => (channelId === undefined ? undefined : channelStore.observe(serverId, channelId)),
    [channelStore, serverId, channelId],
  );
  const [older, setOlder] = useState<"idle" | "loading" | "failed">("idle");
  const loadOlder = useCallback(async () => {
    if (channelId === undefined) return;
    setOlder("loading");
    try {
      await channelStore.older(serverId, channelId);
      setOlder("idle");
    } catch (error) {
      setOlder("failed");
      throw error;
    }
  }, [channelStore, serverId, channelId]);
  const page = view?.page;
  const leadAgentId = (view?.summary ?? page?.channel)?.leadAgentId ?? null;
  return useMemo(() => {
    if (channelId === undefined) return null;
    const entries = page?.messages ?? [];
    const shown = entries.filter((entry) => !(entry.superseded && entry.message.itemType === "commentary"));
    const agentId = entries.find((entry) => entry.author.kind === "agent" && entry.message.turnId === turnId)?.author
      .id;
    const latestTurn = entries.findLast((entry) => entry.author.id === agentId && entry.message.turnId)?.message.turnId;
    const running = channelTaskActivities(page?.tasks ?? [], entries, leadAgentId).some(
      (activity) => activity.agentId === agentId && (activity.turnId ?? latestTurn) === turnId,
    );
    return {
      messages: shown.map((entry) => entry.message),
      activeTurnId: agentId && running ? turnId : null,
      hasOlder: page?.olderCursor != null,
      olderLoading: older === "loading",
      olderError: older === "failed",
      loadOlder,
      agentId,
    };
  }, [channelId, page, leadAgentId, turnId, older, loadOlder]);
}

function useTurnConversation(agentId: string, serverId: string, taskId: string | undefined): TurnConversation {
  const queryScope = useQueryScope();
  const conversation = useAgentConversation(agentId);
  const loadOlderMessages = useMobileWorkspaceSelector((current) => current.loadOlderMessages);
  const loadOlder = useCallback(() => loadOlderMessages(agentId, serverId), [loadOlderMessages, agentId, serverId]);
  const taskConversation = useQuery<ConversationSnapshot>({
    queryKey: queryKeys.agentTaskConversation(queryScope, serverId, taskId ?? ""),
    queryFn: skipToken,
  });
  const tasks = useQuery<AgentTasksSnapshot>({
    queryKey: queryKeys.agentTasks(queryScope, serverId, agentId),
    queryFn: skipToken,
  });
  const taskOlder = useThreadOlderMessages({
    serverId,
    agentId,
    taskId: taskId ?? "",
    snapshot: taskConversation.data,
    enabled: taskId !== undefined && agentId !== "",
  });
  if (taskId === undefined)
    return {
      messages: conversation?.messages ?? NO_MESSAGES,
      activeTurnId: conversation?.activeTurnId ?? null,
      hasOlder: Boolean(conversation?.pageInfo.hasOlder && !conversation.detached),
      olderLoading: conversation?.olderLoading ?? false,
      olderError: conversation?.olderError ?? false,
      loadOlder,
    };
  return {
    messages: taskOlder.messages ?? NO_MESSAGES,
    activeTurnId: tasks.data?.tasks.find((task) => task.id === taskId)?.activeTurnId ?? null,
    hasOlder: taskOlder.hasOlder,
    olderLoading: taskOlder.olderLoading,
    olderError: taskOlder.olderError,
    loadOlder: taskOlder.loadOlder,
  };
}

interface StepWindow {
  topId: string | null;
  bottomId: string | null;
}

export function TurnThinkingScreen() {
  const text = useText();
  const { t } = text;
  const params = useLocalSearchParams<{
    agentId?: string;
    turnId: string;
    serverId?: string;
    taskId?: string;
    channelId?: string;
  }>();
  const turnId = firstParam(params.turnId) ?? "";
  const taskId = firstParam(params.taskId);
  const serverParam = firstParam(params.serverId);
  const channelConversation = useChannelTurnConversation(serverParam ?? "", firstParam(params.channelId), turnId);
  const agentId = firstParam(params.agentId) ?? channelConversation?.agentId ?? "";
  const agent = useMobileWorkspaceSelector((current) =>
    current.agents.find(
      (candidate) => candidate.id === agentId && (serverParam === undefined || candidate.serverId === serverParam),
    ),
  );
  const serverId = serverParam ?? agent?.serverId ?? "";
  const remoteContent = useRemoteChatContent(serverId);
  const agentConversation = useTurnConversation(channelConversation ? "" : agentId, serverId, taskId);
  const { messages, activeTurnId, hasOlder, olderLoading, olderError, loadOlder } =
    channelConversation ?? agentConversation;
  const shownTurnIds = useMemo(() => [turnId], [turnId]);
  const lines = useTurnStepLinesOf(serverId, shownTurnIds)[turnId];
  const steps = useMemo(() => turnThinkingSteps(messages, turnId, lines), [messages, turnId, lines]);
  const times = useMemo(() => turnTimes(messages, turnId), [messages, turnId]);
  const running = activeTurnId === turnId;
  const elapsed = useElapsedSeconds(times?.startedAt ?? null, running);
  const seconds = running ? elapsed : times ? Math.round((times.endedAt - times.startedAt) / 1000) : null;
  const reducedMotion = useReducedMotion();
  const [foreground, muted, accent, rail] = useThemeColor(["foreground", "muted", "accent", "separator"]);
  const needsEarlier = hasOlder && !turnStartLoaded(messages, turnId);

  const openWindow = (): StepWindow =>
    running
      ? { topId: steps.length > STEP_PAGE ? (steps.at(-STEP_PAGE)?.id ?? null) : null, bottomId: null }
      : { topId: null, bottomId: steps.length > STEP_PAGE ? (steps[STEP_PAGE - 1]?.id ?? null) : null };
  const [stepWindow, setStepWindow] = useState<StepWindow | null>(null);
  const shownWindow = stepWindow ?? openWindow();
  useEffect(() => {
    if (stepWindow === null && steps.length > 0) setStepWindow(shownWindow);
  });
  const lastIndices = useRef({ top: 0, bottom: STEP_PAGE });
  const indexOf = (id: string | null, empty: number, fallback: number) => {
    if (id === null) return empty;
    const index = steps.findIndex((step) => step.id === id);
    return index >= 0 ? index : Math.min(fallback, steps.length);
  };
  const topIndex = indexOf(shownWindow.topId, 0, lastIndices.current.top);
  const endIndex = Math.max(topIndex, indexOf(shownWindow.bottomId, steps.length - 1, lastIndices.current.bottom) + 1);
  const shownSteps = steps.slice(topIndex, endIndex);

  const seen = useRef<Set<string> | null>(null);
  seen.current ??= new Set(steps.map((step) => step.id));
  let newestSeen = steps.length - 1;
  while (newestSeen >= 0 && !seen.current.has(steps[newestSeen]?.id ?? "")) newestSeen -= 1;
  const arrivedFrom = newestSeen + 1;
  useLayoutEffect(() => {
    lastIndices.current = { top: topIndex, bottom: endIndex - 1 };
    for (const step of steps) seen.current?.add(step.id);
  }, [steps, topIndex, endIndex]);

  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const following = useRef(true);
  const [behind, setBehind] = useState(false);
  const offset = useRef(0);
  const atTop = useRef(true);
  const positions = useRef(new Map<string, number>()).current;
  const anchor = useRef<{ id: string; y: number; at: number } | null>(null);
  const onStepLayout = useCallback(
    (id: string, y: number) => {
      positions.set(id, y);
      const held = anchor.current;
      if (held?.id !== id || held.y === y) return;
      anchor.current = null;
      scroll.current?.scrollTo({ y: offset.current + y - held.y, animated: false });
    },
    [positions],
  );
  const holdFirstStep = () => {
    const first = shownSteps[0];
    const y = first && positions.get(first.id);
    if (first && y !== undefined) anchor.current = { id: first.id, y, at: Date.now() };
  };
  const loadEarlier = () => {
    if (topIndex !== 0 || !needsEarlier || olderLoading || olderError) return;
    holdFirstStep();
    void loadOlder().catch(() => undefined);
  };
  const showEarlier = () => {
    if (topIndex === 0) return loadEarlier();
    if (anchor.current && Date.now() - anchor.current.at < ANCHOR_WAIT_MS) return;
    holdFirstStep();
    const top = Math.max(0, topIndex - STEP_PAGE);
    setStepWindow({ ...shownWindow, topId: top === 0 ? null : (steps[top]?.id ?? null) });
  };
  const showLater = () => {
    if (shownWindow.bottomId === null) return;
    const bottom = endIndex - 1 + STEP_PAGE;
    setStepWindow({ ...shownWindow, bottomId: bottom >= steps.length - 1 ? null : (steps[bottom]?.id ?? null) });
  };
  const followTopId =
    running && shownWindow.bottomId === null && endIndex - topIndex > FOLLOW_STEPS
      ? (steps[endIndex - STEP_PAGE]?.id ?? null)
      : null;
  useEffect(() => {
    if (followTopId !== null && following.current && !atTop.current)
      setStepWindow({ topId: followTopId, bottomId: null });
  }, [followTopId]);
  const loadEarlierNow = useRef(loadEarlier);
  loadEarlierNow.current = loadEarlier;
  useEffect(() => {
    if (needsEarlier && !olderLoading && atTop.current) loadEarlierNow.current();
  }, [needsEarlier, olderLoading]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentInset, contentSize, layoutMeasurement } = event.nativeEvent;
    offset.current = contentOffset.y;
    const atEnd = contentOffset.y + layoutMeasurement.height >= contentSize.height - FOLLOW_SLACK;
    following.current = atEnd;
    if (atEnd) setBehind(false);
    atTop.current = contentOffset.y + (contentInset?.top ?? 0) < WINDOW_EDGE;
    if (atTop.current) showEarlier();
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - WINDOW_EDGE) showLater();
  };
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const coveredTop = isIOS ? headerHeight : 0;
  const viewportHeight = useRef(0);
  const contentHeight = useRef(0);
  const opened = useRef(false);
  const placed = useRef(false);
  const follow = useCallback(() => {
    if (!running || viewportHeight.current === 0 || contentHeight.current === 0) return;
    const first = !placed.current;
    placed.current = true;
    if (contentHeight.current <= viewportHeight.current - coveredTop) return;
    if (following.current) scroll.current?.scrollToEnd({ animated: !first && !reducedMotion });
    else setBehind(true);
  }, [running, reducedMotion, coveredTop]);
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      viewportHeight.current = event.nativeEvent.layout.height;
      if (following.current) follow();
    },
    [follow],
  );
  const onContentSizeChange = useCallback(
    (_width: number, height: number) => {
      contentHeight.current = height;
      if (!opened.current) {
        opened.current = true;
        following.current = running;
      }
      follow();
    },
    [running, follow],
  );
  const toLatest = useCallback(() => {
    following.current = true;
    setBehind(false);
    scroll.current?.scrollToEnd({ animated: true });
  }, []);

  const stepCount = t("mobile.chat.thinking.steps", { count: steps.length });
  const title = running
    ? t("mobile.chat.thinking.titleLive")
    : seconds !== null
      ? t("mobile.chat.thinking.titleDone", { duration: turnDuration(seconds, text) })
      : t("mobile.app.route.thinking");
  const status = running
    ? t("mobile.chat.thinking.statusLive", {
        steps: stepCount,
        duration: elapsed === null ? "" : turnDuration(elapsed, text),
      })
    : stepCount;

  return (
    <View style={{ flex: 1 }} onLayout={onLayout}>
      <Stack.Screen options={{ title }} />
      <SheetScrollView
        scrollRef={scroll}
        onScroll={onScroll}
        onContentSizeChange={onContentSizeChange}
        contentContainerClassName="px-5 pb-safe-offset-8 pt-5"
        keyboardAware={false}
      >
        <LayoutAnimationConfig skipEntering>
          <View className="mb-4 flex-row items-center gap-2">
            {running ? <View className="size-2 rounded-full bg-success" /> : null}
            <Typography.Paragraph type="body-xs" className="text-muted">
              {agent ? `${agent.name} · ${status}` : status}
            </Typography.Paragraph>
          </View>
          {steps.length === 0 ? (
            <Typography.Paragraph type="body-sm" className="text-muted">
              {running ? t("mobile.chat.activity.thinking") : t("mobile.chat.thinking.empty")}
            </Typography.Paragraph>
          ) : (
            shownSteps.map((step, index) => (
              <TimelineStep
                key={step.id}
                step={step}
                last={topIndex + index === steps.length - 1}
                arrived={topIndex + index >= arrivedFrom}
                foreground={foreground}
                muted={muted}
                accent={accent}
                rail={rail}
                reducedMotion={reducedMotion}
                remoteContent={remoteContent}
                onLayout={onStepLayout}
              />
            ))
          )}
        </LayoutAnimationConfig>
      </SheetScrollView>
      {behind ? (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(140)}
          className="absolute inset-x-0 bottom-safe-offset-4 items-center"
          pointerEvents="box-none"
        >
          <Button size="sm" variant="secondary" onPress={toLatest} className="rounded-full">
            <ArrowDown size={14} color={foreground} />
            <Button.Label>{t("mobile.chat.thinking.latest")}</Button.Label>
          </Button>
        </Animated.View>
      ) : null}
    </View>
  );
}
