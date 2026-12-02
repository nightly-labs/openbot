import { createHash } from "node:crypto";
import {
  COMPUTER_USE_MCP_SERVER_ID,
  GITHUB_CONNECTOR_MCP_SERVER_ID,
  type McpServerConfig,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Result } from "effect";
import { listMcpToolSchemaSizes, type McpToolSchemaSize } from "./mcp-probe";
import type { UsableMcpServer } from "./mcp-provider-shapes";

const TOOL_SCHEMA_CHECK_TIMEOUT_MS = 10_000;

const OPENBOT_MCP_SERVER_IDS: ReadonlySet<string> = new Set([
  COMPUTER_USE_MCP_SERVER_ID,
  GITHUB_CONNECTOR_MCP_SERVER_ID,
]);

const largestToolSchemas = new Map<string, McpToolSchemaSize | null>();

export const withinToolSchemaLimit = Effect.fnUntraced(function* (
  servers: readonly UsableMcpServer[],
  limitBytes: number,
) {
  return yield* Effect.forEach(servers, (server) => checkToolSchemas(server, limitBytes), {
    concurrency: "unbounded",
  });
});

const checkToolSchemas = Effect.fnUntraced(function* (
  server: UsableMcpServer,
  limitBytes: number,
): Effect.fn.Return<UsableMcpServer> {
  if (server.error !== undefined || OPENBOT_MCP_SERVER_IDS.has(server.config.id)) return server;
  const key = configKey(server.config);
  let largest = largestToolSchemas.get(key);
  if (largest === undefined) {
    const listed = yield* Effect.result(listMcpToolSchemaSizes(server, TOOL_SCHEMA_CHECK_TIMEOUT_MS));
    if (Result.isFailure(listed)) return server;
    largest = listed.success.reduce<McpToolSchemaSize | null>(
      (found, tool) => (found === null || tool.bytes > found.bytes ? tool : found),
      null,
    );
    largestToolSchemas.set(key, largest);
  }
  if (largest === null || largest.bytes <= limitBytes) return server;
  return {
    config: server.config,
    error: sourceText("error.backend.mcpToolSchemaRefused", { tool: largest.name }),
    reason: "tool_schema_too_large",
  };
});

function configKey(config: McpServerConfig): string {
  return createHash("sha256").update(JSON.stringify(config)).digest("hex");
}
