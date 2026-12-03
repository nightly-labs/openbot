import type { MobileServer, MobileServerState } from "@/features/workspace/model/workspace-types";
import type { MobileAnalyticsScope } from "./analytics-core";
import { mobileAnalytics } from "./mobile-analytics";

interface PendingServerOpen {
  readonly serverId: string;
  readonly startedAt: number;
  readonly analytics: MobileAnalyticsScope;
  readonly connectionState: MobileServerState;
  savedMs?: number;
}

let pending: PendingServerOpen | null = null;

function elapsed(open: PendingServerOpen) {
  return Math.round(performance.now() - open.startedAt);
}

function send(open: PendingServerOpen, result: "succeeded" | "cancelled") {
  open.analytics.track("server_opened", {
    server_kind: "remote",
    connection_state: open.connectionState,
    result,
    duration_ms: elapsed(open),
    ...(open.savedMs === undefined ? {} : { saved_ms: open.savedMs }),
  });
}

export function beginServerOpen(server: MobileServer): void {
  if (pending?.serverId === server.id) return;
  if (pending) send(pending, "cancelled");
  pending = {
    serverId: server.id,
    startedAt: performance.now(),
    analytics: mobileAnalytics.scope(),
    connectionState: server.state,
  };
}

export function serverOpenShown(serverId: string, content: "saved" | "live"): void {
  const open = pending;
  if (!open || open.serverId !== serverId) return;
  if (content === "saved") {
    open.savedMs ??= elapsed(open);
    return;
  }
  pending = null;
  send(open, "succeeded");
}
