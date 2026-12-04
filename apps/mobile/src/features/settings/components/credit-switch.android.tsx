import { Typography } from "heroui-native";
import { useEffect, useId } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Polygon, Rect, Stop } from "react-native-svg";
import { useReducedMotion } from "@/shared/lib/motion";
import { useCreditSwitchColors } from "./credit-switch-colors";
import type { SettingsSwitchProps } from "./settings-controls.types";

const TRACK_WIDTH = 52;
const TRACK_HEIGHT = 32;
const THUMB_SIZE = 24;
const THUMB_INSET = (TRACK_HEIGHT - THUMB_SIZE) / 2;
const THUMB_TRAVEL = TRACK_WIDTH - THUMB_SIZE - THUMB_INSET * 2;
const THUMB_PRESSED_SCALE = 1.12;
const STAR_POINTS = "12,4.56 13.63,10.37 19.44,12 13.63,13.63 12,19.44 10.37,13.63 4.56,12 10.37,10.37";
const STAR_TURN = 180;
const DISABLED_OPACITY = 0.45;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const MOVE = { duration: 280, easing: EASE_OUT, reduceMotion: ReduceMotion.Never };
const REDUCED_MOVE = { duration: 120, easing: EASE_OUT, reduceMotion: ReduceMotion.Never };
const PRESS = { duration: 120, easing: EASE_OUT, reduceMotion: ReduceMotion.Never };

function Star({ color }: { color: string }) {
  return (
    <Svg width={THUMB_SIZE} height={THUMB_SIZE} viewBox="0 0 24 24">
      <Polygon points={STAR_POINTS} fill={color} />
    </Svg>
  );
}

export function CreditSwitch({ value, disabled, label, onValueChange }: SettingsSwitchProps) {
  const colors = useCreditSwitchColors();
  const reducedMotion = useReducedMotion();
  const gradientId = `credit-switch-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const progress = useSharedValue(value ? 1 : 0);
  const pressed = useSharedValue(0);
  const { thumbOff, thumbOn } = colors;

  useEffect(() => {
    progress.set(withTiming(value ? 1 : 0, reducedMotion ? REDUCED_MOVE : MOVE));
  }, [progress, reducedMotion, value]);

  const onTrackStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const thumbStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [thumbOff, thumbOn]),
    transform: [
      { translateX: progress.get() * THUMB_TRAVEL },
      { scale: interpolate(pressed.get(), [0, 1], [1, THUMB_PRESSED_SCALE]) },
      { rotate: `${reducedMotion ? 0 : progress.get() * STAR_TURN}deg` },
    ],
  }));
  const starOnStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      className="min-w-0 flex-1 flex-row items-center gap-3"
      onPress={() => onValueChange(!value)}
      onPressIn={() => {
        pressed.set(withTiming(1, PRESS));
      }}
      onPressOut={() => {
        pressed.set(withTiming(0, PRESS));
      }}
    >
      <Typography.Paragraph className="min-w-0 flex-1">{label}</Typography.Paragraph>
      <View style={[styles.track, { opacity: disabled ? DISABLED_OPACITY : 1, backgroundColor: colors.trackOff }]}>
        <Animated.View style={[StyleSheet.absoluteFill, onTrackStyle]}>
          <Svg width={TRACK_WIDTH} height={TRACK_HEIGHT}>
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={colors.trackOn[0]} />
                <Stop offset="1" stopColor={colors.trackOn[1]} />
              </LinearGradient>
            </Defs>
            <Rect
              width={TRACK_WIDTH}
              height={TRACK_HEIGHT}
              rx={TRACK_HEIGHT / 2}
              ry={TRACK_HEIGHT / 2}
              fill={`url(#${gradientId})`}
            />
          </Svg>
        </Animated.View>
        <Animated.View style={[styles.thumb, thumbStyle]}>
          <Star color={colors.starOff} />
          <Animated.View style={[StyleSheet.absoluteFill, starOnStyle]}>
            <Star color={colors.starOn} />
          </Animated.View>
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    overflow: "hidden",
  },
  thumb: {
    position: "absolute",
    top: THUMB_INSET,
    left: THUMB_INSET,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
  },
});
