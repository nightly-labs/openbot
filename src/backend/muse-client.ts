import { EventEmitter } from "node:events";
import { readFile, realpath } from "node:fs/promises";
import { toNamespacedPath } from "node:path";
import {
  type Connection,
  MspError,
  type SendUserTurnOptions,
  type SpawnedMspConnection,
  spawnMspConnection,
} from "@muse-code/sdk";
import { attachmentMimeTypeForName } from "@openbot/contracts/attachment-files";
import { isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, redactText } from "@openbot/logging";
import { Deferred, Effect, Exit, Fiber, Option, Result, Schedule, Schema, Scope } from "effect";
import { ACP_SESSION_PROCESS_START_TIMEOUT_MS } from "./acp-client";
import { shownFailureDetail } from "./acp-flavor";
import { secretElicitationField } from "./agent/prompts";
import { TurnContext } from "./agent/turn-context";
import { USAGE_LIMIT_METHOD } from "./agent/usage-limit-gate";
import {
  type AgentClient,
  type AgentProvider,
  type DiagnosticOrigin,
  MuseSessionInUseError,
  RequestTimeoutError,
} from "./agent-client";
import { type AgentCliInfo, cliPathEnvironment, cliSpawnTarget } from "./cli";
import { runCauseEffect } from "./effect-boundary";
import { type DynamicToolNamespace, LocalMcpBridge, type LocalMcpSession } from "./local-mcp-bridge";
import { findRecursiveMcpTool } from "./mcp-probe";
import {
  acpMcpServers,
  agentMcpServers,
  computerUseParam,
  type McpDropReporter,
  type McpEndpointSource,
  type McpServerDrop,
  type McpServerSource,
  type McpToolRuntimeSource,
  mcpAgentParam,
  type UsableMcpServer,
  usableMcpServers,
} from "./mcp-provider-shapes";
import { isInheritedProfileValue, mcpSecretValues, redactMcpValues } from "./mcp-redaction";
import {
  isShownMuseItem,
  MuseApproval,
  MuseItem,
  MuseModels,
  MusePage,
  MuseSession,
  MuseTaskList,
  MuseTerminal,
  MuseUsage,
  MuseUserInput,
  museThreadItem,
  museUsageLimitResetsAt,
} from "./muse-protocol";
import { PendingServerRequests } from "./pending-server-requests";
import type { SpawnTarget } from "./process-confinement";
import {
  type AppServerNotification,
  type AppServerRequest,
  type DynamicToolResult,
  getArray,
  getString,
  isRecord,
  type RequestId,
  type ResponseDecoder,
  type RpcError,
  type ThreadItem,
} from "./protocol";
import {
  type ProviderClientOperationError,
  providerCall,
  providerFailure,
  providerSync,
  requiredString,
  toProviderClientOperationError,
} from "./provider-client-effects";
import type { ReadProviderHistory } from "./provider-history";
import { createDiagnosticStream } from "./stderr-diagnostics";
import { TimeoutError } from "./with-timeout";

export interface MuseProviderOptions {
  requestTimeoutMs?: number;
  apiKey(): string | null;
  env?: NodeJS.ProcessEnv;
  extraEnv?: () => Record<string, string>;
  confine?(target: SpawnTarget): SpawnTarget;
  mcpServers?: McpServerSource;
  reportMcpDrops?: McpDropReporter;
  mcpToolRuntimes?: McpToolRuntimeSource;
  mcpEndpoint?: McpEndpointSource;
  readAccount?: () => Effect.Effect<
    { authenticated: boolean; email?: string | null; planType?: string | null },
    ProviderClientOperationError
  >;
  profileGeneration?: boolean;
  spawn?: typeof spawnMspConnection;
}

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
  exit: [error: Error];
}
interface MuseTurn {
  id: string;
  compact: boolean;
  items: Map<string, MuseItem>;
  deltaPending: Map<string, string>;
  summaryParts: Map<string, number>;
}
interface MuseThread {
  id: string;
  cwd: string;
  instructions: string;
  instructionsSent: string | null;
  roots: string[];
  mcp: LocalMcpSession;
  turn: MuseTurn | null;
  approvals: Map<string, AbortController>;
  resolvedApprovals: Set<string>;
  replayed: Set<string>;
  backgroundWork: boolean;
}

const logger = createOpenBotLogger("muse-client");
const MUSE_FAILURE_REASON_LIMIT = 500;
const MUSE_WAITING_EVENTS = new Set(["view/gap", "approval/requested", "approval/updated", "userInput/requested"]);
const MUSE_SCHEMA_CHECK_WAIT_MS = 15_000;
const MUSE_SCHEMA_CHECK_LIMIT_MS = 2 * 60_000;
const MUSE_SCHEMA_CHECK_KEEP_MS = 30 * 60_000;
const MUSE_SCHEMA_CHECK_RETRY_MS = 5 * 60_000;
const MUSE_SESSION_IN_USE_RETRIES = 10;
const MUSE_SESSION_IN_USE_RETRY_MS = 1_000;
const MUSE_HOLDER_EXIT_WAIT_MS = 13_000;

interface MuseSessionHolder {
  readonly owner: MuseAgentClient;
  readonly child: MuseAgentClient;
}

const museSessionHolders = new Map<string, MuseSessionHolder>();
const museSessionOpens = new Map<string, Deferred.Deferred<void>>();

const sessionInUse = (failure: ProviderClientOperationError): boolean =>
  failure.cause instanceof MspError && failure.cause.kind === "sessionInUse";

interface SchemaCheck {
  readonly tool: Deferred.Deferred<string | null>;
  readonly answerBy: number;
  until: number;
}

interface SchemaChecks {
  readonly checks: Map<string, SchemaCheck>;
  readonly scope: Scope.Scope;
}

const MUSE_MODEL_UNAVAILABLE = /\bmodel\b.{0,80}\bdoes not exist or you lack access\b/iu;
const MUSE_CREDENTIAL_FAILURE =
  /\b(?:40[123]|unauthori[sz]ed|forbidden|payment required|billing|invalid[ _-]?(?:api[ _-]?)?key|api[ _-]?key)\b/iu;

export class MuseAgentClient extends EventEmitter<ClientEvents> implements AgentClient {
  readonly contextCompaction = "events";
  readonly provider: AgentProvider = "muse";
  readonly turnContext = true;
  readonly imageInput = (): boolean => true;
  readonly #turnContext = new TurnContext();
  readonly #cli: AgentCliInfo;
  readonly #options: MuseProviderOptions;
  readonly #bridge = new LocalMcpBridge();
  readonly #requests = new PendingServerRequests((request) => this.emit("request", request));
  readonly #threads = new Map<string, MuseThread>();
  readonly #children = new Map<string, MuseAgentClient>();
  readonly #opening = new Set<MuseAgentClient>();
  readonly #secrets = new Set<string>();
  readonly #schemaChecks: SchemaChecks;
  readonly #diagnostics = createDiagnosticStream({
    redact: (value) => this.#redact(value),
    emit: (message) => this.emit("diagnostic", message, { duringStop: this.#stopping }),
  });
  readonly #scope = Scope.makeUnsafe();
  #running = false;
  #host: SpawnedMspConnection | null = null;
  #starting: Fiber.Fiber<SpawnedMspConnection, ProviderClientOperationError> | null = null;
  #handshake: ReturnType<typeof spawnMspConnection> | null = null;
  #events: Promise<void> = Promise.resolve();
  #stopping = false;
  #reportedUnknownAuth = false;

