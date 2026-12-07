import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { once } from "node:events";
import { createServer, type Server as HttpServer, type IncomingMessage, type ServerResponse } from "node:http";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, registerSecretValue, toLogValue } from "@openbot/logging";
import { Effect, Semaphore } from "effect";
import { runCauseEffect } from "./effect-boundary";
import { McpOperationError, mcpCall, mcpSync } from "./mcp-effects";
import {
  extractInputElicitationRequest,
  extractInputRequired,
  hasClientElicitationMeta,
  MAX_INPUT_REQUIRED_ROUNDS,
  MCP_ELICITATION_CLIENT_CAPABILITY,
  type McpElicitationRequest,
  type McpElicitationResponse,
  normalizeMcpElicitationResponse,
  toMcpElicitationRequest,
  withClientElicitationMeta,
} from "./mcp-elicitation";

const logger = createOpenBotLogger("mcp-oauth-proxy");

const MAX_BODY_BYTES = 4 * 1024 * 1024;
const POST_HEADER_TIMEOUT_MS = 5 * 60_000;
const OTHER_HEADER_TIMEOUT_MS = 30_000;
const MAX_REDIRECTS = 3;
const SIGN_IN_NEEDED_CODE = -32001;
const MAX_INITIALIZE_BYTES = 64 * 1024;
const MAX_AGENT_NAME_LENGTH = 80;
const MAX_ELICITATION_SESSIONS = 512;
const INPUT_CAPABLE_METHODS = new Set(["tools/call", "prompts/get", "resources/read"]);

const FORWARDED_REQUEST_HEADERS = [
  "accept",
  "content-type",
  "mcp-session-id",
  "mcp-protocol-version",
  "mcp-method",
  "mcp-name",
  "last-event-id",
];
const FORWARDED_REQUEST_HEADER_PREFIX = "mcp-param-";
const FORWARDED_RESPONSE_HEADERS = ["content-type", "cache-control", "mcp-session-id", "mcp-protocol-version"];

export interface McpOAuthProxySettings {
  port: number | null;
  secret: string;
}

export interface McpOAuthProxySettingsStore {
  read: () => McpOAuthProxySettings | null;
  write: (settings: McpOAuthProxySettings) => Effect.Effect<void, McpOperationError>;
}

export interface McpOAuthProxyTarget {
  url: string;
  headers: ReadonlyArray<{ key: string; value: string }>;
  token: string;
}

export interface McpOAuthProxyElicitInput {
  route: string;
  agentKey: string | null;
  request: McpElicitationRequest;
  signal: AbortSignal;
}

export type McpOAuthProxyElicit = (input: McpOAuthProxyElicitInput) => Promise<McpElicitationResponse>;

export interface McpOAuthProxyOptions {
  settings: McpOAuthProxySettingsStore | null;
  target: (route: string) => Effect.Effect<McpOAuthProxyTarget | null, McpOperationError>;
  refresh: (url: string, rejected: string) => Effect.Effect<string | null, McpOperationError>;
  scopeRefused: (url: string, rejected: string, scope: string | null) => Effect.Effect<void, McpOperationError>;
  signInEnded: (url: string) => boolean;
  client?: McpOAuthProxyClient;
  elicit?: McpOAuthProxyElicit;
}

interface McpOAuthProxyClient {
  version: string;
  agentName: (agentKey: string) => string | null;
}

export interface McpOAuthProxyRoute {
  url: string;
  bearer: string;
}

export class McpOAuthProxy {
  readonly #options: McpOAuthProxyOptions;
  readonly #starting = Semaphore.makeUnsafe(1);
  #server: HttpServer | null = null;
  #port: number | null = null;
  #secret: string | null = null;
  readonly #failedStarts = new Map<string, boolean>();
  readonly #attempts = new Map<string, number>();
  readonly #proxyElicitationRoutes = new Set<string>();
  readonly #proxyElicitationSessions = new Set<string>();

  constructor(options: McpOAuthProxyOptions) {
    this.#options = options;
  }

