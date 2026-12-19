import { retryable } from "cloudflare:durable-objects";
import { waitUntil } from "cloudflare:workers";
import { AccountLive } from "./server/account-live-object";
import { setBillingD1Defer } from "./server/billing-d1";
import { HostState } from "./server/host-state-object";

export { ApnsProviderToken } from "./server/apns-provider-token-object";
export { HostCopySink } from "./server/host-copy-sink-object";
export { TruthCounterSink } from "./server/truth-counter-sink-object";
export { AccountLive, HostState };

setBillingD1Defer(waitUntil);
retryable(
  AccountLive.prototype.sessionTruthRead,
  HostState.prototype.readTruth,
  HostState.prototype.readTruthSession,
  HostState.prototype.readTruthHostSessions,
);

export default {
  fetch: () => new Response(null, { status: 404 }),
} satisfies ExportedHandler;
