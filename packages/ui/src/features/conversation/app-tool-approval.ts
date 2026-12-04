import type { AgentApproval } from "@openbot/contracts/ipc";
import { sourceTextValues } from "@openbot/i18n";

export interface AppToolCall {
  app: string;
  tool: string;
}

export interface AppToolInputField {
  name: string;
  value: string;
}

export function appToolCall(approval: AgentApproval): AppToolCall | null {
  if (approval.kind !== "permissions" || !approval.reason) return null;
  const values = sourceTextValues(approval.reason, "status.agent.mcpToolApproval");
  const app = values?.app?.trim();
  const tool = values?.tool?.trim();
  return app && tool ? { app, tool } : null;
}

export function appToolInputFields(input: string | null): AppToolInputField[] | null {
  if (!input) return null;
  try {
    return objectFields(JSON.parse(input));
  } catch {
    return null;
  }
}

function objectFields(value: unknown): AppToolInputField[] | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length === 0) return null;
  const readable = entries.map(([name]) => name.replaceAll(/[_-]+/gu, " ").trim() || name);
  const names = new Set(readable).size === readable.length ? readable : entries.map(([name]) => name);
  return entries.map(([, field], index) => ({
    name: names[index] ?? "",
    value: typeof field === "string" ? field : JSON.stringify(field),
  }));
}
