import startHandler from "@tanstack/solid-start/server-entry";
import "../auth-api/src/router";
import { passkeyWalletHostResponse } from "../auth-api/src/lib/near-sign-csp";
import { OPENBOT_SITE_URL } from "../auth-api/src/lib/site-metadata";
import { canonicalHostRedirect } from "../auth-api/src/server/canonical-redirect";
import { siteResponse } from "../auth-api/src/server/site-response";
import { withStrictTransportSecurity } from "../auth-api/src/server/transport-security";

export default {
  async fetch(request, bindings, context) {
    const redirect = canonicalHostRedirect(request) ?? passkeyWalletHostResponse(request, OPENBOT_SITE_URL);
    if (redirect) return withStrictTransportSecurity(redirect);
    if (new URL(request.url).pathname.startsWith("/assets/")) {
      return withStrictTransportSecurity(
        new Response(null, {
          status: 404,
          headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
        }),
      );
    }
    const result = await siteResponse(request, startHandler.fetch, bindings.CF_VERSION_METADATA.id, context);
    return withStrictTransportSecurity(result);
  },
} satisfies ExportedHandler<{ CF_VERSION_METADATA: WorkerVersionMetadata }>;
