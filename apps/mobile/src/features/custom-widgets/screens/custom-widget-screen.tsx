import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { chooseAndroidCustomWidget, useSavedCustomWidgets } from "@/features/widgets/model/custom-widget-cache";
import { customWidgetKey } from "@/features/widgets/model/custom-widget-props";
import { widgetKit } from "@/features/widgets/widget-kit";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { haptics } from "@/shared/lib/haptics";
import { isAndroid } from "@/shared/lib/platform";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";
import { Check, LayoutGrid, MessageCircle, Trash2 } from "@/shared/ui/icons";
import { CUSTOM_WIDGET_SIZES, CustomWidgetPreview, customWidgetPreviewSize } from "../components/custom-widget-preview";
import { openCustomWidgetChat } from "../model/custom-widget-templates";
import { useCustomWidgetChange, useCustomWidgetServers } from "../model/use-custom-widgets";
import { customWidgetTime } from "./custom-widgets-screen";

export function CustomWidgetScreen() {
  const text = useText();
  const { t } = text;
  const { serverId, widgetId } = useLocalSearchParams<{ serverId: string; widgetId: string }>();
  const ink = String(useThemeColor("foreground"));
  const groups = useCustomWidgetServers();
  const group = groups.find((item) => item.server.id === serverId);
  const widget = group?.widgets?.find((item) => item.id === widgetId);
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const agent = widget ? agents.find((item) => item.serverId === serverId && item.id === widget.agentId) : undefined;
  const androidChoice = useSavedCustomWidgets((state) => state.androidChoice);
  const change = useCustomWidgetChange(serverId);
  const [removing, setRemoving] = useState(false);
  const [previewWidth, setPreviewWidth] = useState(0);
  const lock = useRef(false);
  const kit = widgetKit();
  const canChange = Boolean(group?.online && group.supported);

  if (!widget) {
    return (
      <SettingsContent>
        <SettingsNote>
          {group?.widgets === null && (group.loading || !group.online)
            ? group.loading
              ? t("common.loading")
              : t("mobile.widget.custom.settings.offline")
            : t("mobile.widget.custom.settings.removed")}
        </SettingsNote>
      </SettingsContent>
    );
  }

  const key = customWidgetKey(serverId, widget.id);
  const newest = groups
    .flatMap((item) => (item.widgets ?? []).map((entry) => ({ key: customWidgetKey(item.server.id, entry.id), entry })))
    .reduce<{ key: string; created: number } | null>((best, item) => {
      const created = Date.parse(item.entry.createdAt);
      return !best || created > best.created ? { key: item.key, created } : best;
    }, null);
  const shownOnAndroid = (androidChoice || newest?.key) === key;

  const openSizes = () => {
    void haptics.selection();
    router.push({ pathname: "/settings/widget-sizes", params: { serverId, widgetId } });
  };

  async function remove() {
    if (lock.current || !widget) return;
    lock.current = true;
    setRemoving(true);
    try {
      await change({ type: "remove", widgetId: widget.id });
      void haptics.notification("success");
      router.back();
    } catch (error) {
      const failure = currentText();
      showFailureAlert(
        error,
        "settings",
        failure.t("mobile.widget.custom.settings.removeFailed"),
        failure.errorMessage(error, failure.t("mobile.widget.custom.settings.tryAgain")),
      );
    } finally {
      lock.current = false;
      setRemoving(false);
    }
  }

  return (
    <SettingsContent>
      <View onLayout={(event) => setPreviewWidth(Math.floor(event.nativeEvent.layout.width))}>
        {previewWidth > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("mobile.widget.custom.settings.sizes")}
            onPress={openSizes}
            style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1 })}
          >
            <CustomWidgetPreview
              widget={widget}
              serverId={serverId}
              size={customWidgetPreviewSize(widget)}
              width={customWidgetPreviewSize(widget) === "small" ? CUSTOM_WIDGET_SIZES.small.width : previewWidth}
            />
          </Pressable>
        ) : null}
      </View>
      <SettingsSection>
        <SettingsRow leading={<RowIcon icon={LayoutGrid} />} onPress={openSizes}>
          <Typography.Paragraph>{t("mobile.widget.custom.settings.sizes")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection footer={group?.saved ? t("mobile.widget.custom.settings.saved") : undefined}>
        <SettingsRow
          value={widget.name}
          disabled={!canChange || removing}
          onPress={() => router.push({ pathname: "/settings/widget-rename", params: { serverId, widgetId } })}
        >
          <Typography.Paragraph>{t("mobile.widget.custom.settings.name")}</Typography.Paragraph>
        </SettingsRow>
        {agent ? (
          <SettingsRow value={agent.name}>
            <Typography.Paragraph>{t("mobile.widget.custom.settings.agent")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        <SettingsRow value={group?.server.name}>
          <Typography.Paragraph>{t("mobile.widget.custom.settings.server")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow value={customWidgetTime(widget, text)}>
          <Typography.Paragraph>{t("mobile.widget.custom.settings.updated")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection>
        <SettingsRow
          leading={<RowIcon icon={MessageCircle} />}
          disabled={removing}
          onPress={() =>
            openCustomWidgetChat(
              widget.threadId
                ? { type: "chat", serverId, agentId: widget.agentId, threadId: widget.threadId }
                : { type: "chat", serverId, agentId: widget.agentId },
            )
          }
        >
          <Typography.Paragraph>{t("mobile.widget.custom.settings.openChat")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {isAndroid && kit ? (
        <SettingsSection footer={t("mobile.widget.custom.settings.androidFooter")}>
          <SettingsRow
            checked={shownOnAndroid}
            disclosure={false}
            trailing={shownOnAndroid ? <Check size={18} color={ink} /> : null}
            onPress={() => {
              void haptics.selection();
              chooseAndroidCustomWidget(kit.dir, key);
            }}
          >
            <Typography.Paragraph>{t("mobile.widget.custom.settings.androidUse")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      <SettingsSection title={t("mobile.widget.custom.settings.howTitle")}>
        <SettingsRow>
          <Typography.Paragraph type="body-sm">
            {isAndroid ? t("mobile.widget.custom.settings.howAndroid") : t("mobile.widget.custom.settings.howIos")}
          </Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection>
        <SettingsRow
          leading={<RowIcon icon={Trash2} tone="danger" />}
          disabled={!canChange || removing}
          disclosure={false}
          accessibilityLabel={removing ? t("common.removing") : undefined}
          onPress={() =>
            showConfirmSheet(
              t("mobile.widget.custom.settings.removeTitle", { name: widget.name }),
              t("mobile.widget.custom.settings.removeBody"),
              [
                { text: t("common.cancel"), style: "cancel" },
                { text: t("common.remove"), style: "destructive", onPress: () => void remove() },
              ],
            )
          }
        >
          <Typography.Paragraph className="text-danger-text">
            {t("mobile.widget.custom.settings.remove")}
          </Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    </SettingsContent>
  );
}
