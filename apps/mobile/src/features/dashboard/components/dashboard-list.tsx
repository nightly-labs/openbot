import type { DashboardCard } from "@openbot/contracts/ipc";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import {
  type ComponentRef,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { RefreshControl, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { clearChartTooltips } from "@/shared/components/chart-view";
import type { LargeTitleScrollProps } from "@/shared/components/large-title";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";
import { ChartArea, FileText, Hash, type OpenBotIcon } from "@/shared/ui/icons";
import { beforeCardId, cardsInOrder, type DashboardRow, dashboardRows, movedCardIds } from "../model/use-dashboard";
import { type DashboardCardActions, DashboardCardView } from "./dashboard-card";
import { TREND_HEIGHT } from "./dashboard-number";

const ROW_GAP = 8;
const PAGE_PADDING = 16;
const VISIBLE_SCREENS = 5;
const FIRST_ROWS = 6;
const LONG_PRESS_MS = 350;
const TREND_BOTTOM_GAP = 16;
const COMPACT_HEIGHT = 52;
const COMPACT_STEP = COMPACT_HEIGHT + ROW_GAP;
const COMPACT_ICON = 32;
const LIFT_SCALE = 1.03;
const EDGE = 96;
const TOP_ROOM = 120;
const BOTTOM_ROOM = 48;
const MAX_SCROLL_STEP = 12;
const MEASURE_TIMEOUT_MS = 250;
const EASE = Easing.bezier(0.2, 0, 0, 1);
const SHIFT = { duration: 180, easing: EASE, reduceMotion: ReduceMotion.System } as const;
const COLLAPSE = { duration: 260, easing: EASE, reduceMotion: ReduceMotion.System } as const;
const SETTLE = { duration: 180, easing: EASE, reduceMotion: ReduceMotion.System } as const;
const OVERLAY_IN = FadeIn.duration(200).reduceMotion(ReduceMotion.System);
const OVERLAY_OUT = FadeOut.duration(200).reduceMotion(ReduceMotion.System);
const KIND_ICON: Readonly<Record<DashboardCard["body"]["kind"], OpenBotIcon>> = {
  chart: ChartArea,
  stat: Hash,
  numbers: Hash,
  text: FileText,
};

type SlotView = ComponentRef<typeof View>;
type MoveCard = (cardId: string, before: string | null) => Promise<void>;
type Positions = Record<string, number>;

interface ReorderSession {
  dragId: string;
  order: readonly string[];
  from: Readonly<Record<string, number>>;
}

interface ReorderShared {
  active: SharedValue<string | null>;
  lifted: SharedValue<boolean>;
  pressed: SharedValue<boolean>;
  fingerY: SharedValue<number>;
  viewTop: SharedValue<number>;
  viewHeight: SharedValue<number>;
  listTop: SharedValue<number>;
  positions: SharedValue<Positions>;
  settleY: SharedValue<number>;
}

interface ReorderContextValue {
  session: ReorderSession | null;
  shared: ReorderShared;
  registerSlot: (cardId: string, view: SlotView | null) => void;
  begin: (cardId: string) => void;
  finish: (order: string[]) => void;
}

const ReorderContext = createContext<ReorderContextValue | null>(null);

function useReorderContext(): ReorderContextValue {
  const value = useContext(ReorderContext);
  if (!value) throw new Error("The Dashboard reorder context is missing.");
  return value;
}

function positionsOf(ids: readonly string[]): Positions {
  return Object.fromEntries(ids.map((id, index) => [id, index]));
}

function orderOf(positions: Positions): string[] {
  "worklet";
  return Object.keys(positions).sort((a, b) => (positions[a] ?? 0) - (positions[b] ?? 0));
}

function movePosition(positions: Positions, id: string, target: number): Positions {
  "worklet";
  const order = orderOf(positions).filter((candidate) => candidate !== id);
  order.splice(target, 0, id);
  const next: Positions = {};
  for (let index = 0; index < order.length; index += 1) next[order[index] ?? ""] = index;
  return next;
}

function selectionHaptic(): void {
  void haptics.selection();
}

function liftedTop(shared: ReorderShared): number {
  "worklet";
  return shared.fingerY.get() - shared.viewTop.get() - COMPACT_HEIGHT / 2;
}

function retarget(shared: ReorderShared, id: string): void {
  "worklet";
  const positions = shared.positions.get();
  const count = Object.keys(positions).length;
  const target = Math.min(
    count - 1,
    Math.max(0, Math.round((liftedTop(shared) - shared.listTop.get()) / COMPACT_STEP)),
  );
  if (target === positions[id]) return;
  shared.positions.set(movePosition(positions, id, target));
  scheduleOnRN(selectionHaptic);
}

function liftOnUI(
  shared: ReorderShared,
  cardId: string,
  frame: { y: number; height: number },
  positions: Positions,
  show: (cardId: string) => void,
  abort: (cardId: string) => void,
): void {
  "worklet";
  if (!shared.pressed.get()) {
    scheduleOnRN(abort, cardId);
    return;
  }
  shared.viewTop.set(frame.y);
  shared.viewHeight.set(frame.height);
  shared.positions.set(positions);
  shared.listTop.set(shared.fingerY.get() - frame.y - COMPACT_HEIGHT / 2 - (positions[cardId] ?? 0) * COMPACT_STEP);
  shared.settleY.set(0);
  shared.lifted.set(true);
  shared.active.set(cardId);
  scheduleOnRN(show, cardId);
}

function measureTop(view: SlotView): Promise<number | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), MEASURE_TIMEOUT_MS);
    view.measureInWindow((_x, y, width, height) => {
      clearTimeout(timer);
      resolve(width > 0 && height > 0 ? y : null);
    });
  });
}

