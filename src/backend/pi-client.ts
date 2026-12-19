import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { access, mkdir, mkdtemp, open, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { agentProviderName, type KeyOnlyProviderId } from "@openbot/contracts/agent-providers";
import { type DynamicRecord, isBoolean, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, type LogValue, redactSecrets, redactText } from "@openbot/logging";
import { type CauseCode, classifyFailure, httpStatusCause, structuredCause } from "@openbot/telemetry";
import { Cause, Deferred, Effect, Exit, Fiber, Option, Schema, Scope, Semaphore } from "effect";
import { CONTEXT_COMPACTION_THRESHOLD } from "./agent/context-compaction";
import { withoutTurnContext } from "./agent/developer-instructions";
import { secretElicitationField } from "./agent/prompts";
import { isContextTooSmallFailure, isPiCompactionNoOp } from "./agent/provider-diagnostics";
import { waitForSuccessfulProcess } from "./agent/provider-status";
import { TurnContext } from "./agent/turn-context";
import {
  type AgentClient,
  type DiagnosticOrigin,
  MissingPiSessionError,
  ProviderTurnActiveError,
  RequestTimeoutError,
} from "./agent-client";
import { type AgentCliInfo, cliPathEnvironment, cliSpawnTarget } from "./cli";
import { runCauseEffect } from "./effect-boundary";
import { encodedModelId, providerModelValue } from "./encoded-model-id";
import { isMissingFileError } from "./file-errors";
import { type DynamicToolNamespace, LocalMcpBridge, type LocalMcpSession } from "./local-mcp-bridge";
import {
  agentMcpServers,
  claudeMcpServers,
  computerUseParam,
  type McpDropReporter,
  type McpEndpointSource,
  type McpServerSource,
  type McpToolRuntimeSource,
  mcpAgentParam,
  usableMcpServers,
} from "./mcp-provider-shapes";
import {
  mcpModelTextValues,
  mcpSecretValues,
  mcpShownServerOrigins,
  redactMcpModelText,
  redactMcpRecord,
  redactMcpValues,
} from "./mcp-redaction";
import type { CustomProviderSource } from "./opencode-config";
import type { ModelServiceTiers } from "./openrouter-service-tiers";
import { PendingServerRequests } from "./pending-server-requests";
import { createPiCustomEndpointExtension, piCustomEndpointSecrets } from "./pi-custom-endpoints";
import { createPiKeyExtension, writePiServiceTier } from "./pi-key-providers";
import {
  createPiMcpExtension,
  PI_PREPARED_COMPACTION_COMMAND,
  type PiMcpExtension,
  piMcpServerKeys,
  piMcpStartFailures,
} from "./pi-mcp";
import { piMessageItems, piPrompt, piShellCommand, piText } from "./pi-messages";
import { PI_REQUEST_TIMEOUT_MS, PiProcessClosedError, PiRpc } from "./pi-rpc";
import { piWindowsShellArguments } from "./pi-windows-shell";
import { piAgentDirectory, type SpawnTarget } from "./process-confinement";
import {
  type AppServerNotification,
  type AppServerRequest,
  type DynamicToolResult,
  getArray,
  getRecord,
  getString,
  isRecord,
  type RequestId,
  type ResponseDecoder,
  type RpcError,
  type ThreadItem,
} from "./protocol";
import {
  ProviderClientOperationError,
  providerCall,
  providerFailure,
  providerSync,
  requiredString,
  toProviderClientOperationError,
} from "./provider-client-effects";
import type {
  ProviderHistoryConsumer,
  ProviderHistoryFragment,
  ProviderHistoryRequest,
  ReadProviderHistory,
} from "./provider-history";
import { stopProcessTree } from "./windows-process-tree";

const logger = createOpenBotLogger("provider-runtime");

const extensionModels = new Set<string>();

function piModelSelection(provider: string, model: string) {
  if (provider !== "pi") return { provider, modelId: providerModelValue(model) };
  const separator = model.indexOf("/");
  if (separator < 1) return undefined;
  return { provider: model.slice(0, separator), modelId: providerModelValue(model.slice(separator + 1)) };
}

const PI_TURN_STALL_MS = 10 * 60_000;

const PI_THREAD_IDLE_RELEASE_MS = 5 * 60_000;

const PI_WORK_HOLD_MAX_MS = 4 * 60 * 60_000;

const PI_LONG_CACHE_TTL_MS = 60 * 60_000;

const PI_START_TIMEOUT_MS = 120_000;

const PI_START_TIMEOUT_FACTOR = PI_START_TIMEOUT_MS / PI_REQUEST_TIMEOUT_MS;

const PI_IDLE_THREAD_LIMIT = 1;

const PI_PROMPT_SUGGESTION_TIMEOUT_MS = 120_000;

const PI_PROMPT_SUGGESTION_MAX_SESSION_BYTES = 32 * 1024 * 1024;

const PI_PROMPT_SUGGESTION_FOLDER_PREFIX = "openbot-pi-suggestion-";

const PI_PROMPT_SUGGESTION_STALE_MS = 10 * 60_000;

const PI_PROMPT_SUGGESTION_GUARD = `export default function (pi) {
  pi.on("tool_call", () => ({ block: true, reason: "Tools are not available while OpenBot predicts the next message." }));
  pi.on("session_before_compact", () => ({ cancel: true }));
}
`;

const removeStaleSuggestionFolders = Effect.fn("PiAgentClient.removeStaleSuggestionFolders")(function* () {
  const root = tmpdir();
  const names = yield* providerCall(() => readdir(root));
  for (const name of names) {
    if (!name.startsWith(PI_PROMPT_SUGGESTION_FOLDER_PREFIX)) continue;
    const path = join(root, name);
    const folder = yield* providerCall(() => stat(path));
    if (Date.now() - folder.mtimeMs > PI_PROMPT_SUGGESTION_STALE_MS)
      yield* providerCall(() => rm(path, { recursive: true, force: true }));
  }
});

const PI_DIALOG_METHODS = ["confirm", "select", "input", "editor"];

const PI_CATALOG_REFRESH_TIMEOUT_MS = 4_000;
const PI_CATALOG_REFRESH_REUSE_MS = 10 * 60_000;
const PI_MODEL_LISTING_REUSE_MS = 60_000;
const PI_LISTING_FILES = ["auth.json", "models.json", "settings.json"];

interface PiListedModel {
  id: string;
  model: string;
  displayName: string;
  defaultReasoningEffort?: string;
  supportedReasoningEfforts: { reasoningEffort: string }[];
  reasoningEffortConfigurable: boolean;
}

interface KeptPiModelListing {
  inputs: string;
  catalogRefreshes: number;
  listedAt: number;
  models: PiListedModel[];
}

const PI_CATALOG_KEY_VARIABLES: Record<KeyOnlyProviderId, string | null> = {
  inception: null,
  deepseek: "DEEPSEEK_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
};

const PI_THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;

const PI_COPY_COMPACTION_TIMEOUT_MS = 20 * 60_000;

const PI_COPY_COMPACTION_SKIPPED =
  /^\s*(?:nothing to compact \(session too small\)|already compacted|compaction cancelled)\s*$/iu;

function toPiStartTimeout(provider: string) {
  return (failure: ProviderClientOperationError): ProviderClientOperationError =>
    failure.cause instanceof RequestTimeoutError
      ? providerFailure(
          new RequestTimeoutError("Pi", "get_state", sourceText("error.provider.piStartTimeout", { provider })),
        )
      : failure;
}

function piThinkingLevels(model: unknown): string[] {
  if (!isRecord(model) || model.reasoning !== true) return [];
  const map = getRecord(model, "thinkingLevelMap");
  return PI_THINKING_LEVELS.filter((level) => {
    const mapped = map?.[level];
    if (mapped === null) return false;
    return level === "xhigh" || level === "max" ? mapped !== undefined : true;
  });
}

const PiSessionUsage = Schema.Struct({
  tokens: Schema.Struct({
    input: Schema.Number,
    output: Schema.Number,
    cacheRead: Schema.Number,
    cacheWrite: Schema.Number,
  }),
});

const PiSessionHeader = Schema.Struct({ type: Schema.Literal("session"), cwd: Schema.optional(Schema.String) });

const PI_SESSION_HEADER_BYTES = 65_536;

const PI_SESSION_WRITE_FAILURE = /^ENOENT: no such file or directory, open\b/u;

const PiSessionCost = Schema.Struct({ cost: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)) });

const PiContextUsage = Schema.Struct({
  tokens: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
  contextWindow: Schema.Finite.check(Schema.isGreaterThan(0)),
});

export interface PiProviderOptions {
  requestTimeoutMs?: number;
  discoveryCwd?: () => string;
  confine?: (target: SpawnTarget) => SpawnTarget;
  extraEnv?: () => Record<string, string>;
  keyProvider?: { id: KeyOnlyProviderId; apiKey: () => string | null };
  serviceTiers?: () => Effect.Effect<ModelServiceTiers>;
  customEndpoints?: CustomProviderSource;
  providerStateDirectory?: string;
  profileGeneration?: boolean;
  mcpServers?: McpServerSource;
  reportMcpDrops?: McpDropReporter;
  mcpToolRuntimes?: McpToolRuntimeSource;
  mcpEndpoint?: McpEndpointSource;
  history?: {
    read?: ReadProviderHistory;
    complete?: (request: ProviderHistoryRequest) => Effect.Effect<boolean, ProviderClientOperationError>;
    append?: (threadId: string, fragment: ProviderHistoryFragment) => Effect.Effect<void, ProviderClientOperationError>;
  };
}

interface PiTurn {
  id: string;
  startedAt: number;
  messageIndex: number;
  items: Map<string, ThreadItem>;
  stopped: boolean;
  failure: string | null;
  failureCause: CauseCode | null;
  finishing: boolean;
  lastActivityAt: number;
  openTools: Set<string>;
  waitingOnUser: number;
  compacting: boolean;
  stalled: string | null;
  unprompted: boolean;
}
interface PiThread {
  id: string;
  cwd: string;
  params: unknown;
  rpc: PiRpc;
  mcp: LocalMcpSession;
  extension: PiMcpExtension;
  keyExtension: PiMcpExtension | null;
  deferredMcp: boolean;
  turn: PiTurn | null;
  closed: boolean;
  gate: Semaphore.Semaphore;
  configured: boolean;
  idleRelease: ReturnType<typeof setTimeout> | null;
  idleSince: number;
  workSince: number | null;
  heldRecords: DynamicRecord[] | null;
  compactions: number;
  compacting: boolean;
  preparedInstalled: boolean;
  preparing: Fiber.Fiber<boolean, ProviderClientOperationError> | null;
  handoff: Semaphore.Semaphore;
  launch: { args: readonly string[]; environment: Record<string, string> };
}
interface ClientEvents {
  notification: [AppServerNotification];
  request: [AppServerRequest];
  exit: [Error];
  diagnostic: [string, DiagnosticOrigin?];
}

