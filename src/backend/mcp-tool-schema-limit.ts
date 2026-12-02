import { createHash } from "node:crypto";
import {
  COMPUTER_USE_MCP_SERVER_ID,
  GITHUB_CONNECTOR_MCP_SERVER_ID,
  type McpServerConfig,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Deferred, Effect, Exit, Result } from "effect";
import { listMcpToolSchemaSizes, type McpToolSchemaSize } from "./mcp-probe";
import type { ResolvedMcpServer, UsableMcpServer } from "./mcp-provider-shapes";

const TOOL_SCHEMA_CHECK_TIMEOUT_MS = 10_000;

const TOOL_SCHEMA_READ_KEPT_MS = 10 * 60_000;

const OPENBOT_MCP_SERVER_IDS: ReadonlySet<string> = new Set([
  COMPUTER_USE_MCP_SERVER_ID,
  GITHUB_CONNECTOR_MCP_SERVER_ID,
]);

type LargestToolSchema = McpToolSchemaSize | "none" | "unread";

interface ToolSchemaRead {
  readonly until: number;
  readonly largest: Deferred.Deferred<LargestToolSchema>;
}

const toolSchemaReads = new Map<string, ToolSchemaRead>();

export const withinToolSchemaLimit = Effect.fnUntraced(function* (
  servers: readonly UsableMcpServer[],
  limitBytes: number,
  checksStdio: boolean,
) {
  return yield* Effect.forEach(servers, (server) => checkToolSchemas(server, limitBytes, checksStdio), {
    concurrency: "unbounded",
  });
});

const checkToolSchemas = Effect.fnUntraced(function* (
  server: UsableMcpServer,
  limitBytes: number,
  checksStdio: boolean,
): Effect.fn.Return<UsableMcpServer> {
  if (server.error !== undefined || OPENBOT_MCP_SERVER_IDS.has(server.config.id)) return server;
  if (!checksStdio && server.config.transport === "stdio") return server;
  const largest = yield* largestToolSchema(server);
  if (largest === "none" || largest === "unread" || largest.bytes <= limitBytes) return server;
  return {
    config: server.config,
    error: sourceText("error.backend.mcpToolSchemaRefused", { tool: largest.name }),
    reason: "tool_schema_too_large",
  };
});

const largestToolSchema = Effect.fnUntraced(function* (server: ResolvedMcpServer) {
  const key = configKey(server.config);
  const now = Date.now();
  const held = toolSchemaReads.get(key);
  if (held && held.until > now) return yield* Deferred.await(held.largest);
  const largest = Deferred.makeUnsafe<LargestToolSchema>();
  toolSchemaReads.set(key, { until: now + TOOL_SCHEMA_READ_KEPT_MS, largest });
  return yield* Effect.result(listMcpToolSchemaSizes(server, TOOL_SCHEMA_CHECK_TIMEOUT_MS)).pipe(
    Effect.map((listed) => (Result.isFailure(listed) ? "unread" : largestOf(listed.success))),
    Effect.onExit((exit) =>
      Exit.isSuccess(exit)
        ? Deferred.succeed(largest, exit.value)
        : Effect.sync(() => toolSchemaReads.delete(key)).pipe(Effect.andThen(Deferred.succeed(largest, "unread"))),
    ),
  );
});

function largestOf(sizes: readonly McpToolSchemaSize[]): LargestToolSchema {
  return sizes.reduce<LargestToolSchema>(
    (found, tool) => (found === "none" || found === "unread" || tool.bytes > found.bytes ? tool : found),
    "none",
  );
}

function configKey(config: McpServerConfig): string {
  return createHash("sha256").update(JSON.stringify(config)).digest("hex");
}
