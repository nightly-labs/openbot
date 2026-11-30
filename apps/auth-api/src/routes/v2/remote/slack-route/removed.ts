import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { z } from "zod";
import { runApiResponse } from "../../../../server/effect-runtime";
import { JSON_BODY_LIMIT, readRequestBytes } from "../../../../server/json-body";
import {
  apiError,
  remoteControlPlaneErrorResponse,
  requestRemoteControlPlane,
  verifyRemoteServiceRequest,
} from "../../../../server/request-auth";

const slackId = z.string().regex(/^[A-Z0-9]{1,32}$/u);
const removedSchema = z.object({ appId: slackId, teamId: slackId, removedAt: z.number().int().positive() });

export const Route = createFileRoute("/v2/remote/slack-route/removed")({
  server: {
    handlers: {
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const body = new TextDecoder().decode(yield* readRequestBytes(request, JSON_BODY_LIMIT));
            if (!(yield* verifyRemoteServiceRequest(request, body))) {
              return apiError(401, "invalid_signature", "The Remote service signature is invalid.");
            }
            let parsed: ReturnType<typeof removedSchema.safeParse>;
            try {
              parsed = removedSchema.safeParse(JSON.parse(body));
            } catch {
              return apiError(400, "invalid_slack_route", "The Slack route is invalid.");
            }
            if (!parsed.success) return apiError(400, "invalid_slack_route", "The Slack route is invalid.");
            yield* requestRemoteControlPlane().removeSlackWorkspace(parsed.data);
            return new Response(null, { status: 204 });
          }),
          remoteControlPlaneErrorResponse,
        ),
    },
  },
});
