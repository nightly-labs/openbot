import {
  LIVE_ACTIVITY_SEALED_LIMIT,
  LIVE_ACTIVITY_TOKEN_PATTERN,
  type LiveActivityRelayPush,
} from "@openbot/contracts/live-activity-relay";
import {
  NOTIFICATION_FALLBACK_BODY_LIMIT,
  NOTIFICATION_SEALED_LIMIT,
  NOTIFICATION_SOUND_FILES,
  NOTIFICATION_SOUNDS,
  NOTIFICATION_TOKEN_PATTERN,
  type NotificationRelayPush,
  type NotificationSound,
} from "@openbot/contracts/notification-relay";
import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { WATCH_WIDGET_PUSH_TOKEN_PATTERN } from "@openbot/contracts/watch-protocol";
import { Effect, Schema } from "effect";
import {
  APNS_PROVIDER_TOKEN_RENEW_SECONDS,
  type ApnsProviderTokenSource,
  type ApnsProviderTokenValue,
} from "./apns-provider-token";

export interface ApnsConfig {
  topic: string;
  origin?: string;
}

export type ApnsRelayResult = "sent" | "gone" | "rejected" | "unavailable";

export interface WidgetRelayPush {
  token: string;
  environment: "production" | "development";
}

function watchWidgetPushTopic(appTopic: string): string {
  return `${appTopic}.watchkitapp.push-type.widgets`;
}

const ACTIVITY_NAME = "AgentActivity";
const NOTIFICATION_TITLE = "OpenBot";
const ACTIVITY_ALERT = { title: NOTIFICATION_TITLE, body: NOTIFICATION_TITLE };
const NOTIFICATION_LIFETIME_SECONDS = 24 * 60 * 60;
const LIVE_ACTIVITY_END_LIFETIME_SECONDS = 60 * 60;
const REQUEST_TIMEOUT_MS = 5_000;
const APNS_PAYLOAD_BYTE_LIMIT = 4_096;
const WIDGET_PUSH_LIFETIME_SECONDS = 60 * 60;
const WIDGET_PUSH_PAYLOAD = { aps: { "content-changed": true } };
const APNS_REASON_PATTERN = /^[A-Za-z]{1,64}$/u;
const GONE_REASONS = new Set(["BadDeviceToken", "DeviceTokenNotForTopic", "ExpiredToken", "Unregistered"]);
const PROVIDER_TOKEN_REASONS = new Set(["ExpiredProviderToken", "InvalidProviderToken"]);
const PROVIDER_TOKEN_UNAVAILABLE = "providerToken";

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

class ApnsProviderError extends Schema.TaggedError<ApnsProviderError>()("ApnsProviderError", {}) {}

class ApnsRequestError extends Schema.TaggedError<ApnsRequestError>()("ApnsRequestError", {
  cause: Schema.Literals(["timeout", "network"]),
}) {}

const ApnsReasonBody = Schema.Struct({ reason: Schema.String });

function requestFailure(cause: unknown): ApnsRequestError {
  const timeout = cause instanceof Error && cause.name === "TimeoutError";
  return new ApnsRequestError({ cause: timeout ? "timeout" : "network" });
}

interface ApnsFailure {
  readonly pushType: string;
  readonly result: Exclude<ApnsRelayResult, "sent">;
  readonly status: number | null;
  readonly reason: string;
  readonly tokenAgeSeconds: number | null;
}

function logApnsFailure(failure: ApnsFailure): void {
  console.warn("APNs push failed.", failure);
}

export class ApnsRelaySender {
  readonly #config: ApnsConfig;
  readonly #tokens: ApnsProviderTokenSource;
  readonly #fetch: Fetch;
  readonly #now: () => number;
  #token: ApnsProviderTokenValue | null = null;

  constructor(config: ApnsConfig, tokens: ApnsProviderTokenSource, fetch: Fetch, now: () => number = Date.now) {
    this.#config = config;
    this.#tokens = tokens;
    this.#fetch = fetch;
    this.#now = now;
  }

