import {
  type AdminDecoder,
  adminRoute,
  boolean,
  count,
  fields,
  identifier,
  list,
  type OptionalRouteCodec,
  string,
} from "./admin-wire";

export const INSTANCE_TRANSFER_LARGE_CAPABILITY = "instance-transfer-large-v1";

export const INSTANCE_TRANSFER_LARGE_ROUTES = {
  uploadBegin: "/v1/instance-transfer-large/upload/begin",
  exportBegin: "/v1/instance-transfer-large/export/begin",
} as const;

export const INSTANCE_TRANSFER_LARGE_PARTS = 8192;

const sha256: AdminDecoder = (value) => {
  if (typeof value !== "string" || !/^[0-9a-f]{64}$/u.test(value)) throw new Error("Invalid admin digest.");
  return value;
};

export const INSTANCE_TRANSFER_LARGE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    INSTANCE_TRANSFER_LARGE_ROUTES.uploadBegin,
    adminRoute(
      fields({ size: count, sha256 }),
      fields({ uploadId: identifier, chunkBytes: count, received: list(count, INSTANCE_TRANSFER_LARGE_PARTS) }),
    ),
  ],
  [
    INSTANCE_TRANSFER_LARGE_ROUTES.exportBegin,
    adminRoute(
      fields({
        agentIds: list(identifier, 500),
        includeFiles: boolean,
        includeSettings: boolean,
        includeHistory: boolean,
        includeChannelMessages: boolean,
        includeServerPreferences: boolean,
      }),
      fields({
        exportId: identifier,
        size: count,
        sha256,
        chunkBytes: count,
        chunks: list(sha256, INSTANCE_TRANSFER_LARGE_PARTS),
        warnings: list(string(500), 200),
      }),
    ),
  ],
]);
