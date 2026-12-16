import type { CustomWidget } from "@openbot/contracts/custom-widgets";
import type { MobileText } from "@/shared/lib/text";
import type { CustomWidgetDesignProps } from "./custom-widget-design";
import { type CustomWidgetView, customWidgetView } from "./custom-widget-view";
import { widgetChatUrl, widgetCustomWidgetsUrl, widgetHomeUrl, widgetRefreshUrl } from "./widget-links";

type CustomWidgetStatus = "ready" | "locked" | "signedOut";

interface CustomWidgetNotice {
  title: string;
  detail: string;
}

export interface CustomWidgetCard extends CustomWidgetView {
  key: string;
  name: string;
  agent: string;
  server: string;
  at: number;
  created: number;
  updated: string;
  url: string;
  refreshUrl: string;
  design: CustomWidgetDesignProps | null;
}

export interface CustomWidgetProps {
  kind: "customWidget";
  status: CustomWidgetStatus;
  preview: boolean;
  dir: string;
  notice?: CustomWidgetNotice;
  homeUrl: string;
  settingsUrl: string;
  updatedLabel: string;
  empty: CustomWidgetNotice;
  gone: CustomWidgetNotice;
  newest: string;
  chosen: string;
  widgets: CustomWidgetCard[];
}

export interface CustomWidgetServerInput {
  serverId: string;
  serverName: string;
  widgets: readonly CustomWidget[];
  agentName: (agentId: string) => string;
}

export interface CustomWidgetPropsInput {
  status: CustomWidgetStatus;
  servers: readonly CustomWidgetServerInput[];
  androidChoice: string;
  now: number;
  text: MobileText;
  dir: string;
  design?: (serverId: string, widget: CustomWidget, chosen: boolean) => CustomWidgetDesignProps | null;
}

export const NEWEST_CUSTOM_WIDGET = "newest";

export function customWidgetKey(serverId: string, widgetId: string): string {
  return `${serverId}/${widgetId}`;
}

function time(at: number, text: MobileText, now: number): string {
  const date = new Date(at);
  return date.toDateString() === new Date(now).toDateString()
    ? text.format.date(date, { hour: "2-digit", minute: "2-digit" })
    : text.format.date(date, { month: "short", day: "numeric" });
}

function card(
  server: CustomWidgetServerInput,
  widget: CustomWidget,
  servers: number,
  input: CustomWidgetPropsInput,
  chosen: boolean,
): CustomWidgetCard {
  const at = Date.parse(widget.updatedAt);
  return {
    ...customWidgetView(widget, input.text),
    key: customWidgetKey(server.serverId, widget.id),
    name: widget.name,
    agent: server.agentName(widget.agentId),
    server: servers > 1 ? server.serverName : "",
    at,
    created: Date.parse(widget.createdAt),
    updated: input.text.t("mobile.widget.updated", { time: time(at, input.text, input.now) }),
    url: widgetChatUrl(server.serverId, widget.agentId, widget.threadId),
    refreshUrl: widget.refresh ? widgetRefreshUrl(server.serverId, widget.id) : "",
    design: widget.body.layout === "design" && input.design ? input.design(server.serverId, widget, chosen) : null,
  };
}

function notice(status: CustomWidgetStatus, t: MobileText["t"]): Pick<CustomWidgetProps, "notice"> {
  if (status === "locked")
    return { notice: { title: t("mobile.widget.locked.title"), detail: t("mobile.widget.custom.lockedDetail") } };
  if (status === "signedOut")
    return { notice: { title: t("mobile.widget.signedOut.title"), detail: t("mobile.widget.custom.signedOutDetail") } };
  return {};
}

export function buildCustomWidgetProps(input: CustomWidgetPropsInput): CustomWidgetProps {
  const { t } = input.text;
  const ready = input.status === "ready";
  const servers = ready ? input.servers.filter((server) => server.widgets.length > 0) : [];
  const entries = servers.flatMap((server) => server.widgets.map((widget) => ({ server, widget })));
  const newest = entries.reduce<(typeof entries)[number] | null>(
    (best, entry) => (!best || Date.parse(entry.widget.createdAt) > Date.parse(best.widget.createdAt) ? entry : best),
    null,
  );
  const newestKey = newest ? customWidgetKey(newest.server.serverId, newest.widget.id) : "";
  const keys = new Set(entries.map((entry) => customWidgetKey(entry.server.serverId, entry.widget.id)));
  const chosen = keys.has(input.androidChoice) ? input.androidChoice : newestKey;
  const widgets = entries.map((entry) =>
    card(
      entry.server,
      entry.widget,
      servers.length,
      input,
      customWidgetKey(entry.server.serverId, entry.widget.id) === chosen,
    ),
  );
  return {
    kind: "customWidget",
    status: input.status,
    preview: false,
    dir: input.dir,
    ...notice(input.status, t),
    homeUrl: widgetHomeUrl(),
    settingsUrl: widgetCustomWidgetsUrl(),
    updatedLabel: t("mobile.widget.custom.updatedLabel"),
    empty: { title: t("mobile.widget.custom.emptyTitle"), detail: t("mobile.widget.custom.emptyDetail") },
    gone: { title: t("mobile.widget.custom.goneTitle"), detail: t("mobile.widget.custom.goneDetail") },
    newest: newestKey,
    chosen,
    widgets,
  };
}

export function customWidgetOptions(props: CustomWidgetProps, t: MobileText["t"]): { name: string; value: string }[] {
  return [
    { name: t("mobile.widget.custom.newest"), value: NEWEST_CUSTOM_WIDGET },
    ...props.widgets.map((widget) => ({
      name: widget.server ? `${widget.name} · ${widget.server}` : widget.name,
      value: widget.key,
    })),
  ];
}
