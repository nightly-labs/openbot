import { QUEUE_REQUEST_OUTCOMES, type QueueRequestOutcome } from "../ipc-queue";
import { isDynamicRecord, isOneOf, isString } from "../runtime-values";
import type { TeamProtocolV8BaseJsonValue } from "./v8-base";

export const QUEUE_REQUEST_OUTCOME_CAPABILITY = "queue-request-outcome-v1";

export function withQueueRequestOutcomes(
  projected: TeamProtocolV8BaseJsonValue,
  source: unknown,
): TeamProtocolV8BaseJsonValue {
  if (!isDynamicRecord(projected) || !Array.isArray(projected.deliveries)) return projected;
  if (!isDynamicRecord(source) || !Array.isArray(source.deliveries)) return projected;
  const outcomes = new Map<string, QueueRequestOutcome>();
  for (const delivery of source.deliveries) {
    if (!isDynamicRecord(delivery) || !isString(delivery.id)) continue;
    if (isOneOf(QUEUE_REQUEST_OUTCOMES, delivery.requestOutcome)) outcomes.set(delivery.id, delivery.requestOutcome);
  }
  if (outcomes.size === 0) return projected;
  return {
    ...projected,
    deliveries: projected.deliveries.map((delivery) => {
      const outcome = isDynamicRecord(delivery) && isString(delivery.id) ? outcomes.get(delivery.id) : undefined;
      return outcome && isDynamicRecord(delivery) ? { ...delivery, requestOutcome: outcome } : delivery;
    }),
  };
}
