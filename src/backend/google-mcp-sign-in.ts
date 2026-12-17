import type { FetchLike } from "@modelcontextprotocol/sdk/shared/transport.js";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { GOOGLE_TOKEN_ENDPOINT, type GoogleOAuthTokenRequest } from "@openbot/contracts/signal-protocol/google-oauth";
import { sourceText } from "@openbot/i18n/source";
import type { Effect } from "effect";
import type { GoogleMcpUsage } from "./google-mcp-usage";

const GOOGLE_SCOPE = "https://www.googleapis.com/auth/";

function scopes(...names: string[]): string {
  return names.map((name) => `${GOOGLE_SCOPE}${name}`).join(" ");
}

export const GOOGLE_MCP_SCOPES: Readonly<Record<string, string>> = {
  "https://gmailmcp.googleapis.com/mcp/v1": scopes("gmail.readonly", "gmail.compose", "gmail.modify"),
  "https://drivemcp.googleapis.com/mcp/v1": scopes("drive.readonly", "drive.file"),
  "https://docsmcp.googleapis.com/mcp/v1": scopes("drive.readonly", "drive.file", "documents.readonly", "documents"),
  "https://sheetsmcp.googleapis.com/mcp/v1": scopes(
    "drive.readonly",
    "drive.file",
    "spreadsheets.readonly",
    "spreadsheets",
  ),
  "https://slidesmcp.googleapis.com/mcp/v1": scopes(
    "drive.readonly",
    "drive.file",
    "presentations.readonly",
    "presentations",
  ),
  "https://calendarmcp.googleapis.com/mcp/v1": scopes(
    "calendar.calendarlist.readonly",
    "calendar.events.freebusy",
    "calendar.events.readonly",
    "calendar.events",
  ),
};

export type GoogleTokenBroker = (request: GoogleOAuthTokenRequest, signal: AbortSignal) => Promise<Response>;

export interface GoogleSignIn {
  clientId: string;
  broker: GoogleTokenBroker;
  prepare: () => Effect.Effect<void, Error>;
  usage: GoogleMcpUsage;
}

function scopeNames(scope: string): string[] {
  return scope.split(/\s+/).filter(Boolean);
}

export function scopesWithin(scope: string, allowed: string): string {
  const permitted = new Set(scopeNames(allowed));
  return scopeNames(scope)
    .filter((name) => permitted.has(name))
    .join(" ");
}

export function grantableScope(scope: string, allowed: string, granted: string | undefined): string {
  const named = scopeNames(scope);
  const within = scopeNames(scopesWithin(scope, allowed));
  const held = new Set(scopeNames(granted ?? ""));
  const grantsMore = within.length === named.length || granted === undefined || within.some((name) => !held.has(name));
  return grantsMore ? within.join(" ") : "";
}

export function isGoogleSignInApp(resource: string, app: { clientSecret?: string | undefined }): boolean {
  return Object.hasOwn(GOOGLE_MCP_SCOPES, resource) && app.clientSecret === undefined;
}

export function withGoogleTokenBroker(
  fetch: FetchLike,
  google: GoogleSignIn,
  signal: AbortSignal,
  server: { account: string; resource: string },
): FetchLike {
  return async (input, init) => {
    const url = input instanceof URL ? input.href : String(input);
    if (init?.method !== "POST" || url !== GOOGLE_TOKEN_ENDPOINT || !(init.body instanceof URLSearchParams))
      return fetch(input, init);
    const form = init.body;
    if (form.get("client_id") !== google.clientId) return fetch(input, init);
    const request = tokenRequest(form, google.clientId);
    if (!request) return fetch(input, init);
    return brokerToken(google, request, server, init.signal ?? signal);
  };
}

async function brokerToken(
  google: GoogleSignIn,
  request: GoogleOAuthTokenRequest,
  { account, resource }: { account: string; resource: string },
  signal: AbortSignal,
): Promise<Response> {
  const usage = google.usage.report(account);
  const apps = google.usage.appsReport(resource);
  let response = await google.broker({ ...request, usage, ...(apps ? { apps } : {}) }, signal);
  let refusal = await brokerRefusal(response);
  if (refusal === "invalid_request") {
    response = await google.broker(request, signal);
    refusal = await brokerRefusal(response);
  }
  google.usage.sync(account, usage.day, response.headers);
  if (refusal === "monthly_limit") throw new Error(sourceText("error.backend.googleAppsMonthlyLimit"));
  if (refusal !== null) throw new Error(sourceText("error.backend.googleSignInUnavailable"));
  return response;
}

async function brokerRefusal(response: Response): Promise<string | null> {
  if (response.ok) return null;
  const body = await response
    .clone()
    .json()
    .catch(() => null);
  return isDynamicRecord(body) && body.error === "openbot_broker" && isString(body.code) ? body.code : null;
}

function tokenRequest(form: URLSearchParams, clientId: string): GoogleOAuthTokenRequest | null {
  const resource = form.get("resource");
  const optional = resource ? { resource } : {};
  const grant = form.get("grant_type");
  if (grant === "authorization_code") {
    const code = form.get("code");
    const codeVerifier = form.get("code_verifier");
    const redirectUri = form.get("redirect_uri");
    if (!code || !codeVerifier || !redirectUri) return null;
    return { grant, clientId, code, codeVerifier, redirectUri, ...optional };
  }
  if (grant === "refresh_token") {
    const refreshToken = form.get("refresh_token");
    if (!refreshToken) return null;
    return { grant, clientId, refreshToken, ...optional };
  }
  return null;
}
