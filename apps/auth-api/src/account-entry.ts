import { WorkerEntrypoint } from "cloudflare:workers";
import startHandler from "@tanstack/solid-start/server-entry";
import "./router";
import "./server/worker-runtime";
import { accountRoute } from "./account-routes";
import { passkeyWalletHostResponse } from "./lib/near-sign-csp";
import { OPENBOT_SITE_URL } from "./lib/site-metadata";
import { canonicalHostRedirect } from "./server/canonical-redirect";
import { withD1ReplicaReads } from "./server/d1-request-session";
import { siteData } from "./server/site-data";
import { withStrictTransportSecurity } from "./server/transport-security";
import type { WorkerBindings } from "./server/types";
import { createWorkerHandler } from "./server/worker-handler";

export { AccountLive } from "./server/account-live-object";
export { ApnsProviderToken } from "./server/apns-provider-token-object";
export { HostCopySink } from "./server/host-copy-sink-object";
export { HostState } from "./server/host-state-object";
export { TruthCounterSink } from "./server/truth-counter-sink-object";

const handler = createWorkerHandler((request) => startHandler.fetch(request));

export default class AccountWorker extends WorkerEntrypoint<WorkerBindings & { LANDING: Fetcher }> {
  override fetch(request: Request) {
    const url = new URL(request.url);
    if (accountRoute(url.pathname)) return handler.fetch(request, this.env, this.ctx);
    const redirect =
      canonicalHostRedirect(request) ??
      (url.pathname.startsWith("/assets/") ? null : passkeyWalletHostResponse(request, OPENBOT_SITE_URL));
    if (redirect) return withStrictTransportSecurity(redirect);
    return this.env.LANDING.fetch(request);
  }

  override scheduled(controller: ScheduledController) {
    return handler.scheduled(controller, this.env);
  }

  async #read<Value>(load: () => Promise<Value>) {
    const { value } = await withD1ReplicaReads(this.env.DB, null, load);
    return value;
  }

  readAgentCatalog() {
    return this.#read(siteData.readAgentCatalog);
  }
  readSkillCatalog() {
    return this.#read(siteData.readSkillCatalog);
  }
  readMarketplaceSitemapListings() {
    return this.#read(siteData.readMarketplaceSitemapListings);
  }
  hostedArtifact(label: string) {
    return siteData.hostedArtifact(label);
  }
  agentTemplate(id: string) {
    return siteData.agentTemplate(id);
  }
  agentListing(id: string) {
    return siteData.agentListing(id);
  }
  skill(slug: string) {
    return siteData.skill(slug);
  }
  referral(code: string) {
    return this.#read(() => siteData.referral(code));
  }
  credits() {
    return this.#read(siteData.credits);
  }
  pricing(inEu: boolean) {
    return this.#read(() => siteData.pricing(inEu));
  }
}
