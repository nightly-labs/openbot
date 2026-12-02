import { Host } from "@expo/ui";
import { Slider } from "@expo/ui/swift-ui";
import { accessibilityLabel, tint } from "@expo/ui/swift-ui/modifiers";
import { useUniwind } from "uniwind";
import type { CreditAmountSliderProps } from "./credit-amount-slider.types";

export function CreditAmountSlider({ value, maximum, color, label, onChange }: CreditAmountSliderProps) {
  const { theme } = useUniwind();
  return (
    <Host
      matchContents={{ vertical: true }}
      style={{ width: "100%" }}
      colorScheme={theme === "dark" ? "dark" : "light"}
    >
      <Slider
        value={value}
        min={0}
        max={maximum}
        step={1}
        modifiers={[tint(color), accessibilityLabel(label)]}
        onValueChange={(next) => onChange(Math.round(next))}
      />
    </Host>
  );
}
