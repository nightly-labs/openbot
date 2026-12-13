import type { CameraRange } from "expo-camera";
import { Typography } from "heroui-native";
import type { LucideIcon } from "lucide-react-native";
import { useEffect, useMemo, useRef } from "react";
import { View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Extrapolation,
  interpolate,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { haptics } from "@/shared/lib/haptics";

const TICK_EDGE = 82;
const LABEL_RADIUS = 62;
const DRAG_RADIUS = 72;
const VALUE_RADIUS = 104;
const CUT = 6;
const WIDTH = (LABEL_RADIUS + 28) * 2;
const HEIGHT = VALUE_RADIUS + 14 - CUT;
const CENTER_X = WIDTH / 2;
const CENTER_Y = HEIGHT + CUT;
const OCTAVE_ANGLE = (34 * Math.PI) / 180;
const EV_ANGLE = (30 * Math.PI) / 180;
const VISIBLE_ANGLE = (84 * Math.PI) / 180;
const TICKS_PER_OCTAVE = 5;
const TICKS_PER_EV = 3;
const MIN_CAP = 10;
const EXPOSURE_LIMIT = 2;
const LABEL_HIT = 24;
const PILL_HIT = { width: 88, height: 28 };
const ACCESSIBILITY_STEP = 1 / 12;
const SETTLE = { duration: 260, dampingRatio: 1, reduceMotion: ReduceMotion.System };
const LABEL_SHADOW = { textShadowColor: "rgba(0, 0, 0, 0.7)", textShadowRadius: 3 };

export const CAMERA_DIAL_CUT = CUT;

export interface DialScale {
  span: number;
  tickCount: number;
  ticks: { id: string; position: number; major: boolean }[];
  labels: { value: number; position: number }[];
  positionOf: (value: number) => number;
  valueAt: (position: number) => number;
}

function clampPosition(value: number) {
  "worklet";
  return Math.min(1, Math.max(0, value));
}

function regularTicks(count: number, majors: number[]) {
  return Array.from({ length: count + 1 }, (_, index) => ({
    id: `tick-${index}`,
    position: index / count,
    major: false,
  })).concat(majors.map((position) => ({ id: `major-${position}`, position, major: true })));
}

export function zoomScale(range: CameraRange): DialScale {
  const lenses = [...new Set(range.lensFactors.map((factor) => Math.round(factor * 10) / 10))]
    .filter((factor) => factor >= range.minFactor - 0.01 && factor <= range.maxFactor + 0.01)
    .sort((a, b) => a - b);
  const top = lenses.at(-1) ?? 1;
  const max = Math.min(range.maxFactor, Math.max(MIN_CAP, top * 2));
  const min = Math.min(range.minFactor, 1);
  const octaves = Math.max(Math.log2(max / min), 0.5);
  const positionOf = (factor: number) => Math.log2(factor / min) / octaves;
  const marks = lenses.includes(2) || max < 2 ? lenses : [...lenses, 2].sort((a, b) => a - b);
  const tickCount = Math.round(octaves * TICKS_PER_OCTAVE);
  return {
    span: octaves * OCTAVE_ANGLE,
    tickCount,
    ticks: regularTicks(tickCount, marks.map(positionOf)),
    labels: marks.map((value) => ({ value, position: positionOf(value) })),
    positionOf,
    valueAt: (position) => min * 2 ** (position * octaves),
  };
}

export function exposureScale(range: CameraRange): DialScale | null {
  const min = Math.max(-EXPOSURE_LIMIT, range.minExposure);
  const max = Math.min(EXPOSURE_LIMIT, range.maxExposure);
  if (max - min < 1) return null;
  const positionOf = (value: number) => (value - min) / (max - min);
  const marks = Array.from({ length: Math.floor(max) - Math.ceil(min) + 1 }, (_, index) => Math.ceil(min) + index);
  const tickCount = Math.round((max - min) * TICKS_PER_EV);
  return {
    span: (max - min) * EV_ANGLE,
    tickCount,
    ticks: regularTicks(tickCount, marks.map(positionOf)),
    labels: marks.map((value) => ({ value, position: positionOf(value) })),
    positionOf,
    valueAt: (position) => Math.round((min + position * (max - min)) * 20) / 20,
  };
}

function fade(angle: number) {
  "worklet";
  return interpolate(Math.abs(angle), [VISIBLE_ANGLE * 0.7, VISIBLE_ANGLE], [1, 0], Extrapolation.CLAMP);
}

function TickMark({
  current,
  major,
  position,
  span,
}: {
  current: SharedValue<number>;
  major: boolean;
  position: number;
  span: number;
}) {
  const length = major ? 13 : 7;
  const style = useAnimatedStyle(() => {
    const angle = (position - current.get()) * span;
    return {
      opacity: fade(angle) * (major ? 1 : 0.6),
      transform: [{ rotate: `${angle}rad` }, { translateY: -(TICK_EDGE - length / 2) }],
    };
  });
  return (
    <Animated.View
      className="absolute rounded-full bg-white"
      style={[{ left: CENTER_X - 0.75, top: CENTER_Y - length / 2, width: 1.5, height: length }, style]}
    />
  );
}

function DialLabel({
  current,
  label,
  position,
  span,
}: {
  current: SharedValue<number>;
  label: string;
  position: number;
  span: number;
}) {
  const style = useAnimatedStyle(() => {
    const angle = (position - current.get()) * span;
    return {
      opacity: fade(angle),
      transform: [{ rotate: `${angle}rad` }, { translateY: -LABEL_RADIUS }],
    };
  });
  return (
    <Animated.View
      className="absolute items-center justify-center"
      style={[{ left: CENTER_X - 22, top: CENTER_Y - 9, width: 44, height: 18 }, style]}
    >
      <Typography.Paragraph className="font-sans text-xs font-semibold text-white" style={LABEL_SHADOW}>
        {label}
      </Typography.Paragraph>
    </Animated.View>
  );
}

export function CameraDial({
  accessibilityLabel,
  describeValue,
  disabled,
  formatLabel,
  formatValue,
  icon: Icon,
  onChange,
  onPillPress,
  scale,
  value,
}: {
  accessibilityLabel: string;
  describeValue: (value: number) => string;
  disabled: boolean;
  formatLabel: (value: number) => string;
  formatValue: (value: number) => string;
  icon?: LucideIcon;
  onChange: (value: number) => void;
  onPillPress?: () => void;
  scale: DialScale;
  value: number;
}) {
  const initial = useMemo(() => clampPosition(scale.positionOf(value)), [scale, value]);
  const current = useSharedValue(initial);
  const start = useSharedValue(0);
  const tick = useSharedValue(Math.round(initial * scale.tickCount));
  const sent = useRef(value);
  const travel = DRAG_RADIUS * scale.span;
  const labelPositions = scale.labels.map((label) => label.position);
  const pillPressable = onPillPress !== undefined;

  useEffect(() => {
    if (Math.abs(value - sent.current) < 1e-4) return;
    sent.current = value;
    const next = clampPosition(scale.positionOf(value));
    current.set(withSpring(next, SETTLE));
    tick.set(Math.round(next * scale.tickCount));
  }, [current, scale, tick, value]);

  function apply(position: number) {
    const next = scale.valueAt(position);
    sent.current = next;
    onChange(next);
  }

  function moveTo(position: number) {
    const next = clampPosition(position);
    current.set(withSpring(next, SETTLE));
    tick.set(Math.round(next * scale.tickCount));
    void haptics.selection();
    apply(next);
  }

  function pressPill() {
    void haptics.selection();
    onPillPress?.();
  }

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .activeOffsetX([-4, 4])
    .onBegin(() => {
      start.set(current.get());
    })
    .onUpdate((event) => {
      const next = clampPosition(start.get() - event.translationX / travel);
      current.set(next);
      const mark = Math.round(next * scale.tickCount);
      if (mark !== tick.get()) {
        tick.set(mark);
        scheduleOnRN(haptics.selection);
      }
      scheduleOnRN(apply, next);
    });
  const tap = Gesture.Tap()
    .enabled(!disabled)
    .onEnd((event) => {
      if (pillPressable && event.y < PILL_HIT.height && Math.abs(event.x - CENTER_X) < PILL_HIT.width / 2) {
        scheduleOnRN(pressPill);
        return;
      }
      let best = -1;
      let bestDistance = LABEL_HIT;
      for (const [index, position] of labelPositions.entries()) {
        const angle = (position - current.get()) * scale.span;
        const x = CENTER_X + LABEL_RADIUS * Math.sin(angle);
        const y = CENTER_Y - LABEL_RADIUS * Math.cos(angle);
        const distance = Math.hypot(event.x - x, event.y - y);
        if (distance < bestDistance) {
          best = index;
          bestDistance = distance;
        }
      }
      if (best >= 0) scheduleOnRN(moveTo, labelPositions[best] ?? 0);
    });

  return (
    <GestureDetector gesture={Gesture.Race(pan, tap)}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ text: describeValue(value) }}
        accessibilityState={{ disabled }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (disabled) return;
          if (nativeEvent.actionName === "increment") moveTo(current.get() + ACCESSIBILITY_STEP);
          if (nativeEvent.actionName === "decrement") moveTo(current.get() - ACCESSIBILITY_STEP);
        }}
        style={{ width: WIDTH, height: HEIGHT, overflow: "hidden", opacity: disabled ? 0.45 : 1 }}
      >
        {scale.ticks.map((item) => (
          <TickMark key={item.id} current={current} major={item.major} position={item.position} span={scale.span} />
        ))}
        {scale.labels.map((label) => (
          <DialLabel
            key={label.value}
            current={current}
            label={formatLabel(label.value)}
            position={label.position}
            span={scale.span}
          />
        ))}
        <View
          pointerEvents="none"
          className="absolute rounded-full bg-accent"
          style={{ left: CENTER_X - 1.25, top: CENTER_Y - TICK_EDGE - 3, width: 2.5, height: 18 }}
        />
        <View pointerEvents="none" className="absolute inset-x-0 top-0 items-center">
          <View className="flex-row items-center gap-1 rounded-full bg-black/55 px-2.5 py-0.5">
            {Icon ? <Icon color="white" size={12} /> : null}
            <Typography.Paragraph className="font-sans text-xs font-semibold text-white">
              {formatValue(value)}
            </Typography.Paragraph>
          </View>
        </View>
      </View>
    </GestureDetector>
  );
}
