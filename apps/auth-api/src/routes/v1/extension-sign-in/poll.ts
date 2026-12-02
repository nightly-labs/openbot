import { isString } from "@openbot/contracts/runtime-values";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../server/effect-runtime";
import { readJsonObject } from "../../../server/json-body";
import { apiError, extensionSignInErrorResponse, json, requestExtensionSignIn } from "../../../server/request-auth";
import { requestSourceIp } from "../../../server/source-ip";

export const Route = createFileRoute("/v1/extension-sign-in/poll")({
  server: {
    handlers: {
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const body = yield* readJsonObject(request);
            if (!isString(body.pollToken)) {
              return apiError(400, "invalid_extension_sign_in", "The sign-in request is invalid.");
            }
            return json(
              yield* requestExtensionSignIn().poll({ pollToken: body.pollToken, sourceIp: requestSourceIp(request) }),
            );
          }),
          extensionSignInErrorResponse,
        ),
    },
  },
});
