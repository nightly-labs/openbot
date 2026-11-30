import startHandler from "@tanstack/solid-start/server-entry";
import "./router";
import { createWorkerHandler } from "./server/worker-handler";

export { AccountLive } from "./server/account-live-object";
export { ApnsProviderToken } from "./server/apns-provider-token-object";
export { HostState } from "./server/host-state-object";

export default createWorkerHandler(startHandler.fetch);
