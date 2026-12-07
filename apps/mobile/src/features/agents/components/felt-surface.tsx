import { Canvas, ColorMatrix, Group, Image, rect, rrect, useImage } from "@shopify/react-native-skia";
import { Typography } from "heroui-native";
import { useState } from "react";
import { type LayoutChangeEvent, View } from "react-native";
import { useCSSVariable } from "uniwind";
import amberFelt from "@/assets/plush/felt-pill-amber.webp";
import lilacFelt from "@/assets/plush/felt-pill-lilac.webp";
import failedFelt from "@/assets/plush/felt-x-ball.webp";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";

export type FeltTone = "plum" | "amber" | "failed";

const FELT = { plum: lilacFelt, amber: amberFelt, failed: failedFelt } as const satisfies Record<FeltTone, number>;
const EDGE = 0.12;

type ColorMatrixValues = readonly number[];

function concat(outer: ColorMatrixValues, inner: ColorMatrixValues): number[] {
  const result: number[] = [];
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      let sum = column === 4 ? (outer[row * 5 + 4] ?? 0) : 0;
      for (let step = 0; step < 4; step += 1) sum += (outer[row * 5 + step] ?? 0) * (inner[step * 5 + column] ?? 0);
      result.push(sum);
    }
  }
  return result;
}

const brightness = (value: number) => [value, 0, 0, 0, 0, 0, value, 0, 0, 0, 0, 0, value, 0, 0, 0, 0, 0, 1, 0];
const saturate = (value: number) => [
  0.213 + 0.787 * value,
  0.715 - 0.715 * value,
  0.072 - 0.072 * value,
  0,
  0,
  0.213 - 0.213 * value,
  0.715 + 0.285 * value,
  0.072 - 0.072 * value,
  0,
  0,
  0.213 - 0.213 * value,
  0.715 - 0.715 * value,
  0.072 + 0.928 * value,
  0,
  0,
  0,
  0,
  0,
  1,
  0,
];
const contrast = (value: number) => {
  const offset = 0.5 - 0.5 * value;
  return [value, 0, 0, 0, offset, 0, value, 0, 0, offset, 0, 0, value, 0, offset, 0, 0, 0, 1, 0];
};

const PLUM_FELT = concat(contrast(1.1), concat(saturate(1.35), brightness(0.52)));

export function FeltSurface({ tone }: { tone: FeltTone }) {
  const image = useImage(FELT[tone]);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const { width, height } = nativeEvent.layout;
    if (size?.width !== width || size.height !== height) setSize({ width, height });
  };
  const edge = size ? size.height * EDGE : 0;
  return (
    <View pointerEvents="none" className="absolute inset-0" onLayout={onLayout}>
      {image && size ? (
        <Canvas style={{ width: size.width, height: size.height }}>
          <Group clip={rrect(rect(0, 0, size.width, size.height), size.height / 2, size.height / 2)}>
            <Image
              image={image}
              x={-edge}
              y={-edge}
              width={size.width + edge * 2}
              height={size.height + edge * 2}
              fit="fill"
            >
              {tone === "plum" ? <ColorMatrix matrix={PLUM_FELT} /> : null}
            </Image>
          </Group>
        </Canvas>
      ) : null}
    </View>
  );
}

export function FeltCount({ tone, count }: { tone: "plum" | "amber"; count: number }) {
  const { format } = useText();
  const [fallback, cream] = useCSSVariable([
    tone === "plum" ? "--openbot-felt-plum-bottom" : "--openbot-felt-amber-bottom",
    "--openbot-felt-cream",
  ]);
  return (
    <View
      className="h-5 min-w-5 items-center justify-center overflow-hidden rounded-full px-1.5"
      style={{ backgroundColor: String(fallback) }}
    >
      <FeltSurface tone={tone} />
      <Typography.Paragraph className="font-bold" style={[typeScale.small, { color: String(cream) }]}>
        {format.number(count)}
      </Typography.Paragraph>
    </View>
  );
}
