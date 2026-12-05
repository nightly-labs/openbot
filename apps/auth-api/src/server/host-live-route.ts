import { Effect } from "effect";
import { sha256 } from "./crypto";
import { runApiResponse } from "./effect-runtime";
import {
  HOST_LIVE_CREDENTIAL_HEADER,
  HOST_LIVE_HOST_HEADER,
  type HostLiveBindings,
  hostLiveNamespace,
  hostLivePushNamespace,
} from "./host-live";
import type { HostState } from "./host-state-object";
import { apiError, bearerCredential, remoteControlPlaneErrorResponse, requestRemoteControlPlane } from "./request-auth";

function objectRequest(request: Request, hostId: string, credential: string | null): Request {
  const headers = new Headers(request.headers);
  headers.delete("Authorization");
  headers.delete(HOST_LIVE_CREDENTIAL_HEADER);
  headers.set(HOST_LIVE_HOST_HEADER, hostId);
  if (credential) headers.set(HOST_LIVE_CREDENTIAL_HEADER, credential);
  return new Request(request, { headers });
}

const openHostSocket = Effect.fn("HostLive.open")(function* (
  request: Request,
  namespace: DurableObjectNamespace<HostState>,
  hostId: string,
  push: boolean,
) {
  const machineToken = bearerCredential(request);
  if (!machineToken) return apiError(401, "host_unauthorized", "The host credential is invalid.");
  yield* requestRemoteControlPlane().assertHostCredential(hostId, machineToken);
  const credential = push ? yield* sha256(machineToken).pipe(Effect.orElseSucceed(() => null)) : null;
  const stub = namespace.get(namespace.idFromName(hostId));
  return yield* Effect.promise(() => stub.fetch(objectRequest(request, hostId, credential)));
});

export function hostLiveResponse(request: Request, hostId: string, bindings: HostLiveBindings): Promise<Response> {
  const namespace = hostLiveNamespace(bindings);
  if (!namespace) return Promise.resolve(apiError(404, "not_found", "The requested resource was not found."));
  if (request.method !== "GET")
    return Promise.resolve(apiError(405, "method_not_allowed", "This method is not supported."));
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
    return Promise.resolve(apiError(426, "upgrade_required", "Open this address as a WebSocket."));
  const push = hostLivePushNamespace(bindings) !== null;
  return runApiResponse(openHostSocket(request, namespace, hostId, push), remoteControlPlaneErrorResponse);
}
