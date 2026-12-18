import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { InvalidRequestError } from "@modelcontextprotocol/sdk/server/auth/errors.js";
import type { FetchLike } from "@modelcontextprotocol/sdk/shared/transport.js";
import {
  OUTLOOK_CALENDAR_MCP_URL,
  OUTLOOK_CALENDAR_SLUG,
  OUTLOOK_MAIL_MCP_URL,
  OUTLOOK_MAIL_SCOPES,
  OUTLOOK_MAIL_SLUG,
  OUTLOOK_MCP_PLUGINS,
} from "@openbot/contracts/outlook-mcp";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { z } from "zod";
import { McpOAuth, type McpOAuthRecord, type McpOAuthStorage } from "../src/backend/mcp-oauth-provider";
import { McpOAuthProxy, mcpOAuthProxyRoute } from "../src/backend/mcp-oauth-proxy";
import { handleMicrosoftGraphMcpRequest } from "../src/backend/microsoft-graph-mcp";
import {
  isMicrosoftEntraIssuer,
  MICROSOFT_AUTHORIZATION_SERVER,
  MICROSOFT_CLIENT_ID,
  microsoftIssuersMatch,
  microsoftProtectedResourceMetadataUrl,
  microsoftSignIn,
  withMicrosoftProtectedResourceMetadata,
} from "../src/backend/microsoft-mcp-sign-in";
import { MARKETPLACE_APP_IDS } from "../src/backend/openbot-tools";
import { findOutlookDraft, outlookSendCardSpec, sendOutlookDraft } from "../src/backend/outlook-drafts";
import { catalogPluginServersOf } from "../src/main/analytics-plugin-catalog";

const OUT = resolve(import.meta.dirname, "../.openbot-build/outlook-mcp-e2e");

const toolsListResponseSchema = z.object({
  result: z.object({ tools: z.array(z.object({ name: z.string() })) }),
});

const toolCallResponseSchema = z.object({
  result: z.object({
    isError: z.boolean().optional(),
    content: z.array(z.object({ text: z.string() })),
  }),
});

const messageDetailSchema = z.object({
  body: z.string(),
  attachments: z.array(z.object({ name: z.string() })),
});

const protectedResourceSchema = z.object({
  resource: z.string(),
  authorization_servers: z.array(z.string()),
  scopes_supported: z.array(z.string()),
});

function rpc(method: string, params?: DynamicRecord, id = 1) {
  return JSON.stringify({ jsonrpc: "2.0", id, method, ...(params ? { params } : {}) });
}

function makeHeaders(token?: string) {
  return new Headers({
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  });
}