export class PiAgentClient extends EventEmitter<ClientEvents> implements AgentClient {
  readonly contextCompaction = "request";
  readonly #cacheTtls = new Map<string, number>();
  readonly provisionalAnswers = true;
  readonly turnContext = true;
  readonly imageInput = (): boolean => true;
  readonly #turnContext = new TurnContext();
  readonly provider: "pi" | KeyOnlyProviderId;
  readonly #bridge = new LocalMcpBridge();
  readonly #requests = new PendingServerRequests((request) => this.emit("request", request));
  readonly #threads = new Map<string, PiThread>();
  readonly #released = new Map<string, unknown>();
  readonly #secrets = new Set<string>();
  readonly #mcpValues = new Set<string>();
  readonly #opening = Semaphore.makeUnsafe(1);
  readonly #starting = new Set<PiRpc>();
  #keptModelListing: KeptPiModelListing | null = null;
  #catalogRefreshes = 0;
  #catalogRefresh: { inputs: string; refreshedAt: number } | null = null;
  #scope = Scope.makeUnsafe();
  #running = false;
  constructor(
    private readonly cli: AgentCliInfo,
    private readonly options: PiProviderOptions,
  ) {
    super();
    this.provider = options.keyProvider?.id ?? "pi";
  }
  get running(): boolean {
    return this.#running;
  }
  start(): void {
    if (!this.#running) {
      this.#scope = Scope.makeUnsafe();
      this.#running = true;
    }
  }
  deferredMcpTools = (id: string): boolean => this.#threads.get(id)?.deferredMcp ?? false;
  canReleaseProcess = (): boolean =>
    [...this.#threads.values()].every((thread) => thread.turn === null && thread.workSince === null);
  runsBackgroundWork = (): boolean => this.backgroundWorkThreads().length > 0;
  backgroundWorkThreads = (): string[] =>
    [...this.#threads.values()].filter((thread) => thread.workSince !== null).map((thread) => thread.id);
  notify(): void {}
  respond(id: RequestId, value: unknown): void {
    this.#requests.resolve(id, value);
  }
  respondError(id: RequestId, error: RpcError): void {
    this.#requests.reject(id, error);
  }

  #redact = (text: string): string => redactMcpValues(redactText(text), this.#secretValues());

  #failureText(message: string | null): string {
    if (message && this.provider !== "pi") {
      const provider = agentProviderName(this.provider);
      if (/^401\b/u.test(message)) return sourceText("error.provider.keyProviderRefused", { provider });
      if (/^402\b/u.test(message)) {
        if (this.provider === "openrouter") return openRouterCreditError(message);
        return /\bcan only afford\b/iu.test(message)
          ? sourceText("error.provider.keyProviderLowCredit", { provider })
          : sourceText("error.provider.keyProviderNoBalance", { provider });
      }
    }
    const refused = message === null ? null : /^403\b:?\s*([\s\S]*)$/u.exec(message);
    if (refused) {
      const reason = piRefusalReason(this.#redact(refused[1] ?? ""));
      return reason
        ? sourceText("error.provider.modelServiceRefusedReason", { reason })
        : sourceText("error.provider.modelServiceRefused");
    }
    if (message && isContextTooSmallFailure(message)) return this.#contextTooSmall(message);
    return this.#redact(message ?? "Pi model request failed.");
  }

  readonly #compactionFailure = Effect.fn("PiAgentClient.compactionFailure")(function* (
    this: PiAgentClient,
    thread: PiThread,
    failure: ProviderClientOperationError,
  ) {
    const message = failure.cause instanceof Error ? failure.cause.message : "";
    const noOp = isPiCompactionNoOp(message);
    const tooSmall = isContextTooSmallFailure(message);
    if (!noOp && !tooSmall) return yield* failure;
    const usedShare = yield* thread.rpc.request({ type: "get_session_stats" }, 2_000).pipe(
      Effect.map((stats) =>
        Option.map(
          Schema.decodeUnknownOption(PiContextUsage)(getRecord(stats, "contextUsage")),
          (usage) => usage.tokens / usage.contextWindow,
        ),
      ),
      Effect.orElseSucceed(() => Option.none<number>()),
    );
    const full = Option.exists(usedShare, (share) => share >= CONTEXT_COMPACTION_THRESHOLD);
    if (full && tooSmall) return yield* providerFailure(new Error(this.#contextTooSmall(message)));
    if (!noOp || full || Option.isNone(usedShare)) return yield* failure;
    logger.info("Pi has nothing to compact, so the session is already compact.", { provider: this.provider });
  });

  #contextTooSmall(reason: string): string {
    logger.warn("A Pi request does not fit the model's context window.", {
      provider: this.provider,
      reason: this.#redact(reason),
    });
    return sourceText("error.provider.opencodeContextTooSmall");
  }

  #secretValues(): string[] {
    const configs = this.options.mcpServers?.() ?? [];
    return withJsonForms([...this.#secrets, ...this.#mcpValues, ...mcpSecretValues(configs)]);
  }

  #modelTextValues(): string[] {
    const configs = this.options.mcpServers?.() ?? [];
    const shown = mcpShownServerOrigins(configs);
    const mcpValues = [...this.#mcpValues].filter((value) => !shown.has(value));
    return withJsonForms([...this.#secrets, ...mcpValues, ...mcpModelTextValues(configs)]);
  }

  readonly stop = Effect.fn("PiAgentClient.stop")(function* (this: PiAgentClient) {
    this.#running = false;
    this.#requests.rejectAll(sourceText("error.provider.piStopped"));
    for (const rpc of this.#starting) yield* rpc.stop();
    yield* this.#opening.withPermit(Effect.void);
    for (const thread of this.#threads.values()) yield* this.#close(thread);
    this.#threads.clear();
    this.#released.clear();
    yield* Scope.close(this.#scope, Exit.void);
    yield* this.#bridge.close().pipe(toProviderClientOperationError);
  }, Effect.uninterruptible);

  readonly #close = Effect.fn("PiAgentClient.closeThread")(function* (
    this: PiAgentClient,
    thread: PiThread,
    keepSession = true,
  ) {
    thread.closed = true;
    this.#disarmIdle(thread);
    if (thread.preparing) yield* Fiber.interrupt(thread.preparing);
    yield* Effect.gen(function* () {
      yield* thread.rpc.stop();
      if (keepSession) yield* keepEmptySession(thread.id);
      thread.mcp.close();
      yield* thread.extension.close();
    }).pipe(Effect.ensuring(thread.keyExtension ? thread.keyExtension.close().pipe(Effect.orDie) : Effect.void));
  });

  readonly releaseThread = Effect.fn("PiAgentClient.releaseThread")(function* (this: PiAgentClient, id: string) {
    const thread = this.#threads.get(id);
    if (!thread) {
      this.#released.delete(id);
      this.#turnContext.forget(id);
      return;
    }
    if (thread.turn) return yield* providerFailure(new Error(sourceText("error.provider.piSessionBusy")));
    yield* this.#close(thread);
    this.#threads.delete(id);
    this.#released.delete(id);
    this.#turnContext.forget(id);
  });

  readonly releaseIdleThreads = Effect.fn("PiAgentClient.releaseIdleThreads")(function* (this: PiAgentClient) {
    for (const thread of [...this.#threads.values()]) {
      if (thread.workSince !== null)
        logger.warn("Memory is low, so OpenBot stops a Pi process with running background work.", {
          provider: this.provider,
          threadId: thread.id,
        });
      yield* this.#releaseIdle(thread, true);
    }
  });

  readonly #holdsWork = Effect.fn("PiAgentClient.holdsWork")(function* (this: PiAgentClient, thread: PiThread) {
    const now = Date.now();
    if (thread.workSince !== null && now - thread.workSince >= PI_WORK_HOLD_MAX_MS) {
      logger.warn("Pi background work ran past the hold limit, so OpenBot stops the Pi process.", {
        provider: this.provider,
        threadId: thread.id,
      });
      return false;
    }
    const runs = yield* thread.rpc.runsBackgroundChild();
    if (!runs) thread.workSince = null;
    if (!runs || thread.turn || this.#threads.get(thread.id) !== thread) return false;
    thread.workSince ??= now;
    this.#armIdle(thread);
    return true;
  });

  readonly #releaseIdle = Effect.fn("PiAgentClient.releaseIdle")(function* (
    this: PiAgentClient,
    thread: PiThread,
    force = false,
  ) {
    if (!force && (yield* this.#holdsWork(thread))) return;
    const done = yield* Effect.gen({ self: this }, function* () {
      if (thread.turn || this.#threads.get(thread.id) !== thread) return;
      if (thread.configured) this.#released.set(thread.id, thread.params);
      this.#threads.delete(thread.id);
      yield* this.#close(thread);
    }).pipe(thread.gate.withPermitsIfAvailable(1));
    if (Option.isNone(done) && !thread.turn && this.#threads.get(thread.id) === thread) this.#armIdle(thread);
  });

  readonly #threadExited = Effect.fn("PiAgentClient.threadExited")(function* (
    this: PiAgentClient,
    thread: PiThread,
    error: Error,
  ) {
    logger.warn("A Pi process exited. Only its thread ends.", { provider: this.provider, error: error.message });
    if (this.#threads.get(thread.id) !== thread) return;
    if (thread.configured) this.#released.set(thread.id, thread.params);
    this.#threads.delete(thread.id);
    if (thread.turn)
      yield* error instanceof PiProcessClosedError
        ? this.#endAfterExit(thread)
        : this.#finish(thread, "failed", error.message, "provider_exited");
    yield* this.#close(thread);
  });

  #endAfterExit(thread: PiThread) {
    return thread.turn?.stopped
      ? this.#finish(thread, "interrupted")
      : this.#finish(thread, "failed", sourceText("error.provider.piThreadStopped"), "provider_exited");
  }

  readonly #markIdle = Effect.fn("PiAgentClient.markIdle")(function* (this: PiAgentClient, thread: PiThread) {
    if (thread.turn || this.#threads.get(thread.id) !== thread) return;
    const runs = yield* thread.rpc.runsBackgroundChild();
    if (thread.turn || this.#threads.get(thread.id) !== thread) return;
    thread.idleSince = Date.now();
    thread.workSince = runs ? thread.idleSince : null;
    this.#armIdle(thread);
    const idle = [...this.#threads.values()]
      .filter((candidate) => candidate.turn === null && candidate.idleSince > 0 && candidate.workSince === null)
      .sort((left, right) => left.idleSince - right.idleSince);
    for (const candidate of idle.slice(0, Math.max(0, idle.length - PI_IDLE_THREAD_LIMIT)))
      yield* this.#releaseIdle(candidate);
  });

  #armIdle(thread: PiThread): void {
    this.#disarmIdle(thread);
    thread.idleRelease = setTimeout(() => {
      thread.idleRelease = null;
      this.#background(this.#releaseIdle(thread));
    }, PI_THREAD_IDLE_RELEASE_MS);
    thread.idleRelease.unref?.();
  }

  #disarmIdle(thread: PiThread): void {
    if (thread.idleRelease) clearTimeout(thread.idleRelease);
    thread.idleRelease = null;
  }

  readonly request = Effect.fn("PiAgentClient.request")(function* <T>(
    this: PiAgentClient,
    method: string,
    params: unknown,
    decoder: ResponseDecoder<T>,
    timeoutMs?: number,
  ): Effect.fn.Return<T, ProviderClientOperationError> {
    if (!this.running) return yield* providerFailure(new Error(sourceText("error.provider.piStopped")));
    let response: unknown;
    switch (method) {
      case "initialize":
        response = {};
        break;
      case "account/rateLimits/read":
        response = { rateLimits: null, rateLimitsByLimitId: null };
        break;
      case "plugin/list":
        response = { marketplaces: [] };
        break;
      case "account/read": {
        const models = yield* this.#models(timeoutMs, Math.max(timeoutMs ?? 0, this.#startTimeoutMs()));
        response = { account: models.length ? { type: this.provider, email: null } : null, requiresOpenaiAuth: false };
        break;
      }
      case "model/list": {
        yield* this.#refreshCatalog();
        const fullRead = (timeoutMs ?? PI_REQUEST_TIMEOUT_MS) >= this.#requestTimeoutMs();
        const startMs = fullRead ? Math.max(timeoutMs ?? 0, this.#startTimeoutMs()) : timeoutMs;
        response = { data: yield* this.#models(timeoutMs, startMs) };
        break;
      }
      case "thread/start":
      case "thread/resume": {
        const thread = yield* this.#opening.withPermit(this.#open(params, method === "thread/resume", true));
        const resumed = method === "thread/resume" && getString(params, "threadId") === thread.id;
        this.#turnContext.set(thread.id, params, resumed);
        response = { thread: { id: thread.id } };
        break;
      }
      case "thread/read": {
        const id = yield* providerSync(() => requiredString(params, "threadId"));
        const turns: Array<{ id: string; status?: string; startedAt?: number; items: ThreadItem[] }> = [];
        const cwd = getString(params, "cwd");
        if (isRecord(params) && params.includeTurns === true)
          yield* this.readHistory(
            {
              threadId: id,
              items: "full",
              ...(cwd ? { cwd } : {}),
            },
            (fragment) =>
              Effect.sync(() => {
                turns.unshift({
                  id: fragment.turnId,
                  ...(fragment.status ? { status: fragment.status } : {}),
                  ...(fragment.startedAt ? { startedAt: fragment.startedAt } : {}),
                  items: fragment.items,
                });
                return true;
              }),
          );
        else yield* this.#thread(id, params);
        response = { thread: { id, turns } };
        break;
      }
      case "turn/start":
      case "turn/steer": {
        const id = yield* providerSync(() => requiredString(params, "threadId"));
        const thread = yield* this.#thread(id, params);
        response = yield* thread.gate.withPermit(
          method === "turn/steer" ? this.#steer(thread, params) : this.#prompt(thread, params),
        );
        break;
      }
      case "turn/interrupt": {
        const id = yield* providerSync(() => requiredString(params, "threadId"));
        const thread = this.#threads.get(id);
        if (thread?.turn) {
          thread.turn.stopped = true;
          yield* thread.rpc.request({ type: "clear_queue" });
          yield* thread.rpc.request({ type: "abort" });
        }
        response = {};
        break;
      }
      case "thread/compact/start": {
        const id = yield* providerSync(() => requiredString(params, "threadId"));
        const thread = yield* this.#thread(id, params);
        yield* thread.gate
          .withPermit(thread.rpc.request({ type: "compact" }, timeoutMs ?? 120_000))
          .pipe(Effect.catch((failure) => this.#compactionFailure(thread, failure)));
        yield* thread.rpc.request({ type: "get_session_stats" }, 2_000).pipe(
          Effect.tap((stats) => Effect.sync(() => this.#notifyContextUsage(thread, stats))),
          Effect.ignore,
        );
        response = {};
        break;
      }
      default:
        return yield* providerFailure(new Error(`Pi adapter does not implement ${method}.`));
    }
    return yield* providerSync(() => decoder(response));
  });

  #requestTimeoutMs(): number {
    return this.options.requestTimeoutMs ?? PI_REQUEST_TIMEOUT_MS;
  }

  #startTimeoutMs(): number {
    return PI_START_TIMEOUT_FACTOR * this.#requestTimeoutMs();
  }

  readonly #models = Effect.fn("PiAgentClient.models")(function* (
    this: PiAgentClient,
    timeoutMs?: number,
    startMs = timeoutMs,
  ) {
    const keyProvider = this.options.keyProvider;
    if (keyProvider && !keyProvider.apiKey()) return [];
    const rpc = new PiRpc(this.#redact, this.provider);
    rpc.on("diagnostic", (text) => this.emit("diagnostic", text));
    rpc.on("record", (record) => {
      if (
        record.type === "extension_ui_request" &&
        isString(record.id) &&
        ["confirm", "select", "input", "editor"].includes(String(record.method))
      )
        rpc.send({ type: "extension_ui_response", id: record.id, cancelled: true });
    });
    const inputs = yield* this.#modelListingInputs();
    const kept = this.#keptModelListing;
    const reusable =
      kept !== null &&
      kept.inputs === inputs &&
      kept.catalogRefreshes === this.#catalogRefreshes &&
      Date.now() - kept.listedAt < PI_MODEL_LISTING_REUSE_MS;
    const catalogRefreshes = this.#catalogRefreshes;
    const fresh = Effect.acquireUseRelease(
      Effect.gen({ self: this }, function* () {
        const keyExtension = yield* this.#keyExtension();
        yield* providerSync(() =>
          this.#spawn(
            rpc,
            this.options.discoveryCwd?.() ?? process.cwd(),
            ["--no-session", "--no-tools", ...(keyExtension ? ["--extension", keyExtension.path] : [])],
            keyExtension?.environment ?? {},
          ),
        ).pipe(Effect.onError(() => (keyExtension ? keyExtension.close().pipe(Effect.orDie) : Effect.void)));
        return { connection: rpc, keyExtension };
      }),
      ({ connection }) =>
        Effect.gen({ self: this }, function* () {
          const state = yield* connection
            .request({ type: "get_state" }, startMs)
            .pipe(Effect.mapError(toPiStartTimeout(agentProviderName(this.provider))));
          const listed = yield* connection.request({ type: "get_available_models" }, timeoutMs);
          const models: PiListedModel[] = [];
          for (const model of getArray(listed, "models")) {
            const provider = getString(model, "provider");
            const id = getString(model, "id");
            if (!provider || !id || (keyProvider && provider !== keyProvider.id)) continue;
            if (provider === "openrouter" && id.endsWith(":batch")) continue;
            const levels = piThinkingLevels(model).map((level) => (level === "off" ? "none" : level));
            const thinkingLevel = getString(state, "thinkingLevel");
            const preferred = thinkingLevel === "off" ? "none" : thinkingLevel;
            const defaultLevel = preferred && levels.includes(preferred) ? preferred : levels[0];
            models.push({
              id,
              model: encodedModelId(keyProvider ? "" : `${provider}/`, id),
              displayName: getString(model, "name") ?? id,
              ...(defaultLevel === undefined ? {} : { defaultReasoningEffort: defaultLevel }),
              supportedReasoningEfforts: levels.map((reasoningEffort) => ({ reasoningEffort })),
              reasoningEffortConfigurable: levels.length > 0,
            });
          }
          return models;
        }),
      ({ connection, keyExtension }) =>
        connection
          .stop()
          .pipe(Effect.ensuring(keyExtension ? keyExtension.close().pipe(Effect.orDie) : Effect.void), Effect.orDie),
    ).pipe(
      Effect.tap((models) =>
        Effect.sync(() => {
          if (models.length > 0) this.#keptModelListing = { inputs, catalogRefreshes, listedAt: Date.now(), models };
        }),
      ),
    );
    const listing = reusable ? Effect.succeed(kept.models) : fresh;
    const [models, serviceTiers] = yield* Effect.all(
      [listing, this.options.serviceTiers?.() ?? Effect.succeed<ModelServiceTiers>(new Map())],
      { concurrency: "unbounded" },
    );
    return models.map(({ id, ...model }) => {
      const tiers = serviceTiers.get(id);
      return tiers ? { ...model, serviceTiers: tiers } : model;
    });
  });

  readonly #refreshCatalog = Effect.fn("PiAgentClient.refreshCatalog")(function* (this: PiAgentClient) {
    const keyProvider = this.options.keyProvider;
    const environment: Record<string, string> = {};
    if (keyProvider) {
      const variable = PI_CATALOG_KEY_VARIABLES[keyProvider.id];
      const key = keyProvider.apiKey();
      if (!variable || !key) return;
      environment[variable] = key;
    }
    const inputs = JSON.stringify([environment, this.options.extraEnv?.() ?? {}, this.cli.executable]);
    const previous = this.#catalogRefresh;
    if (previous?.inputs === inputs && Date.now() - previous.refreshedAt < PI_CATALOG_REFRESH_REUSE_MS) return;
    const target = cliSpawnTarget(this.cli.executable, ["update", "--models"]);
    const env = { ...process.env, ...cliPathEnvironment(this.cli), ...this.options.extraEnv?.(), ...environment };
    yield* Effect.scoped(
      Effect.gen(function* () {
        const child = yield* Effect.acquireRelease(
          Effect.sync(() =>
            spawn(target.command, target.args, {
              cwd: homedir(),
              env,
              stdio: "ignore",
              shell: false,
              windowsHide: process.platform === "win32",
              windowsVerbatimArguments: target.windowsVerbatimArguments,
            }),
          ),
          (child) => stopProcessTree(child).pipe(Effect.ignore),
        );
        yield* waitForSuccessfulProcess(child, PI_CATALOG_REFRESH_TIMEOUT_MS, "Pi model catalog refresh");
      }),
    ).pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          this.#catalogRefresh = { inputs, refreshedAt: Date.now() };
          this.#catalogRefreshes += 1;
        }),
      ),
      Effect.catchCause((cause) =>
        Effect.sync(() =>
          logger.warn("Pi could not refresh its model catalog.", {
            provider: this.provider,
            error: this.#redact(String(Cause.squash(cause))),
          }),
        ),
      ),
    );
  });

