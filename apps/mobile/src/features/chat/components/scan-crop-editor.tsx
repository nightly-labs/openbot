import { Image } from "expo-image";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import Check from "lucide-react-native/icons/check";
import RotateCcw from "lucide-react-native/icons/rotate-ccw";
import X from "lucide-react-native/icons/x";
import { useEffect, useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { useLiquidGlass } from "@/shared/lib/use-liquid-glass";
import { ChatGlassButton, ChatGlassIconButton } from "./chat-glass-icon-button";
import type { ScanCrop } from "./use-chat-attachments";

const GLASS_FALLBACK = "rgba(255, 255, 255, 0.14)";
const FULL_PAGE = [0, 0, 1, 0, 1, 1, 0, 1];
const PADDING = 28;
const HANDLE = 44;
const HANDLE_DOT = 22;
const CORNER_KEYS = [
  "mobile.chat.scanCrop.topLeft",
  "mobile.chat.scanCrop.topRight",
  "mobile.chat.scanCrop.bottomRight",
  "mobile.chat.scanCrop.bottomLeft",
] as const;

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

function flatOutline(outline: number[][] | null) {
  if (outline?.length !== 4) return FULL_PAGE;
  return outline.flatMap(([x = 0, y = 0]) => [x, y]);
}

function containFrame(area: { width: number; height: number }, image: { width: number; height: number }): Frame {
  const width = Math.max(area.width - PADDING * 2, 1);
  const height = Math.max(area.height - PADDING * 2, 1);
  const scale = Math.min(width / image.width, height / image.height);
  const fitted = { width: image.width * scale, height: image.height * scale };
  return {
    x: (area.width - fitted.width) / 2,
    y: (area.height - fitted.height) / 2,
    width: fitted.width,
    height: fitted.height,
  };
}

function CornerHandle({
  color,
  corner,
  frame,
  label,
  points,
}: {
  color: string;
  corner: number;
  frame: SharedValue<Frame>;
  label: string;
  points: SharedValue<number[]>;
}) {
  const start = useSharedValue({ x: 0, y: 0 });
  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin(() => {
      const value = points.get();
      start.set({ x: value[corner * 2] ?? 0, y: value[corner * 2 + 1] ?? 0 });
      scheduleOnRN(haptics.selection);
    })
    .onUpdate((event) => {
      const box = frame.get();
      if (box.width <= 0 || box.height <= 0) return;
      const next = [...points.get()];
      next[corner * 2] = Math.min(1, Math.max(0, start.get().x + event.translationX / box.width));
      next[corner * 2 + 1] = Math.min(1, Math.max(0, start.get().y + event.translationY / box.height));
      points.set(next);
    });
  const style = useAnimatedStyle(() => {
    const box = frame.get();
    const value = points.get();
    return {
      transform: [
        { translateX: box.x + (value[corner * 2] ?? 0) * box.width - HANDLE / 2 },
        { translateY: box.y + (value[corner * 2 + 1] ?? 0) * box.height - HANDLE / 2 },
      ],
    };
  });
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        accessible
        accessibilityLabel={label}
        className="absolute top-0 left-0 items-center justify-center"
        style={[{ width: HANDLE, height: HANDLE }, style]}
      >
        <View
          className="rounded-full border-2 border-white"
          style={{ width: HANDLE_DOT, height: HANDLE_DOT, backgroundColor: color }}
        />
      </Animated.View>
    </GestureDetector>
  );
}

