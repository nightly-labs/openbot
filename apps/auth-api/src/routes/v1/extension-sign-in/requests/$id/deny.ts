import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../../../server/effect-runtime";
import { extensionSignInSnooze } from "../../../../../server/extension-sign-in";
import { readJsonObject } from "../../../../../server/json-body";
import {
  apiError,
  extensionSignInErrorResponse,
  json,
  requestExtensionSignIn,
  requestUser,
} from "../../../../../server/request-auth";

export const Route = createFileRoute("/v1/extension-sign-in/requests/$id/deny")({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        runApiResponse(
          Effect.gen(function* () {
            const user = yield* requestUser(request);
            if (!user) return apiError(401, "unauthorized", "Sign in is required.");
            const snooze = extensionSignInSnooze((yield* readJsonObject(request)).snooze);
            if (snooze === undefined) return apiError(400, "invalid_extension_sign_in", "The answer is invalid.");
            return json(yield* requestExtensionSignIn().deny(user.id, { id: params.id, snooze }));
          }),
          extensionSignInErrorResponse,
        ),
    },
  },
});
