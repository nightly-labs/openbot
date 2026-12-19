import { timingSafeEqual } from "node:crypto";
import { createServer, type Server as HttpServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport, StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { RequestOptions } from "@modelcontextprotocol/sdk/shared/protocol.js";
import {
  CallToolRequestSchema,
  type CallToolResult,
  ErrorCode,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect } from "effect";
import { z } from "zod";
import { runCauseEffect } from "../backend/effect-boundary";
import { readJsonBody } from "../backend/local-mcp-bridge";
import {
  GITHUB_TOOL_SERVER_NETWORK_FAILURE,
  GITHUB_TOOL_SERVER_UNREACHABLE,
  isNetworkFailure,
  networkFailureCode,
} from "../backend/mcp-probe";
import { GITHUB_TEXT_PAGES_HEADER } from "../backend/mcp-provider-shapes";
import type { GitHubFetch } from "./github-device-flow";
import { GitHubOperationError, githubCall, toGitHubOperationError } from "./github-effects";
import {
  GITHUB_PAGE_TOOL,
  GITHUB_RESULT_BYTES,
  GitHubMcpResults,
  type GitHubResultAccess,
  safeGitHubResult,
} from "./github-mcp-results";

const logger = createOpenBotLogger("github-mcp-proxy");

const UPSTREAM_TIMEOUT_MS = 5 * 60_000;
const UPSTREAM_CONNECT_TIMEOUT_MS = 20_000;
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MISSING_PERMISSION = "Resource not accessible by integration";
const REPOSITORY_CREATION_HINT =
  'OpenBot cannot create repositories for this owner. GitHub needs the "Administration: write" permission of the ' +
  "OpenBotGit app on that account. An owner of the account installs OpenBotGit there, or approves its pending " +
  "permission request, in GitHub settings: Applications > Installed GitHub Apps (for an organization, in the " +
  "organization settings). Organization policy can also block repository creation. Tell the user this, and do " +
  "not try another credential. The user can also create the repository on github.com.";
const NOT_FOUND_OR_REFUSED = /\b40[34]\b|Not Found/u;
const RATE_LIMIT = /rate limit/iu;
const REPOSITORY_CHANGING_TOOLS = new Set(["create_repository", "fork_repository"]);
const REPOSITORY_URL = /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+)$/u;
const repositoryReplySchema = z.union([
  z.object({ repository: z.object({ url: z.string() }) }).transform((reply) => reply.repository.url),
  z.object({ url: z.string() }).transform((reply) => reply.url),
]);
const notVisibleHint = (repository: string) =>
  `OpenBot cannot see ${repository} on GitHub. It does not exist, or it is a private repository where the OpenBot ` +
  'GitHub App is not installed: GitHub then answers "Not Found", and git answers "Write access to repository not ' +
  'granted". Check the owner and the name. When they are correct, tell the user to add the repository in OpenBot: ' +
  "Marketplace > Apps > GitHub > Choose repositories.";
const SAML_ENFORCEMENT = /SAML enforcement/iu;
const singleSignOnHint = (owner: string) =>
  `GitHub refused this request because the organization ${owner} uses single sign-on (SAML), and the GitHub ` +
  "sign-in of OpenBot does not have single sign-on access to it. This happens when the user signed in to GitHub " +
  "in OpenBot while their browser had no active single sign-on session for the organization. Repository " +
  'permissions are not the cause, and the "grant your OAuth token" step in the GitHub message does not apply to ' +
  "OpenBot. Do not try another credential. Tell the user to: 1. Open " +
  `https://github.com/orgs/${encodeURIComponent(owner)}/sso in their browser and complete the single sign-on. ` +
  '2. In OpenBot, open Marketplace > Apps > GitHub and click "Disconnect". On the GitHub page that opens, revoke ' +
  'OpenBotGit. 3. Click "Connect GitHub" and enter the code in the same browser. Then try again.';

export interface GitHubMcpProxyOptions {
  upstreamUrl: string;
  fetch?: GitHubFetch;
  secret: () => string;
  userToken: () => Effect.Effect<string | null, GitHubOperationError>;
  repositoryToken: (owner: string, name: string) => string | null;
  canRead: (owner: string, name: string, signal: AbortSignal) => Effect.Effect<boolean | null>;
  repositoryChanged: (repository: { owner: string; name: string } | null) => Effect.Effect<void>;
  refused: (token: string) => Effect.Effect<void>;
}

