import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../server/effect-runtime";
import {
  apiError,
  extensionSignInErrorResponse,
  requestExtensionSignIn,
  requestUser,
} from "../../../server/request-auth";

export const Route = createFileRoute("/v1/extension-sign-in/snooze")({
  server: {
    handlers: {
      DELETE: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const user = yield* requestUser(request);
            if (!user) return apiError(401, "unauthorized", "Sign in is required.");
            yield* requestExtensionSignIn().unsnooze(user.id);
            return new Response(null, { status: 204 });
          }),
          extensionSignInErrorResponse,
        ),
    },
  },
});
