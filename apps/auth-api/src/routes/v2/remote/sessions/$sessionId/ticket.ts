import { isString } from "@openbot/contracts/runtime-values";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { isAccessToken } from "../../../../../server/access-tokens";
import { sha256 } from "../../../../../server/crypto";
import { runApiResponse } from "../../../../../server/effect-runtime";
import { readJsonObject } from "../../../../../server/json-body";
import type { SignedInAccount } from "../../../../../server/remote-control-plane";
import {
  apiError,
  bearerCredential,
  json,
  remoteControlPlaneErrorResponse,
  requestAuthService,
  requestRemoteControlPlane,
} from "../../../../../server/request-auth";

const signedInAccount = Effect.fn("RemoteSessionTicket.signedInAccount")(function* (credential: string) {
  if (!isAccessToken(credential)) return { authSessionHash: yield* sha256(credential) } satisfies SignedInAccount;
  const check = yield* requestAuthService().checkAccessToken(credential);
  return check.status === "valid"
    ? ({ authSessionId: check.sessionId, userId: check.userId } satisfies SignedInAccount)
    : null;
});

export const Route = createFileRoute("/v2/remote/sessions/$sessionId/ticket")({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        runApiResponse(
          Effect.gen(function* () {
            const credential = bearerCredential(request);
            const account = credential ? yield* signedInAccount(credential) : null;
            if (!account) return apiError(401, "unauthorized", "Sign in is required.");
            const remote = requestRemoteControlPlane();
            const signedIn = yield* remote.findSignedInSession({
              ...account,
              sessionId: params.sessionId,
              boundToAuthSession: false,
            });
            if (!signedIn) return apiError(401, "unauthorized", "Sign in is required.");
            const body = yield* readJsonObject(request);
            if (!isString(body.clientPublicKey)) {
              return apiError(400, "invalid_remote_request", "The client public key is required.");
            }
            return json(yield* remote.issueSignedInSessionTicket(signedIn, body.clientPublicKey));
          }),
          remoteControlPlaneErrorResponse,
        ),
    },
  },
});
