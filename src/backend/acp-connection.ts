import { execFile, spawn } from "node:child_process";
import { basename } from "node:path";
import { Readable, Writable } from "node:stream";
import { promisify } from "node:util";
import {
  type AnyMessage,
  type Client,
  ClientSideConnection,
  ndJsonStream,
  type Stream,
} from "@agentclientprotocol/sdk";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Deferred, Effect } from "effect";
import { AgentProcessExitError, type DiagnosticOrigin } from "./agent-client";
import { type AgentCliInfo, cliPathEnvironment, cliSpawnTarget } from "./cli";
import { LineTooLongError, limitLineLength, PROVIDER_LINE_LIMIT_BYTES } from "./jsonl";
import type { SpawnTarget } from "./process-confinement";
import { type ProcessLaunch, type StreamedProcess, stopUnspawned } from "./process-launch";
import {
  type ProviderClientOperationError,
  providerCall,
  providerFailure,
  providerSync,
} from "./provider-client-effects";
import { endProcessGroupOnExit, PROVIDER_PROCESS_GROUP } from "./provider-process-group";
import { registerProviderProcess } from "./provider-processes";
import { type ProviderTempOptions, spawnWithProviderTemp } from "./provider-temp";
import { createDiagnosticStream } from "./stderr-diagnostics";
import { endProcessTree } from "./windows-process-tree";

const EXIT_REPORT_WAIT_MS = 2_000;
const CRASH_LINE = /^(?:F\d{4} \d\d:\d\d:\d\d|FATAL ERROR:|Fatal Python error:|\*\*\* SIG[A-Z]+ .*received)/u;
const logger = createOpenBotLogger("acp-connection");
const execFileAsync = promisify(execFile);
interface ProcessEnd {
  ending: string;
  detail: string | null;
}
export interface AcpConnectionOptions {
  provider: string;
  cli: AgentCliInfo;
  argv: readonly string[];
  sessionNamespace?: string | undefined;
  env: Record<string, string>;
  extraEnv?: (() => Record<string, string>) | undefined;
  confine?: ((target: SpawnTarget) => SpawnTarget) | undefined;
  causeLine?: ((message: string) => boolean) | undefined;
  privateTemp?: Omit<ProviderTempOptions, "provider"> | undefined;
  launchProcess?: ProcessLaunch | undefined;
  label(): string;
  redact(text: string): string;
  peek?: ((message: unknown) => void) | undefined;
  diagnostic(message: string, origin: DiagnosticOrigin): void;
  exit(error: Error): void;
  client(): Client;
}

