import type { ChildProcess } from "node:child_process";
import { basename } from "node:path";
import { StringDecoder } from "node:string_decoder";
import { stripVTControlCharacters } from "node:util";
import {
  Client as ModernClient,
  StreamableHTTPClientTransport as ModernHttpTransport,
} from "@modelcontextprotocol/client";
import { getDefaultEnvironment } from "@modelcontextprotocol/client/stdio";
import { UnauthorizedError } from "@modelcontextprotocol/sdk/client/auth.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport, StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import {
  AccessDeniedError,
  InvalidClientError,
  InvalidClientMetadataError,
  InvalidGrantError,
  UnauthorizedClientError,
} from "@modelcontextprotocol/sdk/server/auth/errors.js";
import {
  deserializeMessage,
  STDIO_DEFAULT_MAX_BUFFER_SIZE,
  serializeMessage,
} from "@modelcontextprotocol/sdk/shared/stdio.js";
import type { FetchLike, Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { type CallToolRequest, ErrorCode, type JSONRPCMessage, McpError } from "@modelcontextprotocol/sdk/types.js";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { GITHUB_CONNECTOR_MCP_SERVER_ID, type McpServerConfig } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import crossSpawn from "cross-spawn";
import { Effect, Result, Schema } from "effect";
import { z } from "zod";
import { causeHelpers } from "./effect-boundary";
import {
  type AuthorizationServerLookup,
  isLoopback,
  MCP_TOKEN_TIMEOUT_MS,
  type McpOAuthAuthority,
  type McpSignIn,
  namesAuthorizationServer,
  normalizeResource,
  secureOAuthFetch,
} from "./mcp-oauth-provider";
import { insufficientScopeChallenge } from "./mcp-oauth-proxy";
import {
  clearMcpCommandCache,
  type McpShapeFailed,
  type McpToolRuntimes,
  mcpHandoffHeaders,
  mcpLaunchEnvironment,
  NO_MCP_TOOL_RUNTIMES,
  type ResolvedMcpServer,
  type UsableMcpServer,
  usableMcpServer,
} from "./mcp-provider-shapes";
import { redactMcpSecrets, redactMcpValues } from "./mcp-redaction";
import { UNTRUSTED_CERTIFICATE_CODES } from "./tls-certificate-errors";

const MCP_PROBE_TIMEOUT_MS = 30_000;

export const MCP_STDIO_PROBE_TIMEOUT_MS = 60_000;

function probeTimeoutMs(config: McpServerConfig) {
  return config.transport === "stdio" ? MCP_STDIO_PROBE_TIMEOUT_MS : MCP_PROBE_TIMEOUT_MS;
}

interface McpProbeResult {
  toolCount: number;
  error: string | null;
}

type McpProbeNeed = "sign_in" | "key";

const MCP_PROBE_TOOL_NAMES = 50;

export interface McpProbeOutcome extends McpProbeResult {
  tools: string[];
  needs: McpProbeNeed | null;
}

class McpProbeFailure extends Schema.TaggedError<McpProbeFailure>()("McpProbeFailure", {
  cause: Schema.Defect(),
}) {}

const { io: probeIo, rewrap: toMcpProbeFailure } = causeHelpers(McpProbeFailure);

export type McpSignInPlace = "here" | "host";

export const testMcpServer = Effect.fnUntraced(function* (
  config: McpServerConfig,
  timeoutMs = probeTimeoutMs(config),
  tools: McpToolRuntimes = NO_MCP_TOOL_RUNTIMES,
  oauth?: Pick<McpOAuthAuthority, "accessToken" | "signIn">,
  signInPlace: McpSignInPlace | null = null,
) {
  const { toolCount, error } = yield* inspectMcpServer(config, timeoutMs, tools, oauth, signInPlace);
  return { toolCount, error } satisfies McpProbeResult;
});

export const inspectMcpServer = Effect.fnUntraced(function* (
  config: McpServerConfig,
  timeoutMs = probeTimeoutMs(config),
  tools: McpToolRuntimes = NO_MCP_TOOL_RUNTIMES,
  oauth?: Pick<McpOAuthAuthority, "accessToken" | "signIn">,
  signInPlace: McpSignInPlace | null = null,
) {
  clearMcpCommandCache();
  return yield* Effect.acquireUseRelease(
    Effect.sync(() => (config.transport === "http" ? (oauth?.signIn(config.url) ?? null) : null)),
    (signIn) =>
      Effect.gen(function* () {
        const server = yield* usableMcpServer(
          config,
          tools,
          oauth
            ? (subject) =>
                oauth
                  .accessToken(subject.url)
                  .pipe(Effect.map((authorization) => ({ url: subject.url, authorization, proxied: false })))
            : undefined,
        );
        return yield* probeMcpServerEffect(server, timeoutMs, signIn, signInPlace);
      }),
    (signIn) => Effect.sync(() => signIn?.abandon()),
  );
});

export const MCP_TOOL_CALL_TIMEOUT_MS = 5 * 60_000;

export type McpToolCallResult = Awaited<ReturnType<Client["callTool"]>>;
export type McpToolArguments = NonNullable<CallToolRequest["params"]["arguments"]>;

export const callMcpServerTool = Effect.fnUntraced(function* (
  config: McpServerConfig,
  name: string,
  args: McpToolArguments,
  tools: McpToolRuntimes,
  oauth?: Pick<McpOAuthAuthority, "accessToken">,
): Effect.fn.Return<{ result: McpToolCallResult } | { error: string; refusedScope?: string | null }, McpShapeFailed> {
  const server = yield* usableMcpServer(
    config,
    tools,
    oauth
      ? (subject) =>
          oauth
            .accessToken(subject.url)
            .pipe(Effect.map((authorization) => ({ url: subject.url, authorization, proxied: false })))
      : undefined,
  );
  if (server.error !== undefined) return { error: boundedError(server.error) };
  const timeoutMs = probeTimeoutMs(config);
  const seen: { challenge: McpChallenge | null } = { challenge: null };
  const called = yield* Effect.result(
    Effect.acquireUseRelease(
      Effect.try({
        try: () => ({
          client: new Client({ name: "openbot", version: "1" }, { capabilities: {} }),
          transport: createTransport(server, null, (challenge) => {
            seen.challenge = challenge;
          }),
        }),
        catch: (cause) => new McpProbeFailure({ cause }),
      }),
      ({ client, transport }) =>
        probeIo((signal) => client.connect(transport, { signal })).pipe(
          Effect.timeoutOrElse({
            duration: timeoutMs,
            orElse: () => Effect.fail(new McpProbeFailure({ cause: new McpTimeout(timeoutMs) })),
          }),
          Effect.andThen(
            probeIo((signal) =>
              client.callTool({ name, arguments: args }, undefined, { signal, timeout: MCP_TOOL_CALL_TIMEOUT_MS }),
            ),
          ),
        ),
      ({ client, transport }) => closeQuietlyEffect(client, transport),
    ),
  );
  if (Result.isSuccess(called)) return { result: called.success };
  const described = describeMcpError(called.failure.cause, config);
  const error = boundedError(redactMcpValues(described, probeSecrets(server, null)));
  const scope = seen.challenge?.scope;
  return scope === undefined ? { error } : { error, refusedScope: scope };
});

interface McpChallenge {
  status: number;
  bearer: boolean;
  resourceMetadata: boolean;
  keyOnly?: boolean;
  insufficientScope?: boolean;
  scope?: string | null;
  url: string;
}

const probeMcpServerEffect = Effect.fnUntraced(function* (
  server: UsableMcpServer,
  timeoutMs: number,
  signIn: McpSignIn | null,
  signInPlace: McpSignInPlace | null,
): Effect.fn.Return<McpProbeOutcome> {
  const { config } = server;
  if (server.error !== undefined) return { toolCount: 0, error: boundedError(server.error), tools: [], needs: null };
  const seen: { challenge: McpChallenge | null } = { challenge: null };
  const record = (next: McpChallenge) => {
    seen.challenge = next;
  };
  const failure = (error: unknown, signedIn = false): McpProbeOutcome => {
    const accountRefused = refusesSignedInAccount(error, server, signIn, seen.challenge, signedIn);
    const described = describeProbeFailure(error, config, signIn, seen.challenge, signInPlace, accountRefused);
    return {
      toolCount: 0,
      error: boundedError(redactMcpValues(described, probeSecrets(server, signIn))),
      tools: [],
      needs: signIn || accountRefused ? null : probeNeed(config, seen.challenge),
    };
  };
  const found = (listed: ListedTools): McpProbeOutcome => ({
    toolCount: listed.count,
    error: null,
    tools: listed.names,
    needs: null,
  });
  const afterSignIn = Effect.fnUntraced(function* (active: McpSignIn) {
    const retry = yield* Effect.result(
      active
        .complete()
        .pipe(toMcpProbeFailure, Effect.andThen(connectAndCountEffect(server, timeoutMs, active, record))),
    );
    return Result.isFailure(retry) ? failure(retry.failure.cause, true) : found(retry.success);
  });
  const startedAt = Date.now();
  const firstTimeoutMs = signIn ? timeoutMs + MCP_TOKEN_TIMEOUT_MS : timeoutMs;
  const first = yield* Effect.result(connectAndCountEffect(server, firstTimeoutMs, signIn, record));
  if (Result.isSuccess(first)) {
    if (!signIn) return found(first.success);
    const begun = yield* Effect.result(signIn.begin());
    if (Result.isFailure(begun)) return failure(begun.failure.cause);
    return begun.success ? yield* afterSignIn(signIn) : found(first.success);
  }
  const unexplained = seen.challenge;
  if (!signIn && signInPlace !== null && unexplained && !hasCredentialHeader(config)) {
    const lookupMs = timeoutMs - (Date.now() - startedAt);
    if (unexplained.status === 401 && !unexplained.bearer)
      seen.challenge = {
        ...unexplained,
        bearer: (yield* advertisesOAuth(config.url, lookupMs, ORIGIN_METADATA)) === true,
      };
    else if (unexplained.status === 401 && !unexplained.resourceMetadata)
      seen.challenge = {
        ...unexplained,
        keyOnly: (yield* advertisesOAuth(config.url, lookupMs, signInMetadata(config.url))) === false,
      };
    else if (unexplained.status === 403 && !server.authorization)
      seen.challenge = {
        ...unexplained,
        bearer: yield* offersSignIn(config.url, lookupMs, lookupAfterRefusal(unexplained)),
      };
  }
  const remainingMs = timeoutMs - (Date.now() - startedAt);
  if (!signIn && config.transport === "http" && httpStatus(first.failure.cause) === 400 && remainingMs > 0) {
    const modern = yield* Effect.result(connectAndCountModernEffect(server, remainingMs));
    if (Result.isSuccess(modern)) return found(modern.success);
  }
  if (!signIn) return failure(first.failure.cause);
  if (first.failure.cause instanceof UnauthorizedError) return yield* afterSignIn(signIn);
  if (httpStatus(first.failure.cause) !== 403 || hasCredentialHeader(config)) return failure(first.failure.cause);
  const begun = yield* Effect.result(signIn.begin("this-server"));
  if (Result.isFailure(begun)) return failure(begun.failure.cause);
  return begun.success ? yield* afterSignIn(signIn) : failure(first.failure.cause);
});

function describeProbeFailure(
  error: unknown,
  config: McpServerConfig,
  signIn: McpSignIn | null,
  challenge: McpChallenge | null,
  signInPlace: McpSignInPlace | null,
  accountRefused: boolean,
): string {
  if (signIn?.cancelled()) return sourceText("error.backend.mcpSignInCancelled");
  const otherAddress = signIn?.otherAddress();
  if (otherAddress) return sourceText("error.backend.mcpSignInOtherAddress", { url: otherAddress });
  if (signIn?.signInServerMissing()) return BEARER_KEY;
  if (signIn && isRegistrationRefusal(error, signIn))
    return signIn.registrationUnsupported() ? REGISTRATION_UNAVAILABLE : REGISTRATION_REFUSED;
  if (accountRefused) return sourceText("error.backend.mcpSignInAccountRefused");
  const status = httpStatus(error);
  if (signIn && status === 401) return sourceText("error.backend.mcpSignInNotAccepted");
  if (signIn?.exchangeFailed() && error instanceof InvalidGrantError)
    return sourceText("error.backend.mcpSignInGrantRefused");
  if (signIn?.exchangeFailed() && status !== null && status >= 400 && status < 500)
    return sourceText("error.backend.mcpSignInNotAccepted");
  if (challenge?.status === 401 && challenge.bearer && (challenge.keyOnly || authorizationWithoutScheme(config)))
    return BEARER_KEY;
  if (challenge?.bearer && !hasCredentialHeader(config)) {
    const described = describeSignInChallenge(config.url, challenge.url, signInPlace);
    if (described) return described;
  }
  return describeMcpError(error, config);
}

function refusesSignedInAccount(
  error: unknown,
  server: UsableMcpServer,
  signIn: McpSignIn | null,
  challenge: McpChallenge | null,
  signedIn: boolean,
): boolean {
  if (httpStatus(error) !== 403 || signIn?.exchangeFailed() || challenge?.insufficientScope) return false;
  return signedIn || (Boolean(server.authorization) && !hasCredentialHeader(server.config));
}

function describeSignInChallenge(url: string, finalUrl: string, place: McpSignInPlace | null): string | null {
  if (place === null) return null;
  if (!normalizeResource(url))
    return sourceText("error.backend.mcpSignInNeedsHttps", { url: httpsAddress(finalUrl, url) });
  return place === "host" ? sourceText("error.backend.mcpSignInOnHost") : sourceText("error.backend.mcpSignInRequired");
}

function httpsAddress(finalUrl: string, url: string): string {
  const target = URL.canParse(finalUrl) && finalUrl.startsWith("https:") ? new URL(finalUrl) : new URL(url);
  target.protocol = "https:";
  target.search = "";
  target.hash = "";
  return target.toString();
}

function probeNeed(config: McpServerConfig, challenge: McpChallenge | null): McpProbeNeed | null {
  if (!challenge || !isAccessRefusal(challenge.status)) return null;
  if (!challenge.bearer || challenge.keyOnly || hasCredentialHeader(config)) return "key";
  return normalizeResource(config.url) ? "sign_in" : null;
}

export function hasCredentialHeader(config: McpServerConfig): boolean {
  return config.headers.some(({ key, value }) => CREDENTIAL_HEADER.test(key) && value.trim().length > 0);
}

function authorizationWithoutScheme(config: McpServerConfig): boolean {
  return config.headers.some(
    ({ key, value }) => key.trim().toLowerCase() === "authorization" && /^\S+$/u.test(value.trim()),
  );
}

const BEARER_KEY = sourceText("error.backend.mcpServerBearerKey");

const CREDENTIAL_HEADER = /auth|key|token|secret/i;

function probeSecrets(server: UsableMcpServer, signIn: McpSignIn | null): string[] {
  const values = server.authorization ? [server.authorization] : [];
  return [...values, ...(signIn?.secrets() ?? [])];
}

const PROBE_CLIENT_INFO = { name: "openbot-probe", version: "1" };

const connectAndCountEffect = Effect.fnUntraced(function* (
  server: ResolvedMcpServer,
  timeoutMs: number,
  signIn: McpSignIn | null,
  onChallenge: (challenge: McpChallenge) => void,
) {
  return yield* countOverEffect(timeoutMs, () => {
    const client = new Client(PROBE_CLIENT_INFO, { capabilities: {} });
    const transport = createTransport(server, signIn, onChallenge);
    const lister: ProbeClient = {
      listTools: (params, options) => client.request({ method: "tools/list", params }, LISTED_TOOLS_PAGE, options),
      close: () => client.close(),
    };
    return { client: lister, transport, connect: (signal) => client.connect(transport, { signal }) };
  });
});

const LISTED_TOOLS_PAGE = z.object({
  tools: z.array(z.object({ name: z.string() })),
  nextCursor: z.string().optional(),
});

const connectAndCountModernEffect = Effect.fnUntraced(function* (server: ResolvedMcpServer, timeoutMs: number) {
  return yield* countOverEffect(timeoutMs, () => {
    const client = new ModernClient(PROBE_CLIENT_INFO, {
      capabilities: {},
      versionNegotiation: { mode: { pin: MODERN_PROTOCOL_VERSION } },
    });
    const transport = new ModernHttpTransport(new URL(server.config.url), {
      requestInit: { headers: mcpHandoffHeaders(server) },
    });
    return { client, transport, connect: (signal) => client.connect(transport, { signal }) };
  });
});

const MODERN_PROTOCOL_VERSION = "2026-07-28";

interface ProbeClient {
  listTools(
    params: { cursor: string } | undefined,
    options: { signal: AbortSignal },
  ): Promise<{ tools: ReadonlyArray<{ name: string }>; nextCursor?: string | undefined }>;
  close(): Promise<void>;
}

interface ProbeConnection {
  client: ProbeClient;
  transport: Pick<Transport, "close">;
  connect: (signal: AbortSignal) => Promise<void>;
}

const countOverEffect = Effect.fnUntraced(function* (timeoutMs: number, open: () => ProbeConnection) {
  return yield* Effect.acquireUseRelease(
    Effect.try({ try: open, catch: (cause) => new McpProbeFailure({ cause }) }),
    ({ client, transport, connect }) =>
      Effect.gen(function* () {
        yield* probeIo(connect).pipe(Effect.mapError((failure) => unreadableInitialize(failure, transport)));
        return yield* countToolsEffect(client);
      }).pipe(
        Effect.timeoutOrElse({
          duration: timeoutMs,
          orElse: () => Effect.fail(new McpProbeFailure({ cause: new McpTimeout(timeoutMs) })),
        }),
        Effect.catch((failure) => explainClosedEffect(failure, transport)),
      ),
    ({ client, transport }) => closeQuietlyEffect(client, transport),
  );
});

const explainClosedEffect = Effect.fnUntraced(function* (
  failure: McpProbeFailure,
  transport: Pick<Transport, "close">,
): Effect.fn.Return<never, McpProbeFailure> {
  if (!(transport instanceof TailedStdioTransport) || !isConnectionClosed(failure.cause))
    return yield* Effect.fail(failure);
  const exit = yield* transport.output();
  return yield* Effect.fail(new McpProbeFailure({ cause: new McpServerExit(exit.text, exit.cut, exit.code) }));
});

const MCP_STDERR_SHOWN = 1_000;

const MCP_STDERR_KEPT = 8_000;

const MCP_STDERR_SETTLE_MS = 250;

const MCP_STOP_WAIT_MS = 2_000;

interface StdioServer {
  command: string;
  args: string[];
  cwd?: string;
  env: Record<string, string>;
}

class OutputTail {
  #text = "";
  #cut = false;
  readonly #decoder = new StringDecoder("utf8");

  keep(chunk: Buffer | string) {
    const text = this.#text + (typeof chunk === "string" ? chunk : this.#decoder.write(chunk));
    this.#cut ||= text.length > MCP_STDERR_KEPT;
    this.#text = text.slice(-MCP_STDERR_KEPT);
  }

  end() {
    this.keep(this.#decoder.end());
  }

  clear() {
    this.#text = "";
    this.#cut = false;
  }

  read() {
    return { text: stripVTControlCharacters(this.#text).trim(), cut: this.#cut };
  }
}

function stopWait(closed: Promise<void>) {
  return Promise.race([closed, new Promise<void>((resolve) => setTimeout(resolve, MCP_STOP_WAIT_MS).unref())]);
}

class TailedStdioTransport implements Transport {
  onclose?: () => void;
  onerror?: (error: Error) => void;
  onmessage?: (message: JSONRPCMessage) => void;
  readonly #server: StdioServer;
  readonly #stderr = new OutputTail();
  readonly #stdout = new OutputTail();
  readonly #ended: Promise<void>;
  #markEnded: () => void = () => undefined;
  #child: ChildProcess | undefined;
  #started = false;
  #pending: Buffer = Buffer.alloc(0);
  #exitCode: number | null = null;

  constructor(server: StdioServer) {
    this.#server = server;
    this.#ended = new Promise((resolve) => {
      this.#markEnded = resolve;
    });
  }

  get pid(): number | null {
    return this.#child?.pid ?? null;
  }

  start(): Promise<void> {
    if (this.#started) return Promise.reject(new Error("The MCP server process is already started."));
    this.#started = true;
    return new Promise((resolve, reject) => {
      const child = crossSpawn(this.#server.command, this.#server.args, {
        env: this.#server.env,
        stdio: ["pipe", "pipe", "pipe"],
        shell: false,
        windowsHide: process.platform === "win32",
        cwd: this.#server.cwd,
      });
      this.#child = child;
      child.on("error", (error) => {
        reject(error);
        this.#markEnded();
        this.onerror?.(error);
      });
      child.on("spawn", () => resolve());
      child.once("exit", (code) => {
        this.#exitCode = code;
      });
      child.on("close", (code) => {
        this.#exitCode = code ?? this.#exitCode;
        this.#child = undefined;
        this.#keepUnendedLine();
        this.#stderr.end();
        this.#markEnded();
        this.onclose?.();
      });
      child.stdin?.on("error", (error) => this.onerror?.(error));
      child.stdout?.on("data", (chunk: Buffer) => this.#read(chunk));
      child.stdout?.on("error", (error) => this.onerror?.(error));
      child.stderr?.on("data", (chunk: Buffer) => this.#stderr.keep(chunk));
    });
  }

  #read(chunk: Buffer) {
    this.#pending = this.#pending.length === 0 ? chunk : Buffer.concat([this.#pending, chunk]);
    if (this.#pending.length > STDIO_DEFAULT_MAX_BUFFER_SIZE) {
      this.#pending = Buffer.alloc(0);
      this.onerror?.(new Error(`ReadBuffer exceeded maximum size of ${STDIO_DEFAULT_MAX_BUFFER_SIZE} bytes`));
      this.close().catch(() => undefined);
      return;
    }
    for (let newline = this.#pending.indexOf(10); newline !== -1; newline = this.#pending.indexOf(10)) {
      const line = this.#pending.toString("utf8", 0, newline).replace(/\r$/u, "");
      this.#pending = this.#pending.subarray(newline + 1);
      this.#receive(line);
    }
  }

  #keepUnendedLine() {
    const rest = this.#pending.toString("utf8");
    this.#pending = Buffer.alloc(0);
    if (rest.trim()) this.#stdout.keep(rest);
  }

  #receive(line: string) {
    let message: JSONRPCMessage;
    try {
      message = deserializeMessage(line);
    } catch (error) {
      if (line.trim()) this.#stdout.keep(`${line}\n`);
      this.onerror?.(error instanceof Error ? error : new Error(String(error)));
      return;
    }
    this.#stdout.clear();
    this.onmessage?.(message);
  }

  send(message: JSONRPCMessage): Promise<void> {
    return new Promise((resolve, reject) => {
      const stdin = this.#child?.stdin;
      if (!stdin) return reject(new Error("Not connected"));
      if (stdin.write(serializeMessage(message))) resolve();
      else stdin.once("drain", resolve);
    });
  }

  output() {
    return Effect.promise(() => this.#ended).pipe(
      Effect.timeoutOption(MCP_STDERR_SETTLE_MS),
      Effect.map(() => {
        const stderr = this.#stderr.read();
        return { ...(stderr.text ? stderr : this.#stdout.read()), code: this.#exitCode };
      }),
    );
  }

  async close() {
    const child = this.#child;
    this.#child = undefined;
    this.#pending = Buffer.alloc(0);
    if (!child) return;
    const closed = new Promise<void>((resolve) => child.once("close", () => resolve()));
    try {
      child.stdin?.end();
    } catch {}
    await stopWait(closed);
    for (const signal of ["SIGTERM", "SIGKILL"] as const) {
      if (child.exitCode !== null || child.signalCode !== null) break;
      try {
        child.kill(signal);
      } catch {}
      if (signal === "SIGTERM") await stopWait(closed);
    }
    child.stdout?.destroy();
    child.stderr?.destroy();
  }
}

interface ListedTools {
  count: number;
  names: string[];
}

const countToolsEffect = Effect.fnUntraced(function* (client: ProbeClient) {
  const seen = new Set<string>();
  const names: string[] = [];
  let count = 0;
  let cursor: string | undefined;
  for (;;) {
    const page = yield* probeIo((signal) =>
      client.listTools(cursor === undefined ? undefined : { cursor }, { signal }),
    );
    for (const tool of page.tools) if (names.length < MCP_PROBE_TOOL_NAMES) names.push(tool.name.slice(0, 128));
    count += page.tools.length;
    if (count >= INPUT_LIMITS.mcpToolCount) return { count: INPUT_LIMITS.mcpToolCount, names } satisfies ListedTools;
    cursor = page.nextCursor;
    if (cursor === undefined || seen.has(cursor)) return { count, names } satisfies ListedTools;
    seen.add(cursor);
  }
});

export function boundedError(text: string): string {
  if (text.length <= INPUT_LIMITS.mcpErrorText) return text;
  return `${text.slice(0, INPUT_LIMITS.mcpErrorText - 1)}…`;
}

function createTransport(
  server: ResolvedMcpServer,
  signIn: McpSignIn | null,
  onChallenge: (challenge: McpChallenge) => void,
): Transport {
  const { config } = server;
  const authProvider = signIn?.provider;
  if (config.transport === "http") {
    const headers = authProvider
      ? Object.fromEntries(config.headers.map(({ key, value }) => [key, value]))
      : mcpHandoffHeaders(server);
    return new StreamableHTTPClientTransport(new URL(config.url), {
      fetch: signIn
        ? signIn.watchRegistration(secureOAuthFetch({ resource: config.url, mcpTraffic: true }))
        : challengeRecordingFetch(onChallenge),
      ...(authProvider ? { authProvider } : {}),
      requestInit: { headers },
    });
  }
  return new TailedStdioTransport({
    command: server.command ?? config.command,
    args: server.args,
    ...(server.workingDirectory ? { cwd: server.workingDirectory } : {}),
    env: {
      ...getDefaultEnvironment(),
      ...mcpLaunchEnvironment(server),
    },
  });
}

function challengeRecordingFetch(onChallenge: (challenge: McpChallenge) => void): FetchLike {
  return async (input, init) => {
    const response = await fetch(input, init);
    if (response.status === 401 || response.status === 403) {
      const challenge = response.headers.get("www-authenticate") ?? "";
      const bearer = /(?:^|,)\s*bearer\b/iu.test(challenge);
      const scope = response.status === 403 ? insufficientScopeChallenge(challenge) : undefined;
      const insufficientScope = scope !== undefined;
      onChallenge({
        status: response.status,
        bearer: (response.status === 401 && bearer) || insufficientScope,
        insufficientScope,
        ...(scope !== undefined ? { scope } : {}),
        resourceMetadata: /\bresource_metadata\s*=/iu.test(challenge),
        url: response.url || input.toString(),
      });
    }
    return response;
  };
}

const ORIGIN_METADATA = ["/.well-known/oauth-protected-resource", "/.well-known/oauth-authorization-server"];

function signInMetadata(url: string): string[] {
  const path = new URL(url).pathname.replace(/\/+$/u, "");
  const resource = path ? [`/.well-known/oauth-protected-resource${path}`] : [];
  return [...resource, ...ORIGIN_METADATA, "/.well-known/openid-configuration"];
}

const advertisesOAuth = Effect.fnUntraced(function* (url: string, remainingMs: number, paths: readonly string[]) {
  if (remainingMs <= 0) return null;
  const { origin } = new URL(url);
  const lookups = paths.map((path) =>
    Effect.tryPromise({
      try: async (signal): Promise<boolean | null> => {
        const response = await fetch(`${origin}${path}`, { signal, headers: { accept: "application/json" } });
        await response.body?.cancel();
        if (response.ok) return (response.headers.get("content-type") ?? "").includes("json");
        return response.status === 404 || response.status === 410 || response.status === 401 ? false : null;
      },
      catch: (cause) => new McpProbeFailure({ cause }),
    }).pipe(Effect.catch(() => Effect.succeed(null))),
  );
  const found: readonly (boolean | null)[] = yield* Effect.all(lookups, { concurrency: "unbounded" }).pipe(
    Effect.timeoutOrElse({ duration: remainingMs, orElse: () => Effect.succeed([null]) }),
  );
  if (found.includes(true)) return true;
  return found.includes(null) ? null : false;
});

function lookupAfterRefusal(challenge: McpChallenge | null): AuthorizationServerLookup {
  return challenge?.insufficientScope ? "this-server-or-origin" : "this-server";
}

const offersSignIn = Effect.fnUntraced(function* (url: string, remainingMs: number, lookup: AuthorizationServerLookup) {
  if (remainingMs <= 0) return false;
  const controller = new AbortController();
  const fetchFn: FetchLike = (input, init) => fetch(input, { ...init, signal: controller.signal });
  return yield* namesAuthorizationServer(normalizeResource(url) ?? url, fetchFn, lookup).pipe(
    Effect.map((issuer) => issuer !== null),
    Effect.timeoutOrElse({ duration: remainingMs, orElse: () => Effect.succeed(false) }),
    Effect.catch(() => Effect.succeed(false)),
    Effect.ensuring(Effect.sync(() => controller.abort())),
  );
});

const closeQuietlyEffect = Effect.fnUntraced(function* (client: ProbeClient, transport: Pick<Transport, "close">) {
  yield* probeIo(() => client.close()).pipe(Effect.catch(() => Effect.void));
  yield* probeIo(() => transport.close()).pipe(Effect.catch(() => Effect.void));
  const pid = transport instanceof TailedStdioTransport ? transport.pid : null;
  if (pid === null) return;
  yield* Effect.try({ try: () => process.kill(pid, "SIGKILL"), catch: (cause) => new McpProbeFailure({ cause }) }).pipe(
    Effect.catch(() => Effect.void),
  );
});

class McpTimeout extends Error {
  constructor(readonly timeoutMs: number) {
    super(`Timed out after ${timeoutMs}ms.`);
  }
}

class McpInitializeUnreadable extends Error {
  constructor() {
    super("The server answered initialize with a result that is not an MCP initialize result.");
  }
}

function unreadableInitialize(failure: McpProbeFailure, transport: Pick<Transport, "close">): McpProbeFailure {
  return !(transport instanceof TailedStdioTransport) && failure.cause instanceof z.core.$ZodError
    ? new McpProbeFailure({ cause: new McpInitializeUnreadable() })
    : failure;
}

class McpServerExit extends Error {
  constructor(
    readonly output: string,
    readonly cut: boolean,
    readonly code: number | null,
  ) {
    super("The MCP server stopped before it answered.");
  }
}

function serverOutput(error: McpServerExit, config: McpServerConfig): string {
  const output = redactMcpSecrets(error.output, config).trim();
  if (!error.cut && output.length <= MCP_STDERR_SHOWN) return output;
  return `…${output.slice(-MCP_STDERR_SHOWN).replace(/^[\uDC00-\uDFFF]/u, "")}`;
}

function serverExitText(error: McpServerExit, config: McpServerConfig): string {
  const code = error.code === null ? null : String(error.code);
  if (!error.output)
    return code === null
      ? sourceText("error.backend.mcpServerExited")
      : sourceText("error.backend.mcpServerExitedSilentlyWithCode", { code });
  const detail = serverOutput(error, config);
  return code === null
    ? sourceText("error.backend.mcpServerExitedWithOutput", { detail })
    : sourceText("error.backend.mcpServerExitedWithCode", { code, detail });
}

function describeMcpError(error: unknown, config: McpServerConfig): string {
  const described = describeMcpErrorText(error, config);
  const bridgeUrl = mcpRemoteBridgeUrl(config);
  if (
    bridgeUrl === null ||
    !(error instanceof McpTimeout || error instanceof McpServerExit || isConnectionClosed(error))
  )
    return described;
  return sourceText("error.backend.mcpRemoteBridge", { reason: described, url: bridgeUrl });
}

function describeMcpErrorText(error: unknown, config: McpServerConfig): string {
  if (error instanceof McpTimeout)
    return sourceText("error.backend.mcpServerNoAnswer", { seconds: Math.round(error.timeoutMs / 1000) });
  if (error instanceof UnauthorizedError) return sourceText("error.backend.mcpSignInNotAccepted");
  if (error instanceof McpServerExit && isPackageDownloadFailure(error.output))
    return sourceText("error.backend.mcpServerDownloadFailed");
  if (error instanceof McpServerExit) return serverExitText(error, config);
  if (config.transport === "stdio" && isConnectionClosed(error)) return sourceText("error.backend.mcpServerExited");
  if (config.transport === "http") {
    const described = describeConnectionFailure(error, config.url);
    if (described) return described;
  }
  if (config.id === GITHUB_CONNECTOR_MCP_SERVER_ID && isGitHubToolServerUnreachable(error))
    return GITHUB_TOOL_SERVER_UNREACHABLE;
  const status = httpStatus(error);
  if (status !== null) return httpStatusMessage(status);
  if (config.transport === "http" && isNetworkFailure(error)) return sourceText("error.backend.mcpServerUnreachable");
  if (config.transport === "http" && error instanceof McpInitializeUnreadable)
    return hasCredentialHeader(config)
      ? sourceText("error.backend.mcpServerKeyNotAccepted")
      : sourceText("error.backend.mcpServerIncompatible");
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("ENOENT")) return sourceText("error.backend.mcpCommandNotFound", { command: config.command });
  return redactMcpSecrets(message, config);
}

function mcpRemoteBridgeUrl(config: McpServerConfig): string | null {
  if (config.transport !== "stdio") return null;
  const words = [basename(config.command), ...config.args];
  const bridge = words.findIndex((word) => /^mcp-remote(@\S*)?$/u.test(word.trim()));
  if (bridge === -1) return null;
  for (const word of words.slice(bridge + 1)) {
    if (!URL.canParse(word.trim())) continue;
    const url = new URL(word.trim());
    if (url.protocol === "http:" || url.protocol === "https:") return `${url.origin}${url.pathname}`;
  }
  return null;
}

const BUN_DOWNLOAD_FAILURE = /error: \w+ downloading (?:package manifest|tarball) /u;
const NPM_DOWNLOAD_FAILURE =
  /npm (?:ERR!|error) (?:code|errno) (?:ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH)\b/u;

function isPackageDownloadFailure(output: string): boolean {
  return BUN_DOWNLOAD_FAILURE.test(output) || NPM_DOWNLOAD_FAILURE.test(output);
}

function isConnectionClosed(error: unknown): boolean {
  return error instanceof McpError && error.code === ErrorCode.ConnectionClosed;
}

const NETWORK_ERROR_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ETIMEDOUT",
  "EHOSTUNREACH",
]);

