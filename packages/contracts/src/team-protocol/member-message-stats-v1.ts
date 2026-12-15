import type { SentMessageStats } from "../ipc-app-auth";
import { isDynamicRecord, isNumber, isString } from "../runtime-values";
import { adminRoute, count, empty, fields, nullable, type OptionalRouteCodec, string } from "./admin-wire";

export const MEMBER_MESSAGE_STATS_CAPABILITY = "member-message-stats-v1";
export const MEMBER_MESSAGE_STATS_ROUTE = "/v1/me/message-stats";

export const MEMBER_MESSAGE_STATS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [MEMBER_MESSAGE_STATS_ROUTE, adminRoute(empty, fields({ firstSentAt: nullable(string(160)), sentCount: count }))],
]);

export function decodeMemberMessageStats(value: unknown): SentMessageStats {
  if (
    !isDynamicRecord(value) ||
    !isNumber(value.sentCount) ||
    !Number.isSafeInteger(value.sentCount) ||
    value.sentCount < 0 ||
    (value.sentCount === 0
      ? value.firstSentAt !== null
      : !isString(value.firstSentAt) || !Number.isFinite(Date.parse(value.firstSentAt)))
  )
    throw new Error("Invalid member message statistics.");
  return { firstSentAt: isString(value.firstSentAt) ? value.firstSentAt : null, sentCount: value.sentCount };
}
