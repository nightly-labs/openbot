import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { McpManagementInput, McpManagementState } from "@openbot/contracts/openbot-mcp";
import { createOpenBotLogger, registerSecretValue } from "@openbot/logging";
import { Effect, Exit, Scope } from "effect";
import { mcpTaskSenderId, readMcpTaskGrant } from "../backend/agent/mcp-task-access";
import { mcpCall, mcpSync } from "../backend/mcp-effects";
import { readBodyWithin } from "./http-body";
import { listenLoopbackExact } from "./listen-loopback";
import { digest, McpAccess } from "./openbot-mcp-access";
import { type OpenBotMcpOptions, OpenBotMcpTools } from "./openbot-mcp-tools";

const logger = createOpenBotLogger("openbot-mcp");

function reject(response: ServerResponse, status: number): void {
  response.writeHead(status);
  response.end();
}

export class OpenBotMcpServer {
  readonly #root: string;
  readonly #access: McpAccess;
  readonly #tools: OpenBotMcpTools;
  readonly #scope = Scope.makeUnsafe();
  #server: Server | null = null;
  #port = 0;
  #stopped = false;

  constructor(root: string, options: OpenBotMcpOptions) {
    this.#root = root;
    this.#access = new McpAccess(root, options);
    this.#tools = new OpenBotMcpTools(this.#access);
  }

  manage(input: McpManagementInput): Effect.Effect<McpManagementState, unknown> {
    return this.#access.writes.withPermit(
      this.#access.manage(input, () => this.start().pipe(Effect.map(() => (this.#server?.listening ? this.#port : 0)))),
    );
  }

  readonly start = Effect.fn("OpenBotMcpServer.start")(function* (this: OpenBotMcpServer) {
    if (this.#stopped || this.#server) return;
    const portText = yield* mcpCall(() => readFile(join(this.#root, "port"), "utf8")).pipe(
      Effect.orElseSucceed(() => null),
    );
    if (portText === null || this.#stopped) return;
    const port = Number(portText.trim());
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
      logger.warn("The OpenBot MCP port is invalid.");
      return;
    }
    yield* this.#access
      .upgradeKeys()
      .pipe(Effect.catch(() => Effect.sync(() => logger.warn("Could not update existing MCP key lifetimes."))));
    if (this.#stopped || this.#server) return;
    const server = createServer((request, response) => {
      Effect.runFork(
        Effect.forkIn(
          this.#handle(request, response).pipe(
            Effect.catchCause(() =>
              Effect.sync(() => {
                if (!response.headersSent) reject(response, 500);
                else response.destroy();
              }),
            ),
          ),
          this.#scope,
          { startImmediately: true },
        ),
      );
    });
    this.#server = server;
    const bound = yield* mcpCall(() => listenLoopbackExact(server, () => new Error("MCP listen failed"), port)).pipe(
      Effect.orElseSucceed(() => null),
    );
    if (bound === null) {
      this.#server = null;
      logger.warn("The OpenBot MCP port is unavailable.");
      return;
    }
    this.#port = bound;
    logger.info(`OpenBot MCP listens on loopback port ${bound}.`);
  }).bind(this);

  readonly stop = Effect.fn("OpenBotMcpServer.stop")(function* (this: OpenBotMcpServer) {
    this.#stopped = true;
    const server = this.#server;
    this.#server = null;
    if (server) {
      server.closeAllConnections();
      yield* Effect.callback<void>((resume) => {
        server.close(() => resume(Effect.void));
      });
    }
    yield* Scope.close(this.#scope, Exit.void);
  }).bind(this);

  readonly #handle = Effect.fn("OpenBotMcpServer.handle")(function* (
    this: OpenBotMcpServer,
    request: IncomingMessage,
    response: ServerResponse,
  ) {
    response.setHeader("cache-control", "no-store");
    if (this.#stopped) return reject(response, 403);
    const remote = this.#access.remote;
    const external = remote && request.headers.host === new URL(remote.origin).host;
    if (external) {
      if (request.headers.origin !== undefined && request.headers.origin !== remote.origin)
        return reject(response, 403);
      if (yield* remote.handle(request, response)) return;
    } else if (request.headers.host !== `127.0.0.1:${this.#port}` || request.headers.origin !== undefined)
      return reject(response, 403);
    const unauthorized = () => {
      if (external) response.setHeader("www-authenticate", remote.challenge);
      return reject(response, 401);
    };
    if (request.url !== "/mcp") return reject(response, 404);
    if (request.method !== "POST") return reject(response, 405);
    const token = request.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    if (!token) return unauthorized();
    const senderId = mcpTaskSenderId(digest(token));
    const readGrant = readMcpTaskGrant(this.#root, senderId);
    const grant = yield* readGrant;
    if (!grant || Boolean(external) !== Boolean(grant.remote) || (external && grant.remoteOrigin !== remote.origin))
      return unauthorized();
    registerSecretValue(token);
    const body = yield* mcpCall(() => readBodyWithin(request, 512 * 1024));
    if (!body) return reject(response, 413);
    const message = yield* mcpSync(() => JSON.parse(body.toString("utf8"))).pipe(Effect.orElseSucceed(() => null));
    if (!message || typeof message !== "object" || Array.isArray(message)) return reject(response, 400);
    const active = () => readGrant.pipe(Effect.map((latest) => !this.#stopped && isDeepStrictEqual(latest, grant)));
    const mcp = this.#tools.server(grant, senderId, active);
    const progress =
      message.method === "tools/call" &&
      message.params?.name === "wait_for_task" &&
      message.params?._meta?.progressToken !== undefined;
    const http = new StreamableHTTPServerTransport({ enableJsonResponse: !progress });
    const transport: Transport = {
      start: () => {
        http.onclose = () => transport.onclose?.();
        http.onerror = (error) => transport.onerror?.(error);
        http.onmessage = (message, extra) => transport.onmessage?.(message, extra);
        return http.start();
      },
      send: (message, options) => http.send(message, options),
      close: () => http.close(),
    };
    yield* mcpCall(() => mcp.connect(transport)).pipe(
      Effect.andThen(mcpCall(() => http.handleRequest(request, response, message))),
      Effect.ensuring(mcpCall(() => mcp.close()).pipe(Effect.ignore)),
    );
  }).bind(this);
}
