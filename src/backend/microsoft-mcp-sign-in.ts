import type { FetchLike } from "@modelcontextprotocol/sdk/shared/transport.js";
import { withoutMcpAccountFragment } from "@openbot/contracts/mcp-accounts";
import { OUTLOOK_MCP_SCOPES } from "@openbot/contracts/outlook-mcp";

export const MICROSOFT_AUTHORIZATION_SERVER = "https://login.microsoftonline.com/common/v2.0";

const MICROSOFT_ENTRA_HOST = "login.microsoftonline.com";
const MICROSOFT_ENTRA_PATH =
  /^\/(?:common|organizations|consumers|\{tenantid\}|%7Btenantid%7D|[0-9a-f-]{36})\/v2\.0\/?$/iu;
const MICROSOFT_CLIENT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const WELL_KNOWN_PROTECTED_RESOURCE_PREFIX = "/.well-known/oauth-protected-resource";

export const MICROSOFT_CLIENT_ID = "178534fd-cf75-4eec-9579-fdfe51ae459a";

export interface MicrosoftSignIn {
  clientId: string;
}

export function microsoftSignIn(env: NodeJS.ProcessEnv = process.env): MicrosoftSignIn | null {
  const clientId = env.OPENBOT_MICROSOFT_CLIENT_ID?.trim() || MICROSOFT_CLIENT_ID;
  if (!MICROSOFT_CLIENT_ID_PATTERN.test(clientId)) return null;
  return { clientId };
}

export function microsoftScopeForResource(resource: string): string | undefined {
  const key = normalizeOutlookBase(resource);
  return Object.hasOwn(OUTLOOK_MCP_SCOPES, key) ? OUTLOOK_MCP_SCOPES[key] : undefined;
}

export function isMicrosoftSignInApp(
  resource: string,
  app: { clientId?: string | undefined; clientSecret?: string | undefined },
  microsoft: MicrosoftSignIn | undefined,
): boolean {
  return (
    microsoft !== undefined &&
    microsoftScopeForResource(resource) !== undefined &&
    app.clientSecret === undefined &&
    app.clientId === microsoft.clientId
  );
}

export function isMicrosoftEntraIssuer(issuer: string | undefined): boolean {
  if (!issuer) return false;
  const parsed = URL.parse(issuer);
  return (
    parsed !== null &&
    parsed.protocol === "https:" &&
    parsed.hostname.toLowerCase() === MICROSOFT_ENTRA_HOST &&
    MICROSOFT_ENTRA_PATH.test(parsed.pathname)
  );
}

export function microsoftIssuersMatch(left: string, right: string): boolean {
  return isMicrosoftEntraIssuer(left) && isMicrosoftEntraIssuer(right);
}

export function microsoftProtectedResourceMetadataUrl(resource: string): string | null {
  const base = normalizeOutlookBase(resource);
  if (microsoftScopeForResource(base) === undefined) return null;
  const parsed = new URL(base);
  return `${parsed.origin}${WELL_KNOWN_PROTECTED_RESOURCE_PREFIX}${parsed.pathname}`;
}

export function microsoftProtectedResourceMetadataResponse(resource: string): Response | null {
  const base = normalizeOutlookBase(resource);
  const scope = microsoftScopeForResource(base);
  if (scope === undefined) return null;
  return Response.json({
    resource: base,
    authorization_servers: [MICROSOFT_AUTHORIZATION_SERVER],
    scopes_supported: scope.split(/\s+/u).filter(Boolean),
    bearer_methods_supported: ["header"],
  });
}

export function withMicrosoftProtectedResourceMetadata(fetchFn: FetchLike, resource: string): FetchLike {
  const base = normalizeOutlookBase(resource);
  const scope = microsoftScopeForResource(base);
  if (scope === undefined) return fetchFn;
  const origin = new URL(base).origin;
  const expectedPath = `${WELL_KNOWN_PROTECTED_RESOURCE_PREFIX}${new URL(base).pathname}`;
  return async (input, init) => {
    const method = (init?.method ?? "GET").toUpperCase();
    const target = URL.parse(input instanceof URL ? input.href : String(input));
    if (
      method === "GET" &&
      target !== null &&
      target.origin === origin &&
      (target.pathname === expectedPath || target.pathname === WELL_KNOWN_PROTECTED_RESOURCE_PREFIX)
    ) {
      return Response.json({
        resource: base,
        authorization_servers: [MICROSOFT_AUTHORIZATION_SERVER],
        scopes_supported: scope.split(/\s+/u).filter(Boolean),
        bearer_methods_supported: ["header"],
      });
    }
    return fetchFn(input, init);
  };
}

function normalizeOutlookBase(url: string): string {
  return withoutMcpAccountFragment(url.trim()).replace(/\/+$/u, "");
}
