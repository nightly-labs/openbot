import { Effect } from "effect";
import { runApiResponse } from "./effect-runtime";
import {
  apiError,
  json,
  remoteControlPlaneErrorResponse,
  requestRemoteControlPlane,
  requestUser,
} from "./request-auth";

export function hostListResponse(request: Request): Promise<Response> {
  return runApiResponse(
    Effect.gen(function* () {
      const user = yield* requestUser(request);
      if (!user) return apiError(401, "unauthorized", "Sign in is required.");
      return json(yield* requestRemoteControlPlane().listHostsWithTransfers(user));
    }),
    remoteControlPlaneErrorResponse,
  );
}
