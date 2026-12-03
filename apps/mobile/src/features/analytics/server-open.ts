import type { MobileServer, MobileServerState } from "@/features/workspace/model/workspace-types";
import type { MobileAnalyticsScope } from "./analytics-core";
import { mobileAnalytics } from "./mobile-analytics";

interface PendingServerOpen {
  readonly serverId: string;
  readonly startedAt: number;
  readonly analytics: MobileAnalyticsScope;
  readonly connectionState: MobileServerState;
}

let pending: PendingServerOpen | null = null;

function send(open: PendingServerOpen, result: "succeeded" | "cancelled") {
  open.analytics.track("server_opened", {
    server_kind: "remote",
    connection_state: open.connectionState,
    result,
    duration_ms: Math.round(performance.now() - open.startedAt),
  });
}

export function beginServerOpen(server: MobileServer): void {
  if (pending) send(pending, "cancelled");
  pending = {
    serverId: server.id,
    startedAt: performance.now(),
    analytics: mobileAnalytics.scope(),
    connectionState: server.state,
  };
}

export function serverOpenShown(serverId: string): void {
  const open = pending;
  if (!open || open.serverId !== serverId) return;
  pending = null;
  send(open, "succeeded");
}