function memoryStorage() {
  const map = new Map<string, McpOAuthRecord>();
  const storage: McpOAuthStorage = {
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
  return { storage, map };
}

const results: Array<{ name: string; pass: boolean }> = [];

async function check(name: string, run: () => Promise<void>) {
  await run();
  results.push({ name, pass: true });
}

async function runMailMcpChecks() {
  await check("mail-mcp-unauthenticated-challenge", async () => {
    const response = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(OUTLOOK_MAIL_MCP_URL, {
        method: "POST",
        headers: makeHeaders(),
        body: rpc("initialize", { protocolVersion: "2025-06-18" }),
      }),
    );
    assert.equal(response.status, 401);
    assert.equal(
      response.headers.get("www-authenticate"),
      'Bearer resource_metadata="https://openbot.run/.well-known/oauth-protected-resource/builtin-mcp/outlook-mail/v1"',
    );
  });

  await check("mail-mcp-expired-token-challenge", async () => {
    const fakeFetch: FetchLike = async () =>
      new Response(JSON.stringify({ error: { message: "Expired" } }), { status: 401 });
    const response = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_MAIL_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("expired-token"),
          body: rpc("initialize", { protocolVersion: "2025-06-18" }),
        },
        { fetch: fakeFetch },
      ),
    );
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("www-authenticate"), 'Bearer error="invalid_token"');
  });

  await check("mail-mcp-tools-without-direct-send", async () => {
    const fakeFetch: FetchLike = async () => Response.json({ id: "user-1" });
    const init = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_MAIL_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("valid-token"),
          body: rpc("initialize", { protocolVersion: "2025-06-18" }),
        },
        { fetch: fakeFetch },
      ),
    );
    assert.equal(init.status, 200);

    const listed = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_MAIL_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("valid-token"),
          body: rpc("tools/list"),
        },
        { fetch: fakeFetch },
      ),
    );
    assert.equal(listed.status, 200);
    const body = toolsListResponseSchema.parse(await listed.json());
    const names = body.result.tools.map((tool) => tool.name);
    assert.ok(names.includes("list_messages"));
    assert.ok(names.includes("search_messages"));
    assert.ok(names.includes("create_draft"));
    assert.ok(names.includes("delete_draft"));
    assert.ok(!names.includes("send_mail"));
    assert.ok(!names.includes("send_message"));
    assert.ok(!names.includes("send_draft"));
  });

  await check("mail-mcp-list-messages-filter-orderby-and-date-normalization", async () => {
    const requestedUrls: URL[] = [];
    const fakeFetch: FetchLike = async (input) => {
      requestedUrls.push(new URL(String(input)));
      return Response.json({ value: [] });
    };

    const unfiltered = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_MAIL_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("tok-1"),
          body: rpc("tools/call", {
            name: "list_messages",
            arguments: { after: "2026-12-01", before: "2026-12-18" },
          }),
        },
        { fetch: fakeFetch },
      ),
    );
    assert.equal(unfiltered.status, 200);
    const first = requestedUrls[0];
    assert.ok(first);
    assert.equal(first.searchParams.get("$orderby"), "receivedDateTime desc");
    assert.equal(
      first.searchParams.get("$filter"),
      "receivedDateTime ge 2026-12-01T00:00:00Z and receivedDateTime le 2026-12-18T23:59:59Z",
    );

    const filtered = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_MAIL_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("tok-1"),
          body: rpc("tools/call", {
            name: "list_messages",
            arguments: { unreadOnly: true, from: "alex@example.com", after: "2026-12-10T09:30" },
          }),
        },
        { fetch: fakeFetch },
      ),
    );
    assert.equal(filtered.status, 200);
    const second = requestedUrls[1];
    assert.ok(second);
    assert.equal(second.searchParams.has("$orderby"), false);
    assert.equal(
      second.searchParams.get("$filter"),
      "isRead eq false and from/emailAddress/address eq 'alex@example.com' and receivedDateTime ge 2026-12-10T09:30:00Z",
    );

    const invalidDate = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_MAIL_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("tok-1"),
          body: rpc("tools/call", {
            name: "list_messages",
            arguments: { after: "2026-13-45" },
          }),
        },
        { fetch: fakeFetch },
      ),
    );
    const invalidPayload = toolCallResponseSchema.parse(await invalidDate.json());
    assert.equal(invalidPayload.result.isError, true);
    assert.match(invalidPayload.result.content[0]?.text ?? "", /ISO 8601/u);
  });

  await check("mail-mcp-search-and-html-detail", async () => {
    const calls: Array<{ url: string; headers: Headers; method: string }> = [];
    const fakeFetch: FetchLike = async (input, init) => {
      const url = String(input);
      calls.push({ url, headers: new Headers(init?.headers), method: init?.method ?? "GET" });
      if (new URL(url).searchParams.has("$search")) {
        return Response.json({
          value: [
            {
              id: "msg-1",
              conversationId: "conv-1",
              subject: "Quarterly Review",
              from: { emailAddress: { name: "Alex", address: "alex@example.com" } },
              receivedDateTime: "2026-12-18T10:00:00Z",
              isRead: false,
              isDraft: false,
              bodyPreview: "Please review Q4 numbers.",
            },
          ],
        });
      }
      if (url.includes("/me/messages/msg-1")) {
        return Response.json({
          id: "msg-1",
          conversationId: "conv-1",
          subject: "Quarterly Review",
          from: { emailAddress: { name: "Alex", address: "alex@example.com" } },
          toRecipients: [{ emailAddress: { address: "me@outlook.com" } }],
          body: { contentType: "html", content: "<p>Hello <b>team</b></p><p>Line 2</p>" },
          attachments: [{ id: "att-1", name: "q4.pdf", contentType: "application/pdf", size: 1024, isInline: false }],
        });
      }
      return new Response(null, { status: 404 });
    };

    const search = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_MAIL_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("tok-1"),
          body: rpc("tools/call", { name: "search_messages", arguments: { query: "quarterly review" } }),
        },
        { fetch: fakeFetch },
      ),
    );
    assert.equal(search.status, 200);
    assert.equal(calls[0]?.headers.get("consistencylevel"), "eventual");
    const searchJson = toolCallResponseSchema.parse(await search.json());
    assert.ok(searchJson.result.content[0]?.text.includes("Quarterly Review"));

    const detail = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_MAIL_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("tok-1"),
          body: rpc("tools/call", { name: "get_message", arguments: { messageId: "msg-1" } }),
        },
        { fetch: fakeFetch },
      ),
    );
    const detailJson = toolCallResponseSchema.parse(await detail.json());
    const parsed = messageDetailSchema.parse(JSON.parse(detailJson.result.content[0]?.text ?? "{}"));
    assert.equal(parsed.body, "Hello team\nLine 2");
    assert.equal(parsed.attachments[0]?.name, "q4.pdf");
  });

  await check("mail-mcp-refuses-deleting-non-draft", async () => {
    let deleted = false;
    const fakeFetch: FetchLike = async (_input, init) => {
      if (init?.method === "DELETE") {
        deleted = true;
        return new Response(null, { status: 204 });
      }
      return Response.json({ id: "msg-2", isDraft: false });
    };

    const response = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_MAIL_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("tok-1"),
          body: rpc("tools/call", { name: "delete_draft", arguments: { draftId: "msg-2" } }),
        },
        { fetch: fakeFetch },
      ),
    );
    assert.equal(deleted, false);
    const payload = toolCallResponseSchema.parse(await response.json());
    assert.equal(payload.result.isError, true);
    assert.ok(payload.result.content[0]?.text.includes("not a draft"));
  });
}

