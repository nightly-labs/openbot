import type { BackgroundCompactionSetting } from "../ipc-background-compaction";
import { isBoolean, isDynamicRecord } from "../runtime-values";
import { adminRoute, boolean, empty, fields, type OptionalRouteCodec } from "./admin-wire";

export const BACKGROUND_COMPACTION_CAPABILITY = "background-compaction-v1";

export const BACKGROUND_COMPACTION_ROUTES = {
  settings: "/v1/admin/host/background-compaction",
  update: "/v1/admin/host/background-compaction/update",
} as const;

const snapshot = fields({ enabled: boolean });

export const BACKGROUND_COMPACTION_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [BACKGROUND_COMPACTION_ROUTES.settings, adminRoute(empty, snapshot)],
  [BACKGROUND_COMPACTION_ROUTES.update, adminRoute(snapshot, snapshot)],
]);

export function decodeBackgroundCompactionResponse(value: unknown): BackgroundCompactionSetting {
  if (!isDynamicRecord(value) || !isBoolean(value.enabled)) throw new Error("Invalid background compaction setting.");
  return { enabled: value.enabled };
}
