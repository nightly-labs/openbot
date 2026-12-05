import { encodeHostLiveState, type HostLiveActivityResult } from "@openbot/contracts/account-live";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { type ApnsRelayBindings, apnsRelayParts, liveActivityLimitKey } from "./apns-relay-bindings";
import { readLiveActivityRelayPush } from "./live-activity-relay";

export const HOST_LIVE_PUSH_STATE = encodeHostLiveState({ type: "state", features: ["live-activity"] });
export const HOST_LIVE_PUSH_CONCURRENCY = 6;
export const HOST_LIVE_PUSH_WAITING_LIMIT = 64;

export type HostLivePushOutcome = Omit<HostLiveActivityResult, "type" | "id">;

export type HostLiveCredentialCheck = "valid" | "invalid" | "unknown";

export const HOST_LIVE_PUSH_SENT: HostLivePushOutcome = { status: 204, code: null };
const INVALID: HostLivePushOutcome = { status: 400, code: "invalid_live_activity" };
export const HOST_LIVE_PUSH_UNAUTHORIZED: HostLivePushOutcome = { status: 401, code: "host_unauthorized" };
const RATE_LIMITED: HostLivePushOutcome = { status: 429, code: "rate_limited" };
const GONE: HostLivePushOutcome = { status: 410, code: "live_activity_gone" };
const REJECTED: HostLivePushOutcome = { status: 400, code: "live_activity_rejected" };
export const HOST_LIVE_PUSH_UNAVAILABLE: HostLivePushOutcome = { status: 503, code: "live_activity_unavailable" };

function allowed(limiter: RateLimit, hostId: string): Effect.Effect<boolean | null> {
  return Effect.tryPromise(() => limiter.limit({ key: liveActivityLimitKey(hostId) })).pipe(
    Effect.map((result) => result.success),
    Effect.catch(() =>
      Effect.sync(() => {
        console.error("Live Activity rate limit check failed.");
        return null;
      }),
    ),
  );
}

export const relayHostLiveActivity = Effect.fn("HostLivePush.relay")(function* (
  bindings: ApnsRelayBindings,
  hostId: string,
  body: DynamicRecord,
  credential: Effect.Effect<HostLiveCredentialCheck>,
): Effect.fn.Return<HostLivePushOutcome> {
  const push = readLiveActivityRelayPush(body);
  if (!push) return INVALID;
  const checked = yield* credential;
  if (checked === "invalid") return HOST_LIVE_PUSH_UNAUTHORIZED;
  if (checked === "unknown") return HOST_LIVE_PUSH_UNAVAILABLE;
  const relay = apnsRelayParts(bindings);
  if (!relay) return HOST_LIVE_PUSH_UNAVAILABLE;
  const permitted = yield* allowed(relay.limiter, hostId);
  if (permitted === null) return HOST_LIVE_PUSH_UNAVAILABLE;
  if (!permitted) return RATE_LIMITED;
  switch (yield* relay.sender.send(push)) {
    case "sent":
      return HOST_LIVE_PUSH_SENT;
    case "gone":
      return GONE;
    case "rejected":
      return REJECTED;
    case "unavailable":
      return HOST_LIVE_PUSH_UNAVAILABLE;
  }
});
