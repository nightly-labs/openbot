import type { CustomWidgetEventAction } from "@openbot/contracts/custom-widgets";
import { router } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { useCustomWidgetServers } from "../model/use-custom-widgets";
import { CUSTOM_WIDGET_SIZES, CustomWidgetPreview, customWidgetPreviewSize } from "./custom-widget-preview";

export function ChatCustomWidgetCard({
  serverId,
  widgetId,
  action,
  name,
}: {
  serverId: string;
  widgetId: string;
  action: CustomWidgetEventAction;
  name: string;
}) {
  const { t } = useText();
  const [width, setWidth] = useState(0);
  const groups = useCustomWidgetServers();
  const widget = groups.find((item) => item.server.id === serverId)?.widgets?.find((item) => item.id === widgetId);
  const title = widget?.name ?? name;
  const label = action === "created" ? t("mobile.widget.custom.chat.created") : t("mobile.widget.custom.chat.updated");
  const size = widget ? customWidgetPreviewSize(widget) : "medium";
  const open = () => {
    void haptics.selection();
    router.push({ pathname: "/settings/widget", params: { serverId, widgetId } });
  };

  return (
    <View
      className="w-full max-w-[92%] self-start gap-2"
      onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}
    >
      <Typography type="body-xs" className="text-text-secondary" numberOfLines={1}>
        {widget ? label : `${label} · ${title}`}
      </Typography>
      {widget && width > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobile.widget.custom.chat.openNamed", { name: title })}
          onPress={open}
          className="self-start"
          style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1 })}
        >
          <CustomWidgetPreview
            widget={widget}
            serverId={serverId}
            size={size}
            width={size === "small" ? Math.min(width, CUSTOM_WIDGET_SIZES.small.width) : width}
          />
        </Pressable>
      ) : null}
    </View>
  );
}
