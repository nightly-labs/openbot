import type { FetchLike } from "@modelcontextprotocol/sdk/shared/transport.js";
import { withoutMcpAccountFragment } from "@openbot/contracts/mcp-accounts";
import { OUTLOOK_MCP_SCOPES } from "@openbot/contracts/outlook-mcp";

export const MICROSOFT_AUTHORIZATION_SERVER = "https://login.microsoftonline.com/common/v2.0";

const MICROSOFT_ENTRA_HOST = "login.microsoftonline.com";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const MICROSOFT_ENTRA_META_SEGMENTS = new Set(["common", "organizations", "consumers", "{tenantid}", "%7btenantid%7d"]);
const MICROSOFT_ENTRA_PATH = /^\/([^/]+)\/v2\.0\/?$/iu;
const WELL_KNOWN_PROTECTED_RESOURCE_PREFIX = "/.well-known/oauth-protected-resource";

export const MICROSOFT_CLIENT_ID = "178534fd-cf75-4eec-9579-fdfe51ae459a";

export interface MicrosoftSignIn {
  clientId: string;
}

export function microsoftSignIn(env: NodeJS.ProcessEnv = process.env): MicrosoftSignIn | null {
  const clientId = env.OPENBOT_MICROSOFT_CLIENT_ID?.trim() || MICROSOFT_CLIENT_ID;
  if (!UUID_PATTERN.test(clientId)) return null;
  return { clientId };
}

export function microsoftScopeForResource(resource: string): string | undefined {
  const key = normalizeOutlookBase(resource);
  return Object.hasOwn(OUTLOOK_MCP_SCOPES, key) ? OUTLOOK_MCP_SCOPES[key] : undefined;
}

export function isMicrosoftSignInApp(
  resource: string,
  app: { clientId?: string | undefined; clientSecret?: string | undefined; scope?: string | undefined },
  microsoft: MicrosoftSignIn | undefined,
): boolean {
  const defaultScope = microsoftScopeForResource(resource);
  return (
    microsoft !== undefined &&
    defaultScope !== undefined &&
    app.clientSecret === undefined &&
    app.clientId === microsoft.clientId &&
    (!app.scope || app.scope === defaultScope)
  );
}

function microsoftEntraTenantSegment(issuer: string | undefined): string | null {
  if (!issuer) return null;
  const parsed = URL.parse(issuer);
  if (parsed === null || parsed.protocol !== "https:" || parsed.hostname.toLowerCase() !== MICROSOFT_ENTRA_HOST) {
    return null;
  }
  const match = MICROSOFT_ENTRA_PATH.exec(parsed.pathname);
  const segment = match?.[1]?.toLowerCase() ?? null;
  if (segment === null) return null;
  return MICROSOFT_ENTRA_META_SEGMENTS.has(segment) || UUID_PATTERN.test(segment) ? segment : null;
}

export function isMicrosoftEntraIssuer(issuer: string | undefined): boolean {
  return microsoftEntraTenantSegment(issuer) !== null;
}

export function microsoftIssuersMatch(left: string, right: string): boolean {
  const leftTenant = microsoftEntraTenantSegment(left);
  const rightTenant = microsoftEntraTenantSegment(right);
  if (leftTenant === null || rightTenant === null) return false;
  if (MICROSOFT_ENTRA_META_SEGMENTS.has(leftTenant) || MICROSOFT_ENTRA_META_SEGMENTS.has(rightTenant)) return true;
  return leftTenant === rightTenant;
}

export function microsoftProtectedResourceMetadataUrl(resource: string): string | null {
  const base = normalizeOutlookBase(resource);
  if (microsoftScopeForResource(base) === undefined) return null;
  const parsed = new URL(base);
  return `${parsed.origin}${WELL_KNOWN_PROTECTED_RESOURCE_PREFIX}${parsed.pathname}`;
}

function microsoftProtectedResourceMetadataResponse(base: string, scope: string): Response {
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
      return microsoftProtectedResourceMetadataResponse(base, scope);
    }
    return fetchFn(input, init);
  };
}

function normalizeOutlookBase(url: string): string {
  return withoutMcpAccountFragment(url.trim()).replace(/\/+$/u, "");
}
