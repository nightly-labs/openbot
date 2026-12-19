import { type ChildProcess, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { agentProviderName } from "@openbot/contracts/ipc";
import { type DynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Deferred, Effect, Fiber, Result, Schema } from "effect";
import { codexCommandSteerNote, isTurnContextBlock } from "./agent/developer-instructions";
import { LOG_TIMESTAMP_PREFIX } from "./agent/provider-diagnostics";
import { TurnContext } from "./agent/turn-context";
import {
  AgentProcessExitError,
  type AgentProvider,
  type CommandWaitTarget,
  ProviderSessionBusyError,
  ProviderStoppedError,
  RequestTimeoutError,
} from "./agent-client";
import { cliSpawnTarget } from "./cli";
import { CodexCommandWaits } from "./codex-command-waits";
import { sessionWaitTargets } from "./codex-session-waits";
import { encodedAfterProvider, listedModelValue } from "./encoded-model-id";
import { JsonLineDecoder, LineTooLongError } from "./jsonl";
import { codexHomeDirectory, type SpawnTarget } from "./process-confinement";
import { type ProcessLaunch, type StreamedProcess, stopUnspawned } from "./process-launch";
import {
  type AppServerNotification,
  type AppServerRequest,
  decodeRecordResponse,
  getRecord,
  getString,
  isRecord,
  type RequestId,
  type ResponseDecoder,
  type RpcError,
  type RpcMessage,
  type ThreadItem,
} from "./protocol";
import { ProviderClientOperationError } from "./provider-client-effects";
import {
  PROVIDER_HISTORY_PAGE_SIZE,
  type ProviderHistoryConsumer,
  type ProviderHistoryFragment,
  type ProviderHistoryRequest,
} from "./provider-history";
import { endProcessGroupOnExit, PROVIDER_PROCESS_GROUP } from "./provider-process-group";
import { registerProviderProcess } from "./provider-processes";
import { createDiagnosticStream } from "./stderr-diagnostics";
import { endProcessTree } from "./windows-process-tree";

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string];
}

const CRASH_RECORD = /\bpanicked at\b|^(?:\S+\s+)?FATAL\s|^(?:[A-Za-z]*Error|error|fatal)(?: ?\[[^\]]+\])?:\s*\S/u;
const STDERR_END_WAIT_MS = 250;
const WINDOWS_SANDBOX_FAILURE =
  /^(?:execution error|Failed to create unified exec process): .*\b(?:CryptUnprotectData failed|registered Core)\b/su;
const LINUX_SANDBOX_FAILURE =
  /^\s*bwrap: (?:Failed to make \/ slave|setting up uid map|No permissions to creat(?:e a new|ing new) namespace|Creating new namespace failed|pivot_root\b|loopback: Failed RTM_NEW(?:ADDR|LINK))/u;
const CODEX_APP_SANDBOX_ENV = "CODEX_WINDOWS_REGISTERED_CORE";
const LINUX_SANDBOX_PROBE_TIMEOUT_MS = 10_000;
const LINUX_SANDBOX_PROBE_OUTPUT_LIMIT = 64 * 1024;
const decodeBackgroundTerminals = Schema.decodeUnknownSync(Schema.Struct({ data: Schema.Array(Schema.Unknown) }));
const decodeBackgroundTerminalPage = Schema.decodeUnknownSync(
  Schema.Struct({
    data: Schema.Array(Schema.Struct({ itemId: Schema.String, processId: Schema.String })),
    nextCursor: Schema.optional(Schema.NullOr(Schema.String)),
  }),
);
const decodeTerminateResponse = Schema.decodeUnknownSync(Schema.Struct({ terminated: Schema.Boolean }));
const SUBAGENT_OWNER_TOOLS: ReadonlySet<unknown> = new Set(["spawnAgent", "resumeAgent", "sendInput"]);
const CODEX_STOP_GRACE_MS = 10_000;
const CODEX_STEER_GRACE_MS = 1_000;
const CODEX_THREAD_CLOSE_WAIT_MS = 10_000;
const CODEX_MCP_RELOAD_TIMEOUT_MS = 5_000;
const CODEX_MCP_RETRY_MS = { first: 60_000, max: 30 * 60_000 } as const;
const ABANDONED_PROCESS_BACKGROUND_HOLD_MS = 10 * 60_000;
const CODEX_TURN_STALL_MS = 15 * 60_000;
const CODEX_TOOL_STALL_MS = 60 * 60_000;
const CODEX_RETRY_STALL_MS = 25 * 60_000;
const CODEX_PERSISTENT_TURN_STALL_MS = 25 * 60 * 60_000;
const CODEX_STALL_CHECK_MS = 60_000;
const OUTPUT_ITEM_TYPES: ReadonlySet<unknown> = new Set(["agentMessage", "reasoning", "userMessage", "plan"]);

const logger = createOpenBotLogger("codex-app-server");

interface SteerInFlight {
  readonly threadId: string;
  readonly turnId: string;
  readonly deliveryId: string;
  readonly text: string;
  readonly input?: unknown[];
  accepted: boolean;
  turnEnd: "running" | "unread" | "stopped";
}

interface CommandContinuation {
  turnId: string;
  activeId: string;
  ids: Set<string>;
  moving?: {
    interrupted: Deferred.Deferred<DynamicRecord | null>;
    ready: Deferred.Deferred<void>;
    polled: string[];
  };
  deliveries?: SteerInFlight[];
}

interface SubagentStop {
  readonly key: string;
  stopsCommands: boolean;
}

interface TurnClock {
  threadId: string;
  turnId: string;
  lastActivityAt: number;
  openItems: Set<string>;
  commands: CodexCommandWaits;
  wake?: Fiber.Fiber<void>;
  stallProbe?: Fiber.Fiber<void>;
  responding: boolean;
  retrying: boolean;
  persistent: boolean;
}
const THREAD_WORK_METHODS: ReadonlySet<string> = new Set([
  "thread/start",
  "thread/resume",
  "thread/fork",
  "thread/compact/start",
  "turn/start",
  "turn/steer",
]);

function inputText(content: unknown): string {
  if (!Array.isArray(content)) return "";
  return content
    .flatMap((part) => (isRecord(part) && part.type === "text" && isString(part.text) ? [part.text] : []))
    .join("\n");
}

function isThreadClosing(error: unknown, threadId: string): boolean {
  return (
    error instanceof AppServerError &&
    error.code === -32_600 &&
    error.message.startsWith(`thread ${threadId} is closing;`)
  );
}

function threadKeyPrefix(threadId: string): string {
  return `${JSON.stringify([threadId]).slice(0, -1)},`;
}

function notificationTurnKey(params: unknown): string | null {
  if (!isRecord(params) || !isString(params.threadId)) return null;
  const turnId = isString(params.turnId) ? params.turnId : isRecord(params.turn) ? params.turn.id : null;
  return isString(turnId) ? JSON.stringify([params.threadId, turnId]) : null;
}

export class AppServerError extends Error {
  constructor(
    message: string,
    readonly code: number,
    readonly data?: unknown,
  ) {
    super(message);
    this.name = "AppServerError";
  }
}

export class CodexAppServerClient extends EventEmitter<ClientEvents> {
  readonly contextCompaction = "events";
  readonly provider: AgentProvider = "codex";
  readonly turnContext = true;
  readonly imageInput = (): boolean => true;
  readonly modelAddressVariable?: string;
  readonly cliVersion?: string;
  readonly #turnContext: TurnContext;
  readonly #executable: string;
  readonly #requestTimeoutMs: number;
  #decoder = new JsonLineDecoder();
  readonly #pending = new Map<RequestId, PendingRequest>();
  readonly #toolRequests = new Map<RequestId, { threadId: string; turnId: string; controller: AbortController }>();
  readonly #serverRequestIds = new Map<string, RequestId>();
  readonly #elicitations = new Map<RequestId, AbortController>();
  readonly #interruptedTurns = new Set<string>();
  readonly #openTurns = new Set<string>();
  readonly #liveTurns = new Set<string>();
  readonly #unsandboxedTurns = new Set<string>();
  readonly #stopWatches = new Map<string, { timer: ReturnType<typeof setTimeout>; requests: RequestId[] }>();
  readonly #abandonedTurns = new Map<string, { threadId: string; at: number }>();
  readonly #subagentParents = new Map<string, string>();
  readonly #stoppedParents = new Map<string, SubagentStop>();
  readonly #turnCommands = new Map<string, Map<string, string | null>>();
  readonly #commandStops = new Set<string>();
  readonly #stoppedSubagentTurns = new Map<string, { threadId: string; stop: SubagentStop }>();
  readonly #turnClocks = new Map<string, TurnClock>();
  readonly #continuations = new Map<string, CommandContinuation>();
  readonly #persistentThreads = new Set<string>();
  readonly #hostRequests = new Map<string, { threadId: string; turnKey: string }>();
  readonly #steers = new Map<string, SteerInFlight[]>();
  readonly #hearingModels = new Set<string>();
  readonly #turnModels = new Map<string, string>();
  readonly #userInputs = new Map<string, Set<string>>();
  readonly #threadClosings = new Map<string, Deferred.Deferred<void>>();
  readonly #failedMcpServers = new Map<string, Set<string>>();
  readonly #mcpReloadRetries = new Map<string, { at: number; delay: number }>();
  readonly #primedMcpThreads = new Set<string>();
  #mcpReload: Deferred.Deferred<void> | null = null;
  #stallCheck: { timer: ReturnType<typeof setInterval>; at: number } | null = null;
  #threadWork = 0;
  readonly #sandboxWarnings = new Map<string, string>();
  #linuxSandboxFailure: Fiber.Fiber<string | null | undefined> | null = null;
  #process: StreamedProcess | null = null;
  #ending: Fiber.Fiber<void> | null = null;
  #nextId = 1;
  #stopping = false;
  #probing = false;

  readonly #extraEnv: Readonly<Record<string, string>> | undefined;
  readonly #configOverrides: readonly string[];
  readonly #launchProcess: ProcessLaunch | undefined;

  constructor(
    executable: string,
    requestTimeoutMs = 30_000,
    extraEnv?: Readonly<Record<string, string>>,
    turnContext = new TurnContext(),
    configOverrides: readonly string[] = [],
    modelAddressVariable?: string,
    launchProcess?: ProcessLaunch,
    cliVersion?: string,
  ) {
    super();
    this.#launchProcess = launchProcess;
    if (cliVersion) this.cliVersion = cliVersion;
    this.#turnContext = turnContext;
    this.#executable = executable;
    this.#requestTimeoutMs = requestTimeoutMs;
    this.#extraEnv = extraEnv;
    this.#configOverrides = configOverrides;
    if (modelAddressVariable) this.modelAddressVariable = modelAddressVariable;
  }