  readonly send = Effect.fn("ApnsRelaySender.send")(function* (
    this: ApnsRelaySender,
    push: LiveActivityRelayPush,
  ): Effect.fn.Return<ApnsRelayResult> {
    return yield* this.#deliver(
      push,
      {
        "apns-push-type": "liveactivity",
        "apns-topic": `${this.#config.topic}.push-type.liveactivity`,
        "apns-priority": String(push.priority),
        "apns-expiration": String(push.staleAt ?? push.timestamp + LIVE_ACTIVITY_END_LIFETIME_SECONDS),
      },
      liveActivityPayload(push),
    );
  }).bind(this);

  readonly sendNotification = Effect.fn("ApnsRelaySender.sendNotification")(function* (
    this: ApnsRelaySender,
    push: NotificationRelayPush,
  ): Effect.fn.Return<ApnsRelayResult> {
    return yield* this.#deliver(
      push,
      {
        "apns-push-type": "alert",
        "apns-topic": this.#config.topic,
        "apns-priority": "10",
        "apns-expiration": String(push.timestamp + NOTIFICATION_LIFETIME_SECONDS),
      },
      notificationPayload(push),
    );
  }).bind(this);

  readonly sendWidgetPush = Effect.fn("ApnsRelaySender.sendWidgetPush")(function* (
    this: ApnsRelaySender,
    push: WidgetRelayPush,
  ): Effect.fn.Return<ApnsRelayResult> {
    return yield* this.#deliver(
      push,
      {
        "apns-push-type": "widgets",
        "apns-topic": watchWidgetPushTopic(this.#config.topic),
        "apns-priority": "5",
        "apns-expiration": String(Math.floor(this.#now() / 1000) + WIDGET_PUSH_LIFETIME_SECONDS),
      },
      WIDGET_PUSH_PAYLOAD,
    );
  }).bind(this);

  readonly #deliver = Effect.fn("ApnsRelaySender.deliver")(function* (
    this: ApnsRelaySender,
    device: { token: string; environment: "production" | "development" },
    headers: Record<string, string>,
    payload: unknown,
  ): Effect.fn.Return<ApnsRelayResult> {
    const sandbox = device.environment === "development";
    const url = this.#config.origin
      ? `${this.#config.origin}/${sandbox ? "sandbox" : "production"}/3/device/${device.token}`
      : `https://${sandbox ? "api.sandbox.push.apple.com" : "api.push.apple.com"}/3/device/${device.token}`;
    const token = yield* this.#providerToken();
    const tokenAgeSeconds = token ? this.#seconds() - token.issuedAt : null;
    const failed = (result: ApnsFailure["result"], status: number | null, reason: string) => {
      logApnsFailure({ pushType: headers["apns-push-type"] ?? "", result, status, reason, tokenAgeSeconds });
      return result;
    };
    if (!token) return failed("unavailable", null, PROVIDER_TOKEN_UNAVAILABLE);
    const response = yield* Effect.tryPromise({
      try: (signal) =>
        this.#fetch(url, {
          method: "POST",
          headers: { authorization: `bearer ${token.value}`, ...headers, "content-type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
        }),
      catch: requestFailure,
    }).pipe(Effect.catch((error) => Effect.succeed(error)));
    if (response instanceof ApnsRequestError) return failed("unavailable", null, response.cause);
    if (response.ok) return "sent";
    if (response.status === 410) return "gone";
    const reason = yield* Effect.tryPromise({
      try: () => response.json(),
      catch: () => new ApnsProviderError({}),
    }).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(ApnsReasonBody)),
      Effect.map((value) => (APNS_REASON_PATTERN.test(value.reason) ? value.reason : "other")),
      Effect.catch(() => Effect.succeed("")),
    );
    if (response.status === 429 || response.status >= 500) return failed("unavailable", response.status, reason);
    if (PROVIDER_TOKEN_REASONS.has(reason)) yield* this.#replaceRejectedToken(token);
    if (GONE_REASONS.has(reason)) return "gone";
    return failed("rejected", response.status, reason);
  });

  readonly #providerToken = Effect.fn("ApnsRelaySender.providerToken")(function* (this: ApnsRelaySender) {
    const cached = this.#token;
    if (cached && this.#seconds() - cached.issuedAt < APNS_PROVIDER_TOKEN_RENEW_SECONDS) return cached;
    return yield* this.#readToken(null);
  });

  readonly #replaceRejectedToken = Effect.fn("ApnsRelaySender.replaceRejectedToken")(function* (
    this: ApnsRelaySender,
    rejected: ApnsProviderTokenValue,
  ) {
    if (this.#token && this.#token.issuedAt !== rejected.issuedAt) return;
    this.#token = null;
    yield* this.#readToken(rejected.issuedAt);
  });

  readonly #readToken = Effect.fn("ApnsRelaySender.readToken")(function* (
    this: ApnsRelaySender,
    rejectedIssuedAt: number | null,
  ) {
    const token = yield* this.#tokens.read(rejectedIssuedAt);
    if (token && (!this.#token || token.issuedAt >= this.#token.issuedAt)) this.#token = token;
    return token;
  });

  #seconds(): number {
    return Math.floor(this.#now() / 1000);
  }
}