interface Upstream {
  id: symbol;
  textTools: Set<string>;
  clients: Set<Client>;
  current: Session | null;
}

interface Session {
  client: Client;
  ready: Effect.Effect<void, GitHubOperationError>;
  calls: number;
}

interface ActiveTool extends GitHubResultAccess {
  revoked: boolean;
}

export class GitHubMcpProxy {
  readonly #options: GitHubMcpProxyOptions;
  readonly #upstreams = new Map<string, Upstream>();
  readonly #results = new GitHubMcpResults();
  readonly #activeTools = new Set<ActiveTool>();
  #server: HttpServer | null = null;
  #port: number | null = null;

  constructor(options: GitHubMcpProxyOptions) {
    this.#options = options;
  }

  url(): string | null {
    return this.#port === null ? null : `http://127.0.0.1:${this.#port}/mcp`;
  }

  readonly start = Effect.fn("GitHubMcpProxy.start")(function* (this: GitHubMcpProxy, preferredPort: number | null) {
    if (this.#port !== null) return this.#port;
    const server = yield* this.#listen(preferredPort ?? 0).pipe(
      Effect.catch((error) => (preferredPort === null ? Effect.fail(error) : this.#listen(0))),
    );
    const address = server.address();
    if (!address || isString(address)) {
      server.close();
      return yield* new GitHubOperationError({ cause: new Error("The GitHub MCP proxy has no loopback port.") });
    }
    this.#server = server;
    this.#port = address.port;
    return address.port;
  });

  readonly retain = Effect.fn("GitHubMcpProxy.retain")(function* (this: GitHubMcpProxy, tokens: ReadonlySet<string>) {
    const removed: Client[] = [];
    const retained = new Map<symbol, string>();
    for (const [token, upstream] of this.#upstreams) {
      if (tokens.has(token)) {
        retained.set(upstream.id, token);
        continue;
      }
      this.#upstreams.delete(token);
      removed.push(...upstream.clients);
      upstream.clients.clear();
    }
    this.#invalidatePages((access) => {
      const userToken = retained.get(access.user);
      return !userToken || !this.#pageAllowed(userToken, access);
    });
    yield* Effect.forEach(removed, closeClient, { concurrency: "unbounded" });
  });

  readonly stop = Effect.fn("GitHubMcpProxy.stop")(function* (this: GitHubMcpProxy) {
    yield* this.retain(new Set());
    const server = this.#server;
    this.#server = null;
    this.#port = null;
    if (server)
      yield* Effect.callback<void>((resume) => {
        server.close(() => resume(Effect.void));
      });
  });

