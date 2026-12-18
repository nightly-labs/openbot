import type { FetchLike } from "@modelcontextprotocol/sdk/shared/transport.js";
import { isOutlookMcpUrl, type OutlookMcpKind, outlookMcpKind } from "@openbot/contracts/outlook-mcp";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Schema } from "effect";
import { z } from "zod";
import { runCauseEffect } from "./effect-boundary";
import { readLimitedBody } from "./limited-body";
import { type McpOperationError, mcpFailure } from "./mcp-effects";
import { microsoftProtectedResourceMetadataUrl, withMicrosoftProtectedResourceMetadata } from "./microsoft-mcp-sign-in";

export const MICROSOFT_GRAPH_API_URL = "https://graph.microsoft.com/v1.0";

const GRAPH_BODY_LIMIT = 4 * 1024 * 1024;
const GRAPH_TIMEOUT_MS = 25_000;
const MAX_BODY_CHARS = 24_000;
const PROTOCOL_VERSION = "2025-06-18";

export interface MicrosoftGraphMcpOptions {
  apiUrl?: string;
  fetch?: FetchLike;
}

interface GraphRequestInput {
  method: string;
  headers: Headers;
  body: Uint8Array | string | null;
  signal?: AbortSignal | undefined;
}

interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: DynamicRecord;
}

interface GraphDraftPatch {
  subject?: string;
  body?: { contentType: "Text" | "HTML"; content: string };
  toRecipients?: Array<{ emailAddress: { address: string } }>;
  ccRecipients?: Array<{ emailAddress: { address: string } }>;
  bccRecipients?: Array<{ emailAddress: { address: string } }>;
}

interface GraphMessagePatch {
  isRead?: boolean;
  flag?: { flagStatus: "notFlagged" | "flagged" | "complete" };
  categories?: string[];
}

interface GraphAttendeePayload {
  emailAddress: { address: string; name?: string };
  type: "required" | "optional" | "resource";
}

interface GraphEventPayload {
  subject?: string;
  start?: { dateTime: string; timeZone: string };
  end?: { dateTime: string; timeZone: string };
  body?: { contentType: "Text" | "HTML"; content: string };
  location?: { displayName: string };
  attendees?: GraphAttendeePayload[];
  isAllDay?: boolean;
  isOnlineMeeting?: boolean;
}

interface GraphRespondPayload {
  sendResponse: boolean;
  comment?: string;
}

