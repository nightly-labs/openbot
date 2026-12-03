import { pendingNavigation } from "@/shared/lib/pending-navigation";

const WIDGET_URL = "openbot://widget";

export function widgetHomeUrl(): string {
  return WIDGET_URL;
}

export function widgetChatUrl(serverId: string, agentId: string): string {
  const params = new URLSearchParams({ server: serverId, agent: agentId });
  return `${WIDGET_URL}/chat?${params.toString()}`;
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

export type WidgetTarget = { type: "chat"; serverId: string; agentId: string } | { type: "routines"; serverId: string };

function widgetTarget(path: string): WidgetTarget | null {
  const url = widgetUrl(path);
  const serverId = url?.searchParams.get("server");
  if (!url || !serverId) return null;
  if (url.pathname === "/routines") return { type: "routines", serverId };
  const agentId = url.searchParams.get("agent");
  return url.pathname === "/chat" && agentId ? { type: "chat", serverId, agentId } : null;
}

const opener = pendingNavigation<WidgetTarget>();

export function widgetRoute(path: string, initial: boolean): "/" | null {
  opener.receive(widgetTarget(path));
  return initial ? "/" : null;
}

export function setWidgetNavigator(open: (target: WidgetTarget) => void): () => void {
  return opener.setNavigator(open);
}

export function resetWidgetLinks(): void {
  opener.reset();
}