function causeChain(error: unknown): Error[] {
  const chain: Error[] = [];
  for (let current = error; current instanceof Error && chain.length < 4; current = current.cause) chain.push(current);
  return chain;
}

function systemCode(error: Error): string | null {
  const code = isDynamicRecord(error) ? error.code : undefined;
  return typeof code === "string" ? code : null;
}

export function isNetworkFailure(error: unknown): boolean {
  return causeChain(error).some((current) => {
    const code = systemCode(current);
    if (code !== null && NETWORK_ERROR_CODES.has(code)) return true;
    return current instanceof TypeError && current.message === "fetch failed";
  });
}

export function networkFailureCode(error: unknown): string | null {
  return (
    causeChain(error)
      .map(systemCode)
      .find((code) => code !== null) ?? null
  );
}

export const GITHUB_TOOL_SERVER_NETWORK_FAILURE = "github_network_unreachable";

export const GITHUB_TOOL_SERVER_UNREACHABLE =
  "The computer that runs OpenBot cannot reach the GitHub tool server (api.githubcopilot.com), so the GitHub " +
  "tools cannot run now. This is a different address from github.com and api.github.com, so those can still " +
  "work. Tell the user to check the internet connection of that computer, and to make sure that a VPN, a proxy, " +
  "a firewall or a DNS filter there does not block api.githubcopilot.com. Then try again. Do not try another " +
  "credential.";

