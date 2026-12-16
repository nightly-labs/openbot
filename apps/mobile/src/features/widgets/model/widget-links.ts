import { pendingNavigation } from "@/shared/lib/pending-navigation";

const WIDGET_URL = "openbot://widget";

export function widgetHomeUrl(): string {
  return WIDGET_URL;
}

export function widgetChatUrl(serverId: string, agentId: string, threadId?: string): string {
  const params = new URLSearchParams({ server: serverId, agent: agentId });
  if (threadId) params.set("thread", threadId);
  return `${WIDGET_URL}/chat?${params.toString()}`;
}

export function widgetCustomWidgetsUrl(): string {
  return `${WIDGET_URL}/custom-widgets`;
}

export function widgetRefreshUrl(serverId: string, widgetId: string): string {
  const params = new URLSearchParams({ server: serverId, widget: widgetId });
  return `${WIDGET_URL}/refresh?${params.toString()}`;
}

const WIDGET_COMPOSE_ACTIONS = ["ask", "camera", "photos", "dictate", "voice"] as const;

export type WidgetComposeAction = (typeof WIDGET_COMPOSE_ACTIONS)[number];

function isComposeAction(value: string | null): value is WidgetComposeAction {
  return WIDGET_COMPOSE_ACTIONS.some((action) => action === value);
}

export function widgetComposeUrl(serverId: string, agentId: string, action: WidgetComposeAction): string {
  const params = new URLSearchParams({ server: serverId, agent: agentId, action });
  return `${WIDGET_URL}/compose?${params.toString()}`;
}

export function widgetShortcutSettingsUrl(): string {
  return `${WIDGET_URL}/shortcuts`;
}

export function widgetRoutinesUrl(serverId: string): string {
  const params = new URLSearchParams({ server: serverId });
  return `${WIDGET_URL}/routines?${params.toString()}`;
}

function widgetUrl(path: string): URL | null {
  try {
    const url = new URL(path);
    return url.protocol === "openbot:" && url.host === "widget" ? url : null;
  } catch {
    return null;
  }
}

export function isWidgetLink(path: string): boolean {
  return widgetUrl(path) !== null;
}

export type WidgetTarget =
  | { type: "chat"; serverId: string; agentId: string; threadId?: string }
  | { type: "compose"; serverId: string; agentId: string; action: WidgetComposeAction }
  | { type: "routines"; serverId: string }
  | { type: "shortcutSettings" }
  | { type: "customWidgets" }
  | { type: "refreshWidget"; serverId: string; widgetId: string };

function widgetTarget(path: string): WidgetTarget | null {
  const url = widgetUrl(path);
  if (url?.pathname === "/shortcuts") return { type: "shortcutSettings" };
  if (url?.pathname === "/custom-widgets") return { type: "customWidgets" };
  const serverId = url?.searchParams.get("server");
  if (!url || !serverId) return null;
  if (url.pathname === "/routines") return { type: "routines", serverId };
  if (url.pathname === "/refresh") {
    const widgetId = url.searchParams.get("widget");
    return widgetId ? { type: "refreshWidget", serverId, widgetId } : null;
  }
  const agentId = url.searchParams.get("agent");
  if (!agentId) return null;
  if (url.pathname === "/chat") {
    const threadId = url.searchParams.get("thread");
    return threadId ? { type: "chat", serverId, agentId, threadId } : { type: "chat", serverId, agentId };
  }
  const action = url.searchParams.get("action");
  return url.pathname === "/compose" && isComposeAction(action) ? { type: "compose", serverId, agentId, action } : null;
}

const opener = pendingNavigation<WidgetTarget>();

export function widgetRoute(path: string, initial: boolean): "/" | null {
  opener.receive(widgetTarget(path));
  return initial ? "/" : null;
}

export function openWidgetTarget(target: WidgetTarget): void {
  opener.receive(target);
}

export function setWidgetNavigator(open: (target: WidgetTarget) => void): () => void {
  return opener.setNavigator(open);
}

export function resetWidgetLinks(): void {
  opener.reset();
}