  readonly route = Effect.fn("McpOAuthProxy.route")(function* (
    this: McpOAuthProxy,
    route: string,
    agentKey: string | null = null,
  ): Effect.fn.Return<McpOAuthProxyRoute, McpOperationError> {
    const { port, secret } = yield* this.#start();
    const path = agentKey ? `${route}/${agentKey}` : route;
    const bearer = routeBearer(secret, path);
    registerSecretValue(bearer);
    let attempt = this.#attempts.get(path) ?? 0;
    if (this.#failedStarts.delete(path)) this.#attempts.set(path, ++attempt);
    return { url: `http://127.0.0.1:${port}/mcp/${path}${attempt > 0 ? `?attempt=${attempt}` : ""}`, bearer };
  });

  failedStart(route: string): boolean {
    for (const [path, reported] of this.#failedStarts) if (!reported && onRoute(path, route)) return true;
    return false;
  }

  reportedFailedStart(route: string): void {
    for (const path of this.#failedStarts.keys()) if (onRoute(path, route)) this.#failedStarts.set(path, true);
  }

  readonly identity = Effect.fn("McpOAuthProxy.identity")(function* (this: McpOAuthProxy) {
    const { port, secret } = yield* this.#start();
    return createHash("sha256").update(`${port}\u0000${secret}`).digest("hex");
  });

  readonly close = Effect.fn("McpOAuthProxy.close")(function* (this: McpOAuthProxy) {
    const server = this.#server;
    this.#server = null;
    this.#port = null;
    this.#secret = null;
    this.#failedStarts.clear();
    this.#attempts.clear();
    if (!server) return;
    yield* Effect.callback<void>((resume) => {
      server.close(() => resume(Effect.void));
      server.closeAllConnections();
    });
  });

  readonly #start = Effect.fn("McpOAuthProxy.start")(function* (this: McpOAuthProxy) {
    return yield* this.#starting.withPermit(
      Effect.gen({ self: this }, function* () {
        if (this.#port !== null && this.#secret !== null) return { port: this.#port, secret: this.#secret };
        const saved = yield* mcpSync(() => this.#options.settings?.read() ?? null);
        const server = yield* this.#listen(saved?.port ?? 0).pipe(
          Effect.catch((error) => (saved?.port == null ? Effect.fail(error) : this.#listen(0))),
        );
        const address = server.address();
        if (!address || isString(address)) {
          server.close();
          return yield* new McpOperationError({ cause: new Error("The MCP sign-in proxy has no loopback port.") });
        }
        const secret =
          saved && (saved.port === null || saved.port === address.port)
            ? saved.secret
            : randomBytes(32).toString("base64url");
        registerSecretValue(secret);
        this.#server = server;
        this.#port = address.port;
        this.#secret = secret;
        if (this.#options.settings && (saved?.port !== address.port || saved.secret !== secret)) {
          yield* this.#options.settings.write({ port: address.port, secret }).pipe(
            Effect.catch((error) =>
              Effect.sync(() => {
                logger.warn("The MCP sign-in proxy port could not be saved.", { cause: toLogValue(error.cause) });
              }),
            ),
          );
        }
        return { port: address.port, secret };
      }),
    );
  });

  #listen(port: number): Effect.Effect<HttpServer, McpOperationError> {
    return Effect.callback((resume) => {
      const server = createServer((request, response) => {
        void runCauseEffect(this.#handle(request, response));
      });
      let transferred = false;
      const failed = (cause: Error) => resume(Effect.fail(new McpOperationError({ cause })));
      server.once("error", failed);
      server.listen(port, "127.0.0.1", () => {
        transferred = true;
        server.off("error", failed);
        resume(Effect.succeed(server));
      });
      return Effect.sync(() => {
        server.off("error", failed);
        if (!transferred) server.close();
      });
    });
  }

  readonly #handle = Effect.fn("McpOAuthProxy.handle")(function* (
    this: McpOAuthProxy,
    request: IncomingMessage,
    response: ServerResponse,
  ) {
    yield* this.#answer(request, response).pipe(
      Effect.catch((error) => (response.destroyed ? Effect.void : answerFailure(response, error))),
    );
  });

  readonly #answer = Effect.fn("McpOAuthProxy.answer")(function* (
    this: McpOAuthProxy,
    request: IncomingMessage,
    response: ServerResponse,
  ) {
    const port = this.#port;
    const secret = this.#secret;
    if (port === null || secret === null || !allowedHost(request.headers.host, port)) return refuse(response, 403);
    const controller = new AbortController();
    response.once("close", () => controller.abort());
    const [, route, agentKey] =
      /^\/mcp\/([0-9a-f]{32})(?:\/([0-9a-f]{32}))?(?:\?[^#]*)?$/u.exec(request.url ?? "") ?? [];
    if (!route) return refuse(response, 403);
    const path = agentKey ? `${route}/${agentKey}` : route;
    if (!authorized(request, routeBearer(secret, path))) return refuse(response, 403);
    const method = request.method ?? "";
    if (method !== "POST" && method !== "GET" && method !== "DELETE") {
      response.writeHead(405, { allow: "POST, GET, DELETE" });
      response.end();
      return;
    }
    const read = method === "POST" ? yield* readBody(request) : null;
    if (read === "too-large") return refuse(response, 413);
    const start = { answered: false };
    const relay = this.#relay(request, response, method, read, route, agentKey ?? null, controller, start);
    if (!read || initializeRequest(read, request) === null) return yield* relay;
    yield* relay.pipe(
      Effect.ensuring(
        Effect.sync(() => {
          if (start.answered) this.#failedStarts.delete(path);
          else this.#failedStarts.set(path, false);
        }),
      ),
    );
  });

  readonly #relay = Effect.fn("McpOAuthProxy.relay")(function* (
    this: McpOAuthProxy,
    request: IncomingMessage,
    response: ServerResponse,
    method: string,
    read: Buffer | null,
    route: string,
    agentKey: string | null,
    controller: AbortController,
    start: { answered: boolean },
  ): Effect.fn.Return<void, McpOperationError> {
    const target = yield* this.#options.target(route);
    if (!target) return refuseRequests(response, method, read, sourceText("error.backend.mcpOAuthSignInNeeded"));
    const path = agentKey ? `${route}/${agentKey}` : route;
    const sessionId = headerString(request.headers["mcp-session-id"]);
    if (method === "DELETE" && sessionId) {
      this.#proxyElicitationSessions.delete(sessionKey(path, sessionId));
    }
    const elicit = this.#options.elicit;
    const initFlags = read ? initializeCapabilities(read, request) : null;
    if (elicit && initFlags !== null) {
      if (initFlags.hasElicitation) this.#proxyElicitationRoutes.delete(path);
      else this.#proxyElicitationRoutes.add(path);
    }
    const shouldProxyElicitation = Boolean(elicit && this.#shouldProxyElicitation(path, sessionId));
    const client = this.#options.client;
    const prepared = read
      ? yield* mcpSync(() =>
          prepareOutboundBody(read, request, {
            client: client ?? null,
            agentKey,
            injectElicitationCapability: Boolean(elicit && initFlags && !initFlags.hasElicitation),
            injectClientCapabilitiesMeta: Boolean(elicit),
          }),
        )
      : null;
    const callContext = prepared && elicit ? extractCallToolMetaContext(prepared.body, request) : null;
    const body = prepared ? prepared.body : read;
    const { answer: upstream, token } = yield* this.#forward(target, request, method, body, controller);
    if (upstream instanceof Response && upstream.status === 403) {
      const scope = insufficientScopeChallenge(upstream.headers.get("www-authenticate") ?? "");
      if (scope !== undefined) {
        yield* discard(upstream);
        yield* this.#options.scopeRefused(target.url, token, scope);
        logger.warn("The MCP server asked for more access than the sign-in of this computer gives.");
        return refuseRequests(response, method, body, sourceText("error.backend.mcpOAuthScopeNeeded"));
      }
    }
    if (!(upstream instanceof Response)) {
      const ended = this.#options.signInEnded(target.url);
      logger.warn("The MCP server refused a request with the sign-in of this computer.", {
        challengeError: upstream.challengeError,
        renewed: upstream.renewed,
        signInActive: !ended,
      });
      const message =
        ended || !upstream.renewed
          ? sourceText("error.backend.mcpOAuthSignInNeeded")
          : sourceText("error.backend.mcpOAuthRequestRefused");
      return refuseRequests(response, method, body, message);
    }
    if (elicit && initFlags !== null) {
      const createdSessionId = upstream.headers.get("mcp-session-id");
      if (createdSessionId) {
        if (initFlags.hasElicitation) this.#proxyElicitationSessions.delete(sessionKey(path, createdSessionId));
        else this.#rememberElicitationSession(path, createdSessionId);
      }
    }
    const refused = upstream.status === 400 && method === "POST" ? notificationMethods(body) : null;
    if (refused) {
      yield* discard(upstream);
      logger.warn("The MCP server refused a notification. The sign-in proxy accepted it.", { methods: refused });
      response.writeHead(202);
      response.end();
      return;
    }
    if (elicit && (shouldProxyElicitation || callContext)) {
      const contentType = (upstream.headers.get("content-type") ?? "").toLowerCase();
      if (
        upstream.ok &&
        (method === "GET" || contentType.includes("text/event-stream") || contentType.includes("json"))
      ) {
        yield* this.#relayWithElicitation({
          target,
          request,
          response,
          method,
          upstream,
          route,
          agentKey,
          elicit,
          interceptCreateElicitation: shouldProxyElicitation,
          callContext,
          controller,
          start,
        });
        return;
      }
    }
    const headers: Record<string, string> = {};
    for (const name of FORWARDED_RESPONSE_HEADERS) {
      const value = upstream.headers.get(name);
      if (value !== null) headers[name] = value;
    }
    response.writeHead(upstream.status, headers);
    response.flushHeaders();
    start.answered = upstream.ok;
    if (!upstream.body) {
      response.end();
      return;
    }
    const stream = upstream.body;
    yield* mcpCall(() => pipeBody(stream, response, controller.signal));
  });

  #shouldProxyElicitation(path: string, sessionId: string | null): boolean {
    if (sessionId && this.#proxyElicitationSessions.has(sessionKey(path, sessionId))) return true;
    return this.#proxyElicitationRoutes.has(path);
  }

  #rememberElicitationSession(path: string, sessionId: string): void {
    const key = sessionKey(path, sessionId);
    this.#proxyElicitationSessions.delete(key);
    this.#proxyElicitationSessions.add(key);
    while (this.#proxyElicitationSessions.size > MAX_ELICITATION_SESSIONS) {
      const oldest = this.#proxyElicitationSessions.values().next();
      if (oldest.done) break;
      this.#proxyElicitationSessions.delete(oldest.value);
    }
  }

  readonly #replyElicitation = Effect.fn("McpOAuthProxy.replyElicitation")(function* (
    this: McpOAuthProxy,
    target: McpOAuthProxyTarget,
    request: IncomingMessage,
    sessionOverride: string | null,
    rpcId: JsonRpcId,
    result: McpElicitationResponse,
    controller: AbortController,
  ) {
    const headers: IncomingHttpHeadersRecord = {
      ...(isString(request.headers["mcp-session-id"])
        ? { "mcp-session-id": request.headers["mcp-session-id"] }
        : sessionOverride
          ? { "mcp-session-id": sessionOverride }
          : {}),
      ...(isString(request.headers["mcp-protocol-version"])
        ? { "mcp-protocol-version": request.headers["mcp-protocol-version"] }
        : {}),
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    };
    const replyRequest = createSyntheticRequest(request, headers);
    const payload = Buffer.from(JSON.stringify({ jsonrpc: "2.0", id: rpcId, result }));
    const { answer } = yield* this.#forward(target, replyRequest, "POST", payload, controller);
    if (answer instanceof Response) yield* discard(answer);
  });

  readonly #relayWithElicitation = Effect.fn("McpOAuthProxy.relayWithElicitation")(function* (
    this: McpOAuthProxy,
    options: {
      target: McpOAuthProxyTarget;
      request: IncomingMessage;
      response: ServerResponse;
      method: string;
      upstream: Response;
      route: string;
      agentKey: string | null;
      elicit: McpOAuthProxyElicit;
      interceptCreateElicitation: boolean;
      callContext: CallToolMetaContext | null;
      controller: AbortController;
      start: { answered: boolean };
    },
  ): Effect.fn.Return<void, McpOperationError> {
    const {
      target,
      request,
      response,
      method,
      route,
      agentKey,
      elicit,
      interceptCreateElicitation,
      controller,
      start,
    } = options;
    let current = options.upstream;
    let callContext = options.callContext;
    let headersWritten = false;
    const pinnedSessionId = current.headers.get("mcp-session-id");

    const writeResponseHeaders = (source: Response) => {
      if (headersWritten) return;
      headersWritten = true;
      const headers = forwardedResponseHeaders(source, pinnedSessionId);
      response.writeHead(source.status, headers);
      response.flushHeaders();
      start.answered = source.ok;
    };

    if (method === "GET") {
      writeResponseHeaders(current);
    }

    for (let round = 0; round <= MAX_INPUT_REQUIRED_ROUNDS; round += 1) {
      const contentType = (current.headers.get("content-type") ?? "").toLowerCase();
      if (contentType.includes("text/event-stream")) {
        const outcome = yield* mcpCall(() =>
          consumeSseWithElicitation({
            stream: current.body,
            signal: controller.signal,
            interceptCreateElicitation,
            callRequestId: callContext ? callContext.id : undefined,
            originalRequestId: callContext ? callContext.originalId : undefined,
            onWriteEvent: (rawEvent) =>
              writeChunk(response, rawEvent, controller.signal, () => writeResponseHeaders(current)),
            onElicitationCreate: async (rpcId, elicitReq, cancelSignal) => {
              const abortLink = linkSignals(controller.signal, cancelSignal);
              try {
                const answer = normalizeMcpElicitationResponse(
                  await elicit({ route, agentKey, request: elicitReq, signal: abortLink.signal }),
                );
                await runCauseEffect(
                  this.#replyElicitation(target, request, pinnedSessionId, rpcId, answer, controller),
                );
              } finally {
                abortLink.cleanup();
              }
            },
          }),
        );
        const inputRequired = outcome.inputRequired;
        if (!inputRequired || !callContext || round === MAX_INPUT_REQUIRED_ROUNDS) {
          if (!headersWritten) writeResponseHeaders(current);
          response.end();
          return;
        }
        const nextUserInput = yield* mcpCall(() =>
          collectInputRequiredResponses({
            inputRequests: inputRequired.inputRequests,
            elicit: (elicitReq) => elicit({ route, agentKey, request: elicitReq, signal: controller.signal }),
          }),
        );
        const nextBody = rebuildCallToolBody(callContext, nextUserInput, inputRequired.requestState, round + 1);
        callContext = nextBody.context;
        const nextForward = yield* this.#forward(target, request, method, nextBody.buffer, controller);
        if (!(nextForward.answer instanceof Response)) {
          writeResponseHeaders(current);
          response.end();
          return;
        }
        current = nextForward.answer;
        continue;
      }

      if (contentType.includes("json") && callContext) {
        const text = yield* mcpCall(() => current.text());
        const parsed = parseJsonSafe(text);
        if (isDynamicRecord(parsed) && jsonRpcIdMatches(parsed.id, callContext.id) && "result" in parsed) {
          const inputRequired = extractInputRequired(parsed.result);
          if (inputRequired && round < MAX_INPUT_REQUIRED_ROUNDS) {
            const nextUserInput = yield* mcpCall(() =>
              collectInputRequiredResponses({
                inputRequests: inputRequired.inputRequests,
                elicit: (elicitReq) => elicit({ route, agentKey, request: elicitReq, signal: controller.signal }),
              }),
            );
            const nextBody = rebuildCallToolBody(callContext, nextUserInput, inputRequired.requestState, round + 1);
            callContext = nextBody.context;
            const nextForward = yield* this.#forward(target, request, method, nextBody.buffer, controller);
            if (!(nextForward.answer instanceof Response)) {
              writeResponseHeaders(current);
              response.end(restoreJsonRpcId(text, parsed, callContext));
              return;
            }
            current = nextForward.answer;
            continue;
          }
          writeResponseHeaders(current);
          response.end(restoreJsonRpcId(text, parsed, callContext));
          return;
        }
        writeResponseHeaders(current);
        response.end(text);
        return;
      }

      writeResponseHeaders(current);
      if (!current.body) {
        response.end();
        return;
      }
      const stream = current.body;
      yield* mcpCall(() => pipeBody(stream, response, controller.signal));
      return;
    }
  });

  readonly #forward = Effect.fn("McpOAuthProxy.forward")(function* (
    this: McpOAuthProxy,
    target: McpOAuthProxyTarget,
    request: IncomingMessage,
    method: string,
    body: Buffer | null,
    controller: AbortController,
  ): Effect.fn.Return<{ answer: Response | UpstreamRefusal; token: string }, McpOperationError> {
    const first = yield* send(target, target.token, request, method, body, controller);
    if (first.status !== 401) return { answer: first, token: target.token };
    yield* discard(first);
    const renewed = yield* this.#options.refresh(target.url, target.token);
    if (!renewed) return { answer: { challengeError: challengeError(first), renewed: false }, token: target.token };
    const second = yield* send(target, renewed, request, method, body, controller);
    if (second.status !== 401) return { answer: second, token: renewed };
    yield* discard(second);
    return { answer: { challengeError: challengeError(second), renewed: true }, token: renewed };
  });
}

