import { Effect } from "effect";
import type { ApnsProviderToken, ApnsProviderTokenValue } from "./apns-provider-token-object";

export type { ApnsProviderTokenValue };

export const APNS_PROVIDER_TOKEN_OBJECT_NAME = "apns-provider-token";
export const APNS_PROVIDER_TOKEN_RENEW_SECONDS = 40 * 60;
const APNS_PROVIDER_TOKEN_CALL_LIMIT = "2 seconds";

export interface ApnsProviderTokenSource {
  read(rejectedIssuedAt: number | null): Effect.Effect<ApnsProviderTokenValue | null>;
}

export function apnsProviderTokenSource(namespace: DurableObjectNamespace<ApnsProviderToken>): ApnsProviderTokenSource {
  return {
    read: (rejectedIssuedAt) =>
      Effect.tryPromise(() =>
        namespace.get(namespace.idFromName(APNS_PROVIDER_TOKEN_OBJECT_NAME)).token(rejectedIssuedAt),
      ).pipe(
        Effect.timeout(APNS_PROVIDER_TOKEN_CALL_LIMIT),
        Effect.catch(() =>
          Effect.sync(() => {
            console.error("APNs provider token call failed.");
            return null;
          }),
        ),
      ),
  };
}