  readonly #keyExtension = Effect.fn("PiAgentClient.keyExtension")(function* (this: PiAgentClient) {
    const keyProvider = this.options.keyProvider;
    const directory = this.options.providerStateDirectory;
    if (!keyProvider) {
      const endpoints = this.options.customEndpoints?.() ?? [];
      const extension = yield* createPiCustomEndpointExtension(endpoints, directory);
      for (const secret of extension?.secrets ?? []) this.#secrets.add(secret);
      return extension;
    }
    const key = keyProvider.apiKey();
    if (!key) return null;
    const extension = yield* createPiKeyExtension(keyProvider.id, key, directory);
    for (const secret of extension.secrets) this.#secrets.add(secret);
    return extension;
  });

  readonly #modelListingInputs = Effect.fn("PiAgentClient.modelListingInputs")(function* (this: PiAgentClient) {
    const keyProvider = this.options.keyProvider;
    const extraEnv = this.options.extraEnv?.() ?? {};
    const directory = piAgentDirectory({ ...process.env, ...extraEnv });
    const piFiles = yield* Effect.forEach(PI_LISTING_FILES, (name) =>
      Effect.promise(() =>
        stat(join(directory, name)).then(
          (stats) => `${stats.mtimeMs}:${stats.size}`,
          () => "missing",
        ),
      ),
    );
    return JSON.stringify([
      keyProvider?.id ?? null,
      keyProvider?.apiKey() ?? null,
      keyProvider ? null : (this.options.customEndpoints?.() ?? []),
      this.options.discoveryCwd?.() ?? process.cwd(),
      extraEnv,
      this.cli.executable,
      piFiles,
    ]);
  });

  #environment(): Record<string, string> {
    const extra = this.options.extraEnv?.() ?? {};
    for (const value of Object.values(extra)) this.#secrets.add(value);
    const environment: Record<string, string> = {};
    for (const [key, value] of Object.entries(process.env)) if (value !== undefined) environment[key] = value;
    return { ...environment, ...cliPathEnvironment(this.cli), ...extra };
  }

  #spawn(rpc: PiRpc, cwd: string, args: string[], environment: Record<string, string>): void {
    const target = cliSpawnTarget(this.cli.executable, ["--mode", "rpc", ...args]);
    rpc.start(this.options.confine?.(target) ?? target, cwd, { ...this.#environment(), ...environment });
  }

  readonly #open = Effect.fn("PiAgentClient.openThread")(function* (
    this: PiAgentClient,
    params: unknown,
    resume: boolean,
    configured: boolean,
  ): Effect.fn.Return<PiThread, ProviderClientOperationError> {
    const requestedId = getString(params, "threadId");
    if (resume && requestedId) {
      const live = this.#threads.get(requestedId);
      if (live && (live.configured || !configured)) return live;
      if (live) {
        const replaced = yield* live.gate.withPermit(
          Effect.gen({ self: this }, function* () {
            if (live.turn) return false;
            this.#threads.delete(requestedId);
            yield* this.#close(live);
            return true;
          }),
        );
        if (!replaced) return live;
      }
      yield* requireSessionFile(requestedId);
    }
    const cwd = yield* providerSync(() => requiredString(params, "cwd"));
    let thread: PiThread | null = null;
    let extension: PiMcpExtension | null = null;
    let keyExtension: PiMcpExtension | null = null;
    const rpc = new PiRpc(this.#redact, this.provider);
    let retained = false;
    const mcp = yield* this.#bridge
      .createSession(
        requestedId ?? randomUUID(),
        getArray(params, "dynamicTools").filter(isNamespace),
        () => thread?.turn?.id ?? null,
        (call, signal, detachAfterMs) => this.#callTool(call, signal, detachAfterMs),
      )
      .pipe(toProviderClientOperationError);
    this.#starting.add(rpc);
    const model = getString(params, "model");
    const selection = model ? piModelSelection(this.provider, model) : undefined;
    const modelKey = selection ? `${selection.provider}/${selection.modelId}` : undefined;
    const opened = yield* Effect.gen({ self: this }, function* () {
      const handoff = claudeMcpServers(
        yield* usableMcpServers(
          agentMcpServers(this.options.mcpServers?.(mcpAgentParam(params)) ?? [], computerUseParam(params)),
          this.options.mcpToolRuntimes?.(),
          this.options.mcpEndpoint,
          mcpAgentParam(params),
        ).pipe(toProviderClientOperationError),
      );
      this.options.reportMcpDrops?.(this.provider, handoff.dropped);
      const relay =
        this.options.confine && !this.options.profileGeneration ? { environment: this.#environment(), cwd } : undefined;
      extension = yield* createPiMcpExtension(handoff.servers, mcp, this.options.providerStateDirectory, relay);
      for (const value of extension.secrets) this.#mcpValues.add(value);
      keyExtension = yield* this.#keyExtension();
      const mcpServerKeys = piMcpServerKeys(handoff.servers);
      rpc.on("diagnostic", (text) => this.emit("diagnostic", text, { duringStop: thread?.closed ?? false }));
      rpc.on("record", (record) => {
        if (record.type === "extension_ui_request" && record.method === "notify")
          this.#reportMcpStartFailures(mcpServerKeys, getString(record, "message") ?? "");
        if (thread && !thread.closed) this.#record(thread, record);
        else if (
          record.type === "extension_ui_request" &&
          isString(record.id) &&
          ["confirm", "select", "input", "editor"].includes(String(record.method))
        )
          rpc.send({ type: "extension_ui_response", id: record.id, cancelled: true });
      });
      rpc.on("exit", (error) => {
        if (thread?.closed) return;
        if (thread && this.#threads.get(thread.id) === thread) {
          this.#background(this.#threadExited(thread, error));
          return;
        }
        if (thread?.turn) this.#background(this.#finish(thread, "failed", error.message, "provider_exited"));
        this.emit("exit", error);
      });
      const startsOnSession = resume && requestedId && (yield* piSessionOpensAtStart(requestedId));
      const switchesSession = resume && requestedId && !startsOnSession;
      const args = keyExtension ? ["--extension", keyExtension.path] : [];
      const withExtensions = modelKey !== undefined && extensionModels.has(modelKey);
      args.push(
        ...(this.options.profileGeneration
          ? ["--no-tools", ...(withExtensions ? [] : ["--no-extensions"]), "--no-mcp"]
          : ["--extension", extension.path]),
      );
      if (!this.options.profileGeneration && process.platform === "win32")
        args.push(...(yield* piWindowsShellArguments(cwd, this.#environment())));
      const instructions = getString(params, "developerInstructions");
      if (instructions) {
        const path = join(dirname(extension.path), "instructions.md");
        yield* providerCall(() => writeFile(path, instructions, { mode: 0o600 }));
        args.push("--append-system-prompt", path);
      }
      if (!this.#running) return yield* providerFailure(new Error(sourceText("error.provider.piStopped")));
      const environment = { ...extension?.environment, ...keyExtension?.environment };
      const sessionArgs = startsOnSession && requestedId ? ["--session", requestedId] : [];
      yield* providerSync(() => this.#spawn(rpc, cwd, [...sessionArgs, ...args], environment));
      if (switchesSession) {
        const loaded = yield* rpc.request({ type: "switch_session", sessionPath: requestedId }, PI_START_TIMEOUT_MS);
        if (loaded.cancelled === true)
          return yield* providerFailure(new Error(sourceText("error.provider.piResumeCancelled")));
      }
      const state = yield* rpc.request({ type: "get_state" }, switchesSession ? undefined : PI_START_TIMEOUT_MS);
      const id = getString(state, "sessionFile");
      if (!id || (resume && id !== requestedId))
        return yield* providerFailure(new Error(sourceText("error.provider.piSessionIdentity")));
      if (this.options.profileGeneration && selection && modelKey && !withExtensions) {
        const listed = yield* rpc.request({ type: "get_available_models" });
        const known = getArray(listed, "models").some(
          (item) => getString(item, "provider") === selection.provider && getString(item, "id") === selection.modelId,
        );
        if (!known) {
          extensionModels.add(modelKey);
          return null;
        }
      }
      mcp.setThreadId(id);
      thread = {
        id,
        cwd,
        params,
        rpc,
        mcp,
        extension,
        keyExtension,
        deferredMcp: !this.options.profileGeneration && Object.keys(handoff.servers).length > 0,
        turn: null,
        closed: false,
        gate: Semaphore.makeUnsafe(1),
        configured,
        idleRelease: null,
        idleSince: 0,
        workSince: null,
        heldRecords: null,
        compactions: 0,
        compacting: false,
        preparedInstalled: false,
        preparing: null,
        handoff: Semaphore.makeUnsafe(1),
        launch: { args, environment },
      };
      yield* this.#configure(thread, params);
      this.#threads.set(id, thread);
      this.#released.delete(id);
      this.#armIdle(thread);
      retained = true;
      return thread;
    }).pipe(
      Effect.ensuring(
        Effect.gen({ self: this }, function* () {
          this.#starting.delete(rpc);
          if (retained) return;
          yield* rpc.stop().pipe(Effect.orDie);
          mcp.close();
          if (extension) yield* extension.close().pipe(Effect.orDie);
          if (keyExtension) yield* keyExtension.close().pipe(Effect.orDie);
        }),
      ),
    );
    if (opened) return opened;
    return yield* this.#open(params, resume, configured).pipe(
      Effect.tapError(() => Effect.sync(() => modelKey && extensionModels.delete(modelKey))),
    );
  });

  readonly samplePromptSuggestion = Effect.fn("PiAgentClient.samplePromptSuggestion")(
    function* (this: PiAgentClient, threadId: string, _turnId: string, prompt: string) {
      const thread = this.#threads.get(threadId);
      if (!thread || thread.closed || thread.turn || this.options.profileGeneration) return null;
      const live = yield* thread.rpc.request({ type: "get_state" });
      const model = getRecord(live, "model");
      const provider = getString(model, "provider");
      const modelId = getString(model, "id");
      if (getString(live, "sessionFile") !== threadId || !provider || !modelId) return null;
      const thinkingLevel = getString(live, "thinkingLevel");
      const session = yield* providerCall(() => stat(threadId));
      if (session.size > PI_PROMPT_SUGGESTION_MAX_SESSION_BYTES) return null;
      yield* removeStaleSuggestionFolders().pipe(Effect.ignore);
      const folder = yield* Effect.acquireRelease(
        providerCall(() => mkdtemp(join(tmpdir(), PI_PROMPT_SUGGESTION_FOLDER_PREFIX))),
        (path) => providerCall(() => rm(path, { recursive: true, force: true })).pipe(Effect.ignore),
      );
      const bytes = yield* providerCall(() => readFile(threadId));
      const end = bytes.lastIndexOf(10);
      if (end === -1) return null;
      const copy = join(folder, basename(threadId));
      const guard = join(folder, "guard.mjs");
      yield* providerCall(() => writeFile(copy, bytes.subarray(0, end + 1), { mode: 0o600 }));
      yield* providerCall(() => writeFile(guard, PI_PROMPT_SUGGESTION_GUARD, { mode: 0o600 }));
      const rpc = new PiRpc(this.#redact, this.provider);
      const reply = Deferred.makeUnsafe<string | null>();
      let replyText: string | null = null;
      rpc.on("record", (record) => {
        if (record.type === "extension_ui_request" && isString(record.id)) {
          if (PI_DIALOG_METHODS.includes(String(record.method)))
            rpc.send({ type: "extension_ui_response", id: record.id, cancelled: true });
        } else if (record.type === "message_end") {
          const message = getRecord(record, "message");
          if (getString(message, "role") !== "assistant") return;
          replyText = getString(message, "stopReason") === "stop" ? piText(message?.content) : null;
        } else if (record.type === "agent_settled") Deferred.doneUnsafe(reply, Effect.succeed(replyText));
      });
      rpc.on("exit", () => Deferred.doneUnsafe(reply, Effect.succeed(null)));
      yield* Effect.acquireRelease(
        providerSync(() =>
          this.#spawn(
            rpc,
            thread.cwd,
            [...thread.launch.args, "--extension", guard, "--session", copy],
            thread.launch.environment,
          ),
        ),
        () => rpc.stop().pipe(Effect.ignore),
      );
      yield* rpc.request({ type: "set_model", provider, modelId }, this.#startTimeoutMs());
      if (thinkingLevel) yield* rpc.request({ type: "set_thinking_level", level: thinkingLevel });
      yield* rpc.request({ type: "prompt", message: prompt });
      return yield* Deferred.await(reply);
    },
    Effect.scoped,
    Effect.timeoutOrElse({ duration: PI_PROMPT_SUGGESTION_TIMEOUT_MS, orElse: () => Effect.succeed(null) }),
  );

  readonly #thread = Effect.fn("PiAgentClient.thread")(function* (
    this: PiAgentClient,
    id: string,
    params: unknown,
  ): Effect.fn.Return<PiThread, ProviderClientOperationError> {
    const existing = this.#threads.get(id);
    if (existing) return existing;
    const saved = this.#released.get(id);
    return yield* this.#opening.withPermit(
      this.#open(
        { ...(isRecord(saved) ? saved : {}), ...(isRecord(params) ? params : {}), threadId: id },
        true,
        isRecord(saved),
      ),
    );
  });

  readonly #lostSession = Effect.fn("PiAgentClient.lostSession")(function* (
    this: PiAgentClient,
    thread: PiThread,
    failure: ProviderClientOperationError,
  ) {
    const lost =
      failure.cause instanceof Error &&
      PI_SESSION_WRITE_FAILURE.test(failure.cause.message) &&
      (yield* sessionFileMissing(thread.id));
    if (!lost) return yield* failure;
    logger.warn("A Pi session file is gone. The chat continues in a new session.", { provider: this.provider });
    if (this.#threads.get(thread.id) === thread) this.#threads.delete(thread.id);
    this.#released.delete(thread.id);
    this.#turnContext.forget(thread.id);
    yield* this.#close(thread, false);
    return yield* providerFailure(new MissingPiSessionError());
  });

  readonly #configure = Effect.fn("PiAgentClient.configure")(function* (
    this: PiAgentClient,
    thread: PiThread,
    params: unknown,
  ) {
    const model = getString(params, "model");
    if (model) {
      const selection = piModelSelection(this.provider, model);
      if (!selection) return yield* providerFailure(new Error(sourceText("error.provider.piModelInvalid")));
      yield* thread.rpc.request({ type: "set_model", ...selection });
    }
    if (this.options.serviceTiers && thread.keyExtension && isRecord(params) && "serviceTier" in params)
      yield* writePiServiceTier(thread.keyExtension.path, params.serviceTier).pipe(
        Effect.catch((failure) =>
          Effect.sync(() =>
            logger.warn("Pi could not save the speed of the turn.", {
              provider: this.provider,
              error: this.#redact(String(failure)),
            }),
          ),
        ),
      );
    const effort = getString(params, "effort") ?? getString(params, "reasoningEffort");
    if (effort) yield* thread.rpc.request({ type: "set_thinking_level", level: effort === "none" ? "off" : effort });
  });

  readonly #modelReadsImages = Effect.fn("PiAgentClient.modelReadsImages")(function* (thread: PiThread) {
    const state = yield* thread.rpc.request({ type: "get_state" });
    const input = getArray(getRecord(state, "model"), "input");
    return input.length === 0 || input.includes("image");
  });

  readonly #prompt = Effect.fn("PiAgentClient.prompt")(function* (
    this: PiAgentClient,
    thread: PiThread,
    params: unknown,
  ) {
    if (thread.turn) return yield* providerFailure(this.#turnActiveError(thread.turn));
    yield* this.#configure(thread, params).pipe(Effect.catch((failure) => this.#lostSession(thread, failure)));
    const prompt = yield* piPrompt(params);
    if (this.options.profileGeneration && prompt.images && !(yield* this.#modelReadsImages(thread)))
      return yield* providerFailure(new Error(sourceText("error.workflow.modelImageUnsupported")));
    if (thread.turn) return yield* providerFailure(this.#turnActiveError(thread.turn));
    const context = this.#turnContext.take(thread.id, params, prompt.message.startsWith("/"));
    const message = context.length > 0 ? [...context, prompt.message].join("\n\n") : prompt.message;
    const turn = this.#openTurn(
      thread,
      getString(params, "clientTurnId") ?? getString(params, "clientUserMessageId") ?? randomUUID(),
    );
    this.#addUserMessage(turn, prompt.message);
    this.#notify("turn/started", thread, { turn: { id: turn.id, status: "inProgress" } });
    const fail = (failure: ProviderClientOperationError) =>
      thread.turn !== turn
        ? Effect.void
        : failure.cause instanceof PiProcessClosedError
          ? this.#endAfterExit(thread)
          : this.#finish(thread, "failed", this.#redact(String(failure.cause)), classifyFailure(failure.cause));
    let answered = false;
    yield* Effect.forkIn(
      thread.rpc.request({ type: "prompt", ...prompt, message }, null).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            answered = true;
          }),
        ),
        Effect.flatMap((response) =>
          response.disposition === "handled" && thread.turn === turn
            ? this.#finish(thread, "completed", undefined, undefined, true)
            : Effect.void,
        ),
        Effect.catch(fail),
      ),
      this.#scope,
      { startImmediately: true },
    );
    yield* Effect.forkIn(
      Effect.sleep(this.options.requestTimeoutMs ?? PI_REQUEST_TIMEOUT_MS).pipe(
        Effect.andThen(
          Effect.suspend(() =>
            answered || thread.turn !== turn
              ? Effect.void
              : thread.rpc.request({ type: "get_state" }, this.options.requestTimeoutMs).pipe(
                  Effect.flatMap((state) =>
                    answered || turn.waitingOnUser > 0 || state.isStreaming === true || state.isCompacting === true
                      ? Effect.void
                      : fail(providerFailure(new RequestTimeoutError("Pi", "prompt"))),
                  ),
                  Effect.catch((failure) => (answered ? Effect.void : fail(failure))),
                ),
          ),
        ),
      ),
      this.#scope,
    );
    yield* Effect.forkIn(this.#watchStall(thread, turn), this.#scope);
    return { turn: { id: turn.id, status: "inProgress" }, turnId: turn.id };
  });

  #turnActiveError(turn: PiTurn): Error {
    return turn.unprompted
      ? new ProviderTurnActiveError(agentProviderName(this.provider))
      : new Error(sourceText("error.provider.piSessionBusy"));
  }

  #openTurn(thread: PiThread, id: string, unprompted = false): PiTurn {
    const turn: PiTurn = {
      id,
      startedAt: Date.now() / 1_000,
      messageIndex: 0,
      items: new Map(),
      stopped: false,
      failure: null,
      failureCause: null,
      finishing: false,
      lastActivityAt: Date.now(),
      openTools: new Set(),
      waitingOnUser: 0,
      compacting: false,
      stalled: null,
      unprompted,
    };
    thread.turn = turn;
    this.#disarmIdle(thread);
    return turn;
  }

  #openSelfStartedTurn(thread: PiThread): void {
    const turn = this.#openTurn(thread, randomUUID(), true);
    this.#notify("turn/started", thread, { turn: { id: turn.id, status: "inProgress" }, unprompted: true });
    this.#background(this.#watchStall(thread, turn));
  }

  readonly #watchStall = Effect.fn("PiAgentClient.watchStall")(function* (
    this: PiAgentClient,
    thread: PiThread,
    turn: PiTurn,
  ) {
    while (thread.turn === turn && !turn.finishing && !turn.stopped) {
      const silentFor = Date.now() - turn.lastActivityAt;
      if (silentFor < PI_TURN_STALL_MS || turn.openTools.size > 0 || turn.waitingOnUser > 0 || turn.compacting) {
        yield* Effect.sleep(silentFor < PI_TURN_STALL_MS ? PI_TURN_STALL_MS - silentFor : PI_TURN_STALL_MS);
        continue;
      }
      this.emit("diagnostic", `Pi sent nothing for ${silentFor} ms; ending turn ${turn.id}.`);
      const failure = sourceText("error.agent.turnStalled", { provider: agentProviderName(this.provider) });
      turn.stalled = failure;
      yield* thread.rpc.request({ type: "clear_queue" }).pipe(Effect.ignore);
      yield* thread.rpc.request({ type: "abort" }).pipe(Effect.ignore);
      yield* this.#finish(thread, "failed", failure, "stalled");
    }
  });

  readonly #steer = Effect.fn("PiAgentClient.steer")(function* (
    this: PiAgentClient,
    thread: PiThread,
    params: unknown,
  ) {
    const turn = thread.turn;
    if (!turn || turn.id !== getString(params, "expectedTurnId") || turn.stopped || turn.finishing)
      return yield* providerFailure(new Error(sourceText("error.backend.steerTurnChanged")));
    const prompt = yield* piPrompt(params);
    yield* thread.rpc
      .request({ type: "steer", ...prompt }, this.options.requestTimeoutMs)
      .pipe(
        Effect.tapError((failure) =>
          failure.cause instanceof RequestTimeoutError ? this.#dropSteer(thread, turn, prompt.message) : Effect.void,
        ),
      );
    if (thread.turn !== turn || turn.finishing || turn.stopped) {
      yield* thread.rpc.request({ type: "clear_queue" }).pipe(Effect.ignore);
      return yield* providerFailure(new Error(sourceText("error.backend.steerTurnChanged")));
    }
    this.#addUserMessage(turn, withoutTurnContext(prompt.message));
    return { turn: { id: turn.id, status: "inProgress" }, turnId: turn.id };
  });

  readonly #dropSteer = Effect.fn("PiAgentClient.dropSteer")(
    function* (this: PiAgentClient, thread: PiThread, turn: PiTurn, message: string) {
      const cleared = yield* thread.rpc.request({ type: "clear_queue" });
      const steering = getArray(cleared, "steering").filter(isString);
      const index = steering.indexOf(message);
      if (index >= 0) steering.splice(index, 1);
      for (const text of steering) {
        if (thread.turn !== turn || turn.stopped || turn.finishing) return;
        yield* thread.rpc
          .request({ type: "steer", message: text })
          .pipe(
            Effect.catch((failure) => Effect.sync(() => this.emit("diagnostic", this.#redact(String(failure.cause))))),
          );
      }
    },
    (effect) => Effect.ignore(effect),
  );

  #addUserMessage(turn: PiTurn, message: string): void {
    const id = `${turn.id}:user:${randomUUID()}`;
    const text = redactMcpValues(redactSecrets(message), this.#secretValues(), redactSecrets);
    turn.items.set(id, { id, type: "userMessage", content: [{ type: "text", text }] });
  }

  promptCacheTtlMs(externalThreadId: string): number | null {
    return this.#cacheTtls.get(externalThreadId) ?? null;
  }

  #observeCacheWrite(threadId: string, usage: DynamicRecord | null): void {
    const written = typeof usage?.cacheWrite === "number" ? usage.cacheWrite : 0;
    const writtenForHour = typeof usage?.cacheWrite1h === "number" ? usage.cacheWrite1h : 0;
    if (written <= 0) return;
    if (writtenForHour >= written) this.#cacheTtls.set(threadId, PI_LONG_CACHE_TTL_MS);
    else this.#cacheTtls.delete(threadId);
  }

  #notifyContextUsage(thread: PiThread, stats: unknown): void {
    const context = Schema.decodeUnknownOption(PiContextUsage)(getRecord(stats, "contextUsage"));
    if (Option.isNone(context)) return;
    this.#notify("thread/tokenUsage/updated", thread, {
      tokenUsage: {
        last: { totalTokens: context.value.tokens },
        modelContextWindow: context.value.contextWindow,
        estimated: true,
      },
    });
  }

  #completeUnendedText(thread: PiThread, turn: PiTurn): void {
    const unended = `${turn.id}:message:${turn.messageIndex}:`;
    for (const [id, item] of turn.items) {
      if (!id.startsWith(unended) || item.type !== "agentMessage" || !item.text?.trim()) continue;
      const answer: ThreadItem = { ...item, phase: "final_answer" };
      turn.items.set(id, answer);
      this.#notify("item/completed", thread, { item: answer });
    }
  }

  #notify(method: string, thread: PiThread, params: DynamicRecord): void {
    const safe =
      method === "openbot/usage" ||
      method === "thread/tokenUsage/updated" ||
      method === "turn/started" ||
      method === "turn/completed"
        ? params
        : this.#safeParams(method, params);
    this.emit("notification", {
      method,
      params: {
        threadId: thread.id,
        ...(thread.turn ? { turnId: thread.turn.id } : {}),
        ...(isRecord(safe) ? safe : {}),
      },
    });
  }
  #background(effect: Effect.Effect<void, ProviderClientOperationError>): void {
    void runCauseEffect(
      Effect.forkIn(
        effect.pipe(
          Effect.catch((failure) => Effect.sync(() => this.emit("diagnostic", this.#redact(String(failure.cause))))),
        ),
        this.#scope,
      ),
    ).catch(() => undefined);
  }

  #reportMcpStartFailures(keys: ReadonlyMap<string, string>, message: string): void {
    for (const failure of piMcpStartFailures(message, keys))
      this.emit("notification", {
        method: "mcpServer/startupStatus/updated",
        params: { ...failure, error: this.#redact(failure.error) },
      });
  }

  #record(thread: PiThread, record: DynamicRecord): void {
    if (record.type === "extension_ui_request") {
      this.#background(this.#ui(thread, record));
      return;
    }
    if (record.type === "compaction_start") {
      thread.compactions += 1;
      thread.compacting = true;
    } else if (record.type === "compaction_end") {
      thread.compacting = false;
      if (thread.preparedInstalled) this.#background(this.#clearPreparedCompaction(thread));
    }
    if (thread.heldRecords) {
      thread.heldRecords.push(record);
      return;
    }
    if (record.type === "compaction_end") this.#turnContext.noteCompaction(thread.id);
    if (record.type === "agent_start" && !this.options.profileGeneration && this.#threads.get(thread.id) === thread) {
      if (thread.turn?.finishing) {
        thread.heldRecords = [record];
        return;
      }
      if (!thread.turn) this.#openSelfStartedTurn(thread);
    }
    const turn = thread.turn;
    if (!turn || turn.finishing) return;
    turn.lastActivityAt = Date.now();
    if (record.type === "agent_settled") {
      const failure = turn.stalled ?? turn.failure;
      thread.heldRecords ??= [];
      this.#background(
        this.#finish(
          thread,
          turn.stalled || (!turn.stopped && failure) ? "failed" : turn.stopped ? "interrupted" : "completed",
          failure ?? undefined,
          turn.stalled ? "stalled" : (turn.failureCause ?? undefined),
        ),
      );
    } else if (record.type === "compaction_start" || record.type === "compaction_end") {
      turn.compacting = record.type === "compaction_start";
    } else if (record.type === "message_update") {
      const update = getRecord(record, "assistantMessageEvent");
      const kind = getString(update, "type");
      if (kind !== "text_delta" && kind !== "thinking_delta") return;
      const delta = getString(update, "delta") ?? "";
      const index = isRecord(update) && typeof update.contentIndex === "number" ? update.contentIndex : 0;
      const id = `${turn.id}:message:${turn.messageIndex}:${kind === "text_delta" ? "text" : "thinking"}:${index}`;
      const item =
        turn.items.get(id) ??
        (kind === "text_delta"
          ? { id, type: "agentMessage", phase: "commentary", text: "" }
          : { id, type: "reasoning", text: "" });
      if (!turn.items.has(id)) this.#notify("item/started", thread, { item });
      item.text = (item.text ?? "") + delta;
      turn.items.set(id, item);
      this.#notify(kind === "text_delta" ? "item/agentMessage/delta" : "item/reasoning/summaryTextDelta", thread, {
        itemId: id,
        delta,
        summaryIndex: 0,
      });
    } else if (record.type === "message_end") {
      const message = getRecord(record, "message");
      if (getString(message, "role") !== "assistant") return;
      this.#observeCacheWrite(thread.id, getRecord(message, "usage"));
      const id = `${turn.id}:message:${turn.messageIndex++}`;
      for (const key of turn.items.keys()) if (key.startsWith(`${id}:`)) turn.items.delete(key);
      const stop = getString(message, "stopReason");
      const toolsWillRun = stop !== "error" && stop !== "aborted";
      for (const item of piMessageItems(message, id)) {
        if (item.id) turn.items.set(item.id, item);
        if (toolsWillRun && item.type === "dynamicToolCall") continue;
        this.#notify("item/completed", thread, { item });
      }
      turn.failure = stop === "error" ? this.#failureText(getString(message, "errorMessage")) : null;
      turn.failureCause = stop === "error" ? piFailureCause(getString(message, "errorMessage")) : null;
      if (stop === "aborted") turn.stopped = true;
    } else if (record.type === "tool_execution_start" || record.type === "tool_execution_end") {
      const id = getString(record, "toolCallId");
      if (!id) return;
      const done = record.type === "tool_execution_end";
      if (done) turn.openTools.delete(id);
      else turn.openTools.add(id);
      const tool = getString(record, "toolName");
      const args = record.args ?? turn.items.get(id)?.arguments;
      const item: ThreadItem = {
        ...turn.items.get(id),
        id,
        type: "dynamicToolCall",
        tool,
        arguments: args,
        ...piShellCommand(tool, args),
        status: done ? (record.isError === true ? "failed" : "completed") : "inProgress",
        ...(done ? { contentItems: [{ type: "inputText", text: piText(getRecord(record, "result")?.content) }] } : {}),
      };
      turn.items.set(id, item);
      this.#notify(done ? "item/completed" : "item/started", thread, {
        item,
        filePaths: piToolFilePaths(item.tool, item.arguments, thread.cwd),
      });
    }
  }

  readonly #finish = Effect.fn("PiAgentClient.finishTurn")(function* (
    this: PiAgentClient,
    thread: PiThread,
    status: string,
    failure?: string,
    causeCode?: CauseCode,
    handledCommand = false,
  ) {
    const turn = thread.turn;
    if (!turn || turn.finishing) return;
    turn.finishing = true;
    this.#completeUnendedText(thread, turn);
    if (status === "failed") this.#turnContext.resend(thread.id);
    if (failure)
      this.#notify("error", thread, {
        error: { message: this.#redact(failure) },
        willRetry: false,
        ...(causeCode ? { causeCode } : {}),
      });
    yield* thread.rpc.request({ type: "get_session_stats" }, 2_000).pipe(
      Effect.flatMap((stats) => {
        this.#notifyContextUsage(thread, stats);
        const cost = Schema.decodeUnknownOption(PiSessionCost)(stats);
        return providerSync(() => ({
          ...Schema.decodeUnknownSync(PiSessionUsage)(stats),
          cost: Option.isSome(cost) ? cost.value.cost : null,
        }));
      }),
      Effect.map(({ tokens, cost }) =>
        this.#notify("openbot/usage", thread, {
          modelRequests: turn.messageIndex,
          usage: {
            inputTokens: tokens.input + tokens.cacheRead + tokens.cacheWrite,
            outputTokens: tokens.output,
            cachedReadTokens: tokens.cacheRead,
            cachedWriteTokens: tokens.cacheWrite,
          },
          ...(cost === null ? {} : { cost }),
        }),
      ),
      Effect.catch(() => Effect.void),
    );
    const keepsHistory = !isRecord(thread.params) || thread.params.persistSession !== false;
    const append = keepsHistory ? this.options.history?.append : undefined;
    if (append) {
      const saved = yield* Effect.exit(
        append(thread.id, {
          turnId: turn.id,
          startedAt: turn.startedAt,
          status,
          items: this.#safeItems([...turn.items.values()]),
          complete: true,
        }),
      );
      if (Exit.isFailure(saved)) {
        const failure = Cause.squash(saved.cause);
        logger.warn("Pi could not save a finished turn to its history.", {
          provider: this.provider,
          status,
          error: this.#redact(String(failure instanceof ProviderClientOperationError ? failure.cause : failure)),
        });
      }
    }
    if (thread.turn === turn) thread.turn = null;
    this.#notify("turn/completed", thread, {
      turn: { id: turn.id, status, ...(handledCommand ? { handledCommand } : {}) },
    });
    const held = thread.heldRecords ?? [];
    thread.heldRecords = null;
    for (const record of held) this.#record(thread, record);
    if (!thread.turn) this.#background(this.#markIdle(thread));
  });

  readonly #ui = Effect.fn("PiAgentClient.userInput")(function* (
    this: PiAgentClient,
    thread: PiThread,
    record: DynamicRecord,
  ) {
    const id = getString(record, "id");
    const method = getString(record, "method");
    if (!id || !method || !["confirm", "select", "input", "editor"].includes(method)) return;
    if (this.options.profileGeneration) {
      thread.rpc.send({ type: "extension_ui_response", id, cancelled: true });
      return;
    }
    const confirm = sourceText("status.provider.confirmContinue");
    const options =
      method === "confirm"
        ? [confirm, sourceText("status.provider.confirmCancel")]
        : getArray(record, "options").filter(isString);
    const question = getString(record, "message") ?? getString(record, "title") ?? "Pi";
    const turn = thread.turn;
    if (turn) turn.waitingOnUser += 1;
    const result = yield* this.#requests
      .call("item/tool/requestUserInput", {
        threadId: thread.id,
        turnId: thread.turn?.id ?? randomUUID(),
        questions: [
          {
            id,
            header: "Pi",
            question: this.#redact(question),
            isSecret: secretElicitationField(question, undefined),
            options: options.length ? options.map((label) => ({ label, description: label })) : null,
          },
        ],
      })
      .pipe(
        Effect.catch(() => Effect.succeed(null)),
        Effect.ensuring(
          Effect.sync(() => {
            if (!turn) return;
            turn.waitingOnUser -= 1;
            turn.lastActivityAt = Date.now();
          }),
        ),
      );
    const answer = getArray(getRecord(getRecord(result, "answers"), id), "answers").find(isString);
    yield* providerSync(() =>
      thread.rpc.send({
        type: "extension_ui_response",
        id,
        ...(answer === undefined
          ? { cancelled: true }
          : method === "confirm"
            ? { confirmed: answer === confirm }
            : { value: answer }),
      }),
    );
  });

  readonly #callTool = Effect.fn("PiAgentClient.callTool")(function* (
    this: PiAgentClient,
    params: { threadId: string; turnId: string; callId: string; namespace: string; tool: string; arguments: unknown },
    signal: AbortSignal,
    detachAfterMs: number | undefined,
  ): Effect.fn.Return<DynamicToolResult, ProviderClientOperationError> {
    const result = yield* this.#requests.call("item/tool/call", params, signal, detachAfterMs);
    if (!isToolResult(result)) return yield* providerFailure(new Error(sourceText("error.provider.piToolInvalid")));
    return result;
  });

  readonly readHistory = Effect.fn("PiAgentClient.readHistory")(function* (
    this: PiAgentClient,
    request: ProviderHistoryRequest,
    consume: ProviderHistoryConsumer,
  ) {
    const stored = this.options.history;
    if (!request.providerOnly && stored?.read && stored.complete && (yield* stored.complete(request))) {
      yield* stored.read(request, consume);
      return;
    }
    const messages = yield* this.#readMessages(
      request.threadId,
      request.cwd ?? this.options.discoveryCwd?.() ?? process.cwd(),
    );
    for (let index = messages.length - 1; index >= 0; index--) {
      const message = messages[index];
      const fragment: ProviderHistoryFragment = {
        turnId: `${request.threadId}:history:${index}`,
        recordsOnly: true,
        status: "completed",
        ...(isRecord(message) && typeof message.timestamp === "number" ? { startedAt: message.timestamp / 1_000 } : {}),
        items: request.items === "none" ? [] : this.#safeItems(piMessageItems(message, `pi-history:${index}`)),
        complete: true,
      };
      if (!(yield* consume(fragment))) break;
    }
  });

  readonly #readMessages = Effect.fn("PiAgentClient.readMessages")(function* (
    this: PiAgentClient,
    sessionFile: string,
    cwd: string,
  ) {
    const fromThread = (thread: PiThread) =>
      thread.rpc.request({ type: "get_messages" }).pipe(Effect.map((response) => getArray(response, "messages")));
    const live = this.#threads.get(sessionFile);
    if (live) return yield* fromThread(live);
    return yield* this.#opening.withPermit(
      Effect.suspend(() => {
        const opened = this.#threads.get(sessionFile);
        return opened ? fromThread(opened) : this.#readOnShortProcess(sessionFile, cwd);
      }),
    );
  });

  readonly #readOnShortProcess = Effect.fn("PiAgentClient.readOnShortProcess")(function* (
    this: PiAgentClient,
    sessionFile: string,
    cwd: string,
  ) {
    yield* requireSessionFile(sessionFile);
    if (!this.#running) return yield* providerFailure(new Error(sourceText("error.provider.piStopped")));
    const keyProvider = this.options.keyProvider;
    const key = keyProvider?.apiKey();
    if (key) this.#secrets.add(key);
    if (!keyProvider)
      for (const secret of piCustomEndpointSecrets(this.options.customEndpoints?.() ?? [])) this.#secrets.add(secret);
    const rpc = new PiRpc(this.#redact, this.provider);
    let stopping = false;
    rpc.on("diagnostic", (text) => this.emit("diagnostic", text, { duringStop: stopping }));
    return yield* Effect.acquireUseRelease(
      providerSync(() => {
        this.#spawn(rpc, cwd, ["--no-tools", "--no-extensions", "--no-mcp"], {});
        this.#starting.add(rpc);
      }),
      () =>
        Effect.gen(function* () {
          const loaded = yield* rpc.request({ type: "switch_session", sessionPath: sessionFile });
          if (loaded.cancelled === true)
            return yield* providerFailure(new Error(sourceText("error.provider.piResumeCancelled")));
          return getArray(yield* rpc.request({ type: "get_messages" }), "messages");
        }),
      () =>
        Effect.sync(() => {
          stopping = true;
        }).pipe(
          Effect.andThen(rpc.stop()),
          Effect.ensuring(Effect.sync(() => this.#starting.delete(rpc))),
          Effect.orDie,
        ),
    );
  });

  readonly prepareCompaction = Effect.fn("PiAgentClient.prepareCompaction")(function* (
    this: PiAgentClient,
    id: string,
    limitTokens: number,
  ) {
    const thread = this.#threads.get(id);
    if (!thread || thread.closed || thread.preparing || this.options.profileGeneration) return false;
    const fiber = yield* Effect.forkIn(this.#prepareOnCopy(thread, limitTokens), this.#scope);
    thread.preparing = fiber;
    return yield* Fiber.join(fiber).pipe(
      Effect.onInterrupt(() => Fiber.interrupt(fiber)),
      Effect.ensuring(
        Effect.sync(() => {
          if (thread.preparing === fiber) thread.preparing = null;
        }),
      ),
    );
  });

  readonly discardPreparedCompaction = Effect.fn("PiAgentClient.discardPreparedCompaction")(function* (
    this: PiAgentClient,
    id: string,
  ) {
    const thread = this.#threads.get(id);
    if (thread) yield* this.#clearPreparedCompaction(thread);
  });

  readonly #prepareOnCopy = Effect.fn("PiAgentClient.prepareOnCopy")(function* (
    this: PiAgentClient,
    thread: PiThread,
    limitTokens: number,
  ) {
    const live = yield* thread.rpc.request({ type: "get_state" });
    const model = piStateModel(live);
    if (getString(live, "sessionFile") !== thread.id || !model) return false;
    const compactionsAtCopy = thread.compactions;
    let handed = false;
    return yield* Effect.gen({ self: this }, function* () {
      const copied = yield* this.#compactCopy(thread, model);
      if (!copied) return false;
      const summary = getString(copied.result, "summary");
      const firstKeptEntryId = getString(copied.result, "firstKeptEntryId");
      const tokensBefore = finiteNumber(copied.result.tokensBefore);
      const estimatedTokensAfter = finiteNumber(copied.result.estimatedTokensAfter);
      if (!summary || !firstKeptEntryId || tokensBefore === null || estimatedTokensAfter === null) return false;
      const now = yield* thread.rpc.request({ type: "get_state" });
      const sessionFile = getString(now, "sessionFile");
      if (thread.closed || sessionFile !== thread.id || piStateModel(now)?.key !== model.key) return false;
      handed = true;
      return yield* this.#handPreparedCompaction(
        thread,
        {
          sessionFile,
          model: model.key,
          leafId: copied.leafId,
          summary,
          firstKeptEntryId,
          tokensBefore,
          estimatedTokensAfter,
          limitTokens,
          ...(copied.result.usage === undefined ? {} : { usage: copied.result.usage }),
          ...(copied.result.details === undefined ? {} : { details: copied.result.details }),
        },
        compactionsAtCopy,
      );
    }).pipe(
      Effect.onExit((exit) =>
        handed && !(Exit.isSuccess(exit) && exit.value) ? this.#clearPreparedCompaction(thread) : Effect.void,
      ),
    );
  });

  readonly #compactCopy = Effect.fn("PiAgentClient.compactCopy")(function* (
    this: PiAgentClient,
    thread: PiThread,
    model: PiStateModel,
  ) {
    const root = this.options.providerStateDirectory ?? tmpdir();
    yield* providerCall(() => mkdir(root, { recursive: true, mode: 0o700 }));
    const folder = yield* Effect.acquireRelease(
      providerCall(() => mkdtemp(join(root, "openbot-pi-compaction-"))),
      (path) => providerCall(() => rm(path, { recursive: true, force: true })).pipe(Effect.ignore),
    );
    const snapshot = yield* snapshotPiSession(thread.id, join(folder, "snapshot.jsonl"));
    if (!snapshot) return null;
    const keyExtension = yield* Effect.acquireRelease(this.#keyExtension(), (extension) =>
      extension ? extension.close().pipe(Effect.ignore) : Effect.void,
    );
    const rpc = new PiRpc(this.#redact, this.provider);
    let stopping = false;
    rpc.on("diagnostic", (text) => this.emit("diagnostic", text, { duringStop: stopping }));
    rpc.on("record", (record) => {
      if (
        record.type === "extension_ui_request" &&
        isString(record.id) &&
        ["confirm", "select", "input", "editor"].includes(String(record.method))
      )
        rpc.send({ type: "extension_ui_response", id: record.id, cancelled: true });
    });
    yield* Effect.acquireRelease(
      providerSync(() =>
        this.#spawn(
          rpc,
          thread.cwd,
          [
            "--offline",
            "--no-extensions",
            "--no-tools",
            "--no-mcp",
            ...(keyExtension ? ["--extension", keyExtension.path] : []),
            "--session-dir",
            folder,
            "--fork",
            snapshot.path,
          ],
          keyExtension?.environment ?? {},
        ),
      ),
      () =>
        Effect.sync(() => {
          stopping = true;
        }).pipe(Effect.andThen(rpc.stop()), Effect.ignore),
    );
    const selected = yield* rpc.request({ type: "set_model", provider: model.provider, modelId: model.id }).pipe(
      Effect.as(true),
      Effect.orElseSucceed(() => false),
    );
    if (!selected) return null;
    if (model.thinkingLevel) yield* rpc.request({ type: "set_thinking_level", level: model.thinkingLevel });
    return yield* rpc.request({ type: "compact" }, PI_COPY_COMPACTION_TIMEOUT_MS).pipe(
      Effect.map((result) => ({ result, leafId: snapshot.leafId })),
      Effect.catch((failure) =>
        failure.cause instanceof Error && PI_COPY_COMPACTION_SKIPPED.test(failure.cause.message)
          ? Effect.succeed(null)
          : Effect.fail(failure),
      ),
    );
  }, Effect.scoped);

  readonly #handPreparedCompaction = Effect.fn("PiAgentClient.handPreparedCompaction")(function* (
    this: PiAgentClient,
    thread: PiThread,
    payload: DynamicRecord | null,
    compactionsAtCopy = thread.compactions,
  ) {
    return yield* thread.handoff.withPermit(
      Effect.gen(function* () {
        if (payload) {
          if (thread.compacting || thread.compactions !== compactionsAtCopy) return false;
          thread.preparedInstalled = true;
        }
        const encoded = payload ? Buffer.from(JSON.stringify(payload)).toString("base64") : "";
        const response = yield* thread.rpc.request({
          type: "prompt",
          message: `/${PI_PREPARED_COMPACTION_COMMAND} ${encoded}`.trimEnd(),
        });
        const handled = response.disposition === "handled";
        if (!payload && handled) thread.preparedInstalled = false;
        return handled;
      }),
    );
  });

  readonly #clearPreparedCompaction = Effect.fn("PiAgentClient.clearPreparedCompaction")(
    function* (this: PiAgentClient, thread: PiThread) {
      if (thread.closed || thread.compacting || !thread.preparedInstalled) return;
      yield* this.#handPreparedCompaction(thread, null);
    },
    (effect) => Effect.ignore(effect),
  );

  #safeParams(method: string, params: DynamicRecord): LogValue {
    const safe = withOwnIds(redactMcpRecord(params, this.#secretValues()), params);
    if (!isRecord(safe)) return safe;
    const delta = MODEL_TEXT_DELTAS.has(method) && isString(params.delta) ? params.delta : null;
    const modelTextValues = this.#modelTextValues();
    return {
      ...safe,
      ...(delta === null ? {} : { delta: redactMcpModelText(delta, modelTextValues) }),
      ...(isRecord(safe.item) ? { item: withSafeModelText(safe.item, params.item, modelTextValues) } : {}),
    };
  }

  #safeItems(items: ThreadItem[]): ThreadItem[] {
    const values = this.#secretValues();
    const modelTextValues = this.#modelTextValues();
    return items.flatMap((item) => {
      const value = withSafeModelText(withOwnIds(redactMcpRecord(item, values), item), item, modelTextValues);
      return isRecord(value) && isString(value.type) ? [{ ...value, type: value.type }] : [];
    });
  }
}