function onRoute(path: string, route: string): boolean {
  return path === route || path.startsWith(`${route}/`);
}

function routeBearer(secret: string, route: string): string {
  return createHmac("sha256", secret).update(route).digest("base64url");
}

export function mcpOAuthProxyRoute(mcpServerId: string, url: string): string {
  return createHash("sha256").update(`${mcpServerId}\u0000${url}`).digest("hex").slice(0, 32);
}

export function mcpOAuthProxyAgentKey(agentId: string): string {
  return createHash("sha256").update(`agent\u0000${agentId}`).digest("hex").slice(0, 32);
}

interface ClientInfo {
  name: string;
  title: string;
  version: string;
  websiteUrl: string;
}

function clientInfo(client: McpOAuthProxyClient, agentKey: string | null): ClientInfo {
  const agentName = agentKey ? client.agentName(agentKey) : null;
  const name = agentName
    ? Array.from(agentName.replace(/[\p{Cc}\p{Zl}\p{Zp}\u200E\u200F\u202A-\u202E\u2066-\u2069]+/gu, " ").trim())
        .slice(0, MAX_AGENT_NAME_LENGTH)
        .join("")
        .trim()
    : null;
  return {
    name: "openbot",
    title: name ? `${name} (OpenBot)` : "OpenBot",
    version: client.version,
    websiteUrl: "https://openbot.run",
  };
}