function isGitHubToolServerUnreachable(error: unknown): boolean {
  return causeChain(error).some(
    (current) => current instanceof StreamableHTTPError && current.message.includes(GITHUB_TOOL_SERVER_NETWORK_FAILURE),
  );
}

function describeConnectionFailure(error: unknown, url: string): string | null {
  for (const current of causeChain(error)) {
    const code = systemCode(current);
    if (code === "ECONNREFUSED" && URL.canParse(url)) {
      const address = new URL(url);
      if (isLoopback(address.hostname))
        return sourceText("error.backend.mcpLocalServerOff", { address: address.origin });
    }
    if (code === "EACCES" || code === "EPERM") return sourceText("error.backend.mcpServerBlocked");
    if (code !== null && UNTRUSTED_CERTIFICATE_CODES.has(code))
      return sourceText("error.backend.mcpServerCertificateUntrusted");
    if (isProtocolMismatch(current, code)) return sourceText("error.backend.mcpServerIncompatible");
  }
  return null;
}

function isProtocolMismatch(error: Error, code: string | null): boolean {
  if (error instanceof StreamableHTTPError) return error.code === -1 || error.code === 405;
  return error.name === "HTTPParserError" || (code?.startsWith("HPE_") ?? false);
}

const REGISTRATION_REFUSED = sourceText("error.backend.mcpRegistrationRefused");

