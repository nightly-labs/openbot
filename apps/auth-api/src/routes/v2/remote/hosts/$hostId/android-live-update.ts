import { isString } from "@openbot/contracts/runtime-values";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { readAndroidLiveUpdateRelayPush } from "../../../../../server/android-notification-relay";
import { runApiResponse } from "../../../../../server/effect-runtime";
import { readJsonObject } from "../../../../../server/json-body";
import {
  apiError,
  remoteControlPlaneErrorResponse,
  requestFcmRelay,
  requestRemoteControlPlane,
} from "../../../../../server/request-auth";

export const Route = createFileRoute("/v2/remote/hosts/$hostId/android-live-update")({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        runApiResponse(
          Effect.gen(function* () {
            const body = yield* readJsonObject(request);
            if (!isString(body.machineToken))
              return apiError(400, "invalid_remote_request", "The host credential is invalid.");
            const push = readAndroidLiveUpdateRelayPush(body);
            if (!push) return apiError(400, "invalid_live_activity", "The Live Update is invalid.");
            const controlPlane = requestRemoteControlPlane();
            yield* controlPlane.assertHostCredential(params.hostId, body.machineToken);
            const relay = requestFcmRelay();
            if (!relay) return apiError(503, "live_activity_unavailable", "Live Updates are not available.");
            if (!(yield* relay.allowLiveUpdate(params.hostId))) {
              return apiError(429, "rate_limited", "Too many Live Updates.");
            }
            if (!(yield* controlPlane.sessionOpen(params.hostId, push.sessionId))) {
              return apiError(410, "live_activity_gone", "The phone no longer receives Live Updates.");
            }
            switch (yield* relay.sender.sendLiveUpdate(push)) {
              case "sent":
                return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
              case "gone":
                return apiError(410, "live_activity_gone", "The phone no longer receives Live Updates.");
              case "rejected":
                return apiError(400, "live_activity_rejected", "Firebase refused the Live Update.");
              case "unavailable":
                return apiError(503, "live_activity_unavailable", "Firebase did not accept the Live Update now.");
            }
          }),
          remoteControlPlaneErrorResponse,
        ),
    },
  },
});
