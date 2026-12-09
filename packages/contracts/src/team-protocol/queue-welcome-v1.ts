import { isDynamicRecord } from "../runtime-values";
import { isQueueSnapshotRoute } from "./current-adapter-routes";
import { isQueueEditRoute } from "./queue-edit-v1";
import { TEAM_PROTOCOL_V10 } from "./v10";

export const QUEUE_WELCOME_CAPABILITY = "queue-welcome-v1";

export function supportsQueueWelcome(protocol: number | null | undefined, capabilities: readonly string[]): boolean {
  return (protocol ?? 0) >= TEAM_PROTOCOL_V10 && capabilities.includes(QUEUE_WELCOME_CAPABILITY);
}

export function withQueueWelcome<T>(projected: T, source: unknown): T {
  if (!isDynamicRecord(projected) || !Array.isArray(projected.deliveries) || !isDynamicRecord(source)) return projected;
  const requests =
    source.channelRequests === undefined ? projected : { ...projected, channelRequests: source.channelRequests };
  if (source.welcome === undefined) return requests;
  if (source.welcome !== true) throw new Error("Invalid queue welcome flag.");
  return { ...requests, welcome: true };
}

export function withQueueEventWelcome<T>(projected: T, source: unknown): T {
  if (!isDynamicRecord(projected) || projected.type !== "queue-changed" || !isDynamicRecord(source)) return projected;
  if (projected.snapshot === undefined) return projected;
  return { ...projected, snapshot: withQueueWelcome(projected.snapshot, source.snapshot) };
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