const REGISTRATION_UNAVAILABLE = sourceText("error.backend.mcpSignInAppNeeded");

function isAccessRefusal(status: number | null): boolean {
  return status === 401 || status === 403;
}

function isRegistrationRefusal(error: unknown, signIn: McpSignIn): boolean {
  if (signIn.registrationUnsupported()) return true;
  const status = signIn.registrationStatus();
  if (isAccessRefusal(status)) return true;
  if (signIn.registrationRedirectRefused()) return true;
  if (!signIn.registrationFailed() && status === null) return false;
  if (
    error instanceof AccessDeniedError ||
    error instanceof UnauthorizedClientError ||
    error instanceof InvalidClientError ||
    error instanceof InvalidClientMetadataError
  )
    return true;
  return isAccessRefusal(httpStatus(error));
}

function httpStatusMessage(status: number): string {
  if (isAccessRefusal(status)) return sourceText("error.backend.mcpServerHttpCredentials", { status });
  if (status === 404 || status === 410) return sourceText("error.backend.mcpServerHttpUrl", { status });
  return `The server answered ${status}.`;
}

function httpStatus(error: unknown): number | null {
  if (!(error instanceof Error)) return null;
  const code = isDynamicRecord(error) ? error.code : undefined;
  if (typeof code === "number" && code >= 100 && code < 600) return code;
  const match = /\b(4\d\d|5\d\d)\b/u.exec(error.message);
  return match ? Number(match[1]) : null;
}
