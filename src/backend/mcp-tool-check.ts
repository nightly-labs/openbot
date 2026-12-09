import { Deferred, Effect, Exit } from "effect";
import { findListedMcpTool, type ListedToolFinding } from "./mcp-probe";
import type { McpServerDrop, UsableMcpServer } from "./mcp-provider-shapes";

const TOOL_CHECK_MS = 10_000;
const TOOL_CHECK_KEEP_MS = 30 * 60_000;
const TOOL_CHECK_RETRY_MS = 5 * 60_000;

interface ToolCheck {
  readonly tool: Deferred.Deferred<string | null>;
  until: number;
}

export class McpToolCheck {
  readonly #checks = new Map<string, ToolCheck>();

  constructor(
    readonly finding: ListedToolFinding,
    readonly reason: McpServerDrop["reason"],
  ) {}

  readonly drops = Effect.fn("McpToolCheck.drops")(function* (
    this: McpToolCheck,
    servers: readonly UsableMcpServer[],
    refused: ReadonlySet<string>,
  ) {
    const checked = servers.filter((server) => !refused.has(server.config.name));
    const found = yield* Effect.forEach(checked, (server) => this.#tool(server), { concurrency: "unbounded" });
    const drops = new Map<string, McpServerDrop>();
    checked.forEach((server, index) => {
      const tool = found[index];
      if (tool) drops.set(server.config.id, { name: server.config.name, reason: this.reason, detail: tool });
    });
    return drops;
  });

  readonly #tool = Effect.fn("McpToolCheck.tool")(function* (this: McpToolCheck, server: UsableMcpServer) {
    if (server.error !== undefined) return null;
    const key = JSON.stringify([server.config, server.command, server.args, server.url]);
    const known = this.#checks.get(key);
    if (known && known.until > Date.now()) return yield* Deferred.await(known.tool);
    const check: ToolCheck = { tool: Deferred.makeUnsafe<string | null>(), until: Number.POSITIVE_INFINITY };
    this.#checks.set(key, check);
    const exit = yield* Effect.exit(
      findListedMcpTool(server, TOOL_CHECK_MS, this.finding).pipe(
        Effect.onExit((done) => {
          const found = Exit.isSuccess(done) ? done.value : undefined;
          check.until = Date.now() + (found === undefined ? TOOL_CHECK_RETRY_MS : TOOL_CHECK_KEEP_MS);
          if (Exit.hasInterrupts(done) && this.#checks.get(key) === check) this.#checks.delete(key);
          return Deferred.succeed(check.tool, found ?? null);
        }),
      ),
    );
    return Exit.isSuccess(exit) ? (exit.value ?? null) : null;
  });
}
