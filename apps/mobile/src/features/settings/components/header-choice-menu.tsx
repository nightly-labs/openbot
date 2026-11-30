import { Stack } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import { useMemo, useRef } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { MenuView } from "@/shared/components/menu-view";
import { haptics } from "@/shared/lib/haptics";
import { isAndroid } from "@/shared/lib/platform";

export interface HeaderChoice<Value extends string> {
  value: Value;
  label: string;
}

export function HeaderChoiceMenu<Value extends string>({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: readonly HeaderChoice<Value>[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  const { theme } = useUniwind();
  const foreground = String(useThemeColor("foreground"));
  const change = useRef(onChange);
  change.current = onChange;
  const selected = choices.find((choice) => choice.value === value)?.label ?? value;
  const select = (next: Value) => {
    if (next === value) return;
    void haptics.selection();
    change.current(next);
  };
  const selectRef = useRef(select);
  selectRef.current = select;
  const androidOptions = useMemo(
    () => ({
      headerRight: () => (
        <MenuView
          colorScheme={theme === "dark" ? "dark" : "light"}
          actions={choices.map((choice) => ({
            id: choice.value,
            title: choice.label,
            state: choice.value === value ? ("on" as const) : ("off" as const),
          }))}
          onPressAction={({ nativeEvent }) => {
            const next = choices.find((choice) => choice.value === nativeEvent.event);
            if (next) selectRef.current(next.value);
          }}
        >
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={`${label}, ${selected}`}
            className="min-h-11 flex-row items-center gap-1 px-2"
          >
            <Typography.Paragraph weight="semibold">{selected}</Typography.Paragraph>
            <ChevronDown color={foreground} size={18} strokeWidth={1.9} />
          </View>
        </MenuView>
      ),
    }),
    [choices, foreground, label, selected, theme, value],
  );
  if (choices.length < 2) return null;
  if (isAndroid) return <Stack.Screen options={androidOptions} />;
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Menu accessibilityLabel={label} title={label}>
        <Stack.Toolbar.Label>{selected}</Stack.Toolbar.Label>
        {choices.map((choice) => (
          <Stack.Toolbar.MenuAction
            key={choice.value}
            isOn={choice.value === value}
            onPress={() => select(choice.value)}
          >
            {choice.label}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
    </Stack.Toolbar>
  );
}
