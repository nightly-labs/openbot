import { getSystemErrorName } from "node:util";
import { Effect, Schema } from "effect";
import type { LaunchedProcess, ProcessLaunch, ProcessLaunchOptions } from "./process-launch";

const DEFAULT_MAX_BUFFER_BYTES = 1024 * 1024;

export class LaunchedProcessFailure extends Schema.TaggedError<LaunchedProcessFailure>()("LaunchedProcessFailure", {
  cause: Schema.Defect(),
}) {}

export interface LaunchedProcessOutputOptions extends ProcessLaunchOptions {
  readonly timeoutMs?: number | undefined;
  readonly maxBuffer?: number | undefined;
  readonly keepStdinOpen?: boolean | undefined;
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

    const settle = (result: Effect.Effect<LaunchedProcessOutput, LaunchedProcessFailure>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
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
    const stop = () => {
      stoppedByHelper = true;
      child.kill("SIGTERM");
      finish();
    };
    const finish = () => {
      if (exit === null || (openStreams > 0 && !stoppedByHelper)) return;
      if (options.keepStdinOpen) child.stdin.end();
      if (bufferFailure) return fail(bufferFailure);
      const { code, signal } = exit;
      if (code === 0 && signal === null)
        return settle(Effect.succeed({ stdout: text("stdout"), stderr: text("stderr") }));
      fail(
        Object.assign(new Error(`Command failed: ${cmd}\n${text("stderr")}`), {
          code: exitCodeValue(code),
          killed: child.killed || stoppedByHelper,
          signal,
        }),
      );
    };

    for (const stream of OUTPUT_STREAMS) {
      child[stream].on("data", (chunk: Buffer) => {
        if (bufferFailure) return;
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
      finish();
    });
    child.stdin.on("error", () => {});
    if (!options.keepStdinOpen) child.stdin.end();
    if (options.timeoutMs !== undefined && options.timeoutMs > 0) timer = setTimeout(stop, options.timeoutMs);

    return Effect.sync(() => {
      clearTimeout(timer);
      if (settled) return;
      child.kill("SIGTERM");
      if (options.keepStdinOpen) child.stdin.end();
    });
  });
}
