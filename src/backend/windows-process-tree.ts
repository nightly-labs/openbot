import { execFile } from "node:child_process";
import { win32 } from "node:path";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { Deferred, Effect, Fiber, Schema } from "effect";
import type { ProcessLaunch, RunningProcess } from "./process-launch";
import { launchedProcessOutput } from "./process-launch-output";
import { isProcessGroupLeader } from "./provider-process-group";

class ProcessTreeFailed extends Schema.TaggedError<ProcessTreeFailed>()("ProcessTreeFailed", {
  cause: Schema.Defect(),
}) {}

const logger = createOpenBotLogger("windows-process-tree");

const TASKKILL_PROCESS_NOT_FOUND_EXIT_CODE = 128;

const stoppingTrees = new WeakMap<RunningProcess, Deferred.Deferred<void, ProcessTreeFailed>>();

interface TaskkillFailure {
  readonly code: number | string | null;
}

let processTreeLaunch: ProcessLaunch | null = null;

export function setWindowsProcessTreeLauncher(launch: ProcessLaunch | null): void {
  processTreeLaunch = launch;
}

function taskkillFailure(cause: unknown): TaskkillFailure {
  const code = isDynamicRecord(cause) ? cause.code : null;
  return { code: isNumber(code) || isString(code) ? code : null };
}

function taskkillCommand(pid: number) {
  return {
    command: win32.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "taskkill.exe"),
    args: ["/pid", String(pid), "/T", "/F"],
  };
}

const launchedTaskkillTree = (launch: ProcessLaunch, pid: number): Effect.Effect<TaskkillFailure | null> =>
  launchedProcessOutput(launch, { ...taskkillCommand(pid), env: process.env }).pipe(
    Effect.as(null),
    Effect.catch((failure) => Effect.succeed(taskkillFailure(failure.cause))),
  );

const execFileTaskkillTree = (pid: number) => {
  const { command, args } = taskkillCommand(pid);
  return Effect.tryPromise({
    try: () =>
      new Promise<TaskkillFailure | null>((resolve) =>
        execFile(command, args, { windowsHide: true }, (error) => resolve(error ? taskkillFailure(error) : null)),
      ),
    catch: (cause) => new ProcessTreeFailed({ cause }),
  });
};

const taskkillTree = (pid: number): Effect.Effect<TaskkillFailure | null, ProcessTreeFailed> =>
  processTreeLaunch ? launchedTaskkillTree(processTreeLaunch, pid) : execFileTaskkillTree(pid);

export const stopWindowsProcessTree = Effect.fn("WindowsProcessTree.stop")(function* (child: RunningProcess) {
  const pid = child.pid;
  if (pid === undefined || child.exitCode !== null || child.signalCode !== null) return;
  const running = stoppingTrees.get(child);
  if (running) return yield* Deferred.await(running);
  const done = Deferred.makeUnsafe<void, ProcessTreeFailed>();
  stoppingTrees.set(child, done);
  yield* stopTree(child, pid).pipe(
    Effect.onExit((exit) =>
      Effect.andThen(
        Effect.sync(() => stoppingTrees.delete(child)),
        Deferred.done(done, exit),
      ),
    ),
  );
}, Effect.uninterruptible);

const stopTree = Effect.fn("WindowsProcessTree.stopTree")(function* (child: RunningProcess, pid: number) {
  const exited = yield* Effect.forkChild(
    Effect.callback<void>((resume) => {
      const onExit = () => {
        child.off("exit", onExit);
        resume(Effect.void);
      };
      child.once("exit", onExit);
      return Effect.sync(() => child.off("exit", onExit));
    }),
    { startImmediately: true },
  );
  const failure = yield* taskkillTree(pid);
  if (
    failure &&
    failure.code !== TASKKILL_PROCESS_NOT_FOUND_EXIT_CODE &&
    child.exitCode === null &&
    child.signalCode === null
  ) {
    const again = yield* taskkillTree(pid);
    if (again && child.exitCode === null && child.signalCode === null)
      logger.warn("taskkill did not stop a process tree.", { pid, code: again.code });
  }
  yield* Effect.try({
    try: () => {
      if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    },
    catch: (cause) => new ProcessTreeFailed({ cause }),
  });
  yield* Fiber.join(exited);
});

function signalPosixProcess(child: RunningProcess, signal: NodeJS.Signals): void {
  const pid = child.pid;
  if (pid !== undefined && isProcessGroupLeader(child)) {
    try {
      process.kill(-pid, signal);
      return;
    } catch {}
  }
  child.kill(signal);
}

export const endProcessTree = Effect.fn("ProcessTree.end")(function* (child: RunningProcess) {
  if (child.pid === undefined || child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === "win32") return yield* stopWindowsProcessTree(child);
  yield* Effect.callback<void>((resume) => {
    const forceKill = setTimeout(() => {
      if (child.exitCode === null) signalPosixProcess(child, "SIGKILL");
    }, 2_000);
    const exited = () => {
      clearTimeout(forceKill);
      resume(Effect.void);
    };
    child.once("exit", exited);
    signalPosixProcess(child, "SIGTERM");
    return Effect.sync(() => {
      clearTimeout(forceKill);
      child.off("exit", exited);
    });
  });
});

export const stopProcessTree = Effect.fn("ProcessTree.stop")(function* (child: RunningProcess) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === "win32") yield* stopWindowsProcessTree(child);
  else
    yield* Effect.try({
      try: () => signalPosixProcess(child, "SIGTERM"),
      catch: (cause) => new ProcessTreeFailed({ cause }),
    });
});