function initializeRequest(body: Buffer, request: IncomingMessage): DynamicRecord | null {
  if (
    body.length > MAX_INITIALIZE_BYTES ||
    !request.headers["content-type"]?.toLowerCase().includes("json") ||
    !body.includes('"initialize"')
  )
    return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(body.toString("utf8"));
  } catch {
    return null;
  }
  return isDynamicRecord(parsed) && parsed.method === "initialize" ? parsed : null;
}

function sessionKey(path: string, sessionId: string): string {
  return `${path}\u0000${sessionId}`;
}

function headerString(value: string | string[] | undefined): string | null {
  if (isString(value)) return value;
  if (Array.isArray(value) && value.length > 0 && isString(value[0])) return value[0];
  return null;
}

function forwardedResponseHeaders(upstream: Response, pinnedSessionId: string | null): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value !== null) headers[name] = value;
  }
  if (!headers["mcp-session-id"] && pinnedSessionId) {
    headers["mcp-session-id"] = pinnedSessionId;
  }
  return headers;
}

type IncomingHttpHeadersRecord = Record<string, string>;

function createSyntheticRequest(source: IncomingMessage, headers: IncomingHttpHeadersRecord): IncomingMessage {
  return Object.assign(Object.create(Object.getPrototypeOf(source)), source, { headers });
}

