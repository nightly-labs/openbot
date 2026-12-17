import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";

export const OPENCODE_SENDS_MCP_FORMS_SINCE: string | null = null;

const CLIENT_CAPABILITIES_META = "io.modelcontextprotocol/clientCapabilities";
const APPROVAL_REFUSAL_TEXTS = ["requires user confirmation", "CONFIRMATION_REQUIRED"];

export function openCodeHidesMcpForms(version: string | null, sendsFormsSince: string | null): boolean {
  const current = version === null ? null : versionParts(version);
  const fixed = sendsFormsSince === null ? null : versionParts(sendsFormsSince);
  if (current === null || fixed === null) return true;
  for (const [index, part] of current.entries()) {
    const other = fixed[index] ?? 0;
    if (part !== other) return part < other;
  }
  return false;
}

function versionParts(version: string): number[] | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/u.exec(version.trim());
  return match ? match.slice(1).map(Number) : null;
}

export function withoutElicitation(body: Buffer, contentType: string | undefined): Buffer {
  if (!contentType?.toLowerCase().includes("json") || !body.includes('"elicitation"')) return body;
  let parsed: unknown;
  try {
    parsed = JSON.parse(body.toString("utf8"));
  } catch {
    return body;
  }
  const messages: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
  if (!messages.every(isDynamicRecord)) return body;
  const stripped = messages.map(messageWithoutElicitation);
  if (stripped.every((message, index) => message === messages[index])) return body;
  return Buffer.from(JSON.stringify(Array.isArray(parsed) ? stripped : stripped[0]));
}

function messageWithoutElicitation(message: DynamicRecord): DynamicRecord {
  if (!isDynamicRecord(message.params)) return message;
  let params = message.params;
  if (message.method === "initialize" && hasElicitation(params.capabilities))
    params = { ...params, capabilities: capabilitiesWithoutElicitation(params.capabilities) };
  const meta = params._meta;
  if (isDynamicRecord(meta) && hasElicitation(meta[CLIENT_CAPABILITIES_META]))
    params = {
      ...params,
      _meta: { ...meta, [CLIENT_CAPABILITIES_META]: capabilitiesWithoutElicitation(meta[CLIENT_CAPABILITIES_META]) },
    };
  return params === message.params ? message : { ...message, params };
}

function hasElicitation(capabilities: unknown): capabilities is DynamicRecord {
  return isDynamicRecord(capabilities) && Object.hasOwn(capabilities, "elicitation");
}

function capabilitiesWithoutElicitation(capabilities: DynamicRecord): DynamicRecord {
  return Object.fromEntries(Object.entries(capabilities).filter(([key]) => key !== "elicitation"));
}

export interface ApprovalRefusalRewriter {
  push: (chunk: string) => string;
  end: () => string;
}

export function approvalRefusalRewriter(
  contentType: string | null,
  serverUrl: string,
  explanation: string,
): ApprovalRefusalRewriter {
  const type = contentType?.toLowerCase() ?? "";
  const refusal: Refusal = { explanation, readsText: googleServer(serverUrl) };
  if (type.includes("text/event-stream")) return eventStreamRewriter(refusal);
  if (type.includes("json")) return jsonRewriter(refusal);
  return { push: (chunk) => chunk, end: () => "" };
}

interface Refusal {
  explanation: string;
  readsText: boolean;
}

export function googleServer(url: string): boolean {
  return URL.canParse(url) && new URL(url).hostname.endsWith(".googleapis.com");
}

function eventStreamRewriter(refusal: Refusal): ApprovalRefusalRewriter {
  let pending = "";
  const take = (final: boolean) => {
    let output = "";
    for (let match = EVENT_END.exec(pending); match; match = EVENT_END.exec(pending)) {
      output += explainedEvent(pending.slice(0, match.index), refusal) + match[0];
      pending = pending.slice(match.index + match[0].length);
    }
    if (final && pending) output += explainedEvent(pending, refusal);
    if (final) pending = "";
    return output;
  };
  return {
    push: (chunk) => {
      pending += chunk;
      return take(false);
    },
    end: () => take(true),
  };
}

const EVENT_END = /\r\n\r\n|\n\n|\r\r/u;

function explainedEvent(event: string, refusal: Refusal): string {
  const lines = event.split(/\r\n|\n|\r/u);
  const data = lines.filter((line) => line.startsWith("data:"));
  if (data.length === 0) return event;
  const explained = explainedJson(
    data.map((line) => line.slice("data:".length).replace(/^ /u, "")).join("\n"),
    refusal,
  );
  if (explained === null) return event;
  return [...lines.filter((line) => !line.startsWith("data:")), `data: ${explained}`].join("\n");
}

function jsonRewriter(refusal: Refusal): ApprovalRefusalRewriter {
  let pending: string | null = "";
  return {
    push: (chunk) => {
      if (pending === null) return chunk;
      pending += chunk;
      if (pending.length <= JSON_REWRITE_LIMIT) return "";
      const output = pending;
      pending = null;
      return output;
    },
    end: () => {
      if (pending === null) return "";
      const output = explainedJson(pending, refusal) ?? pending;
      pending = null;
      return output;
    },
  };
}

const JSON_REWRITE_LIMIT = 1024 * 1024;

function explainedJson(text: string, refusal: Refusal): string | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const messages: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
  if (!messages.every(isDynamicRecord)) return null;
  const explained = messages.map((message) => explainedMessage(message, refusal));
  if (explained.every((message, index) => message === messages[index])) return null;
  return JSON.stringify(Array.isArray(parsed) ? explained : explained[0]);
}

function explainedMessage(message: DynamicRecord, refusal: Refusal): DynamicRecord {
  const { error, result } = message;
  if (isDynamicRecord(error) && isDynamicRecord(error.data) && hasElicitation(error.data.requiredCapabilities))
    return { ...message, error: { ...error, message: refusal.explanation } };
  if (refusal.readsText && isDynamicRecord(result) && result.isError === true && refusesForApproval(result.content))
    return { ...message, result: { ...result, content: [{ type: "text", text: refusal.explanation }] } };
  return message;
}

function refusesForApproval(content: unknown): boolean {
  if (!Array.isArray(content)) return false;
  return content.some((part) => {
    const text = isDynamicRecord(part) ? part.text : undefined;
    return isString(text) && APPROVAL_REFUSAL_TEXTS.some((refusal) => text.includes(refusal));
  });
}
