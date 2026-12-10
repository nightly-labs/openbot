// @vitest-environment node

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localizeSourceText, sourceText } from "@openbot/i18n/source";
import { Cause, Effect, Exit, type Scope } from "effect";
import { afterEach, describe, expect, it } from "vitest";
import { CliLoginFlow } from "./agent/cli-login-flow";
import { providerFailureStatus } from "./agent/provider-status";
import type { RunningProcess } from "./process-launch";
import {
  type ProviderPtySession,
  PtyProcess,
  ptyLoginDone,
  type StopPtyLoginTarget,
  startProviderPtyLogin,
  stopPtyLogin,
  waitForPtyExit,
} from "./provider-pty-login";
import {
  startProviderTerminalLogin,
  terminalLoginCommand,
  windowsTerminalLoginEnvironment,
  windowsTerminalLoginProcess,
} from "./provider-terminal-login";

const windows = process.platform === "win32";
const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

function tempDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), "openbot-terminal-login-"));
  directories.push(directory);
  return directory;
}

/** Runs one login to its end in its own scope, the same way the runtime owns a login. */
async function runLogin<A, E>(effect: Effect.Effect<A, E, Scope.Scope>) {
  return Effect.runPromise(Effect.scoped(Effect.exit(effect)));
}

/** Runs the login's `done` and stops it afterwards, as the runtime does when the user cancels. */
async function finishLogin(
  effect: Effect.Effect<{ readonly done: Effect.Effect<void, unknown> }, unknown, Scope.Scope>,
) {
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const login = yield* effect;
        return yield* Effect.exit(login.done);
      }),
    ),
  );
}

/**
 * `ProviderProcessFailed` carries an `Error` through `Schema.Defect`, and `JSON.stringify` drops it
 * (`{}`), so the assertion reads the message itself instead of the shape of the cause.
 */
function failureText(exit: Exit.Exit<unknown, unknown>): string {
  if (Exit.isSuccess(exit)) return "";
  const error = Cause.squash(exit.cause);
  const cause = typeof error === "object" && error !== null && "cause" in error ? error.cause : undefined;
  return cause instanceof Error ? cause.message : String(error);
}

/**
 * Runs the real PowerShell login script and returns the arguments the probe received. Every run uses
 * the hidden window: the probes need a console, not a visible one, and a test must not flash windows on
 * the user's desktop. `hidden` stays a parameter for the one test that asserts the flag itself.
 */
function runWindowsLogin(
  executable: string,
  argv: readonly string[],
  output: string,
  hidden = true,
  timeout = 120_000,
) {
  const login = windowsTerminalLoginProcess(executable, argv, hidden);
  const result = spawnSync(login.command, login.args, {
    env: { ...process.env, ...login.env, OPENBOT_PROBE_OUT: output },
    encoding: "utf8",
    timeout,
    windowsHide: true,
  });
  const received = (): string[] => JSON.parse(readFileSync(output, "utf8"));
  return { result, received };
}

const PROBE = `import { writeFileSync } from "node:fs";
writeFileSync(process.env.OPENBOT_PROBE_OUT, JSON.stringify(process.argv.slice(2)));
`;

/** Exits 0 only with a real TTY, a positive width, working raw mode and the login environment. */
const TTY_PROBE = `const tty = process.stdin.isTTY === true && process.stdout.isTTY === true;
const sized = Number(process.stdout.columns) > 0;
let rawMode = false;
try {
  process.stdin.setRawMode(true);
  process.stdin.setRawMode(false);
  rawMode = true;
} catch {}
if (process.env.OPENBOT_PROBE_EXPECT) {
  const probe = { tty, sized, rawMode, term: process.env.TERM, login: process.env.OPENBOT_PROBE_EXPECT };
  process.stdout.write(JSON.stringify(probe));
}
process.exit(tty && sized && rawMode ? 0 : 1);
`;

