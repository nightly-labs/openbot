import { Typography } from "heroui-native";
import { StyleSheet, type TextStyle, View } from "react-native";
import Animated, { Easing, FadeIn, FadeInDown, FadeOutUp } from "react-native-reanimated";
import { useReducedMotion } from "@/shared/lib/motion";

const ENTER_MS = 260;
const EXIT_MS = 180;
const SLOT_FADE_MS = 160;
const DIGIT_TEXT = "0123456789";
const ROLL_EASING = Easing.bezier(0.23, 1, 0.32, 1);
const DIGIT_IN = FadeInDown.duration(ENTER_MS).easing(ROLL_EASING);
const DIGIT_OUT = FadeOutUp.duration(EXIT_MS).easing(ROLL_EASING);
const SLOT_IN = FadeIn.duration(SLOT_FADE_MS);

function DigitSlot({ digit, style, still }: { digit: string; style: TextStyle; still: boolean }) {
  return (
    <View style={{ overflow: "hidden" }}>
      <Typography className="font-sans" style={[style, { opacity: 0 }]}>
        0
      </Typography>
      <Animated.View
        key={digit}
        style={StyleSheet.absoluteFill}
        entering={still ? undefined : DIGIT_IN}
        exiting={still ? undefined : DIGIT_OUT}
      >
        <Typography className="font-sans" style={[style, { textAlign: "center" }]}>
          {digit}
        </Typography>
      </Animated.View>
    </View>
  );
}

export function RollingDigits({
  text,
  style,
  accessibilityLabel,
}: {
  text: string;
  style: TextStyle;
  accessibilityLabel?: string;
}) {
  const still = useReducedMotion();
  const chars = Array.from(text);
  const digitStyle: TextStyle = { ...style, fontVariant: ["tabular-nums"] };
  return (
    <View accessible accessibilityLabel={accessibilityLabel ?? text} className="flex-row">
      {chars.map((char, index) => {
        const isDigit = DIGIT_TEXT.includes(char);
        const key = `${chars.length - index}:${isDigit ? "digit" : char}`;
        return (
          <Animated.View
            key={key}
            importantForAccessibility="no-hide-descendants"
            entering={still ? undefined : SLOT_IN}
          >
            {isDigit ? (
              <DigitSlot digit={char} style={digitStyle} still={still} />
            ) : (
              <Typography className="font-sans" style={digitStyle}>
                {char}
              </Typography>
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}
