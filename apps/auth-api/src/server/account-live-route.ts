import { ACCOUNT_LIVE_BROWSER_PATH } from "@openbot/contracts/account-live";
import { Effect } from "effect";
import { isAccessToken } from "./access-tokens";
import { type AccountLiveBindings, accountLiveNamespace } from "./account-live";
import type { AccountLive } from "./account-live-object";
import type { AuthService } from "./auth-service";
import { browserSessionToken } from "./browser-api";
import { runApiResponse } from "./effect-runtime";
import { apiError, authErrorResponse, bearerCredential, requestAuthService } from "./request-auth";
import type { SessionReads } from "./types";

function browserRequestAllowed(request: Request): boolean {
  return (
    request.headers.get("Origin") === new URL(request.url).origin &&
    request.headers.get("Sec-Fetch-Site") !== "cross-site"
  );
}

function credentialUser(service: AuthService, credential: string, reads: SessionReads) {
  return isAccessToken(credential)
    ? service.authenticateAccessToken(credential, reads)
    : service.authenticate(credential, reads);
}

const liveUser = Effect.fn("AccountLive.user")(function* (credential: string, browser: boolean) {
  const service = requestAuthService();
  const read = (reads: SessionReads) =>
    browser ? service.authenticate(credential, reads) : credentialUser(service, credential, reads);
  return (yield* read("replica")) ?? (yield* read("primary"));
});

const openLiveSocket = Effect.fn("AccountLive.open")(function* (
  request: Request,
  namespace: DurableObjectNamespace<AccountLive>,
  browser: boolean,
) {
  if (browser && !browserRequestAllowed(request))
    return apiError(403, "browser_request_refused", "The browser request was refused.");
  const credential = browser ? browserSessionToken(request) : bearerCredential(request);
  if (!credential) return apiError(401, "sign_in_required", "Sign in is required.");
  const user = yield* liveUser(credential, browser);
  if (!user) return apiError(401, "sign_in_required", "Sign in is required.");
  return yield* Effect.promise(() => namespace.get(namespace.idFromName(user.id)).fetch(request));
});

export function accountLiveResponse(request: Request, bindings: AccountLiveBindings): Promise<Response> {
  const namespace = accountLiveNamespace(bindings);
  if (!namespace) return Promise.resolve(apiError(404, "not_found", "The requested resource was not found."));
  if (request.method !== "GET")
    return Promise.resolve(apiError(405, "method_not_allowed", "This method is not supported."));
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
    return Promise.resolve(apiError(426, "upgrade_required", "Open this address as a WebSocket."));
  const browser = new URL(request.url).pathname === ACCOUNT_LIVE_BROWSER_PATH;
  return runApiResponse(openLiveSocket(request, namespace, browser), authErrorResponse);
}