const ARGUMENTS = ["a b", "a&b", "a|b", 'a"b', 'a\\"b', "a\\", "C:\\x y\\", "%PATH%", "", "a  b"];

/**
 * A stand-in for the pseudo-terminal whose CLI ignores `SIGTERM`, like Command Code's own handler,
 * and only dies on `SIGKILL`. No `pid` keeps the Windows process-tree helper away from a made-up
 * process, so the same fake runs on every host.
 */
function fakePtyLogin() {
  const signals: NodeJS.Signals[] = [];
  let code: number | null = null;
  const listeners: ((value: number | null, signal: NodeJS.Signals | null) => void)[] = [];
  const finish = (value: number) => {
    if (code !== null) return;
    code = value;
    for (const listener of listeners.splice(0)) listener(value, null);
  };
  const login: RunningProcess & StopPtyLoginTarget = {
    get exitCode() {
      return code;
    },
    get signalCode(): NodeJS.Signals | null {
      return null;
    },
    get interrupted() {
      return signals.length > 0;
    },
    result: () => (code === null ? null : { code, signal: null }),
    kill: (signal = "SIGHUP") => {
      signals.push(signal);
      // SIGTERM is ignored on purpose; only the forced signal ends this login.
      if (signal === "SIGKILL") finish(137);
      return true;
    },
    once(_event, listener) {
      listeners.push(listener);
      return login;
    },
    off(_event, listener) {
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
      return login;
    },
  };
  return { login, signals };
}

/**
 * Runs `CliLoginFlow`, the object the runtime uses for Connect and Cancel. `start` returns the fake
 * PTY and the real `ptyLoginDone`, so the test covers the same stop, scope and status path that a
 * real login takes, with no OAuth.
 */
function flowHarness(scoped: Scope.Scope) {
  const failures: unknown[] = [];
  let cleared = 0;
  const flow = new CliLoginFlow({
    scope: () => scoped,
    resolveCli: () => Effect.succeed({ executable: process.execPath, version: "1.0.0" }),
    authenticate: () => Effect.die("a failing login must not authenticate"),
    activate: () => Effect.die("a failing login must not activate a client"),
    setConnecting: () => undefined,
    clearConnectionState: () => {
      cleared += 1;
    },
    setFailure: (_provider, error) => {
      failures.push(error);
    },
  });
  return { flow, failures, cleared: () => cleared };
}

