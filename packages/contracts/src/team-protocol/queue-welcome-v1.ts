import { isDynamicRecord } from "../runtime-values";

export const QUEUE_WELCOME_CAPABILITY = "queue-welcome-v1";

export function withQueueWelcome<T>(projected: T, source: unknown): T {
  if (!isDynamicRecord(projected) || !Array.isArray(projected.deliveries)) return projected;
  if (!isDynamicRecord(source) || source.welcome === undefined) return projected;
  if (source.welcome !== true) throw new Error("Invalid queue welcome flag.");
  return { ...projected, welcome: true };
}

export function withQueueEventWelcome<T>(projected: T, source: unknown): T {
  if (!isDynamicRecord(projected) || projected.type !== "queue-changed" || !isDynamicRecord(source)) return projected;
  if (projected.snapshot === undefined) return projected;
  return { ...projected, snapshot: withQueueWelcome(projected.snapshot, source.snapshot) };
}
