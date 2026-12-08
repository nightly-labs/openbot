import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { sourceText } from "@openbot/i18n/source";
import { Effect, type Scope } from "effect";
import type { CliLoginProcess } from "./agent/cli-login-flow";
import { waitForSuccessfulProcess } from "./agent/provider-status";
import { type AgentCliInfo, batchArgument, cliPathEnvironment, isWindowsLauncherScript } from "./cli";
import { type ProviderClientOperationError, providerCall, providerSync } from "./provider-client-effects";
import { startProviderPtyLogin } from "./provider-pty-login";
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
 *
 * Windows keeps this console helper. Linux does not use it: `startProviderTerminalLogin` runs the CLI
 * in OpenBot's own pseudo-terminal there (`provider-pty-login.ts`), so no terminal emulator is needed.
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
 * Linux has no single terminal emulator, and the sign-in does not need one. OpenBot runs the CLI in
 * its own pseudo-terminal (`provider-pty-login.ts`), which gives Ink a real TTY on every distribution
 * and on a headless host, without `gnome-terminal`, `konsole` or `xterm` on the machine.
 */

export const startProviderTerminalLogin = Effect.fn("ProviderTerminalLogin.start")(function* (
  cli: AgentCliInfo,
  command: {
    readonly timeoutMs: number;
    readonly argv?: readonly string[];
    readonly env?: Readonly<Record<string, string>>;
    readonly hidden?: boolean;
    /** Test seam: the platform decides the helper, and defaults to the host's own. */
    readonly platform?: NodeJS.Platform;
    /** Opens a link the CLI prints when it cannot start a browser itself. */
    readonly openExternal?: (url: string) => Promise<void>;
    /** Domains accepted for that link; absent disables the fallback. */
    readonly browserFallbackDomains?: readonly string[];
  },
): Effect.fn.Return<CliLoginProcess, ProviderClientOperationError, Scope.Scope> {
  const {
    timeoutMs,
    argv = [],
    env = {},
    hidden = false,
    platform = process.platform,
    openExternal,
    browserFallbackDomains,
  } = command;
  if (platform === "darwin") {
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
  if (platform !== "win32") {
    return yield* startProviderPtyLogin(cli, {
      timeoutMs,
      argv,
      env,
      platform,
      ...(browserFallbackDomains ? { browserFallbackDomains } : {}),
      ...(openExternal ? { openExternal: (url: string) => openExternal(url).catch(() => undefined) } : {}),
    });
  }
  const child = yield* Effect.acquireRelease(
    providerSync(() => {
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
