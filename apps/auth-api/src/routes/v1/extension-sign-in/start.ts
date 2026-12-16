import { isString } from "@openbot/contracts/runtime-values";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../server/effect-runtime";
import { readJsonObject } from "../../../server/json-body";
import { apiError, extensionSignInErrorResponse, json, requestExtensionSignIn } from "../../../server/request-auth";
import { requestSourceIp } from "../../../server/source-ip";

export const Route = createFileRoute("/v1/extension-sign-in/start")({
  server: {
    handlers: {
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const body = yield* readJsonObject(request);
            if (!isString(body.email) || !isString(body.extensionId) || !isString(body.clientChallenge)) {
              return apiError(400, "invalid_extension_sign_in", "The sign-in request is invalid.");
            }
            return json(
              yield* requestExtensionSignIn().start({
                email: body.email,
                extensionId: body.extensionId,
                clientChallenge: body.clientChallenge,
                userAgent: request.headers.get("User-Agent"),
                sourceIp: requestSourceIp(request),
              }),
            );
          }),
          extensionSignInErrorResponse,
        ),
    },
  },
});
