import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { UsageSegments } from "@/features/agents/components/usage-segments";
import { SettingsContent, SettingsNote } from "@/features/settings/components/settings-content";
import { useText } from "@/shared/lib/text";
import { CUSTOM_WIDGET_SIZES, CustomWidgetPreview, type CustomWidgetSize } from "../components/custom-widget-preview";
import { useCustomWidgetServers } from "../model/use-custom-widgets";

const SIZES = ["small", "medium", "large", "extraLarge"] as const satisfies readonly CustomWidgetSize[];

const SIZE_LABELS = {
  small: "mobile.widget.custom.size.small",
  medium: "mobile.widget.custom.size.medium",
  large: "mobile.widget.custom.size.large",
  extraLarge: "mobile.widget.custom.size.extraLarge",
} as const;

type Appearance = "light" | "dark";

export function CustomWidgetSizesScreen() {
  const { t } = useText();
  const { theme } = useUniwind();
  const { serverId, widgetId } = useLocalSearchParams<{ serverId: string; widgetId: string }>();
  const groups = useCustomWidgetServers();
  const widget = groups.find((item) => item.server.id === serverId)?.widgets?.find((item) => item.id === widgetId);
  const [appearance, setAppearance] = useState<Appearance>(theme === "dark" ? "dark" : "light");
  const [width, setWidth] = useState(0);

  if (!widget) {
    return (
      <SettingsContent>
        <SettingsNote>{t("mobile.widget.custom.settings.removed")}</SettingsNote>
      </SettingsContent>
    );
  }

  return (
    <SettingsContent>
      <UsageSegments<Appearance>
        options={[
          { value: "light", label: t("mobile.settings.appearance.light") },
          { value: "dark", label: t("mobile.settings.appearance.dark") },
        ]}
        value={appearance}
        accessibilityLabel={t("mobile.settings.appearance.title")}
        onChange={setAppearance}
      />
      <View className="gap-6" onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}>
        {width > 0
          ? SIZES.map((size) => (
              <View key={size} className="gap-2">
                <Typography type="body-xs" className="px-4 text-grouped-secondary">
                  {t(SIZE_LABELS[size])}
                </Typography>
                <CustomWidgetPreview
                  widget={widget}
                  serverId={serverId}
                  size={size}
                  appearance={appearance}
                  width={Math.min(CUSTOM_WIDGET_SIZES[size].width, width)}
                />
              </View>
            ))
          : null}
      </View>
    </SettingsContent>
  );
}
