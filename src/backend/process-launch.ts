import type { Readable, Writable } from "node:stream";
import { Effect } from "effect";

export interface ProcessLaunchOptions {
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd?: string | undefined;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly windowsVerbatimArguments?: boolean | undefined;
}

type ExitListener = (code: number | null, signal: NodeJS.Signals | null) => void;
type ErrorListener = (error: Error) => void;

export interface RunningProcess {
  readonly stdin: Writable;
  readonly stdout: Readable;
  readonly stderr: Readable;
  readonly killed: boolean;
  readonly exitCode: number | null;
  readonly signalCode: NodeJS.Signals | null;
  kill(signal?: NodeJS.Signals): boolean;
  on(event: "exit", listener: ExitListener): this;
  on(event: "error", listener: ErrorListener): this;
  once(event: "exit", listener: ExitListener): this;
  once(event: "error", listener: ErrorListener): this;
  off(event: "exit", listener: ExitListener): this;
  off(event: "error", listener: ErrorListener): this;
}

export interface LaunchedProcess extends RunningProcess {
  endTree(): boolean;
}

export type ProcessLaunch = (options: ProcessLaunchOptions) => LaunchedProcess;

export const endLaunchedProcess = Effect.fn("LaunchedProcess.end")(function* (child: LaunchedProcess) {
  yield* Effect.callback<void>((resume) => {
    const release = () => {
      child.off("exit", ended);
      child.off("error", ended);
    };
    const ended = () => {
      release();
      resume(Effect.void);
    };
    child.once("exit", ended);
    child.once("error", ended);
    if (!child.endTree()) ended();
    return Effect.sync(release);
  });
});
