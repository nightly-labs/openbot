import {
  type AdminDecoder,
  adminRoute,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
} from "./admin-wire";

export const CONTEXT_COMPACTION_SIZES_CAPABILITY = "context-compaction-sizes-v1";

export const CONTEXT_COMPACTION_SIZES_ROUTES = {
  settings: "/v1/admin/host/context-compaction-sizes",
  update: "/v1/admin/host/context-compaction-sizes/update",
} as const;

const tokens: AdminDecoder = (value) => {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 100_000 || value > 1_000_000)
    throw new Error("Invalid context compaction size.");
  return value;
};

const size = fields({ provider: identifier, tokens: nullable(tokens) });
const snapshot = fields({ sizes: list(size, 64) });

export const CONTEXT_COMPACTION_SIZES_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [CONTEXT_COMPACTION_SIZES_ROUTES.settings, adminRoute(empty, snapshot)],
  [CONTEXT_COMPACTION_SIZES_ROUTES.update, adminRoute(size, snapshot)],
]);
