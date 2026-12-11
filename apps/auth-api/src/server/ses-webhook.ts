import { Effect, Option, Schema } from "effect";
import { eventTime, type MailDeliveryKind, recordMailDelivery } from "./mail-delivery-record";
import type { MailAddressHash, MailSuppressionReason } from "./mail-guard";

const MESSAGE_TOLERANCE_MS = 60 * 60_000;
const FUTURE_TOLERANCE_MS = 5 * 60_000;
const MAX_MESSAGE_ID_LENGTH = 128;
const MAX_CERTIFICATE_LENGTH = 16 * 1024;
const OUTBOUND_TIMEOUT_MS = 10_000;
const SIGNING_KEY_CACHE_LIMIT = 8;
const SIGNATURE_VERSION = "2";
const DER_SEQUENCE = 0x30;
const DER_EXPLICIT_VERSION = 0xa0;
const CERTIFICATE_HEADER = "-----BEGIN CERTIFICATE-----";
const CERTIFICATE_FOOTER = "-----END CERTIFICATE-----";

export class SesWebhookError extends Schema.TaggedError<SesWebhookError>()("SesWebhookError", {
  status: Schema.Number,
  code: Schema.String,
  message: Schema.String,
}) {}

const invalidEvent = () =>
  new SesWebhookError({ status: 400, code: "invalid_event", message: "The event is invalid." });
const invalidSignature = () =>
  new SesWebhookError({ status: 401, code: "invalid_signature", message: "The SNS signature is invalid." });
const unknownTopic = () =>
  new SesWebhookError({ status: 403, code: "unknown_topic", message: "The SNS topic is not accepted." });
const unavailable = (code: string) => new SesWebhookError({ status: 503, code, message: "Try the event again later." });

const SnsEnvelope = Schema.Struct({
  Type: Schema.Literals(["Notification", "SubscriptionConfirmation", "UnsubscribeConfirmation"]),
  MessageId: Schema.String,
  TopicArn: Schema.String,
  Message: Schema.String,
  Timestamp: Schema.String,
  SignatureVersion: Schema.String,
  Signature: Schema.String,
  SigningCertURL: Schema.String,
  Subject: Schema.optional(Schema.String),
  SubscribeURL: Schema.optional(Schema.String),
  Token: Schema.optional(Schema.String),
});
type SnsEnvelope = typeof SnsEnvelope.Type;
const decodeSnsEnvelope = Schema.decodeUnknownOption(Schema.fromJsonString(SnsEnvelope));

const SesRecipient = Schema.Struct({ emailAddress: Schema.String });
const SesEvent = Schema.Struct({
  eventType: Schema.optional(Schema.String),
  notificationType: Schema.optional(Schema.String),
  mail: Schema.optional(Schema.Struct({ timestamp: Schema.optional(Schema.String) })),
  bounce: Schema.optional(
    Schema.Struct({
      bounceType: Schema.optional(Schema.String),
      timestamp: Schema.optional(Schema.String),
      bouncedRecipients: Schema.optional(Schema.Array(SesRecipient)),
    }),
  ),
  complaint: Schema.optional(
    Schema.Struct({
      timestamp: Schema.optional(Schema.String),
      complainedRecipients: Schema.optional(Schema.Array(SesRecipient)),
    }),
  ),
});
type SesEvent = typeof SesEvent.Type;
const decodeSesEvent = Schema.decodeUnknownOption(Schema.fromJsonString(SesEvent));

export interface SesWebhookDependencies {
  readonly database: D1Database;
  readonly topicArn: string;
  readonly addressHash: MailAddressHash;
  readonly now: () => number;
  readonly fetch: (input: string, init?: RequestInit) => Promise<Response>;
}

type SesWebhookOutcome = "recorded" | "ignored" | "subscribed";

