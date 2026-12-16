import { apnsProviderTokenSource } from "./apns-provider-token";
import { type ApnsRelaySender, sharedApnsSender } from "./live-activity-relay";
import type { WorkerBindings } from "./types";

export type ApnsRelayBindings = Pick<
  WorkerBindings,
  | "APNS_PRIVATE_KEY"
  | "APNS_KEY_ID"
  | "APNS_TEAM_ID"
  | "APNS_TOPIC"
  | "APNS_ORIGIN"
  | "APNS_PROVIDER_TOKEN"
  | "LIVE_ACTIVITY_RATE_LIMITER"
>;

export interface ApnsRelayParts {
  readonly sender: ApnsRelaySender;
  readonly limiter: RateLimit;
}

function developmentApnsOrigin(value: string | undefined): string | undefined {
  return value && /^http:\/\/127\.0\.0\.1:\d+\/__dev\/apns$/u.test(value) ? value : undefined;
}

export function apnsRelayParts(bindings: ApnsRelayBindings): ApnsRelayParts | null {
  const {
    APNS_PRIVATE_KEY,
    APNS_KEY_ID,
    APNS_TEAM_ID,
    APNS_TOPIC,
    APNS_ORIGIN,
    APNS_PROVIDER_TOKEN,
    LIVE_ACTIVITY_RATE_LIMITER,
  } = bindings;
  if (!APNS_PRIVATE_KEY || !APNS_KEY_ID || !APNS_TEAM_ID || !APNS_TOPIC || !LIVE_ACTIVITY_RATE_LIMITER) return null;
  if (!APNS_PROVIDER_TOKEN) return null;
  const origin = developmentApnsOrigin(APNS_ORIGIN);
  return {
    sender: sharedApnsSender({ topic: APNS_TOPIC, ...(origin ? { origin } : {}) }, () =>
      apnsProviderTokenSource(APNS_PROVIDER_TOKEN),
    ),
    limiter: LIVE_ACTIVITY_RATE_LIMITER,
  };
}

export function liveActivityLimitKey(hostId: string): string {
  return `host:${hostId}`;
}