  get running(): boolean {
    return this.#process !== null && this.#process.exitCode === null;
  }

  homeDirectory(): string {
    return codexHomeDirectory(codexEnvironment(this.#extraEnv));
  }

  start(): void {
    if (this.running) return;

    this.#stopping = false;
    this.#linuxSandboxFailure = null;
    this.#decoder = new JsonLineDecoder();
    this.#serverRequestIds.clear();
    this.#elicitations.clear();
    const target = cliSpawnTarget(this.#executable, [
      "app-server",
      ...this.#configOverrides.flatMap((override) => ["-c", override]),
      "--listen",
      "stdio://",
    ]);
    const child = startCodexProcess(target, codexEnvironment(this.#extraEnv), this.#launchProcess);
    this.#process = child;

    child.stdin.on("error", (error) => this.#fail(error, child));
    child.stdout.on("data", (chunk: Buffer) => {
      try {
        for (const message of this.#decoder.push(chunk)) this.#handleMessage(message);
      } catch (error) {
        this.#fail(
          error instanceof LineTooLongError ? error : new Error(`Codex protocol error: ${String(error)}`),
          child,
        );
      }
    });

    let lastRecord: string | null = null;
    let lastCrash: string | null = null;
    const diagnostics = createDiagnosticStream({
      redact: redactDiagnostic,
      emit: (message) => {
        lastRecord = message;
        if (CRASH_RECORD.test(message)) lastCrash = message;
        this.emit("diagnostic", message);
      },
    });
    child.stderr.on("data", (chunk: Buffer) => diagnostics.push(chunk.toString("utf8")));
    child.stderr.once("end", () => diagnostics.flush());
    child.stderr.once("close", () => diagnostics.flush());

    child.once("error", (error) => this.#fail(error, child));
    child.once("exit", (code, signal) => {
      if (signal) return this.#fail(new Error(`Codex App Server exited with signal ${signal}.`), child);
      if (code === 0) return this.#fail(new Error("Codex App Server exited with code 0."), child);
      const fail = () => {
        const detail = (lastCrash ?? lastRecord)?.replace(LOG_TIMESTAMP_PREFIX, "") ?? null;
        this.#fail(new AgentProcessExitError(`Codex App Server exited with code ${code ?? "unknown"}.`, detail), child);
      };
      if (child.stderr.readableEnded) return fail();
      const wait = setTimeout(fail, STDERR_END_WAIT_MS);
      child.stderr.once("end", () => {
        clearTimeout(wait);
        fail();
      });
    });
  }

  readonly stop = Effect.fn("CodexAppServer.stop")(function* (this: CodexAppServerClient) {
    const child = this.#process;
    if (!child) {
      if (this.#ending) yield* Fiber.join(this.#ending);
      return;
    }
    this.#stopping = true;
    const sandboxProbe = this.#linuxSandboxFailure;
    this.#linuxSandboxFailure = null;
    if (sandboxProbe) yield* Fiber.interrupt(sandboxProbe);
    this.#cancelToolRequests();
    this.#process = null;
    this.#resendOpenTurns();
    this.#forgetTurns();
    for (const pending of this.#pending.values()) pending.reject(new Error("Codex App Server stopped."));
    this.#pending.clear();
    child.stdin.end();
    yield* endCodexProcess(child);
  }, Effect.uninterruptible);

  readonly releaseThread = Effect.fn("CodexAppServer.releaseThread")(function* (
    this: CodexAppServerClient,
    threadId: string,
    resumes = false,
  ) {
    if (!resumes) this.#turnContext.forget(threadId);
    this.#forgetThreadMcpFailures(threadId);
    if (!this.running) return;
    const pending = this.#threadClosings.get(threadId);
    const closing = pending ?? Deferred.makeUnsafe<void>();
    this.#threadClosings.set(threadId, closing);
    const response = yield* this.request("thread/unsubscribe", { threadId }, decodeRecordResponse).pipe(
      Effect.onError(() =>
        Effect.sync(() => {
          if (!pending) this.#threadClosed(threadId);
        }),
      ),
    );
    if (response.status === "notLoaded" || (response.status === "notSubscribed" && !pending))
      this.#threadClosed(threadId);
  });

  #threadClosed(threadId: string): void {
    const closing = this.#threadClosings.get(threadId);
    if (!closing) return;
    this.#threadClosings.delete(threadId);
    Deferred.doneUnsafe(closing, Effect.void);
  }

  #forgetThreadMcpFailures(threadId: string): void {
    this.#failedMcpServers.delete(threadId);
    this.#mcpReloadRetries.delete(threadId);
    this.#primedMcpThreads.delete(threadId);
  }

  readonly reloadMcpServers = Effect.fn("CodexAppServer.reloadMcpServers")(function* (this: CodexAppServerClient) {
    if (!this.running || this.#failedMcpServers.size === 0) return;
    this.#mcpReloadRetries.clear();
    if (this.#mcpReload) yield* Deferred.await(this.#mcpReload);
    if (!this.running || this.#failedMcpServers.size === 0) return;
    yield* this.#runMcpServerReload();
  }).bind(this);

  readonly #reloadFailedMcpServers = Effect.fn("CodexAppServer.reloadFailedMcpServers")(function* (
    this: CodexAppServerClient,
    threadId: string,
  ) {
    const primed = this.#primedMcpThreads.has(threadId);
    if (!primed) this.#primedMcpThreads.add(threadId);
    if (!this.running) return;
    if (this.#mcpReload) {
      yield* Deferred.await(this.#mcpReload);
      return;
    }
    if (!primed) return;
    const failed = this.#failedMcpServers.get(threadId);
    if (!failed || failed.size === 0) return;
    const now = Date.now();
    const retry = this.#mcpReloadRetries.get(threadId);
    if (retry && now < retry.at) return;
    const delay = retry ? Math.min(retry.delay * 2, CODEX_MCP_RETRY_MS.max) : CODEX_MCP_RETRY_MS.first;
    this.#mcpReloadRetries.set(threadId, { at: now + delay, delay });
    logger.info("Codex reloads failed MCP servers before starting a turn.", {
      threadId,
      servers: [...failed],
    });
    yield* this.#runMcpServerReload();
  });

  readonly #runMcpServerReload = Effect.fn("CodexAppServer.runMcpServerReload")(function* (this: CodexAppServerClient) {
    if (!this.running) return;
    if (this.#mcpReload) {
      yield* Deferred.await(this.#mcpReload);
      return;
    }
    const reload = Deferred.makeUnsafe<void>();
    this.#mcpReload = reload;
    yield* this.#send("config/mcpServer/reload", {}, decodeRecordResponse, CODEX_MCP_RELOAD_TIMEOUT_MS).pipe(
      Effect.catch((failure) =>
        Effect.sync(() => {
          logger.warn("Codex could not reload MCP servers.", {
            message: failure.cause instanceof Error ? failure.cause.message : String(failure.cause),
          });
        }),
      ),
      Effect.ensuring(
        Effect.sync(() => {
          if (this.#mcpReload === reload) this.#mcpReload = null;
          Deferred.doneUnsafe(reload, Effect.void);
        }),
      ),
    );
  });

  #observeMcpStartupStatus(method: string, params: unknown): void {
    if (method !== "mcpServer/startupStatus/updated" || !isRecord(params)) return;
    const threadId = getString(params, "threadId");
    const name = getString(params, "name");
    const status = getString(params, "status");
    if (!threadId || !name) return;
    if (status === "failed") {
      const failed = this.#failedMcpServers.get(threadId) ?? new Set<string>();
      failed.add(name);
      this.#failedMcpServers.set(threadId, failed);
      return;
    }
    if (status === "ready") {
      const failed = this.#failedMcpServers.get(threadId);
      if (!failed) return;
      failed.delete(name);
      if (failed.size === 0) {
        this.#failedMcpServers.delete(threadId);
        this.#mcpReloadRetries.delete(threadId);
      }
    }
  }

  readonly holdsBackgroundWork = Effect.fn("CodexAppServer.holdsBackgroundWork")(function* (
    this: CodexAppServerClient,
    threadId: string,
  ) {
    const terminals = yield* this.request(
      "thread/backgroundTerminals/list",
      { threadId, limit: 1 },
      decodeBackgroundTerminals,
    );
    return terminals.data.length > 0;
  });

  readonly stopTurnCommands = Effect.fn("CodexAppServer.stopTurnCommands")(function* (
    this: CodexAppServerClient,
    threadId: string,
    turnId: string,
  ) {
    if (!this.running) return;
    const key = JSON.stringify([threadId, turnId]);
    const parentStop = this.#stoppedParents.get(threadId);
    if (parentStop?.key === key) parentStop.stopsCommands = true;
    if (this.#liveTurns.has(key) || this.#abandonedTurns.has(key)) this.#commandStops.add(key);
    const owned = new Map<string, ReadonlyMap<string, string | null>>();
    const ownCommands = this.#turnCommands.get(key);
    if (ownCommands) owned.set(threadId, new Map(ownCommands));
    for (const [childKey, child] of [...this.#stoppedSubagentTurns]) {
      if (child.stop.key !== key) continue;
      this.#stoppedSubagentTurns.delete(childKey);
      if (this.#liveTurns.has(childKey) || this.#abandonedTurns.has(childKey)) this.#commandStops.add(childKey);
      const commands = this.#turnCommands.get(childKey);
      if (commands) owned.set(child.threadId, new Map([...(owned.get(child.threadId) ?? []), ...commands]));
    }
    yield* Effect.forEach(owned, ([thread, commands]) => this.#endCommands(thread, commands), {
      concurrency: "unbounded",
      discard: true,
    });
  });

  readonly #endCommands = Effect.fn("CodexAppServer.endCommands")(function* (
    this: CodexAppServerClient,
    threadId: string,
    commands: ReadonlyMap<string, string | null>,
  ) {
    const processIds = new Set([...commands.values()].filter(isString));
    const ownedBy = (rows: readonly { itemId: string; processId: string }[]) =>
      rows.filter((row) => commands.has(row.itemId) || processIds.has(row.processId));
    const running = ownedBy(yield* this.#listTerminals(threadId));
    if (running.length === 0) return;
    yield* Effect.forEach(
      running,
      (row) =>
        this.request(
          "thread/backgroundTerminals/terminate",
          { threadId, processId: row.processId },
          decodeTerminateResponse,
        ),
      { concurrency: "unbounded", discard: true },
    );
    const left = ownedBy(yield* this.#listTerminals(threadId)).length;
    if (left > 0)
      return yield* Effect.fail(
        new ProviderClientOperationError({
          cause: new Error(`Codex kept ${left} commands of a stopped turn running.`),
        }),
      );
  });

  readonly #listTerminals = Effect.fn("CodexAppServer.listTerminals")(function* (
    this: CodexAppServerClient,
    threadId: string,
  ) {
    const rows: { itemId: string; processId: string }[] = [];
    const seen = new Set<string>();
    let cursor: string | null = null;
    do {
      const page: ReturnType<typeof decodeBackgroundTerminalPage> = yield* this.request(
        "thread/backgroundTerminals/list",
        cursor === null ? { threadId } : { threadId, cursor },
        decodeBackgroundTerminalPage,
      );
      rows.push(...page.data);
      cursor = page.nextCursor ?? null;
      if (cursor !== null) {
        if (seen.has(cursor))
          return yield* new ProviderClientOperationError({
            cause: new Error("Codex repeated a terminal list cursor."),
          });
        seen.add(cursor);
      }
    } while (cursor !== null);
    return rows;
  });

  #trackTurnCommand(method: string, params: unknown, turnKey: string | null): void {
    if (turnKey === null || !isRecord(params) || !isString(params.threadId)) return;
    if (method === "turn/completed") {
      this.#commandStops.delete(turnKey);
      if (!this.#turnCommands.has(turnKey)) this.#stoppedSubagentTurns.delete(turnKey);
      return;
    }
    const item = params.item;
    if (
      (method !== "item/started" && method !== "item/completed") ||
      !isRecord(item) ||
      item.type !== "commandExecution" ||
      !isString(item.id)
    )
      return;
    const commands = this.#turnCommands.get(turnKey) ?? new Map<string, string | null>();
    const processId = isString(item.processId) ? item.processId : null;
    if (method === "item/completed") commands.delete(item.id);
    else commands.set(item.id, processId);
    if (commands.size > 0) this.#turnCommands.set(turnKey, commands);
    else {
      this.#turnCommands.delete(turnKey);
      this.#stoppedSubagentTurns.delete(turnKey);
    }
    if (method !== "item/started" || !this.#commandStops.has(turnKey)) return;
    this.#endLateCommands(params.threadId, new Map([[item.id, processId]]));
  }

  #endLateCommands(threadId: string, commands: ReadonlyMap<string, string | null>): void {
    Effect.runFork(
      this.#endCommands(threadId, commands).pipe(
        Effect.timeout("5 seconds"),
        Effect.catch((failure) =>
          Effect.sync(() =>
            logger.warn("Codex started a command after its turn stopped, and it could not be stopped.", {
              error: failure instanceof ProviderClientOperationError ? failure.cause : failure,
            }),
          ),
        ),
      ),
    );
  }

  #forgetThreadCommands(threadId: string): void {
    this.#stoppedParents.delete(threadId);
    const prefix = threadKeyPrefix(threadId);
    for (const keys of [this.#turnCommands, this.#commandStops, this.#stoppedSubagentTurns])
      for (const key of [...keys.keys()]) if (key.startsWith(prefix)) keys.delete(key);
    for (const [key, child] of [...this.#stoppedSubagentTurns])
      if (child.stop.key.startsWith(prefix)) this.#stoppedSubagentTurns.delete(key);
  }

  readonly replaceForNextTurn = Effect.fn("CodexAppServer.replaceForNextTurn")(function* (
    this: CodexAppServerClient,
    threadIds: readonly string[],
  ) {
    if (!this.#holdsOnlyAbandonedTurns()) return false;
    const since = Math.min(...[...this.#abandonedTurns.values()].map(({ at }) => at));
    if (Date.now() - since >= ABANDONED_PROCESS_BACKGROUND_HOLD_MS) return true;
    const stopped = this.#abandonedThreads();
    const checks = yield* Effect.forEach(
      threadIds.filter((threadId) => !stopped.has(threadId)),
      (threadId) => Effect.result(this.holdsBackgroundWork(threadId)),
      { concurrency: "unbounded" },
    );
    if (checks.some((background) => Result.isFailure(background) || background.success)) return false;
    return this.#holdsOnlyAbandonedTurns();
  });

  blockedThreads(): ReadonlySet<string> {
    return this.#abandonedThreads();
  }

  #abandonedThreads(): ReadonlySet<string> {
    return new Set([...this.#abandonedTurns.values()].map(({ threadId }) => threadId));
  }

  #holdsOnlyAbandonedTurns(): boolean {
    return (
      this.running &&
      this.#abandonedTurns.size > 0 &&
      this.#liveTurns.size === 0 &&
      this.#openTurns.size === 0 &&
      this.#threadWork === 0
    );
  }

  readonly archiveThread = Effect.fn("CodexAppServer.archiveThread")(function* (
    this: CodexAppServerClient,
    threadId: string,
  ) {
    if (!this.running) return;
    yield* this.request("thread/archive", { threadId }, decodeRecordResponse);
  });

  readonly newestTurnId = Effect.fn("CodexAppServer.newestTurnId")(function* (
    this: CodexAppServerClient,
    threadId: string,
  ) {
    const page = yield* this.request(
      "thread/turns/list",
      { threadId, limit: 1, sortDirection: "desc", itemsView: "notLoaded" },
      decodeTurnHistoryPage,
    );
    return page.data[0]?.id ?? null;
  });

  readonly nameThread = Effect.fn("CodexAppServer.nameThread")(function* (
    this: CodexAppServerClient,
    threadId: string,
    name: string,
  ) {
    if (!this.running) return;
    yield* this.request("thread/name/set", { threadId, name }, decodeRecordResponse);
  });

  readonly threadProjectId = Effect.fn("CodexAppServer.threadProjectId")(function* (
    this: CodexAppServerClient,
    threadId: string,
  ) {
    if (!this.running) return null;
    const read = yield* this.request("thread/read", { threadId, includeTurns: false }, decodeRecordResponse);
    return getString(getRecord(read, "thread"), "projectId") || null;
  });

  readonly readHistory = Effect.fn("CodexAppServer.readHistory")(function* (
    this: CodexAppServerClient,
    request: ProviderHistoryRequest,
    consume: ProviderHistoryConsumer,
  ) {
    let cursor: string | undefined;
    const seenTurnCursors = new Set<string>();
    while (true) {
      const page = yield* this.request(
        "thread/turns/list",
        {
          threadId: request.threadId,
          limit: PROVIDER_HISTORY_PAGE_SIZE,
          sortDirection: "desc",
          itemsView: "notLoaded",
          ...(cursor === undefined ? {} : { cursor }),
        },
        decodeTurnHistoryPage,
      );

      for (const turn of page.data) {
        if (request.items === "none") {
          if (!(yield* consume(toHistoryFragment(turn, [], true)))) return;
          continue;
        }

        let itemCursor: string | undefined;
        const seenItemCursors = new Set<string>();
        let itemOffset = 0;
        while (true) {
          const itemPage = yield* this.request(
            "thread/items/list",
            {
              threadId: request.threadId,
              turnId: turn.id,
              limit: PROVIDER_HISTORY_PAGE_SIZE,
              sortDirection: "asc",
              ...(itemCursor === undefined ? {} : { cursor: itemCursor }),
            },
            decodeItemHistoryPage,
          );
          if (itemPage.data.some((entry) => entry.turnId !== turn.id)) {
            return yield* new ProviderClientOperationError({
              cause: new Error("Codex returned an item for the wrong turn."),
            });
          }
          const complete = itemPage.nextCursor === null;
          if (
            !(yield* consume(
              toHistoryFragment(
                turn,
                itemPage.data.map((entry) => entry.item),
                complete,
                itemOffset,
              ),
            ))
          )
            return;
          itemOffset += itemPage.data.length;
          if (complete) break;
          const nextItemCursor = freshCursor(itemPage.nextCursor, itemCursor, seenItemCursors, "item");
          if (nextItemCursor instanceof ProviderClientOperationError) return yield* nextItemCursor;
          itemCursor = nextItemCursor;
        }
      }

      if (page.nextCursor === null) return;
      const nextTurnCursor = freshCursor(page.nextCursor, cursor, seenTurnCursors, "turn");
      if (nextTurnCursor instanceof ProviderClientOperationError) return yield* nextTurnCursor;
      cursor = nextTurnCursor;
    }
  });

  readonly #sessionTargets = Effect.fn("CodexAppServer.sessionTargets")(
    function* (
      this: CodexAppServerClient,
      threadId: string,
      turnId: string,
      candidates: ReadonlyMap<string, string>,
      reason: "stop" | "stall" | "steer",
      listed?: readonly unknown[],
    ) {
      const [read, terminals] = yield* Effect.all(
        [
          this.#send("thread/read", { threadId, includeTurns: false }, decodeRecordResponse, 1_000),
          listed
            ? Effect.succeed({ data: listed })
            : this.#send("thread/backgroundTerminals/list", { threadId, limit: 100 }, decodeBackgroundTerminals, 1_000),
        ],
        { concurrency: "unbounded" },
      );
      const thread = getRecord(read, "thread");
      const path = getString(thread, "path");
      if (!path || getString(thread, "id") !== threadId) return [];
      return yield* sessionWaitTargets(
        this.homeDirectory(),
        path,
        threadId,
        turnId,
        terminals.data,
        candidates,
        reason,
      );
    },
    Effect.timeoutOrElse({ duration: "1 second", orElse: () => Effect.succeed([]) }),
    Effect.orElseSucceed(() => []),
  );

  readonly request = Effect.fn("CodexAppServer.request")(function* <T>(
    this: CodexAppServerClient,
    method: string,
    params: unknown,
    decoder: ResponseDecoder<T>,
    timeoutMs = this.#requestTimeoutMs,
  ) {
    if (method === "turn/start") {
      const turnThreadId = getString(params, "threadId");
      if (turnThreadId && !this.#abandonedThreads().has(turnThreadId))
        yield* this.#reloadFailedMcpServers(turnThreadId);
    }
    if (method === "turn/steer" && isRecord(params) && isString(params.threadId)) {
      const continuation = this.#continuations.get(params.threadId);
      if (continuation?.moving && continuation.turnId === params.expectedTurnId)
        yield* Deferred.await(continuation.moving.ready);
    }
    if (method === "turn/interrupt") {
      const key = notificationTurnKey(params);
      const clock = key ? this.#turnClocks.get(key) : undefined;
      const child = this.#process;
      const targets = clock?.commands.stopTargets() ?? [];
      const candidates = clock?.commands.waitCandidates();
      const continuation = clock && this.#continuations.get(clock.threadId);
      if (key && clock && continuation?.moving && continuation.turnId === clock.turnId) {
        this.#interruptedTurns.add(key);
        this.#watchStop(clock.threadId, clock.turnId, null, child);
        targets.push(...continuation.moving.polled);
        yield* Deferred.await(continuation.moving.ready);
      }
      const response =
        key && clock && !this.#liveTurns.has(key)
          ? yield* Effect.try({ try: () => decoder({}), catch: (cause) => new ProviderClientOperationError({ cause }) })
          : yield* this.#send(method, params, decoder, timeoutMs);
      if (clock && child === this.#process && candidates?.size) {
        const extra = yield* this.#sessionTargets(
          clock.threadId,
          continuation?.activeId ?? clock.turnId,
          candidates,
          "stop",
        );
        targets.push(...extra);
      }
      if (clock && child === this.#process) {
        yield* Effect.forEach(
          new Set(targets),
          (processId) =>
            this.#send(
              "thread/backgroundTerminals/terminate",
              { threadId: clock.threadId, processId },
              decodeRecordResponse,
              CODEX_STOP_GRACE_MS,
            ).pipe(Effect.catch(() => Effect.sync(() => logger.warn("Codex could not stop a command.")))),
          { concurrency: "unbounded", discard: true },
        );
      }
      return response;
    }
    const threadId = method === "thread/resume" ? getString(params, "threadId") : null;
    if (!threadId) return yield* this.#send(method, params, decoder, timeoutMs);
    this.#forgetThreadMcpFailures(threadId);
    const resumed = yield* Effect.result(this.#send(method, params, decoder, timeoutMs));
    if (Result.isFailure(resumed)) {
      if (!isThreadClosing(resumed.failure.cause, threadId)) return yield* resumed.failure;
      const closing = this.#threadClosings.get(threadId);
      if (closing) yield* Deferred.await(closing).pipe(Effect.timeoutOption(CODEX_THREAD_CLOSE_WAIT_MS));
      this.#forgetThreadMcpFailures(threadId);
    }
    const response = Result.isSuccess(resumed)
      ? resumed.success
      : yield* this.#send(method, params, decoder, timeoutMs);
    this.#threadClosed(threadId);
    return response;
  });

  readonly #send = Effect.fn("CodexAppServer.send")(function* <T>(
    this: CodexAppServerClient,
    method: string,
    params: unknown,
    decoder: ResponseDecoder<T>,
    timeoutMs: number,
    continuing = false,
  ) {
    const id = this.#nextId++;
    const child = this.#process;
    let answered = false;
    if ((method === "turn/start" || method === "turn/steer") && isRecord(params) && isString(params.threadId)) {
      if (this.#abandonedThreads().has(params.threadId))
        return yield* Effect.fail(new ProviderClientOperationError({ cause: new ProviderSessionBusyError("Codex") }));
      if (method === "turn/start" && isString(params.effort))
        this.#notePersistentEffort(params.threadId, params.effort);
    }
    let counted = false;
    const steer = this.#trackSteer(method, params);
    return yield* Effect.callback<T, ProviderClientOperationError>((resume) => {
      if (THREAD_WORK_METHODS.has(method)) {
        this.#threadWork += 1;
        counted = true;
      }
      this.#pending.set(id, {
        resolve: (value) => {
          answered = true;
          if (!continuing) this.#trackTurnContext(method, params, value);
          if (steer) {
            this.#acceptSteer(steer);
            if (
              isRecord(value) &&
              isString(value.turnId) &&
              value.turnId === this.#continuations.get(steer.threadId)?.activeId
            )
              value = { ...value, turnId: steer.turnId };
          }
          resume(
            Effect.try({
              try: () =>
                decoder(
                  method === "model/list" && isRecord(value) ? withListedModelIds(value, this.#hearingModels) : value,
                ),
              catch: (cause) => new ProviderClientOperationError({ cause }),
            }),
          );
        },
        reject: (cause) => resume(Effect.fail(new ProviderClientOperationError({ cause }))),
      });
      try {
        const wireParams = continuing ? params : this.#wireParams(method, params);
        this.#write({ method, id, params: isRecord(wireParams) ? withProviderModel(wireParams) : wireParams });
        if (
          !continuing &&
          method === "turn/interrupt" &&
          isRecord(params) &&
          isString(params.threadId) &&
          isString(params.turnId)
        ) {
          const stop = JSON.stringify([params.threadId, params.turnId]);
          this.#interruptedTurns.add(stop);
          this.#cancelToolRequests(params.threadId, params.turnId);
          this.#watchStop(params.threadId, params.turnId, id, child);
          const parent = this.#stoppedSubagentTurns.get(stop)?.stop;
          if (parent?.stopsCommands) this.#stoppedSubagentTurns.delete(stop);
          this.#stopSubagentsOf(params.threadId, parent ?? { key: stop, stopsCommands: false });
        }
      } catch (cause) {
        resume(Effect.fail(new ProviderClientOperationError({ cause })));
      }
      return Effect.sync(() => this.#pending.delete(id));
    }).pipe(
      Effect.timeoutOrElse({
        duration: timeoutMs,
        orElse: () =>
          Effect.sync(() => this.#checkAnswering(child, timeoutMs)).pipe(
            Effect.andThen(
              Effect.fail(new ProviderClientOperationError({ cause: new RequestTimeoutError("Codex", method) })),
            ),
          ),
      }),
      Effect.ensuring(
        Effect.sync(() => {
          this.#pending.delete(id);
          if (counted) this.#threadWork -= 1;
          if (steer && !answered) this.#dropSteer(steer);
          if (method === "turn/start" && !answered && isRecord(params) && isString(params.threadId))
            this.#turnContext.resend(params.threadId);
        }),
      ),
    );
  });

  #trackSteer(method: string, params: unknown): SteerInFlight | null {
    if (
      method !== "turn/steer" ||
      !isRecord(params) ||
      !isString(params.threadId) ||
      !isString(params.expectedTurnId) ||
      !isString(params.clientUserMessageId)
    )
      return null;
    const steer: SteerInFlight = {
      threadId: params.threadId,
      turnId: params.expectedTurnId,
      deliveryId: params.clientUserMessageId,
      text: inputText(params.input),
      ...(params.steerDuringCommand === true && Array.isArray(params.input) ? { input: params.input } : {}),
      accepted: false,
      turnEnd: "running",
    };
    const key = JSON.stringify([steer.threadId, steer.turnId]);
    this.#steers.set(key, [...(this.#steers.get(key) ?? []), steer]);
    return steer;
  }

  #acceptSteer(steer: SteerInFlight): void {
    steer.accepted = true;
    const clock = this.#turnClocks.get(JSON.stringify([steer.threadId, steer.turnId]));
    if (clock) {
      clock.commands.messageAccepted();
      if (steer.input) this.#scheduleCommandWake(clock);
    }
    if (steer.turnEnd !== "unread") return;
    this.emit("notification", {
      method: "openbot/unread-steers",
      params: { threadId: steer.threadId, turnId: steer.turnId, unreadSteers: [steer.deliveryId] },
    });
  }

  #scheduleCommandWake(clock: TurnClock): void {
    if (clock.wake && !clock.wake.pollUnsafe()) return;
    if (this.#continuations.get(clock.threadId)?.moving || !clock.commands.groupFor(clock.openItems)) return;
    clock.wake = Effect.runFork(this.#wakeCommand(clock));
  }

  #canWakeCommand(key: string, clock: TurnClock): boolean {
    const pending = this.#steers.get(key);
    return (
      this.#turnClocks.get(key) === clock &&
      !this.#interruptedTurns.has(key) &&
      !this.#continuations.get(clock.threadId)?.moving &&
      !clock.retrying &&
      !clock.responding &&
      !!pending?.length &&
      pending.every((message) => message.accepted && message.input) &&
      ![...this.#hostRequests.values()].some((request) => request.turnKey === key) &&
      ![...this.#turnClocks.values()].some(
        (other) => other !== clock && this.#isSubagentOf(other.threadId, clock.threadId),
      )
    );
  }

  readonly #liveCommandGroup = Effect.fn("CodexAppServer.liveCommandGroup")(function* (
    this: CodexAppServerClient,
    clock: TurnClock,
  ) {
    const terminals = yield* this.#send(
      "thread/backgroundTerminals/list",
      { threadId: clock.threadId, limit: 100 },
      decodeBackgroundTerminals,
      2_000,
    ).pipe(Effect.result);
    if (Result.isFailure(terminals)) return;
    const group = clock.commands.groupFor(clock.openItems);
    if (
      !group?.active.every(({ sessionId, itemId }) =>
        terminals.success.data.some(
          (terminal) => getString(terminal, "processId") === sessionId && getString(terminal, "itemId") === itemId,
        ),
      )
    )
      return;
    return { ...group, terminals: terminals.success.data };
  });

  readonly #wakeCommand = Effect.fn("CodexAppServer.wakeCommand")(function* (
    this: CodexAppServerClient,
    clock: TurnClock,
  ) {
    const { threadId, turnId } = clock;
    const key = JSON.stringify([threadId, turnId]);
    yield* Effect.sleep(CODEX_STEER_GRACE_MS);
    if (!this.#canWakeCommand(key, clock) || !clock.commands.groupFor(clock.openItems)) return;
    const group = yield* this.#liveCommandGroup(clock);
    if (!group || !this.#canWakeCommand(key, clock)) return;
    const activeId = this.#continuations.get(threadId)?.activeId ?? turnId;
    const yielded = group.active.filter((command) => command.nativeWait !== "initial");
    const polled = yielded.length
      ? yield* this.#sessionTargets(
          threadId,
          activeId,
          new Map(yielded.map((command) => [command.itemId, command.sessionId])),
          "steer",
          group.terminals,
        )
      : [];
    const triggeringDeliveryId = this.#steers.get(key)?.[0]?.deliveryId;
    if (
      !triggeringDeliveryId ||
      !this.#canWakeCommand(key, clock) ||
      !group.active.some(
        (command) => !command.result && (command.nativeWait === "initial" || polled.includes(command.sessionId)),
      )
    )
      return;
    const continuation: CommandContinuation = this.#continuations.get(threadId) ?? {
      turnId,
      activeId: turnId,
      ids: new Set([turnId]),
    };
    const moving = {
      interrupted: Deferred.makeUnsafe<DynamicRecord | null>(),
      ready: Deferred.makeUnsafe<void>(),
      polled,
    };
    continuation.moving = moving;
    this.#continuations.set(threadId, continuation);
    const captured = group.sessions.filter((command) => !command.keepOutput);
    for (const command of captured) command.keepOutput = true;
    try {
      const interrupt = yield* this.#send(
        "turn/interrupt",
        { threadId, turnId: continuation.activeId },
        decodeRecordResponse,
        CODEX_STOP_GRACE_MS,
        true,
      ).pipe(Effect.result);
      if (Result.isFailure(interrupt) && !Deferred.isDoneUnsafe(moving.interrupted)) return;
      const ended = yield* Deferred.await(moving.interrupted).pipe(
        Effect.timeoutOrElse({ duration: CODEX_STOP_GRACE_MS, orElse: () => Effect.succeed(null) }),
      );
      if (this.#turnClocks.get(key) !== clock) return;
      if (!ended) {
        if (this.#interruptedTurns.has(key)) this.#abandonStoppedTurn(threadId, turnId, this.#process);
        return;
      }
      if (this.#interruptedTurns.has(key)) {
        delete continuation.moving;
        this.#handleMessage({ method: "turn/completed", params: ended });
        return;
      }
      for (const command of group.active) {
        if (group.foreground.includes(command) || polled.includes(command.sessionId)) command.nativeWait = "steered";
      }
      const deliveries = [...(this.#steers.get(key) ?? [])];
      continuation.deliveries = deliveries;
      const input = [
        {
          type: "text",
          text: codexCommandSteerNote(
            group.foreground.map((command) => command.sessionId),
            group.candidates.map((command) => command.sessionId),
          ),
        },
        ...this.#heardInput(
          this.#turnModels.get(threadId),
          deliveries.flatMap((message) => message.input ?? []),
        ),
      ];
      const started = yield* this.#send(
        "turn/start",
        {
          threadId,
          input,
          clientUserMessageId: deliveries[0]?.deliveryId ?? triggeringDeliveryId,
          parentTurnId: activeId,
          rootTurnId: turnId,
        },
        decodeRecordResponse,
        this.#requestTimeoutMs,
        true,
      ).pipe(Effect.result);
      if (this.#turnClocks.get(key) !== clock) return;
      const nextId = Result.isSuccess(started) ? getString(getRecord(started.success, "turn"), "id") : null;
      if (nextId) {
        continuation.activeId = nextId;
        continuation.ids.add(nextId);
      } else if (continuation.activeId === getString(getRecord(ended, "turn"), "id")) {
        delete continuation.moving;
        this.#handleMessage({ method: "turn/completed", params: ended });
      }
    } finally {
      if (!Deferred.isDoneUnsafe(moving.interrupted)) for (const command of captured) command.keepOutput = false;
      delete continuation.moving;
      Deferred.doneUnsafe(moving.ready, Effect.void);
    }
  });

  readonly waitForCommands = Effect.fn("CodexAppServer.waitForCommands")(function* (
    this: CodexAppServerClient,
    threadId: string,
    turnId: string,
    target: CommandWaitTarget,
  ) {
    const key = JSON.stringify([threadId, turnId]);
    const commands = this.#turnClocks.get(key)?.commands;
    if (!commands)
      return "sessionIds" in target ? target.sessionIds.map((sessionId) => ({ sessionId })) : ("check_output" as const);
    return yield* commands.wait(target, () => this.#steers.get(key)?.some((steer) => steer.accepted) ?? false);
  });

  #dropSteer(steer: SteerInFlight): void {
    const key = JSON.stringify([steer.threadId, steer.turnId]);
    const steers = this.#steers.get(key)?.filter((candidate) => candidate !== steer);
    if (steers?.length) this.#steers.set(key, steers);
    else this.#steers.delete(key);
  }

  #takeSteer(method: string, params: unknown, turnKey: string | null): void {
    if ((method !== "item/started" && method !== "item/completed") || turnKey === null || !isRecord(params)) return;
    const item = params.item;
    if (!isRecord(item) || item.type !== "userMessage" || !isString(item.id)) return;
    const inputs = this.#userInputs.get(turnKey) ?? new Set<string>();
    if (inputs.has(item.id)) return;
    inputs.add(item.id);
    this.#userInputs.set(turnKey, inputs);
    const steers = this.#steers.get(turnKey);
    if (!steers) return;
    const continuation = isString(params.threadId) ? this.#continuations.get(params.threadId) : undefined;
    if (continuation?.deliveries) {
      for (const delivery of continuation.deliveries) this.#dropSteer(delivery);
      delete continuation.deliveries;
      return;
    }
    const text = inputText(item.content);
    const matched = steers.findIndex((steer) => steer.text === text);
    const taken = matched >= 0 ? matched : inputs.size > 1 ? 0 : -1;
    if (taken >= 0) steers.splice(taken, 1);
  }

  #withUnreadSteers(params: unknown, turnKey: string | null): unknown {
    if (turnKey === null) return params;
    const steers = this.#steers.get(turnKey) ?? [];
    this.#steers.delete(turnKey);
    this.#userInputs.delete(turnKey);
    const stopped = this.#interruptedTurns.has(turnKey);
    for (const steer of steers) steer.turnEnd = stopped ? "stopped" : "unread";
    const unreadSteers = stopped ? [] : steers.filter((steer) => steer.accepted).map((steer) => steer.deliveryId);
    if (unreadSteers.length === 0 || !isRecord(params) || !isRecord(params.turn)) return params;
    return { ...params, turn: { ...params.turn, unreadSteers } };
  }

  notify(method: string, params: unknown = {}): void {
    this.#write({ method, params });
  }

  respond(id: RequestId, result: unknown): void {
    const codexId = this.#takeServerRequestId(id);
    if (codexId !== undefined) this.#write({ id: codexId, result });
  }

  respondError(id: RequestId, error: RpcError): void {
    const codexId = this.#takeServerRequestId(id);
    if (codexId !== undefined) this.#write({ id: codexId, error });
  }

  #wireParams(method: string, params: unknown): unknown {
    if (method === "thread/start") return withoutTurnContextParams(params);
    if (method === "thread/resume") return { ...withoutTurnContextParams(params), excludeTurns: true };
    if (!isRecord(params) || !isString(params.threadId)) return params;
    const continuation = this.#continuations.get(params.threadId);
    if (method === "turn/interrupt" && continuation && params.turnId === continuation.turnId)
      return { ...params, turnId: continuation.activeId };
    if (!Array.isArray(params.input)) return params;
    if (method === "turn/steer") {
      const { steerDuringCommand: _steerDuringCommand, ...steer } = params;
      return {
        ...steer,
        ...(continuation && params.expectedTurnId === continuation.turnId
          ? { expectedTurnId: continuation.activeId }
          : {}),
        input: this.#heardInput(this.#turnModels.get(params.threadId), params.input),
      };
    }
    if (method !== "turn/start") return params;
    if (isString(params.model)) this.#turnModels.set(params.threadId, params.model);
    const blocks = this.#turnContext.take(params.threadId, params);
    const input = this.#heardInput(isString(params.model) ? params.model : undefined, params.input);
    const {
      openBotApiReference: _reference,
      openBotStopNote: _stopNote,
      userLanguageSample: _languageSample,
      ...wire
    } = params;
    return { ...wire, input: [...blocks.map((text) => ({ type: "text", text })), ...input] };
  }

  #heardInput(model: string | undefined, input: readonly unknown[]): unknown[] {
    const hears = model !== undefined && this.#hearingModels.has(model);
    return input.map((item) => {
      if (!isVoiceMention(item)) return item;
      return hears ? { type: "localAudio", path: item.path } : { type: "mention", name: item.name, path: item.path };
    });
  }