describe("provider terminal login", () => {
  it("passes the CLI arguments through the Windows console script", () => {
    expect(windowsTerminalLoginEnvironment("C:\\Users\\me\\AppData\\Roaming\\npm\\cmdc.cmd", ["login"])).toEqual({
      OPENBOT_LOGIN_EXECUTABLE: "C:\\Users\\me\\AppData\\Roaming\\npm\\cmdc.cmd",
      OPENBOT_LOGIN_ARGUMENTS: '["login"]',
      OPENBOT_LOGIN_WINDOW: "normal",
    });
    expect(windowsTerminalLoginEnvironment("C:\\bin\\pi.exe", [])).toEqual({
      OPENBOT_LOGIN_EXECUTABLE: "C:\\bin\\pi.exe",
      OPENBOT_LOGIN_ARGUMENTS: "[]",
      OPENBOT_LOGIN_WINDOW: "normal",
    });
    expect(windowsTerminalLoginEnvironment("C:\\Users\\me\\AppData\\Roaming\\npm\\cmdc.cmd", ["login"], true)).toEqual({
      OPENBOT_LOGIN_EXECUTABLE: "C:\\Users\\me\\AppData\\Roaming\\npm\\cmdc.cmd",
      OPENBOT_LOGIN_ARGUMENTS: '["login"]',
      OPENBOT_LOGIN_WINDOW: "hidden",
    });
  });

  it("writes macOS login commands that carry the CLI environment", () => {
    // Terminal's `do script` runs the user's shell. `/usr/bin/env` sets the CLI's own variables in any
    // POSIX shell, so the login gets the same update-check opt-out as the ACP process.
    expect(terminalLoginCommand("/usr/local/bin/cmd", ["login"])).toBe("'/usr/local/bin/cmd' 'login'");
    expect(
      terminalLoginCommand("/usr/local/bin/cmd", ["login"], { COMMANDCODE_SKIP_UPDATES: "1", DO_NOT_TRACK: "1" }),
    ).toBe("'/usr/bin/env' 'COMMANDCODE_SKIP_UPDATES=1' 'DO_NOT_TRACK=1' '/usr/local/bin/cmd' 'login'");
    // Every element is single-quoted, so a value with a quote or a space cannot split the command.
    expect(terminalLoginCommand("/bin/cmd", [], { OPENBOT_X: "a'b c" })).toBe(
      "'/usr/bin/env' 'OPENBOT_X=a'\\''b c' '/bin/cmd'",
    );
  });

  it.skipIf(!windows)(
    "keeps whitespace and metacharacters intact for a native executable",
    () => {
      const directory = tempDirectory();
      const probe = join(directory, "probe.mjs");
      const output = join(directory, "arguments.json");
      writeFileSync(probe, PROBE);
      const { result, received } = runWindowsLogin(process.execPath, [probe, ...ARGUMENTS], output);
      expect(result.status).toBe(0);
      expect(received()).toEqual(ARGUMENTS);
    },
    120_000,
  );

  it.skipIf(!windows)(
    "keeps whitespace and metacharacters intact through an npm batch shim",
    () => {
      const directory = tempDirectory();
      // npm installs `cmdc.cmd` next to a path that often contains spaces ("Program Files"), and the
      // shim forwards `%*` through `cmd.exe`, whose parsing differs from a native executable.
      const folder = join(directory, "Program Files", "node");
      mkdirSync(folder, { recursive: true });
      const probe = join(directory, "probe.mjs");
      const shim = join(folder, "cmdc.cmd");
      const output = join(directory, "arguments.json");
      writeFileSync(probe, PROBE);
      writeFileSync(shim, `@echo off\r\n"${process.execPath}" "${probe}" %*\r\n`);
      const { result, received } = runWindowsLogin(shim, ARGUMENTS, output);
      expect(result.status).toBe(0);
      expect(received()).toEqual(ARGUMENTS);
    },
    120_000,
  );

  it.skipIf(!windows)(
    "propagates the CLI exit code instead of reporting success",
    () => {
      const directory = tempDirectory();
      const shim = join(directory, "failing.cmd");
      writeFileSync(shim, "@echo off\r\nexit /b 5\r\n");
      const { result } = runWindowsLogin(shim, [], join(directory, "unused.json"));
      expect(result.status).toBe(5);
    },
    120_000,
  );

  it.skipIf(!windows)(
    "exits non-zero when Start-Process fails to start the CLI",
    () => {
      const directory = tempDirectory();
      for (const missing of [join(directory, "missing.cmd"), join(directory, "missing.exe")]) {
        const { result } = runWindowsLogin(missing, ["login"], join(directory, "unused.json"));
        // `$p` stays null after a failed `Start-Process`, and `$null.ExitCode` would read as 0.
        expect(result.status, missing).not.toBe(0);
      }
    },
    120_000,
  );

  it.skipIf(!windows)(
    "keeps a real TTY when the login window is hidden",
    () => {
      const directory = tempDirectory();
      const probe = join(directory, "tty.mjs");
      writeFileSync(probe, TTY_PROBE);
      const { result } = runWindowsLogin(process.execPath, [probe], join(directory, "unused.json"), true);
      // `-WindowStyle Hidden` hides the window without redirecting the handles: Ink still needs
      // `stdin`/`stdout` to be a console, a positive width, and working raw mode.
      expect(result.status).toBe(0);
    },
    120_000,
  );

  it("runs the login in OpenBot's own pseudo-terminal with no terminal emulator", async () => {
    const directory = tempDirectory();
    const probe = join(directory, "tty.mjs");
    writeFileSync(probe, TTY_PROBE);
    // An empty PATH is the point: no `x-terminal-emulator`, `gnome-terminal`, `konsole`, `xfce4-terminal`
    // or `xterm` can be found, and the login still runs because OpenBot owns the pseudo-terminal.
    const emptyPath = tempDirectory();
    const exit = await runLogin(
      startProviderPtyLogin(
        { executable: process.execPath, launchPath: emptyPath },
        {
          timeoutMs: 30_000,
          argv: [probe],
          env: { OPENBOT_PROBE_EXPECT: "linux", COMMANDCODE_SKIP_UPDATES: "1" },
        },
      ).pipe(
        Effect.flatMap((login) =>
          Effect.gen(function* () {
            return yield* login.done.pipe(Effect.as(true));
          }),
        ),
      ),
    );
    // The probe exits 0 only when `stdin` and `stdout` are TTYs, the width is set and raw mode works.
    expect(Exit.isSuccess(exit)).toBe(true);
  }, 60_000);

  it("gives a Linux sign-in the pseudo-terminal, not a terminal emulator", async () => {
    const directory = tempDirectory();
    const probe = join(directory, "tty.mjs");
    writeFileSync(probe, TTY_PROBE);
    // `startProviderTerminalLogin` is the entry point the runtime calls. On Linux it must not look
    // for an emulator: the empty PATH below has none, and the login still succeeds.
    const exit = await runLogin(
      startProviderTerminalLogin(
        { executable: process.execPath, version: "1.0.0", launchPath: tempDirectory() },
        { timeoutMs: 30_000, argv: [probe], platform: "linux", env: { OPENBOT_PROBE_EXPECT: "linux" } },
      ).pipe(
        Effect.flatMap((login) =>
          Effect.gen(function* () {
            return yield* login.done.pipe(Effect.as(true));
          }),
        ),
      ),
    );
    expect(Exit.isSuccess(exit)).toBe(true);
  }, 60_000);

  it("drains a chatty login so the pseudo-terminal does not block it", async () => {
    // A pseudo-terminal stops the child once the output buffer fills; the login succeeds only
    // because OpenBot keeps reading while the TUI stays invisible.
    const exit = await finishLogin(
      startProviderPtyLogin(
        { executable: process.execPath },
        { timeoutMs: 20_000, argv: ["-e", "process.stdout.write('x'.repeat(512 * 1024))"] },
      ),
    );
    expect(Exit.isSuccess(exit)).toBe(true);
  }, 30_000);

  it("reports a failed login instead of a success", async () => {
    const exit = await finishLogin(
      startProviderPtyLogin({ executable: process.execPath }, { timeoutMs: 30_000, argv: ["-e", "process.exit(3)"] }),
    );
    expect(Exit.isFailure(exit)).toBe(true);
    expect(failureText(exit)).toContain("code 3");
  }, 60_000);

  it("stops a login that overruns its timeout", async () => {
    const started = Date.now();
    const exit = await finishLogin(
      startProviderPtyLogin(
        { executable: process.execPath },
        { timeoutMs: 2_000, argv: ["-e", "setTimeout(() => process.exit(0), 60_000)"] },
      ),
    );
    expect(Exit.isFailure(exit)).toBe(true);
    expect(failureText(exit)).toContain("timed out");
    expect(Date.now() - started).toBeLessThan(20_000);
  }, 60_000);

  it("runs the whole cancel path with a PTY that ignores SIGTERM", async () => {
    // Cancel reaches the same code the runtime uses: the flow stops the tree, closes the login scope
    // and waits for the task. The CLI here ignores the polite signal, so only SIGKILL can end it.
    let signals: NodeJS.Signals[] = [];
    const result = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const { flow, failures, cleared } = flowHarness(yield* Effect.scope);
          yield* flow.start("commandcode", () =>
            Effect.gen(function* () {
              const fake = fakePtyLogin();
              signals = fake.signals;
              yield* Effect.addFinalizer(() => stopPtyLogin(fake.login).pipe(Effect.ignore));
              return { child: fake.login, done: ptyLoginDone(fake.login, 30_000) };
            }),
          );
          yield* flow.cancel("commandcode", sourceText("error.provider.terminalLoginCancelled"));
          return { failures, cleared: cleared() };
        }),
      ),
    );
    // A cancel ends the process for real, and Settings gets the specific "cancelled" text instead of
    // the generic "could not connect" fallback.
    expect(signals).toContain("SIGTERM");
    expect(signals).toContain("SIGKILL");
    expect(result.cleared).toBe(0);
    expect(result.failures).toHaveLength(1);
    const status = providerFailureStatus("commandcode", result.failures[0], "1.0.0", "linux");
    const message = status.message ?? "";
    expect(message).toContain("cancelled");
    expect(message).not.toContain("could not connect");
    expect(localizeSourceText(message, "pl")).toContain("anulowane");
  }, 20_000);

  it("reports a timeout from the whole flow with the specific message, not the generic one", async () => {
    // The PTY refuses to exit on SIGTERM, so the timeout escalates to SIGKILL and fails. The error
    // then travels through `CliLoginFlow` and the provider status, which must keep the specific text
    // and localize it instead of showing "OpenBot could not connect…".
    let failure: unknown;
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const { flow, failures } = flowHarness(yield* Effect.scope);
          yield* flow.start("commandcode", () =>
            Effect.gen(function* () {
              const fake = fakePtyLogin();
              yield* Effect.addFinalizer(() => stopPtyLogin(fake.login).pipe(Effect.ignore));
              return { child: fake.login, done: ptyLoginDone(fake.login, 20) };
            }),
          );
          // The timeout fires on its own; wait until the flow has reported it.
          while (failures.length === 0) yield* Effect.sleep(20);
          failure = failures[0];
        }),
      ),
    );
    const status = providerFailureStatus("commandcode", failure, "1.0.0", "linux");
    const message = status.message ?? "";
    expect(message.toLowerCase()).toContain("timed out");
    expect(message).not.toContain("could not connect");
    // The message is a source key, so Settings shows it in the user's language.
    expect(localizeSourceText(message, "pl")).toContain("limit czasu");
  }, 30_000);

  it("escalates to SIGKILL when the login ignores SIGTERM", async () => {
    // A CLI stuck in teardown can ignore SIGTERM; the stop must still end it. The fake models that,
    // so the escalation is exercised on every platform, including the Windows host used for review.
    const signals: NodeJS.Signals[] = [];
    let code: number | null = null;
    const listeners: ((value: number | null, signal: NodeJS.Signals | null) => void)[] = [];
    const login: StopPtyLoginTarget = {
      get exitCode() {
        return code;
      },
      get interrupted() {
        return signals.length > 0;
      },
      result: () => (code === null ? null : { code, signal: null }),
      kill: (signal) => {
        signals.push(signal);
        if (signal === "SIGKILL") {
          code = 137;
          for (const listener of listeners.splice(0)) listener(code, null);
        }
        return true;
      },
      once: (_event, listener) => {
        listeners.push(listener);
        return login;
      },
      off: (_event, listener) => {
        const index = listeners.indexOf(listener);
        if (index >= 0) listeners.splice(index, 1);
        return login;
      },
    };
    await Effect.runPromise(stopPtyLogin(login));
    expect(signals).toEqual(["SIGTERM", "SIGKILL"]);
  }, 20_000);

  it.skipIf(windows)(
    "stops a real login that ignores SIGTERM after the grace period",
    async () => {
      // On POSIX the signal goes to the pseudo-terminal's session, and only SIGKILL can end a CLI
      // whose handler ignores SIGTERM.
      const started = Date.now();
      const exit = await Effect.runPromise(
        Effect.scoped(
          Effect.gen(function* () {
            const login = yield* startProviderPtyLogin(
              { executable: process.execPath },
              {
                timeoutMs: 30_000,
                argv: ["-e", "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)"],
              },
            );
            yield* stopPtyLogin(login.child);
            return yield* Effect.exit(login.done);
          }),
        ),
      );
      expect(Exit.isFailure(exit)).toBe(true);
      expect(failureText(exit)).toContain("cancelled");
      expect(Date.now() - started).toBeGreaterThanOrEqual(1_800);
    },
    30_000,
  );

  it("does not report a stopped login as success", async () => {
    // The CLI's SIGTERM handler calls `process.exit(0)`, so a stopped login would otherwise look
    // like a finished one. Cancel and timeout must never grant a sign-in.
    const exit = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const login = yield* startProviderPtyLogin(
            { executable: process.execPath },
            { timeoutMs: 30_000, argv: ["-e", "setInterval(() => {}, 1000)"] },
          );
          yield* stopPtyLogin(login.child);
          return yield* Effect.exit(login.done);
        }),
      ),
    );
    expect(Exit.isFailure(exit)).toBe(true);
    expect(failureText(exit)).toContain("cancelled");
  }, 30_000);

  it("treats a stopped login that exits 0 as cancelled", async () => {
    // The CLI's SIGTERM handler calls `process.exit(0)`. A code-only check would read that as a
    // finished sign-in, so the PTY records that OpenBot asked it to stop.
    const exitListeners: ((event: { exitCode: number; signal?: number }) => void)[] = [];
    const pty: ProviderPtySession = {
      pid: 7,
      onData: () => ({ dispose: () => undefined }),
      onExit: (listener) => {
        exitListeners.push(listener);
        return { dispose: () => undefined };
      },
      kill: () => undefined,
    };
    const child = new PtyProcess(pty, "linux");
    expect(child.kill("SIGTERM")).toBe(true);
    for (const listener of exitListeners) listener({ exitCode: 0 });
    const exit = await Effect.runPromise(Effect.exit(waitForPtyExit(child)));
    expect(Exit.isFailure(exit)).toBe(true);
    expect(failureText(exit)).toContain("cancelled");
  });

  it("decodes the pseudo-terminal exit as the CLI's own result", () => {
    // A stopped terminal reports a number from `forkpty`, never a Node signal, so `waitForSuccessfulProcess`
    // style checks must read `result()` rather than `signalCode`.
    const listeners: ((event: { exitCode: number; signal?: number }) => void)[] = [];
    const pty: ProviderPtySession = {
      pid: 4242,
      onExit: (listener: (event: { exitCode: number; signal?: number }) => void) => {
        listeners.push(listener);
        return { dispose: () => undefined };
      },
      kill: () => undefined,
      onData: () => ({ dispose: () => undefined }),
    };
    const process = new PtyProcess(pty, "linux");
    const seen: (number | null)[] = [];
    process.once("exit", (code) => seen.push(code));
    expect(process.result()).toBeNull();
    for (const listener of listeners) listener({ exitCode: 0 });
    expect(process.result()).toEqual({ code: 0, signal: null });
    expect(seen).toEqual([0]);
  });

  it.skipIf(!windows)(
    "routes a Windows login through the console helper, not the pseudo-terminal",
    async () => {
      // The PTY is opt-in for POSIX. Windows keeps the hidden console because it is verified there and
      // gives Ink a real console without a helper process.
      const directory = tempDirectory();
      const shim = join(directory, "ok.cmd");
      writeFileSync(shim, "@echo off\r\nexit /b 0\r\n");
      const exit = await runLogin(
        startProviderTerminalLogin(
          { executable: shim, version: "1.0.0", launchPath: process.env.PATH ?? "" },
          { timeoutMs: 30_000, argv: ["login"], platform: "win32", hidden: true },
        ),
      );
      expect(Exit.isSuccess(exit)).toBe(true);
    },
    60_000,
  );
});
