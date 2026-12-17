import { sourceText } from "@openbot/i18n/source";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../server/effect-runtime";
import { readJsonObject } from "../../../server/json-body";
import { apiError, authErrorResponse, json, requestAuthService, requestUser } from "../../../server/request-auth";

export const Route = createFileRoute("/v1/me/follow-ups")({
  server: {
    handlers: {
      PUT: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const user = yield* requestUser(request);
            if (!user) return apiError(401, "unauthorized", sourceText("error.auth.signInRequired"));
            const body = yield* readJsonObject(request);
            return json(yield* requestAuthService().updateFollowUpPreferences(user, body));
          }),
          authErrorResponse,
        ),
    },
  },
});