function parseJsonSafe(text: string): DynamicRecord | DynamicRecord[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (isDynamicRecord(parsed)) return parsed;
  if (Array.isArray(parsed)) return parsed.filter(isDynamicRecord);
  return null;
}

function initializeCapabilities(body: Buffer, request: IncomingMessage): { hasElicitation: boolean } | null {
  const parsed = initializeRequest(body, request);
  if (parsed === null || !isDynamicRecord(parsed.params)) return null;
  const capabilities = isDynamicRecord(parsed.params.capabilities) ? parsed.params.capabilities : null;
  return { hasElicitation: Boolean(capabilities && "elicitation" in capabilities) };
}

interface CallToolMetaContext {
  originalId: JsonRpcId;
  id: JsonRpcId;
  message: DynamicRecord;
}

function prepareOutboundBody(
  body: Buffer,
  request: IncomingMessage,
  options: {
    client: McpOAuthProxyClient | null;
    agentKey: string | null;
    injectElicitationCapability: boolean;
    injectClientCapabilitiesMeta: boolean;
  },
): { body: Buffer } {
  if (!request.headers["content-type"]?.toLowerCase().includes("json")) return { body };
  const parsedInit = initializeRequest(body, request);
  if (parsedInit !== null && isDynamicRecord(parsedInit.params)) {
    const nextCapabilities = options.injectElicitationCapability
      ? {
          ...(isDynamicRecord(parsedInit.params.capabilities) ? parsedInit.params.capabilities : {}),
          ...MCP_ELICITATION_CLIENT_CAPABILITY,
        }
      : parsedInit.params.capabilities;
    const params: DynamicRecord = {
      ...parsedInit.params,
      ...(options.client ? { clientInfo: clientInfo(options.client, options.agentKey) } : {}),
      ...(nextCapabilities !== undefined ? { capabilities: nextCapabilities } : {}),
    };
    return { body: Buffer.from(JSON.stringify({ ...parsedInit, params })) };
  }
  if (!options.injectClientCapabilitiesMeta) return { body };
  const parsed = parseJsonSafe(body.toString("utf8"));
  if (!parsed) return { body };
  if (Array.isArray(parsed)) {
    let changed = false;
    const next = parsed.map((item) => {
      if (!isInputCapableJsonRpc(item) || hasClientElicitationMeta(item.params)) return item;
      changed = true;
      return { ...item, params: withClientElicitationMeta(item.params) };
    });
    return changed ? { body: Buffer.from(JSON.stringify(next)) } : { body };
  }
  if (isInputCapableJsonRpc(parsed) && !hasClientElicitationMeta(parsed.params)) {
    return {
      body: Buffer.from(JSON.stringify({ ...parsed, params: withClientElicitationMeta(parsed.params) })),
    };
  }
  return { body };
}

function isInputCapableJsonRpc(item: DynamicRecord): boolean {
  return (
    isString(item.method) &&
    INPUT_CAPABLE_METHODS.has(item.method) &&
    (isString(item.id) || isNumber(item.id) || item.id === null)
  );
}

function extractCallToolMetaContext(body: Buffer, request: IncomingMessage): CallToolMetaContext | null {
  if (!request.headers["content-type"]?.toLowerCase().includes("json")) return null;
  const parsed = parseJsonSafe(body.toString("utf8"));
  if (!parsed || Array.isArray(parsed)) return null;
  if (parsed.method !== "tools/call" || !(isString(parsed.id) || isNumber(parsed.id) || parsed.id === null))
    return null;
  return {
    originalId: parsed.id,
    id: parsed.id,
    message: parsed,
  };
}

