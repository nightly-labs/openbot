import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../../server/effect-runtime";
import { requestSkillMarketplace, skillErrorResponse } from "../../../../server/request-auth";
import { UPLOADED_CONTENT_SECURITY_POLICY } from "../../../../server/uploaded-content-headers";

const VERSIONED_ICON_CACHE_CONTROL = "public, max-age=31536000, immutable";
const CURRENT_ICON_CACHE_CONTROL = "public, max-age=300";

export const Route = createFileRoute("/v1/skills/$skillId/icon")({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        runApiResponse(
          Effect.gen(function* () {
            const icon = yield* requestSkillMarketplace().icon(params.skillId, request.headers);
            if (!icon) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
            const requestedVersion = new URL(request.url).searchParams.get("v");
            const headers = new Headers({
              "Content-Type": icon.object.httpMetadata?.contentType ?? "application/octet-stream",
              "Cache-Control":
                requestedVersion === icon.versionId ? VERSIONED_ICON_CACHE_CONTROL : CURRENT_ICON_CACHE_CONTROL,
              ETag: icon.object.httpEtag,
              "X-Content-Type-Options": "nosniff",
              "Content-Security-Policy": UPLOADED_CONTENT_SECURITY_POLICY,
            });
            if (!("body" in icon.object)) return new Response(null, { status: 304, headers });
            return new Response(icon.object.body, { headers });
          }),
          skillErrorResponse,
        ),
    },
  },
});
