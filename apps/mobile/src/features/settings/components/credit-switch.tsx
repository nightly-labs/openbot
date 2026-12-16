import { Host } from "@expo/ui";
import { Capsule, HStack, Image, Spacer, Text, ZStack } from "@expo/ui/swift-ui";
import {
  Animation,
  accessibilityAddTraits,
  accessibilityElement,
  accessibilityLabel,
  animation,
  background,
  contentShape,
  disabled as disabledModifier,
  foregroundStyle,
  frame,
  glassEffect,
  offset,
  onTapGesture,
  opacity,
  rotationEffect,
  shapes,
} from "@expo/ui/swift-ui/modifiers";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { useReducedMotion } from "@/shared/lib/motion";
import { useNativeLabelFont } from "@/shared/lib/native-label-font";
import { useReducedTransparency } from "@/shared/lib/use-reduced-transparency";
import { useCreditSwitchColors } from "./credit-switch-colors";
import type { SettingsSwitchProps } from "./settings-controls.types";

const TRACK_WIDTH = 52;
const TRACK_HEIGHT = 32;
const THUMB_SIZE = 28;
const THUMB_TRAVEL = (TRACK_WIDTH - TRACK_HEIGHT) / 2;
const STAR_SIZE = 13;
const STAR_TURN = 180;
const DISABLED_OPACITY = 0.45;
const MOVE = Animation.snappy({ duration: 0.32 });
const REDUCED_MOVE = Animation.easeInOut({ duration: 0.12 });

export function CreditSwitch({ value, disabled, label, dark, onValueChange }: SettingsSwitchProps) {
  const colors = useCreditSwitchColors();
  const reducedMotion = useReducedMotion();
  const reducedTransparency = useReducedTransparency();
  const labelFont = useNativeLabelFont();
  const glass = isLiquidGlassAvailable() && !reducedTransparency;
  const thumbColor = value ? colors.thumbOn : colors.thumbOff;
  const thumbSurface = glass
    ? glassEffect({ glass: { variant: "regular", interactive: !disabled, tint: thumbColor }, shape: "circle" })
    : background(thumbColor, shapes.circle());
  return (
    <Host matchContents={{ vertical: true }} style={{ width: "100%" }} colorScheme={dark ? "dark" : "light"}>
      <HStack
        spacing={12}
        modifiers={[
          contentShape(shapes.rectangle()),
          onTapGesture(() => {
            if (!disabled) onValueChange(!value);
          }),
          accessibilityElement("ignore"),
          accessibilityLabel(label),
          accessibilityAddTraits(value ? ["isToggle", "isSelected"] : ["isToggle"]),
          disabledModifier(disabled),
        ]}
      >
        <Text modifiers={labelFont}>{label}</Text>
        <Spacer />
        <ZStack
          modifiers={[
            frame({ width: TRACK_WIDTH, height: TRACK_HEIGHT }),
            opacity(disabled ? DISABLED_OPACITY : 1),
            animation(reducedMotion ? REDUCED_MOVE : MOVE, value),
          ]}
        >
          <Capsule modifiers={[foregroundStyle(colors.trackOff)]} />
          <Capsule
            modifiers={[
              foregroundStyle({
                type: "linearGradient",
                colors: colors.trackOn,
                startPoint: { x: 0, y: 0 },
                endPoint: { x: 1, y: 1 },
              }),
              opacity(value ? 1 : 0),
            ]}
          />
          <ZStack
            modifiers={[
              frame({ width: THUMB_SIZE, height: THUMB_SIZE }),
              thumbSurface,
              offset({ x: value ? THUMB_TRAVEL : -THUMB_TRAVEL }),
            ]}
          >
            <Image
              systemName="sparkle"
              size={STAR_SIZE}
              color={value ? colors.starOn : colors.starOff}
              modifiers={[rotationEffect(value && !reducedMotion ? STAR_TURN : 0)]}
            />
          </ZStack>
        </ZStack>
      </HStack>
    </Host>
  );
}