async function runCalendarMcpChecks() {
  await check("calendar-mcp-list-and-create-events", async () => {
    const seen: Array<{ url: string; method: string; prefer: string | null }> = [];
    const fakeFetch: FetchLike = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const headers = new Headers(init?.headers);
      seen.push({ url, method, prefer: headers.get("prefer") });
      if (url.includes("/me/calendarView")) {
        return Response.json({
          value: [
            {
              id: "evt-1",
              subject: "Project Sync",
              start: { dateTime: "2026-12-19T14:00:00", timeZone: "Europe/Warsaw" },
              end: { dateTime: "2026-12-19T14:30:00", timeZone: "Europe/Warsaw" },
              location: { displayName: "Teams" },
            },
          ],
        });
      }
      if (url.endsWith("/me/events") && method === "POST") {
        return Response.json({
          id: "evt-2",
          subject: "Demo",
          start: { dateTime: "2026-12-20T09:00:00", timeZone: "UTC" },
          end: { dateTime: "2026-12-20T09:30:00", timeZone: "UTC" },
        });
      }
      return new Response(null, { status: 404 });
    };

    const listResp = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_CALENDAR_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("tok-cal"),
          body: rpc("tools/call", {
            name: "list_events",
            arguments: {
              startDateTime: "2026-12-18T00:00:00Z",
              endDateTime: "2026-12-21T00:00:00Z",
              timeZone: "Europe/Warsaw",
            },
          }),
        },
        { fetch: fakeFetch },
      ),
    );
    assert.equal(listResp.status, 200);
    assert.equal(seen[0]?.prefer, 'outlook.timezone="Europe/Warsaw"');

    const createResp = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_CALENDAR_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("tok-cal"),
          body: rpc("tools/call", {
            name: "create_event",
            arguments: {
              subject: "Demo",
              startDateTime: "2026-12-20T09:00:00",
              endDateTime: "2026-12-20T09:30:00",
              attendees: [{ email: "teammate@example.com", type: "required" }],
            },
          }),
        },
        { fetch: fakeFetch },
      ),
    );
    assert.equal(createResp.status, 200);
    const created = toolCallResponseSchema.parse(await createResp.json());
    assert.ok(created.result.content[0]?.text.includes("evt-2"));

    const unicodeTzResp = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_CALENDAR_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("tok-cal"),
          body: rpc("tools/call", {
            name: "list_events",
            arguments: {
              startDateTime: "2026-12-18T00:00:00Z",
              endDateTime: "2026-12-21T00:00:00Z",
              timeZone: "Europe/Warsaw\u0007\u2014",
            },
          }),
        },
        { fetch: fakeFetch },
      ),
    );
    assert.equal(unicodeTzResp.status, 200);
    assert.equal(seen[2]?.prefer, 'outlook.timezone="Europe/Warsaw"');
  });
}

