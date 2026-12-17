import { isString } from "@openbot/contracts/runtime-values";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { sha256 } from "../../../../server/crypto";
import { runApiResponse } from "../../../../server/effect-runtime";
import { readJsonObject } from "../../../../server/json-body";
import {
  apiError,
  bearerToken,
  json,
  remoteControlPlaneErrorResponse,
  requestRemoteControlPlane,
  requestSessionStartTicketOn,
  requestUser,
} from "../../../../server/request-auth";
import { RequestSessionOwners } from "../../../../server/request-session-owners";
import { startSessionWithTicket } from "../../../../server/session-start-ticket";

export const Route = createFileRoute("/v2/remote/sessions/")({
  server: {
    handlers: {
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const token = bearerToken(request);
            if (!token) return apiError(401, "unauthorized", "Sign in is required.");
            const user = yield* requestUser(request);
            if (!user) return apiError(401, "unauthorized", "Sign in is required.");
            const body = yield* readJsonObject(request);
            if (!isString(body.hostId)) return apiError(400, "invalid_remote_request", "The host ID is invalid.");
            return json(
              yield* startSessionWithTicket(requestRemoteControlPlane(), {
                userId: user.id,
                hostId: body.hostId,
                authSessionHash: yield* sha256(token),
                clientPublicKey: body.clientPublicKey,
                boundToAuthSession: false,
                ticketOn: requestSessionStartTicketOn(),
              }),
              201,
            );
          }).pipe(Effect.provideService(RequestSessionOwners, new Map<string, string>())),
          remoteControlPlaneErrorResponse,
        ),
    },
  },
});
