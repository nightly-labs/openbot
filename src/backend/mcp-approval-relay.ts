import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";

export const STATELESS_PROTOCOL_VERSION = "2026-07-28";
export const MAX_APPROVAL_ROUNDS = 3;

const PROTOCOL_VERSION_META = "io.modelcontextprotocol/protocolVersion";
const CLIENT_INFO_META = "io.modelcontextprotocol/clientInfo";
const CLIENT_CAPABILITIES_META = "io.modelcontextprotocol/clientCapabilities";
const MISSING_CAPABILITY_CODE = -32021;
const CALL_ITEM_ID_META = "claudecode/toolUseId";
const CALL_THREAD_ID_META = "threadId";
const GOOGLE_REFUSAL_TEXTS = ["requires user confirmation", "CONFIRMATION_REQUIRED"];

type JsonRpcId = string | number | null;

export interface McpToolCall {
  id: JsonRpcId;
  name: string;
  arguments: DynamicRecord;
  meta: DynamicRecord;
  stateless: boolean;
}

export interface McpApprovalForm {
  key: string;
  message: string;
  requestedSchema: DynamicRecord;
}

export interface McpInputRequired {
  forms: McpApprovalForm[];
  requestState: string | null;
}

export type McpApprovalNeed = { kind: "input"; input: McpInputRequired } | { kind: "refused" };

export interface McpFormAnswer {
  action: "accept" | "decline" | "cancel";
  content: DynamicRecord | null;
}

export function singleToolCall(body: Buffer | null, contentType: string | undefined): McpToolCall | null {
  if (!body || !contentType?.toLowerCase().includes("json") || !body.includes('"tools/call"')) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(body.toString("utf8"));
  } catch {
    return null;
  }
  if (!isDynamicRecord(parsed) || parsed.method !== "tools/call" || !isDynamicRecord(parsed.params)) return null;
  const { id } = parsed;
  if (!isString(id) && typeof id !== "number") return null;
  const { name, arguments: args, _meta: meta } = parsed.params;
  if (!isString(name)) return null;
  const callMeta = isDynamicRecord(meta) ? meta : {};
  return {
    id,
    name,
    arguments: isDynamicRecord(args) ? args : {},
    meta: callMeta,
    stateless: callMeta[PROTOCOL_VERSION_META] === STATELESS_PROTOCOL_VERSION,
  };
}

export interface McpCallOrigin {
  itemId: string | null;
  threadId: string | null;
}

export function callOrigin(call: McpToolCall): McpCallOrigin {
  const itemId = call.meta[CALL_ITEM_ID_META];
  const threadId = call.meta[CALL_THREAD_ID_META];
  return { itemId: isString(itemId) ? itemId : null, threadId: isString(threadId) ? threadId : null };
}

export function approvalNeed(message: DynamicRecord, readsText: boolean): McpApprovalNeed | null {
  const { error, result } = message;
  if (isDynamicRecord(error)) return asksForForms(error) ? { kind: "refused" } : null;
  if (!isDynamicRecord(result)) return null;
  const input = inputRequired(result);
  if (input) return { kind: "input", input };
  if (readsText && result.isError === true && refusesForApproval(result.content)) return { kind: "refused" };
  return null;
}

function asksForForms(error: DynamicRecord): boolean {
  const required = isDynamicRecord(error.data) ? error.data.requiredCapabilities : undefined;
  if (isDynamicRecord(required)) return Object.hasOwn(required, "elicitation");
  return error.code === MISSING_CAPABILITY_CODE;
}

export function inputRequired(result: unknown): McpInputRequired | null {
  if (!isDynamicRecord(result) || result.resultType !== "input_required" || !isDynamicRecord(result.inputRequests))
    return null;
  const forms: McpApprovalForm[] = [];
  for (const [key, request] of Object.entries(result.inputRequests)) {
    if (!isDynamicRecord(request) || request.method !== "elicitation/create" || !isDynamicRecord(request.params))
      return null;
    const { mode, message, requestedSchema } = request.params;
    if ((mode !== undefined && mode !== "form") || !isDynamicRecord(requestedSchema)) return null;
    forms.push({ key, message: isString(message) ? message : "", requestedSchema });
  }
  if (forms.length === 0) return null;
  return { forms, requestState: isString(result.requestState) ? result.requestState : null };
}

function refusesForApproval(content: unknown): boolean {
  if (!Array.isArray(content)) return false;
  return content.some((part) => {
    const text = isDynamicRecord(part) ? part.text : undefined;
    return isString(text) && GOOGLE_REFUSAL_TEXTS.some((refusal) => text.includes(refusal));
  });
}

export function statelessToolCall(
  call: McpToolCall,
  clientInfo: DynamicRecord,
  answers: { requestState: string | null; inputResponses: Record<string, McpFormAnswer> } | null,
): string {
  const meta: DynamicRecord = {
    ...call.meta,
    [PROTOCOL_VERSION_META]: STATELESS_PROTOCOL_VERSION,
    [CLIENT_INFO_META]: clientInfo,
    [CLIENT_CAPABILITIES_META]: { elicitation: { form: {} } },
  };
  return JSON.stringify({
    jsonrpc: "2.0",
    id: call.id,
    method: "tools/call",
    params: {
      name: call.name,
      arguments: call.arguments,
      _meta: meta,
      ...(answers
        ? {
            inputResponses: Object.fromEntries(
              Object.entries(answers.inputResponses).map(([key, answer]) => [
                key,
                answer.action === "accept"
                  ? { action: "accept", content: answer.content ?? {} }
                  : { action: answer.action },
              ]),
            ),
            ...(answers.requestState === null ? {} : { requestState: answers.requestState }),
          }
        : {}),
    },
  });
}

export function answerFor(text: string, contentType: string | null, id: JsonRpcId): DynamicRecord | null {
  const payloads = contentType?.toLowerCase().includes("text/event-stream") ? eventPayloads(text) : [text];
  for (const payload of payloads) {
    const message = parsedResponse(payload, id);
    if (message) return message;
  }
  return null;
}

export function eventPayload(event: string): string | null {
  const data = event
    .split(/\r\n|\n|\r/u)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice("data:".length).replace(/^ /u, ""));
  return data.length > 0 ? data.join("\n") : null;
}

function eventPayloads(text: string): string[] {
  return text.split(EVENT_END_ALL).flatMap((event) => {
    const payload = eventPayload(event);
    return payload === null ? [] : [payload];
  });
}

const EVENT_END_ALL = /\r\n\r\n|\n\n|\r\r/u;

export function parsedResponse(payload: string, id: JsonRpcId): DynamicRecord | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    return null;
  }
  if (!isDynamicRecord(parsed) || parsed.id !== id || "method" in parsed) return null;
  return isDynamicRecord(parsed.result) || isDynamicRecord(parsed.error) ? parsed : null;
}

export function providerAnswer(call: McpToolCall, message: DynamicRecord): DynamicRecord {
  const { error, result } = message;
  if (isDynamicRecord(error)) return { jsonrpc: "2.0", id: call.id, error };
  const {
    resultType: _resultType,
    inputRequests: _inputRequests,
    requestState: _requestState,
    ...rest
  } = isDynamicRecord(result) ? result : {};
  return { jsonrpc: "2.0", id: call.id, result: call.stateless ? { ...rest, resultType: "complete" } : rest };
}

export function messageAnswer(call: McpToolCall, text: string): DynamicRecord {
  return providerAnswer(call, {
    result: { isError: true, content: [{ type: "text", text }] },
  });
}
