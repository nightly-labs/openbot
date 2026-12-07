import { type DynamicRecord, isBoolean, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import type { Effect } from "effect";

export type McpElicitationFieldValue = string | number | boolean | string[];

export interface McpElicitationRequest {
  mode?: string | undefined;
  message: string;
  requestedSchema?: unknown;
  url?: string | undefined;
  elicitationId?: string | undefined;
  _meta?: unknown;
}

export type McpElicitationResponse = {
  action: "accept" | "decline" | "cancel";
  content?: Record<string, McpElicitationFieldValue> | undefined;
  _meta?: DynamicRecord | undefined;
};

export type McpElicitationHandler = (
  request: McpElicitationRequest,
  signal?: AbortSignal,
) => Effect.Effect<McpElicitationResponse>;

export const MCP_CLIENT_CAPABILITIES_META_KEY = "io.modelcontextprotocol/clientCapabilities";

export const MCP_ELICITATION_CLIENT_CAPABILITY = {
  elicitation: { form: {}, url: {} },
} as const;

export const MAX_INPUT_REQUIRED_ROUNDS = 10;

function isElicitationFieldValue(value: unknown): value is McpElicitationFieldValue {
  return isString(value) || isNumber(value) || isBoolean(value) || (Array.isArray(value) && value.every(isString));
}

/**
 * Normalizes an internal AttentionRegistry elicitation reply into a spec-compliant MCP ElicitResult.
 */
export function normalizeMcpElicitationResponse(value: unknown): McpElicitationResponse {
  if (!isDynamicRecord(value)) return { action: "cancel" };
  const action = value.action === "accept" || value.action === "decline" ? value.action : "cancel";
  const meta = isDynamicRecord(value._meta) ? value._meta : undefined;
  if (action !== "accept") return { action, ...(meta ? { _meta: meta } : {}) };
  const content: Record<string, McpElicitationFieldValue> = {};
  if (isDynamicRecord(value.content)) {
    for (const [key, entry] of Object.entries(value.content)) {
      if (isElicitationFieldValue(entry)) content[key] = entry;
    }
  }
  return { action, content, ...(meta ? { _meta: meta } : {}) };
}

/**
 * Decodes `elicitation/create` params into a typed request for OpenBot's prompt UI.
 */
export function toMcpElicitationRequest(params: unknown): McpElicitationRequest | null {
  if (!isDynamicRecord(params) || !isString(params.message)) return null;
  return {
    ...(isString(params.mode) ? { mode: params.mode } : {}),
    message: params.message,
    ...(params.requestedSchema !== undefined ? { requestedSchema: params.requestedSchema } : {}),
    ...(isString(params.url) ? { url: params.url } : {}),
    ...(isString(params.elicitationId) ? { elicitationId: params.elicitationId } : {}),
    ...(params._meta !== undefined ? { _meta: params._meta } : {}),
  };
}

/**
 * Extracts `input_required` payload fields from a 2026-07-28 or hybrid MCP result.
 */
export function extractInputRequired(
  result: unknown,
): { inputRequests: DynamicRecord; requestState?: string | undefined } | null {
  if (!isDynamicRecord(result) || result.resultType !== "input_required") return null;
  const inputRequests = isDynamicRecord(result.inputRequests) ? result.inputRequests : {};
  const requestState = isString(result.requestState) ? result.requestState : undefined;
  if (Object.keys(inputRequests).length === 0 && requestState === undefined) return null;
  return { inputRequests, ...(requestState !== undefined ? { requestState } : {}) };
}

/**
 * Unwraps an embedded entry inside `inputRequests` (either `{ method, params }` or direct params).
 */
export function extractInputElicitationRequest(entry: unknown): McpElicitationRequest | null {
  if (!isDynamicRecord(entry)) return null;
  if (entry.method === "elicitation/create") return toMcpElicitationRequest(entry.params);
  if (entry.method === undefined) return toMcpElicitationRequest(entry);
  return null;
}

export function hasClientElicitationMeta(params: unknown): boolean {
  if (!isDynamicRecord(params) || !isDynamicRecord(params._meta)) return false;
  const caps = params._meta[MCP_CLIENT_CAPABILITIES_META_KEY];
  return isDynamicRecord(caps) && "elicitation" in caps;
}

/**
 * Attaches `io.modelcontextprotocol/clientCapabilities.elicitation` to request params `_meta`.
 */
export function withClientElicitationMeta(params: unknown): DynamicRecord {
  const base = isDynamicRecord(params) ? params : {};
  const meta = isDynamicRecord(base._meta) ? base._meta : {};
  const caps = isDynamicRecord(meta[MCP_CLIENT_CAPABILITIES_META_KEY]) ? meta[MCP_CLIENT_CAPABILITIES_META_KEY] : {};
  return {
    ...base,
    _meta: {
      ...meta,
      [MCP_CLIENT_CAPABILITIES_META_KEY]: {
        ...caps,
        ...MCP_ELICITATION_CLIENT_CAPABILITY,
      },
    },
  };
}

/**
 * Extracts a JSON-RPC error message embedded in an HTTP 400 error string or body.
 */
export function extractJsonRpcErrorMessage(text: string): string | null {
  const start = text.indexOf("{");
  if (start < 0) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start));
  } catch {
    return null;
  }
  if (!isDynamicRecord(parsed) || !isDynamicRecord(parsed.error)) return null;
  const message = parsed.error.message;
  return isString(message) && message.trim() ? message.trim() : null;
}

/**
 * Formats an MCP elicitation request into OpenBot `mcpServer/elicitation/request` params.
 */
export function mcpElicitationServerRequestParams(options: {
  threadId: string;
  turnId: string;
  serverName: string;
  request: McpElicitationRequest;
  toolCallId?: string | undefined;
}): DynamicRecord {
  const { threadId, turnId, serverName, request, toolCallId } = options;
  if (request.mode === "url") {
    return {
      threadId,
      turnId,
      serverName,
      mode: "url",
      message: request.message,
      url: request.url,
      ...(request.elicitationId ? { elicitationId: request.elicitationId } : {}),
      ...(toolCallId ? { toolCallId } : {}),
    };
  }
  return {
    threadId,
    turnId,
    serverName,
    mode: "form",
    message: request.message,
    requestedSchema: request.requestedSchema,
    ...(toolCallId ? { toolCallId } : {}),
  };
}