  #listen(port: number): Effect.Effect<HttpServer, GitHubOperationError> {
    return Effect.callback((resume) => {
      const server = createServer((request, response) => {
        void runCauseEffect(this.#handleEffect(request, response));
      });
      let transferred = false;
      const failed = (cause: Error) => resume(Effect.fail(new GitHubOperationError({ cause })));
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

  readonly #handleEffect = Effect.fn("GitHubMcpProxy.handle")(function* (
    this: GitHubMcpProxy,
    request: IncomingMessage,
    response: ServerResponse,
  ): Effect.fn.Return<void, GitHubOperationError> {
    if (!this.#authorized(request)) {
      response.writeHead(401, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: "unauthorized" }));
      return;
    }
    if (request.method !== "POST") {
      response.writeHead(405, { allow: "POST" });
      response.end();
      return;
    }
    const userToken = yield* this.#options.userToken();
    if (!userToken) {
      response.writeHead(503, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: "github_not_connected" }));
      return;
    }
    const mcp = yield* this.#serverForEffect(userToken, request.headers[GITHUB_TEXT_PAGES_HEADER] === "1").pipe(
      Effect.catch(({ cause: error }) =>
        Effect.sync(() => {
          logUnreachable(error);
          return isNetworkFailure(error) ? GITHUB_TOOL_SERVER_NETWORK_FAILURE : "github_unreachable";
        }),
      ),
    );
    if (isString(mcp)) {
      response.writeHead(502, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: mcp }));
      return;
    }
    const transport = new StreamableHTTPServerTransport({});
    yield* Effect.gen(function* () {
      yield* githubCall(() => mcp.connect(transport));
      const body = yield* readJsonBody(request, MAX_BODY_BYTES).pipe(toGitHubOperationError);
      yield* githubCall(() => transport.handleRequest(request, response, body));
    }).pipe(
      Effect.catch(() =>
        Effect.sync(() => {
          if (!response.headersSent) {
            response.writeHead(500, { "content-type": "application/json" });
            response.end(
              JSON.stringify({
                jsonrpc: "2.0",
                id: null,
                error: { code: -32603, message: "Internal GitHub MCP proxy error." },
              }),
            );
          }
        }),
      ),
      Effect.ensuring(
        Effect.gen(function* () {
          yield* githubCall(() => transport.close()).pipe(Effect.catch(() => Effect.void));
          yield* githubCall(() => mcp.close()).pipe(Effect.catch(() => Effect.void));
        }),
      ),
    );
  });

  readonly #serverForEffect = Effect.fn("GitHubMcpProxy.serverFor")(function* (
    this: GitHubMcpProxy,
    userToken: string,
    textPages: boolean,
  ): Effect.fn.Return<Server, GitHubOperationError> {
    const user = this.#upstream(userToken);
    const { client: userClient } = yield* this.#session(userToken, user);
    const capabilities = userClient.getServerCapabilities() ?? {};
    const instructions = userClient.getInstructions();
    const mcp = new Server(
      { name: "github", version: "1.0.0" },
      {
        capabilities: {
          tools: {},
          ...(capabilities.prompts ? { prompts: {} } : {}),
          ...(capabilities.resources ? { resources: {} } : {}),
        },
        ...(instructions ? { instructions } : {}),
      },
    );
    const forward = <T>(token: string, call: (client: Client) => Promise<T>) => runCauseEffect(this.#call(token, call));
    mcp.setRequestHandler(ListToolsRequestSchema, ({ params }, extra) =>
      forward(userToken, async (client) => {
        const result = await client.listTools(params, requestOptions(extra.signal));
        const tools = result.tools.filter((tool) => isModelVisible(tool) && tool.name !== GITHUB_PAGE_TOOL.name);
        for (const tool of tools) {
          if (tool.outputSchema) user.textTools.delete(tool.name);
          else user.textTools.add(tool.name);
        }
        if (!params?.cursor) tools.push(GITHUB_PAGE_TOOL);
        return { ...result, tools: textPages ? tools.map(({ outputSchema: _schema, ...tool }) => tool) : tools };
      }),
    );
    mcp.setRequestHandler(CallToolRequestSchema, ({ params }, extra) => {
      const args = params.arguments;
      if (params.name === GITHUB_PAGE_TOOL.name)
        return this.#results.read(args?.cursor, (access) => this.#pageAllowed(userToken, access));
      const owner = isDynamicRecord(args) && isString(args.owner) ? args.owner : null;
      const name = isDynamicRecord(args) && isString(args.repo) ? args.repo : null;
      const token = this.#toolToken(userToken, owner, name);
      const access = { user: user.id, source: user.id, owner, name, revoked: false };
      return runCauseEffect(
        Effect.gen({ self: this }, function* () {
          const result = yield* this.#call(
            token,
            (client) => client.callTool(params, undefined, requestOptions(extra.signal)),
            access,
          ).pipe(
            Effect.catchIf(
              ({ cause }) => access.revoked && !isRefused(cause),
              () => Effect.succeed(null),
            ),
            Effect.catchIf(
              ({ cause }) => isNetworkFailure(cause),
              ({ cause }) =>
                Effect.sync(() => {
                  logUnreachable(cause);
                  return null;
                }),
            ),
          );
          if (access.revoked) return accessChangedResult();
          if (result === null) return unreachableToolResult();
          if (!isToolResult(result))
            return {
              isError: true,
              content: [{ type: "text", text: "GitHub returned an unsupported reply. Do not repeat a write." }],
            };
          if (params.name === "create_repository") addRepositoryCreationHint(result);
          if (owner && isSingleSignOnRefused(result)) {
            this.#revokePages(access.user, owner, null);
            return accessFailure(result, singleSignOnHint(owner));
          }
          if (
            token === userToken &&
            owner &&
            name &&
            isNotFoundOrRefused(result) &&
            (yield* this.#options.canRead(owner, name, extra.signal)) === false
          ) {
            this.#revokePages(access.user, owner, name);
            return accessFailure(result, notVisibleHint(`${owner}/${name}`));
          }
          if (access.revoked || !this.#pageAllowed(userToken, access)) return accessChangedResult();
          const format = textPages ? "text" : user.textTools.has(params.name) ? "optional" : "structured";
          const reply = this.#results.first(result, format, access);
          if (result.isError !== true && REPOSITORY_CHANGING_TOOLS.has(params.name))
            yield* this.#options.repositoryChanged(changedRepository(result));
          return reply;
        }).pipe(Effect.ensuring(Effect.sync(() => this.#activeTools.delete(access)))),
      );
    });
    if (capabilities.prompts) {
      mcp.setRequestHandler(ListPromptsRequestSchema, ({ params }, extra) =>
        forward(userToken, (client) => client.listPrompts(params, requestOptions(extra.signal))),
      );
      mcp.setRequestHandler(GetPromptRequestSchema, ({ params }, extra) =>
        forward(userToken, (client) => client.getPrompt(params, requestOptions(extra.signal))),
      );
    }
    if (capabilities.resources) {
      mcp.setRequestHandler(ListResourcesRequestSchema, ({ params }, extra) =>
        forward(userToken, (client) => client.listResources(params, requestOptions(extra.signal))),
      );
      mcp.setRequestHandler(ListResourceTemplatesRequestSchema, ({ params }, extra) =>
        forward(userToken, (client) => client.listResourceTemplates(params, requestOptions(extra.signal))),
      );
      mcp.setRequestHandler(ReadResourceRequestSchema, ({ params }, extra) => {
        const [, owner, name] = /^repo:\/\/([^/]+)\/([^/]+)\//u.exec(params.uri) ?? [];
        const token = (owner && name && this.#options.repositoryToken(owner, name)) || userToken;
        return forward(token, (client) => client.readResource(params, requestOptions(extra.signal)));
      });
    }
    return mcp;
  });

  #toolToken(userToken: string, owner: string | null, name: string | null): string {
    return (owner && name && this.#options.repositoryToken(owner, name)) || userToken;
  }

  #pageAllowed(userToken: string, { user, source, owner, name }: GitHubResultAccess): boolean {
    return (
      this.#upstreams.get(userToken)?.id === user &&
      this.#upstreams.get(this.#toolToken(userToken, owner, name))?.id === source
    );
  }

  #revokePages(user: symbol, owner: string, name: string | null): void {
    this.#invalidatePages(
      (entry) =>
        entry.user === user &&
        (!entry.owner ||
          (entry.owner.toLowerCase() === owner.toLowerCase() &&
            (!name || !entry.name || entry.name.toLowerCase() === name.toLowerCase()))),
    );
  }

  #invalidatePages(matches: (access: GitHubResultAccess) => boolean): void {
    this.#results.clear(matches);
    for (const active of this.#activeTools) if (matches(active)) active.revoked = true;
  }

  #upstream(token: string): Upstream {
    let upstream = this.#upstreams.get(token);
    if (!upstream) {
      upstream = { id: Symbol(), current: null, clients: new Set(), textTools: new Set() };
      this.#upstreams.set(token, upstream);
    }
    return upstream;
  }

  readonly #call = Effect.fn("GitHubMcpProxy.call")(function* <T>(
    this: GitHubMcpProxy,
    token: string,
    call: (client: Client) => Promise<T>,
    active?: ActiveTool,
  ): Effect.fn.Return<T, GitHubOperationError> {
    const upstream = this.#upstream(token);
    if (active) {
      active.source = upstream.id;
      this.#activeTools.add(active);
    }
    const attempt = (session: Session) =>
      Effect.acquireUseRelease(
        Effect.sync(() => {
          session.calls += 1;
          return session.client;
        }),
        (client) =>
          githubCall(() => call(client)).pipe(
            Effect.tapError(({ cause }) => {
              if (isRefused(cause)) return this.#refuse(token, upstream);
              if (isExpired(cause) && upstream.current === session) upstream.current = null;
              return Effect.void;
            }),
          ),
        () => {
          session.calls -= 1;
          return closeIdleSession(upstream, session);
        },
      );
    const session = yield* this.#session(token, upstream, active);
    return yield* attempt(session).pipe(
      Effect.catchIf(
        ({ cause }) => isExpired(cause) && !active?.revoked && this.#upstreams.get(token) === upstream,
        () => this.#session(token, upstream, active).pipe(Effect.flatMap(attempt)),
      ),
    );
  });

  readonly #session = Effect.fn("GitHubMcpProxy.session")(function* (
    this: GitHubMcpProxy,
    token: string,
    upstream: Upstream,
    active?: ActiveTool,
  ): Effect.fn.Return<Session, GitHubOperationError> {
    if (!upstream.current) {
      const client = new Client({ name: "openbot-github-proxy", version: "1.0.0" }, { capabilities: {} });
      const upstreamFetch = this.#options.fetch;
      const transport = new StreamableHTTPClientTransport(new URL(this.#options.upstreamUrl), {
        requestInit: { headers: { Authorization: `Bearer ${token}` } },
        ...(upstreamFetch
          ? { fetch: (url: string | URL, init?: RequestInit) => upstreamFetch(url.toString(), init ?? {}) }
          : {}),
      });
      upstream.current = { client, calls: 0, ready: yield* Effect.cached(connectUpstream(client, transport)) };
      upstream.clients.add(client);
    }
    const session = upstream.current;
    yield* session.ready.pipe(
      Effect.tapError(({ cause }) => {
        if (isRefused(cause)) return this.#refuse(token, upstream);
        if (upstream.current === session) upstream.current = null;
        return closeIdleSession(upstream, session);
      }),
    );
    if (active?.revoked || this.#upstreams.get(token) !== upstream)
      return yield* new GitHubOperationError({ cause: new Error("GitHub access changed before the call.") });
    return session;
  });

  readonly #refuse = Effect.fn("GitHubMcpProxy.refuse")(function* (
    this: GitHubMcpProxy,
    token: string,
    upstream: Upstream,
  ) {
    if (this.#upstreams.get(token) !== upstream) return;
    this.#upstreams.delete(token);
    this.#invalidatePages(({ user, source }) => user === upstream.id || source === upstream.id);
    const clients = [...upstream.clients];
    upstream.clients.clear();
    yield* Effect.forEach(clients, closeClient, { concurrency: "unbounded" });
    yield* this.#options.refused(token);
  });

  #authorized(request: IncomingMessage): boolean {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) return false;
    const candidate = Buffer.from(header.slice("Bearer ".length));
    const secret = Buffer.from(this.#options.secret());
    return candidate.length === secret.length && timingSafeEqual(candidate, secret);
  }
}