async function runSignInChecks() {
  await check("microsoft-sign-in-client-id-and-issuers", async () => {
    assert.deepEqual(microsoftSignIn({}), { clientId: MICROSOFT_CLIENT_ID });
    assert.equal(microsoftSignIn({ OPENBOT_MICROSOFT_CLIENT_ID: "not-a-uuid" }), null);
    assert.deepEqual(microsoftSignIn({ OPENBOT_MICROSOFT_CLIENT_ID: "11111111-2222-3333-4444-555555555555" }), {
      clientId: "11111111-2222-3333-4444-555555555555",
    });

    assert.equal(isMicrosoftEntraIssuer("https://login.microsoftonline.com/common/v2.0"), true);
    assert.equal(isMicrosoftEntraIssuer("https://login.microsoftonline.com/organizations/v2.0"), true);
    assert.equal(isMicrosoftEntraIssuer("https://login.microsoftonline.com/consumers/v2.0"), true);
    assert.equal(isMicrosoftEntraIssuer("https://login.microsoftonline.com/{tenantid}/v2.0"), true);
    assert.equal(
      isMicrosoftEntraIssuer("https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0"),
      true,
    );
    assert.equal(isMicrosoftEntraIssuer("https://login.microsoftonline.com/not-a-tenant-id/v2.0"), false);
    assert.equal(isMicrosoftEntraIssuer("https://evil.example/common/v2.0"), false);

    assert.equal(
      microsoftIssuersMatch(
        "https://login.microsoftonline.com/common/v2.0",
        "https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0",
      ),
      true,
    );
    assert.equal(
      microsoftIssuersMatch(
        "https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0",
        "https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0",
      ),
      true,
    );
    assert.equal(
      microsoftIssuersMatch(
        "https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0",
        "https://login.microsoftonline.com/11111111-2222-3333-4444-555555555555/v2.0",
      ),
      false,
    );
  });

  await check("microsoft-synthetic-protected-resource-metadata", async () => {
    let networkCalled = false;
    const baseFetch: FetchLike = async () => {
      networkCalled = true;
      return new Response(null, { status: 500 });
    };
    const wrapped = withMicrosoftProtectedResourceMetadata(baseFetch, OUTLOOK_MAIL_MCP_URL);
    const metadataUrl = microsoftProtectedResourceMetadataUrl(OUTLOOK_MAIL_MCP_URL);
    assert.equal(metadataUrl, "https://openbot.run/.well-known/oauth-protected-resource/builtin-mcp/outlook-mail/v1");
    if (!metadataUrl) throw new Error("Expected protected-resource metadata URL");
    const response = await wrapped(metadataUrl, { method: "GET" });
    assert.equal(networkCalled, false);
    assert.equal(response.status, 200);
    const body = protectedResourceSchema.parse(await response.json());
    assert.equal(body.resource, OUTLOOK_MAIL_MCP_URL);
    assert.deepEqual(body.authorization_servers, [MICROSOFT_AUTHORIZATION_SERVER]);
    assert.ok(body.scopes_supported.includes("Mail.ReadWrite"));
  });

  await check("microsoft-builtin-app-not-persisted-and-custom-override", async () => {
    const { storage, map } = memoryStorage();
    const oauth = new McpOAuth({
      storage,
      openExternal: async () => {},
      redirectUrl: "http://127.0.0.1:28417/mcp-auth",
      microsoftSignIn: { clientId: "11111111-2222-3333-4444-555555555555" },
    });

    assert.equal(oauth.signInApp(OUTLOOK_CALENDAR_MCP_URL), null);
    assert.equal(oauth.hasSignIn(OUTLOOK_CALENDAR_MCP_URL), true);

    const attempt = oauth.signIn(OUTLOOK_CALENDAR_MCP_URL);
    assert.ok(attempt);
    const validated = await attempt.provider.validateResourceURL?.(OUTLOOK_CALENDAR_MCP_URL, OUTLOOK_CALENDAR_MCP_URL);
    assert.equal(validated, undefined);
    await attempt.provider.saveClientInformation?.({
      client_id: "11111111-2222-3333-4444-555555555555",
      redirect_uris: ["http://127.0.0.1:28417/mcp-auth"],
      issuer: MICROSOFT_AUTHORIZATION_SERVER,
    });
    assert.equal(map.get(OUTLOOK_CALENDAR_MCP_URL), undefined);

    await Effect.runPromise(oauth.signOut(OUTLOOK_CALENDAR_MCP_URL));
    assert.equal(map.get(OUTLOOK_CALENDAR_MCP_URL), undefined);

    attempt.abandon();
    await Effect.runPromise(oauth.close());

    const rotatedOauth = new McpOAuth({
      storage,
      openExternal: async () => {},
      redirectUrl: "http://127.0.0.1:28417/mcp-auth",
      microsoftSignIn: { clientId: "22222222-3333-4444-5555-666666666666" },
    });
    assert.equal(rotatedOauth.signInApp(OUTLOOK_CALENDAR_MCP_URL), null);

    await Effect.runPromise(
      rotatedOauth.saveSignInApp(OUTLOOK_CALENDAR_MCP_URL, {
        clientId: "22222222-3333-4444-5555-666666666666",
        clientSecret: null,
        scope: "offline_access openid User.Read Calendars.Read",
      }),
    );
    const customScopedBuiltin = rotatedOauth.signInApp(OUTLOOK_CALENDAR_MCP_URL);
    assert.equal(customScopedBuiltin?.clientId, "22222222-3333-4444-5555-666666666666");
    assert.equal(customScopedBuiltin?.scope, "offline_access openid User.Read Calendars.Read");
    assert.equal(await Effect.runPromise(rotatedOauth.removeSignInApp(OUTLOOK_CALENDAR_MCP_URL)), true);
    assert.equal(rotatedOauth.signInApp(OUTLOOK_CALENDAR_MCP_URL), null);

    await Effect.runPromise(
      rotatedOauth.saveSignInApp(OUTLOOK_CALENDAR_MCP_URL, {
        clientId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        clientSecret: null,
        scope: "",
      }),
    );
    const customSummary = rotatedOauth.signInApp(OUTLOOK_CALENDAR_MCP_URL);
    assert.equal(customSummary?.clientId, "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    assert.ok(customSummary?.scope.includes("Calendars.ReadWrite"));
    assert.equal(map.get(OUTLOOK_CALENDAR_MCP_URL)?.app?.clientId, "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    await Effect.runPromise(rotatedOauth.close());
  });

  await check("microsoft-public-client-invalid-request-not-reported-as-missing-secret", async () => {
    const { storage } = memoryStorage();
    const realFetch = globalThis.fetch;
    globalThis.fetch = Object.assign(
      async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
        const url = input instanceof URL ? input.href : typeof input === "string" ? input : input.url;
        if (url === "https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration") {
          return Response.json({
            issuer: "https://login.microsoftonline.com/{tenantid}/v2.0",
            authorization_endpoint: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
            token_endpoint: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
            response_types_supported: ["code", "id_token"],
          });
        }
        if (url === "https://login.microsoftonline.com/common/oauth2/v2.0/token") {
          return Response.json(
            { error: "invalid_request", error_description: "AADSTS50011: Redirect URI mismatch." },
            { status: 400 },
          );
        }
        return realFetch(input, init);
      },
      { preconnect: realFetch.preconnect },
    );

    const oauth = new McpOAuth({
      storage,
      redirectUrl: "http://127.0.0.1:28417/mcp-auth",
      microsoftSignIn: { clientId: MICROSOFT_CLIENT_ID },
      lookup: () => Effect.succeed(["20.190.159.0"]),
      openExternal: async (url) => {
        const state = new URL(url).searchParams.get("state");
        if (state) oauth.receiveAuthorizationCode(state, "bad-redirect-code");
      },
    });

    try {
      const attempt = oauth.signIn(OUTLOOK_MAIL_MCP_URL);
      assert.ok(attempt);
      await Effect.runPromise(attempt.begin());
      const failure = await Effect.runPromise(Effect.flip(attempt.complete()));
      const cause = failure.cause;
      assert.ok(cause instanceof InvalidRequestError);
      assert.match(cause.message, /AADSTS50011/u);
      assert.doesNotMatch(cause.message, /client secret/iu);
    } finally {
      globalThis.fetch = realFetch;
      await Effect.runPromise(oauth.close());
    }
  });

  await check("microsoft-entra-pkce-refresh-and-proxy-e2e", async () => {
    const tokenRequests: Array<{ grantType: string | null; clientId: string | null; hasResource: boolean }> = [];
    const graphTokens: string[] = [];
    let openedAuthUrl: URL | null = null;

    const realFetch = globalThis.fetch;
    globalThis.fetch = Object.assign(
      async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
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
      },
      { preconnect: realFetch.preconnect },
    );

    const { storage, map } = memoryStorage();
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
      const attempt = oauth.signIn(OUTLOOK_MAIL_MCP_URL);
      if (!attempt) throw new Error("Expected Microsoft OAuth sign-in attempt");
      const redirected = await Effect.runPromise(attempt.begin());
      assert.equal(redirected, true);
      await Effect.runPromise(attempt.complete());

      if (!openedAuthUrl) throw new Error("Expected simulated Entra authorize URL");
      const authUrl: URL = openedAuthUrl;
      assert.equal(authUrl.origin, "https://login.microsoftonline.com");
      assert.equal(authUrl.pathname, "/common/oauth2/v2.0/authorize");
      assert.equal(authUrl.searchParams.get("client_id"), MICROSOFT_CLIENT_ID);
      assert.equal(authUrl.searchParams.get("code_challenge_method"), "S256");
      assert.equal(authUrl.searchParams.get("scope"), OUTLOOK_MAIL_SCOPES);
      assert.equal(authUrl.searchParams.has("resource"), false);
      assert.equal(oauth.signedIn(OUTLOOK_MAIL_MCP_URL), true);
      assert.equal(map.get(OUTLOOK_MAIL_MCP_URL)?.app, undefined);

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
      assert.equal(mcpResponse.status, 200);
      const text = await mcpResponse.text();
      assert.ok(text.includes("draft-sim-1"));
      assert.ok(text.includes("openbot.send_outlook_draft"));
      assert.deepEqual(graphTokens, ["Bearer ms-access-1", "Bearer ms-access-2"]);
      assert.deepEqual(tokenRequests, [
        { grantType: "authorization_code", clientId: MICROSOFT_CLIENT_ID, hasResource: false },
        { grantType: "refresh_token", clientId: MICROSOFT_CLIENT_ID, hasResource: false },
      ]);
    } finally {
      globalThis.fetch = realFetch;
      await Effect.runPromise(proxy.close());
      await Effect.runPromise(oauth.close());
    }
  });
}

