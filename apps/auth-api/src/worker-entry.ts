import { env, waitUntil } from "cloudflare:workers";
import startHandler from "@tanstack/solid-start/server-entry";
import "./router";
import { installBillingCopyNotice } from "./server/billing-copy";
import { setBillingD1Defer } from "./server/billing-d1";
import { setSigninD1Defer } from "./server/signin-d1";
import { requireWorkerBindings } from "./server/types";
import { createWorkerHandler } from "./server/worker-handler";

export { AccountLive } from "./server/account-live-object";
export { ApnsProviderToken } from "./server/apns-provider-token-object";
export { HostCopySink } from "./server/host-copy-sink-object";
export { HostState } from "./server/host-state-object";
export { TruthCounterSink } from "./server/truth-counter-sink-object";

setBillingD1Defer(waitUntil);
setSigninD1Defer(waitUntil);
installBillingCopyNotice(() => requireWorkerBindings(env), waitUntil);

export default createWorkerHandler(startHandler.fetch);
