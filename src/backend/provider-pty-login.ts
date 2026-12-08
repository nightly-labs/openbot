import { homedir } from "node:os";
import type { IPty } from "@lydell/node-pty";
import { sourceText } from "@openbot/i18n/source";
import { Effect, type Scope } from "effect";
import type { CliLoginProcess } from "./agent/cli-login-flow";
import { ProviderProcessFailed } from "./agent/provider-status";
import { cliPathEnvironment } from "./cli";
import type { RunningProcess } from "./process-launch";
import { type ProviderClientOperationError, providerCall, providerSync } from "./provider-client-effects";

/**
 * The CLI's sign-in is an interactive TUI: without a real TTY it exits at once with
 * "Raw mode is not supported". On Windows OpenBot hides a real console; on Linux it used to borrow one
 * of the installed terminal emulators, which fails on a stock GNOME or KDE install (no `xterm`) and on
 * a server that runs no desktop session.
 *
 * OpenBot already ships `@lydell/node-pty` for its own agent terminal, so the sign-in now owns the
 * pseudo-terminal: a real TTY without depending on which terminal emulator a distribution ships or
 * on an extra package. One host exception stays: the CLI still opens its authorization page in the
 * host's browser, so a machine with no browser at all cannot finish the sign-in; there the user runs
 * `cmd login` in a terminal of their own instead.
 */
const DEFAULT_COLUMNS = 100;
const DEFAULT_ROWS = 30;
const EXIT_GRACE_MS = 2_000;

type NodePty = typeof import("@lydell/node-pty");
type ExitListener = (code: number | null, signal: NodeJS.Signals | null) => void;

let nodePty: Promise<NodePty> | null = null;

function loadNodePty(): Promise<NodePty> {
  nodePty ??= import("@lydell/node-pty").catch((cause: unknown) => {
    nodePty = null;
    throw cause;
  });
  return nodePty;
}

export interface ProviderPtyCli {
  readonly executable: string;
  readonly launchPath?: string | undefined;
}

/** The part of the pseudo-terminal a login uses; a test double needs only this. */
export type ProviderPtySession = Pick<IPty, "kill" | "onData" | "onExit" | "pid">;

/** What stopping a login needs, so a test can model a child that ignores SIGTERM. */
export interface StopPtyLoginTarget {
  readonly exitCode: number | null;
  /** True once OpenBot asked the login to stop, even if the CLI then exits with code 0. */
  readonly interrupted: boolean;
  result(): { readonly code: number; readonly signal: number | null } | null;
  kill(signal: NodeJS.Signals): boolean;
  once(event: "exit", listener: ExitListener): unknown;
  off(event: "exit", listener: ExitListener): unknown;
}

export interface ProviderPtyLoginCommand {
  readonly timeoutMs: number;
  readonly argv?: readonly string[] | undefined;
  readonly env?: Readonly<Record<string, string>> | undefined;
  readonly cwd?: string | undefined;
  readonly size?: { readonly cols: number; readonly rows: number } | undefined;
  readonly platform?: NodeJS.Platform | undefined;
}

/** The login's child keeps its pseudo-terminal, so cancel and tests can stop it by type. */
export type ProviderPtyLogin = CliLoginProcess & { readonly child: PtyProcess };

/**
 * A `RunningProcess` view of one pseudo-terminal, so the existing cancel, timeout and process-tree
 * code works unchanged. `forkpty` puts the CLI at the head of its own session, so on POSIX a signal to
 * `-pid` reaches the CLI and anything it starts; Windows has no process groups, so it keeps the
 * library's own kill.
 */
export class PtyProcess implements RunningProcess, StopPtyLoginTarget {
  readonly #pty: ProviderPtySession;
  readonly #platform: NodeJS.Platform;
  readonly #listeners = new Set<ExitListener>();
  readonly #output: { dispose(): void };
  #code: number | null = null;
  #signal: number | null = null;
  #stopped = false;

