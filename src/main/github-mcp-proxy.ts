import { timingSafeEqual } from "node:crypto";
import { createServer, type Server as HttpServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport, StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { RequestOptions } from "@modelcontextprotocol/sdk/shared/protocol.js";
import {
  CallToolRequestSchema,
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
import { runCauseEffect } from "../backend/effect-boundary";
import { readJsonBody } from "../backend/local-mcp-bridge";
import {
  GITHUB_TOOL_SERVER_NETWORK_FAILURE,
  GITHUB_TOOL_SERVER_UNREACHABLE,
  isNetworkFailure,
  networkFailureCode,
} from "../backend/mcp-probe";
import { cutModelText, MCP_RESULT_MORE, MCP_RESULT_TEXT_LIMIT } from "../backend/model-text-limit";
import { GitHubOperationError, githubCall, toGitHubOperationError } from "./github-effects";

const logger = createOpenBotLogger("github-mcp-proxy");

const UPSTREAM_TIMEOUT_MS = 5 * 60_000;
const UPSTREAM_CONNECT_TIMEOUT_MS = 20_000;
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_TOOL_LIST_PAGES = 10;
const MISSING_PERMISSION = "Resource not accessible by integration";
const REPOSITORY_CREATION_HINT =
  'OpenBot cannot create repositories for this owner. GitHub needs the "Administration: write" permission of the ' +
  "OpenBotGit app on that account. An owner of the account installs OpenBotGit there, or approves its pending " +
  "permission request, in GitHub settings: Applications > Installed GitHub Apps (for an organization, in the " +
  "organization settings). Organization policy can also block repository creation. Tell the user this, and do " +
  "not try another credential. The user can also create the repository on github.com.";
const NOT_FOUND_OR_REFUSED = /\b40[34]\b|Not Found/u;
const RATE_LIMIT = /rate limit/iu;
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

const userAccountHint = (login: string | null, repository: string) =>
  `This was done on GitHub as ${login ? `@${login}, the user's own account` : "the user's own account"}, not as ` +
  `openbotgit[bot]. OpenBot could not get a token of the OpenBotGit app for ${repository} at this time, so GitHub ` +
  "shows the user as the author. Tell the user this. Do not do the action again.";

export interface GitHubMcpProxyOptions {
  upstreamUrl: string;
  secret: () => string;
  userToken: () => Effect.Effect<string | null, GitHubOperationError>;
  botToken: (owner: string, name: string) => string | null;
  writeBotToken: (owner: string, name: string) => Effect.Effect<string | null>;
  appRepository: (owner: string, name: string) => boolean;
  login: () => string | null;
  canRead: (owner: string, name: string, signal: AbortSignal) => Effect.Effect<boolean | null>;
  refused: (token: string) => Effect.Effect<void>;
}

interface Upstream {
  client: Client;
  ready: Effect.Effect<void, GitHubOperationError>;
}

export class GitHubMcpProxy {
  readonly #options: GitHubMcpProxyOptions;
  readonly #upstreams = new Map<string, Upstream>();
  readonly #readOnlyTools = new Map<string, boolean>();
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
    for (const [token, upstream] of this.#upstreams) {
      if (tokens.has(token)) continue;
      this.#upstreams.delete(token);
      removed.push(upstream.client);
    }
    yield* Effect.forEach(removed, (client) => githubCall(() => client.close()).pipe(Effect.catch(() => Effect.void)), {
      concurrency: "unbounded",
    });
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
    const mcp = yield* this.#serverForEffect(userToken).pipe(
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
  ): Effect.fn.Return<Server, GitHubOperationError> {
    const user = yield* this.#upstream(userToken);
    const capabilities = user.getServerCapabilities() ?? {};
    const instructions = user.getInstructions();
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
      forward(userToken, (client) => client.listTools(params, requestOptions(extra.signal))).then((result) => {
        this.#rememberReadOnlyTools(result.tools);
        return { ...result, tools: result.tools.filter(isModelVisible) };
      }),
    );
    mcp.setRequestHandler(CallToolRequestSchema, ({ params }, extra) => {
      const args = params.arguments;
      const owner = isDynamicRecord(args) && isString(args.owner) ? args.owner : null;
      const name = isDynamicRecord(args) && isString(args.repo) ? args.repo : null;
      return runCauseEffect(
        Effect.gen({ self: this }, function* () {
          const write = owner !== null && name !== null && (yield* this.#isWrite(params.name, userToken, extra.signal));
          const bot =
            owner === null || name === null
              ? null
              : write
                ? yield* this.#options.writeBotToken(owner, name)
                : this.#options.botToken(owner, name);
          const token = bot ?? userToken;
          const result = yield* this.#call(token, (client) =>
            client.callTool(params, undefined, requestOptions(extra.signal)),
          ).pipe(
            Effect.catchIf(
              ({ cause }) => isNetworkFailure(cause),
              ({ cause }) =>
                Effect.sync(() => {
                  logUnreachable(cause);
                  return null;
                }),
            ),
          );
          if (result === null) return unreachableToolResult();
          if (params.name === "create_repository") addRepositoryCreationHint(result);
          const singleSignOn = owner !== null && isSingleSignOnRefused(result);
          if (singleSignOn) addHint(result, singleSignOnHint(owner));
          const unseen =
            !singleSignOn &&
            token === userToken &&
            owner &&
            name &&
            isNotFoundOrRefused(result) &&
            (yield* this.#options.canRead(owner, name, extra.signal)) === false;
          if (unseen) addHint(result, notVisibleHint(`${owner}/${name}`));
          if (
            write &&
            owner !== null &&
            name !== null &&
            token === userToken &&
            result.isError !== true &&
            this.#options.appRepository(owner, name)
          )
            addHint(result, userAccountHint(this.#options.login(), `${owner}/${name}`));
          boundTextContent(result);
          return result;
        }),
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
        const token = (owner && name && this.#options.botToken(owner, name)) || userToken;
        return forward(token, (client) => client.readResource(params, requestOptions(extra.signal)));
      });
    }
    return mcp;
  });

  #rememberReadOnlyTools(tools: Awaited<ReturnType<Client["listTools"]>>["tools"]): void {
    for (const tool of tools) this.#readOnlyTools.set(tool.name, tool.annotations?.readOnlyHint === true);
  }

  readonly #isWrite = Effect.fn("GitHubMcpProxy.isWrite")(function* (
    this: GitHubMcpProxy,
    tool: string,
    userToken: string,
    signal: AbortSignal,
  ): Effect.fn.Return<boolean> {
    if (!this.#readOnlyTools.has(tool)) {
      const listed = yield* this.#listToolAnnotations(userToken, signal).pipe(
        Effect.as(true),
        Effect.catch(() => Effect.succeed(false)),
      );
      if (!listed) return true;
      if (!this.#readOnlyTools.has(tool)) this.#readOnlyTools.set(tool, true);
    }
    return this.#readOnlyTools.get(tool) === false;
  });

  readonly #listToolAnnotations = Effect.fn("GitHubMcpProxy.listToolAnnotations")(function* (
    this: GitHubMcpProxy,
    userToken: string,
    signal: AbortSignal,
  ): Effect.fn.Return<void, GitHubOperationError> {
    let cursor: string | undefined;
    for (let page = 0; page < MAX_TOOL_LIST_PAGES; page += 1) {
      const params = cursor === undefined ? undefined : { cursor };
      const result = yield* this.#call(userToken, (client) => client.listTools(params, requestOptions(signal)));
      this.#rememberReadOnlyTools(result.tools);
      cursor = result.nextCursor;
      if (cursor === undefined) return;
    }
  });

  readonly #call = Effect.fn("GitHubMcpProxy.call")(function* <T>(
    this: GitHubMcpProxy,
    token: string,
    call: (client: Client) => Promise<T>,
  ): Effect.fn.Return<T, GitHubOperationError> {
    const client = yield* this.#upstream(token);
    return yield* githubCall(() => call(client)).pipe(
      Effect.catch((failure) =>
        Effect.gen({ self: this }, function* () {
          const error = failure.cause;
          if (isRefused(error)) yield* this.#options.refused(token);
          if (!(error instanceof StreamableHTTPError && error.code === 404)) return yield* failure;
          yield* this.#drop(token, client);
          const replacement = yield* this.#upstream(token);
          return yield* githubCall(() => call(replacement));
        }),
      ),
    );
  });

  readonly #upstream = Effect.fn("GitHubMcpProxy.upstream")(function* (
    this: GitHubMcpProxy,
    token: string,
  ): Effect.fn.Return<Client, GitHubOperationError> {
    let upstream = this.#upstreams.get(token);
    if (!upstream) {
      const client = new Client({ name: "openbot-github-proxy", version: "1.0.0" }, { capabilities: {} });
      const transport = new StreamableHTTPClientTransport(new URL(this.#options.upstreamUrl), {
        requestInit: { headers: { Authorization: `Bearer ${token}` } },
      });
      upstream = { client, ready: yield* Effect.cached(connectUpstream(client, transport)) };
      this.#upstreams.set(token, upstream);
    }
    const current = upstream;
    yield* current.ready.pipe(
      Effect.tapError((failure) =>
        Effect.andThen(
          this.#drop(token, current.client),
          isRefused(failure.cause) ? this.#options.refused(token) : Effect.void,
        ),
      ),
    );
    return current.client;
  });

  readonly #drop = Effect.fn("GitHubMcpProxy.drop")(function* (this: GitHubMcpProxy, token: string, client: Client) {
    const upstream = this.#upstreams.get(token);
    if (upstream?.client !== client) return;
    this.#upstreams.delete(token);
    yield* githubCall(() => client.close()).pipe(Effect.catch(() => Effect.void));
  });

  #authorized(request: IncomingMessage): boolean {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) return false;
    const candidate = Buffer.from(header.slice("Bearer ".length));
    const secret = Buffer.from(this.#options.secret());
    return candidate.length === secret.length && timingSafeEqual(candidate, secret);
  }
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

function addRepositoryCreationHint(result: Awaited<ReturnType<Client["callTool"]>>): void {
  if (result.isError !== true || !Array.isArray(result.content)) return;
  const refused = result.content.some(
    (item) => isDynamicRecord(item) && isString(item.text) && item.text.includes(MISSING_PERMISSION),
  );
  if (refused) result.content.push({ type: "text", text: REPOSITORY_CREATION_HINT });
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

function addHint(result: Awaited<ReturnType<Client["callTool"]>>, hint: string): void {
  if (Array.isArray(result.content)) result.content.push({ type: "text", text: hint });
}

function boundTextContent(result: Awaited<ReturnType<Client["callTool"]>>): void {
  if (!Array.isArray(result.content)) return;
  result.content = result.content.map((item) => {
    if (!isDynamicRecord(item) || item.type !== "text" || !isString(item.text)) return item;
    const cut = cutModelText(item.text, MCP_RESULT_TEXT_LIMIT, MCP_RESULT_MORE);
    return cut ? { ...item, text: `${cut.text}\n${cut.note}` } : item;
  });
}

function requestOptions(signal: AbortSignal): RequestOptions {
  return { signal, timeout: UPSTREAM_TIMEOUT_MS, resetTimeoutOnProgress: true };
}
