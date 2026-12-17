import { isDynamicRecord } from "../runtime-values";

export const MCP_SERVERS_EVENTS_CAPABILITY = "mcp-servers-events-v1";

export type McpServersEvent = { type: "mcp-servers-changed" };

export function mcpServersEvent(value: unknown): McpServersEvent | null {
  if (!isDynamicRecord(value) || value.type !== "mcp-servers-changed") return null;
  return { type: "mcp-servers-changed" };
}