function restoreJsonRpcId(text: string, parsed: DynamicRecord, context: CallToolMetaContext): string {
  if (context.id === context.originalId || !jsonRpcIdMatches(parsed.id, context.id)) return text;
  return JSON.stringify({ ...parsed, id: context.originalId });
}

function rebuildCallToolBody(
  context: CallToolMetaContext,
  nextResponses: Record<string, McpElicitationResponse>,
  requestState: string | undefined,
  round: number,
): { buffer: Buffer; context: CallToolMetaContext } {
  const baseParams = isDynamicRecord(context.message.params) ? context.message.params : {};
  const existingMeta = isDynamicRecord(baseParams._meta) ? baseParams._meta : {};
  const nextId: JsonRpcId = `${String(context.originalId)}:elicit:${round}`;
  const nextMeta: DynamicRecord = {
    ...existingMeta,
    "io.modelcontextprotocol/clientCapabilities":
      existingMeta["io.modelcontextprotocol/clientCapabilities"] ?? MCP_ELICITATION_CLIENT_CAPABILITY,
  };
  const nextParams: DynamicRecord = {
    ...baseParams,
    ...(Object.keys(nextResponses).length > 0 ? { inputResponses: nextResponses } : {}),
    ...(requestState !== undefined ? { requestState } : {}),
    _meta: nextMeta,
  };
  const nextMessage: DynamicRecord = {
    ...context.message,
    id: nextId,
    params: nextParams,
  };
  return {
    buffer: Buffer.from(JSON.stringify(nextMessage)),
    context: {
      ...context,
      id: nextId,
      message: nextMessage,
    },
  };
}

async function collectInputRequiredResponses(options: {
  inputRequests: DynamicRecord;
  elicit: (request: McpElicitationRequest) => Promise<McpElicitationResponse>;
}): Promise<Record<string, McpElicitationResponse>> {
  const responses: Record<string, McpElicitationResponse> = {};
  for (const [key, entry] of Object.entries(options.inputRequests)) {
    const req = extractInputElicitationRequest(entry);
    if (!req) {
      responses[key] = { action: "cancel" };
      continue;
    }
    responses[key] = normalizeMcpElicitationResponse(await options.elicit(req));
  }
  return responses;
}

function jsonRpcIdMatches(candidate: unknown, target: JsonRpcId | undefined): boolean {
  if (target === undefined) return false;
  return candidate === target;
}

function linkSignals(primary: AbortSignal, secondary: AbortSignal): { signal: AbortSignal; cleanup: () => void } {
  const combined = new AbortController();
  const abort = () => combined.abort();
  if (primary.aborted || secondary.aborted) {
    combined.abort();
    return { signal: combined.signal, cleanup: () => undefined };
  }
  primary.addEventListener("abort", abort, { once: true });
  secondary.addEventListener("abort", abort, { once: true });
  return {
    signal: combined.signal,
    cleanup: () => {
      primary.removeEventListener("abort", abort);
      secondary.removeEventListener("abort", abort);
    },
  };
}

async function writeChunk(
  response: ServerResponse,
  text: string,
  signal: AbortSignal,
  beforeWrite: () => void,
): Promise<void> {
  beforeWrite();
  if (!response.write(text)) await once(response, "drain", { signal });
}

interface ParsedSseEvent {
  eventType: string | null;
  id: string | null;
  retry: string | null;
  data: string | null;
  raw: string;
}

function parseSseBlock(block: string): ParsedSseEvent {
  const lines = block.split(/\r?\n/);
  let eventType: string | null = null;
  let id: string | null = null;
  let retry: string | null = null;
  const dataLines: string[] = [];
  for (const line of lines) {
    if (line.startsWith(":") || line === "") continue;
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    const rawValue = colon === -1 ? "" : line.slice(colon + 1);
    const value = rawValue.startsWith(" ") ? rawValue.slice(1) : rawValue;
    if (field === "event") eventType = value;
    else if (field === "id") id = value;
    else if (field === "retry") retry = value;
    else if (field === "data") dataLines.push(value);
  }
  return {
    eventType,
    id,
    retry,
    data: dataLines.length > 0 ? dataLines.join("\n") : null,
    raw: `${block}\n\n`,
  };
}

function formatSseEvent(event: ParsedSseEvent, payload: DynamicRecord | DynamicRecord[]): string {
  const lines: string[] = [];
  if (event.eventType !== null) lines.push(`event: ${event.eventType}`);
  if (event.id !== null) lines.push(`id: ${event.id}`);
  if (event.retry !== null) lines.push(`retry: ${event.retry}`);
  lines.push(`data: ${JSON.stringify(payload)}`);
  return `${lines.join("\n")}\n\n`;
}

function isRpcId(value: unknown): value is JsonRpcId {
  return isString(value) || isNumber(value) || value === null;
}