  constructor(cli: AgentCliInfo, options: MuseProviderOptions, schemaChecks?: SchemaChecks) {
    super();
    this.#cli = cli;
    this.#options = options;
    this.#schemaChecks = schemaChecks ?? { checks: new Map(), scope: this.#scope };
  }
  get running(): boolean {
    return this.#running;
  }
  start(): void {
    this.#running = true;
  }
  #idle = (): boolean =>
    [...this.#threads.values()].every((thread) => !thread.turn) &&
    [...this.#children.values()].every((child) => child.#idle());
  canReleaseProcess = (): boolean => !this.runsBackgroundWork() && this.#idle();
  #released = (): boolean => this.#stopping || !this.#running;
  #exited(): Promise<void> {
    return (
      this.#handshake?.exited.then(
        () => undefined,
        () => undefined,
      ) ?? Promise.resolve()
    );
  }
  runsBackgroundWork = (): boolean =>
    [...this.#threads.values()].some((thread) => thread.backgroundWork) ||
    [...this.#children.values()].some((child) => child.runsBackgroundWork());
  notify(): void {}
  respond(id: RequestId, result: unknown): void {
    this.#requests.resolve(id, result);
    for (const child of this.#children.values()) child.respond(id, result);
  }
  respondError(id: RequestId, error: RpcError): void {
    this.#requests.reject(id, error);
    for (const child of this.#children.values()) child.respondError(id, error);
  }

  readonly stop = Effect.fn("MuseAgentClient.stop")(function* (
    this: MuseAgentClient,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    this.#stopping = true;
    this.#running = false;
    this.#requests.rejectAll("Muse stopped.");
    for (const child of [...this.#children.values(), ...this.#opening]) yield* child.stop();
    this.#children.clear();
    for (const thread of this.#threads.values()) {
      for (const controller of thread.approvals.values()) controller.abort();
      thread.mcp.close();
    }
    yield* providerCall(() => this.#handshake?.close());
    this.#diagnostics.flush();
    yield* providerCall(() => this.#events);
    yield* Scope.close(this.#scope, Exit.void);
    yield* this.#bridge.close().pipe(toProviderClientOperationError);
    this.#threads.clear();
    this.#host = null;
  });

  readonly releaseThread = Effect.fn("MuseAgentClient.releaseThread")(function* (this: MuseAgentClient, id: string) {
    const child = this.#children.get(id);
    if (child) {
      if (!child.#idle()) return yield* providerFailure(new Error(sourceText("error.provider.museBusy")));
      for (const childThread of child.#threads.values()) child.#showBackgroundWork(childThread, false, true);
      yield* child.stop();
      this.#children.delete(id);
      return;
    }
    const thread = this.#threads.get(id);
    if (!thread) return;
    if (thread.turn) return yield* providerFailure(new Error(sourceText("error.provider.museBusy")));
    yield* this.#read("view/unsubscribe", { sessionId: id });
    this.#showBackgroundWork(thread, false, true);
    thread.mcp.close();
    this.#threads.delete(id);
    this.#turnContext.forget(id);
  });

  readonly request = Effect.fn("MuseAgentClient.request")(function* <T>(
    this: MuseAgentClient,
    method: string,
    params: unknown,
    decoder: ResponseDecoder<T>,
    timeoutMs?: number,
  ): Effect.fn.Return<T, ProviderClientOperationError> {
    if (!this.#running) return yield* providerFailure(new Error(sourceText("error.provider.museStopped")));
    const waitMs = timeoutMs ?? this.#options.requestTimeoutMs ?? 30_000;
    const dispatched = this.#dispatch(method, params, waitMs);
    const response = yield* this.#opensProcess(method, params)
      ? dispatched
      : dispatched.pipe(this.#within(method, waitMs));
    return yield* providerSync(() => decoder(response));
  });

  #opensProcess(method: string, params: unknown): boolean {
    return (
      method === "thread/start" ||
      (method === "thread/resume" && !this.#children.has(getString(params, "threadId") ?? ""))
    );
  }

  #within(method: string, waitMs: number) {
    return Effect.timeoutOrElse({
      duration: waitMs,
      orElse: () => Effect.fail(providerFailure(new RequestTimeoutError("Muse", method))),
    });
  }

  readonly #dispatch = Effect.fn("MuseAgentClient.dispatch")(function* (
    this: MuseAgentClient,
    method: string,
    params: unknown,
    waitMs: number,
  ): Effect.fn.Return<unknown, ProviderClientOperationError> {
    const child = this.#children.get(getString(params, "threadId") ?? "");
    if (child && method !== "thread/resume") return yield* child.#dispatch(method, params, waitMs);
    switch (method) {
      case "initialize":
        yield* this.#ensureHost();
        return {};
      case "account/read": {
        const verified = this.#options.readAccount
          ? yield* this.#options.readAccount().pipe(Effect.option)
          : Option.none();
        if (Option.isNone(verified) && !this.#reportedUnknownAuth) {
          this.#reportedUnknownAuth = true;
          this.emit(
            "diagnostic",
            "Muse authentication is not verified. The first model request will check the configured credentials.",
          );
        }
        const status = Option.getOrElse(verified, () => ({ authenticated: true, email: null, planType: null }));
        return {
          account: status.authenticated
            ? {
                type: Option.isSome(verified) ? "muse" : "muse-unverified",
                email: status.email ?? null,
                planType: status.planType ?? null,
              }
            : null,
          requiresOpenaiAuth: false,
        };
      }
      case "account/rateLimits/read":
        return { rateLimits: null, rateLimitsByLimitId: null };
      case "plugin/list":
        return { marketplaces: [] };
      case "model/list": {
        const catalog = yield* this.#read("model/list", {}).pipe(
          Effect.flatMap((value) => this.#decode(MuseModels, value)),
        );
        if (catalog.providerId !== "meta")
          return yield* providerFailure(new Error(sourceText("error.provider.museUnexpectedProvider")));
        return {
          data: catalog.models
            .filter((row) => row.providerId === "meta")
            .map((row) => ({
              model: row.modelId,
              displayName: row.displayLabel,
              defaultReasoningEffort: row.defaultReasoningEffort ?? "high",
              supportedReasoningEfforts: (Array.isArray(row.variants)
                ? row.variants
                : ["low", "medium", "high", "xhigh", "max"]
              ).map((reasoningEffort) => ({ reasoningEffort })),
            })),
        };
      }
      case "thread/start":
        return yield* this.#openOwnedThread(params, false, waitMs);
      case "thread/resume":
        return child ? yield* child.#openThread(params, true) : yield* this.#resumeOwnedThread(params, waitMs);
      case "thread/read": {
        const id = yield* providerSync(() => requiredString(params, "threadId"));
        const turns: Array<{ id: string; status?: string; items: ThreadItem[] }> = [];
        if (isRecord(params) && params.includeTurns === true)
          yield* this.readHistory({ threadId: id, items: "full" }, (fragment) =>
            Effect.sync(() => {
              turns.unshift({
                id: fragment.turnId,
                ...(fragment.status ? { status: fragment.status } : {}),
                items: fragment.items,
              });
              return true;
            }),
          );
        return { thread: { id, turns } };
      }
      case "turn/start":
        return yield* this.#startTurn(params, false);
      case "thread/compact/start":
        return yield* this.#startTurn(params, true);
      case "turn/interrupt": {
        const thread = yield* this.#thread(params);
        if (thread.turn) yield* this.#command("turn/interrupt", { sessionId: thread.id, turnId: thread.turn.id });
        return {};
      }
      case "turn/steer": {
        const thread = yield* this.#thread(params);
        if (!thread.turn) return yield* providerFailure(new Error(sourceText("error.provider.museNoActiveTurn")));
        yield* this.#command("turn/steer", {
          sessionId: thread.id,
          expectedTurnId: thread.turn.id,
          input: yield* musePrompt(params),
        });
        return { turn: { id: thread.turn.id, status: "inProgress" }, turnId: thread.turn.id };
      }
      default:
        return yield* providerFailure(new Error(sourceText("error.provider.museMethodUnsupported", { method })));
    }
  });

  readonly #decode = <A, I>(schema: Schema.Codec<A, I>, value: unknown) =>
    Schema.decodeUnknownEffect(schema)(value).pipe(
      Effect.mapError((issue) =>
        providerFailure(new Error(sourceText("error.provider.museInvalidProtocol"), { cause: issue })),
      ),
    );

  readonly #ensureHost = Effect.fn("MuseAgentClient.ensureHost")(function* (this: MuseAgentClient) {
    if (this.#options.profileGeneration)
      return yield* providerFailure(new Error(sourceText("error.provider.museProfileUnsupported")));
    if (this.#host) return this.#host;
    if (!this.#starting) this.#starting = yield* Effect.forkDetach(this.#launch());
    const host = yield* Fiber.join(this.#starting);
    if (!host) return yield* providerFailure(new Error(sourceText("error.provider.museNotStarted")));
    return host;
  });

  readonly #launch = Effect.fn("MuseAgentClient.launch")(function* (
    this: MuseAgentClient,
  ): Effect.fn.Return<SpawnedMspConnection, ProviderClientOperationError> {
    const handshake = yield* providerSync(() => {
      const base = cliSpawnTarget(
        this.#cli.executable,
        this.#options.profileGeneration
          ? ["serve", "--disable-shell", "--disable-write", "-c", "hooks={}", "-c", "managed_hooks_path=null"]
          : ["serve", "--trust-workspace", "--disable-sandbox"],
      );
      const target = this.#options.confine?.(base) ?? base;
      if (target.windowsVerbatimArguments) throw new Error(sourceText("error.provider.museNativeWindows"));
      const environment: NodeJS.ProcessEnv = {
        ...(this.#options.env ?? process.env),
        ...cliPathEnvironment(this.#cli),
        ...this.#options.extraEnv?.(),
        MUSE_NO_AUTO_UPDATE: "1",
      };
      for (const key of Object.keys(environment)) if (key.toUpperCase() === "META_API_KEY") delete environment[key];
      const apiKey = this.#options.apiKey();
      if (apiKey) {
        environment.META_API_KEY = apiKey;
        this.#secrets.add(apiKey);
      }
      return (this.#options.spawn ?? spawnMspConnection)({
        command: target.command,
        args: target.args,
        env: environment,
        shutdownTimeoutMs: 10_000,
        onStderr: (chunk) => this.#diagnostics.push(chunk),
      });
    });
    this.#handshake = handshake;
    return yield* this.#connect(handshake).pipe(
      Effect.catch((error) =>
        providerCall(() => handshake.close()).pipe(
          Effect.andThen(
            Effect.sync(() => {
              this.#starting = null;
            }),
          ),
          Effect.andThen(Effect.fail(error)),
        ),
      ),
    );
  });

  readonly #connect = Effect.fn("MuseAgentClient.connect")(function* (
    this: MuseAgentClient,
    handshake: ReturnType<typeof spawnMspConnection>,
  ): Effect.fn.Return<SpawnedMspConnection, ProviderClientOperationError> {
    const host = yield* providerCall(() =>
      handshake.initialize({
        clientInfo: { name: "openbot", version: "1" },
        capabilities: { requestedCapabilities: ["sessionMcp"] },
      }),
    ).pipe(
      Effect.timeoutOrElse({
        duration: ACP_SESSION_PROCESS_START_TIMEOUT_MS,
        orElse: () =>
          Effect.fail(
            providerFailure(
              new TimeoutError(
                sourceText("error.provider.acpStartTimedOut", {
                  provider: "Muse",
                  seconds: String(ACP_SESSION_PROCESS_START_TIMEOUT_MS / 1_000),
                }),
              ),
            ),
          ),
      }),
    );
    if (this.#stopping) return yield* providerFailure(new Error(sourceText("error.provider.museStartStopped")));
    if (host.initializeResult.schema.version !== 1)
      return yield* providerFailure(new Error(sourceText("error.provider.museProtocolVersion")));
    if (host.initializeResult.sessionDurability === "ephemeral")
      return yield* providerFailure(new Error(sourceText("error.provider.museHistoryRequired")));
    return yield* providerSync(() => {
      this.#host = host;
      host.connection.onServerRequest(async (request) => {
        if (request.method === "approval/request" || request.method === "userInput/request") return {};
        throw new Error(sourceText("error.provider.museRequestUnsupported"));
      });
      host.connection.onNotification((notification) => {
        this.#events = this.#events
          .then(() =>
            this.#stopping || (!this.#running && !notification.method.startsWith("item/"))
              ? undefined
              : runCauseEffect(this.#notification(notification.method, notification.params)),
          )
          .catch((error) => this.#notificationFailed(notification.method, notification.params, error));
      });
      host.connection.onProtocolError(() => this.#fail(new Error("Muse protocol failed.")));
      void host.connection.closed.then(() => {
        if (!this.#stopping) this.#fail(new Error("Muse connection closed."));
      });
      return host;
    });
  });

  #redactionValues(): string[] {
    const key = this.#options.apiKey();
    if (key) this.#secrets.add(key);
    const secrets = [...this.#secrets, ...mcpSecretValues(this.#options.mcpServers?.() ?? [])];
    return secrets
      .flatMap((secret) => [secret, JSON.stringify(secret).slice(1, -1)])
      .filter((secret) => secret.length >= 4);
  }

  #redact(value: string): string {
    return redactMcpValues(redactText(value), this.#redactionValues());
  }
  #turnFailureText(message: string, unexplained: boolean): string {
    if (MUSE_MODEL_UNAVAILABLE.test(message))
      return sourceText("error.provider.museModelUnavailable", { detail: shownFailureDetail(message) });
    if (this.#options.apiKey() && (unexplained || MUSE_CREDENTIAL_FAILURE.test(message)))
      return sourceText("error.provider.museSavedKeyFailed", { detail: message });
    return message;
  }
  #failureReason(error: unknown): string {
    const parts: string[] = [];
    for (let current = error; current !== undefined && parts.length < 3; ) {
      parts.push(current instanceof Error ? current.message : String(current));
      current = current instanceof Error ? current.cause : undefined;
    }
    return this.#redact(parts.join(": ").replace(/, got .*$/gmu, "")).slice(0, MUSE_FAILURE_REASON_LIMIT);
  }
  #fail(error: unknown): void {
    if (!this.#running) return;
    this.#running = false;
    logger.warn("The Muse connection failed.", { reason: this.#failureReason(error) });
    this.#requests.rejectAll("Muse connection failed.");
    this.emit("exit", new Error(sourceText("error.provider.museConnectionFailed")));
  }
  #notificationFailed(method: string, params: unknown, error: unknown): void {
    if (this.#stopping || !this.#running) return;
    logger.warn("OpenBot could not handle a Muse event.", { method, reason: this.#failureReason(error) });
    if (MUSE_WAITING_EVENTS.has(method)) this.#fail(error);
    else if (method === "turn/completed") this.#endFailedTurn(params, false);
    else if (method.startsWith("item/")) this.#endFailedTurn(params, true);
  }
  #endFailedTurn(params: unknown, compactOnly: boolean): void {
    const id = getString(params, "sessionId");
    const thread = id ? this.#threads.get(id) : undefined;
    const turnId = getString(params, "turnId");
    if (thread?.turn && (!compactOnly || thread.turn.compact) && (!turnId || turnId === thread.turn.id))
      this.#endTurn(thread, sourceText("error.provider.museTurnFailed"));
  }
  #endTurn(thread: MuseThread, message: string): void {
    const turn = thread.turn;
    if (!turn) return;
    if (!turn.compact)
      this.#emit("error", { threadId: thread.id, turnId: turn.id, error: { message }, willRetry: false });
    this.#finish(thread, "failed");
  }
  #childLost(child: MuseAgentClient): void {
    const id = [...this.#children].find(([, owned]) => owned === child)?.[0];
    if (id === undefined || this.#stopping) return;
    this.#children.delete(id);
    void child.#events.then(() => {
      if (this.#stopping) return;
      for (const thread of child.#threads.values())
        child.#endTurn(thread, sourceText("error.provider.museChatStopped"));
      this.#emit("thread/archived", { threadId: id });
      Effect.runFork(child.stop().pipe(Effect.ignore, Effect.forkIn(this.#scope)));
    });
  }
  readonly #read = Effect.fn("MuseAgentClient.read")(function* (
    this: MuseAgentClient,
    method: string,
    params: Parameters<Connection["command"]>[1],
  ) {
    const host = yield* this.#ensureHost();
    return yield* providerCall(() => host.connection.request(method, params)).pipe(
      this.#within(method, this.#options.requestTimeoutMs ?? 30_000),
    );
  });
  readonly #command = Effect.fn("MuseAgentClient.command")(function* (
    this: MuseAgentClient,
    method: string,
    params: Parameters<Connection["command"]>[1],
    commandId?: string,
  ) {
    const host = yield* this.#ensureHost();
    return yield* providerCall(() =>
      host.connection.command(method, params, { maxAttempts: 1, ...(commandId ? { commandId } : {}) }),
    );
  });
  readonly #thread = Effect.fn("MuseAgentClient.thread")(function* (this: MuseAgentClient, params: unknown) {
    const id = yield* providerSync(() => requiredString(params, "threadId"));
    const thread = this.#threads.get(id);
    if (!thread) return yield* providerFailure(new Error(sourceText("error.provider.museUnknownSession")));
    return thread;
  });

  readonly #openThread = Effect.fn("MuseAgentClient.openThread")(function* (
    this: MuseAgentClient,
    params: unknown,
    resume: boolean,
  ): Effect.fn.Return<{ thread: { id: string } }, ProviderClientOperationError> {
    const host = yield* this.#ensureHost();
    const id = resume ? yield* providerSync(() => requiredString(params, "threadId")) : host.connection.mintCommandId();
    const held = this.#threads.get(id);
    if (held) {
      held.instructions = getString(params, "developerInstructions") ?? held.instructions;
      this.#turnContext.set(id, params, true);
      return { thread: { id } };
    }
    const cwd = yield* providerSync(() => requiredString(params, "cwd"));
    const tools = this.#options.profileGeneration ? [] : getArray(params, "dynamicTools").filter(isNamespace);
    const bridge = yield* this.#bridge
      .createSession(
        id,
        tools,
        () => this.#threads.get(id)?.turn?.id ?? null,
        (call, signal, detachAfterMs) =>
          this.#requests
            .call("item/tool/call", call, signal, detachAfterMs)
            .pipe(
              Effect.flatMap((value) =>
                isToolResult(value)
                  ? Effect.succeed(value)
                  : Effect.fail(providerFailure(new Error(sourceText("error.provider.museInvalidToolResult")))),
              ),
            ),
      )
      .pipe(toProviderClientOperationError);
    const setup = Effect.gen({ self: this }, function* () {
      const resolved = yield* usableMcpServers(
        agentMcpServers(
          this.#options.profileGeneration ? [] : (this.#options.mcpServers?.(mcpAgentParam(params)) ?? []),
          computerUseParam(params),
        ),
        this.#options.mcpToolRuntimes?.(),
        this.#options.mcpEndpoint,
        mcpAgentParam(params),
      ).pipe(toProviderClientOperationError);
      for (const secret of mcpSecretValues(resolved.map((server) => server.config))) this.#secrets.add(secret);
      const refused = new Set(acpMcpServers(resolved).dropped.map((drop) => drop.name));
      const unsupported = yield* this.#unsupportedSchemaDrops(
        resolved.filter((server) => !refused.has(server.config.name)),
      );
      const handoff = acpMcpServers(resolved.filter((server) => !unsupported.has(server.config.id)));
      for (const server of [...handoff.servers, ...bridge.servers]) {
        for (const entry of "headers" in server ? server.headers : server.env) {
          if (!isInheritedProfileValue(entry.name, entry.value)) this.#secrets.add(entry.value);
        }
      }
      this.#options.reportMcpDrops?.(this.provider, [...handoff.dropped, ...unsupported.values()]);
      const mcpServers = Object.fromEntries(
        [
          ...handoff.servers.map((server) => ({ server, mode: "optional" })),
          ...bridge.servers.map((server) => ({ server, mode: "required" })),
        ].map(({ server, mode }) => [
          server.name,
          "url" in server
            ? {
                transport: "streamableHttp",
                mode,
                url: server.url,
                headers: Object.fromEntries(server.headers.map((header) => [header.name, header.value])),
              }
            : {
                transport: "stdio",
                mode,
                command: server.command,
                args: server.args,
                env: Object.fromEntries(server.env.map((entry) => [entry.name, entry.value])),
              },
        ]),
      );
      if (Object.keys(mcpServers).length && !host.initializeResult.grantedCapabilities.includes("sessionMcp"))
        return yield* providerFailure(new Error(sourceText("error.provider.museMcpRequired")));
      const thread: MuseThread = {
        id,
        cwd,
        instructions: getString(params, "developerInstructions") ?? "",
        instructionsSent: null,
        roots: getArray(params, "runtimeWorkspaceRoots").filter(isString),
        mcp: bridge,
        turn: null,
        approvals: new Map(),
        resolvedApprovals: new Set(),
        replayed: new Set(),
        backgroundWork: false,
      };
      this.#threads.set(id, thread);
      const model = getString(params, "model");
      const open = this.#command(resume ? "session/resume" : "session/start", {
        sessionId: id,
        config: { mcpServers },
        ...(resume
          ? { excludeItems: true }
          : {
              workspaceRoot: cwd,
              providerId: "meta",
              approvalMode: "promptUnmatched",
              ...(model && model !== "default" ? { modelId: model } : {}),
            }),
      });
      const response = yield* (
        resume
          ? open.pipe(
              Effect.retry({
                times: MUSE_SESSION_IN_USE_RETRIES,
                while: sessionInUse,
                schedule: Schedule.spaced(MUSE_SESSION_IN_USE_RETRY_MS),
              }),
              Effect.mapError((failure) =>
                sessionInUse(failure) ? providerFailure(new MuseSessionInUseError()) : failure,
              ),
            )
          : open
      ).pipe(Effect.flatMap((value) => this.#decode(MuseSession, value)));
      if (response.session.sessionId !== id)
        return yield* providerFailure(new Error(sourceText("error.provider.museSessionMismatch")));
      this.#turnContext.set(id, params, resume);
      if (resume) yield* this.#checkBackgroundWork(thread);
      return { thread: { id } };
    });
    return yield* setup.pipe(
      Effect.onError(() =>
        Effect.sync(() => {
          bridge.close();
          this.#threads.delete(id);
        }),
      ),
    );
  });

  readonly #unsupportedSchemaDrops = Effect.fn("MuseAgentClient.unsupportedSchemaDrops")(function* (
    this: MuseAgentClient,
    servers: readonly UsableMcpServer[],
  ) {
    const found = yield* Effect.forEach(servers, (server) => this.#recursiveTool(server), { concurrency: "unbounded" });
    const drops = new Map<string, McpServerDrop>();
    servers.forEach((server, index) => {
      const tool = found[index];
      const { id, name } = server.config;
      if (tool === undefined) drops.set(id, { name, reason: "schema_check_pending", detail: "" });
      else if (tool) drops.set(id, { name, reason: "unsupported_schema", detail: tool });
    });
    return drops;
  });

  readonly #recursiveTool = Effect.fn("MuseAgentClient.recursiveTool")(function* (
    this: MuseAgentClient,
    server: UsableMcpServer,
  ) {
    if (server.error !== undefined) return null;
    const key = JSON.stringify([server.config, server.command, server.args, server.url]);
    const { checks, scope } = this.#schemaChecks;
    const known = checks.get(key);
    const check =
      known && known.until > Date.now()
        ? known
        : {
            tool: Deferred.makeUnsafe<string | null>(),
            answerBy: Date.now() + MUSE_SCHEMA_CHECK_WAIT_MS,
            until: Infinity,
          };
    if (check !== known) {
      checks.set(key, check);
      yield* Effect.forkIn(
        findRecursiveMcpTool(server, MUSE_SCHEMA_CHECK_LIMIT_MS).pipe(
          Effect.onExit((done) => {
            if (Exit.hasInterrupts(done)) {
              if (checks.get(key) === check) checks.delete(key);
              return Deferred.interrupt(check.tool);
            }
            const found = Exit.isSuccess(done) ? done.value : undefined;
            check.until = Date.now() + (found === undefined ? MUSE_SCHEMA_CHECK_RETRY_MS : MUSE_SCHEMA_CHECK_KEEP_MS);
            return Deferred.succeed(check.tool, found ?? null);
          }),
        ),
        scope,
        { startImmediately: true },
      );
    }
    if (Deferred.isDoneUnsafe(check.tool)) return yield* Deferred.await(check.tool);
    const wait = check.answerBy - Date.now();
    if (wait <= 0) return undefined;
    return Option.getOrUndefined(yield* Deferred.await(check.tool).pipe(Effect.timeoutOption(wait)));
  });

  readonly #resumeOwnedThread = Effect.fn("MuseAgentClient.resumeOwnedThread")(function* (
    this: MuseAgentClient,
    params: unknown,
    waitMs: number,
  ) {
    const id = yield* providerSync(() => requiredString(params, "threadId"));
    const gate = Deferred.makeUnsafe<void>();
    const claim = Effect.sync(() => {
      const earlier = museSessionOpens.get(id);
      if (!earlier) museSessionOpens.set(id, gate);
      return earlier;
    });
    const release = Effect.suspend(() => {
      if (museSessionOpens.get(id) === gate) museSessionOpens.delete(id);
      return Deferred.succeed(gate, undefined);
    });
    const open = Effect.suspend(() => {
      const opened = this.#children.get(id);
      return opened
        ? opened.#openThread(params, true)
        : this.#awaitHolderExit(id).pipe(Effect.andThen(this.#openOwnedThread(params, true, waitMs)));
    });
    return yield* Effect.uninterruptibleMask((restore) =>
      Effect.gen(function* () {
        for (let earlier = yield* claim; earlier; earlier = yield* claim) yield* restore(Deferred.await(earlier));
        return yield* restore(open).pipe(Effect.ensuring(release));
      }),
    );
  });

  readonly #awaitHolderExit = Effect.fn("MuseAgentClient.awaitHolderExit")(function* (
    this: MuseAgentClient,
    id: string,
  ) {
    const holder = museSessionHolders.get(id);
    if (!holder || !(holder.owner.#released() || holder.child.#released())) return;
    yield* Effect.promise(() => holder.child.#exited()).pipe(Effect.timeoutOption(MUSE_HOLDER_EXIT_WAIT_MS));
  });

  readonly #openOwnedThread = Effect.fn("MuseAgentClient.openOwnedThread")(function* (
    this: MuseAgentClient,
    params: unknown,
    resume: boolean,
    waitMs: number,
  ) {
    const child = new MuseAgentClient(this.#cli, this.#options, this.#schemaChecks);
    child.on("notification", (event) => this.emit("notification", event));
    child.on("request", (event) => this.emit("request", event));
    child.on("diagnostic", (message, origin) => this.emit("diagnostic", message, origin));
    child.once("exit", () => this.#childLost(child));
    child.start();
    this.#opening.add(child);
    const response = yield* child.#ensureHost().pipe(
      Effect.andThen(
        child.#openThread(params, resume).pipe(this.#within(resume ? "thread/resume" : "thread/start", waitMs)),
      ),
      Effect.flatMap((opened) =>
        this.#stopping || !child.#running
          ? Effect.fail(providerFailure(new Error(sourceText("error.provider.museStopped"))))
          : Effect.succeed(opened),
      ),
      Effect.onError(() => child.stop().pipe(Effect.ignore)),
      Effect.ensuring(Effect.sync(() => this.#opening.delete(child))),
    );
    const id = response.thread.id;
    const holder = { owner: this, child };
    this.#children.set(id, child);
    museSessionHolders.set(id, holder);
    void child.#exited().then(() => {
      if (museSessionHolders.get(id) === holder) museSessionHolders.delete(id);
    });
    return response;
  });

  readonly #startTurn = Effect.fn("MuseAgentClient.startTurn")(function* (
    this: MuseAgentClient,
    params: unknown,
    compact: boolean,
  ) {
    const thread = yield* this.#thread(params);
    if (thread.turn) return yield* providerFailure(new Error(sourceText("error.provider.museBusy")));
    const host = yield* this.#ensureHost();
    const model = getString(params, "model");
    if (model && model !== "default")
      yield* this.#command("session/setModel", { sessionId: thread.id, model: { modelId: model, providerId: "meta" } });
    const input = compact ? [] : yield* musePrompt(params);
    const sendInstructions = !compact && thread.instructions && thread.instructionsSent !== thread.instructions;
    if (sendInstructions) this.#turnContext.resend(thread.id);
    const first = input[0];
    const command = first?.type === "text" && first.text?.startsWith("/") === true;
    this.#turnContext.noteStop(thread.id, params);
    if (!compact)
      input.unshift(...this.#turnContext.take(thread.id, command).map((text) => ({ type: "text" as const, text })));
    if (sendInstructions) {
      input.unshift({ type: "text", text: thread.instructions });
      thread.instructionsSent = thread.instructions;
    }
    const workspaceRoots = compact ? [] : yield* museWorkspaceRoots([thread.cwd, ...thread.roots]);
    const id = host.connection.mintCommandId();
    thread.turn = { id, compact, items: new Map(), deltaPending: new Map(), summaryParts: new Map() };
    this.#emit("turn/started", { threadId: thread.id, turn: { id, status: "inProgress" } });
    const effort = getString(params, "effort");
    const result = yield* this.#command(
      compact ? "session/compact" : "turn/start",
      {
        sessionId: thread.id,
        ...(compact
          ? {}
          : {
              input,
              workspaceRoots,
              ifBusy: "queue",
              ...(effort ? { reasoningEffort: effort } : {}),
            }),
      },
      id,
    ).pipe(
      Effect.onError(() =>
        Effect.sync(() => {
          if (thread.turn?.id === id) this.#finish(thread, "failed");
        }),
      ),
    );
    if (compact) {
      if (getString(result, "status") !== "accepted") {
        this.#finish(thread, "failed");
        return yield* providerFailure(new Error(sourceText("error.provider.museCompactRejected")));
      }
    } else if (getString(result, "turnId") !== id) {
      this.#fail(new Error(sourceText("error.provider.museTurnMismatch")));
      return yield* providerFailure(new Error(sourceText("error.provider.museTurnMismatch")));
    }
    return { turn: { id, status: "inProgress" } };
  });