function withJsonForms(values: readonly string[]): string[] {
  return values.flatMap((value) => [value, JSON.stringify(value).slice(1, -1)]);
}

const MODEL_TEXT_ITEMS = new Set(["agentMessage", "reasoning"]);
const MODEL_TEXT_DELTAS = new Set(["item/agentMessage/delta", "item/reasoning/summaryTextDelta"]);

function withSafeModelText(safe: LogValue, original: unknown, values: readonly string[]): LogValue {
  if (!isRecord(safe) || !isRecord(original) || !isString(original.type) || !MODEL_TEXT_ITEMS.has(original.type))
    return safe;
  const text = isString(original.text) ? { text: redactMcpModelText(original.text, values) } : {};
  const summary =
    Array.isArray(original.summary) && original.summary.every(isString)
      ? { summary: original.summary.map((part) => redactMcpModelText(part, values)) }
      : {};
  return { ...safe, ...text, ...summary };
}

function withOwnIds(safe: LogValue, original: DynamicRecord | ThreadItem): LogValue {
  if (!isRecord(safe)) return safe;
  const restored = { ...safe };
  if (isString(original.id)) restored.id = original.id;
  if (isString(original.itemId)) restored.itemId = original.itemId;
  const itemId = getString(getRecord(original, "item"), "id");
  if (itemId !== undefined && isRecord(restored.item)) restored.item = { ...restored.item, id: itemId };
  return restored;
}