function measureWindow(view: SlotView | null): Promise<{ y: number; height: number } | null> {
  return new Promise((resolve) => {
    if (!view) {
      resolve(null);
      return;
    }
    const timer = setTimeout(() => resolve(null), MEASURE_TIMEOUT_MS);
    view.measureInWindow((_x, y, _width, height) => {
      clearTimeout(timer);
      resolve({ y, height });
    });
  });
}

function useReorderShared(): ReorderShared {
  const active = useSharedValue<string | null>(null);
  const lifted = useSharedValue(false);
  const pressed = useSharedValue(false);
  const fingerY = useSharedValue(0);
  const viewTop = useSharedValue(0);
  const viewHeight = useSharedValue(0);
  const listTop = useSharedValue(0);
  const positions = useSharedValue<Positions>({});
  const settleY = useSharedValue(0);
  return useMemo(
    () => ({ active, lifted, pressed, fingerY, viewTop, viewHeight, listTop, positions, settleY }),
    [active, lifted, pressed, fingerY, viewTop, viewHeight, listTop, positions, settleY],
  );
}

function useReorder({
  order,
  setPreview,
  onMove,
}: {
  order: readonly string[];
  setPreview: (order: readonly string[] | null) => void;
  onMove: MoveCard;
}) {
  const shared = useReorderShared();
  const [session, setSession] = useState<ReorderSession | null>(null);
  const sessionRef = useRef<ReorderSession | null>(null);
  const slots = useRef(new Map<string, SlotView>());
  const viewport = useRef<SlotView | null>(null);
  const starting = useRef(false);
  const startOrder = useRef<readonly string[]>(order);
  const currentOrder = useRef(order);
  currentOrder.current = order;

  const autoScroll = useFrameCallback(() => {
    const id = shared.active.get();
    if (!id || !shared.lifted.get()) return;
    const finger = shared.fingerY.get() - shared.viewTop.get();
    const height = shared.viewHeight.get();
    const total = Object.keys(shared.positions.get()).length * COMPACT_STEP - ROW_GAP;
    const listTop = shared.listTop.get();
    let next = listTop;
    if (finger < TOP_ROOM + EDGE && listTop < TOP_ROOM)
      next = Math.min(TOP_ROOM, listTop + MAX_SCROLL_STEP * Math.min(1, (TOP_ROOM + EDGE - finger) / EDGE));
    else if (finger > height - EDGE && listTop + total > height - BOTTOM_ROOM)
      next = Math.max(
        height - BOTTOM_ROOM - total,
        listTop - MAX_SCROLL_STEP * Math.min(1, (finger - (height - EDGE)) / EDGE),
      );
    if (next === listTop) return;
    shared.listTop.set(next);
    retarget(shared, id);
  }, false);

  const show = useCallback(
    (cardId: string) => {
      const pending = sessionRef.current;
      if (pending?.dragId !== cardId) return;
      setSession(pending);
      void haptics.longPress();
      autoScroll.setActive(true);
    },
    [autoScroll],
  );

  const abort = useCallback((cardId: string) => {
    if (sessionRef.current?.dragId === cardId) sessionRef.current = null;
  }, []);

  const begin = useCallback(
    (cardId: string) => {
      if (starting.current || sessionRef.current) return;
      starting.current = true;
      clearChartTooltips();
      const ids = currentOrder.current;
      void Promise.all([
        measureWindow(viewport.current),
        Promise.all(
          ids.map(async (id) => {
            const view = slots.current.get(id);
            return [id, view ? await measureTop(view) : null] as const;
          }),
        ),
      ]).then(([frame, tops]) => {
        starting.current = false;
        if (!frame) return;
        const from: Record<string, number> = {};
        for (const [id, top] of tops) if (top !== null) from[id] = top - frame.y;
        startOrder.current = ids;
        sessionRef.current = { dragId: cardId, order: ids, from };
        scheduleOnUI(liftOnUI, shared, cardId, frame, positionsOf(ids), show, abort);
      });
    },
    [abort, shared, show],
  );

  const endSession = useCallback(() => {
    autoScroll.setActive(false);
    sessionRef.current = null;
    setSession(null);
  }, [autoScroll]);

  useEffect(() => {
    const dragId = sessionRef.current?.dragId;
    if (!dragId || order.includes(dragId)) return;
    shared.active.set(null);
    shared.lifted.set(false);
    shared.pressed.set(false);
    endSession();
  }, [order, shared, endSession]);

  const finish = useCallback(
    (droppedOrder: string[]) => {
      const dragId = sessionRef.current?.dragId;
      endSession();
      if (!dragId || !currentOrder.current.includes(dragId)) return;
      void haptics.impact("soft");
      const known = new Set(currentOrder.current);
      const finalOrder = droppedOrder.filter((id) => known.has(id));
      const before = beforeCardId(finalOrder, dragId);
      if (before === beforeCardId(startOrder.current, dragId)) return;
      setPreview(finalOrder);
      void onMove(dragId, before).finally(() => setPreview(null));
    },
    [endSession, onMove, setPreview],
  );

  const registerSlot = useCallback((cardId: string, view: SlotView | null) => {
    if (view) slots.current.set(cardId, view);
    else slots.current.delete(cardId);
  }, []);

  const context = useMemo<ReorderContextValue>(
    () => ({ session, shared, registerSlot, begin, finish }),
    [session, shared, registerSlot, begin, finish],
  );

  return { context, viewport };
}

