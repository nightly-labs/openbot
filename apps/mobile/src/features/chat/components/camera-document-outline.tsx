import { useThemeColor } from "heroui-native/hooks";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, { ReduceMotion, useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useReducedMotion } from "@/shared/lib/motion";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const FOLLOW = { duration: 120, reduceMotion: ReduceMotion.System };
const FADE = { duration: 160, reduceMotion: ReduceMotion.System };

export function CameraDocumentOutline({ corners }: { corners: readonly number[][] }) {
  const color = String(useThemeColor("accent"));
  const reduceMotion = useReducedMotion();
  const points = useSharedValue<number[]>([0, 0, 0, 0, 0, 0, 0, 0]);
  const visible = useSharedValue(0);

  useEffect(() => {
    if (corners.length !== 4) {
      visible.set(withTiming(0, FADE));
      return;
    }
    const next = corners.flatMap(([x = 0, y = 0]) => [x, y]);
    points.set(visible.get() === 0 || reduceMotion ? next : withTiming(next, FOLLOW));
    visible.set(withTiming(1, FADE));
  }, [corners, points, reduceMotion, visible]);

  const animatedProps = useAnimatedProps(() => {
    const value = points.get();
    return {
      d: `M${[0, 2, 4, 6].map((index) => `${value[index]} ${value[index + 1]}`).join(" L")} Z`,
      fillOpacity: 0.22 * visible.get(),
      strokeOpacity: visible.get(),
    };
  });

  return (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
      <AnimatedPath animatedProps={animatedProps} fill={color} stroke={color} strokeWidth={3} strokeLinejoin="round" />
    </Svg>
  );
}
