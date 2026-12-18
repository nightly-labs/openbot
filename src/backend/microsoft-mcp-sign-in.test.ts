import { OUTLOOK_CALENDAR_MCP_URL, OUTLOOK_MAIL_MCP_URL, OUTLOOK_MAIL_SCOPES } from "@openbot/contracts/outlook-mcp";
import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { McpOAuth, type McpOAuthRecord, type McpOAuthStorage } from "./mcp-oauth-provider";
import { McpOAuthProxy, mcpOAuthProxyRoute } from "./mcp-oauth-proxy";
import {
  isMicrosoftEntraIssuer,
  MICROSOFT_AUTHORIZATION_SERVER,
  MICROSOFT_CLIENT_ID,
  microsoftIssuersMatch,
  microsoftProtectedResourceMetadataUrl,
  microsoftSignIn,
  withMicrosoftProtectedResourceMetadata,
} from "./microsoft-mcp-sign-in";

function memoryStorage(): McpOAuthStorage {
  const map = new Map<string, McpOAuthRecord>();
  return {
    read: (key) => map.get(key) ?? null,
    write: (key, record) =>
      Effect.sync(() => {
        map.set(key, record);
      }),
    clear: (key) =>
      Effect.sync(() => {
        map.delete(key);
      }),
  };
}

