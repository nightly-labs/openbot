import type { SwitchProps } from "@expo/ui";
import { Switch, Typography } from "heroui-native";
import { Pressable } from "react-native";

export function AppSwitch({ value, onValueChange, label, disabled }: SwitchProps) {
  if (label == null) {
    return <Switch isSelected={value} isDisabled={disabled} onSelectedChange={onValueChange} />;
  }
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      className="min-h-12 min-w-0 flex-1 flex-row items-center gap-3"
      onPress={() => onValueChange(!value)}
    >
      <Typography.Paragraph className="min-w-0 flex-1">{label}</Typography.Paragraph>
      <Switch
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        isSelected={value}
        isDisabled={disabled}
        onSelectedChange={onValueChange}
      />
    </Pressable>
  );
}