export const handleSesWebhook = Effect.fn("SesWebhook.handle")(function* (
  dependencies: SesWebhookDependencies,
  payload: string,
) {
  const region = topicRegion(dependencies.topicArn);
  if (region === null) return yield* unavailable("webhook_unavailable");
  const decoded = decodeSnsEnvelope(payload);
  if (Option.isNone(decoded)) return yield* invalidEvent();
  const envelope = decoded.value;
  if (envelope.TopicArn !== dependencies.topicArn) return yield* unknownTopic();
  if (!envelope.MessageId || envelope.MessageId.length > MAX_MESSAGE_ID_LENGTH) return yield* invalidEvent();
  const now = dependencies.now();
  const sentAt = Date.parse(envelope.Timestamp);
  if (!Number.isFinite(sentAt) || sentAt < now - MESSAGE_TOLERANCE_MS || sentAt > now + FUTURE_TOLERANCE_MS) {
    return yield* invalidSignature();
  }
  yield* verifySnsSignature(dependencies.fetch, envelope, region);

  if (envelope.Type === "UnsubscribeConfirmation") return "ignored" satisfies SesWebhookOutcome;
  if (envelope.Type === "SubscriptionConfirmation") {
    yield* confirmSubscription(dependencies.fetch, envelope, region, dependencies.topicArn);
    return "subscribed" satisfies SesWebhookOutcome;
  }

  const event = decodeSesEvent(envelope.Message);
  if (Option.isNone(event)) return yield* invalidEvent();
  const delivery = deliveryOf(event.value);
  if (delivery === null) return "ignored" satisfies SesWebhookOutcome;
  yield* recordMailDelivery(dependencies.database, dependencies.addressHash, {
    eventId: `sns_${envelope.MessageId}`,
    kind: delivery.kind,
    reason: delivery.reason,
    recipients: delivery.recipients,
    occurredAt: eventTime(delivery.occurredAt, now),
    now,
  }).pipe(Effect.mapError(() => unavailable("store_unavailable")));
  return "recorded" satisfies SesWebhookOutcome;
});

interface SesDelivery {
  readonly kind: MailDeliveryKind;
  readonly reason: MailSuppressionReason | null;
  readonly recipients: readonly string[];
  readonly occurredAt: string | undefined;
}

function deliveryOf(event: SesEvent): SesDelivery | null {
  const type = event.eventType ?? event.notificationType;
  if (type === "Send") {
    return { kind: "sent", reason: null, recipients: [], occurredAt: event.mail?.timestamp };
  }
  if (type === "Bounce" && event.bounce?.bounceType === "Permanent") {
    return {
      kind: "bounced",
      reason: "bounce",
      recipients: addressesOf(event.bounce.bouncedRecipients),
      occurredAt: event.bounce.timestamp,
    };
  }
  if (type === "Complaint") {
    return {
      kind: "complained",
      reason: "complaint",
      recipients: addressesOf(event.complaint?.complainedRecipients),
      occurredAt: event.complaint?.timestamp,
    };
  }
  return null;
}

function addressesOf(recipients: readonly { readonly emailAddress: string }[] | undefined): readonly string[] {
  return (recipients ?? []).map((recipient) => recipient.emailAddress);
}

function topicRegion(topicArn: string): string | null {
  const match = /^arn:aws:sns:([a-z0-9-]+):\d{12}:[A-Za-z0-9_-]{1,256}$/u.exec(topicArn);
  return match?.[1] ?? null;
}

function snsServiceUrl(value: string, region: string): URL | null {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  const trusted =
    url.protocol === "https:" &&
    url.hostname === `sns.${region}.amazonaws.com` &&
    url.port === "" &&
    url.username === "" &&
    url.password === "";
  return trusted ? url : null;
}

function signedText(envelope: SnsEnvelope): string | null {
  const fields: [string, string | undefined][] =
    envelope.Type === "Notification"
      ? [
          ["Message", envelope.Message],
          ["MessageId", envelope.MessageId],
          ["Subject", envelope.Subject],
          ["Timestamp", envelope.Timestamp],
          ["TopicArn", envelope.TopicArn],
          ["Type", envelope.Type],
        ]
      : [
          ["Message", envelope.Message],
          ["MessageId", envelope.MessageId],
          ["SubscribeURL", envelope.SubscribeURL],
          ["Timestamp", envelope.Timestamp],
          ["Token", envelope.Token],
          ["TopicArn", envelope.TopicArn],
          ["Type", envelope.Type],
        ];
  if (envelope.Type !== "Notification" && (!envelope.SubscribeURL || !envelope.Token)) return null;
  return fields
    .filter((field): field is [string, string] => field[1] !== undefined)
    .map(([name, value]) => `${name}\n${value}\n`)
    .join("");
}

const verifySnsSignature = Effect.fn("SesWebhook.verifySnsSignature")(function* (
  fetch: SesWebhookDependencies["fetch"],
  envelope: SnsEnvelope,
  region: string,
) {
  if (envelope.SignatureVersion !== SIGNATURE_VERSION) return yield* invalidSignature();
  const certificateUrl = snsServiceUrl(envelope.SigningCertURL, region);
  if (!certificateUrl?.pathname.endsWith(".pem") || certificateUrl.search !== "") {
    return yield* invalidSignature();
  }
  const text = signedText(envelope);
  const signature = base64Bytes(envelope.Signature);
  if (text === null || signature === null) return yield* invalidSignature();
  const key = yield* signingKey(fetch, certificateUrl.href);
  const verified = yield* Effect.tryPromise({
    try: () => crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, new TextEncoder().encode(text)),
    catch: invalidSignature,
  });
  if (!verified) return yield* invalidSignature();
});

