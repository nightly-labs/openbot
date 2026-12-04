import { Host } from "@expo/ui";
import { HStack, Image, Menu, Picker, Spacer, Text } from "@expo/ui/swift-ui";
import {
  accessibilityLabel,
  accessibilityValue,
  disabled as disabledModifier,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  lineSpacing,
  multilineTextAlignment,
  padding,
  pickerStyle,
  tag,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { useMemo } from "react";
import { useCSSVariable } from "uniwind";
import { useTextScale } from "@/features/settings/model/text-size-store";
import { AppSwitch } from "@/shared/components/app-switch";
import { APP_FONT } from "@/shared/lib/app-font";
import { useNativeLabelFont } from "@/shared/lib/native-label-font";
import type { SettingsPickerProps, SettingsSwitchProps } from "./settings-controls.types";

const PICKER_LABEL_MAX_WIDTH = 200;
const FULL_WIDTH_VALUE_LINES = 3;
const BODY_SIZE = 16;
const BODY_LINE_HEIGHT = 24;
const INTER_NATURAL_LINE_HEIGHT = 1.21;
const ROW_PADDING = 4;

function useFullWidthValueText(muted: string) {
  const scale = useTextScale();
  return useMemo(() => {
    const leading = (BODY_LINE_HEIGHT - BODY_SIZE * INTER_NATURAL_LINE_HEIGHT) * scale;
    return {
      text: [
        foregroundStyle(muted),
        font({ family: APP_FONT, textStyle: "body", size: BODY_SIZE * scale }),
        lineSpacing(leading),
        lineLimit(FULL_WIDTH_VALUE_LINES),
        multilineTextAlignment("leading"),
      ],
      row: [padding({ vertical: ROW_PADDING + leading / 2 })],
    };
  }, [muted, scale]);
}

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
  const fullWidthValue = useFullWidthValueText(muted);
  return (
    <Host
      matchContents={fullWidth ? { vertical: true } : true}
      style={fullWidth ? { width: "100%" } : undefined}
      colorScheme={dark ? "dark" : "light"}
    >
      <Menu
        modifiers={[
          tint(muted),
          disabledModifier(!enabled),
          accessibilityLabel(label),
          accessibilityValue(selected?.label ?? ""),
        ]}
        label={
          <HStack spacing={4} modifiers={fullWidth ? fullWidthValue.row : undefined}>
            <Text
              modifiers={
                fullWidth
                  ? fullWidthValue.text
                  : [
                      foregroundStyle(muted),
                      lineLimit(1),
                      frame({ maxWidth: PICKER_LABEL_MAX_WIDTH, alignment: "trailing" }),
                    ]
              }
            >
              {selected?.label ?? ""}
            </Text>
            {fullWidth ? <Spacer /> : null}
            <Image systemName="chevron.up.chevron.down" size={13} color={muted} />
          </HStack>
        }
      >
        <Picker
          selection={value}
          onSelectionChange={(next) => {
            const option = options.find((candidate) => candidate.value === next);
            if (option) onChange(option.value);
          }}
          modifiers={[pickerStyle("inline")]}
        >
          {options.map((option) => (
            <Text key={option.value} modifiers={[tag(option.value)]}>
              {option.label}
            </Text>
          ))}
        </Picker>
      </Menu>
    </Host>
  );
}

export function SettingsSwitch({ value, disabled, label, dark, onValueChange }: SettingsSwitchProps) {
  const nativeLabelFont = useNativeLabelFont();
  return (
    <Host matchContents={{ vertical: true }} style={{ width: "100%" }} colorScheme={dark ? "dark" : "light"}>
      <AppSwitch
        value={value}
        disabled={disabled}
        label={label}
        modifiers={nativeLabelFont}
        onValueChange={onValueChange}
      />
    </Host>
  );
}
