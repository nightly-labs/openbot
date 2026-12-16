import { isString } from "@openbot/contracts/runtime-values";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../../../server/effect-runtime";
import { readJsonObject } from "../../../../../server/json-body";
import {
  apiError,
  json,
  remoteControlPlaneErrorResponse,
  requestRemoteControlPlane,
} from "../../../../../server/request-auth";

export const Route = createFileRoute("/v2/remote/hosts/$hostId/peer-ticket")({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        runApiResponse(
          Effect.gen(function* () {
            const body = yield* readJsonObject(request);
            if (!isString(body.machineToken))
              return apiError(400, "invalid_remote_request", "The host credential is invalid.");
            if (!isString(body.targetHostId) || !body.targetHostId)
              return apiError(400, "invalid_remote_request", "The host ID is invalid.");
            if (body.keyOnly === true)
              return json(
                yield* requestRemoteControlPlane().issuePeerTicket(params.hostId, body.machineToken, {
                  targetHostId: body.targetHostId,
                  keyOnly: true,
                }),
              );
            if (!isString(body.clientPublicKey))
              return apiError(400, "invalid_remote_request", "The client public key is invalid.");
            return json(
              yield* requestRemoteControlPlane().issuePeerTicket(params.hostId, body.machineToken, {
                targetHostId: body.targetHostId,
                clientPublicKey: body.clientPublicKey,
              }),
            );
          }),
          remoteControlPlaneErrorResponse,
        ),
    },
  },
});
