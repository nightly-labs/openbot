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

export function explainedApprovalRefusals(text: string, contentType: string | null, explanation: string): string {
  const type = contentType?.toLowerCase() ?? "";
  if (type.includes("text/event-stream"))
    return text
      .split("\n")
      .map((line) => {
        if (!line.startsWith("data:")) return line;
        const explained = explainedJson(line.slice("data:".length).trim(), explanation);
        return explained === null ? line : `data: ${explained}`;
      })
      .join("\n");
  if (!type.includes("json")) return text;
  return explainedJson(text, explanation) ?? text;
}

function explainedJson(text: string, explanation: string): string | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const messages: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
  if (!messages.every(isDynamicRecord)) return null;
  const explained = messages.map((message) => explainedMessage(message, explanation));
  if (explained.every((message, index) => message === messages[index])) return null;
  return JSON.stringify(Array.isArray(parsed) ? explained : explained[0]);
}

function explainedMessage(message: DynamicRecord, explanation: string): DynamicRecord {
  const { error, result } = message;
  if (isDynamicRecord(error) && isDynamicRecord(error.data) && hasElicitation(error.data.requiredCapabilities))
    return { ...message, error: { ...error, message: explanation } };
  if (isDynamicRecord(result) && result.isError === true && refusesForApproval(result.content))
    return { ...message, result: { ...result, content: [{ type: "text", text: explanation }] } };
  return message;
}

function refusesForApproval(content: unknown): boolean {
  if (!Array.isArray(content)) return false;
  return content.some((part) => {
    const text = isDynamicRecord(part) ? part.text : undefined;
    return isString(text) && APPROVAL_REFUSAL_TEXTS.some((refusal) => text.includes(refusal));
  });
}