interface PiStateModel {
  provider: string;
  id: string;
  key: string;
  thinkingLevel: string | null;
}

function piStateModel(state: unknown): PiStateModel | null {
  const model = getRecord(state, "model");
  const provider = getString(model, "provider");
  const id = getString(model, "id");
  if (!provider || !id) return null;
  return { provider, id, key: `${provider}/${id}`, thinkingLevel: getString(state, "thinkingLevel") };
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

const PiSessionEntryId = Schema.fromJsonString(Schema.Struct({ id: Schema.String }));

function snapshotPiSession(
  sessionFile: string,
  path: string,
): Effect.Effect<{ path: string; leafId: string } | null, ProviderClientOperationError> {
  return providerCall(async () => {
    const bytes = await readFile(sessionFile);
    const end = bytes.lastIndexOf(10);
    if (end < 1) return null;
    const last = bytes.subarray(bytes.lastIndexOf(10, end - 1) + 1, end).toString("utf8");
    const entry = Schema.decodeUnknownOption(PiSessionEntryId)(last);
    if (Option.isNone(entry)) return null;
    await writeFile(path, bytes.subarray(0, end + 1), { mode: 0o600 });
    return { path, leafId: entry.value.id };
  });
}

function requireSessionFile(sessionFile: string): Effect.Effect<void, ProviderClientOperationError> {
  if (!isAbsolute(sessionFile)) return Effect.fail(providerFailure(new MissingPiSessionError()));
  return providerCall(() => access(sessionFile)).pipe(
    Effect.mapError(({ cause }) =>
      providerFailure(
        isMissingFileError(cause)
          ? new MissingPiSessionError()
          : new Error(sourceText("error.provider.piSessionMissing")),
      ),
    ),
  );
}

function sessionFileMissing(sessionFile: string): Effect.Effect<boolean> {
  return providerCall(() => access(sessionFile)).pipe(
    Effect.map(() => false),
    Effect.catch(({ cause }) => Effect.succeed(isMissingFileError(cause))),
  );
}

function piSessionOpensAtStart(sessionFile: string): Effect.Effect<boolean> {
  return providerCall(async () => {
    const handle = await open(sessionFile, "r");
    try {
      const { buffer, bytesRead } = await handle.read(
        Buffer.alloc(PI_SESSION_HEADER_BYTES),
        0,
        PI_SESSION_HEADER_BYTES,
        0,
      );
      if (bytesRead === 0) return true;
      const text = buffer.toString("utf8", 0, bytesRead);
      const end = text.indexOf("\n");
      if (end < 0) return false;
      const header = Schema.decodeUnknownOption(Schema.fromJsonString(PiSessionHeader))(text.slice(0, end));
      if (Option.isNone(header)) return false;
      const cwd = header.value.cwd;
      if (!cwd) return true;
      return access(cwd).then(
        () => true,
        () => false,
      );
    } finally {
      await handle.close();
    }
  }).pipe(Effect.orElseSucceed(() => false));
}

function keepEmptySession(sessionFile: string): Effect.Effect<void> {
  return providerCall(() => writeFile(sessionFile, "", { flag: "wx", mode: 0o600 })).pipe(Effect.ignore);
}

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
  return (
    isRecord(value) &&
    isBoolean(value.success) &&
    Array.isArray(value.contentItems) &&
    value.contentItems.every(
      (item) =>
        isRecord(item) &&
        ((item.type === "inputText" && isString(item.text)) || (item.type === "inputImage" && isString(item.imageUrl))),
    )
  );
}