function stepTarget(ids: readonly string[], id: string, step: -1 | 1): string | null | undefined {
  const at = ids.indexOf(id);
  const target = ids[at + step];
  if (at < 0 || target === undefined) return undefined;
  return beforeCardId(movedCardIds(ids, id, target, step === 1), id);
}

function DraggableCard({
  card,
  actions,
  order,
  onMove,
}: {
  card: DashboardCard;
  actions: DashboardCardActions;
  order: readonly string[];
  onMove: MoveCard;
}) {
  const { t } = useText();
  const { session, shared, begin, finish, registerSlot } = useReorderContext();
  const id = card.id;
  const enabled = actions.canAct && (session === null || session.dragId === id);
  const dragBottom = card.body.kind === "stat" && card.body.trend ? -(TREND_HEIGHT + TREND_BOTTOM_GAP) : 0;
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(enabled)
        .hitSlop({ bottom: dragBottom })
        .activateAfterLongPress(LONG_PRESS_MS)
        .onStart((event) => {
          shared.pressed.set(true);
          shared.fingerY.set(event.absoluteY);
          scheduleOnRN(begin, id);
        })
        .onUpdate((event) => {
          shared.fingerY.set(event.absoluteY);
          if (shared.active.get() === id && shared.lifted.get()) retarget(shared, id);
        })
        .onFinalize(() => {
          shared.pressed.set(false);
          if (shared.active.get() !== id || !shared.lifted.get()) return;
          const slot = shared.listTop.get() + (shared.positions.get()[id] ?? 0) * COMPACT_STEP;
          shared.settleY.set(liftedTop(shared) - slot);
          shared.lifted.set(false);
          shared.settleY.set(
            withTiming(0, SETTLE, (finished) => {
              if (!finished) return;
              const finalOrder = orderOf(shared.positions.get());
              shared.active.set(null);
              scheduleOnRN(finish, finalOrder);
            }),
          );
        }),
    [enabled, dragBottom, id, shared, begin, finish],
  );
  const upBefore = stepTarget(order, id, -1);
  const downBefore = stepTarget(order, id, 1);
  const titleAccessibility = {
    actions: actions.canAct
      ? [
          ...(upBefore !== undefined ? [{ name: "moveUp", label: t("mobile.server.dashboard.moveUp") }] : []),
          ...(downBefore !== undefined ? [{ name: "moveDown", label: t("mobile.server.dashboard.moveDown") }] : []),
        ]
      : [],
    onAction: (actionName: string) => {
      const before = actionName === "moveUp" ? upBefore : downBefore;
      if (before !== undefined) void onMove(id, before);
    },
  };
  return (
    <View ref={(view) => registerSlot(id, view)} className="min-w-0 flex-1">
      <GestureDetector gesture={pan}>
        <View className="flex-1">
          <DashboardCardView card={card} actions={actions} titleAccessibility={titleAccessibility} />
        </View>
      </GestureDetector>
    </View>
  );
}

