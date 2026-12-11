import { Effect, Schema } from "effect";
import { type MailAddressHash, type MailSuppressionReason, SUPPRESS_SQL } from "./mail-guard";

const MAX_RECIPIENTS = 50;

export const RECORD_DELIVERY_EVENT_SQL = `INSERT INTO mail_delivery_events(event_id, kind, occurred_at) VALUES (?1, ?2, ?3)
  ON CONFLICT(event_id) DO NOTHING`;

export type MailDeliveryKind = "sent" | "bounced" | "complained";

export class MailDeliveryStoreError extends Schema.TaggedError<MailDeliveryStoreError>()(
  "MailDeliveryStoreError",
  {},
) {}

export interface MailDeliveryRecord {
  readonly eventId: string;
  readonly kind: MailDeliveryKind;
  readonly reason: MailSuppressionReason | null;
  readonly recipients: readonly string[];
  readonly occurredAt: number;
  readonly now: number;
}

export const recordMailDelivery = Effect.fn("MailDelivery.record")(function* (
  database: D1Database,
  addressHash: MailAddressHash,
  record: MailDeliveryRecord,
) {
  const recipients = record.reason === null ? [] : uniqueAddresses(record.recipients);
  const hashes = yield* Effect.forEach(recipients, (email) => addressHash(email)).pipe(
    Effect.mapError(() => new MailDeliveryStoreError({})),
  );
  yield* Effect.tryPromise({
    try: () =>
      database.batch([
        ...hashes.map((hash) => database.prepare(SUPPRESS_SQL).bind(hash, record.reason, record.now, record.eventId)),
        database.prepare(RECORD_DELIVERY_EVENT_SQL).bind(record.eventId, record.kind, record.occurredAt),
      ]),
    catch: () => new MailDeliveryStoreError({}),
  });
});

function uniqueAddresses(values: readonly string[]): string[] {
  return [...new Set(values.map(bareAddress).filter((address) => address.includes("@")))].slice(0, MAX_RECIPIENTS);
}

function bareAddress(value: string): string {
  const bracketed = /<([^<>]+)>\s*$/u.exec(value);
  return (bracketed?.[1] ?? value).trim().toLowerCase();
}

export function eventTime(occurredAt: string | undefined, now: number): number {
  const parsed = occurredAt ? Date.parse(occurredAt) : Number.NaN;
  return Number.isFinite(parsed) && parsed <= now ? parsed : now;
}
