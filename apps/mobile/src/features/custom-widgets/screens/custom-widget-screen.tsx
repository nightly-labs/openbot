import {
  CUSTOM_WIDGET_REFRESH_MINUTES,
  type CustomWidget,
  type CustomWidgetRefreshMinutes,
} from "@openbot/contracts/custom-widgets";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { useUniwind } from "uniwind";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { useAppLock } from "@/features/app-lock/model/app-lock";
import { appLockEnabled } from "@/features/app-lock/model/app-lock-storage";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsPicker, SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { chooseAndroidCustomWidget, useSavedCustomWidgets } from "@/features/widgets/model/custom-widget-cache";
import { customWidgetKey } from "@/features/widgets/model/custom-widget-props";
import { widgetKit } from "@/features/widgets/widget-kit";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { haptics } from "@/shared/lib/haptics";
import { isAndroid } from "@/shared/lib/platform";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, type MobileText, useText } from "@/shared/lib/text";
import { Check, LayoutGrid, MessageCircle, RefreshCw, Trash2 } from "@/shared/ui/icons";
import { CUSTOM_WIDGET_SIZES, CustomWidgetPreview, customWidgetPreviewSize } from "../components/custom-widget-preview";
import { openCustomWidgetChat } from "../model/custom-widget-templates";
import { type HealthWidgetRefresh, refreshHealthWidget } from "../model/health-widget-refresh";
import { useCustomWidgetChange, useCustomWidgetServers } from "../model/use-custom-widgets";
import { customWidgetTime } from "./custom-widgets-screen";

const INTERVAL_KEYS = {
  15: "mobile.widget.custom.refresh.every15",
  30: "mobile.widget.custom.refresh.every30",
  60: "mobile.widget.custom.refresh.every60",
  180: "mobile.widget.custom.refresh.every180",
  360: "mobile.widget.custom.refresh.every360",
  720: "mobile.widget.custom.refresh.every720",
  1440: "mobile.widget.custom.refresh.every1440",
} as const satisfies Record<CustomWidgetRefreshMinutes, string>;

const FAILURE_KEYS = {
  start: "mobile.widget.custom.refresh.failure.start",
  exit: "mobile.widget.custom.refresh.failure.exit",
  timeout: "mobile.widget.custom.refresh.failure.timeout",
  output: "mobile.widget.custom.refresh.failure.output",
} as const;

function lastFailure(widget: CustomWidget): keyof typeof FAILURE_KEYS | null {
  const refresh = widget.refresh;
  if (refresh?.source !== "command" || !refresh.failure || !refresh.failedAt) return null;
  return refresh.refreshedAt && Date.parse(refresh.refreshedAt) > Date.parse(refresh.failedAt) ? null : refresh.failure;
}

function healthFailureText(result: Exclude<HealthWidgetRefresh, "refreshed">, text: MobileText): string {
  if (result === "needsPermission") return text.t("mobile.widget.custom.refresh.healthPermission");
  if (result === "unavailable") return text.t("mobile.widget.custom.refresh.healthIphoneOnly");
  return text.t("mobile.widget.custom.settings.tryAgain");
}

