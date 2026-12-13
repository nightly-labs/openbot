import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { runApiResponse } from "./effect-runtime";
import { copiedHostList, hostListCopyNamespace, requestBookmark } from "./host-list-copy";
import {
  apiError,
  json,
  remoteControlPlaneErrorResponse,
  requestRemoteControlPlane,
  requestUser,
} from "./request-auth";
import { requireWorkerBindings } from "./types";

function jsonText(text: string): Response {
  return new Response(text, {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function hostListResponse(request: Request): Promise<Response> {
  return runApiResponse(
    Effect.gen(function* () {
      const user = yield* requestUser(request);
      if (!user) return apiError(401, "unauthorized", "Sign in is required.");
      const copy = hostListCopyNamespace(requireWorkerBindings(env));
      const copied = copy ? yield* copiedHostList(copy, user, requestBookmark(request)) : null;
      if (copied !== null) return jsonText(copied);
      return json(yield* requestRemoteControlPlane().listHostsWithTransfers(user));
    }),
    remoteControlPlaneErrorResponse,
  );
}