export class AcpConnection {
  #process: StreamedProcess | null = null;
  #connection: ClientSideConnection | null = null;
  #ended: Deferred.Deferred<ProcessEnd> | null = null;
  #stopping = false;
  #lastOutputAt = 0;
  readonly #stoppedProcesses = new WeakSet<StreamedProcess>();
  constructor(private readonly options: AcpConnectionOptions) {}
  get running(): boolean {
    return this.#process !== null && this.#process.exitCode === null && !this.#stopping;
  }
  get ended(): Deferred.Deferred<ProcessEnd> | null {
    return this.#ended;
  }
  get lastOutputAt(): number {
    return this.#lastOutputAt;
  }
  get connection(): ClientSideConnection | null {
    return this.#connection;
  }
  requireConnection(): ClientSideConnection {
    if (!this.#connection) throw new Error("ACP connection is not running.");
    return this.#connection;
  }
  start(): void {
    if (this.running) return;
    this.#stopping = false;
    const direct = cliSpawnTarget(this.options.cli.executable, this.options.argv);
    const target = this.options.confine ? this.options.confine(direct) : direct;
    const privateTemp = this.options.privateTemp;
    const launchProcess = this.options.launchProcess;
    const child = spawnWithProviderTemp(
      privateTemp && { ...privateTemp, provider: this.options.label() },
      (tempEnv): StreamedProcess => {
        const env = {
          ...process.env,
          ...cliPathEnvironment(this.options.cli),
          ...this.options.env,
          ...this.options.extraEnv?.(),
          ...tempEnv,
        };
        if (launchProcess)
          return launchProcess({
            command: target.command,
            args: target.args,
            env,
            windowsVerbatimArguments: target.windowsVerbatimArguments,
          });
        const spawned = spawn(target.command, target.args, {
          stdio: ["pipe", "pipe", "pipe"],
          env,
          windowsVerbatimArguments: target.windowsVerbatimArguments,
          windowsHide: true,
          detached: PROVIDER_PROCESS_GROUP,
        });
        endProcessGroupOnExit(spawned);
        return spawned;
      },
    );
    this.#process = child;
    this.#lastOutputAt = Date.now();
    const wrote = () => {
      this.#lastOutputAt = Date.now();
    };
    child.stdout.on("data", wrote);
    child.stderr.on("data", wrote);
    const startedAt = performance.now();
    const elapsedMs = () => Math.round(performance.now() - startedAt);
    const logFields = () => ({
      provider: this.options.provider,
      command: basename(this.options.cli.executable),
      pid: child.pid ?? null,
    });
    const started = () => {
      registerProviderProcess(child, this.options.provider);
      logger.info("An ACP agent process started.", logFields());
    };
    if (launchProcess && child.pid === undefined) child.once("spawn", started);
    else started();
    child.stdout.once("data", () =>
      logger.info("An ACP agent process wrote its first output.", { ...logFields(), durationMs: elapsedMs() }),
    );
    const stdout = child.stdout.pipe(
      limitLineLength(() => {
        const error = new LineTooLongError(this.options.label());
        this.#fail(error, child);
        Effect.runFork(endProcess(child));
        return error;
      }),
    );
    const lines = ndJsonStream(
      // biome-ignore lint/nursery/noUnsafeTypeAssertion: Node and DOM declare the same Web Stream ABI with incompatible generic variance.
      Writable.toWeb(child.stdin) as unknown as WritableStream<Uint8Array>,
      // biome-ignore lint/nursery/noUnsafeTypeAssertion: Node and DOM declare the same Web Stream ABI with incompatible generic variance.
      Readable.toWeb(stdout) as unknown as ReadableStream<Uint8Array>,
      { maxMessageBytes: PROVIDER_LINE_LIMIT_BYTES },
    );
    const sessions = this.options.sessionNamespace ? namespacedSessions(lines, this.options.sessionNamespace) : lines;
    const peek = this.options.peek;
    const stream = peek
      ? {
          writable: sessions.writable,
          readable: sessions.readable.pipeThrough(
            new TransformStream({
              transform(message, controller) {
                peek(message);
                controller.enqueue(message);
              },
            }),
          ),
        }
      : sessions;
    const connection = new ClientSideConnection(() => this.options.client(), stream);
    this.#connection = connection;
    connection.signal.addEventListener("abort", () => this.#connectionLost(connection.signal.reason, child), {
      once: true,
    });
    let lastDiagnostic: string | null = null;
    let crashDiagnostic: string | null = null;
    let causeDiagnostic: string | null = null;
    const diagnostics = createDiagnosticStream({
      redact: (text) => this.options.redact(text),
      emit: (message) => {
        lastDiagnostic = message;
        if (crashDiagnostic === null && CRASH_LINE.test(message)) crashDiagnostic = message;
        if (causeDiagnostic === null && this.options.causeLine?.(message)) causeDiagnostic = message;
        this.options.diagnostic(message, { duringStop: this.#stoppedProcesses.has(child), stderr: true });
      },
    });
    child.stderr.on("data", (chunk: Buffer) => diagnostics.push(chunk.toString("utf8")));
    const ended = Deferred.makeUnsafe<ProcessEnd>();
    this.#ended = ended;
    child.once("close", (code, signal) => {
      logger.info("An ACP agent process ended.", { ...logFields(), code, signal, durationMs: elapsedMs() });
      diagnostics.flush();
      Deferred.doneUnsafe(
        ended,
        Effect.succeed({
          ending: signal ? `signal ${signal}` : `exit code ${code ?? "unknown"}`,
          detail: crashDiagnostic ?? causeDiagnostic ?? lastDiagnostic,
        }),
      );
    });
    child.once("error", (error) =>
      Deferred.doneUnsafe(
        ended,
        Effect.succeed({ ending: "it could not start", detail: this.options.redact(error.message) }),
      ),
    );
    child.once("error", (error) => this.#fail(error, child));
    child.once("exit", (code, signal) => {
      const suffix = signal ? `signal ${signal}` : `code ${code ?? "unknown"}`;
      this.#fail(new Error(`ACP process exited with ${suffix}.`), child);
    });
  }

  readonly run = Effect.fn("AcpConnection.run")(function* (
    this: AcpConnection,
    argv: readonly string[],
    timeoutMs: number,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    yield* Effect.tryPromise({
      try: (signal) => {
        const direct = cliSpawnTarget(this.options.cli.executable, argv);
        const target = this.options.confine ? this.options.confine(direct) : direct;
        return execFileAsync(target.command, target.args, {
          signal,
          timeout: timeoutMs,
          maxBuffer: 64 * 1024,
          env: {
            ...process.env,
            ...cliPathEnvironment(this.options.cli),
            ...this.options.env,
            ...this.options.extraEnv?.(),
          },
          windowsVerbatimArguments: target.windowsVerbatimArguments,
          windowsHide: true,
        });
      },
      catch: providerFailure,
    });
  });

  readonly stop = Effect.fn("AcpConnection.stop")(function* (
    this: AcpConnection,
    cleanup: Effect.Effect<void, ProviderClientOperationError>,
  ): Effect.fn.Return<void, ProviderClientOperationError> {
    this.#stopping = true;
    const child = this.#process;
    if (child && child.exitCode === null) this.#stoppedProcesses.add(child);
    this.#process = null;
    this.#connection = null;
    yield* cleanup.pipe(
      Effect.ensuring(
        Effect.suspend(() => (!child || child.exitCode !== null ? Effect.void : endProcess(child))).pipe(Effect.orDie),
      ),
    );
  }, Effect.uninterruptible);
  readonly explainEnd = Effect.fn("AcpConnection.explainEnd")(function* (
    this: AcpConnection,
    error: unknown,
    ended: Deferred.Deferred<ProcessEnd> | null,
    serverLost = false,
  ): Effect.fn.Return<unknown, ProviderClientOperationError> {
    if (!ended || this.#stopping || (!serverLost && !isClosedConnection(error)))
      return yield* providerSync(() => error);
    const ending = yield* Deferred.await(ended).pipe(
      Effect.timeoutOrElse({ duration: EXIT_REPORT_WAIT_MS, orElse: () => Effect.succeed(null) }),
    );
    if (ending === null) return yield* providerSync(() => error);
    return yield* providerCall(
      () =>
        new AgentProcessExitError(
          `${this.options.label()} stopped before it answered (${ending.ending}).`,
          ending.detail,
          {
            cause: error,
          },
        ),
    );
  });

  explainClose(error: unknown): unknown {
    if (!this.#ended || this.#stopping || !isClosedConnection(error)) return error;
    return new AgentProcessExitError(
      sourceText("error.provider.acpProcessStopped", { provider: this.options.label() }),
      null,
      { cause: error },
    );
  }

  #connectionLost(reason: unknown, child: StreamedProcess): void {
    if (this.#process !== child || child.exitCode !== null || this.#stopping || isClosedConnection(reason)) return;
    this.#fail(reason instanceof Error ? reason : new Error(String(reason)), child);
    Effect.runFork(endProcess(child));
  }

  #fail(error: Error, child: StreamedProcess): void {
    if (this.#process !== child) return;
    this.#process = null;
    if (!this.#stopping) this.options.exit(error);
  }
}

function isClosedConnection(error: unknown): boolean {
  const message = error instanceof Error ? error.message : "";
  return message === "ACP connection closed" || message === "ACP client is not running.";
}

const endProcess = Effect.fn("AcpAgentClient.endProcess")(function* (child: StreamedProcess) {
  if (process.platform !== "win32") child.stdin.end();
  if (stopUnspawned(child)) return;
  yield* endProcessTree(child).pipe(Effect.mapError((failure) => providerFailure(failure.cause)));
});

/** Translate only ACP session identity fields. Content and provider payloads stay untouched. */
function namespacedSessions(stream: Stream, prefix: string): Stream {
  const sessionId = (id: string, incoming: boolean): string => {
    if (!incoming && !id.startsWith(prefix)) throw new Error("ACP session not found.");
    return incoming ? `${prefix}${id}` : id.slice(prefix.length);
  };
  const message = (value: AnyMessage, incoming: boolean): AnyMessage => {
    if ("params" in value && isDynamicRecord(value.params) && typeof value.params.sessionId === "string")
      return { ...value, params: { ...value.params, sessionId: sessionId(value.params.sessionId, incoming) } };
    if ("result" in value && isDynamicRecord(value.result)) {
      const result = value.result;
      return {
        ...value,
        result: {
          ...result,
          ...(typeof result.sessionId === "string" ? { sessionId: sessionId(result.sessionId, incoming) } : {}),
          ...(Array.isArray(result.sessions)
            ? {
                sessions: result.sessions.map((entry) =>
                  isDynamicRecord(entry) && typeof entry.sessionId === "string"
                    ? { ...entry, sessionId: sessionId(entry.sessionId, incoming) }
                    : entry,
                ),
              }
            : {}),
        },
      };
    }
    return value;
  };
  const writer = stream.writable.getWriter();
  return {
    readable: stream.readable.pipeThrough(
      new TransformStream<AnyMessage, AnyMessage>({
        transform: (value, controller) => controller.enqueue(message(value, true)),
      }),
    ),
    writable: new WritableStream<AnyMessage>({
      write: (value) => writer.write(message(value, false)),
      close: () => writer.close(),
      abort: (reason) => writer.abort(reason),
    }),
  };
}