function CompactRow({ card, from }: { card: DashboardCard; from: number | undefined }) {
  const { shared } = useReorderContext();
  const [muted] = useThemeColor(["muted"]);
  const id = card.id;
  const Icon = KIND_ICON[card.body.kind];
  const startIndex = shared.positions.get()[id] ?? 0;
  const offset = useSharedValue(startIndex * COMPACT_STEP);
  const intro = useSharedValue(from === undefined ? 0 : from - (shared.listTop.get() + startIndex * COMPACT_STEP));
  useEffect(() => {
    intro.set(withTiming(0, COLLAPSE));
  }, [intro]);
  useAnimatedReaction(
    () => shared.positions.get()[id] ?? 0,
    (index, previous) => {
      if (previous !== null && index !== previous) offset.set(withTiming(index * COMPACT_STEP, SHIFT));
    },
  );
  const style = useAnimatedStyle(() => {
    const dragged = shared.active.get() === id;
    if (dragged && shared.lifted.get())
      return { zIndex: 1, transform: [{ translateY: liftedTop(shared) }, { scale: LIFT_SCALE }] };
    const settle = dragged ? shared.settleY.get() : 0;
    return {
      zIndex: dragged ? 1 : 0,
      transform: [{ translateY: shared.listTop.get() + offset.get() + intro.get() + settle }, { scale: 1 }],
    };
  });
  return (
    <Animated.View
      className="absolute inset-x-0 top-0 flex-row items-center gap-3 rounded-grouped bg-grouped px-3"
      style={[{ height: COMPACT_HEIGHT, marginHorizontal: PAGE_PADDING }, style]}
    >
      <View
        className="items-center justify-center rounded-lg bg-control"
        style={{ width: COMPACT_ICON, height: COMPACT_ICON }}
      >
        <Icon color={String(muted)} size={18} />
      </View>
      <Typography.Paragraph className="min-w-0 flex-1 font-semibold" numberOfLines={1} style={typeScale.rowTitle}>
        {card.title}
      </Typography.Paragraph>
    </Animated.View>
  );
}

function CompactList({ cards }: { cards: readonly DashboardCard[] }) {
  const { session } = useReorderContext();
  if (!session) return null;
  const byId = new Map(cards.map((card) => [card.id, card]));
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      entering={OVERLAY_IN}
      exiting={OVERLAY_OUT}
      className="absolute inset-0 overflow-hidden bg-sheet"
    >
      {session.order.map((id) => {
        const card = byId.get(id);
        const from = id === session.dragId ? undefined : session.from[id];
        return card ? <CompactRow key={id} card={card} from={from} /> : null;
      })}
    </Animated.View>
  );
}

export function DashboardList({
  scrollProps,
  largeTitle,
  note,
  cards,
  actionsFor,
  onMove,
  refreshing,
  onRefresh,
}: {
  scrollProps: LargeTitleScrollProps;
  largeTitle: ReactNode;
  note: ReactNode;
  cards: readonly DashboardCard[];
  actionsFor: (card: DashboardCard) => DashboardCardActions;
  onMove: MoveCard;
  refreshing: boolean;
  onRefresh: (() => void) | null;
}) {
  const [preview, setPreview] = useState<readonly string[] | null>(null);
  const ordered = useMemo(() => cardsInOrder(cards, preview), [cards, preview]);
  const order = useMemo(() => ordered.map((card) => card.id), [ordered]);
  const rows = useMemo(() => dashboardRows(ordered), [ordered]);
  const reorder = useReorder({ order, setPreview, onMove });
  const reordering = reorder.context.session !== null;

  const renderCard = (card: DashboardCard) => (
    <DraggableCard key={card.id} card={card} actions={actionsFor(card)} order={order} onMove={onMove} />
  );
  const renderRow = ({ item }: { item: DashboardRow }) => (
    <View className="flex-row" style={{ gap: ROW_GAP, marginBottom: ROW_GAP, marginHorizontal: PAGE_PADDING }}>
      {item.kind === "pair" ? [renderCard(item.cards[0]), renderCard(item.cards[1])] : renderCard(item.card)}
    </View>
  );

  return (
    <ReorderContext value={reorder.context}>
      <View ref={reorder.viewport} className="flex-1">
        <Animated.FlatList
          {...scrollProps}
          onScrollBeginDrag={() => clearChartTooltips()}
          scrollEnabled={!reordering}
          data={note ? [] : rows}
          keyExtractor={(row) => row.key}
          renderItem={renderRow}
          ListHeaderComponent={
            <>
              {largeTitle}
              {note}
            </>
          }
          initialNumToRender={FIRST_ROWS}
          windowSize={VISIBLE_SCREENS}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                progressViewOffset={scrollProps.contentContainerStyle?.paddingTop ?? 0}
              />
            ) : undefined
          }
        />
        <CompactList cards={ordered} />
      </View>
    </ReorderContext>
  );
}
