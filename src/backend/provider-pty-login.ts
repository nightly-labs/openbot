import { homedir } from "node:os";
import type { IPty } from "@lydell/node-pty";
import { Effect, type Scope } from "effect";
import type { CliLoginProcess } from "./agent/cli-login-flow";
import { ProviderProcessFailed } from "./agent/provider-status";
import { cliPathEnvironment } from "./cli";
import type { RunningProcess } from "./process-launch";
import { type ProviderClientOperationError, providerCall, providerSync } from "./provider-client-effects";
import { watchAuthorizationLink } from "./provider-pty-browser-link";
import { stopProcessTree } from "./windows-process-tree";

/**
 * The CLI's sign-in is an interactive TUI: without a real TTY it exits at once with
 * "Raw mode is not supported". On Windows OpenBot hides a real console; on Linux it used to borrow one
 * of the installed terminal emulators, which fails on a stock GNOME or KDE install (no `xterm`) and on
 * a headless host (no display at all).
 *
 * OpenBot already ships `@lydell/node-pty` for its own agent terminal, so the sign-in now owns the
 * pseudo-terminal: a real TTY, the same behaviour on every distribution, and no terminal emulator,
 * display server or extra package on the user's machine.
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

/** Attaches the login's only reader of the pseudo-terminal, and keeps it until the login ends. */
type PtyWatcher = (pty: ProviderPtySession) => { dispose(): void };

export interface ProviderPtyLoginCommand {
  readonly timeoutMs: number;
  readonly argv?: readonly string[] | undefined;
  readonly env?: Readonly<Record<string, string>> | undefined;
  readonly cwd?: string | undefined;
  readonly size?: { readonly cols: number; readonly rows: number } | undefined;
  readonly platform?: NodeJS.Platform | undefined;
  /** Opens a link the CLI prints when it cannot start a browser itself. */
  readonly openExternal?: ((url: string) => Promise<void>) | undefined;
  /** Domains accepted for that link; an empty list disables the fallback. */
  readonly browserFallbackDomains?: readonly string[] | undefined;
}

/**
 * A `RunningProcess` view of one pseudo-terminal, so the existing cancel, timeout and process-tree
 * code works unchanged. `forkpty` puts the CLI at the head of its own session, so on POSIX a signal to
 * `-pid` reaches the CLI and anything it starts; Windows has no process groups, so it keeps the
 * library's own kill.
 */
export class PtyProcess implements RunningProcess {
  readonly #pty: ProviderPtySession;
  readonly #platform: NodeJS.Platform;
  readonly #listeners = new Set<ExitListener>();
  readonly #output: { dispose(): void };
  #code: number | null = null;
  #signal: number | null = null;

  constructor(pty: ProviderPtySession, platform: NodeJS.Platform, watch: PtyWatcher = drain) {
    this.#pty = pty;
    this.#platform = platform;
    // A pseudo-terminal blocks the child once its output buffer fills, so the login must always read
    // it even though OpenBot does not draw the TUI; the terminal emulator that used to do this is gone.
    this.#output = watch(pty);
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

  /** The CLI's real result: a stopped pseudo-terminal still reports a number, never `null`. */
  result(): { readonly code: number; readonly signal: number | null } | null {
    return this.#code === null ? null : { code: this.#code, signal: this.#signal };
  }

  kill(signal: NodeJS.Signals = "SIGHUP"): boolean {
    if (this.#code !== null) return false;
    if (this.#platform !== "win32") {
      try {
        process.kill(-this.pid, signal);
        return true;
      } catch {}
    }
    try {
      // Windows signals are not supported by the library: its own kill closes the console.
      this.#pty.kill();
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

function drain(pty: ProviderPtySession): { dispose(): void } {
  return pty.onData(() => undefined);
}

function waitForExit(login: PtyProcess): Effect.Effect<void, ProviderProcessFailed> {
  return Effect.callback<void, ProviderProcessFailed>((resume) => {
    let settled = false;
    const settle = (result: { readonly code: number; readonly signal: number | null }) => {
      if (settled) return;
      settled = true;
      if (result.code === 0 && result.signal === null) return resume(Effect.void);
      const reason = result.signal === null ? `code ${String(result.code)}` : `signal ${String(result.signal)}`;
      resume(Effect.fail(loginFailed(`Provider login stopped with ${reason}.`)));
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

/**
 * Stops the login the way the console helper does: a polite signal first, then a forced one when the
 * pseudo-terminal does not close in time, so Cancel never leaves a `cmdc login` behind.
 */
export const stopPtyLogin = Effect.fn("ProviderPtyLogin.stop")(function* (login: PtyProcess) {
  if (login.exitCode !== null) return;
  if (login.kill("SIGTERM")) {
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
  }
  yield* stopProcessTree(login).pipe(Effect.ignore);
});

export const startProviderPtyLogin = Effect.fn("ProviderPtyLogin.start")(function* (
  cli: ProviderPtyCli,
  command: ProviderPtyLoginCommand,
): Effect.fn.Return<CliLoginProcess, ProviderClientOperationError, Scope.Scope> {
  const { timeoutMs, argv = [], env = {}, cwd = homedir(), platform = process.platform } = command;
  const size = command.size ?? { cols: DEFAULT_COLUMNS, rows: DEFAULT_ROWS };
  const pty = yield* providerCall(() => loadNodePty());
  const domains = command.browserFallbackDomains ?? [];
  const openExternal = command.openExternal;
  const watch: PtyWatcher =
    openExternal && domains.length > 0 ? (session) => watchAuthorizationLink(session, domains, openExternal) : drain;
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
          watch,
        ),
    ),
    (login) => stopPtyLogin(login).pipe(Effect.ignore),
  );
  const done = waitForExit(child).pipe(
    Effect.timeoutOrElse({
      duration: timeoutMs,
      orElse: () =>
        Effect.gen(function* () {
          yield* stopPtyLogin(child).pipe(Effect.ignore);
          return yield* loginFailed("Provider login timed out.");
        }),
    }),
  );
  return { child, done };
});