function closeClient(client: Client) {
  return githubCall(() => client.close()).pipe(Effect.catch(() => Effect.void));
}

function closeIdleSession(upstream: Upstream, session: Session) {
  if (upstream.current === session || session.calls || !upstream.clients.delete(session.client)) return Effect.void;
  return closeClient(session.client);
}

class GitHubToolServerNoAnswer extends Error {
  readonly code = "ETIMEDOUT";
}

function connectUpstream(
  client: Client,
  transport: StreamableHTTPClientTransport,
): Effect.Effect<void, GitHubOperationError> {
  return githubCall(() => client.connect(transport, { timeout: UPSTREAM_CONNECT_TIMEOUT_MS })).pipe(
    Effect.mapError((failure) =>
      failure.cause instanceof McpError && failure.cause.code === ErrorCode.RequestTimeout
        ? new GitHubOperationError({
            cause: new GitHubToolServerNoAnswer("GitHub's MCP server did not answer in time.", {
              cause: failure.cause,
            }),
          })
        : failure,
    ),
  );
}

function isModelVisible(tool: Awaited<ReturnType<Client["listTools"]>>["tools"][number]): boolean {
  const ui = tool._meta?.ui;
  const visibility = isDynamicRecord(ui) ? ui.visibility : undefined;
  return !Array.isArray(visibility) || visibility.includes("model");
}