export function CustomWidgetScreen() {
  const text = useText();
  const { t } = text;
  const {
    serverId,
    widgetId,
    refresh: refreshParam,
  } = useLocalSearchParams<{
    serverId: string;
    widgetId: string;
    refresh?: string;
  }>();
  const { theme } = useUniwind();
  const ink = String(useThemeColor("foreground"));
  const groups = useCustomWidgetServers();
  const group = groups.find((item) => item.server.id === serverId);
  const widget = group?.widgets?.find((item) => item.id === widgetId);
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const agent = widget ? agents.find((item) => item.serverId === serverId && item.id === widget.agentId) : undefined;
  const androidChoice = useSavedCustomWidgets((state) => state.androidChoice);
  const change = useCustomWidgetChange(serverId);
  const [removing, setRemoving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [savingRefresh, setSavingRefresh] = useState(false);
  const [previewWidth, setPreviewWidth] = useState(0);
  const lock = useRef(false);
  const refreshLock = useRef(false);
  const linkRefreshed = useRef(false);
  const kit = widgetKit();
  const canChange = Boolean(group?.online && group.supported);
  const commandRefresh = widget?.refresh?.source === "command";
  const widgetDataLocked = useAppLock((state) => state.status !== "ready" || appLockEnabled(state.config));
  const canRefreshNow =
    widget?.refresh?.source === "health" ? Boolean(kit) && !isAndroid && !widgetDataLocked : canChange;

  async function refreshNow() {
    if (!widget?.refresh || refreshLock.current) return;
    refreshLock.current = true;
    setRefreshing(true);
    const failure = currentText();
    try {
      if (widget.refresh.source === "health") {
        const result = kit ? await refreshHealthWidget(kit.dir, serverId, widget, failure, true) : "unavailable";
        if (result !== "refreshed") {
          Alert.alert(failure.t("mobile.widget.custom.refresh.failedTitle"), healthFailureText(result, failure));
          return;
        }
      } else {
        const snapshot = await change({ type: "refresh", widgetId: widget.id });
        const refreshed = snapshot.widgets.find((item) => item.id === widget.id);
        const failed = refreshed ? lastFailure(refreshed) : null;
        if (failed) {
          void haptics.notification("error");
          Alert.alert(failure.t("mobile.widget.custom.refresh.failedTitle"), failure.t(FAILURE_KEYS[failed]));
          return;
        }
      }
      void haptics.notification("success");
    } catch (error) {
      showFailureAlert(
        error,
        "settings",
        failure.t("mobile.widget.custom.refresh.failedTitle"),
        failure.errorMessage(error, failure.t("mobile.widget.custom.settings.tryAgain")),
      );
    } finally {
      refreshLock.current = false;
      setRefreshing(false);
    }
  }

  async function changeRefresh(on: boolean, everyMinutes?: CustomWidgetRefreshMinutes) {
    if (!widget) return;
    setSavingRefresh(true);
    try {
      await change(
        everyMinutes === undefined
          ? { type: "autoRefresh", widgetId: widget.id, on }
          : { type: "autoRefresh", widgetId: widget.id, on, everyMinutes },
      );
      void haptics.selection();
    } catch (error) {
      const failure = currentText();
      showFailureAlert(
        error,
        "settings",
        failure.t("mobile.widget.custom.refresh.changeFailed"),
        failure.errorMessage(error, failure.t("mobile.widget.custom.settings.tryAgain")),
      );
    } finally {
      setSavingRefresh(false);
    }
  }

  const linkRefreshReady = widget?.refresh?.source === "health" || (commandRefresh && canChange);
  useEffect(() => {
    if (refreshParam !== "1" || !linkRefreshReady || linkRefreshed.current) return;
    linkRefreshed.current = true;
    void refreshNow();
  });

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
      {widget.refresh ? (
        <SettingsSection
          title={t("mobile.widget.custom.refresh.title")}
          footer={
            widget.refresh.source === "command"
              ? t("mobile.widget.custom.refresh.commandFooter", { server: group?.server.name ?? "" })
              : isAndroid
                ? t("mobile.widget.custom.refresh.healthIphoneOnly")
                : t("mobile.widget.custom.refresh.healthFooter")
          }
        >
          <SettingsRow>
            <SettingsSwitch
              value={widget.refresh.on}
              disabled={!canChange || savingRefresh}
              label={t("mobile.widget.custom.refresh.auto")}
              dark={theme === "dark"}
              onValueChange={(on) => void changeRefresh(on)}
            />
          </SettingsRow>
          {widget.refresh.source === "command" ? (
            <SettingsRow
              trailing={
                <SettingsPicker<CustomWidgetRefreshMinutes>
                  value={widget.refresh.everyMinutes}
                  options={CUSTOM_WIDGET_REFRESH_MINUTES.map((minutes) => ({
                    value: minutes,
                    label: t(INTERVAL_KEYS[minutes]),
                  }))}
                  enabled={canChange && !savingRefresh && widget.refresh.on}
                  dark={theme === "dark"}
                  label={t("mobile.widget.custom.refresh.interval")}
                  onChange={(minutes) => {
                    if (widget.refresh?.source === "command" && minutes !== widget.refresh.everyMinutes)
                      void changeRefresh(widget.refresh.on, minutes);
                  }}
                />
              }
            >
              <Typography.Paragraph>{t("mobile.widget.custom.refresh.interval")}</Typography.Paragraph>
            </SettingsRow>
          ) : null}
          {commandRefresh && lastFailure(widget) ? (
            <SettingsRow supportingText={t(FAILURE_KEYS[lastFailure(widget) ?? "output"])}>
              <Typography.Paragraph className="text-danger-text">
                {t("mobile.widget.custom.refresh.lastFailed")}
              </Typography.Paragraph>
            </SettingsRow>
          ) : null}
          {canRefreshNow ? (
            <SettingsRow
              leading={<RowIcon icon={RefreshCw} />}
              disabled={refreshing || removing}
              disclosure={false}
              accessibilityLabel={refreshing ? t("mobile.widget.custom.refresh.updating") : undefined}
              onPress={() => void refreshNow()}
            >
              <Typography.Paragraph>
                {refreshing ? t("mobile.widget.custom.refresh.updating") : t("mobile.widget.custom.refresh.now")}
              </Typography.Paragraph>
            </SettingsRow>
          ) : null}
        </SettingsSection>
      ) : null}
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
