import { BlurMask, Canvas, Group, LinearGradient, RadialGradient, RoundedRect, Skia } from "@shopify/react-native-skia";
import { useEffect, useMemo } from "react";
import {
  Easing,
  interpolateColor,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { withAlpha } from "@/features/settings/model/credit-pack-look";
import { useReducedMotion } from "@/shared/lib/motion";

const GLOW = 44;
const GLOW_BLUR = 18;
const TIER_STEPS = [0, 0.5, 1];
const TIER_MS = 360;
const DRIFT_MS = 5200;
const FLASH_IN_MS = 120;
const FLASH_OUT_MS = 700;
const DRIFT_EASING = Easing.inOut(Easing.sin);

export type GlowTiers = readonly [string, string, string];

function tierStops(tiers: GlowTiers, alpha: number) {
  return tiers.map((color) => withAlpha(color, alpha));
}

export function GlowFrame({
  step = 0,
  tiers,
  light,
  width,
  height,
  radius,
}: {
  step?: number;
  tiers: GlowTiers;
  light: string;
  width: number;
  height: number;
  radius: number;
}) {
  const still = useReducedMotion();
  const tier = useSharedValue(step);
  const drift = useSharedValue(0.5);
  const flash = useSharedValue(0);

  useEffect(() => {
    if (still) {
      tier.value = step;
      return;
    }
    tier.value = withTiming(step, { duration: TIER_MS });
    flash.value = withSequence(withTiming(1, { duration: FLASH_IN_MS }), withTiming(0, { duration: FLASH_OUT_MS }));
  }, [flash, step, still, tier]);

  useEffect(() => {
    if (still) {
      drift.value = 0.5;
      return;
    }
    drift.value = withRepeat(withTiming(1, { duration: DRIFT_MS, easing: DRIFT_EASING }), -1, true);
  }, [drift, still]);

  const stops = useMemo(
    () => ({
      glow: tierStops(tiers, 0.55),
      light: tierStops(tiers, 0.32),
      corner: tierStops(tiers, 0.16),
      edge: tierStops(tiers, 0.45),
      clear: tierStops(tiers, 0),
      rim: withAlpha(light, 0.2),
    }),
    [light, tiers],
  );

  const glowColor = useDerivedValue(() => interpolateColor(tier.value, TIER_STEPS, stops.glow));
  const glowOpacity = useDerivedValue(() => Math.min(1, 0.5 + 0.3 * drift.value + 0.35 * flash.value));
  const lightColors = useDerivedValue(() => [
    interpolateColor(tier.value, TIER_STEPS, stops.light),
    interpolateColor(tier.value, TIER_STEPS, stops.clear),
  ]);
  const cornerColors = useDerivedValue(() => [
    interpolateColor(tier.value, TIER_STEPS, stops.corner),
    interpolateColor(tier.value, TIER_STEPS, stops.clear),
  ]);
  const edgeColors = useDerivedValue(() => [stops.rim, interpolateColor(tier.value, TIER_STEPS, stops.edge)]);
  const lightCenter = useDerivedValue(() => ({ x: GLOW + width * (0.05 + 0.4 * drift.value), y: GLOW }));
  const lightRadius = Math.max(width, height) * 0.95;
  const clip = useMemo(
    () => Skia.RRectXY(Skia.XYWHRect(GLOW, GLOW, width, height), radius, radius),
    [height, radius, width],
  );

  if (width <= 0 || height <= 0) return null;
  return (
    <Canvas
      pointerEvents="none"
      style={{ position: "absolute", left: -GLOW, top: -GLOW, width: width + GLOW * 2, height: height + GLOW * 2 }}
    >
      <RoundedRect x={GLOW} y={GLOW} width={width} height={height} r={radius} color={glowColor} opacity={glowOpacity}>
        <BlurMask blur={GLOW_BLUR} style="outer" />
      </RoundedRect>
      <Group clip={clip}>
        <RoundedRect x={GLOW} y={GLOW} width={width} height={height} r={radius}>
          <RadialGradient c={lightCenter} r={lightRadius} colors={lightColors} />
        </RoundedRect>
        <RoundedRect x={GLOW} y={GLOW} width={width} height={height} r={radius}>
          <RadialGradient
            c={{ x: GLOW + width, y: GLOW + height }}
            r={Math.max(width, height) * 0.7}
            colors={cornerColors}
          />
        </RoundedRect>
      </Group>
      <RoundedRect
        x={GLOW + 0.5}
        y={GLOW + 0.5}
        width={width - 1}
        height={height - 1}
        r={radius}
        style="stroke"
        strokeWidth={1}
      >
        <LinearGradient start={{ x: 0, y: GLOW }} end={{ x: 0, y: GLOW + height }} colors={edgeColors} />
      </RoundedRect>
    </Canvas>
  );
}
