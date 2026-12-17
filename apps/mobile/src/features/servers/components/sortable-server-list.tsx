import { type ReactNode, useEffect } from "react";
import { View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { haptics } from "@/shared/lib/haptics";
import { GripVertical } from "@/shared/ui/icons";

export const SERVER_ROW_HEIGHT = 64;
const HOLD_MS = 350;
const SHIFT = { duration: 180, reduceMotion: ReduceMotion.System } as const;
const SETTLE = { dampingRatio: 1, duration: 220, reduceMotion: ReduceMotion.System } as const;

type Positions = Record<string, number>;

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

function selectionHaptic() {
  void haptics.selection();
}

interface DragState {
  positions: SharedValue<Positions>;
  activeId: SharedValue<string | null>;
  startY: SharedValue<number>;
  offset: SharedValue<number>;
}

type SortActivation = "handle" | "hold";

interface SortableServerListProps {
  activation?: SortActivation;
  color: string;
  ids: string[];
  renderRow: (id: string) => ReactNode;
  onDragActive: (active: boolean) => void;
  onReorder: (ids: string[]) => boolean;
  rowHeight?: number;
}

export function SortableServerList({
  activation = "handle",
  color,
  ids,
  renderRow,
  onDragActive,
  onReorder,
  rowHeight = SERVER_ROW_HEIGHT,
}: SortableServerListProps) {
  const signature = ids.join("\n");
  const drag: DragState = {
    positions: useSharedValue(positionsOf(ids)),
    activeId: useSharedValue<string | null>(null),
    startY: useSharedValue(0),
    offset: useSharedValue(0),
  };
  const { positions } = drag;

  useEffect(() => {
    positions.set(positionsOf(signature ? signature.split("\n") : []));
  }, [positions, signature]);

  const finish = (order: string[]) => {
    onDragActive(false);
    if (order.join("\n") === signature) return;
    if (onReorder(order)) return;
    positions.set(positionsOf(signature.split("\n")));
    void haptics.notification("error");
  };

  return (
    <View style={{ height: ids.length * rowHeight }}>
      {ids.map((id) => (
        <SortableServerRow
          key={id}
          activation={activation}
          color={color}
          count={ids.length}
          drag={drag}
          id={id}
          onDragActive={onDragActive}
          rowHeight={rowHeight}
          onDrop={finish}
        >
          {renderRow(id)}
        </SortableServerRow>
      ))}
    </View>
  );
}

interface SortableServerRowProps {
  activation: SortActivation;
  children: ReactNode;
  color: string;
  count: number;
  drag: DragState;
  id: string;
  onDragActive: (active: boolean) => void;
  onDrop: (order: string[]) => void;
  rowHeight: number;
}

function SortableServerRow({
  activation,
  children,
  color,
  count,
  drag,
  id,
  onDragActive,
  onDrop,
  rowHeight,
}: SortableServerRowProps) {
  const { activeId, offset, positions, startY } = drag;
  const start = activation === "hold" ? Gesture.Pan().activateAfterLongPress(HOLD_MS) : Gesture.Pan().minDistance(0);
  const pan = start
    .onStart(() => {
      activeId.set(id);
      startY.set((positions.get()[id] ?? 0) * rowHeight);
      offset.set(0);
      scheduleOnRN(onDragActive, true);
      scheduleOnRN(selectionHaptic);
    })
    .onUpdate((event) => {
      const start = startY.get();
      const next = Math.max(-start, Math.min((count - 1) * rowHeight - start, event.translationY));
      offset.set(next);
      const target = Math.round((start + next) / rowHeight);
      if (target !== positions.get()[id]) {
        positions.set(movePosition(positions.get(), id, target));
        scheduleOnRN(selectionHaptic);
      }
    })
    .onFinalize(() => {
      if (activeId.get() !== id) return;
      const settled = (positions.get()[id] ?? 0) * rowHeight - startY.get();
      offset.set(
        withSpring(settled, SETTLE, (finished) => {
          if (!finished) return;
          activeId.set(null);
          scheduleOnRN(onDrop, orderOf(positions.get()));
        }),
      );
    });

  const style = useAnimatedStyle(() => {
    const active = activeId.get();
    if (active === id) return { transform: [{ translateY: startY.get() + offset.get() }, { scale: 1.02 }], zIndex: 10 };
    const y = (positions.get()[id] ?? 0) * rowHeight;
    return { transform: [{ translateY: active === null ? y : withTiming(y, SHIFT) }, { scale: 1 }], zIndex: 0 };
  });

  const frame = { height: rowHeight, left: 0, position: "absolute", right: 0, top: 0 } as const;
  if (activation === "hold")
    return (
      <Animated.View style={[frame, style]}>
        <GestureDetector gesture={pan}>
          <View className="flex-1">{children}</View>
        </GestureDetector>
      </Animated.View>
    );
  return (
    <Animated.View style={[frame, style]}>
      <View className="flex-1 flex-row items-center">
        <View className="min-w-0 flex-1">{children}</View>
        <GestureDetector gesture={pan}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="w-11 items-center justify-center self-stretch"
            hitSlop={8}
          >
            <GripVertical color={color} size={20} />
          </View>
        </GestureDetector>
      </View>
    </Animated.View>
  );
}
