import type { ServerSummary } from "@openbot/contracts/ipc";
import { type DesktopAnalyticsScope, desktopAnalytics } from "../../analytics";

type OpenedContent = "saved" | "live";

interface PendingServerOpen {
  readonly serverId: string;
  readonly startedAt: number;
  readonly analytics: DesktopAnalyticsScope;
  readonly server: Pick<ServerSummary, "kind" | "state">;
  savedMs?: number;
}

export function createServerOpenTiming() {
  let pending: PendingServerOpen | null = null;

  const elapsed = (open: PendingServerOpen) => Math.round(performance.now() - open.startedAt);

  function send(open: PendingServerOpen, result: "succeeded" | "cancelled") {
    open.analytics.track("server_opened", {
      server_kind: open.server.kind,
      connection_state: open.server.state,
      result,
      duration_ms: elapsed(open),
      ...(open.savedMs === undefined ? {} : { saved_ms: open.savedMs }),
    });
  }

  return {
    begin(server: ServerSummary | undefined) {
      if (server && pending?.serverId === server.id) return;
      if (pending) send(pending, "cancelled");
      pending = server
        ? {
            serverId: server.id,
            startedAt: performance.now(),
            analytics: desktopAnalytics.scope(),
            server: { kind: server.kind, state: server.state },
          }
        : null;
    },
    drop(serverId: string) {
      if (pending?.serverId === serverId) pending = null;
    },
    cancelOtherThan(serverId: string) {
      const open = pending;
      if (!open || open.serverId === serverId) return;
      pending = null;
      send(open, "cancelled");
    },
    shown(serverId: string, content: OpenedContent) {
      const open = pending;
      if (!open || open.serverId !== serverId) return;
      if (content === "saved") {
        open.savedMs ??= elapsed(open);
        return;
      }
      pending = null;
      send(open, "succeeded");
    },
  };
}