  #publicItem(item: MuseItem, turn?: MuseTurn): ThreadItem {
    const redact = (text: string, field: string): string => {
      if (!turn || item.status !== "inProgress") return this.#redact(text);
      turn.deltaPending.delete(`${item.itemId}:${field}`);
      return this.#streamDelta(turn, item.itemId, field, text);
    };
    return museThreadItem({
      ...item,
      tool: this.#redact(item.tool ?? item.kind),
      ...(item.text !== undefined ? { text: redact(item.text, "text") } : {}),
      ...(item.summary !== undefined
        ? { summary: item.summary.map((text, index) => redact(text, `summary.${index}`)) }
        : {}),
      ...(item.args !== undefined ? { args: redact(item.args, "args") } : {}),
      ...(item.visibleOutput !== undefined ? { visibleOutput: redact(item.visibleOutput, "output") } : {}),
      ...(item.commandText !== undefined ? { commandText: redact(item.commandText, "commandText") } : {}),
      ...(item.failureReason !== undefined ? { failureReason: redact(item.failureReason, "failureReason") } : {}),
    });
  }

  #streamDelta(turn: MuseTurn, itemId: string, field: string, delta: string): string {
    const key = `${itemId}:${field}`;
    const text = this.#redact((turn.deltaPending.get(key) ?? "") + delta);
    let held = 0;
    for (const secret of this.#redactionValues()) {
      for (let length = Math.min(secret.length - 1, text.length); length > held; length--) {
        if (secret.startsWith(text.slice(-length))) {
          held = length;
          break;
        }
      }
    }
    if (held) turn.deltaPending.set(key, text.slice(-held));
    else turn.deltaPending.delete(key);
    return text.slice(0, text.length - held);
  }

  #startSummaryPart(thread: MuseThread, turn: MuseTurn, itemId: string, field: string): void {
    const part = Number(/^summary\.(\d+)$/u.exec(field)?.[1] ?? 0);
    const streaming = turn.summaryParts.get(itemId);
    turn.summaryParts.set(itemId, part);
    if (streaming === undefined || streaming === part) return;
    this.#emit("item/reasoning/summaryPartAdded", { threadId: thread.id, turnId: turn.id, itemId, summaryIndex: part });
  }

  #emit(method: string, params: unknown): void {
    this.emit("notification", { method, params });
  }
  #publish(thread: MuseThread, item: MuseItem): void {
    const turn = thread.turn;
    if (!turn || !isShownMuseItem(item) || (item.turnId && item.turnId !== turn.id && !turn.compact)) return;
    const old = turn.items.get(item.itemId);
    if (old && old.revision >= item.revision) return;
    turn.items.set(item.itemId, item);
    if (item.status !== "inProgress") {
      for (const key of turn.deltaPending.keys()) if (key.startsWith(`${item.itemId}:`)) turn.deltaPending.delete(key);
    }
    this.#emit(item.status === "inProgress" ? "item/started" : "item/completed", {
      threadId: thread.id,
      turnId: turn.id,
      item: this.#publicItem(item, turn),
    });
  }
  #showBackgroundWork(thread: MuseThread, running: boolean, closed = false): void {
    if (thread.backgroundWork === running || this.#threads.get(thread.id) !== thread) return;
    thread.backgroundWork = running;
    this.#emit("openbot/background-work", { threadId: thread.id, running, ...(closed ? { closed } : {}) });
  }
  readonly #checkBackgroundWork = Effect.fn("MuseAgentClient.checkBackgroundWork")(function* (
    this: MuseAgentClient,
    thread: MuseThread,
  ) {
    const listed = yield* Effect.result(
      this.#read("task/list", { sessionId: thread.id }).pipe(
        Effect.flatMap((value) => this.#decode(MuseTaskList, value)),
      ),
    );
    if (Result.isFailure(listed)) return;
    this.#showBackgroundWork(
      thread,
      listed.success.tasks.some(
        (task) =>
          (task.kind === "tool" || task.kind.startsWith("tool.")) &&
          (task.executionMode ?? "background") === "background",
      ),
    );
  });
  #finish(thread: MuseThread, status: string): void {
    const turn = thread.turn;
    if (!turn) return;
    thread.turn = null;
    if (status === "failed" && !turn.compact) {
      thread.instructionsSent = null;
      this.#turnContext.resend(thread.id);
    }
    for (const controller of thread.approvals.values()) controller.abort();
    thread.approvals.clear();
    this.#emit("turn/completed", { threadId: thread.id, turn: { id: turn.id, status } });
  }

  readonly #notification = Effect.fn("MuseAgentClient.notification")(function* (
    this: MuseAgentClient,
    method: string,
    params: unknown,
    replay = false,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    const id = getString(params, "sessionId");
    const thread = id ? this.#threads.get(id) : undefined;
    if (!thread) return;
    const cursor = getString(params, "viewCursor");
    if (!replay && cursor && thread.replayed.delete(cursor)) return;
    if (method === "view/gap") {
      let after = yield* providerSync(() => requiredString(params, "after"));
      const next = yield* providerSync(() => requiredString(params, "next"));
      const visited = new Set<string>();
      while (!visited.has(after)) {
        visited.add(after);
        const page = yield* this.#read("view/page", {
          sessionId: thread.id,
          cursor: after,
          direction: "forward",
          limit: 100,
        }).pipe(Effect.flatMap((value) => this.#decode(MusePage, value)));
        for (const event of page.events) {
          const eventCursor = getString(event.params, "viewCursor");
          if (eventCursor === next) return;
          if (getString(event.params, "sessionId") !== thread.id)
            return yield* providerFailure(new Error(sourceText("error.provider.museHistoryMismatch")));
          yield* this.#notification(event.method, event.params, true);
          if (eventCursor) thread.replayed.add(eventCursor);
        }
        if (!page.nextCursor) return yield* providerFailure(new Error(sourceText("error.provider.museRecoveryFailed")));
        after = page.nextCursor;
      }
      return yield* providerFailure(new Error(sourceText("error.provider.museHistoryStalled")));
    }
    if (method === "approval/requested" || method === "approval/updated") {
      const approval = yield* this.#decode(MuseApproval, params);
      const key = `${approval.approvalId}:${approval.currentRequirementId.sourceIndex}`;
      if (thread.approvals.has(key) || thread.resolvedApprovals.has(approval.approvalId)) return;
      for (const [previous, controller] of thread.approvals) {
        if (previous.startsWith(`${approval.approvalId}:`)) {
          controller.abort();
          thread.approvals.delete(previous);
        }
      }
      const controller = new AbortController();
      thread.approvals.set(key, controller);
      yield* Effect.forkIn(
        this.#approve(thread, approval, controller.signal).pipe(
          Effect.catch(() =>
            Effect.sync(() => {
              if (!controller.signal.aborted) this.#fail(new Error("Muse approval failed."));
            }),
          ),
        ),
        this.#scope,
        { startImmediately: true },
      );
      return;
    }
    if (method === "approval/resolved") {
      const approvalId = getString(params, "approvalId");
      if (approvalId) thread.resolvedApprovals.add(approvalId);
      for (const [key, controller] of thread.approvals)
        if (key.startsWith(`${approvalId}:`)) {
          controller.abort();
          thread.approvals.delete(key);
        }
      return;
    }
    if (method === "userInput/requested") {
      const input = yield* this.#decode(MuseUserInput, params);
      const key = `input:${input.userInputId}`;
      if (thread.approvals.has(key)) return;
      const controller = new AbortController();
      thread.approvals.set(key, controller);
      yield* Effect.forkIn(
        this.#answer(thread, input, controller.signal).pipe(
          Effect.catch(() =>
            Effect.sync(() => {
              if (!controller.signal.aborted) this.#fail(new Error("Muse user input failed."));
            }),
          ),
        ),
        this.#scope,
        { startImmediately: true },
      );
      return;
    }
    if (method === "userInput/settled") {
      const key = `input:${getString(params, "userInputId")}`;
      thread.approvals.get(key)?.abort();
      thread.approvals.delete(key);
      return;
    }
    if (method === "item/started" || method === "item/updated" || method === "item/completed") {
      const event = yield* this.#decode(Schema.Struct({ item: MuseItem }), params);
      this.#publish(thread, event.item);
      if (
        event.item.background === true ||
        event.item.kind === "backgroundTerminalCompletion" ||
        (thread.backgroundWork && event.item.status !== "inProgress")
      )
        yield* this.#checkBackgroundWork(thread);
      if (event.item.kind === "compaction" && event.item.status === "completed") {
        thread.instructionsSent = null;
        this.#turnContext.noteCompaction(thread.id);
      }
      if (thread.turn?.compact && event.item.kind === "compaction" && event.item.status !== "inProgress")
        this.#finish(
          thread,
          event.item.status === "completed" && event.item.outcome !== "noop" ? "completed" : "failed",
        );
      return;
    }
    if (method === "item/delta" && thread.turn) {
      const itemId = getString(params, "itemId");
      const delta = getString(params, "delta");
      const item = itemId ? thread.turn.items.get(itemId) : undefined;
      if (!item || delta === null) return;
      const field = getString(params, "field") ?? "text";
      if (item.kind === "reasoning") this.#startSummaryPart(thread, thread.turn, item.itemId, field);
      const event =
        item.kind === "agentMessage" && field === "text"
          ? "item/agentMessage/delta"
          : item.kind === "reasoning"
            ? "item/reasoning/summaryTextDelta"
            : "item/commandExecution/outputDelta";
      const safeDelta = this.#streamDelta(
        thread.turn,
        item.itemId,
        field === "visibleOutput" ? "output" : field,
        delta,
      );
      if (safeDelta)
        this.#emit(event, { threadId: thread.id, turnId: thread.turn.id, itemId, delta: safeDelta, summaryIndex: 0 });
      return;
    }
    if (method === "session/tokenUsage") {
      const usage = yield* this.#decode(MuseUsage, params);
      this.#emit("openbot/usage", {
        threadId: thread.id,
        turnId: usage.turnId,
        usage: {
          inputTokens: usage.cumulative.promptTokens,
          outputTokens: usage.cumulative.outputTokens,
          cachedReadTokens: usage.cumulative.cacheReadTokens ?? 0,
          cachedWriteTokens: usage.cumulative.cacheWriteTokens ?? 0,
        },
      });
      return;
    }
    if (method === "turn/completed" && thread.turn && !thread.turn.compact) {
      const terminal = yield* this.#decode(MuseTerminal, params);
      if (terminal.turnId !== thread.turn.id) return;
      const history = yield* this.#history(thread.id);
      for (const item of history) this.#publish(thread, item);
      yield* this.#checkBackgroundWork(thread);
      if (terminal.terminal === "failed") {
        const resetsAt = terminal.error ? museUsageLimitResetsAt(terminal.error, Date.now()) : undefined;
        if (resetsAt !== undefined)
          this.#emit(USAGE_LIMIT_METHOD, { threadId: thread.id, turnId: terminal.turnId, resetsAt });
        const message = this.#redact(
          terminal.error?.message ?? terminal.reason ?? sourceText("error.provider.museTurnFailed"),
        );
        this.#emit("error", {
          threadId: thread.id,
          turnId: terminal.turnId,
          error: { message: this.#turnFailureText(message, !terminal.error && !terminal.reason) },
          willRetry: false,
        });
      }
      this.#finish(
        thread,
        terminal.terminal === "completed" ? "completed" : terminal.terminal === "cancelled" ? "interrupted" : "failed",
      );
    }
  });

  readonly #approve = Effect.fn("MuseAgentClient.approve")(function* (
    this: MuseAgentClient,
    thread: MuseThread,
    approval: typeof MuseApproval.Type,
    signal: AbortSignal,
  ) {
    const response = this.#options.profileGeneration
      ? { decision: "decline" }
      : yield* this.#requests.call(
          "item/commandExecution/requestApproval",
          {
            threadId: thread.id,
            turnId: thread.turn?.id,
            command: approval.subject.command ?? null,
            reason: approval.subject.path ?? approval.subject.kind,
          },
          signal,
        );
    const accept = getString(response, "decision") === "accept" || getString(response, "decision") === "approved";
    const choices = approval.availableChoices;
    const choice = accept
      ? choices.find((candidate) => candidate.decision === "approved" && candidate.scope === "once")
      : (choices.find((candidate) => candidate.decision === "denied") ??
        choices.find((candidate) => candidate.decision === "abort"));
    if (!choice) return yield* providerFailure(new Error(sourceText("error.provider.museApprovalUnavailable")));
    yield* this.#command("approval/decide", {
      sessionId: thread.id,
      approvalId: approval.approvalId,
      requirementId: approval.currentRequirementId,
      choiceId: choice.choiceId,
    });
  });

  readonly #answer = Effect.fn("MuseAgentClient.answer")(function* (
    this: MuseAgentClient,
    thread: MuseThread,
    input: typeof MuseUserInput.Type,
    signal: AbortSignal,
  ) {
    const result = yield* this.#requests.call(
      "item/tool/requestUserInput",
      {
        threadId: thread.id,
        turnId: thread.turn?.id,
        questions: input.questions.map((question) => ({
          ...question,
          isOther: true,
          isSecret: secretElicitationField(`${question.id} ${question.header} ${question.question}`, undefined),
        })),
      },
      signal,
    );
    const raw = isRecord(result) && isRecord(result.answers) ? result.answers : {};
    const answers = input.questions.map((question) => {
      const values = getArray(raw[question.id], "answers").filter(isString);
      const selected = values.filter((value) => question.options.some((option) => option.label === value));
      const freeText = values.filter((value) => !selected.includes(value)).join("\n");
      return {
        questionId: question.id,
        ...(selected.length
          ? question.selection.mode === "single"
            ? { selectedLabel: selected[0] }
            : { selectedLabels: selected }
          : {}),
        ...(freeText ? (selected.length ? { note: freeText } : { freeText }) : {}),
      };
    });
    yield* this.#command("userInput/answer", { sessionId: thread.id, userInputId: input.userInputId, answers });
  });

  readonly #history = Effect.fn("MuseAgentClient.history")(function* (
    this: MuseAgentClient,
    id: string,
    terminals?: Map<string, string>,
  ): Effect.fn.Return<readonly MuseItem[], ProviderClientOperationError> {
    const result = yield* this.#read("session/read", { sessionId: id, excludeItems: false }).pipe(
      Effect.flatMap((value) => this.#decode(MuseSession, value)),
    );
    if (result.session.sessionId !== id)
      return yield* providerFailure(new Error(sourceText("error.provider.museHistoryOwner")));
    const history = result.history;
    if (!history) return yield* providerFailure(new Error(sourceText("error.provider.museHistoryMissing")));
    if (!terminals && history.items) return history.items;
    if (!terminals && history.snapshot?.schemaVersion === 1 && history.mode === "snapshot")
      return history.snapshot.state.items;
    const items = new Map<string, MuseItem>();
    const cursors = new Set<string>();
    let cursor: string | null = null;
    do {
      const page: typeof MusePage.Type = yield* this.#read("view/page", {
        sessionId: id,
        limit: 100,
        direction: "forward",
        ...(cursor ? { cursor } : {}),
      }).pipe(Effect.flatMap((value) => this.#decode(MusePage, value)));
      for (const event of page.events) {
        if (getString(event.params, "sessionId") !== id)
          return yield* providerFailure(new Error(sourceText("error.provider.museHistoryMismatch")));
        if (terminals && event.method === "turn/completed") {
          const terminal = yield* this.#decode(MuseTerminal, event.params);
          terminals.set(
            terminal.turnId,
            terminal.terminal === "completed"
              ? "completed"
              : terminal.terminal === "cancelled"
                ? "interrupted"
                : "failed",
          );
        }
        if (event.method === "item/started" || event.method === "item/updated" || event.method === "item/completed") {
          const value = yield* this.#decode(Schema.Struct({ item: MuseItem }), event.params);
          const previous = items.get(value.item.itemId);
          if (!previous || value.item.revision > previous.revision) items.set(value.item.itemId, value.item);
        }
      }
      cursor = page.nextCursor;
      if (cursor && cursors.has(cursor))
        return yield* providerFailure(new Error(sourceText("error.provider.museHistoryStalled")));
      if (cursor) cursors.add(cursor);
    } while (cursor);
    return [...items.values()];
  });

  readonly readHistory: ReadProviderHistory = Effect.fn("MuseAgentClient.readHistory")(function* (
    this: MuseAgentClient,
    request,
    consume,
  ) {
    const child = this.#children.get(request.threadId);
    if (child) return yield* child.readHistory(request, consume);
    const terminals = new Map<string, string>();
    const items = yield* this.#history(request.threadId, terminals);
    const turns = new Map<string, MuseItem[]>();
    for (const item of items) {
      if (!item.turnId) continue;
      const turn = turns.get(item.turnId) ?? [];
      turn.push(item);
      turns.set(item.turnId, turn);
    }
    for (const id of terminals.keys()) if (!turns.has(id)) turns.set(id, []);
    for (const [id, turn] of [...turns].reverse()) {
      const status = terminals.get(id);
      if (
        !(yield* consume({
          turnId: id,
          ...(status ? { status } : {}),
          items: request.items === "full" ? turn.filter(isShownMuseItem).map((item) => this.#publicItem(item)) : [],
          complete: true,
        }))
      )
        break;
    }
  });
}

