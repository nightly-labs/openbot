import { waitUntil } from "cloudflare:workers";
import { setBillingD1Defer } from "./server/billing-d1";

export { AccountLive } from "./server/account-live-object";
export { ApnsProviderToken } from "./server/apns-provider-token-object";
export { HostState } from "./server/host-state-object";

setBillingD1Defer(waitUntil);

export default {
  fetch: () => new Response(null, { status: 404 }),
} satisfies ExportedHandler;
