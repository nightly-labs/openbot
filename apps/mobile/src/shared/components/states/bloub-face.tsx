import { StyleSheet, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { BloubEyes, EYES_HEIGHT, EYES_WIDTH } from "@/shared/components/bloub-stage/bloub-eyes";
import { bloubGradient, useBloubColors } from "@/shared/components/bloub-stage/bloub-look";
import type { BloubMood } from "@/shared/components/bloub-stage/bloub-stage-store";
import { useReducedMotion } from "@/shared/lib/motion";

const CORNER_SHARE = 50 / 240;
const EYES_SHARE = 0.66;

export function BloubFace({ size, mood, active = true }: { size: number; mood: BloubMood; active?: boolean }) {
  const colors = useBloubColors();
  const reduced = useReducedMotion();
  const gazeX = useSharedValue(0);
  const gazeY = useSharedValue(0);
  const scale = (size * EYES_SHARE) / EYES_WIDTH;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.body,
        {
          width: size,
          height: size,
          borderRadius: size * CORNER_SHARE,
          backgroundColor: colors.body,
          experimental_backgroundImage: bloubGradient(colors.light, colors.body),
        },
      ]}
    >
      <View
        style={[
          styles.eyes,
          {
            left: (size - EYES_WIDTH) / 2,
            top: (size - EYES_HEIGHT) / 2,
            transform: [{ scale }],
          },
        ]}
      >
        <BloubEyes mood={mood} active={active} reduced={reduced} gazeX={gazeX} gazeY={gazeY} eyeColor={colors.eye} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { overflow: "hidden", borderCurve: "continuous" },
  eyes: { position: "absolute", width: EYES_WIDTH, height: EYES_HEIGHT },
});