describe("microsoft-mcp-sign-in", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the built-in Microsoft client ID by default and validates OPENBOT_MICROSOFT_CLIENT_ID overrides", () => {
    expect(microsoftSignIn({})).toEqual({ clientId: MICROSOFT_CLIENT_ID });
    expect(microsoftSignIn({ OPENBOT_MICROSOFT_CLIENT_ID: "not-a-uuid" })).toBeNull();
    expect(microsoftSignIn({ OPENBOT_MICROSOFT_CLIENT_ID: "11111111-2222-3333-4444-555555555555" })).toEqual({
      clientId: "11111111-2222-3333-4444-555555555555",
    });
  });

  it("matches Entra v2 tenant and multi-tenant issuers while rejecting non-Entra hosts", () => {
    expect(isMicrosoftEntraIssuer("https://login.microsoftonline.com/common/v2.0")).toBe(true);
    expect(isMicrosoftEntraIssuer("https://login.microsoftonline.com/organizations/v2.0")).toBe(true);
    expect(isMicrosoftEntraIssuer("https://login.microsoftonline.com/consumers/v2.0")).toBe(true);
    expect(isMicrosoftEntraIssuer("https://login.microsoftonline.com/{tenantid}/v2.0")).toBe(true);
    expect(isMicrosoftEntraIssuer("https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0")).toBe(
      true,
    );
    expect(isMicrosoftEntraIssuer("https://evil.example/common/v2.0")).toBe(false);
    expect(
      microsoftIssuersMatch(
        "https://login.microsoftonline.com/common/v2.0",
        "https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0",
      ),
    ).toBe(true);
  });

  it("serves synthetic protected-resource metadata for built-in Outlook URLs without network calls", async () => {
    let networkCalled = false;
    const baseFetch = async () => {
      networkCalled = true;
      return new Response(null, { status: 500 });
    };
    const wrapped = withMicrosoftProtectedResourceMetadata(baseFetch, OUTLOOK_MAIL_MCP_URL);
    const metadataUrl = microsoftProtectedResourceMetadataUrl(OUTLOOK_MAIL_MCP_URL);
    expect(metadataUrl).toBe("https://openbot.run/.well-known/oauth-protected-resource/builtin-mcp/outlook-mail/v1");
    if (!metadataUrl) throw new Error("Expected protected-resource metadata URL");
    const response = await wrapped(metadataUrl, { method: "GET" });
    expect(networkCalled).toBe(false);
    expect(response.status).toBe(200);
    const body = z
      .object({
        resource: z.string(),
        authorization_servers: z.array(z.string()),
        scopes_supported: z.array(z.string()),
      })
      .parse(await response.json());
    expect(body.resource).toBe(OUTLOOK_MAIL_MCP_URL);
    expect(body.authorization_servers).toEqual([MICROSOFT_AUTHORIZATION_SERVER]);
    expect(body.scopes_supported).toContain("Mail.ReadWrite");
  });

  it("fills default Outlook scopes when a user saves a custom Entra client ID without scopes", async () => {
    const storage = memoryStorage();
    const oauth = new McpOAuth({
      storage,
      openExternal: async () => {},
      redirectUrl: "http://127.0.0.1:28417/mcp-auth",
    });

    await Effect.runPromise(
      oauth.saveSignInApp(OUTLOOK_MAIL_MCP_URL, {
        clientId: "11111111-2222-3333-4444-555555555555",
        clientSecret: null,
        scope: "",
      }),
    );

    const summary = oauth.signInApp(OUTLOOK_MAIL_MCP_URL);
    expect(summary).toEqual({
      clientId: "11111111-2222-3333-4444-555555555555",
      secretSaved: false,
      scope: OUTLOOK_MAIL_SCOPES,
    });
    expect(oauth.needsSignIn(OUTLOOK_MAIL_MCP_URL)).toBe(true);
    expect(oauth.hasSignIn(OUTLOOK_MAIL_MCP_URL)).toBe(true);
    await Effect.runPromise(oauth.close());
  });

  it("hides the built-in Microsoft client from signInApp while allowing a custom override", async () => {
    const storage = memoryStorage();
    const oauth = new McpOAuth({
      storage,
      openExternal: async () => {},
      redirectUrl: "http://127.0.0.1:28417/mcp-auth",
      microsoftSignIn: { clientId: "11111111-2222-3333-4444-555555555555" },
    });

    expect(oauth.signInApp(OUTLOOK_CALENDAR_MCP_URL)).toBeNull();
    expect(oauth.hasSignIn(OUTLOOK_CALENDAR_MCP_URL)).toBe(true);

    await Effect.runPromise(
      oauth.saveSignInApp(OUTLOOK_CALENDAR_MCP_URL, {
        clientId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        clientSecret: null,
        scope: "",
      }),
    );

    expect(oauth.signInApp(OUTLOOK_CALENDAR_MCP_URL)?.clientId).toBe("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    expect(oauth.signInApp(OUTLOOK_CALENDAR_MCP_URL)?.scope).toContain("Calendars.ReadWrite");
    await Effect.runPromise(oauth.close());
  });

  it("omits RFC 8707 resource parameter for Outlook Entra sign-in", async () => {
    const storage = memoryStorage();
    const oauth = new McpOAuth({
      storage,
      openExternal: async () => {},
      redirectUrl: "http://127.0.0.1:28417/mcp-auth",
      microsoftSignIn: { clientId: "11111111-2222-3333-4444-555555555555" },
    });
    const attempt = oauth.signIn(OUTLOOK_MAIL_MCP_URL);
    expect(attempt).not.toBeNull();
    expect(attempt?.provider.validateResourceURL).toBeDefined();
    const validated = await attempt?.provider.validateResourceURL?.(OUTLOOK_MAIL_MCP_URL, OUTLOOK_MAIL_MCP_URL);
    expect(validated).toBeUndefined();
    attempt?.abandon();
    await Effect.runPromise(oauth.close());
  });

  it("runs simulated Entra PKCE sign-in, 401 token refresh, and Outlook Mail MCP proxy tool call end to end", async () => {
    const tokenRequests: Array<{ grantType: string | null; clientId: string | null; hasResource: boolean }> = [];
    const graphTokens: string[] = [];
    let openedAuthUrl: URL | null = null;

    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const url = input instanceof URL ? input.href : typeof input === "string" ? input : input.url;
      if (url.startsWith("http://127.0.0.1:")) return realFetch(input, init);
      if (url === "https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration") {
        return Response.json({
          issuer: "https://login.microsoftonline.com/{tenantid}/v2.0",
          authorization_endpoint: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
          token_endpoint: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
          response_types_supported: ["code", "id_token"],
        });
      }
      if (url === "https://login.microsoftonline.com/common/oauth2/v2.0/token") {
        const params = new URLSearchParams(typeof init?.body === "string" ? init.body : String(init?.body ?? ""));
        const grantType = params.get("grant_type");
        tokenRequests.push({
          grantType,
          clientId: params.get("client_id"),
          hasResource: params.has("resource"),
        });
        if (grantType === "authorization_code") {
          return Response.json({
            token_type: "Bearer",
            access_token: "ms-access-1",
            refresh_token: "ms-refresh-1",
            expires_in: 3600,
            scope: OUTLOOK_MAIL_SCOPES,
          });
        }
        if (grantType === "refresh_token") {
          return Response.json({
            token_type: "Bearer",
            access_token: "ms-access-2",
            refresh_token: "ms-refresh-2",
            expires_in: 3600,
            scope: OUTLOOK_MAIL_SCOPES,
          });
        }
        return new Response(null, { status: 400 });
      }
      if (url.startsWith("https://graph.microsoft.com/v1.0/")) {
        const auth = new Headers(init?.headers).get("authorization") ?? "";
        graphTokens.push(auth);
        if (auth === "Bearer ms-access-1") {
          return Response.json({ error: { message: "Expired" } }, { status: 401 });
        }
        if (url.endsWith("/me/messages") && init?.method === "POST") {
          return Response.json({
            id: "draft-sim-1",
            subject: "Simulated Draft",
            toRecipients: [{ emailAddress: { address: "user@example.com" } }],
            webLink: "https://outlook.live.com/mail/draft-sim-1",
          });
        }
        return Response.json({ id: "user-1" });
      }
      return new Response(null, { status: 404 });
    });

    const storage = memoryStorage();
    const oauth = new McpOAuth({
      storage,
      redirectUrl: "http://127.0.0.1:28417/mcp-auth",
      microsoftSignIn: { clientId: MICROSOFT_CLIENT_ID },
      lookup: () => Effect.succeed(["20.190.159.0"]),
      openExternal: async (url) => {
        openedAuthUrl = new URL(url);
        const state = openedAuthUrl.searchParams.get("state");
        if (state) oauth.receiveAuthorizationCode(state, "sim-auth-code");
      },
    });

    const attempt = oauth.signIn(OUTLOOK_MAIL_MCP_URL);
    if (!attempt) throw new Error("Expected Microsoft OAuth sign-in attempt");
    const redirected = await Effect.runPromise(attempt.begin());
    expect(redirected).toBe(true);
    await Effect.runPromise(attempt.complete());

    if (!openedAuthUrl) throw new Error("Expected simulated Entra authorize URL");
    const authUrl: URL = openedAuthUrl;
    expect(authUrl.origin).toBe("https://login.microsoftonline.com");
    expect(authUrl.pathname).toBe("/common/oauth2/v2.0/authorize");
    expect(authUrl.searchParams.get("client_id")).toBe(MICROSOFT_CLIENT_ID);
    expect(authUrl.searchParams.get("code_challenge_method")).toBe("S256");
    expect(authUrl.searchParams.get("scope")).toBe(OUTLOOK_MAIL_SCOPES);
    expect(authUrl.searchParams.has("resource")).toBe(false);
    expect(oauth.signedIn(OUTLOOK_MAIL_MCP_URL)).toBe(true);

    const routeId = mcpOAuthProxyRoute("srv-outlook-1", OUTLOOK_MAIL_MCP_URL);
    const proxy = new McpOAuthProxy({
      settings: null,
      target: (route) =>
        route === routeId
          ? oauth
              .accessToken(OUTLOOK_MAIL_MCP_URL)
              .pipe(
                Effect.map((token) =>
                  token ? { url: OUTLOOK_MAIL_MCP_URL, name: "outlook-mail", headers: [], token } : null,
                ),
              )
          : Effect.succeed(null),
      refresh: (url, rejected) => oauth.refreshAccessToken(url, rejected),
      scopeRefused: () => Effect.void,
      signInEnded: (url) => !oauth.signedIn(url),
    });

    try {
      const endpoint = await Effect.runPromise(proxy.route(routeId));
      const mcpResponse = await realFetch(endpoint.url, {
        method: "POST",
        headers: {
          authorization: `Bearer ${endpoint.bearer}`,
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name: "create_draft",
            arguments: { to: ["user@example.com"], subject: "Simulated Draft", body: "Hello" },
          },
        }),
      });
      expect(mcpResponse.status).toBe(200);
      const text = await mcpResponse.text();
      expect(text).toContain("draft-sim-1");
      expect(text).toContain("openbot.send_outlook_draft");
      expect(graphTokens).toEqual(["Bearer ms-access-1", "Bearer ms-access-2"]);
      expect(tokenRequests).toEqual([
        { grantType: "authorization_code", clientId: MICROSOFT_CLIENT_ID, hasResource: false },
        { grantType: "refresh_token", clientId: MICROSOFT_CLIENT_ID, hasResource: false },
      ]);
    } finally {
      await Effect.runPromise(proxy.close());
      await Effect.runPromise(oauth.close());
    }
  });
});