function liveActivityPayload(push: LiveActivityRelayPush) {
  return {
    aps: {
      timestamp: push.timestamp,
      event: push.event,
      "content-state": { name: ACTIVITY_NAME, props: JSON.stringify({ sealed: push.sealed ?? "" }) },
      ...(push.staleAt === null ? {} : { "stale-date": push.staleAt }),
      ...(push.event === "end" ? { "dismissal-date": push.timestamp } : {}),
      ...(push.alert ? { alert: { ...ACTIVITY_ALERT, ...soundField(push.alert.sound) } } : {}),
    },
  };
}

function soundField(sound: NotificationSound | null) {
  if (sound === null) return {};
  return { sound: sound === "default" ? sound : NOTIFICATION_SOUND_FILES[sound] };
}

function notificationPayload(push: NotificationRelayPush) {
  const payload = (alert: { title: string; body?: string }) => ({
    aps: { alert, "mutable-content": 1, ...soundField(push.sound) },
    sealed: push.sealed,
  });
  const titleOnly = payload({ title: NOTIFICATION_TITLE });
  if (push.fallbackBody === undefined) return titleOnly;
  const withBody = payload({ title: NOTIFICATION_TITLE, body: push.fallbackBody });
  return payloadBytes(withBody) <= APNS_PAYLOAD_BYTE_LIMIT ? withBody : titleOnly;
}

function payloadBytes(payload: unknown): number {
  return new TextEncoder().encode(JSON.stringify(payload)).length;
}

export function readLiveActivityRelayPush(body: DynamicRecord): LiveActivityRelayPush | null {
  const { token, environment, event, sealed, timestamp, staleAt, priority, alert } = body;
  if (!isString(token) || !LIVE_ACTIVITY_TOKEN_PATTERN.test(token)) return null;
  if (environment !== "production" && environment !== "development") return null;
  if (event !== "update" && event !== "end") return null;
  if (event === "update") {
    if (!isString(sealed) || sealed.length > LIVE_ACTIVITY_SEALED_LIMIT || !/^[A-Za-z0-9_-]+$/u.test(sealed)) {
      return null;
    }
  } else if (sealed !== null) return null;
  if (!isSeconds(timestamp) || (staleAt !== null && !isSeconds(staleAt))) return null;
  if (priority !== 5 && priority !== 10) return null;
  let activityAlert: LiveActivityRelayPush["alert"] = null;
  if (alert !== undefined && alert !== null) {
    if (event !== "update" || !isDynamicRecord(alert) || !isSound(alert.sound)) return null;
    activityAlert = { sound: alert.sound };
  }
  return {
    token,
    environment,
    event,
    sealed: event === "update" && isString(sealed) ? sealed : null,
    timestamp,
    staleAt,
    priority,
    alert: activityAlert,
  };
}

export function readWidgetRelayPush(body: DynamicRecord): WidgetRelayPush | null {
  const { token, environment } = body;
  if (!isString(token) || !WATCH_WIDGET_PUSH_TOKEN_PATTERN.test(token)) return null;
  if (environment !== "production" && environment !== "development") return null;
  return { token, environment };
}

export function readNotificationRelayPush(body: DynamicRecord): NotificationRelayPush | null {
  const { token, environment, sessionId, sealed, sound, timestamp, fallbackBody } = body;
  if (!isString(token) || !NOTIFICATION_TOKEN_PATTERN.test(token)) return null;
  if (environment !== "production" && environment !== "development") return null;
  if (!isString(sessionId) || !sessionId || sessionId.length > 128) return null;
  if (!isString(sealed) || !sealed || sealed.length > NOTIFICATION_SEALED_LIMIT || !/^[A-Za-z0-9_-]+$/u.test(sealed)) {
    return null;
  }
  if (!isSound(sound)) return null;
  if (!isSeconds(timestamp)) return null;
  const fallback = readFallbackBody(fallbackBody);
  return {
    token,
    environment,
    sessionId,
    sealed,
    sound,
    timestamp,
    ...(fallback === null ? {} : { fallbackBody: fallback }),
  };
}

function readFallbackBody(value: unknown): string | null {
  if (!isString(value)) return null;
  const text = value.trim();
  return text && text.length <= NOTIFICATION_FALLBACK_BODY_LIMIT ? text : null;
}

function isSound(value: unknown): value is NotificationSound | null {
  return value === null || NOTIFICATION_SOUNDS.some((sound) => sound === value);
}

function isSeconds(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

let shared: { config: ApnsConfig; sender: ApnsRelaySender } | null = null;

export function sharedApnsSender(config: ApnsConfig, tokens: () => ApnsProviderTokenSource): ApnsRelaySender {
  if (shared && shared.config.topic === config.topic && shared.config.origin === config.origin) {
    return shared.sender;
  }
  const sender = new ApnsRelaySender(config, tokens(), (input, init) => fetch(input, init));
  shared = { config, sender };
  return sender;
}