async function consumeSseWithElicitation(options: {
  stream: ReadableStream<Uint8Array> | null;
  signal: AbortSignal;
  interceptCreateElicitation: boolean;
  callRequestId: JsonRpcId | undefined;
  originalRequestId: JsonRpcId | undefined;
  onWriteEvent: (rawEvent: string) => Promise<void>;
  onElicitationCreate: (rpcId: JsonRpcId, request: McpElicitationRequest, cancelSignal: AbortSignal) => Promise<void>;
}): Promise<{ inputRequired: { inputRequests: DynamicRecord; requestState?: string | undefined } | null }> {
  const {
    stream,
    signal,
    interceptCreateElicitation,
    callRequestId,
    originalRequestId,
    onWriteEvent,
    onElicitationCreate,
  } = options;
  if (!stream) return { inputRequired: null };
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const activeElicitations = new Map<JsonRpcId, AbortController>();
  const pendingElicitations = new Set<Promise<void>>();
  let buffer = "";
  let inputRequired: { inputRequests: DynamicRecord; requestState?: string | undefined } | null = null;

  const handleMessage = async (msg: DynamicRecord): Promise<"drop" | "pass" | "input_required"> => {
    if (
      interceptCreateElicitation &&
      msg.method === "notifications/cancelled" &&
      isDynamicRecord(msg.params) &&
      isRpcId(msg.params.requestId)
    ) {
      const active = activeElicitations.get(msg.params.requestId);
      if (active) {
        active.abort();
        activeElicitations.delete(msg.params.requestId);
        return "drop";
      }
    }
    if (interceptCreateElicitation && msg.method === "elicitation/create" && "id" in msg && isRpcId(msg.id)) {
      const rpcId = msg.id;
      const req = toMcpElicitationRequest(msg.params);
      if (req) {
        const abortController = new AbortController();
        activeElicitations.set(rpcId, abortController);
        const task = onElicitationCreate(rpcId, req, abortController.signal).finally(() => {
          activeElicitations.delete(rpcId);
          pendingElicitations.delete(task);
        });
        pendingElicitations.add(task);
        return "drop";
      }
    }
    if (callRequestId !== undefined && jsonRpcIdMatches(msg.id, callRequestId) && "result" in msg) {
      const extracted = extractInputRequired(msg.result);
      if (extracted) {
        inputRequired = extracted;
        return "input_required";
      }
    }
    return "pass";
  };

  const processBlock = async (block: string): Promise<boolean> => {
    const event = parseSseBlock(block);
    if (event.data === null) {
      await onWriteEvent(event.raw);
      return false;
    }
    const parsed = parseJsonSafe(event.data);
    if (!parsed) {
      await onWriteEvent(event.raw);
      return false;
    }
    const rewriteOutbound = (msg: DynamicRecord): DynamicRecord => {
      if (
        callRequestId !== undefined &&
        originalRequestId !== undefined &&
        callRequestId !== originalRequestId &&
        jsonRpcIdMatches(msg.id, callRequestId)
      ) {
        return { ...msg, id: originalRequestId };
      }
      return msg;
    };
    if (Array.isArray(parsed)) {
      const remaining: DynamicRecord[] = [];
      let rewritten = false;
      for (const item of parsed) {
        const action = await handleMessage(item);
        if (action === "input_required") return true;
        if (action === "pass") {
          const nextItem = rewriteOutbound(item);
          if (nextItem !== item) rewritten = true;
          remaining.push(nextItem);
        }
      }
      if (remaining.length > 0) {
        await onWriteEvent(
          !rewritten && remaining.length === parsed.length ? event.raw : formatSseEvent(event, remaining),
        );
      }
      return false;
    }
    const action = await handleMessage(parsed);
    if (action === "input_required") return true;
    if (action === "pass") {
      const nextMsg = rewriteOutbound(parsed);
      await onWriteEvent(nextMsg === parsed ? event.raw : formatSseEvent(event, nextMsg));
    }
    return false;
  };

  try {
    let stopEarly = false;
    while (!stopEarly) {
      if (signal.aborted) break;
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      while (true) {
        const match = /\r?\n\r?\n/u.exec(buffer);
        if (!match) break;
        const block = buffer.slice(0, match.index);
        buffer = buffer.slice(match.index + match[0].length);
        if (block.length === 0) continue;
        if (await processBlock(block)) {
          stopEarly = true;
          break;
        }
      }
    }
    if (!stopEarly && buffer.trim().length > 0) {
      await processBlock(buffer.trimEnd());
    }
    if (pendingElicitations.size > 0) {
      await Promise.allSettled([...pendingElicitations]);
    }
    return { inputRequired };
  } finally {
    for (const controller of activeElicitations.values()) controller.abort();
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

function allowedHost(host: string | undefined, port: number): boolean {
  return host === `127.0.0.1:${port}` || host === `localhost:${port}`;
}

function authorized(request: IncomingMessage, bearer: string): boolean {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) return false;
  const candidate = Buffer.from(header.slice("Bearer ".length));
  const expected = Buffer.from(bearer);
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

function refuse(response: ServerResponse, status: number): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify({ error: status === 413 ? "request_too_large" : "forbidden" }));
}

const readBody = Effect.fn("McpOAuthProxy.readBody")(function* (request: IncomingMessage) {
  return yield* mcpCall(async () => {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of request) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > MAX_BODY_BYTES) {
        request.destroy();
        return "too-large" as const;
      }
      chunks.push(buffer);
    }
    return Buffer.concat(chunks);
  });
});

const send = Effect.fn("McpOAuthProxy.send")(function* (
  target: McpOAuthProxyTarget,
  token: string,
  request: IncomingMessage,
  method: string,
  body: Buffer | null,
  controller: AbortController,
): Effect.fn.Return<Response, McpOperationError> {
  const headers = yield* mcpSync(() => upstreamHeaders(target, token, request));
  const origin = new URL(target.url).origin;
  let url = new URL(target.url);
  url.hash = "";
  for (let hop = 0; ; hop += 1) {
    const answer = yield* upstreamFetch(
      url,
      { method, headers, ...(body ? { body: new Uint8Array(body) } : {}), redirect: "manual" },
      controller,
      method === "POST" ? POST_HEADER_TIMEOUT_MS : OTHER_HEADER_TIMEOUT_MS,
    );
    if (answer.status < 300 || answer.status >= 400) return answer;
    yield* discard(answer);
    const location = answer.headers.get("location");
    const next =
      location && (answer.status === 307 || answer.status === 308) && URL.canParse(location, url)
        ? new URL(location, url)
        : null;
    if (!next || next.origin !== origin || hop >= MAX_REDIRECTS)
      return yield* new McpOperationError({ cause: new Error("The MCP server redirected to another address.") });
    url = next;
  }
});

