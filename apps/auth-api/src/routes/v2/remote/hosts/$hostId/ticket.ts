import { isSignalHomeId } from "@openbot/contracts/ipc-host-signal-home";
import { isBoolean, isString } from "@openbot/contracts/runtime-values";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../../../server/effect-runtime";
import { readJsonObject } from "../../../../../server/json-body";
import { type SignalLocation, signalLocation } from "../../../../../server/remote-control-plane";
import {
  apiError,
  json,
  remoteControlPlaneErrorResponse,
  requestRemoteControlPlane,
} from "../../../../../server/request-auth";

export const Route = createFileRoute("/v2/remote/hosts/$hostId/ticket")({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        runApiResponse(
          Effect.gen(function* () {
            const body = yield* readJsonObject(request);
            if (!isString(body.machineToken))
              return apiError(400, "invalid_remote_request", "The host credential is invalid.");
            if (
              (body.signalHome !== undefined && !isBoolean(body.signalHome)) ||
              (body.failedSignalUrl !== undefined && !isString(body.failedSignalUrl)) ||
              (body.preferredSignalHome !== undefined && !isSignalHomeId(body.preferredSignalHome)) ||
              (body.measuredSignalHome !== undefined && !isSignalHomeId(body.measuredSignalHome))
            )
              return apiError(400, "invalid_remote_request", "The Signal home request is invalid.");
            const signalHome = isBoolean(body.signalHome) ? body.signalHome : null;
            return json(
              yield* requestRemoteControlPlane().issueHostTicket(params.hostId, body.machineToken, {
                signalHome,
                failedSignalUrl: signalHome === true && isString(body.failedSignalUrl) ? body.failedSignalUrl : null,
                location: signalHome === true ? requestLocation(request) : null,
                country: signalHome === true ? requestCountry(request) : null,
                preferredSignalHome:
                  signalHome === true && isSignalHomeId(body.preferredSignalHome) ? body.preferredSignalHome : null,
                measuredSignalHome:
                  signalHome === true && isSignalHomeId(body.measuredSignalHome) ? body.measuredSignalHome : null,
              }),
            );
          }),
          remoteControlPlaneErrorResponse,
        ),
    },
  },
});

function requestLocation(request: Request): SignalLocation | null {
  const cf = request.cf;
  return cf && "latitude" in cf && "longitude" in cf ? signalLocation(cf.latitude, cf.longitude) : null;
}

function requestCountry(request: Request): string | null {
  const country = request.cf?.country;
  return typeof country === "string" && country ? country : null;
}
