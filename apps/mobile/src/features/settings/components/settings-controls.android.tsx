import { Typography } from "heroui-native";
import ChevronsUpDown from "lucide-react-native/icons/chevrons-up-down";
import { useState } from "react";
import { Switch, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { MenuView } from "@/shared/components/menu-view";
import type { SettingsPickerProps, SettingsSwitchProps } from "./settings-controls.types";

export function SettingsPicker<T extends string | number>({
  value,
  options,
  enabled,
  dark,
  label,
  fullWidth = false,
  onChange,
}: SettingsPickerProps<T>) {
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const selected = options.find((option) => option.value === value);
  const [rowWidth, setRowWidth] = useState(0);
  const menu = (
    <MenuView
      colorScheme={dark ? "dark" : "light"}
      actions={options.map((option) => ({
        id: String(option.value),
        title: option.label,
        state: option.value === value ? "on" : "off",
        attributes: { disabled: !enabled },
      }))}
      onPressAction={({ nativeEvent }) => {
        const next = options.find((option) => String(option.value) === nativeEvent.event);
        if (enabled && next && next.value !== value) onChange(next.value);
      }}
    >
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected?.label }}
        accessibilityState={{ disabled: !enabled }}
        className={`flex-row items-center gap-1 ${fullWidth ? "py-1" : "min-h-11 max-w-56"}`}
        style={{ opacity: enabled ? 1 : 0.45, width: fullWidth && rowWidth > 0 ? rowWidth : undefined }}
      >
        <Typography.Paragraph
          className={`min-w-0 shrink text-grouped-secondary ${fullWidth ? "flex-1" : ""}`}
          numberOfLines={fullWidth ? 3 : 1}
        >
          {selected?.label}
        </Typography.Paragraph>
        <ChevronsUpDown color={muted} size={16} />
      </View>
    </MenuView>
  );
  if (!fullWidth) return menu;
  return (
    <View className="w-full" onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}>
      {menu}
    </View>
  );
}

export function SettingsSwitch({ value, disabled, label, onValueChange }: SettingsSwitchProps) {
  const accent = String(useCSSVariable("--openbot-accent"));
  return (
    <View className="min-w-0 flex-1 flex-row items-center gap-3">
      <Typography.Paragraph className="min-w-0 flex-1">{label}</Typography.Paragraph>
      <Switch
        accessibilityLabel={label}
        value={value}
        disabled={disabled}
        trackColor={{ true: accent }}
        onValueChange={onValueChange}
      />
    </View>
  );
}
