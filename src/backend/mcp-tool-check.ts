import { createHash } from "node:crypto";
import { COMPUTER_USE_MCP_SERVER_ID, GITHUB_CONNECTOR_MCP_SERVER_ID } from "@openbot/contracts/ipc";
import { Deferred, Effect, Exit, Option, type Scope } from "effect";
import { findUnsupportedMcpTool, type McpToolRule, type UnsupportedMcpTool } from "./mcp-probe";
import {
  type AcpMcpServer,
  acpMcpServerName,
  type McpHandoff,
  type McpServerDrop,
  type ResolvedMcpServer,
  type UsableMcpServer,
} from "./mcp-provider-shapes";
import { hasSchemaLoop } from "./mcp-schema-loops";

const MUSE_WAIT_MS = 15_000;
const MUSE_LIMIT_MS = 2 * 60_000;
const KIMI_LIMIT_MS = 10_000;
const RECHECK_MS = 30 * 60_000;
const RETRY_MS = 5 * 60_000;
const KIMI_SCHEMA_BYTES = 15_000;
const KIMI_CLI_FUNCTION_NAME = /^[A-Za-z][A-Za-z0-9_-]*$/u;

const kimiSchema: McpToolRule = (_name, schema) =>
  Buffer.byteLength(JSON.stringify(schema ?? {})) > KIMI_SCHEMA_BYTES ? "unsupported_schema" : null;

const rules = {
  muse: (_name, schema) => (hasSchemaLoop(schema) ? "unsupported_schema" : null),
  kimi: kimiSchema,
  "kimi-cli": (name, schema) =>
    KIMI_CLI_FUNCTION_NAME.test(name) ? kimiSchema(name, schema) : "unsupported_tool_name",
} satisfies Record<string, McpToolRule>;

interface Check {
  readonly tool: Deferred.Deferred<UnsupportedMcpTool | null>;
  readonly answerBy: number;
  until: number;
}

export class McpToolCheck {
  readonly #checks = new Map<string, Check>();

  constructor(
    private readonly kind: keyof typeof rules,
    private readonly scope: Scope.Scope,
    private readonly confined = false,
  ) {}

  readonly handoff = Effect.fn("McpToolCheck.handoff")(function* (
    this: McpToolCheck,
    servers: readonly UsableMcpServer[],
    offered: McpHandoff<AcpMcpServer[]>,
    own: readonly string[] = [],
    form?: (name: string) => string,
  ) {
    const now = Date.now();
    for (const [key, check] of this.#checks) if (check.until <= now) this.#checks.delete(key);
    const refused = new Set(offered.dropped.map((drop) => drop.name));
    const candidates = servers.filter((server): server is ResolvedMcpServer => {
      const { config } = server;
      if (server.error !== undefined || refused.has(config.name)) return false;
      if (this.confined && config.transport === "stdio") return false;
      return (
        this.kind === "muse" ||
        (config.id !== COMPUTER_USE_MCP_SERVER_ID && config.id !== GITHUB_CONNECTOR_MCP_SERVER_ID)
      );
    });
    const found = yield* Effect.forEach(candidates, (server) => this.#check(server), { concurrency: "unbounded" });
    const dropped: McpServerDrop[] = [...offered.dropped];
    const omit = new Set<string>();
    candidates.forEach(({ config }, index) => {
      const tool = found[index];
      if (!tool) return;
      dropped.push({ name: config.name, ...tool });
      omit.add(acpMcpServerName(config, own, form));
    });
    return { servers: offered.servers.filter((entry) => !omit.has(entry.name)), dropped };
  });

  readonly #check = Effect.fn("McpToolCheck.check")(function* (this: McpToolCheck, server: ResolvedMcpServer) {
    const key = createHash("sha256").update(JSON.stringify(server)).digest("hex");
    const limit = this.kind === "muse" ? MUSE_LIMIT_MS : KIMI_LIMIT_MS;
    const known = this.#checks.get(key);
    const check = known ?? {
      tool: Deferred.makeUnsafe<UnsupportedMcpTool | null>(),
      answerBy: Date.now() + (this.kind === "muse" ? MUSE_WAIT_MS : limit),
      until: Infinity,
    };
    if (!known) {
      this.#checks.set(key, check);
      yield* Effect.forkIn(
        findUnsupportedMcpTool(server, limit, rules[this.kind]).pipe(
          Effect.onExit((done) => {
            if (Exit.hasInterrupts(done)) {
              this.#checks.delete(key);
              return Deferred.interrupt(check.tool);
            }
            const found = Exit.isSuccess(done) ? done.value : undefined;
            check.until = Date.now() + (found === undefined ? RETRY_MS : RECHECK_MS);
            return Deferred.succeed(check.tool, found ?? null);
          }),
        ),
        this.scope,
        { startImmediately: true },
      );
    }
    if (Deferred.isDoneUnsafe(check.tool)) return yield* Deferred.await(check.tool);
    const wait = Math.max(0, check.answerBy - Date.now());
    const result = yield* Deferred.await(check.tool).pipe(Effect.timeoutOption(wait));
    if (Option.isSome(result)) return result.value;
    return this.kind === "muse" ? { reason: "schema_check_pending" as const, detail: "" } : null;
  });
}
