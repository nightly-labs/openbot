import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../server/effect-runtime";
import { recordHumanCheck } from "../../../server/human-check";
import { readJsonObject } from "../../../server/json-body";
import { apiError, humanCheckErrorResponse, json, requestHumanCheck } from "../../../server/request-auth";
import { requestSourceIp } from "../../../server/source-ip";

function unavailableResponse(): Response {
  return apiError(404, "human_check_unavailable", "The check is not available.");
}

export const Route = createFileRoute("/v1/auth/human-check")({
  server: {
    handlers: {
      GET: () => {
        const humanCheck = requestHumanCheck();
        if (!humanCheck) return unavailableResponse();
        return json({ siteKey: humanCheck.siteKey });
      },
      POST: ({ request }) => {
        const humanCheck = requestHumanCheck();
        if (!humanCheck) return unavailableResponse();
        return runApiResponse(
          Effect.gen(function* () {
            const body = yield* readJsonObject(request);
            yield* recordHumanCheck(humanCheck.dependencies, {
              token: body.token,
              response: body.response,
              sourceIp: requestSourceIp(request),
              remoteIp: request.headers.get("CF-Connecting-IP"),
            });
            return json({ ok: true });
          }),
          (error) => {
            if (error instanceof SyntaxError) return apiError(400, "invalid_json", "The request body is invalid.");
            return humanCheckErrorResponse(error);
          },
        );
      },
    },
  },
});
