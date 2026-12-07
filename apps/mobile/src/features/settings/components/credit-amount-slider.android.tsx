import { Host, Slider } from "@expo/ui/jetpack-compose";
import { useUniwind } from "uniwind";
import type { CreditAmountSliderProps } from "./credit-amount-slider.types";

export function CreditAmountSlider({ value, maximum, color, onChange }: CreditAmountSliderProps) {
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
        steps={Math.max(0, maximum - 1)}
        colors={{ thumbColor: color, activeTrackColor: color, activeTickColor: color }}
        onValueChange={(next) => onChange(Math.round(next))}
      />
    </Host>
  );
}
