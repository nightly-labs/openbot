import { Image } from "expo-image";
import { useThemeColor } from "heroui-native/hooks";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useCSSVariable } from "uniwind";
import ballLilac from "@/assets/plush/ball-lilac.webp";
import ballMint from "@/assets/plush/ball-mint.webp";
import ballPink from "@/assets/plush/ball-pink.webp";
import { useAvatarHole } from "@/features/agents/components/avatar-cutout";
import { useMotionPreference } from "@/shared/lib/motion";
import { useAppActive } from "@/shared/lib/use-app-active";
import { useScreenFocusedWhile } from "@/shared/lib/use-screen-focused-while";

const BALLS = [
  { source: ballLilac, delay: 0 },
  { source: ballMint, delay: 130 },
  { source: ballPink, delay: 260 },
] as const;

const DESKTOP_AVATAR = 46;
const LARGEST_BADGE_AVATAR = 54;
const PILL_WIDTH = 30 / DESKTOP_AVATAR;
const PILL_HEIGHT = 16 / DESKTOP_AVATAR;
const BALL = 7 / DESKTOP_AVATAR;
const GAP = 1 / DESKTOP_AVATAR;
const HOP = 1.75 / DESKTOP_AVATAR;
const RIGHT = -3 / DESKTOP_AVATAR;
const BOTTOM = -1 / DESKTOP_AVATAR;
const RING = 3 / LARGEST_BADGE_AVATAR;

const HOP_MS = 960;
const HOP_EASING = Easing.bezierFn(0.5, 0, 0.5, 1);
const LIFT_STOPS = [0, 0.26, 0.44, 0.62, 1];
const LIFT_VALUES = [0, -1, 0, 0, 0];
const SQUASH_STOPS = [0, 0.08, 0.26, 0.44, 0.54, 0.62, 1];
const SQUASH_X = [1, 1.1, 0.94, 1.08, 0.98, 1, 1];
const SQUASH_Y = [1, 0.9, 1.06, 0.92, 1.02, 1, 1];

function keyframe(progress: number, stops: readonly number[], values: readonly number[]): number {
  "worklet";
  for (let index = 1; index < stops.length; index += 1) {
    const end = stops[index] ?? 1;
    if (progress > end) continue;
    const start = stops[index - 1] ?? 0;
    const from = values[index - 1] ?? 0;
    const to = values[index] ?? 0;
    return from + (to - from) * HOP_EASING((progress - start) / (end - start));
  }
  return values[values.length - 1] ?? 0;
}

function HoppingBall({
  source,
  delay,
  size,
  hop,
  clock,
}: {
  source: number;
  delay: number;
  size: number;
  hop: number;
  clock: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const progress = (clock.get() - delay / HOP_MS + 1) % 1;
    return {
      transform: [
        { translateY: keyframe(progress, LIFT_STOPS, LIFT_VALUES) * hop },
        { scaleX: keyframe(progress, SQUASH_STOPS, SQUASH_X) },
        { scaleY: keyframe(progress, SQUASH_STOPS, SQUASH_Y) },
      ],
    };
  });
  return (
    <Animated.View style={[{ width: size, height: size, transformOrigin: "bottom" }, style]}>
      <Image accessible={false} source={source} contentFit="contain" style={{ width: size, height: size }} />
    </Animated.View>
  );
}

export function AgentWorkingBadge({
  avatarSize,
  ringColor,
  still = false,
}: {
  avatarSize: number;
  ringColor?: string;
  still?: boolean;
}) {
  const [background] = useThemeColor(["background"]);
  const [surface] = useCSSVariable(["--openbot-bg-surface"]);
  const appActive = useAppActive();
  const wantsHop = useMotionPreference("agentFaces") && !still && appActive;
  const hopping = useScreenFocusedWhile(wantsHop) && wantsHop;
  const clock = useSharedValue(0);
  useEffect(() => {
    if (!hopping) {
      cancelAnimation(clock);
      clock.set(0);
      return;
    }
    clock.set(withRepeat(withTiming(1, { duration: HOP_MS, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(clock);
  }, [clock, hopping]);
  const scale = Math.min(avatarSize, LARGEST_BADGE_AVATAR);
  const width = Math.round(scale * PILL_WIDTH);
  const height = Math.round(scale * PILL_HEIGHT);
  const ring = Math.round(scale * RING);
  const ball = Math.round(scale * BALL);
  const reportHole = useAvatarHole();
  return (
    <View
      pointerEvents="none"
      className="absolute"
      onLayout={reportHole}
      style={{
        right: Math.round(scale * RIGHT) - ring,
        bottom: Math.round(scale * BOTTOM) - ring,
        padding: ring,
        borderRadius: height / 2 + ring,
        backgroundColor: reportHole ? "transparent" : (ringColor ?? String(background)),
      }}
    >
      <View
        className="flex-row items-end justify-center rounded-full"
        style={{
          width,
          height,
          gap: Math.max(1, Math.round(scale * GAP)),
          paddingBottom: Math.round((height - ball) / 2),
          backgroundColor: String(surface),
        }}
      >
        {BALLS.map(({ source, delay }) => (
          <HoppingBall key={delay} source={source} delay={delay} size={ball} hop={scale * HOP} clock={clock} />
        ))}
      </View>
    </View>
  );
}
