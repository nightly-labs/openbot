import { isQueueChannelRequest } from "../ipc-queue";
import { isDynamicRecord } from "../runtime-values";
import { isQueueSnapshotRoute } from "./current-adapter-routes";
import { isQueueEditRoute } from "./queue-edit-v1";
import { TEAM_PROTOCOL_V10 } from "./v10";

export const QUEUE_WELCOME_CAPABILITY = "queue-welcome-v1";

export function supportsQueueWelcome(protocol: number | null | undefined, capabilities: readonly string[]): boolean {
  return (protocol ?? 0) >= TEAM_PROTOCOL_V10 && capabilities.includes(QUEUE_WELCOME_CAPABILITY);
}

export function withQueueWelcome<T>(projected: T, source: unknown): T {
  const flagged = withQueueWelcomeFlag(projected, source);
  if (!isDynamicRecord(flagged) || !Array.isArray(flagged.deliveries) || !isDynamicRecord(source)) return flagged;
  const requests = source.channelRequests;
  if (requests === undefined) return flagged;
  if (!Array.isArray(requests) || !requests.every(isQueueChannelRequest))
    throw new Error("Invalid queue channel requests.");
  return { ...flagged, channelRequests: requests };
}

function withQueueWelcomeFlag<T>(projected: T, source: unknown): T {
  if (!isDynamicRecord(projected) || !Array.isArray(projected.deliveries)) return projected;
  if (!isDynamicRecord(source) || source.welcome === undefined) return projected;
  if (source.welcome !== true) throw new Error("Invalid queue welcome flag.");
  return { ...projected, welcome: true };
}

export function withQueueEventWelcome<T>(projected: T, source: unknown): T {
  if (!isDynamicRecord(projected) || projected.type !== "queue-changed" || !isDynamicRecord(source)) return projected;
  if (projected.snapshot === undefined) return projected;
  return { ...projected, snapshot: withQueueWelcomeFlag(projected.snapshot, source.snapshot) };
}

export function withQueueResponseWelcome<T>(
  method: string,
  path: string,
  status: number,
  decoded: T,
  wire: unknown,
): T {
  return status < 400 && (isQueueSnapshotRoute(method, path) || isQueueEditRoute(method, path))
    ? withQueueWelcome(decoded, wire)
    : decoded;
}