const signingKeys = new Map<string, CryptoKey>();

const signingKey = Effect.fn("SesWebhook.signingKey")(function* (
  fetch: SesWebhookDependencies["fetch"],
  certificateUrl: string,
) {
  const cached = signingKeys.get(certificateUrl);
  if (cached) return cached;
  const pem = yield* Effect.tryPromise({
    try: async () => {
      const response = await fetch(certificateUrl, { signal: AbortSignal.timeout(OUTBOUND_TIMEOUT_MS) });
      if (!response.ok) throw new Error(`certificate ${response.status}`);
      return response.text();
    },
    catch: () => unavailable("certificate_unavailable"),
  });
  const publicKeyInfo = pem.length <= MAX_CERTIFICATE_LENGTH ? subjectPublicKeyInfo(pem) : null;
  if (publicKeyInfo === null) return yield* invalidSignature();
  const key = yield* Effect.tryPromise({
    try: () =>
      crypto.subtle.importKey("spki", publicKeyInfo, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]),
    catch: invalidSignature,
  });
  if (signingKeys.size >= SIGNING_KEY_CACHE_LIMIT) signingKeys.clear();
  signingKeys.set(certificateUrl, key);
  return key;
});

const confirmSubscription = Effect.fn("SesWebhook.confirmSubscription")(function* (
  fetch: SesWebhookDependencies["fetch"],
  envelope: SnsEnvelope,
  region: string,
  topicArn: string,
) {
  const url = snsServiceUrl(envelope.SubscribeURL ?? "", region);
  const confirmsTopic =
    url !== null &&
    url.searchParams.get("Action") === "ConfirmSubscription" &&
    url.searchParams.get("TopicArn") === topicArn;
  if (!url || !confirmsTopic) return yield* invalidEvent();
  yield* Effect.tryPromise({
    try: async () => {
      const response = await fetch(url.href, { signal: AbortSignal.timeout(OUTBOUND_TIMEOUT_MS) });
      await response.body?.cancel();
      if (!response.ok) throw new Error(`subscribe ${response.status}`);
    },
    catch: () => unavailable("subscription_unavailable"),
  });
});

function base64Bytes(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}

interface DerNode {
  readonly tag: number;
  readonly start: number;
  readonly contentStart: number;
  readonly end: number;
}

function readDerNode(bytes: Uint8Array, offset: number, limit: number): DerNode | null {
  const tag = bytes[offset];
  const lengthByte = bytes[offset + 1];
  if (tag === undefined || lengthByte === undefined || offset + 2 > limit) return null;
  let contentStart = offset + 2;
  let length = lengthByte;
  if (lengthByte & 0x80) {
    const lengthBytes = lengthByte & 0x7f;
    if (lengthBytes === 0 || lengthBytes > 4 || contentStart + lengthBytes > limit) return null;
    length = 0;
    for (const byte of bytes.subarray(contentStart, contentStart + lengthBytes)) length = length * 256 + byte;
    contentStart += lengthBytes;
  }
  const end = contentStart + length;
  return end <= limit ? { tag, start: offset, contentStart, end } : null;
}

function derChildren(bytes: Uint8Array, parent: DerNode): DerNode[] | null {
  const children: DerNode[] = [];
  let offset = parent.contentStart;
  while (offset < parent.end) {
    const child = readDerNode(bytes, offset, parent.end);
    if (child === null) return null;
    children.push(child);
    offset = child.end;
  }
  return children;
}

function subjectPublicKeyInfo(pem: string): Uint8Array<ArrayBuffer> | null {
  const start = pem.indexOf(CERTIFICATE_HEADER);
  const end = pem.indexOf(CERTIFICATE_FOOTER);
  if (start < 0 || end <= start) return null;
  const certificate = base64Bytes(pem.slice(start + CERTIFICATE_HEADER.length, end).replace(/\s/gu, ""));
  if (certificate === null) return null;
  const root = readDerNode(certificate, 0, certificate.length);
  if (root?.tag !== DER_SEQUENCE) return null;
  const toBeSigned = derChildren(certificate, root)?.[0];
  if (toBeSigned?.tag !== DER_SEQUENCE) return null;
  const fields = derChildren(certificate, toBeSigned);
  const publicKeyIndex = fields?.[0]?.tag === DER_EXPLICIT_VERSION ? 6 : 5;
  const publicKey = fields?.[publicKeyIndex];
  if (publicKey?.tag !== DER_SEQUENCE) return null;
  return certificate.slice(publicKey.start, publicKey.end);
}