const OUTLOOK_MAIL_TOOLS: readonly McpToolDefinition[] = [
  {
    name: "list_folders",
    description: "List Outlook mail folders with unread and total message counts.",
    inputSchema: {
      type: "object",
      properties: {
        top: { type: "integer", minimum: 1, maximum: 100, description: "Maximum number of folders to return." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "list_messages",
    description: "List email messages in an Outlook folder (defaults to Inbox).",
    inputSchema: {
      type: "object",
      properties: {
        folder: {
          type: "string",
          description:
            "Well-known folder name (inbox, sentitems, drafts, archive, deleteditems, junkemail) or folder ID.",
        },
        top: { type: "integer", minimum: 1, maximum: 50, description: "Maximum number of messages (default 20)." },
        skip: { type: "integer", minimum: 0, maximum: 500, description: "Number of messages to skip." },
        unreadOnly: { type: "boolean", description: "Return only unread messages." },
        from: { type: "string", description: "Filter by exact sender email address." },
        after: { type: "string", description: "Return messages received on or after this ISO 8601 date-time." },
        before: { type: "string", description: "Return messages received on or before this ISO 8601 date-time." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "search_messages",
    description: "Search email messages across the Outlook mailbox using Microsoft Graph search syntax.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search text or KQL query (for example: from:alex subject:budget)." },
        top: { type: "integer", minimum: 1, maximum: 50, description: "Maximum number of messages (default 20)." },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "get_message",
    description: "Read the full content, headers, and attachment metadata of one Outlook message.",
    inputSchema: {
      type: "object",
      properties: {
        messageId: { type: "string", description: "Outlook message ID." },
      },
      required: ["messageId"],
      additionalProperties: false,
    },
  },
  {
    name: "get_conversation",
    description: "Read all messages in an Outlook email thread by conversationId.",
    inputSchema: {
      type: "object",
      properties: {
        conversationId: { type: "string", description: "Outlook conversationId from a message." },
        top: { type: "integer", minimum: 1, maximum: 25, description: "Maximum number of messages (default 20)." },
      },
      required: ["conversationId"],
      additionalProperties: false,
    },
  },
  {
    name: "list_drafts",
    description: "List email drafts in the Outlook Drafts folder.",
    inputSchema: {
      type: "object",
      properties: {
        top: { type: "integer", minimum: 1, maximum: 50, description: "Maximum number of drafts (default 20)." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "create_draft",
    description:
      "Create a new Outlook email draft or a reply draft. Does not send the email; call openbot.send_outlook_draft with the returned draftId to ask the user to send it.",
    inputSchema: {
      type: "object",
      properties: {
        to: { type: "array", items: { type: "string" }, description: "Recipient email addresses." },
        cc: { type: "array", items: { type: "string" }, description: "CC email addresses." },
        bcc: { type: "array", items: { type: "string" }, description: "BCC email addresses." },
        subject: { type: "string", description: "Email subject line." },
        body: { type: "string", description: "Email body text or HTML." },
        bodyType: { type: "string", enum: ["text", "html"], description: "Body format (default text)." },
        replyToMessageId: { type: "string", description: "Optional message ID to create a reply draft for." },
        replyAll: { type: "boolean", description: "When replyToMessageId is set, reply to all recipients." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "update_draft",
    description: "Update an existing Outlook email draft. Refuses non-draft messages.",
    inputSchema: {
      type: "object",
      properties: {
        draftId: { type: "string", description: "Outlook draft message ID." },
        to: { type: "array", items: { type: "string" }, description: "Replacement To recipient email addresses." },
        cc: { type: "array", items: { type: "string" }, description: "Replacement CC recipient email addresses." },
        bcc: { type: "array", items: { type: "string" }, description: "Replacement BCC recipient email addresses." },
        subject: { type: "string", description: "Updated subject line." },
        body: { type: "string", description: "Updated body content." },
        bodyType: { type: "string", enum: ["text", "html"], description: "Body format (default text)." },
      },
      required: ["draftId"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_draft",
    description: "Delete an Outlook draft message. Refuses regular non-draft emails.",
    inputSchema: {
      type: "object",
      properties: {
        draftId: { type: "string", description: "Outlook draft message ID." },
      },
      required: ["draftId"],
      additionalProperties: false,
    },
  },
  {
    name: "move_message",
    description:
      "Move an Outlook email message to another folder (for example archive, deleteditems, inbox, junkemail, or a folder ID).",
    inputSchema: {
      type: "object",
      properties: {
        messageId: { type: "string", description: "Outlook message ID." },
        destinationFolder: { type: "string", description: "Destination well-known folder name or folder ID." },
      },
      required: ["messageId", "destinationFolder"],
      additionalProperties: false,
    },
  },
  {
    name: "update_message",
    description: "Mark an Outlook email message read or unread, update its flag status, or set categories.",
    inputSchema: {
      type: "object",
      properties: {
        messageId: { type: "string", description: "Outlook message ID." },
        isRead: { type: "boolean", description: "Set read or unread state." },
        flagStatus: {
          type: "string",
          enum: ["notFlagged", "flagged", "complete"],
          description: "Set message flag status.",
        },
        categories: { type: "array", items: { type: "string" }, description: "Set Outlook categories." },
      },
      required: ["messageId"],
      additionalProperties: false,
    },
  },
];

const OUTLOOK_CALENDAR_TOOLS: readonly McpToolDefinition[] = [
  {
    name: "list_calendars",
    description: "List the user's Outlook calendars.",
    inputSchema: {
      type: "object",
      properties: {
        top: { type: "integer", minimum: 1, maximum: 50, description: "Maximum number of calendars." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "list_events",
    description: "List Outlook calendar events in a date-time range, expanding recurring events.",
    inputSchema: {
      type: "object",
      properties: {
        startDateTime: {
          type: "string",
          description: "Range start in ISO 8601 format (for example 2026-12-18T00:00:00Z).",
        },
        endDateTime: {
          type: "string",
          description: "Range end in ISO 8601 format (for example 2026-12-25T00:00:00Z).",
        },
        calendarId: { type: "string", description: "Optional calendar ID (defaults to primary calendar)." },
        timeZone: {
          type: "string",
          description: "Optional IANA or Windows time zone name (for example UTC or America/New_York).",
        },
        top: { type: "integer", minimum: 1, maximum: 100, description: "Maximum number of events (default 50)." },
      },
      required: ["startDateTime", "endDateTime"],
      additionalProperties: false,
    },
  },
  {
    name: "get_event",
    description: "Read the full details of one Outlook calendar event.",
    inputSchema: {
      type: "object",
      properties: {
        eventId: { type: "string", description: "Outlook event ID." },
        calendarId: { type: "string", description: "Optional calendar ID." },
        timeZone: { type: "string", description: "Optional time zone for returned event times." },
      },
      required: ["eventId"],
      additionalProperties: false,
    },
  },
  {
    name: "create_event",
    description: "Create a new Outlook calendar event.",
    inputSchema: {
      type: "object",
      properties: {
        subject: { type: "string", description: "Event title." },
        startDateTime: { type: "string", description: "Event start date-time (ISO 8601)." },
        endDateTime: { type: "string", description: "Event end date-time (ISO 8601)." },
        timeZone: { type: "string", description: "Time zone for start and end (default UTC)." },
        calendarId: { type: "string", description: "Optional calendar ID." },
        body: { type: "string", description: "Optional event description." },
        bodyType: { type: "string", enum: ["text", "html"], description: "Description format (default text)." },
        location: { type: "string", description: "Optional location display name." },
        attendees: {
          type: "array",
          items: {
            type: "object",
            properties: {
              email: { type: "string" },
              name: { type: "string" },
              type: { type: "string", enum: ["required", "optional", "resource"] },
            },
            required: ["email"],
            additionalProperties: false,
          },
          description: "Optional list of attendees.",
        },
        isAllDay: { type: "boolean", description: "Mark the event as an all-day event." },
        isOnlineMeeting: { type: "boolean", description: "Attach an online meeting link when supported." },
      },
      required: ["subject", "startDateTime", "endDateTime"],
      additionalProperties: false,
    },
  },
  {
    name: "update_event",
    description: "Update an existing Outlook calendar event.",
    inputSchema: {
      type: "object",
      properties: {
        eventId: { type: "string", description: "Outlook event ID." },
        calendarId: { type: "string", description: "Optional calendar ID." },
        subject: { type: "string", description: "Updated title." },
        startDateTime: { type: "string", description: "Updated start date-time." },
        endDateTime: { type: "string", description: "Updated end date-time." },
        timeZone: { type: "string", description: "Time zone for updated start and end (default UTC)." },
        body: { type: "string", description: "Updated description." },
        bodyType: { type: "string", enum: ["text", "html"], description: "Description format (default text)." },
        location: { type: "string", description: "Updated location display name." },
        attendees: {
          type: "array",
          items: {
            type: "object",
            properties: {
              email: { type: "string" },
              name: { type: "string" },
              type: { type: "string", enum: ["required", "optional", "resource"] },
            },
            required: ["email"],
            additionalProperties: false,
          },
          description: "Replacement list of attendees.",
        },
        isAllDay: { type: "boolean", description: "Set all-day flag." },
        isOnlineMeeting: { type: "boolean", description: "Enable or disable online meeting link." },
      },
      required: ["eventId"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_event",
    description: "Delete or cancel an Outlook calendar event.",
    inputSchema: {
      type: "object",
      properties: {
        eventId: { type: "string", description: "Outlook event ID." },
        calendarId: { type: "string", description: "Optional calendar ID." },
      },
      required: ["eventId"],
      additionalProperties: false,
    },
  },
  {
    name: "respond_to_event",
    description: "Accept, tentatively accept, or decline an Outlook calendar invitation.",
    inputSchema: {
      type: "object",
      properties: {
        eventId: { type: "string", description: "Outlook event ID." },
        action: { type: "string", enum: ["accept", "tentativelyAccept", "decline"] },
        comment: { type: "string", description: "Optional reply note to the organizer." },
        sendResponse: { type: "boolean", description: "Send the response to the organizer (default true)." },
      },
      required: ["eventId", "action"],
      additionalProperties: false,
    },
  },
  {
    name: "find_free_busy",
    description: "Check free/busy schedules for one or more email addresses in a time window.",
    inputSchema: {
      type: "object",
      properties: {
        schedules: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 20 },
        startDateTime: { type: "string", description: "Window start date-time." },
        endDateTime: { type: "string", description: "Window end date-time." },
        timeZone: { type: "string", description: "Time zone (default UTC)." },
        availabilityViewInterval: {
          type: "integer",
          minimum: 5,
          maximum: 1440,
          description: "Slot size in minutes (default 30).",
        },
      },
      required: ["schedules", "startDateTime", "endDateTime"],
      additionalProperties: false,
    },
  },
];

export function withMicrosoftGraphMcpFetch(
  fetchFn: FetchLike,
  resource: string,
  options: MicrosoftGraphMcpOptions = {},
): FetchLike {
  if (!isOutlookMcpUrl(resource)) return fetchFn;
  const wrapped = withMicrosoftProtectedResourceMetadata(fetchFn, resource);
  return async (input, init) => {
    const target = input instanceof URL ? input.href : String(input);
    if (!isOutlookMcpUrl(target)) return wrapped(input, init);
    const headers = new Headers(init?.headers);
    const body = await normalizeRequestBody(init?.body);
    return runCauseEffect(
      handleMicrosoftGraphMcpRequest(
        target,
        { method: init?.method ?? "GET", headers, body, signal: init?.signal ?? undefined },
        options,
      ),
    );
  };
}

async function normalizeRequestBody(body: RequestInit["body"]): Promise<Uint8Array | string | null> {
  if (body === undefined || body === null) return null;
  if (typeof body === "string") return body;
  if (body instanceof Uint8Array) return body;
  if (body instanceof ArrayBuffer) return new Uint8Array(body);
  if (ArrayBuffer.isView(body)) return new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
  return new Response(body).text();
}

export const handleMicrosoftGraphMcpRequest = Effect.fn("MicrosoftGraphMcp.handleRequest")(function* (
  resourceUrl: string,
  request: GraphRequestInput,
  options: MicrosoftGraphMcpOptions = {},
): Effect.fn.Return<Response, McpOperationError> {
  const kind = outlookMcpKind(resourceUrl);
  if (!kind) return new Response(null, { status: 404 });
  const method = request.method.toUpperCase();
  if (method === "DELETE") return new Response(null, { status: 204 });
  if (method === "GET") return new Response(null, { status: 405, headers: { allow: "POST, DELETE" } });
  if (method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST, DELETE" } });

  const token = extractBearerToken(request.headers.get("authorization"));
  if (!token) {
    const metadataUrl = microsoftProtectedResourceMetadataUrl(resourceUrl);
    const challenge = metadataUrl ? `Bearer resource_metadata="${metadataUrl}"` : "Bearer";
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { "content-type": "application/json", "www-authenticate": challenge },
    });
  }

  const rawText =
    request.body === null
      ? ""
      : typeof request.body === "string"
        ? request.body
        : new TextDecoder().decode(request.body);
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return jsonRpcResponse({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid JSON." } }, 400);
  }

  if (Array.isArray(parsed)) {
    const replies: unknown[] = [];
    for (const item of parsed) {
      const outcome = yield* handleJsonRpcMessage(kind, item, token, request.signal, options);
      if (outcome.unauthorized) return unauthorizedTokenResponse();
      if (outcome.reply !== null) replies.push(outcome.reply);
    }
    if (replies.length === 0) return new Response(null, { status: 202 });
    return jsonRpcResponse(replies, 200);
  }

  const outcome = yield* handleJsonRpcMessage(kind, parsed, token, request.signal, options);
  if (outcome.unauthorized) return unauthorizedTokenResponse();
  if (outcome.reply === null) return new Response(null, { status: 202 });
  return jsonRpcResponse(outcome.reply, 200);
});

function unauthorizedTokenResponse(): Response {
  return new Response(JSON.stringify({ error: "invalid_token" }), {
    status: 401,
    headers: { "content-type": "application/json", "www-authenticate": 'Bearer error="invalid_token"' },
  });
}

function jsonRpcResponse(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json",
      "mcp-protocol-version": PROTOCOL_VERSION,
    },
  });
}

function extractBearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/iu.exec(header.trim());
  return match?.[1] ?? null;
}

const jsonRpcRequestSchema = z.object({
  jsonrpc: z.literal("2.0").optional(),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string(),
  params: z.unknown().optional(),
});

const handleJsonRpcMessage = Effect.fn("MicrosoftGraphMcp.handleJsonRpcMessage")(function* (
  kind: OutlookMcpKind,
  message: unknown,
  token: string,
  signal: AbortSignal | undefined,
  options: MicrosoftGraphMcpOptions,
): Effect.fn.Return<{ unauthorized?: true; reply: unknown | null }, McpOperationError> {
  const parsed = jsonRpcRequestSchema.safeParse(message);
  if (!parsed.success) {
    return { reply: { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid JSON-RPC request." } } };
  }
  const { id, method, params } = parsed.data;
  const isNotification = id === undefined;

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return { reply: null };
  }
  if (method === "ping") {
    return { reply: isNotification ? null : { jsonrpc: "2.0", id, result: {} } };
  }
  if (method === "initialize") {
    const check = yield* graphFetch(token, "/me?$select=id", { method: "GET", signal }, options).pipe(
      Effect.mapError(mcpFailure),
    );
    if (check.status === 401) return { unauthorized: true, reply: null };
    if (check.status === 403) {
      return {
        reply: {
          jsonrpc: "2.0",
          id: id ?? null,
          error: {
            code: -32001,
            message: "Microsoft Graph refused access. Approve User.Read and Outlook permissions for this account.",
          },
        },
      };
    }
    const requestedVersion =
      isDynamicRecord(params) && typeof params.protocolVersion === "string" ? params.protocolVersion : PROTOCOL_VERSION;
    const protocolVersion = ["2025-11-25", "2025-06-18", "2025-03-26"].includes(requestedVersion)
      ? requestedVersion
      : PROTOCOL_VERSION;
    return {
      reply: isNotification
        ? null
        : {
            jsonrpc: "2.0",
            id,
            result: {
              protocolVersion,
              capabilities: { tools: {} },
              serverInfo: {
                name: kind === "mail" ? "openbot-outlook-mail" : "openbot-outlook-calendar",
                version: "1.0.0",
              },
            },
          },
    };
  }
  if (method === "tools/list") {
    const tools = kind === "mail" ? OUTLOOK_MAIL_TOOLS : OUTLOOK_CALENDAR_TOOLS;
    return { reply: isNotification ? null : { jsonrpc: "2.0", id, result: { tools } } };
  }
  if (method === "tools/call") {
    const callSchema = z.object({ name: z.string(), arguments: z.record(z.string(), z.unknown()).optional() });
    const call = callSchema.safeParse(params);
    if (!call.success) {
      return {
        reply: isNotification
          ? null
          : { jsonrpc: "2.0", id, error: { code: -32602, message: "Invalid tool call arguments." } },
      };
    }
    const executed = yield* executeTool(kind, call.data.name, call.data.arguments ?? {}, token, signal, options);
    if (executed.unauthorized) return { unauthorized: true, reply: null };
    return {
      reply: isNotification
        ? null
        : {
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: executed.text }],
              ...(executed.isError ? { isError: true } : {}),
            },
          },
    };
  }
  return {
    reply: isNotification
      ? null
      : { jsonrpc: "2.0", id, error: { code: -32601, message: `Unsupported MCP method: ${method}` } },
  };
});

type ToolOutcome = { unauthorized: true } | { unauthorized?: false; text: string; isError?: true };

const executeTool = Effect.fn("MicrosoftGraphMcp.executeTool")(function* (
  kind: OutlookMcpKind,
  name: string,
  args: DynamicRecord,
  token: string,
  signal: AbortSignal | undefined,
  options: MicrosoftGraphMcpOptions,
): Effect.fn.Return<ToolOutcome> {
  const run =
    kind === "mail"
      ? executeMailTool(name, args, token, signal, options)
      : executeCalendarTool(name, args, token, signal, options);
  return yield* run.pipe(
    Effect.catchTags({
      GraphUnauthorizedError: () => Effect.succeed<ToolOutcome>({ unauthorized: true }),
      GraphToolError: (error) => Effect.succeed<ToolOutcome>({ text: error.message, isError: true }),
    }),
  );
});

class GraphUnauthorizedError extends Schema.TaggedError<GraphUnauthorizedError>()("GraphUnauthorizedError", {}) {}

class GraphToolError extends Schema.TaggedError<GraphToolError>()("GraphToolError", {
  message: Schema.String,
}) {}

const listFoldersSchema = z.object({ top: z.number().int().min(1).max(100).optional() });
const listMessagesSchema = z.object({
  folder: z.string().trim().min(1).max(256).optional(),
  top: z.number().int().min(1).max(50).optional(),
  skip: z.number().int().min(0).max(500).optional(),
  unreadOnly: z.boolean().optional(),
  from: z.string().trim().min(1).max(320).optional(),
  after: z.string().trim().min(1).max(64).optional(),
  before: z.string().trim().min(1).max(64).optional(),
});
const searchMessagesSchema = z.object({
  query: z.string().trim().min(1).max(500),
  top: z.number().int().min(1).max(50).optional(),
});
const getMessageSchema = z.object({ messageId: z.string().trim().min(1).max(512) });
const getConversationSchema = z.object({
  conversationId: z.string().trim().min(1).max(512),
  top: z.number().int().min(1).max(25).optional(),
});
const listDraftsSchema = z.object({ top: z.number().int().min(1).max(50).optional() });
const emailListSchema = z.array(z.string().trim().min(1).max(320)).max(50);
const createDraftSchema = z.object({
  to: emailListSchema.optional(),
  cc: emailListSchema.optional(),
  bcc: emailListSchema.optional(),
  subject: z.string().max(1_000).optional(),
  body: z.string().max(200_000).optional(),
  bodyType: z.enum(["text", "html"]).optional(),
  replyToMessageId: z.string().trim().min(1).max(512).optional(),
  replyAll: z.boolean().optional(),
});
const updateDraftSchema = z.object({
  draftId: z.string().trim().min(1).max(512),
  to: emailListSchema.optional(),
  cc: emailListSchema.optional(),
  bcc: emailListSchema.optional(),
  subject: z.string().max(1_000).optional(),
  body: z.string().max(200_000).optional(),
  bodyType: z.enum(["text", "html"]).optional(),
});
const deleteDraftSchema = z.object({ draftId: z.string().trim().min(1).max(512) });
const moveMessageSchema = z.object({
  messageId: z.string().trim().min(1).max(512),
  destinationFolder: z.string().trim().min(1).max(256),
});
const updateMessageSchema = z.object({
  messageId: z.string().trim().min(1).max(512),
  isRead: z.boolean().optional(),
  flagStatus: z.enum(["notFlagged", "flagged", "complete"]).optional(),
  categories: z.array(z.string().trim().min(1).max(128)).max(25).optional(),
});

const attendeeSchema = z.object({
  email: z.string().trim().min(1).max(320),
  name: z.string().trim().max(200).optional(),
  type: z.enum(["required", "optional", "resource"]).optional(),
});
const listCalendarsSchema = z.object({ top: z.number().int().min(1).max(50).optional() });
const listEventsSchema = z.object({
  startDateTime: z.string().trim().min(1).max(64),
  endDateTime: z.string().trim().min(1).max(64),
  calendarId: z.string().trim().min(1).max(512).optional(),
  timeZone: z.string().trim().min(1).max(128).optional(),
  top: z.number().int().min(1).max(100).optional(),
});
const getEventSchema = z.object({
  eventId: z.string().trim().min(1).max(512),
  calendarId: z.string().trim().min(1).max(512).optional(),
  timeZone: z.string().trim().min(1).max(128).optional(),
});
const createEventSchema = z.object({
  subject: z.string().trim().min(1).max(1_000),
  startDateTime: z.string().trim().min(1).max(64),
  endDateTime: z.string().trim().min(1).max(64),
  timeZone: z.string().trim().min(1).max(128).optional(),
  calendarId: z.string().trim().min(1).max(512).optional(),
  body: z.string().max(100_000).optional(),
  bodyType: z.enum(["text", "html"]).optional(),
  location: z.string().max(500).optional(),
  attendees: z.array(attendeeSchema).max(100).optional(),
  isAllDay: z.boolean().optional(),
  isOnlineMeeting: z.boolean().optional(),
});
const updateEventSchema = z.object({
  eventId: z.string().trim().min(1).max(512),
  calendarId: z.string().trim().min(1).max(512).optional(),
  subject: z.string().trim().min(1).max(1_000).optional(),
  startDateTime: z.string().trim().min(1).max(64).optional(),
  endDateTime: z.string().trim().min(1).max(64).optional(),
  timeZone: z.string().trim().min(1).max(128).optional(),
  body: z.string().max(100_000).optional(),
  bodyType: z.enum(["text", "html"]).optional(),
  location: z.string().max(500).optional(),
  attendees: z.array(attendeeSchema).max(100).optional(),
  isAllDay: z.boolean().optional(),
  isOnlineMeeting: z.boolean().optional(),
});
const deleteEventSchema = z.object({
  eventId: z.string().trim().min(1).max(512),
  calendarId: z.string().trim().min(1).max(512).optional(),
});
const respondToEventSchema = z.object({
  eventId: z.string().trim().min(1).max(512),
  action: z.enum(["accept", "tentativelyAccept", "decline"]),
  comment: z.string().max(2_000).optional(),
  sendResponse: z.boolean().optional(),
});
const findFreeBusySchema = z.object({
  schedules: z.array(z.string().trim().min(1).max(320)).min(1).max(20),
  startDateTime: z.string().trim().min(1).max(64),
  endDateTime: z.string().trim().min(1).max(64),
  timeZone: z.string().trim().min(1).max(128).optional(),
  availabilityViewInterval: z.number().int().min(5).max(1440).optional(),
});

function parseArgs<T>(schema: z.ZodType<T>, raw: DynamicRecord): Effect.Effect<T, GraphToolError> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return Effect.fail(new GraphToolError({ message: `Invalid arguments: ${z.prettifyError(parsed.error)}` }));
  }
  return Effect.succeed(parsed.data);
}

const MESSAGE_SUMMARY_SELECT =
  "id,conversationId,subject,from,toRecipients,ccRecipients,receivedDateTime,lastModifiedDateTime,isRead,isDraft,hasAttachments,bodyPreview,importance,flag,categories";

const executeMailTool = Effect.fn("MicrosoftGraphMcp.executeMailTool")(function* (
  name: string,
  rawArgs: DynamicRecord,
  token: string,
  signal: AbortSignal | undefined,
  options: MicrosoftGraphMcpOptions,
): Effect.fn.Return<ToolOutcome, GraphUnauthorizedError | GraphToolError> {
  if (name === "list_folders") {
    const args = yield* parseArgs(listFoldersSchema, rawArgs);
    const top = args.top ?? 50;
    const data = yield* graphJson(
      token,
      `/me/mailFolders?$top=${top}&$select=id,displayName,totalItemCount,unreadItemCount,parentFolderId`,
      { method: "GET", signal },
      options,
    );
    const items = arrayField(data, "value").map((folder) => ({
      id: stringField(folder, "id"),
      name: stringField(folder, "displayName"),
      totalItemCount: numberField(folder, "totalItemCount"),
      unreadItemCount: numberField(folder, "unreadItemCount"),
    }));
    return { text: JSON.stringify({ folders: items }, null, 2) };
  }

  if (name === "list_messages") {
    const args = yield* parseArgs(listMessagesSchema, rawArgs);
    const folder = encodeURIComponent(args.folder ?? "inbox");
    const params = new URLSearchParams({
      $top: String(args.top ?? 20),
      $select: MESSAGE_SUMMARY_SELECT,
    });
    if (!args.unreadOnly && !args.from) params.set("$orderby", "receivedDateTime desc");
    if (args.skip !== undefined) params.set("$skip", String(args.skip));
    const filters: string[] = [];
    if (args.unreadOnly) filters.push("isRead eq false");
    if (args.from) filters.push(`from/emailAddress/address eq '${escapeODataString(args.from)}'`);
    if (args.after) filters.push(`receivedDateTime ge ${yield* validateIsoDateTime(args.after, "after", "start")}`);
    if (args.before) filters.push(`receivedDateTime le ${yield* validateIsoDateTime(args.before, "before", "end")}`);
    if (filters.length > 0) params.set("$filter", filters.join(" and "));
    const data = yield* graphJson(
      token,
      `/me/mailFolders/${folder}/messages?${params.toString()}`,
      { method: "GET", signal },
      options,
    );
    return { text: JSON.stringify({ messages: arrayField(data, "value").map(formatMessageSummary) }, null, 2) };
  }

  if (name === "search_messages") {
    const args = yield* parseArgs(searchMessagesSchema, rawArgs);
    const params = new URLSearchParams({
      $search: `"${args.query.replace(/["\\]/gu, " ").trim()}"`,
      $top: String(args.top ?? 20),
      $select: MESSAGE_SUMMARY_SELECT,
    });
    const data = yield* graphJson(
      token,
      `/me/messages?${params.toString()}`,
      { method: "GET", headers: { ConsistencyLevel: "eventual" }, signal },
      options,
    );
    return { text: JSON.stringify({ messages: arrayField(data, "value").map(formatMessageSummary) }, null, 2) };
  }

  if (name === "get_message") {
    const args = yield* parseArgs(getMessageSchema, rawArgs);
    const id = encodeURIComponent(args.messageId);
    const data = yield* graphJson(
      token,
      `/me/messages/${id}?$select=id,conversationId,subject,from,sender,toRecipients,ccRecipients,bccRecipients,replyTo,receivedDateTime,sentDateTime,lastModifiedDateTime,isRead,isDraft,hasAttachments,importance,flag,categories,webLink,body&$expand=attachments($select=id,name,contentType,size,isInline)`,
      { method: "GET", signal },
      options,
    );
    return { text: JSON.stringify(formatMessageDetail(data), null, 2) };
  }

  if (name === "get_conversation") {
    const args = yield* parseArgs(getConversationSchema, rawArgs);
    const params = new URLSearchParams({
      $filter: `conversationId eq '${escapeODataString(args.conversationId)}'`,
      $top: String(args.top ?? 20),
      $select:
        "id,conversationId,subject,from,toRecipients,ccRecipients,receivedDateTime,isRead,isDraft,hasAttachments,body,bodyPreview",
    });
    const data = yield* graphJson(token, `/me/messages?${params.toString()}`, { method: "GET", signal }, options);
    const messages = arrayField(data, "value")
      .map(formatMessageDetail)
      .sort((a, b) => (a.receivedDateTime ?? "").localeCompare(b.receivedDateTime ?? ""));
    return { text: JSON.stringify({ conversationId: args.conversationId, messages }, null, 2) };
  }

  if (name === "list_drafts") {
    const args = yield* parseArgs(listDraftsSchema, rawArgs);
    const params = new URLSearchParams({
      $top: String(args.top ?? 20),
      $select: MESSAGE_SUMMARY_SELECT,
      $orderby: "lastModifiedDateTime desc",
    });
    const data = yield* graphJson(
      token,
      `/me/mailFolders/drafts/messages?${params.toString()}`,
      { method: "GET", signal },
      options,
    );
    return { text: JSON.stringify({ drafts: arrayField(data, "value").map(formatMessageSummary) }, null, 2) };
  }

  if (name === "create_draft") {
    const args = yield* parseArgs(createDraftSchema, rawArgs);
    let created: unknown;
    if (args.replyToMessageId) {
      const action = args.replyAll ? "createReplyAll" : "createReply";
      created = yield* graphJson(
        token,
        `/me/messages/${encodeURIComponent(args.replyToMessageId)}/${action}`,
        { method: "POST", body: {}, signal },
        options,
      );
      const draftId = stringField(created, "id");
      const patch = draftPatchPayload(args);
      if (draftId && Object.keys(patch).length > 0) {
        created = yield* graphJson(
          token,
          `/me/messages/${encodeURIComponent(draftId)}`,
          { method: "PATCH", body: patch, signal },
          options,
        );
      }
    } else {
      created = yield* graphJson(
        token,
        "/me/messages",
        { method: "POST", body: draftPatchPayload(args), signal },
        options,
      );
    }
    return {
      text: JSON.stringify(
        {
          draftId: stringField(created, "id"),
          subject: stringField(created, "subject"),
          to: recipientList(created, "toRecipients"),
          cc: recipientList(created, "ccRecipients"),
          bcc: recipientList(created, "bccRecipients"),
          webLink: stringField(created, "webLink"),
          note: "Draft saved. To send it with user approval, call openbot.send_outlook_draft with this draftId.",
        },
        null,
        2,
      ),
    };
  }

  if (name === "update_draft") {
    const args = yield* parseArgs(updateDraftSchema, rawArgs);
    yield* ensureIsDraft(token, args.draftId, signal, options);
    const patch = draftPatchPayload(args);
    if (Object.keys(patch).length === 0) {
      return yield* new GraphToolError({ message: "Provide at least one field to update on the draft." });
    }
    const updated = yield* graphJson(
      token,
      `/me/messages/${encodeURIComponent(args.draftId)}`,
      { method: "PATCH", body: patch, signal },
      options,
    );
    return {
      text: JSON.stringify(
        {
          draftId: stringField(updated, "id"),
          subject: stringField(updated, "subject"),
          to: recipientList(updated, "toRecipients"),
          cc: recipientList(updated, "ccRecipients"),
          bcc: recipientList(updated, "bccRecipients"),
        },
        null,
        2,
      ),
    };
  }

  if (name === "delete_draft") {
    const args = yield* parseArgs(deleteDraftSchema, rawArgs);
    yield* ensureIsDraft(token, args.draftId, signal, options);
    yield* graphVoid(token, `/me/messages/${encodeURIComponent(args.draftId)}`, { method: "DELETE", signal }, options);
    return { text: JSON.stringify({ deleted: true, draftId: args.draftId }) };
  }

  if (name === "move_message") {
    const args = yield* parseArgs(moveMessageSchema, rawArgs);
    const moved = yield* graphJson(
      token,
      `/me/messages/${encodeURIComponent(args.messageId)}/move`,
      { method: "POST", body: { destinationId: args.destinationFolder }, signal },
      options,
    );
    return {
      text: JSON.stringify(
        {
          messageId: stringField(moved, "id") ?? args.messageId,
          parentFolderId: stringField(moved, "parentFolderId"),
        },
        null,
        2,
      ),
    };
  }

  if (name === "update_message") {
    const args = yield* parseArgs(updateMessageSchema, rawArgs);
    const patch: GraphMessagePatch = {};
    if (args.isRead !== undefined) patch.isRead = args.isRead;
    if (args.flagStatus !== undefined) patch.flag = { flagStatus: args.flagStatus };
    if (args.categories !== undefined) patch.categories = args.categories;
    if (Object.keys(patch).length === 0) {
      return yield* new GraphToolError({
        message: "Provide at least one field (isRead, flagStatus, or categories) to update.",
      });
    }
    const updated = yield* graphJson(
      token,
      `/me/messages/${encodeURIComponent(args.messageId)}`,
      { method: "PATCH", body: patch, signal },
      options,
    );
    return {
      text: JSON.stringify(
        {
          messageId: stringField(updated, "id") ?? args.messageId,
          isRead: booleanField(updated, "isRead"),
          flagStatus:
            isDynamicRecord(updated) && isDynamicRecord(updated.flag) ? stringField(updated.flag, "flagStatus") : null,
          categories: stringArrayField(updated, "categories"),
        },
        null,
        2,
      ),
    };
  }

  return yield* new GraphToolError({ message: `Unknown Outlook Mail tool: ${name}` });
});

const EVENT_SUMMARY_SELECT =
  "id,subject,start,end,isAllDay,isCancelled,location,organizer,attendees,isOnlineMeeting,onlineMeetingUrl,onlineMeeting,responseStatus,showAs,sensitivity,bodyPreview,webLink";

const executeCalendarTool = Effect.fn("MicrosoftGraphMcp.executeCalendarTool")(function* (
  name: string,
  rawArgs: DynamicRecord,
  token: string,
  signal: AbortSignal | undefined,
  options: MicrosoftGraphMcpOptions,
): Effect.fn.Return<ToolOutcome, GraphUnauthorizedError | GraphToolError> {
  if (name === "list_calendars") {
    const args = yield* parseArgs(listCalendarsSchema, rawArgs);
    const data = yield* graphJson(
      token,
      `/me/calendars?$top=${args.top ?? 50}&$select=id,name,isDefaultCalendar,canEdit,owner,color`,
      { method: "GET", signal },
      options,
    );
    const calendars = arrayField(data, "value").map((calendar) => ({
      id: stringField(calendar, "id"),
      name: stringField(calendar, "name"),
      isDefaultCalendar: booleanField(calendar, "isDefaultCalendar"),
      canEdit: booleanField(calendar, "canEdit"),
      owner: emailAddressText(isDynamicRecord(calendar) ? calendar.owner : undefined),
    }));
    return { text: JSON.stringify({ calendars }, null, 2) };
  }

  if (name === "list_events") {
    const args = yield* parseArgs(listEventsSchema, rawArgs);
    const params = new URLSearchParams({
      startDateTime: args.startDateTime,
      endDateTime: args.endDateTime,
      $top: String(args.top ?? 50),
      $orderby: "start/dateTime",
      $select: EVENT_SUMMARY_SELECT,
    });
    const basePath = args.calendarId
      ? `/me/calendars/${encodeURIComponent(args.calendarId)}/calendarView`
      : "/me/calendarView";
    const data = yield* graphJson(
      token,
      `${basePath}?${params.toString()}`,
      { method: "GET", headers: timeZoneHeader(args.timeZone), signal },
      options,
    );
    return { text: JSON.stringify({ events: arrayField(data, "value").map((event) => formatEvent(event)) }, null, 2) };
  }

  if (name === "get_event") {
    const args = yield* parseArgs(getEventSchema, rawArgs);
    const path = args.calendarId
      ? `/me/calendars/${encodeURIComponent(args.calendarId)}/events/${encodeURIComponent(args.eventId)}`
      : `/me/events/${encodeURIComponent(args.eventId)}`;
    const data = yield* graphJson(
      token,
      path,
      { method: "GET", headers: timeZoneHeader(args.timeZone), signal },
      options,
    );
    return { text: JSON.stringify(formatEvent(data, true), null, 2) };
  }

  if (name === "create_event") {
    const args = yield* parseArgs(createEventSchema, rawArgs);
    const tz = args.timeZone ?? "UTC";
    const payload: GraphEventPayload = {
      subject: args.subject,
      start: { dateTime: args.startDateTime, timeZone: tz },
      end: { dateTime: args.endDateTime, timeZone: tz },
    };
    if (args.body !== undefined) {
      payload.body = { contentType: args.bodyType === "html" ? "HTML" : "Text", content: args.body };
    }
    if (args.location !== undefined) payload.location = { displayName: args.location };
    if (args.attendees !== undefined) payload.attendees = args.attendees.map(formatAttendeeInput);
    if (args.isAllDay !== undefined) payload.isAllDay = args.isAllDay;
    if (args.isOnlineMeeting !== undefined) payload.isOnlineMeeting = args.isOnlineMeeting;
    const path = args.calendarId ? `/me/calendars/${encodeURIComponent(args.calendarId)}/events` : "/me/events";
    const created = yield* graphJson(token, path, { method: "POST", body: payload, signal }, options);
    return { text: JSON.stringify(formatEvent(created, true), null, 2) };
  }

  if (name === "update_event") {
    const args = yield* parseArgs(updateEventSchema, rawArgs);
    const tz = args.timeZone ?? "UTC";
    const payload: GraphEventPayload = {};
    if (args.subject !== undefined) payload.subject = args.subject;
    if (args.startDateTime !== undefined) payload.start = { dateTime: args.startDateTime, timeZone: tz };
    if (args.endDateTime !== undefined) payload.end = { dateTime: args.endDateTime, timeZone: tz };
    if (args.body !== undefined) {
      payload.body = { contentType: args.bodyType === "html" ? "HTML" : "Text", content: args.body };
    }
    if (args.location !== undefined) payload.location = { displayName: args.location };
    if (args.attendees !== undefined) payload.attendees = args.attendees.map(formatAttendeeInput);
    if (args.isAllDay !== undefined) payload.isAllDay = args.isAllDay;
    if (args.isOnlineMeeting !== undefined) payload.isOnlineMeeting = args.isOnlineMeeting;
    if (Object.keys(payload).length === 0) {
      return yield* new GraphToolError({ message: "Provide at least one field to update on the event." });
    }
    const path = args.calendarId
      ? `/me/calendars/${encodeURIComponent(args.calendarId)}/events/${encodeURIComponent(args.eventId)}`
      : `/me/events/${encodeURIComponent(args.eventId)}`;
    const updated = yield* graphJson(token, path, { method: "PATCH", body: payload, signal }, options);
    return { text: JSON.stringify(formatEvent(updated, true), null, 2) };
  }

  if (name === "delete_event") {
    const args = yield* parseArgs(deleteEventSchema, rawArgs);
    const path = args.calendarId
      ? `/me/calendars/${encodeURIComponent(args.calendarId)}/events/${encodeURIComponent(args.eventId)}`
      : `/me/events/${encodeURIComponent(args.eventId)}`;
    yield* graphVoid(token, path, { method: "DELETE", signal }, options);
    return { text: JSON.stringify({ deleted: true, eventId: args.eventId }) };
  }

  if (name === "respond_to_event") {
    const args = yield* parseArgs(respondToEventSchema, rawArgs);
    const payload: GraphRespondPayload = { sendResponse: args.sendResponse ?? true };
    if (args.comment !== undefined) payload.comment = args.comment;
    yield* graphVoid(
      token,
      `/me/events/${encodeURIComponent(args.eventId)}/${args.action}`,
      { method: "POST", body: payload, signal },
      options,
    );
    return { text: JSON.stringify({ eventId: args.eventId, action: args.action, responded: true }) };
  }

  if (name === "find_free_busy") {
    const args = yield* parseArgs(findFreeBusySchema, rawArgs);
    const tz = args.timeZone ?? "UTC";
    const result = yield* graphFetch(
      token,
      "/me/calendar/getSchedule",
      {
        method: "POST",
        headers: timeZoneHeader(tz),
        body: {
          schedules: args.schedules,
          startTime: { dateTime: args.startDateTime, timeZone: tz },
          endTime: { dateTime: args.endDateTime, timeZone: tz },
          availabilityViewInterval: args.availabilityViewInterval ?? 30,
        },
        signal,
      },
      options,
    );
    if (result.status === 401) return yield* new GraphUnauthorizedError();
    if (result.status === 400 || result.status === 403 || result.status === 501) {
      return yield* new GraphToolError({
        message: `Microsoft Graph getSchedule is not available for this account (${graphErrorMessage(result.body) ?? `HTTP ${result.status}`}). Use list_events to check your own calendar instead.`,
      });
    }
    if (!result.ok) return yield* graphHttpError(result.status, result.body);
    return { text: JSON.stringify({ schedules: arrayField(result.body, "value") }, null, 2) };
  }

  return yield* new GraphToolError({ message: `Unknown Outlook Calendar tool: ${name}` });
});

const ensureIsDraft = Effect.fn("MicrosoftGraphMcp.ensureIsDraft")(function* (
  token: string,
  draftId: string,
  signal: AbortSignal | undefined,
  options: MicrosoftGraphMcpOptions,
): Effect.fn.Return<void, GraphUnauthorizedError | GraphToolError> {
  const existing = yield* graphJson(
    token,
    `/me/messages/${encodeURIComponent(draftId)}?$select=id,isDraft`,
    { method: "GET", signal },
    options,
  );
  if (booleanField(existing, "isDraft") !== true) {
    return yield* new GraphToolError({
      message: "This message is not a draft. OpenBot only edits or deletes draft messages.",
    });
  }
});

function draftPatchPayload(args: {
  to?: string[] | undefined;
  cc?: string[] | undefined;
  bcc?: string[] | undefined;
  subject?: string | undefined;
  body?: string | undefined;
  bodyType?: "text" | "html" | undefined;
}): GraphDraftPatch {
  const payload: GraphDraftPatch = {};
  if (args.subject !== undefined) payload.subject = args.subject;
  if (args.body !== undefined) {
    payload.body = { contentType: args.bodyType === "html" ? "HTML" : "Text", content: args.body };
  }
  if (args.to !== undefined) payload.toRecipients = args.to.map(toGraphRecipient);
  if (args.cc !== undefined) payload.ccRecipients = args.cc.map(toGraphRecipient);
  if (args.bcc !== undefined) payload.bccRecipients = args.bcc.map(toGraphRecipient);
  return payload;
}

function toGraphRecipient(address: string) {
  return { emailAddress: { address } };
}

function formatAttendeeInput(attendee: z.infer<typeof attendeeSchema>) {
  return {
    emailAddress: { address: attendee.email, ...(attendee.name ? { name: attendee.name } : {}) },
    type: attendee.type ?? "required",
  };
}

function timeZoneHeader(timeZone: string | undefined): Record<string, string> | undefined {
  if (!timeZone) return undefined;
  const safe = timeZone.replace(/[^\x20-\x7e]|"/gu, "").trim();
  return safe ? { Prefer: `outlook.timezone="${safe}"` } : undefined;
}

function escapeODataString(value: string): string {
  return value.replace(/'/gu, "''");
}

const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/u;
const ISO_DATE_TIME = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}(?:\.\d+)?))?(Z|[+-]\d{2}:\d{2})?$/u;

function validateIsoDateTime(
  value: string,
  field: string,
  edge: "start" | "end",
): Effect.Effect<string, GraphToolError> {
  let normalized: string | null = null;
  if (ISO_DATE_ONLY.test(value)) {
    normalized = edge === "start" ? `${value}T00:00:00Z` : `${value}T23:59:59Z`;
  } else {
    const match = ISO_DATE_TIME.exec(value);
    if (match) {
      const [, date, hm, sec, tz] = match;
      normalized = `${date}T${hm}:${sec ?? "00"}${tz ?? "Z"}`;
    }
  }
  if (!normalized || Number.isNaN(Date.parse(normalized))) {
    return Effect.fail(new GraphToolError({ message: `${field} must be an ISO 8601 date or date-time.` }));
  }
  return Effect.succeed(normalized);
}

function formatMessageSummary(raw: unknown) {
  return {
    id: stringField(raw, "id"),
    conversationId: stringField(raw, "conversationId"),
    subject: stringField(raw, "subject") ?? "",
    from: emailAddressText(isDynamicRecord(raw) && isDynamicRecord(raw.from) ? raw.from.emailAddress : undefined),
    to: recipientList(raw, "toRecipients"),
    cc: recipientList(raw, "ccRecipients"),
    receivedDateTime: stringField(raw, "receivedDateTime"),
    lastModifiedDateTime: stringField(raw, "lastModifiedDateTime"),
    isRead: booleanField(raw, "isRead"),
    isDraft: booleanField(raw, "isDraft"),
    hasAttachments: booleanField(raw, "hasAttachments"),
    importance: stringField(raw, "importance"),
    flagStatus: isDynamicRecord(raw) && isDynamicRecord(raw.flag) ? stringField(raw.flag, "flagStatus") : null,
    categories: stringArrayField(raw, "categories"),
    bodyPreview: stringField(raw, "bodyPreview") ?? "",
  };
}

function formatMessageDetail(raw: unknown) {
  const bodyObj = isDynamicRecord(raw) && isDynamicRecord(raw.body) ? raw.body : null;
  const contentType = bodyObj ? (stringField(bodyObj, "contentType") ?? "").toLowerCase() : "";
  const rawContent = bodyObj ? (stringField(bodyObj, "content") ?? "") : (stringField(raw, "bodyPreview") ?? "");
  const text = contentType === "html" ? htmlToText(rawContent) : rawContent.replace(/\r\n/gu, "\n").trim();
  const truncated = text.length > MAX_BODY_CHARS;
  const attachments = arrayField(raw, "attachments").map((item) => ({
    id: stringField(item, "id"),
    name: stringField(item, "name"),
    contentType: stringField(item, "contentType"),
    size: numberField(item, "size"),
    isInline: booleanField(item, "isInline"),
  }));
  return {
    id: stringField(raw, "id"),
    conversationId: stringField(raw, "conversationId"),
    subject: stringField(raw, "subject") ?? "",
    from: emailAddressText(isDynamicRecord(raw) && isDynamicRecord(raw.from) ? raw.from.emailAddress : undefined),
    to: recipientList(raw, "toRecipients"),
    cc: recipientList(raw, "ccRecipients"),
    bcc: recipientList(raw, "bccRecipients"),
    replyTo: recipientList(raw, "replyTo"),
    receivedDateTime: stringField(raw, "receivedDateTime"),
    sentDateTime: stringField(raw, "sentDateTime"),
    isRead: booleanField(raw, "isRead"),
    isDraft: booleanField(raw, "isDraft"),
    hasAttachments: booleanField(raw, "hasAttachments"),
    importance: stringField(raw, "importance"),
    flagStatus: isDynamicRecord(raw) && isDynamicRecord(raw.flag) ? stringField(raw.flag, "flagStatus") : null,
    categories: stringArrayField(raw, "categories"),
    webLink: stringField(raw, "webLink"),
    attachments,
    body: truncated ? `${text.slice(0, MAX_BODY_CHARS)}\n…[truncated]` : text,
  };
}

function formatEvent(raw: unknown, includeBody = false) {
  const start = isDynamicRecord(raw) && isDynamicRecord(raw.start) ? raw.start : null;
  const end = isDynamicRecord(raw) && isDynamicRecord(raw.end) ? raw.end : null;
  const location =
    isDynamicRecord(raw) && isDynamicRecord(raw.location) ? stringField(raw.location, "displayName") : null;
  const organizer =
    isDynamicRecord(raw) && isDynamicRecord(raw.organizer) ? emailAddressText(raw.organizer.emailAddress) : null;
  const onlineMeeting =
    isDynamicRecord(raw) && isDynamicRecord(raw.onlineMeeting) ? stringField(raw.onlineMeeting, "joinUrl") : null;
  const responseStatus =
    isDynamicRecord(raw) && isDynamicRecord(raw.responseStatus) ? stringField(raw.responseStatus, "response") : null;
  const attendees = arrayField(raw, "attendees").map((item) => ({
    address: isDynamicRecord(item) ? emailAddressText(item.emailAddress) : null,
    type: stringField(item, "type"),
    response: isDynamicRecord(item) && isDynamicRecord(item.status) ? stringField(item.status, "response") : null,
  }));
  const base = {
    id: stringField(raw, "id"),
    subject: stringField(raw, "subject") ?? "",
    start: start ? { dateTime: stringField(start, "dateTime"), timeZone: stringField(start, "timeZone") } : null,
    end: end ? { dateTime: stringField(end, "dateTime"), timeZone: stringField(end, "timeZone") } : null,
    isAllDay: booleanField(raw, "isAllDay"),
    isCancelled: booleanField(raw, "isCancelled"),
    location,
    organizer,
    attendees,
    isOnlineMeeting: booleanField(raw, "isOnlineMeeting"),
    onlineMeetingUrl: onlineMeeting ?? stringField(raw, "onlineMeetingUrl"),
    responseStatus,
    showAs: stringField(raw, "showAs"),
    webLink: stringField(raw, "webLink"),
    bodyPreview: stringField(raw, "bodyPreview") ?? "",
  };
  if (!includeBody) return base;
  const bodyObj = isDynamicRecord(raw) && isDynamicRecord(raw.body) ? raw.body : null;
  const contentType = bodyObj ? (stringField(bodyObj, "contentType") ?? "").toLowerCase() : "";
  const content = bodyObj ? (stringField(bodyObj, "content") ?? "") : "";
  const text = contentType === "html" ? htmlToText(content) : content.replace(/\r\n/gu, "\n").trim();
  return {
    ...base,
    body: text.length > MAX_BODY_CHARS ? `${text.slice(0, MAX_BODY_CHARS)}\n…[truncated]` : text,
  };
}

function recipientList(raw: unknown, key: string): string[] {
  return arrayField(raw, key)
    .map((entry) => (isDynamicRecord(entry) ? emailAddressText(entry.emailAddress) : null))
    .filter((entry): entry is string => entry !== null);
}

function emailAddressText(raw: unknown): string | null {
  if (!isDynamicRecord(raw)) return null;
  const address = stringField(raw, "address")?.trim() ?? "";
  const name = stringField(raw, "name")?.trim() ?? "";
  if (!address) return name || null;
  return name && name.toLowerCase() !== address.toLowerCase() ? `${name} <${address}>` : address;
}

function arrayField(raw: unknown, key: string): unknown[] {
  return isDynamicRecord(raw) && Array.isArray(raw[key]) ? raw[key] : [];
}

function stringField(raw: unknown, key: string): string | null {
  return isDynamicRecord(raw) && typeof raw[key] === "string" ? raw[key] : null;
}

function numberField(raw: unknown, key: string): number | null {
  return isDynamicRecord(raw) && typeof raw[key] === "number" ? raw[key] : null;
}

function booleanField(raw: unknown, key: string): boolean | null {
  return isDynamicRecord(raw) && typeof raw[key] === "boolean" ? raw[key] : null;
}

function stringArrayField(raw: unknown, key: string): string[] {
  return arrayField(raw, key).filter((entry): entry is string => typeof entry === "string");
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/giu, "")
    .replace(/<br\s*\/?>|<\/(p|div|li|tr|h[1-6])>/giu, "\n")
    .replace(/<[^>]+>/gu, "")
    .replace(/&nbsp;/gu, " ")
    .replace(/&lt;/gu, "<")
    .replace(/&gt;/gu, ">")
    .replace(/&quot;/gu, '"')
    .replace(/&#39;/gu, "'")
    .replace(/&amp;/gu, "&")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
}

interface GraphFetchOptions {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string> | undefined;
  signal?: AbortSignal | undefined;
}

interface GraphFetchResult {
  ok: boolean;
  status: number;
  body: unknown;
}

const graphJson = Effect.fn("MicrosoftGraphMcp.graphJson")(function* (
  token: string,
  path: string,
  request: GraphFetchOptions,
  options: MicrosoftGraphMcpOptions,
): Effect.fn.Return<DynamicRecord, GraphUnauthorizedError | GraphToolError> {
  const result = yield* graphFetch(token, path, request, options);
  if (result.status === 401) return yield* new GraphUnauthorizedError();
  if (!result.ok) return yield* graphHttpError(result.status, result.body);
  return isDynamicRecord(result.body) ? result.body : {};
});

const graphVoid = Effect.fn("MicrosoftGraphMcp.graphVoid")(function* (
  token: string,
  path: string,
  request: GraphFetchOptions,
  options: MicrosoftGraphMcpOptions,
): Effect.fn.Return<void, GraphUnauthorizedError | GraphToolError> {
  const result = yield* graphFetch(token, path, request, options);
  if (result.status === 401) return yield* new GraphUnauthorizedError();
  if (!result.ok) return yield* graphHttpError(result.status, result.body);
});

const graphFetch = Effect.fn("MicrosoftGraphMcp.graphFetch")(function* (
  token: string,
  path: string,
  request: GraphFetchOptions,
  options: MicrosoftGraphMcpOptions,
): Effect.fn.Return<GraphFetchResult, GraphToolError> {
  const run = options.fetch ?? fetch;
  const baseUrl = (options.apiUrl ?? MICROSOFT_GRAPH_API_URL).replace(/\/+$/u, "");
  const timeout = AbortSignal.timeout(GRAPH_TIMEOUT_MS);
  const signal = request.signal ? AbortSignal.any([request.signal, timeout]) : timeout;
  const response = yield* Effect.tryPromise({
    try: () => {
      const headers = new Headers({
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(request.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(request.headers ?? {}),
      });
      return run(`${baseUrl}${path}`, {
        method: request.method,
        headers,
        ...(request.body !== undefined ? { body: JSON.stringify(request.body) } : {}),
        redirect: "error",
        signal,
      });
    },
    catch: (error) =>
      new GraphToolError({
        message: `Microsoft Graph request failed: ${error instanceof Error ? error.message : String(error)}`,
      }),
  });
  const bytes = yield* readLimitedBody(
    response,
    GRAPH_BODY_LIMIT,
    (reason) =>
      new GraphToolError({
        message:
          reason === "too-large"
            ? "Microsoft Graph returned a response larger than 4 MB."
            : "Could not read the Microsoft Graph response.",
      }),
  );
  let body: unknown = null;
  if (bytes.byteLength > 0) {
    try {
      body = JSON.parse(bytes.toString("utf8"));
    } catch {
      body = null;
    }
  }
  return { ok: response.ok, status: response.status, body };
});

function graphErrorMessage(body: unknown): string | null {
  if (!isDynamicRecord(body) || !isDynamicRecord(body.error)) return null;
  const message = typeof body.error.message === "string" ? body.error.message.trim() : "";
  return message ? message.slice(0, 300) : null;
}

function graphHttpError(status: number, body: unknown): GraphToolError {
  const detail = graphErrorMessage(body);
  if (status === 403) {
    return new GraphToolError({
      message: `Microsoft Graph denied this action${detail ? `: ${detail}` : ""}. Check that Outlook permissions are approved for this account.`,
    });
  }
  if (status === 429) {
    return new GraphToolError({ message: "Microsoft Graph rate limit reached. Try again in a moment." });
  }
  return new GraphToolError({ message: `Microsoft Graph returned HTTP ${status}${detail ? `: ${detail}` : ""}.` });
}
