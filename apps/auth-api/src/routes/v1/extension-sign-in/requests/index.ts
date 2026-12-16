import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../../server/effect-runtime";
import {
  apiError,
  extensionSignInErrorResponse,
  json,
  requestExtensionSignIn,
  requestUser,
} from "../../../../server/request-auth";

export const Route = createFileRoute("/v1/extension-sign-in/requests/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const user = yield* requestUser(request);
            if (!user) return apiError(401, "unauthorized", "Sign in is required.");
            return json(yield* requestExtensionSignIn().list(user.id));
          }),
          extensionSignInErrorResponse,
        ),
    },
  },
});
