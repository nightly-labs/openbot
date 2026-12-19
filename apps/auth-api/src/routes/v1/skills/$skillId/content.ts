import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../../server/effect-runtime";
import { apiError, requestSkillMarketplace, requestUser, skillErrorResponse } from "../../../../server/request-auth";
import { UPLOADED_CONTENT_SECURITY_POLICY } from "../../../../server/uploaded-content-headers";

export const Route = createFileRoute("/v1/skills/$skillId/content")({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        runApiResponse(
          Effect.gen(function* () {
            if (!(yield* requestUser(request))) return apiError(401, "unauthorized", "Sign in is required.");
            const object = yield* requestSkillMarketplace().content(params.skillId);
            return new Response(object.body, {
              headers: {
                "Content-Type": "application/zip",
                "Cache-Control": object.httpMetadata?.cacheControl === "no-store" ? "no-store" : "private, max-age=300",
                "X-Content-Type-Options": "nosniff",
                "Content-Security-Policy": UPLOADED_CONTENT_SECURITY_POLICY,
              },
            });
          }),
          skillErrorResponse,
        ),
    },
  },
});
