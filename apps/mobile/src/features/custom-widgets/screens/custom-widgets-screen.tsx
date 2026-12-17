import type { CustomWidget } from "@openbot/contracts/custom-widgets";
import { router } from "expo-router";
import { Button, Typography } from "heroui-native";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { RetryLine } from "@/shared/components/states/state-views";
import { type MobileText, useText } from "@/shared/lib/text";
import { CustomWidgetGrid, type CustomWidgetTile } from "../components/custom-widget-grid";
import {
  CUSTOM_WIDGET_OWN_TEXT,
  CUSTOM_WIDGET_TEMPLATE_TEXT,
  CUSTOM_WIDGET_TEMPLATES,
  type CustomWidgetRequest,
  customWidgetTemplateSample,
  startCustomWidgetTemplate,
} from "../model/custom-widget-templates";
import { type CustomWidgetServer, useCustomWidgetServers } from "../model/use-custom-widgets";
import { useTemplateAgents } from "../model/use-template-agents";

export function customWidgetTime(widget: CustomWidget, text: MobileText): string {
  const date = new Date(widget.updatedAt);
  return date.toDateString() === new Date().toDateString()
    ? text.format.date(date, { hour: "2-digit", minute: "2-digit" })
    : text.format.date(date, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function ServerWidgets({ group, title }: { group: CustomWidgetServer; title: string }) {
  const text = useText();
  const { t } = text;
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const agentName = (agentId: string) =>
    agents.find((agent) => agent.serverId === group.server.id && agent.id === agentId)?.name ?? "";
  const widgets = group.widgets;
  const status =
    widgets === null
      ? group.loading
        ? t("common.loading")
        : !group.online
          ? t("mobile.widget.custom.settings.offline")
          : !group.supported
            ? t("mobile.widget.custom.unsupported")
            : null
      : group.saved
        ? t("mobile.widget.custom.settings.saved")
        : null;
  if (widgets !== null && widgets.length === 0 && !group.error) return null;
  if (widgets === null)
    return (
      <SettingsSection title={title}>
        {group.error ? (
          <SettingsRow>
            <RetryLine message={t("mobile.widget.custom.settings.loadFailed")} onRetry={group.refetch} />
          </SettingsRow>
        ) : (
          <SettingsRow>
            <Typography.Paragraph className="text-grouped-secondary">{status}</Typography.Paragraph>
          </SettingsRow>
        )}
      </SettingsSection>
    );
  const tiles: CustomWidgetTile[] = widgets.map((widget) => {
    const agent = agentName(widget.agentId);
    const time = customWidgetTime(widget, text);
    return {
      key: widget.id,
      widget,
      serverId: group.server.id,
      label: widget.name,
      accessibilityLabel: agent ? `${widget.name}, ${agent}, ${time}` : `${widget.name}, ${time}`,
      onPress: () =>
        router.push({ pathname: "/settings/widget", params: { serverId: group.server.id, widgetId: widget.id } }),
    };
  });
  return <CustomWidgetGrid title={title} footer={status ?? undefined} tiles={tiles} />;
}

export function CustomWidgetsScreen() {
  const text = useText();
  const { t } = text;
  const groups = useCustomWidgetServers();
  const templateAgents = useTemplateAgents();
  const empty = groups.every((group) => group.widgets !== null && group.widgets.length === 0);
  const shown = groups.filter((group) => group.widgets === null || group.widgets.length > 0 || group.error);
  const groupTitle = (group: CustomWidgetServer) =>
    shown.length > 1 ? group.server.name : t("mobile.widget.custom.settings.yourWidgets");

  const startTemplate = (template: CustomWidgetRequest) => {
    const only = templateAgents.length === 1 ? templateAgents[0] : undefined;
    if (only) {
      startCustomWidgetTemplate(template, only.serverId, only.id);
      return;
    }
    router.push({ pathname: "/settings/widget-template", params: { template } });
  };

  return (
    <SettingsContent>
      {empty ? (
        <SettingsSection footer={t("mobile.widget.custom.settings.emptyDetail")}>
          <SettingsRow>
            <Typography.Paragraph>{t("mobile.widget.custom.settings.emptyTitle")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      {empty
        ? null
        : groups.map((group) => <ServerWidgets key={group.server.id} group={group} title={groupTitle(group)} />)}
      <CustomWidgetGrid
        title={t("mobile.widget.custom.settings.templates")}
        footer={
          templateAgents.length === 0
            ? t("mobile.widget.custom.settings.templatesOffline")
            : t("mobile.widget.custom.settings.templatesFooter")
        }
        tiles={CUSTOM_WIDGET_TEMPLATES.map((template) => {
          const sample = customWidgetTemplateSample(template, text);
          const title = t(CUSTOM_WIDGET_TEMPLATE_TEXT[template].title);
          const detail = t(CUSTOM_WIDGET_TEMPLATE_TEXT[template].detail);
          return {
            key: template,
            widget: sample,
            label: title,
            accessibilityLabel: `${title}, ${detail}`,
            disabled: templateAgents.length === 0,
            onPress: () => startTemplate(template),
          };
        })}
      />
      <Button variant="primary" isDisabled={templateAgents.length === 0} onPress={() => startTemplate("own")}>
        <Button.Label>{t(CUSTOM_WIDGET_OWN_TEXT.title)}</Button.Label>
      </Button>
    </SettingsContent>
  );
}
