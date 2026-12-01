import { isString } from "@openbot/contracts/runtime-values";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { readWearRelayPush } from "../../../../../server/android-notification-relay";
import { runApiResponse } from "../../../../../server/effect-runtime";
import { readJsonObject } from "../../../../../server/json-body";
import {
  apiError,
  remoteControlPlaneErrorResponse,
  requestFcmRelay,
  requestRemoteControlPlane,
} from "../../../../../server/request-auth";

export const Route = createFileRoute("/v2/remote/hosts/$hostId/wear-push")({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        runApiResponse(
          Effect.gen(function* () {
            const body = yield* readJsonObject(request);
            if (!isString(body.machineToken))
              return apiError(400, "invalid_remote_request", "The host credential is invalid.");
            const push = readWearRelayPush(body);
            if (!push) return apiError(400, "invalid_wear_push", "The watch push is invalid.");
            yield* requestRemoteControlPlane().assertHostCredential(params.hostId, body.machineToken);
            const relay = requestFcmRelay();
            if (!relay) return apiError(503, "wear_push_unavailable", "Watch pushes are not available.");
            if (!(yield* relay.allowWearPush(params.hostId))) {
              return apiError(429, "rate_limited", "Too many watch pushes.");
            }
            switch (yield* relay.sender.sendWearPush(push)) {
              case "sent":
                return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
              case "gone":
                return apiError(410, "wear_push_gone", "The watch no longer receives pushes.");
              case "rejected":
                return apiError(400, "wear_push_rejected", "Firebase refused the watch push.");
              case "unavailable":
                return apiError(503, "wear_push_unavailable", "Firebase did not accept the push now.");
            }
          }),
          remoteControlPlaneErrorResponse,
        ),
    },
  },
});