async function runDraftSendChecks() {
  await check("outlook-draft-confirm-and-send", async () => {
    const calls: Array<{ method: string; url: string; contentType: string | null; hasBody: boolean }> = [];
    const fakeFetch: FetchLike = async (input, init) => {
      const url = String(input);
      calls.push({
        method: init?.method ?? "GET",
        url,
        contentType: new Headers(init?.headers).get("content-type"),
        hasBody: init?.body !== undefined && init?.body !== null,
      });
      if (url.endsWith("/send")) return new Response(null, { status: 202 });
      return Response.json({
        id: "draft-1",
        changeKey: "ck-1",
        conversationId: "conv-1",
        isDraft: true,
        subject: "Status update",
        from: { emailAddress: { name: "Alex", address: "alex@outlook.com" } },
        toRecipients: [{ emailAddress: { address: "team@example.com" } }],
        body: { contentType: "html", content: "<p>All green.</p>" },
        attachments: [{ name: "report.pdf", isInline: false }],
      });
    };

    const accounts = [{ name: "outlook-mail", token: "tok-1" }];
    const draft = await Effect.runPromise(findOutlookDraft(accounts, "draft-1", { fetch: fakeFetch }));
    if (!draft) throw new Error("Expected Outlook draft");
    assert.equal(draft.to, "team@example.com");
    assert.equal(draft.body, "All green.");
    assert.deepEqual(draft.attachments, ["report.pdf"]);

    const card = outlookSendCardSpec(draft);
    assert.equal(card?.type, "confirm");
    assert.deepEqual(card?.type === "confirm" ? card.actions.map((action) => action.id) : [], ["send", "cancel"]);

    const sent = await Effect.runPromise(sendOutlookDraft(draft, Effect.succeed(accounts), { fetch: fakeFetch }));
    assert.deepEqual(sent, { messageId: "draft-1", conversationId: "conv-1" });
    const sendCall = calls.find((entry) => entry.method === "POST" && entry.url.endsWith("/me/messages/draft-1/send"));
    assert.ok(sendCall);
    assert.equal(sendCall.hasBody, false);
    assert.equal(sendCall.contentType, null);
  });

  await check("outlook-graph-rejects-dot-segment-ids", async () => {
    let called = false;
    const fakeFetch: FetchLike = async () => {
      called = true;
      return Response.json({});
    };

    const badEvent = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_CALENDAR_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("tok-cal"),
          body: rpc("tools/call", {
            name: "delete_event",
            arguments: { calendarId: "cal-1", eventId: ".." },
          }),
        },
        { fetch: fakeFetch },
      ),
    );
    const badEventPayload = toolCallResponseSchema.parse(await badEvent.json());
    assert.equal(badEventPayload.result.isError, true);

    const badFolder = await Effect.runPromise(
      handleMicrosoftGraphMcpRequest(
        OUTLOOK_MAIL_MCP_URL,
        {
          method: "POST",
          headers: makeHeaders("tok-1"),
          body: rpc("tools/call", {
            name: "list_messages",
            arguments: { folder: "." },
          }),
        },
        { fetch: fakeFetch },
      ),
    );
    const badFolderPayload = toolCallResponseSchema.parse(await badFolder.json());
    assert.equal(badFolderPayload.result.isError, true);

    const badDraft = await Effect.runPromise(
      findOutlookDraft([{ name: "outlook-mail", token: "tok-1" }], "..", { fetch: fakeFetch }),
    );
    assert.equal(badDraft, null);
    assert.equal(called, false);
  });

  await check("outlook-catalog-and-marketplace-app-ids", async () => {
    assert.ok(MARKETPLACE_APP_IDS.includes(OUTLOOK_MAIL_SLUG));
    assert.ok(MARKETPLACE_APP_IDS.includes(OUTLOOK_CALENDAR_SLUG));
    const servers = catalogPluginServersOf(OUTLOOK_MCP_PLUGINS);
    assert.deepEqual(servers.map((entry) => entry.url).sort(), [OUTLOOK_CALENDAR_MCP_URL, OUTLOOK_MAIL_MCP_URL]);
  });

  await check("outlook-draft-refuses-changed-draft", async () => {
    let sentCalled = false;
    const fakeFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.endsWith("/send")) {
        sentCalled = true;
        return new Response(null, { status: 202 });
      }
      return Response.json({
        id: "draft-1",
        changeKey: "ck-modified",
        isDraft: true,
      });
    };

    const draft = {
      draftId: "draft-1",
      changeKey: "ck-original",
      conversationId: "conv-1",
      account: { name: "outlook-mail", token: "tok-1" },
      from: "alex@outlook.com",
      to: "team@example.com",
      cc: "",
      bcc: "",
      subject: "Hello",
      body: "Original text",
      bodyCut: false,
      attachments: [],
    };

    const error = await Effect.runPromise(
      Effect.flip(sendOutlookDraft(draft, Effect.succeed([draft.account]), { fetch: fakeFetch })),
    );
    assert.equal(sentCalled, false);
    assert.ok(error.message.includes("draft changed"));
  });
}

await runMailMcpChecks();
await runCalendarMcpChecks();
await runSignInChecks();
await runDraftSendChecks();

await mkdir(OUT, { recursive: true });
await writeFile(resolve(OUT, "report.json"), `${JSON.stringify({ ok: true, checks: results }, null, 2)}\n`);
process.stdout.write(`outlook-mcp-e2e: ${results.length} checks passed\n`);