function isRefused(error: unknown): boolean {
  return error instanceof StreamableHTTPError && error.code === 401;
}

function isExpired(error: unknown): boolean {
  return error instanceof StreamableHTTPError && error.code === 404;
}

function addRepositoryCreationHint(result: Awaited<ReturnType<Client["callTool"]>>): void {
  if (result.isError !== true || !Array.isArray(result.content)) return;
  const refused = result.content.some(
    (item) => isDynamicRecord(item) && isString(item.text) && item.text.includes(MISSING_PERMISSION),
  );
  if (refused) addHint(result, REPOSITORY_CREATION_HINT);
}

function changedRepository(result: CallToolResult): { owner: string; name: string } | null {
  const urls = [
    replyUrl(result.structuredContent),
    ...result.content.map((item) => (item.type === "text" ? textReplyUrl(item.text) : null)),
  ];
  for (const url of urls) {
    const match = url ? REPOSITORY_URL.exec(url) : null;
    if (match?.[1] && match[2]) return { owner: match[1], name: match[2] };
  }
  return null;
}

function replyUrl(reply: unknown): string | null {
  const parsed = repositoryReplySchema.safeParse(reply);
  return parsed.success ? parsed.data : null;
}

function textReplyUrl(text: string): string | null {
  try {
    return replyUrl(JSON.parse(text));
  } catch {
    return null;
  }
}