export function ScanCropEditor({
  crop,
  onCancel,
  onDone,
}: {
  crop: ScanCrop | null;
  onCancel: () => void;
  onDone: (outline: number[][]) => void;
}) {
  const { t } = useText();
  const insets = useSafeAreaInsets();
  const accent = String(useThemeColor("accent"));
  const liquidGlassAvailable = useLiquidGlass();
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [shown, setShown] = useState(crop);
  const points = useSharedValue(flatOutline(crop?.outline ?? null));
  const frame = useSharedValue<Frame>({ x: 0, y: 0, width: 0, height: 0 });

  useEffect(() => {
    if (!crop) return;
    setShown(crop);
    setImageSize(null);
    points.set(flatOutline(crop.outline));
  }, [crop, points]);

  useEffect(() => {
    if (area && imageSize) frame.set(containFrame(area, imageSize));
  }, [area, frame, imageSize]);

  const fitted = area && imageSize ? containFrame(area, imageSize) : null;

  const outlineProps = useAnimatedProps(() => {
    const box = frame.get();
    const value = points.get();
    const corner = (index: number) =>
      `${box.x + (value[index * 2] ?? 0) * box.width} ${box.y + (value[index * 2 + 1] ?? 0) * box.height}`;
    return { d: `M${corner(0)} L${corner(1)} L${corner(2)} L${corner(3)} Z` };
  });
  const shadeProps = useAnimatedProps(() => {
    const box = frame.get();
    const value = points.get();
    const corner = (index: number) =>
      `${box.x + (value[index * 2] ?? 0) * box.width} ${box.y + (value[index * 2 + 1] ?? 0) * box.height}`;
    const outer = `M${box.x} ${box.y} H${box.x + box.width} V${box.y + box.height} H${box.x} Z`;
    return { d: `${outer} M${corner(0)} L${corner(1)} L${corner(2)} L${corner(3)} Z` };
  });

  function finish() {
    const value = points.get();
    void haptics.notification("success");
    onDone([0, 1, 2, 3].map((index) => [value[index * 2] ?? 0, value[index * 2 + 1] ?? 0]));
  }

  return (
    <Modal
      visible={crop !== null}
      animationType="fade"
      presentationStyle="overFullScreen"
      transparent
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View
          accessibilityViewIsModal
          className="flex-1 bg-black"
          style={{ paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <View className="flex-row items-center gap-3 px-4">
            <ChatGlassIconButton
              accessibilityLabel={t("common.cancel")}
              colorScheme="dark"
              fallbackBackground={GLASS_FALLBACK}
              liquidGlassAvailable={liquidGlassAvailable}
              onPress={() => {
                void haptics.impact("soft");
                onCancel();
              }}
            >
              <X size={22} color="white" />
            </ChatGlassIconButton>
            <Typography.Paragraph accessibilityRole="header" className="flex-1 font-semibold text-white">
              {t("mobile.chat.scanCrop.title")}
            </Typography.Paragraph>
          </View>
          <View
            className="flex-1"
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout;
              setArea({ width, height });
            }}
          >
            {shown ? (
              <Image
                source={shown.source}
                contentFit="fill"
                transition={0}
                onLoad={(event) => setImageSize({ width: event.source.width, height: event.source.height })}
                style={
                  fitted
                    ? {
                        position: "absolute",
                        left: fitted.x,
                        top: fitted.y,
                        width: fitted.width,
                        height: fitted.height,
                      }
                    : { position: "absolute", width: 1, height: 1, opacity: 0 }
                }
              />
            ) : null}
            {fitted ? (
              <>
                <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
                  <AnimatedPath animatedProps={shadeProps} fill="black" fillOpacity={0.55} fillRule="evenodd" />
                  <AnimatedPath
                    animatedProps={outlineProps}
                    fill="none"
                    stroke={accent}
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                  />
                </Svg>
                {CORNER_KEYS.map((key, corner) => (
                  <CornerHandle key={key} color={accent} corner={corner} frame={frame} label={t(key)} points={points} />
                ))}
              </>
            ) : null}
          </View>
          <View className="flex-row gap-3 px-4">
            <View className="flex-1">
              <ChatGlassButton
                accessibilityLabel={t("mobile.chat.scanCrop.reset")}
                className="flex-1 flex-row items-center justify-center gap-2"
                colorScheme="dark"
                fallbackBackground={GLASS_FALLBACK}
                height={52}
                liquidGlassAvailable={liquidGlassAvailable}
                onPress={() => {
                  void haptics.selection();
                  points.set(flatOutline(shown?.outline ?? null));
                }}
              >
                <RotateCcw size={19} color="white" />
                <Typography.Paragraph className="font-semibold text-white">
                  {t("mobile.chat.scanCrop.reset")}
                </Typography.Paragraph>
              </ChatGlassButton>
            </View>
            <View className="flex-1">
              <ChatGlassButton
                accessibilityLabel={t("common.done")}
                className="flex-1 flex-row items-center justify-center gap-2"
                colorScheme="dark"
                disabled={!fitted}
                fallbackBackground={GLASS_FALLBACK}
                height={52}
                liquidGlassAvailable={liquidGlassAvailable}
                onPress={finish}
              >
                <Check size={19} color={accent} />
                <Typography.Paragraph className="font-semibold" style={{ color: accent }}>
                  {t("common.done")}
                </Typography.Paragraph>
              </ChatGlassButton>
            </View>
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
