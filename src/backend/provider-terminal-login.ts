import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import { promisify } from "node:util";
import { sourceText } from "@openbot/i18n/source";
import { Effect, type Scope } from "effect";
import type { CliLoginProcess } from "./agent/cli-login-flow";
import { waitForSuccessfulProcess } from "./agent/provider-status";
import { type AgentCliInfo, batchArgument, cliPathEnvironment, isWindowsLauncherScript } from "./cli";
import { type ProviderClientOperationError, providerCall, providerSync } from "./provider-client-effects";
import { stopProcessTree } from "./windows-process-tree";

const execute = promisify(execFile);
const OPEN_MAC = `on run argv
  tell application "Terminal"
    activate
    set loginTab to do script (item 1 of argv)
    return tty of loginTab
  end tell
end run`;
const WAIT_MAC = `on run argv
  tell application "Terminal"
    repeat
      set foundBusy to false
      repeat with candidateWindow in windows
        repeat with candidateTab in tabs of candidateWindow
          if tty of candidateTab is item 1 of argv then
            if busy of candidateTab then set foundBusy to true
          end if
        end repeat
      end repeat
      if not foundBusy then return
      delay 0.2
    end repeat
  end tell
end run`;
const CLOSE_MAC = `on run argv
  tell application "Terminal"
    repeat with candidateWindow in windows
      repeat with candidateTab in tabs of candidateWindow
        if tty of candidateTab is item 1 of argv then
          close candidateTab
          return
        end if
      end repeat
    end repeat
  end tell
end run`;

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

/**
 * Terminal's `do script` types the text into the user's login shell, so the CLI's own environment
 * travels through `/usr/bin/env`, which works in every POSIX shell (including fish) instead of relying
 * on the `NAME=value command` prefix that fish parses differently. Without it a CLI that checks for
 * updates at startup would do so again in the terminal.
 */
export function terminalLoginCommand(
  executable: string,
  argv: readonly string[],
  env: Readonly<Record<string, string>> = {},
): string {
  const assignments = Object.entries(env).map(([name, value]) => `${name}=${value}`);
  const command = [...(assignments.length > 0 ? ["/usr/bin/env", ...assignments] : []), executable, ...argv];
  return command.map(shellQuote).join(" ");
}

/**
 * The Windows console script runs the CLI with its arguments through `Start-Process`, which gives it a
 * real console. `-ArgumentList` joins its elements with spaces and quotes nothing, so every element
 * has to arrive pre-quoted. A failed `Start-Process` leaves `$p` null, and `$null.ExitCode` is 0, so
 * the null case must exit non-zero itself or the caller would read the failure as success.
 *
 * `-Wait` waits for the whole process tree, not just the CLI: a CLI that leaves a live child behind
 * (an npm update check, for example) would keep the helper alive long after login ended. `-PassThru`
 * plus `WaitForExit()` waits for that one process instead. `ExitCode` is read after `WaitForExit()`,
 * because reading it first reports a placeholder value rather than the real exit code.
 *
 * `-WindowStyle Hidden` only hides the window: the child still gets a real console, so Ink keeps its
 * TTY and raw mode. Hiding is opt-in, because a CLI that prints a link or asks for a pasted key needs
 * the window to stay visible.
 */
const WINDOWS_LOGIN_SCRIPT =
  '$windowStyle = if ($env:OPENBOT_LOGIN_WINDOW -eq "hidden") { "Hidden" } else { "Normal" }; ' +
  "$arguments = $env:OPENBOT_LOGIN_ARGUMENTS | ConvertFrom-Json; " +
  "$p = if (@($arguments).Count -eq 0) { Start-Process -FilePath $env:OPENBOT_LOGIN_EXECUTABLE -WindowStyle $windowStyle -PassThru } " +
  "else { Start-Process -FilePath $env:OPENBOT_LOGIN_EXECUTABLE -ArgumentList $arguments -WindowStyle $windowStyle -PassThru }; " +
  "if ($null -eq $p) { exit 1 }; " +
  "$p.WaitForExit(); " +
  "if ($null -eq $p.ExitCode) { exit 1 }; " +
  "exit $p.ExitCode";