  #trackTurnContext(method: string, params: unknown, result: unknown): void {
    if (method === "thread/start") {
      const thread = isRecord(result) ? result.thread : undefined;
      if (!isRecord(thread) || !isString(thread.id)) return;
      this.#turnContext.set(thread.id, params, false);
      return;
    }
    if (!isRecord(params) || !isString(params.threadId)) return;
    if (method === "turn/start") {
      this.#openTurns.add(params.threadId);
      const turn = isRecord(result) ? result.turn : undefined;
      if (!isRecord(turn) || !isString(turn.id)) return;
      const turnKey = JSON.stringify([params.threadId, turn.id]);
      this.#liveTurns.add(turnKey);
      if (isRecord(params.sandboxPolicy) && params.sandboxPolicy.type === "dangerFullAccess")
        this.#unsandboxedTurns.add(turnKey);
      if (
        process.platform === "linux" &&
        isString(params.cwd) &&
        isRecord(params.sandboxPolicy) &&
        params.sandboxPolicy.type === "workspaceWrite"
      )
        this.#checkLinuxSandbox(params.threadId, turn.id, params.cwd);
    } else if (method === "thread/resume") {
      this.#turnContext.set(params.threadId, params, true);
    } else if (method === "thread/archive" || method === "thread/delete") {
      this.#turnContext.forget(params.threadId);
      this.#forgetThreadMcpFailures(params.threadId);
      this.#persistentThreads.delete(params.threadId);
      this.#turnModels.delete(params.threadId);
    } else if (method === "thread/revert") this.#turnContext.resend(params.threadId);
  }

  #observeTurnContext(method: string, params: unknown): void {
    if (!isRecord(params) || !isString(params.threadId)) return;
    if (method === "turn/completed") this.#openTurns.delete(params.threadId);
    const failed = method === "turn/completed" && isRecord(params.turn) && params.turn.status === "failed";
    const compacted =
      method === "thread/compacted" ||
      (method === "item/completed" && isRecord(params.item) && params.item.type === "contextCompaction");
    if (compacted) this.#turnContext.noteCompaction(params.threadId);
    else if (failed) this.#turnContext.resend(params.threadId);
  }

  #warnSandboxFailure(method: string, params: unknown): void {
    if (!isRecord(params) || !isString(params.threadId)) return;
    const { threadId } = params;
    if (method === "turn/completed") {
      if (isRecord(params.turn) && params.turn.id === this.#sandboxWarnings.get(threadId))
        this.#sandboxWarnings.delete(threadId);
      return;
    }
    const item = params.item;
    if (
      method !== "item/completed" ||
      !isString(params.turnId) ||
      !isRecord(item) ||
      item.type !== "commandExecution" ||
      item.status !== "failed" ||
      !isString(item.aggregatedOutput) ||
      !(WINDOWS_SANDBOX_FAILURE.test(item.aggregatedOutput) || LINUX_SANDBOX_FAILURE.test(item.aggregatedOutput)) ||
      this.#sandboxWarnings.get(threadId) === params.turnId ||
      this.#unsandboxedTurns.has(JSON.stringify([threadId, params.turnId]))
    )
      return;
    this.#warnSandboxUnavailable(threadId, params.turnId);
  }

  #checkLinuxSandbox(threadId: string, turnId: string, cwd: string): void {
    const child = this.#process;
    const turnKey = JSON.stringify([threadId, turnId]);
    this.#linuxSandboxFailure ??= Effect.runFork(
      linuxSandboxFailure(this.#executable, codexEnvironment(this.#extraEnv), cwd),
    );
    const probe = this.#linuxSandboxFailure;
    Effect.runFork(
      Fiber.join(probe).pipe(
        Effect.tap((failure) =>
          Effect.sync(() => {
            if (failure === undefined && this.#linuxSandboxFailure === probe) this.#linuxSandboxFailure = null;
            if (typeof failure !== "string" || this.#process !== child || !this.#liveTurns.has(turnKey)) return;
            if (this.#sandboxWarnings.get(threadId) !== turnId) this.#warnSandboxUnavailable(threadId, turnId);
          }),
        ),
      ),
    );
  }

  #warnSandboxUnavailable(threadId: string, turnId: string): void {
    this.#sandboxWarnings.set(threadId, turnId);
    this.emit("notification", {
      method: "warning",
      params: { threadId, turnId, message: sourceText("error.agent.codexSandboxUnavailable") },
    });
  }

  #resendOpenTurns(): void {
    for (const threadId of this.#openTurns) this.#turnContext.resend(threadId);
    this.#openTurns.clear();
  }

  #takeServerRequestId(id: RequestId): RequestId | undefined {
    this.#toolRequests.delete(id);
    this.#elicitations.delete(id);
    if (!isString(id)) return undefined;
    const host = this.#hostRequests.get(id);
    this.#hostRequests.delete(id);
    if (host) this.#noteTurnActivity(host.threadId);
    const codexId = this.#serverRequestIds.get(id);
    this.#serverRequestIds.delete(id);
    return codexId;
  }

  #releaseResolvedElicitation(params: unknown): void {
    if (!isRecord(params) || (!isString(params.requestId) && !isNumber(params.requestId))) return;
    for (const [id, controller] of this.#elicitations) {
      if (!isString(id) || this.#serverRequestIds.get(id) !== params.requestId) continue;
      this.#takeServerRequestId(id);
      controller.abort();
    }
  }

  #write(message: unknown): void {
    if (!this.running || !this.#process) {
      throw new ProviderStoppedError("Codex", "Codex App Server is not running.");
    }
    this.#process.stdin.write(`${JSON.stringify(message)}\n`);
  }

  #commandMessage(message: RpcMessage): RpcMessage | null {
    if (!("method" in message) || !isRecord(message.params) || !isString(message.params.threadId)) return message;
    const { method, params } = message;
    const continuation = this.#continuations.get(message.params.threadId);
    if (!continuation) return message;
    const turn = getRecord(params, "turn");
    const id = getString(params, "turnId") ?? getString(turn, "id");
    if (!id) return message;
    if (method === "turn/started" && continuation.ids.has(id)) return null;
    if (method === "turn/started" && continuation.moving && Deferred.isDoneUnsafe(continuation.moving.interrupted)) {
      continuation.activeId = id;
      continuation.ids.add(id);
      return null;
    }
    if (!continuation.ids.has(id)) return message;
    if (method === "turn/completed") {
      if (id !== continuation.activeId) return null;
      if (
        turn?.status === "interrupted" &&
        continuation.moving &&
        !this.#interruptedTurns.has(JSON.stringify([params.threadId, continuation.turnId])) &&
        !Deferred.isDoneUnsafe(continuation.moving.interrupted)
      ) {
        Deferred.doneUnsafe(continuation.moving.interrupted, Effect.succeed(params));
        return null;
      }
    }
    if (id === continuation.turnId) return message;
    return {
      ...message,
      params: {
        ...params,
        ...(params.turnId === id ? { turnId: continuation.turnId } : {}),
        ...(turn?.id === id ? { turn: { ...turn, id: continuation.turnId } } : {}),
      },
    };
  }

  #handleMessage(wireMessage: RpcMessage): void {
    const message = this.#commandMessage(wireMessage);
    if (!message) return;
    if ("method" in message) {
      if ("id" in message) {
        const requestTurn = notificationTurnKey(message.params);
        if (requestTurn !== null && this.#abandonedTurns.has(requestTurn)) {
          this.#write({ id: message.id, error: { code: -32_000, message: "OpenBot stopped this turn." } });
          return;
        }
        const id = randomUUID();
        this.#serverRequestIds.set(id, message.id);
        if (requestTurn !== null && isRecord(message.params) && isString(message.params.threadId))
          this.#hostRequests.set(id, { threadId: message.params.threadId, turnKey: requestTurn });
        let signal: AbortSignal | undefined;
        if (
          message.method === "item/tool/call" &&
          isRecord(message.params) &&
          isString(message.params.threadId) &&
          isString(message.params.turnId)
        ) {
          const controller = new AbortController();
          this.#toolRequests.set(id, {
            threadId: message.params.threadId,
            turnId: message.params.turnId,
            controller,
          });
          signal = controller.signal;
          if (this.#interruptedTurns.has(JSON.stringify([message.params.threadId, message.params.turnId]))) {
            this.#toolRequests.delete(id);
            controller.abort();
          }
        } else if (message.method === "mcpServer/elicitation/request") {
          const controller = new AbortController();
          this.#elicitations.set(id, controller);
          signal = controller.signal;
        }
        this.emit("request", {
          ...(signal ? { signal } : {}),
          method: message.method,
          id,
          params: message.params,
        });
      } else {
        const turnKey = notificationTurnKey(message.params);
        this.#trackTurnCommand(message.method, message.params, turnKey);
        if (turnKey !== null && this.#abandonedTurns.has(turnKey)) {
          if (message.method === "turn/completed") this.#abandonedTurns.delete(turnKey);
          return;
        }
        if (turnKey !== null && message.method === "turn/started") this.#liveTurns.add(turnKey);
        this.#takeSteer(message.method, message.params, turnKey);
        const params =
          message.method === "turn/completed" ? this.#withUnreadSteers(message.params, turnKey) : message.params;
        if (turnKey !== null && message.method === "turn/completed") this.#endStopWatch(turnKey);
        this.#observeTurnClock(message.method, message.params, turnKey);
        this.#observeSubagents(message.method, message.params);
        if (message.method === "serverRequest/resolved") this.#releaseResolvedElicitation(message.params);
        if (
          message.method === "turn/completed" &&
          isRecord(message.params) &&
          isString(message.params.threadId) &&
          isRecord(message.params.turn) &&
          isString(message.params.turn.id)
        ) {
          this.#cancelToolRequests(message.params.threadId, message.params.turn.id);
          this.#interruptedTurns.delete(JSON.stringify([message.params.threadId, message.params.turn.id]));
        }
        this.#observeTurnContext(message.method, message.params);
        this.#observeMcpStartupStatus(message.method, message.params);
        if (message.method === "thread/closed" && isRecord(message.params) && isString(message.params.threadId)) {
          this.#forgetThreadMcpFailures(message.params.threadId);
          this.#forgetThreadCommands(message.params.threadId);
          this.#threadClosed(message.params.threadId);
        }
        this.emit("notification", { method: message.method, params });
        this.#warnSandboxFailure(message.method, message.params);
      }
      return;
    }

    const pending = this.#pending.get(message.id);
    if (!pending) return;

    this.#pending.delete(message.id);

    if (message.error && isRecord(message.error)) {
      const code = isNumber(message.error.code) ? message.error.code : -1;
      const text = isString(message.error.message) ? message.error.message : "Unknown error";
      pending.reject(new AppServerError(text, code, message.error.data));
      return;
    }

    pending.resolve(message.result);
  }

  #watchStop(threadId: string, turnId: string, requestId: RequestId | null, child: StreamedProcess | null) {
    const key = JSON.stringify([threadId, turnId]);
    const watch = this.#stopWatches.get(key);
    if (watch) {
      if (requestId !== null) watch.requests.push(requestId);
      return;
    }
    const timer = setTimeout(() => this.#abandonStoppedTurn(threadId, turnId, child), CODEX_STOP_GRACE_MS);
    timer.unref?.();
    this.#stopWatches.set(key, { timer, requests: requestId === null ? [] : [requestId] });
  }

  #endStopWatch(key: string): void {
    this.#liveTurns.delete(key);
    this.#unsandboxedTurns.delete(key);
    const watch = this.#stopWatches.get(key);
    if (watch) clearTimeout(watch.timer);
    this.#stopWatches.delete(key);
  }

  #abandonStoppedTurn(
    threadId: string,
    turnId: string,
    child: StreamedProcess | null,
    status: "interrupted" | "failed" = "interrupted",
  ): void {
    const key = JSON.stringify([threadId, turnId]);
    const watch = this.#stopWatches.get(key);
    if (watch) clearTimeout(watch.timer);
    const requests = watch?.requests ?? [];
    this.#stopWatches.delete(key);
    if (this.#process !== child || !this.#liveTurns.has(key)) return;
    const continuation = this.#continuations.get(threadId);
    const activeId = continuation?.turnId === turnId ? continuation.activeId : turnId;
    this.#handleMessage({
      method: "turn/completed",
      params: { threadId, turn: { id: activeId, status } },
    });
    this.#abandonedTurns.set(JSON.stringify([threadId, activeId]), { threadId, at: Date.now() });
    this.#turnContext.resend(threadId);
    for (const id of requests) {
      const pending = this.#pending.get(id);
      this.#pending.delete(id);
      pending?.resolve({});
    }
  }

  #observeTurnClock(method: string, params: unknown, turnKey: string | null): void {
    if (!isRecord(params) || !isString(params.threadId)) return;
    if (method === "turn/completed") {
      if (turnKey !== null) this.#forgetTurnClock(turnKey);
      return;
    }
    if (method === "turn/started" && turnKey !== null && isRecord(params.turn) && isString(params.turn.id)) {
      const turnId = params.turn.id;
      this.#turnClocks.set(turnKey, {
        threadId: params.threadId,
        turnId,
        lastActivityAt: Date.now(),
        openItems: new Set(),
        commands: new CodexCommandWaits(this.cliVersion),
        responding: false,
        retrying: false,
        persistent: this.#persistentThreads.has(params.threadId),
      });
      this.#startStallCheck();
    }
    const clock = turnKey === null ? undefined : this.#turnClocks.get(turnKey);
    const item = params.item;
    if (clock && turnKey && method === "thread/tokenUsage/updated") {
      const steering = this.#steers.get(turnKey)?.some((message) => message.input);
      clock.commands.yielded(steering === true);
      const commands = this.#turnCommands.get(turnKey);
      if (commands) {
        for (const [itemId, processId] of clock.commands.waitCandidates())
          if (commands.get(itemId) === processId) commands.delete(itemId);
        if (commands.size === 0) this.#turnCommands.delete(turnKey);
      }
    }
    if (clock && isRecord(item) && item.type !== "userMessage" && OUTPUT_ITEM_TYPES.has(item.type)) {
      if (method === "item/started") clock.responding = true;
      if (method === "item/completed") clock.responding = false;
    }
    if (clock && isRecord(item) && isString(item.id) && !OUTPUT_ITEM_TYPES.has(item.type)) {
      if (method === "item/started") clock.openItems.add(item.id);
      else if (method === "item/completed") clock.openItems.delete(item.id);
      const commandStarted = item.type === "commandExecution" && method === "item/started";
      if (commandStarted) clock.commands.started(item);
      if (item.type === "commandExecution" && method === "item/completed") clock.commands.completed(item);
      const waitEnded =
        item.type === "dynamicToolCall" &&
        method === "item/completed" &&
        getString(getRecord(item, "arguments"), "name") === "openbot.wait_for_command";
      if (
        (commandStarted || waitEnded) &&
        turnKey &&
        this.#steers.get(turnKey)?.some((steer) => steer.input && steer.accepted)
      )
        this.#scheduleCommandWake(clock);
    }
    if (isRecord(item) && item.type === "userMessage") return;
    this.#noteTurnActivity(params.threadId, method === "error" && params.willRetry === true);
  }

  #notePersistentEffort(threadId: string, effort: string): void {
    if (effort === "persistent") this.#persistentThreads.add(threadId);
    else this.#persistentThreads.delete(threadId);
  }

  #noteTurnActivity(threadId: string, retry = false): void {
    const now = Date.now();
    for (const clock of this.#turnClocks.values()) {
      if (!this.#isSubagentOf(threadId, clock.threadId) || (retry && clock.retrying)) continue;
      clock.retrying = retry;
      clock.lastActivityAt = now;
    }
  }

  #forgetTurnClock(turnKey: string): void {
    const clock = this.#turnClocks.get(turnKey);
    if (clock) {
      clock.wake?.interruptUnsafe();
      clock.stallProbe?.interruptUnsafe();
      const continuation = this.#continuations.get(clock.threadId);
      if (continuation?.turnId === clock.turnId) {
        if (continuation.moving) {
          Deferred.doneUnsafe(continuation.moving.interrupted, Effect.succeed(null));
          Deferred.doneUnsafe(continuation.moving.ready, Effect.void);
        }
        this.#continuations.delete(clock.threadId);
      }
    }
    this.#turnClocks.delete(turnKey);
    for (const [id, request] of this.#hostRequests) if (request.turnKey === turnKey) this.#hostRequests.delete(id);
    if (this.#turnClocks.size === 0 && this.#stallCheck) {
      clearInterval(this.#stallCheck.timer);
      this.#stallCheck = null;
    }
  }

  #startStallCheck(): void {
    if (this.#stallCheck) return;
    const timer = setInterval(() => Effect.runFork(this.checkStalls()), CODEX_STALL_CHECK_MS);
    timer.unref?.();
    this.#stallCheck = { timer, at: Date.now() };
  }

  readonly checkStalls = Effect.fn("CodexAppServer.checkStalls")(function* (
    this: CodexAppServerClient,
    now = Date.now(),
  ) {
    const check = this.#stallCheck;
    if (!check) return 0;
    const probes: Fiber.Fiber<void>[] = [];
    const asleep = now - check.at - CODEX_STALL_CHECK_MS;
    check.at = now;
    for (const [key, clock] of this.#turnClocks) {
      if (asleep > CODEX_STALL_CHECK_MS) clock.lastActivityAt = Math.min(now, clock.lastActivityAt + asleep);
      const silentFor = now - clock.lastActivityAt;
      const limit = clock.persistent
        ? CODEX_PERSISTENT_TURN_STALL_MS
        : clock.openItems.size > 0
          ? CODEX_TOOL_STALL_MS
          : clock.retrying
            ? CODEX_RETRY_STALL_MS
            : CODEX_TURN_STALL_MS;
      if (silentFor < limit || clock.stallProbe || !this.#canEndStalledTurn(key, clock)) continue;
      const active = clock.commands.groupFor(clock.openItems)?.active;
      if (!clock.responding && !clock.retrying && active) {
        const candidates = active.some((command) => command.nativeWait === "initial")
          ? null
          : new Map(active.map((command) => [command.itemId, command.sessionId]));
        clock.stallProbe = yield* Effect.forkChild(
          this.#checkQuietCommand(key, clock, clock.lastActivityAt, candidates, now),
        );
        probes.push(clock.stallProbe);
      } else this.#endStalledTurn(clock, silentFor);
    }
    yield* Fiber.awaitAll(probes);
    return probes.length;
  });

  #canEndStalledTurn(key: string, clock: TurnClock): boolean {
    return (
      this.#turnClocks.get(key) === clock &&
      !this.#subagentParents.has(clock.threadId) &&
      !this.#interruptedTurns.has(key) &&
      ![...this.#hostRequests.values()].some((request) => this.#isSubagentOf(request.threadId, clock.threadId))
    );
  }

  readonly #checkQuietCommand = Effect.fn("CodexAppServer.checkQuietCommand")(function* (
    this: CodexAppServerClient,
    key: string,
    clock: TurnClock,
    lastActivityAt: number,
    candidates: ReadonlyMap<string, string> | null,
    now: number,
  ) {
    const turnId = this.#continuations.get(clock.threadId)?.activeId ?? clock.turnId;
    const running = candidates
      ? (yield* this.#sessionTargets(clock.threadId, turnId, candidates, "stall")).length > 0
      : !!(yield* this.#liveCommandGroup(clock));
    delete clock.stallProbe;
    if (clock.lastActivityAt !== lastActivityAt || !this.#canEndStalledTurn(key, clock)) return;
    if (running) clock.lastActivityAt = now;
    else this.#endStalledTurn(clock, now - lastActivityAt);
  });

  #endStalledTurn(clock: TurnClock, silentFor: number): void {
    const { threadId, turnId } = clock;
    logger.warn("Ended a Codex turn that sent nothing past the stall limit.", {
      threadId,
      silentForMinutes: Math.floor(silentFor / 60_000),
      openItems: clock.openItems.size,
    });
    const child = this.#process;
    Effect.runFork(this.request("turn/interrupt", { threadId, turnId }, decodeRecordResponse).pipe(Effect.ignore));
    this.#handleMessage({
      method: "error",
      params: {
        threadId,
        turnId,
        message: sourceText("error.agent.turnStalled", { provider: agentProviderName("codex") }),
        causeCode: "stalled",
      },
    });
    this.#abandonStoppedTurn(threadId, turnId, child, "failed");
  }

  #observeSubagents(method: string, params: unknown): void {
    if (!isRecord(params) || !isString(params.threadId)) return;
    const threadId = params.threadId;
    if (method === "turn/started") {
      const turnId = isRecord(params.turn) ? params.turn.id : undefined;
      if (!isString(turnId)) return;
      const parent = this.#subagentParents.get(threadId);
      const stop = parent === undefined ? undefined : this.#stoppedParents.get(parent);
      if (stop !== undefined) this.#stopSubagentTurn(threadId, turnId, stop);
      else if (!this.#interruptedTurns.has(JSON.stringify([threadId, turnId]))) this.#stoppedParents.delete(threadId);
      return;
    }
    if ((method !== "item/started" && method !== "item/completed") || !isRecord(params.item)) return;
    const item = params.item;
    const children =
      item.type === "collabAgentToolCall" &&
      SUBAGENT_OWNER_TOOLS.has(item.tool) &&
      Array.isArray(item.receiverThreadIds)
        ? item.receiverThreadIds.filter(isString)
        : item.type === "subAgentActivity" && isString(item.agentThreadId)
          ? [item.agentThreadId]
          : [];
    for (const child of children) {
      if (this.#subagentParents.get(child) === threadId || this.#isSubagentOf(threadId, child)) continue;
      this.#subagentParents.set(child, threadId);
      const stop = this.#stoppedParents.get(threadId);
      if (stop !== undefined) this.#stopSubagent(child, stop);
    }
  }

  #isSubagentOf(threadId: string, ancestor: string): boolean {
    for (
      let current: string | undefined = threadId;
      current !== undefined;
      current = this.#subagentParents.get(current)
    )
      if (current === ancestor) return true;
    return false;
  }

  #stopSubagentsOf(threadId: string, stop: SubagentStop): void {
    this.#stoppedParents.set(threadId, stop);
    for (const [child, parent] of this.#subagentParents) if (parent === threadId) this.#stopSubagent(child, stop);
  }

  #stopSubagent(threadId: string, stop: SubagentStop): void {
    const prefix = threadKeyPrefix(threadId);
    for (const key of this.#liveTurns) {
      const turnId = key.startsWith(prefix) ? JSON.parse(key)[1] : undefined;
      if (isString(turnId)) this.#stopSubagentTurn(threadId, turnId, stop);
    }
    this.#stopSubagentsOf(threadId, stop);
  }

  #stopSubagentTurn(threadId: string, turnId: string, stop: SubagentStop): void {
    const key = JSON.stringify([threadId, turnId]);
    if (this.#interruptedTurns.has(key)) return;
    this.#stoppedSubagentTurns.set(key, { threadId, stop });
    if (stop.stopsCommands) {
      this.#commandStops.add(key);
      const commands = this.#turnCommands.get(key);
      if (commands) this.#endLateCommands(threadId, new Map(commands));
    }
    Effect.runFork(this.request("turn/interrupt", { threadId, turnId }, decodeRecordResponse).pipe(Effect.ignore));
  }

  #forgetTurns(): void {
    for (const watch of this.#stopWatches.values()) clearTimeout(watch.timer);
    this.#stopWatches.clear();
    this.#liveTurns.clear();
    this.#unsandboxedTurns.clear();
    this.#abandonedTurns.clear();
    this.#subagentParents.clear();
    this.#stoppedParents.clear();
    this.#turnCommands.clear();
    this.#commandStops.clear();
    this.#stoppedSubagentTurns.clear();
    for (const key of this.#turnClocks.keys()) this.#forgetTurnClock(key);
    this.#persistentThreads.clear();
    this.#hostRequests.clear();
    this.#steers.clear();
    this.#userInputs.clear();
    this.#failedMcpServers.clear();
    this.#mcpReloadRetries.clear();
    this.#primedMcpThreads.clear();
    if (this.#mcpReload) {
      const reload = this.#mcpReload;
      this.#mcpReload = null;
      Deferred.doneUnsafe(reload, Effect.void);
    }
    for (const threadId of [...this.#threadClosings.keys()]) this.#threadClosed(threadId);
    if (this.#stallCheck) clearInterval(this.#stallCheck.timer);
    this.#stallCheck = null;
  }

  #cancelToolRequests(threadId?: string, turnId?: string): void {
    if (threadId === undefined) this.#interruptedTurns.clear();
    for (const [id, request] of this.#toolRequests) {
      if (threadId !== undefined && (request.threadId !== threadId || request.turnId !== turnId)) continue;
      this.#toolRequests.delete(id);
      request.controller.abort();
    }
  }

  #checkAnswering(child: StreamedProcess | null, timeoutMs: number): void {
    if (this.#probing || !child || this.#process !== child || timeoutMs < this.#requestTimeoutMs) return;
    this.#probing = true;
    Effect.runFork(
      this.request("config/read", { includeLayers: false }, decodeRecordResponse).pipe(
        Effect.catch((failure) =>
          Effect.sync(() => {
            if (this.#process !== child || !(failure.cause instanceof RequestTimeoutError)) return;
            this.#fail(new Error(sourceText("error.provider.codexUnresponsive")), child);
          }),
        ),
        Effect.ensuring(
          Effect.sync(() => {
            this.#probing = false;
          }),
        ),
      ),
    );
  }

  #fail(error: Error, child: StreamedProcess): void {
    if (this.#process !== child) return;
    this.#cancelToolRequests();
    this.#process = null;
    this.#resendOpenTurns();
    this.#forgetTurns();

    for (const pending of this.#pending.values()) {
      pending.reject(error);
    }
    this.#pending.clear();

    this.#ending = Effect.runFork(endCodexProcess(child));
    if (!this.#stopping) this.emit("exit", error);
  }
}

interface HistoryTurn {
  id: string;
  rootTurnId?: string;
  status?: string;
  startedAt?: number;
}

interface HistoryTurnPage {
  data: HistoryTurn[];
  nextCursor: string | null;
}

interface HistoryItemPage {
  data: Array<{ turnId: string; item: ThreadItem }>;
  nextCursor: string | null;
}

function startCodexProcess(
  target: SpawnTarget,
  env: NodeJS.ProcessEnv,
  launchProcess: ProcessLaunch | undefined,
): StreamedProcess {
  if (launchProcess) {
    const child = launchProcess({
      command: target.command,
      args: target.args,
      env,
      windowsVerbatimArguments: target.windowsVerbatimArguments,
    });
    child.once("spawn", () => registerProviderProcess(child, "codex"));
    return child;
  }
  const child = spawn(target.command, target.args, {
    stdio: ["pipe", "pipe", "pipe"],
    env,
    windowsVerbatimArguments: target.windowsVerbatimArguments,
    windowsHide: true,
    detached: PROVIDER_PROCESS_GROUP,
  });
  registerProviderProcess(child, "codex");
  endProcessGroupOnExit(child);
  return child;
}

function endCodexProcess(child: StreamedProcess): Effect.Effect<void> {
  return Effect.suspend(() => (stopUnspawned(child) ? Effect.void : endProcessTree(child).pipe(Effect.orDie)));
}

function codexEnvironment(extraEnv: Readonly<Record<string, string>> | undefined): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, ...extraEnv };
  for (const key of Object.keys(env)) if (key.toUpperCase() === CODEX_APP_SANDBOX_ENV) delete env[key];
  return env;
}

const linuxSandboxFailure = Effect.fn("CodexAppServer.linuxSandboxFailure")(function* (
  executable: string,
  env: NodeJS.ProcessEnv,
  cwd: string,
) {
  const target = cliSpawnTarget(executable, ["sandbox", "--", "/bin/true"]);
  const output = yield* Effect.callback<string | undefined>((resume) => {
    let child: ChildProcess;
    try {
      child = spawn(target.command, target.args, { stdio: ["ignore", "ignore", "pipe"], env, cwd, windowsHide: true });
    } catch {
      resume(Effect.succeed(undefined));
      return;
    }
    registerProviderProcess(child, "codex");
    let stderr = "";
    child.stderr?.on("data", (chunk: Buffer) => {
      if (stderr.length < LINUX_SANDBOX_PROBE_OUTPUT_LIMIT) stderr += chunk.toString("utf8");
    });
    child.once("error", () => resume(Effect.succeed(undefined)));
    child.once("close", () => resume(Effect.succeed(stderr)));
    return Effect.sync(() => {
      if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    });
  }).pipe(Effect.timeoutOrElse({ duration: LINUX_SANDBOX_PROBE_TIMEOUT_MS, orElse: () => Effect.succeed(undefined) }));
  if (output === undefined) return undefined;
  const failure = output.split("\n").find((line) => LINUX_SANDBOX_FAILURE.test(line)) ?? null;
  if (failure !== null) logger.warn("The Codex sandbox cannot start on this computer.", { detail: failure.trim() });
  return failure;
});

function withoutTurnContextParams(params: unknown): DynamicRecord {
  if (!isRecord(params)) return {};
  const {
    memoryContext: _memories,
    sectionTeammates: _section,
    savedLogins: _logins,
    turnStyleReminder: _style,
    ...rest
  } = params;
  return rest;
}

function withProviderModel(params: DynamicRecord): DynamicRecord {
  return isString(params.model) ? { ...params, model: listedModelValue(params.model) } : params;
}

function withListedModelIds(response: DynamicRecord, hearingModels: Set<string>): DynamicRecord {
  if (!Array.isArray(response.data)) return response;
  return {
    ...response,
    data: response.data.map((item) => (isRecord(item) ? withListedModelId(item, hearingModels) : item)),
  };
}

function hearsAudio(item: DynamicRecord): boolean {
  return Array.isArray(item.inputModalities) && item.inputModalities.includes("audio");
}

function isVoiceMention(item: unknown): item is { type: "mention"; name: unknown; path: string } {
  return isRecord(item) && item.type === "mention" && item.voice === true && isString(item.path);
}

function withListedModelId(item: DynamicRecord, hearingModels: Set<string>): DynamicRecord {
  const model = isString(item.model) ? item.model.trim() : "";
  const listed = model && encodedAfterProvider(model);
  const named = isString(item.displayName) && item.displayName.trim() !== "";
  const hearing = listed !== "" && hearsAudio(item);
  if (hearing) hearingModels.add(listed);
  else if (listed) hearingModels.delete(listed);
  return {
    ...item,
    ...(hearing ? { hearsAudio: true } : {}),
    ...(listed === model ? {} : { model: listed, ...(named ? {} : { displayName: model }) }),
    ...(isString(item.upgrade) && item.upgrade ? { upgrade: encodedAfterProvider(item.upgrade) } : {}),
  };
}

function decodeTurnHistoryPage(value: unknown): HistoryTurnPage {
  const record = decodeRecordResponse(value);
  if (!Array.isArray(record.data)) throw new Error("Invalid Codex turn history page.");
  return {
    data: record.data.map(decodeHistoryTurn),
    nextCursor: nullableString(record.nextCursor, "turn history cursor"),
  };
}

function decodeHistoryTurn(value: unknown): HistoryTurn {
  if (!isRecord(value) || !isString(value.id)) throw new Error("Invalid Codex history turn.");
  const status = value.status;
  const startedAt = value.startedAt;
  return {
    id: value.id,
    ...(isString(value.rootTurnId) && value.rootTurnId !== value.id ? { rootTurnId: value.rootTurnId } : {}),
    ...(isString(status) ? { status } : {}),
    ...(typeof startedAt === "number" && Number.isFinite(startedAt) ? { startedAt } : {}),
  };
}

function decodeItemHistoryPage(value: unknown): HistoryItemPage {
  const record = decodeRecordResponse(value);
  if (!Array.isArray(record.data)) throw new Error("Invalid Codex item history page.");
  return {
    data: record.data.map(decodeHistoryItemEntry),
    nextCursor: nullableString(record.nextCursor, "item history cursor"),
  };
}

function decodeHistoryItemEntry(value: unknown): { turnId: string; item: ThreadItem } {
  if (!isRecord(value) || !isString(value.turnId) || !isRecord(value.item) || !isString(value.item.type)) {
    throw new Error("Invalid Codex history item.");
  }
  const item: ThreadItem = { ...value.item, type: value.item.type };
  if (item.type === "userMessage" && Array.isArray(item.content)) {
    const last = item.content.length - 1;
    item.content = item.content.filter(
      (part, index) =>
        index === last || !(part.type === "text" && isString(part.text) && isTurnContextBlock(part.text)),
    );
  }
  return { turnId: value.turnId, item };
}

function nullableString(value: unknown, label: string): string | null {
  if (value === undefined || value === null) return null;
  if (!isString(value)) throw new Error(`Invalid ${label}.`);
  return value;
}

function toHistoryFragment(
  turn: HistoryTurn,
  items: ThreadItem[],
  complete: boolean,
  itemOffset?: number,
): ProviderHistoryFragment {
  return {
    turnId: turn.id,
    ...(turn.rootTurnId ? { rootTurnId: turn.rootTurnId, liveTurnId: turn.rootTurnId } : {}),
    ...(turn.status === undefined ? {} : { status: turn.status }),
    ...(turn.startedAt === undefined ? {} : { startedAt: turn.startedAt }),
    ...(itemOffset === undefined ? {} : { itemOffset }),
    items,
    complete,
  };
}

function freshCursor(
  nextCursor: string | null,
  currentCursor: string | undefined,
  seenCursors: Set<string>,
  kind: "turn" | "item",
): string | ProviderClientOperationError {
  if (nextCursor === null || nextCursor === currentCursor || seenCursors.has(nextCursor)) {
    return new ProviderClientOperationError({ cause: new Error(`Codex returned a repeated ${kind} history cursor.`) });
  }
  seenCursors.add(nextCursor);
  return nextCursor;
}

function redactDiagnostic(message: string): string {
  return message
    .replace(/(?:sk|sess|Bearer|token)[-_a-zA-Z0-9.=]{8,}/gi, "[redacted]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]");
}

/** Kept inside the adapter; public callers still receive the native protocol error. */
