import { ACCOUNT_LIVE_BROWSER_PATH } from "@openbot/contracts/account-live";
import { Effect } from "effect";
import { isAccessToken } from "./access-tokens";
import { ACCOUNT_LIVE_ACCOUNT_HEADER, type AccountLiveBindings, accountLiveNamespace } from "./account-live";
import type { AccountLive, AccountLiveAccount } from "./account-live-object";
import { browserSessionToken } from "./browser-api";
import { sha256 } from "./crypto";
import { runApiResponse } from "./effect-runtime";
import { CheckingLiveCredential } from "./live-credential";
import {
  apiError,
  authErrorResponse,
  bearerCredential,
  liveConnectionUnavailable,
  requestAuthService,
} from "./request-auth";

function browserRequestAllowed(request: Request): boolean {
  return (
    request.headers.get("Origin") === new URL(request.url).origin &&
    request.headers.get("Sec-Fetch-Site") !== "cross-site"
  );
}

const liveAccount = Effect.fn("AccountLive.account")(function* (credential: string, browser: boolean) {
  const service = requestAuthService();
  if (!browser && isAccessToken(credential)) {
    const check = yield* service.checkAccessToken(credential);
    if (check.status !== "valid") return null;
    const user = yield* service.authenticateAccessToken(credential, "replica");
    if (!user || check.expiresAt <= Date.now()) return null;
    return {
      userId: user.id,
      account: {
        authSessionId: check.sessionId,
        userId: check.userId,
        until: check.expiresAt,
      } satisfies AccountLiveAccount,
    };
  }
  const user = yield* service.authenticate(credential, "replica");
  if (!user) return null;
  return {
    userId: user.id,
    account: { authSessionHash: yield* sha256(credential), browser } satisfies AccountLiveAccount,
  };
});

function objectRequest(request: Request, account: AccountLiveAccount): Request {
  const headers = new Headers(request.headers);
  headers.set(ACCOUNT_LIVE_ACCOUNT_HEADER, JSON.stringify(account));
  return new Request(request, { headers });
}

const openLiveSocket = Effect.fn("AccountLive.open")(function* (
  request: Request,
  namespace: DurableObjectNamespace<AccountLive>,
  browser: boolean,
) {
  if (browser && !browserRequestAllowed(request))
    return apiError(403, "browser_request_refused", "The browser request was refused.");
  const credential = browser ? browserSessionToken(request) : bearerCredential(request);
  if (!credential) return apiError(401, "sign_in_required", "Sign in is required.");
  const signedIn = yield* liveAccount(credential, browser).pipe(Effect.provideService(CheckingLiveCredential, true));
  if (!signedIn) return apiError(401, "sign_in_required", "Sign in is required.");
  if (request.signal.aborted) return liveConnectionUnavailable();
  return yield* Effect.tryPromise(() =>
    namespace.get(namespace.idFromName(signedIn.userId)).fetch(objectRequest(request, signedIn.account)),
  ).pipe(Effect.orElseSucceed(liveConnectionUnavailable));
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