  constructor(pty: ProviderPtySession, platform: NodeJS.Platform) {
    this.#pty = pty;
    this.#platform = platform;
    // A pseudo-terminal blocks the child once its output buffer fills, so the login must always read
    // it even though OpenBot does not draw the TUI. Cancelling the login disposes the subscription.
    this.#output = pty.onData(() => undefined);
    pty.onExit(({ exitCode, signal }) => {
      if (this.#code !== null) return;
      this.#code = exitCode;
      this.#signal = signal ?? null;
      this.#output.dispose();
      const listeners = [...this.#listeners];
      this.#listeners.clear();
      // The callback keeps the Node signature: `null` is "no signal", and `result()` is the
      // authoritative record of how the login ended.
      for (const listener of listeners) listener(exitCode, null);
    });
  }

  get pid(): number {
    return this.#pty.pid;
  }

  get exitCode(): number | null {
    return this.#code;
  }

  get signalCode(): NodeJS.Signals | null {
    return null;
  }

  get interrupted(): boolean {
    return this.#stopped;
  }

  /** The CLI's real result: a stopped pseudo-terminal still reports a number, never `null`. */
  result(): { readonly code: number; readonly signal: number | null } | null {
    return this.#code === null ? null : { code: this.#code, signal: this.#signal };
  }

  kill(signal: NodeJS.Signals = "SIGHUP"): boolean {
    if (this.#code !== null) return false;
    if (this.#platform !== "win32") {
      try {
        process.kill(-this.pid, signal);
        this.#stopped = true;
        return true;
      } catch {}
    }
    try {
      // Windows signals are not supported by the library: its own kill closes the console.
      this.#pty.kill();
      this.#stopped = true;
      return true;
    } catch {
      return false;
    }
  }

  once(_event: "exit", listener: ExitListener): this {
    const result = this.result();
    if (result) queueMicrotask(() => listener(result.code, null));
    else this.#listeners.add(listener);
    return this;
  }

  off(_event: "exit", listener: ExitListener): this {
    this.#listeners.delete(listener);
    return this;
  }
}

function loginFailed(message: string): ProviderProcessFailed {
  return new ProviderProcessFailed({ cause: new Error(message) });
}

/** Reads the login's result, so a stop that ends with code 0 is still a cancel, not a sign-in. */
export function waitForPtyExit(login: StopPtyLoginTarget): Effect.Effect<void, ProviderProcessFailed> {
  return Effect.callback<void, ProviderProcessFailed>((resume) => {
    let settled = false;
    const settle = (result: { readonly code: number; readonly signal: number | null }) => {
      if (settled) return;
      settled = true;
      if (result.code === 0 && result.signal === null && !login.interrupted) return resume(Effect.void);
      if (login.interrupted)
        return resume(Effect.fail(loginFailed(sourceText("error.provider.terminalLoginCancelled"))));
      const reason = result.signal === null ? `code ${String(result.code)}` : `signal ${String(result.signal)}`;
      resume(Effect.fail(loginFailed(sourceText("error.provider.terminalLoginStopped", { reason }))));
    };
    const listener: ExitListener = () => {
      const result = login.result();
      if (result) settle(result);
    };
    const current = login.result();
    if (current) settle(current);
    else login.once("exit", listener);
    return Effect.sync(() => login.off("exit", listener));
  });
}

/** The login's own finish condition: a real exit, or a timeout that stops the child first. */
export function ptyLoginDone(login: StopPtyLoginTarget, timeoutMs: number): Effect.Effect<void, ProviderProcessFailed> {
  return waitForPtyExit(login).pipe(
    Effect.timeoutOrElse({
      duration: timeoutMs,
      orElse: () =>
        Effect.gen(function* () {
          yield* stopPtyLogin(login).pipe(Effect.ignore);
          return yield* loginFailed(sourceText("error.provider.terminalLoginTimedOut"));
        }),
    }),
  );
}

/**
 * Stops the login the way the console helper does: a polite signal first, then a forced one when the
 * pseudo-terminal does not close in time, so Cancel never leaves a `cmdc login` behind. The CLI's
 * `SIGTERM` handler calls `process.exit(0)`, so a clean exit after a stop must not read as a
 * successful sign-in: `interrupted` keeps that distinction in `waitForPtyExit`.
 */
export const stopPtyLogin = Effect.fn("ProviderPtyLogin.stop")(function* (login: StopPtyLoginTarget) {
  if (login.exitCode !== null) return;
  if (!login.kill("SIGTERM")) return;
  const ended = yield* Effect.promise(
    () =>
      new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), EXIT_GRACE_MS);
        login.once("exit", () => {
          clearTimeout(timer);
          resolve(true);
        });
      }),
  );
  if (ended) return;
  // A CLI stuck in teardown can ignore SIGTERM; SIGKILL is the only signal that cannot be ignored.
  login.kill("SIGKILL");
});

export const startProviderPtyLogin = Effect.fn("ProviderPtyLogin.start")(function* (
  cli: ProviderPtyCli,
  command: ProviderPtyLoginCommand,
): Effect.fn.Return<ProviderPtyLogin, ProviderClientOperationError, Scope.Scope> {
  const { timeoutMs, argv = [], env = {}, cwd = homedir(), platform = process.platform } = command;
  const size = command.size ?? { cols: DEFAULT_COLUMNS, rows: DEFAULT_ROWS };
  const pty = yield* providerCall(() => loadNodePty());
  const child = yield* Effect.acquireRelease(
    providerSync(
      () =>
        new PtyProcess(
          pty.spawn(cli.executable, [...argv], {
            name: "xterm-256color",
            cols: size.cols,
            rows: size.rows,
            cwd,
            env: { ...process.env, ...cliPathEnvironment(cli), ...env },
          }),
          platform,
        ),
    ),
    (login) => stopPtyLogin(login).pipe(Effect.ignore),
  );
  const done = ptyLoginDone(child, timeoutMs);
  return { child, done };
});
