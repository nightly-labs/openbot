import {
  Canvas,
  Fill,
  ImageShader,
  Shader,
  type SkImage,
  Skia,
  type SkRuntimeEffect,
} from "@shopify/react-native-skia";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import { Easing, useDerivedValue, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

const RIM = 26;
const PUSH = 20;

const SOURCE = `
uniform shader image;
uniform float2 center;
uniform float radius;
uniform float rim;
uniform float progress;
uniform float glow;
uniform float4 tint;

float hash(float n) {
  return fract(sin(n * 12.9898) * 43758.5453);
}

half4 main(float2 p) {
  float2 d = p - center;
  float dist = length(d);
  float2 dir = dist > 0.001 ? d / dist : float2(0.0, 0.0);
  float s = dist - radius;
  float u = s / rim;
  float move = ${PUSH.toFixed(1)} * exp(-u * u) * glow;
  half4 r = image.eval(p - dir * move * 1.08);
  half4 g = image.eval(p - dir * move);
  half4 b = image.eval(p - dir * move * 0.92);
  half4 old = half4(r.r, g.g, b.b, g.a);
  float keep = smoothstep(-rim * 0.9, rim * 0.2, s);
  half4 base = old * half(keep);

  float band = exp(-u * u * 1.2) * glow;
  float hair = exp(-(s * s) / 3.0) * glow * 0.55;
  float inner = (1.0 - keep) * 0.14 * glow;
  float angle = atan(d.y, d.x);
  float cells = 72.0;
  float cell = floor((angle + 3.14159) / 6.28318 * cells);
  float ca = (cell + 0.5) / cells * 6.28318 - 3.14159;
  float reach = radius + rim * 0.3 + (0.2 + hash(cell)) * rim * 2.6 * progress;
  float2 spot = center + float2(cos(ca), sin(ca)) * reach;
  float spark = smoothstep(2.6, 0.4, length(p - spot)) * step(0.35, hash(cell + 7.0)) * glow;
  float alpha = clamp(band * 0.75 + inner + spark + hair, 0.0, 1.0);
  float3 color = mix(tint.rgb, float3(1.0), clamp(hair * 1.4, 0.0, 1.0));
  return half4(half3(color) * half(alpha), half(alpha)) + base * half(1.0 - alpha);
}
`;

let effect: SkRuntimeEffect | null | undefined;
function waveEffect(): SkRuntimeEffect | null {
  if (effect === undefined) effect = Skia.RuntimeEffect.Make(SOURCE);
  return effect;
}

export interface WaveRun {
  id: number;
  image: SkImage;
  center: { x: number; y: number };
  width: number;
  height: number;
  tint: string;
}

function easeOut(t: number): number {
  "worklet";
  return 1 - (1 - t) ** 2.2;
}

function smoothstep(from: number, to: number, value: number): number {
  "worklet";
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

export function ResultWaveOverlay({
  run,
  durationMs,
  onReady,
  onEnd,
}: {
  run: WaveRun;
  durationMs: number;
  onReady: (id: number) => void;
  onEnd: (id: number) => void;
}) {
  const shader = waveEffect();
  const progress = useSharedValue(0);
  const { image, center, width, height, id } = run;
  const tint = Skia.Color(run.tint);
  const reach =
    Math.max(
      Math.hypot(center.x, center.y),
      Math.hypot(width - center.x, center.y),
      Math.hypot(center.x, height - center.y),
      Math.hypot(width - center.x, height - center.y),
    ) +
    RIM * 2;

  useEffect(() => () => image.dispose(), [image]);

  useEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => onReady(id));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [id, onReady]);

  useEffect(() => {
    if (!shader) {
      onReady(id);
      onEnd(id);
      return;
    }
    progress.set(
      withTiming(1, { duration: durationMs, easing: Easing.linear }, (finished) => {
        if (finished) scheduleOnRN(onEnd, id);
      }),
    );
  }, [durationMs, id, onEnd, onReady, progress, shader]);

  const uniforms = useDerivedValue(() => {
    const value = progress.get();
    return {
      center: [center.x, center.y],
      radius: reach * easeOut(value),
      rim: RIM,
      progress: value,
      glow: smoothstep(0, 0.06, value) * (1 - smoothstep(0.7, 1, value)),
      tint: [tint[0] ?? 0, tint[1] ?? 0, tint[2] ?? 0, 1],
    };
  });

  if (!shader) return null;
  return (
    <Canvas
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { width, height }]}
    >
      <Fill>
        <Shader source={shader} uniforms={uniforms}>
          <ImageShader image={image} fit="fill" rect={{ x: 0, y: 0, width, height }} />
        </Shader>
      </Fill>
    </Canvas>
  );
}