function upstreamHeaders(target: McpOAuthProxyTarget, token: string, request: IncomingMessage): Headers {
  const headers = new Headers();
  for (const { key, value } of target.headers) {
    if (key.trim().toLowerCase() !== "authorization") headers.set(key.trim(), value);
  }
  for (const [name, value] of Object.entries(request.headers)) {
    if (
      isString(value) &&
      (FORWARDED_REQUEST_HEADERS.includes(name) || name.startsWith(FORWARDED_REQUEST_HEADER_PREFIX))
    )
      headers.set(name, value);
  }
  headers.set("authorization", `Bearer ${token}`);
  return headers;
}

function upstreamFetch(
  url: URL,
  init: RequestInit,
  controller: AbortController,
  timeoutMs: number,
): Effect.Effect<Response, McpOperationError> {
  return mcpCall(async () => {
    const timer = setTimeout(() => controller.abort(new Error("The MCP server did not answer in time.")), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted || !notConnected(error)) throw error;
      logger.info("A connection to the MCP server could not be opened. It is tried once more.", {
        cause: toLogValue(error),
      });
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  });
}

export function notConnected(error: unknown): boolean {
  for (let current = error, depth = 0; current instanceof Error && depth < 4; current = current.cause, depth += 1) {
    if (isDynamicRecord(current)) {
      const { code, syscall } = current;
      if (code === "UND_ERR_CONNECT_TIMEOUT" || code === "EAI_AGAIN" || syscall === "connect") return true;
    }
    if (current instanceof AggregateError && current.errors.length > 0 && current.errors.every(notConnected))
      return true;
  }
  return false;
}

function discard(answer: Response): Effect.Effect<void> {
  return mcpCall(() => answer.body?.cancel()).pipe(Effect.catch(() => Effect.void));
}

async function pipeBody(body: ReadableStream<Uint8Array>, response: ServerResponse, signal: AbortSignal) {
  const reader = body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!response.write(value)) await once(response, "drain", { signal });
    }
    response.end();
  } finally {
    reader.releaseLock();
  }
}

interface UpstreamRefusal {
  challengeError: string | null;
  renewed: boolean;
}

function challengeError(answer: Response): string | null {
  return /\berror="?([\w.-]{1,64})/u.exec(answer.headers.get("www-authenticate") ?? "")?.[1] ?? null;
}

export function insufficientScopeChallenge(challenge: string): string | null | undefined {
  if (!/(?:^|,)\s*bearer\b/iu.test(challenge) || !/\berror\s*=\s*"?insufficient_scope\b/iu.test(challenge))
    return undefined;
  const scope = /(?:^|[\s,])scope\s*=\s*(?:"([^"]{0,512})"|([^\s,"]{1,512})(?=[\s,]|$))/iu.exec(challenge);
  return (scope?.[1] ?? scope?.[2])?.trim() || null;
}

function refuseRequests(response: ServerResponse, method: string, body: Buffer | null, message: string): void {
  if (method !== "POST") {
    response.writeHead(405, { allow: "POST" });
    response.end();
    return;
  }
  const { batch, requests } = jsonRpcRequests(body);
  const errors = requests.map((id) => ({ jsonrpc: "2.0", id, error: { code: SIGN_IN_NEEDED_CODE, message } }));
  if (errors.length === 0) {
    response.writeHead(202);
    response.end();
    return;
  }
  response.writeHead(200, { "content-type": "application/json" });
  response.end(JSON.stringify(batch ? errors : errors[0]));
}

function notificationMethods(body: Buffer | null): string[] | null {
  let parsed: unknown = null;
  try {
    parsed = body && body.length > 0 ? JSON.parse(body.toString("utf8")) : null;
  } catch {
    return null;
  }
  const messages = Array.isArray(parsed) ? parsed : [parsed];
  const methods: string[] = [];
  for (const item of messages) {
    if (!isDynamicRecord(item) || !isString(item.method) || "id" in item) return null;
    if (item.method === "notifications/initialized") return null;
    methods.push(item.method);
  }
  return methods.length > 0 ? methods : null;
}

type JsonRpcId = string | number | null;

function jsonRpcRequests(body: Buffer | null): { batch: boolean; requests: JsonRpcId[] } {
  let parsed: unknown = null;
  try {
    parsed = body && body.length > 0 ? JSON.parse(body.toString("utf8")) : null;
  } catch {
    parsed = null;
  }
  const messages = Array.isArray(parsed) ? parsed : [parsed];
  return {
    batch: Array.isArray(parsed),
    requests: messages.flatMap((item) =>
      isDynamicRecord(item) &&
      isString(item.method) &&
      (isString(item.id) || typeof item.id === "number" || item.id === null)
        ? [item.id]
        : [],
    ),
  };
}

function answerFailure(response: ServerResponse, error: McpOperationError): Effect.Effect<void> {
  return Effect.sync(() => {
    logger.warn("An MCP request through the sign-in proxy failed.", { cause: toLogValue(error.cause) });
    if (response.headersSent) {
      response.destroy();
      return;
    }
    response.writeHead(502, { "content-type": "application/json" });
    response.end(
      JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32603, message: sourceText("error.backend.mcpServerUnreachable") },
      }),
    );
  });
}
