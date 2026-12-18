import type { FetchLike } from "@modelcontextprotocol/sdk/shared/transport.js";
import { OUTLOOK_CALENDAR_MCP_URL, OUTLOOK_MAIL_MCP_URL } from "@openbot/contracts/outlook-mcp";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { handleMicrosoftGraphMcpRequest } from "./microsoft-graph-mcp";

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

describe("microsoft-graph-mcp", () => {
  it("challenges unauthenticated requests with protected-resource metadata", async () => {
    const response = await handleMicrosoftGraphMcpRequest(OUTLOOK_MAIL_MCP_URL, {
      method: "POST",
      headers: makeHeaders(),
      body: rpc("initialize", { protocolVersion: "2025-06-18" }),
    });
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe(
      'Bearer resource_metadata="https://openbot.run/.well-known/oauth-protected-resource/builtin-mcp/outlook-mail/v1"',
    );
  });

  it("returns invalid_token 401 when Microsoft Graph rejects the access token", async () => {
    const fakeFetch: FetchLike = async () =>
      new Response(JSON.stringify({ error: { message: "Expired" } }), { status: 401 });
    const response = await handleMicrosoftGraphMcpRequest(
      OUTLOOK_MAIL_MCP_URL,
      {
        method: "POST",
        headers: makeHeaders("expired-token"),
        body: rpc("initialize", { protocolVersion: "2025-06-18" }),
      },
      { fetch: fakeFetch },
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe('Bearer error="invalid_token"');
  });

  it("lists Outlook Mail tools without exposing a direct send tool", async () => {
    const fakeFetch: FetchLike = async () => Response.json({ id: "user-1" });
    const init = await handleMicrosoftGraphMcpRequest(
      OUTLOOK_MAIL_MCP_URL,
      {
        method: "POST",
        headers: makeHeaders("valid-token"),
        body: rpc("initialize", { protocolVersion: "2025-06-18" }),
      },
      { fetch: fakeFetch },
    );
    expect(init.status).toBe(200);

    const listed = await handleMicrosoftGraphMcpRequest(
      OUTLOOK_MAIL_MCP_URL,
      {
        method: "POST",
        headers: makeHeaders("valid-token"),
        body: rpc("tools/list"),
      },
      { fetch: fakeFetch },
    );
    expect(listed.status).toBe(200);
    const body = toolsListResponseSchema.parse(await listed.json());
    const names = body.result.tools.map((tool) => tool.name);
    expect(names).toContain("list_messages");
    expect(names).toContain("search_messages");
    expect(names).toContain("create_draft");
    expect(names).toContain("delete_draft");
    expect(names).not.toContain("send_mail");
    expect(names).not.toContain("send_message");
    expect(names).not.toContain("send_draft");
  });

  it("searches messages with ConsistencyLevel eventual and formats HTML message detail", async () => {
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

    const search = await handleMicrosoftGraphMcpRequest(
      OUTLOOK_MAIL_MCP_URL,
      {
        method: "POST",
        headers: makeHeaders("tok-1"),
        body: rpc("tools/call", { name: "search_messages", arguments: { query: "quarterly review" } }),
      },
      { fetch: fakeFetch },
    );
    expect(search.status).toBe(200);
    expect(calls[0]?.headers.get("consistencylevel")).toBe("eventual");
    const searchJson = toolCallResponseSchema.parse(await search.json());
    expect(searchJson.result.content[0]?.text).toContain("Quarterly Review");

    const detail = await handleMicrosoftGraphMcpRequest(
      OUTLOOK_MAIL_MCP_URL,
      {
        method: "POST",
        headers: makeHeaders("tok-1"),
        body: rpc("tools/call", { name: "get_message", arguments: { messageId: "msg-1" } }),
      },
      { fetch: fakeFetch },
    );
    const detailJson = toolCallResponseSchema.parse(await detail.json());
    const parsed = messageDetailSchema.parse(JSON.parse(detailJson.result.content[0]?.text ?? "{}"));
    expect(parsed.body).toBe("Hello team\nLine 2");
    expect(parsed.attachments[0]?.name).toBe("q4.pdf");
  });

  it("refuses deleting a regular non-draft email", async () => {
    let deleted = false;
    const fakeFetch: FetchLike = async (_input, init) => {
      if (init?.method === "DELETE") {
        deleted = true;
        return new Response(null, { status: 204 });
      }
      return Response.json({ id: "msg-2", isDraft: false });
    };

    const response = await handleMicrosoftGraphMcpRequest(
      OUTLOOK_MAIL_MCP_URL,
      {
        method: "POST",
        headers: makeHeaders("tok-1"),
        body: rpc("tools/call", { name: "delete_draft", arguments: { draftId: "msg-2" } }),
      },
      { fetch: fakeFetch },
    );
    expect(deleted).toBe(false);
    const payload = toolCallResponseSchema.parse(await response.json());
    expect(payload.result.isError).toBe(true);
    expect(payload.result.content[0]?.text).toContain("not a draft");
  });

  it("lists and creates Outlook Calendar events with timezone header", async () => {
    const seen: Array<{ url: string; method: string; prefer: string | null; body: unknown }> = [];
    const fakeFetch: FetchLike = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const headers = new Headers(init?.headers);
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
      seen.push({ url, method, prefer: headers.get("prefer"), body });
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

    const listResp = await handleMicrosoftGraphMcpRequest(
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
    );
    expect(listResp.status).toBe(200);
    expect(seen[0]?.prefer).toBe('outlook.timezone="Europe/Warsaw"');

    const createResp = await handleMicrosoftGraphMcpRequest(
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
    );
    expect(createResp.status).toBe(200);
    const created = toolCallResponseSchema.parse(await createResp.json());
    expect(created.result.content[0]?.text).toContain("evt-2");
  });
});
