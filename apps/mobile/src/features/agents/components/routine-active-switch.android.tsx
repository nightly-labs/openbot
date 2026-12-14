import { Switch } from "heroui-native";
import type { RoutineActiveSwitchProps } from "./routine-active-switch.types";

export function RoutineActiveSwitch({ label, value, disabled, onValueChange }: RoutineActiveSwitchProps) {
  return (
    <Switch accessibilityLabel={label} isSelected={value} isDisabled={disabled} onSelectedChange={onValueChange} />
  );
}
