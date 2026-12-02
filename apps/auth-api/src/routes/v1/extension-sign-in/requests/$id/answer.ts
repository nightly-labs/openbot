import { isNumber } from "@openbot/contracts/runtime-values";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../../../server/effect-runtime";
import { readJsonObject } from "../../../../../server/json-body";
import {
  apiError,
  extensionSignInErrorResponse,
  json,
  requestExtensionSignIn,
  requestUser,
} from "../../../../../server/request-auth";

export const Route = createFileRoute("/v1/extension-sign-in/requests/$id/answer")({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        runApiResponse(
          Effect.gen(function* () {
            const user = yield* requestUser(request);
            if (!user) return apiError(401, "unauthorized", "Sign in is required.");
            const body = yield* readJsonObject(request);
            if (!isNumber(body.number)) return apiError(400, "invalid_extension_sign_in", "The answer is invalid.");
            return json(yield* requestExtensionSignIn().answer(user.id, { id: params.id, number: body.number }));
          }),
          extensionSignInErrorResponse,
        ),
    },
  },
});