/** Quotes one argument for a native executable, following the Windows C runtime's parsing rules. */
function executableArgument(argument: string): string {
  if (argument.length > 0 && !/[\s"]/u.test(argument)) return argument;
  let quoted = '"';
  let backslashes = 0;
  for (const character of argument) {
    if (character === "\\") {
      backslashes += 1;
      continue;
    }
    if (character === '"') {
      quoted += `${"\\".repeat(backslashes * 2 + 1)}"`;
    } else {
      quoted += `${"\\".repeat(backslashes)}${character}`;
    }
    backslashes = 0;
  }
  return `${quoted}${"\\".repeat(backslashes * 2)}"`;
}

/**
 * `Start-Process` gives the CLI a real console, which an interactive login needs; Node's own pipes do not.
 * The arguments travel as one JSON array of already-quoted strings so PowerShell can neither re-split
 * them nor expand them. Batch shims go through `cmd.exe`, so they need batch quoting, which also
 * neutralises `%NAME%`; native executables keep `%` literally.
 */
export function windowsTerminalLoginEnvironment(
  executable: string,
  argv: readonly string[],
  hidden = false,
): Record<string, string> {
  const quote = isWindowsLauncherScript(executable, "win32") ? batchArgument : executableArgument;
  return {
    OPENBOT_LOGIN_EXECUTABLE: executable,
    OPENBOT_LOGIN_ARGUMENTS: JSON.stringify(argv.map((argument) => quote(argument))),
    OPENBOT_LOGIN_WINDOW: hidden ? "hidden" : "normal",
  };
}

/** The command and environment that open the Windows console login window. */
export function windowsTerminalLoginProcess(
  executable: string,
  argv: readonly string[],
  hidden = false,
): { command: string; args: string[]; env: Record<string, string> } {
  return {
    command: "powershell.exe",
    args: ["-NoProfile", "-NonInteractive", "-Command", WINDOWS_LOGIN_SCRIPT],
    env: windowsTerminalLoginEnvironment(executable, argv, hidden),
  };
}

/**
 * Linux has no single terminal emulator. `xterm` is the smallest common one but is missing from a
 * stock GNOME or KDE install, so a hard-coded `spawn("xterm")` turns Connect into ENOENT there.
 * Each entry also carries its own "run this program" flag: `gnome-terminal` separates the command
 * with `--`, and `xfce4-terminal` uses `-x`, so one shared argument list would be wrong.
 */
const LINUX_TERMINALS: readonly {
  readonly command: string;
  readonly args: (executable: string, argv: readonly string[]) => string[];
}[] = [
  { command: "x-terminal-emulator", args: (executable, argv) => ["-e", executable, ...argv] },
  { command: "gnome-terminal", args: (executable, argv) => ["--", executable, ...argv] },
  { command: "konsole", args: (executable, argv) => ["-e", executable, ...argv] },
  { command: "xfce4-terminal", args: (executable, argv) => ["-x", executable, ...argv] },
  { command: "xterm", args: (executable, argv) => ["-e", executable, ...argv] },
];

function onSearchPath(command: string, searchPath: string | undefined): boolean {
  if (!searchPath) return false;
  return searchPath.split(delimiter).some((folder) => folder.length > 0 && existsSync(join(folder, command)));
}

/**
 * Picks the first terminal emulator that exists on `PATH`, in the preference order above, so a
 * GNOME or KDE desktop gets its own terminal instead of failing on a missing `xterm`. Returns null
 * when none is found; the caller then reports `error.provider.terminalLoginFailed` rather than
 * letting the spawn fail with a bare ENOENT.
 */
export function linuxTerminalLoginProcess(
  executable: string,
  argv: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): { command: string; args: string[] } | null {
  for (const terminal of LINUX_TERMINALS)
    if (onSearchPath(terminal.command, env.PATH)) {
      return { command: terminal.command, args: terminal.args(executable, argv) };
    }
  return null;
}

export const startProviderTerminalLogin = Effect.fn("ProviderTerminalLogin.start")(function* (
  cli: AgentCliInfo,
  command: {
    readonly timeoutMs: number;
    readonly argv?: readonly string[];
    readonly env?: Readonly<Record<string, string>>;
    readonly hidden?: boolean;
  },
): Effect.fn.Return<CliLoginProcess, ProviderClientOperationError, Scope.Scope> {
  const { timeoutMs, argv = [], env = {}, hidden = false } = command;
  if (process.platform === "darwin") {
    const opened = yield* providerCall(() =>
      execute("/usr/bin/osascript", ["-e", OPEN_MAC, terminalLoginCommand(cli.executable, argv, env)], {
        timeout: 30_000,
        maxBuffer: 4096,
      }),
    );
    const tty = opened.stdout.trim();
    if (!/^\/dev\/ttys\d+$/u.test(tty))
      return yield* providerSync(() => {
        throw new Error(sourceText("error.provider.terminalLoginFailed"));
      });
    yield* Effect.addFinalizer(() =>
      providerCall(() =>
        execute("/usr/bin/osascript", ["-e", CLOSE_MAC, tty], { timeout: 10_000, maxBuffer: 4096 }),
      ).pipe(Effect.ignore),
    );
    const child = yield* Effect.acquireRelease(
      providerSync(() => spawn("/usr/bin/osascript", ["-e", WAIT_MAC, tty], { stdio: "ignore" })),
      (child) => stopProcessTree(child).pipe(Effect.ignore),
    );
    return { child, done: waitForSuccessfulProcess(child, timeoutMs) };
  }
  const child = yield* Effect.acquireRelease(
    providerSync(() => {
      if (process.platform !== "win32") {
        // `hidden` is a Windows-only option: a POSIX terminal is a separate program, and hiding its
        // window is the desktop's decision, not argv OpenBot can pass.
        const login = linuxTerminalLoginProcess(cli.executable, argv);
        if (!login) throw new Error(sourceText("error.provider.terminalLoginFailed"));
        return spawn(login.command, login.args, {
          stdio: "ignore",
          env: { ...process.env, ...cliPathEnvironment(cli), ...env },
        });
      }
      const login = windowsTerminalLoginProcess(cli.executable, argv, hidden);
      return spawn(login.command, login.args, {
        stdio: "ignore",
        windowsHide: true,
        env: { ...process.env, ...cliPathEnvironment(cli), ...env, ...login.env },
      });
    }),
    (child) => stopProcessTree(child).pipe(Effect.ignore),
  );
  return { child, done: waitForSuccessfulProcess(child, timeoutMs) };
});
