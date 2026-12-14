import { isDynamicRecord } from "../runtime-values";
import { teamRoutePathname } from "./route-pathname";
import { STORAGE_ROUTES, storageResponse } from "./storage-v1";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const STORAGE_SHARED_CAPABILITY = "storage-shared-v1";

const SHARED_CATEGORY = "shared";

function isSharedRow(row: unknown): boolean {
  return isDynamicRecord(row) && row.category === SHARED_CATEGORY;
}

function sharedRow(value: unknown): TeamProtocolV2Json {
  if (!isDynamicRecord(value)) throw new Error("Invalid storage shared folder.");
  const { bytes, removable } = value;
  if (typeof bytes !== "number" || !Number.isSafeInteger(bytes) || bytes < 0 || removable !== false)
    throw new Error("Invalid storage shared folder.");
  return { category: SHARED_CATEGORY, bytes, removable };
}

export function storageResponseWithShared(
  path: string,
  status: number,
  value: unknown,
  shared: boolean,
): TeamProtocolV2Json {
  if (
    status >= 400 ||
    teamRoutePathname(path) !== STORAGE_ROUTES.usage ||
    !isDynamicRecord(value) ||
    !Array.isArray(value.breakdown)
  )
    return storageResponse(path, status, value);
  const rows: readonly unknown[] = value.breakdown;
  const sharedSource = rows.find(isSharedRow);
  const projected = storageResponse(path, status, { ...value, breakdown: rows.filter((row) => !isSharedRow(row)) });
  if (!shared || sharedSource === undefined || !isDynamicRecord(projected) || !Array.isArray(projected.breakdown))
    return projected;
  return { ...projected, breakdown: [...projected.breakdown, sharedRow(sharedSource)] };
}