const PI_PROVIDER_STOP =
  /^(?:Provider finish_reason: error\b|Stream ended without finish_reason\b|Provider returned (?:an? )?error\b)/u;

const PiErrorBody = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({ error: Schema.Union([Schema.String, Schema.Struct({ message: Schema.String })]) }),
    Schema.Struct({ message: Schema.String }),
    Schema.Struct({ detail: Schema.String }),
  ]),
);

const PI_REFUSAL_REASON_LIMIT = 120;

function piRefusalReason(body: string): string | null {
  const decoded = Schema.decodeUnknownOption(PiErrorBody)(body.trim());
  const text = Option.isSome(decoded)
    ? "error" in decoded.value
      ? typeof decoded.value.error === "string"
        ? decoded.value.error
        : decoded.value.error.message
      : "message" in decoded.value
        ? decoded.value.message
        : decoded.value.detail
    : /^\s*[{[]/u.test(body)
      ? ""
      : body;
  const reason = text
    .replace(/\s+/gu, " ")
    .trim()
    .replace(/[.\s]+$/u, "");
  if (!reason || /^status code \(no body\)$/iu.test(reason)) return null;
  return reason.length <= PI_REFUSAL_REASON_LIMIT
    ? reason
    : `${reason.slice(0, PI_REFUSAL_REASON_LIMIT - 1).trimEnd()}…`;
}

function openRouterCreditError(message: string): string {
  if (/\b(?:openrouter_in_flight_budget|in[- ]flight (?:spending )?budget)\b/iu.test(message))
    return sourceText("error.provider.openrouterInFlightBudget");
  if (/\b(?:openrouter_key_limit|key (?:spending |credit )?limit (?:exceeded|reached|exhausted))\b/iu.test(message))
    return sourceText("error.provider.openrouterKeyLimit");
  return sourceText("error.provider.openrouterCreditLimit");
}

function piFailureCause(message: string | null): CauseCode {
  if (!message) return "unknown";
  const status = /^([1-5]\d\d):? /u.exec(message)?.[1];
  const cause = structuredCause(
    status === undefined ? null : httpStatusCause(Number(status)),
    classifyFailure(message),
  );
  return cause === "unknown" && PI_PROVIDER_STOP.test(message) ? "provider_unavailable" : cause;
}

function piToolFilePaths(tool: unknown, args: unknown, cwd: string): string[] | undefined {
  if (tool !== "read" && tool !== "write" && tool !== "edit") return undefined;
  const path = isRecord(args) && typeof args.path === "string" ? args.path.replace(/^@/u, "") : "";
  if (!path) return undefined;
  const home = path.startsWith("~/") || (process.platform === "win32" && path.startsWith("~\\"));
  if (path === "~" || home) return [resolve(homedir(), path.slice(2))];
  return [resolve(cwd, path)];
}
