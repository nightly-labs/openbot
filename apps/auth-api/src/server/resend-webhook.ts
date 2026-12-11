import { Effect, Option, Schema } from "effect";
import { constantTimeEqual } from "./crypto";
import { eventTime, type MailDeliveryKind, recordMailDelivery } from "./mail-delivery-record";
import type { MailAddressHash, MailSuppressionReason } from "./mail-guard";

const SIGNATURE_TOLERANCE_SECONDS = 5 * 60;
const SECRET_PREFIX = "whsec_";
const MAX_EVENT_ID_LENGTH = 128;

export class ResendWebhookError extends Schema.TaggedError<ResendWebhookError>()("ResendWebhookError", {
  status: Schema.Number,
  code: Schema.String,
  message: Schema.String,
}) {}

const invalidSignature = () =>
  new ResendWebhookError({ status: 401, code: "invalid_signature", message: "The webhook signature is invalid." });

const ResendEvent = Schema.Struct({
  type: Schema.String,
  created_at: Schema.optional(Schema.String),
  data: Schema.Struct({
    to: Schema.optional(Schema.Union([Schema.String, Schema.Array(Schema.String)])),
    bounce: Schema.optional(Schema.Struct({ type: Schema.optional(Schema.String) })),
  }),
});
const decodeResendEvent = Schema.decodeUnknownOption(Schema.fromJsonString(ResendEvent));

export interface ResendWebhookHeaders {
  readonly id: string | null;
  readonly timestamp: string | null;
  readonly signature: string | null;
}

export interface ResendWebhookDependencies {
  readonly database: D1Database;
  readonly secret: string;
  readonly addressHash: MailAddressHash;
  readonly now: () => number;
}

type ResendWebhookOutcome = "recorded" | "ignored";

export const handleResendWebhook = Effect.fn("ResendWebhook.handle")(function* (
  dependencies: ResendWebhookDependencies,
  headers: ResendWebhookHeaders,
  payload: string,
) {
  const now = dependencies.now();
  const eventId = yield* verifySignature(dependencies.secret, headers, payload, now);
  const event = decodeResendEvent(payload);
  if (Option.isNone(event)) {
    return yield* new ResendWebhookError({ status: 400, code: "invalid_event", message: "The event is invalid." });
  }
  const kind = deliveryKind(event.value.type);
  if (kind === null) return "ignored" satisfies ResendWebhookOutcome;
  const reason = suppressionReason(event.value.type, event.value.data.bounce?.type);
  yield* recordMailDelivery(dependencies.database, dependencies.addressHash, {
    eventId,
    kind,
    reason,
    recipients: recipientsOf(event.value.data.to),
    occurredAt: eventTime(event.value.created_at, now),
    now,
  }).pipe(Effect.mapError(storeFailure));
  return "recorded" satisfies ResendWebhookOutcome;
});

function storeFailure() {
  return new ResendWebhookError({ status: 503, code: "store_unavailable", message: "Try the event again later." });
}

const verifySignature = Effect.fn("ResendWebhook.verifySignature")(function* (
  secret: string,
  headers: ResendWebhookHeaders,
  payload: string,
  now: number,
) {
  const { id, timestamp, signature } = headers;
  if (!id || id.length > MAX_EVENT_ID_LENGTH || !timestamp || !signature) return yield* invalidSignature();
  const sentAt = Number(timestamp);
  if (!Number.isSafeInteger(sentAt) || Math.abs(now / 1_000 - sentAt) > SIGNATURE_TOLERANCE_SECONDS) {
    return yield* invalidSignature();
  }
  const keyBytes = secretBytes(secret);
  if (!keyBytes) return yield* invalidSignature();
  const expected = yield* Effect.tryPromise({
    try: async () => {
      const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${payload}`));
      return new Uint8Array(signed);
    },
    catch: invalidSignature,
  });
  const matches = signature
    .split(" ")
    .filter((entry) => entry.startsWith("v1,"))
    .some((entry) => {
      const candidate = base64Bytes(entry.slice(3));
      return candidate !== null && constantTimeEqual(candidate, expected);
    });
  if (!matches) return yield* invalidSignature();
  return id;
});

function secretBytes(secret: string): Uint8Array<ArrayBuffer> | null {
  const value = secret.trim();
  return base64Bytes(value.startsWith(SECRET_PREFIX) ? value.slice(SECRET_PREFIX.length) : value);
}

function base64Bytes(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}

function deliveryKind(type: string): MailDeliveryKind | null {
  if (type === "email.sent") return "sent";
  if (type === "email.bounced") return "bounced";
  if (type === "email.complained") return "complained";
  return null;
}

function suppressionReason(type: string, bounceType: string | undefined): MailSuppressionReason | null {
  if (type === "email.complained") return "complaint";
  if (type === "email.bounced" && bounceType === "Permanent") return "bounce";
  return null;
}

function recipientsOf(to: string | readonly string[] | undefined): readonly string[] {
  return typeof to === "string" ? [to] : (to ?? []);
}