function errorTexts(result: Awaited<ReturnType<Client["callTool"]>>): string[] {
  if (result.isError !== true || !Array.isArray(result.content)) return [];
  return result.content.flatMap((item) => (isDynamicRecord(item) && isString(item.text) ? [item.text] : []));
}

function isNotFoundOrRefused(result: Awaited<ReturnType<Client["callTool"]>>): boolean {
  const texts = errorTexts(result);
  return texts.some((text) => NOT_FOUND_OR_REFUSED.test(text)) && !texts.some((text) => RATE_LIMIT.test(text));
}

function isSingleSignOnRefused(result: Awaited<ReturnType<Client["callTool"]>>): boolean {
  return errorTexts(result).some((text) => SAML_ENFORCEMENT.test(text));
}

function logUnreachable(error: unknown): void {
  logger.warn("GitHub's MCP server could not be reached.", {
    cause: toLogValue(error),
    code: networkFailureCode(error),
  });
}

function unreachableToolResult(): Awaited<ReturnType<Client["callTool"]>> {
  return { isError: true, content: [{ type: "text", text: GITHUB_TOOL_SERVER_UNREACHABLE }] };
}

function accessChangedResult(): CallToolResult {
  return {
    isError: true,
    content: [{ type: "text", text: "GitHub access changed. The reply is unavailable. Do not repeat a write." }],
  };
}

function addHint(result: Awaited<ReturnType<Client["callTool"]>>, hint: string): void {
  if (Array.isArray(result.content)) result.content.unshift({ type: "text", text: hint });
}

function accessFailure(result: CallToolResult, hint: string): CallToolResult {
  addHint(result, hint);
  if (Buffer.byteLength(JSON.stringify(result)) <= GITHUB_RESULT_BYTES) {
    const safe = safeGitHubResult(result);
    if (Buffer.byteLength(JSON.stringify(safe)) <= GITHUB_RESULT_BYTES) return safe;
  }
  const guidance = safeGitHubResult({ isError: true, content: result.content.slice(0, 1) });
  if (Buffer.byteLength(JSON.stringify(guidance)) <= GITHUB_RESULT_BYTES) return guidance;
  return {
    isError: true,
    content: [{ type: "text", text: "GitHub refused access. Check the repository and sign-in." }],
  };
}

function isToolResult(result: Awaited<ReturnType<Client["callTool"]>>): result is CallToolResult {
  return Array.isArray(result.content);
}

function requestOptions(signal: AbortSignal): RequestOptions {
  return { signal, timeout: UPSTREAM_TIMEOUT_MS, resetTimeoutOnProgress: true };
}