const musePrompt = Effect.fn("MuseAgentClient.prompt")(function* (params: unknown) {
  const input: SendUserTurnOptions<never>["input"] = [];
  for (const item of getArray(params, "input")) {
    if (!isRecord(item)) continue;
    if (item.type === "text" && isString(item.text)) input.push({ type: "text", text: item.text });
    if (item.type === "mention" && isString(item.path))
      input.push({ type: "text", text: `Attached local file: ${item.path}` });
    if (item.type === "localImage" && isString(item.path)) {
      const path = item.path;
      const bytes = yield* providerCall(() => readFile(path));
      input.push({
        type: "image",
        base64Data: bytes.toString("base64"),
        mediaType: attachmentMimeTypeForName(path),
      });
    }
  }
  if (!input.length) return yield* providerFailure(new Error(sourceText("error.provider.museEmptyInput")));
  return input;
});
const museWorkspaceRoots = Effect.fn("MuseAgentClient.workspaceRoots")(function* (paths: string[]) {
  const roots = yield* Effect.forEach(paths, (path) => Effect.promise(() => realpath(path).catch(() => path)));
  return [...new Set(roots.map((root) => toNamespacedPath(root)))];
});
function isNamespace(value: unknown): value is DynamicToolNamespace {
  return (
    isRecord(value) &&
    value.type === "namespace" &&
    isString(value.name) &&
    Array.isArray(value.tools) &&
    value.tools.every(
      (tool) => isRecord(tool) && tool.type === "function" && isString(tool.name) && isRecord(tool.inputSchema),
    )
  );
}
function isToolResult(value: unknown): value is DynamicToolResult {
  return isRecord(value) && typeof value.success === "boolean" && Array.isArray(value.contentItems);
}
