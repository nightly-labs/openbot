import startHandler from "@tanstack/solid-start/server-entry";
import "./router";
import "./server/worker-runtime";
import { siteResponse } from "./server/site-response";
import { createWorkerHandler } from "./server/worker-handler";

export { AccountLive } from "./server/account-live-object";
export { ApnsProviderToken } from "./server/apns-provider-token-object";
export { HostCopySink } from "./server/host-copy-sink-object";
export { HostState } from "./server/host-state-object";
export { TruthCounterSink } from "./server/truth-counter-sink-object";

export default createWorkerHandler((request, bindings, context) =>
  siteResponse(request, startHandler.fetch, bindings.CF_VERSION_METADATA?.id, context),
);
