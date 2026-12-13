import { getSystemErrorName } from "node:util";
import { Effect, Schema } from "effect";
import {
  type LaunchedProcess,
  PROCESS_OUTPUT_DRAIN_MS,
  type ProcessLaunch,
  type ProcessLaunchOptions,
  releaseProcessOutput,
} from "./process-launch";

const DEFAULT_MAX_BUFFER_BYTES = 1024 * 1024;

export class LaunchedProcessFailure extends Schema.TaggedError<LaunchedProcessFailure>()("LaunchedProcessFailure", {
  cause: Schema.Defect(),
}) {}

export interface LaunchedProcessOutputOptions extends ProcessLaunchOptions {
  readonly timeoutMs?: number | undefined;
  readonly maxBuffer?: number | undefined;
}

export interface LaunchedProcessOutput {
  readonly stdout: string;
  readonly stderr: string;
}

type OutputStream = "stdout" | "stderr";
const OUTPUT_STREAMS: readonly OutputStream[] = ["stdout", "stderr"];

function commandLine(options: ProcessLaunchOptions): string {
  return [options.command, ...options.args].join(" ");
}

function exitCodeValue(code: number | null): number | string | null {
  return code !== null && code < 0 ? getSystemErrorName(code) : code;
}

function spawnFailure(error: Error, options: ProcessLaunchOptions): Error {
  if ("syscall" in error) return error;
  return Object.assign(error, {
    syscall: `spawn ${options.command}`,
    path: options.command,
    spawnargs: [...options.args],
  });
}

function maxBufferFailure(stream: OutputStream): Error {
  return Object.assign(new RangeError(`${stream} maxBuffer length exceeded`), {
    code: "ERR_CHILD_PROCESS_STDIO_MAXBUFFER",
  });
}

export function launchedProcessOutput(
  launch: ProcessLaunch,
  options: LaunchedProcessOutputOptions,
): Effect.Effect<LaunchedProcessOutput, LaunchedProcessFailure> {
  return Effect.callback<LaunchedProcessOutput, LaunchedProcessFailure>((resume) => {
    const cmd = commandLine(options);
    const maxBuffer = options.maxBuffer ?? DEFAULT_MAX_BUFFER_BYTES;
    const chunks: Record<OutputStream, Buffer[]> = { stdout: [], stderr: [] };
    const sizes: Record<OutputStream, number> = { stdout: 0, stderr: 0 };
    const text = (stream: OutputStream) => Buffer.concat(chunks[stream]).toString("utf8");
    let settled = false;
    let stoppedByHelper = false;
    let bufferFailure: Error | null = null;
    let exit: { code: number | null; signal: NodeJS.Signals | null } | null = null;
    let openStreams = OUTPUT_STREAMS.length;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let drainTimer: ReturnType<typeof setTimeout> | undefined;

    const settle = (result: Effect.Effect<LaunchedProcessOutput, LaunchedProcessFailure>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(drainTimer);
      resume(result);
    };
    const fail = (error: Error) =>
      settle(
        Effect.fail(
          new LaunchedProcessFailure({
            cause: Object.assign(error, { cmd, stdout: text("stdout"), stderr: text("stderr") }),
          }),
        ),
      );

    let child: LaunchedProcess;
    try {
      child = launch(options);
    } catch (error) {
      fail(spawnFailure(error instanceof Error ? error : new Error(String(error)), options));
      return;
    }
    const release = () => {
      child.releaseOutput?.();
      releaseProcessOutput(child);
    };
    const stop = () => {
      stoppedByHelper = true;
      child.kill("SIGTERM");
    };
    const failCommand = (code: number | null, signal: NodeJS.Signals | null) =>
      fail(
        bufferFailure ??
          Object.assign(new Error(`Command failed: ${cmd}\n${text("stderr")}`), {
            code: exitCodeValue(code),
            killed: child.killed || stoppedByHelper,
            signal,
          }),
      );
    const finish = () => {
      if (settled || exit === null || openStreams > 0) return;
      const { code, signal } = exit;
      if (bufferFailure || code !== 0 || signal !== null) return failCommand(code, signal);
      settle(Effect.succeed({ stdout: text("stdout"), stderr: text("stderr") }));
    };
    const endDrain = () => {
      openStreams = 0;
      finish();
      release();
    };

    for (const stream of OUTPUT_STREAMS) {
      child[stream].on("data", (chunk: Buffer) => {
        if (settled || bufferFailure) return;
        const room = maxBuffer - sizes[stream];
        if (chunk.length > room) {
          chunks[stream].push(chunk.subarray(0, Math.max(0, room)));
          sizes[stream] = maxBuffer;
          bufferFailure = maxBufferFailure(stream);
          stop();
          return;
        }
        chunks[stream].push(chunk);
        sizes[stream] += chunk.length;
      });
      child[stream].once("end", () => {
        openStreams -= 1;
        finish();
      });
    }
    child.once("error", (error) => fail(spawnFailure(error, options)));
    child.once("exit", (code, signal) => {
      exit = { code, signal };
      if (settled) return;
      if (openStreams === 0) return finish();
      drainTimer = setTimeout(endDrain, PROCESS_OUTPUT_DRAIN_MS);
    });
    child.stdin.on("error", () => {});
    child.stdin.end();
    if (options.timeoutMs !== undefined && options.timeoutMs > 0) {
      timer = setTimeout(() => {
        if (exit) return endDrain();
        stop();
        release();
        failCommand(null, "SIGTERM");
      }, options.timeoutMs);
    }

    return Effect.sync(() => {
      clearTimeout(timer);
      clearTimeout(drainTimer);
      if (settled) return;
      settled = true;
      if (!exit) stop();
      release();
    });
  });
}
