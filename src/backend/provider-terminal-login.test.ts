// @vitest-environment node

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  linuxTerminalLoginProcess,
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

/**
 * Runs the real PowerShell login script and returns the arguments the probe received. Every run uses
 * the hidden window: the probes need a console, not a visible one, and a test must not flash windows on
 * the user's desktop. `hidden` stays a parameter for the one test that asserts the flag itself.
 */
function runLogin(executable: string, argv: readonly string[], output: string, hidden = true, timeout = 120_000) {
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

const TTY_PROBE = `const tty = process.stdin.isTTY === true && process.stdout.isTTY === true;
const sized = Number(process.stdout.columns) > 0;
let rawMode = false;
try {
  process.stdin.setRawMode(true);
  process.stdin.setRawMode(false);
  rawMode = true;
} catch {}
process.exit(tty && sized && rawMode ? 0 : 1);
`;

const ARGUMENTS = ["a b", "a&b", "a|b", 'a"b', 'a\\"b', "a\\", "C:\\x y\\", "%PATH%", "", "a  b"];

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

  it("finds a Linux terminal emulator that is installed, in preference order", () => {
    const directory = tempDirectory();
    const install = (name: string) => writeFileSync(join(directory, name), "");
    const env = { PATH: directory };

    // No emulator at all: the caller reports `error.provider.terminalLoginFailed` instead of an ENOENT.
    expect(linuxTerminalLoginProcess("/usr/bin/cmd", ["login"], env)).toBeNull();

    // A stock GNOME install has no `xterm`; it must still get a terminal, and only its own flag.
    install("gnome-terminal");
    expect(linuxTerminalLoginProcess("/usr/bin/cmd", ["login"], env)).toEqual({
      command: "gnome-terminal",
      args: ["--", "/usr/bin/cmd", "login"],
    });

    // `x-terminal-emulator` is the Debian alternative and wins over a directly installed one.
    install("x-terminal-emulator");
    expect(linuxTerminalLoginProcess("/usr/bin/cmd", ["login"], env)).toEqual({
      command: "x-terminal-emulator",
      args: ["-e", "/usr/bin/cmd", "login"],
    });

    // With only `xterm` present the old behaviour is kept.
    const xtermOnly = tempDirectory();
    writeFileSync(join(xtermOnly, "xterm"), "");
    expect(linuxTerminalLoginProcess("/usr/bin/cmd", ["login"], { PATH: xtermOnly })).toEqual({
      command: "xterm",
      args: ["-e", "/usr/bin/cmd", "login"],
    });
  });

  it.skipIf(!windows)(
    "keeps whitespace and metacharacters intact for a native executable",
    () => {
      const directory = tempDirectory();
      const probe = join(directory, "probe.mjs");
      const output = join(directory, "arguments.json");
      writeFileSync(probe, PROBE);
      const { result, received } = runLogin(process.execPath, [probe, ...ARGUMENTS], output);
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
      const { result, received } = runLogin(shim, ARGUMENTS, output);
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
      const { result } = runLogin(shim, [], join(directory, "unused.json"));
      expect(result.status).toBe(5);
    },
    120_000,
  );

  it.skipIf(!windows)(
    "reads the exit code after the CLI finishes, not before",
    () => {
      const directory = tempDirectory();
      const shim = join(directory, "slow.cmd");
      // Reading `ExitCode` before `WaitForExit()` reports the still-running placeholder (259/99), so a
      // CLI that does real work would look like a strange failure instead of its own exit code.
      writeFileSync(shim, `@echo off\r\n"%SystemRoot%\\System32\\ping.exe" -n 4 127.0.0.1 > nul\r\nexit /b 3\r\n`);
      const { result } = runLogin(shim, [], join(directory, "unused.json"), true, 60_000);
      expect(result.status).toBe(3);
    },
    120_000,
  );

  it.skipIf(!windows)(
    "waits for the CLI only, not for a child it leaves running",
    () => {
      const directory = tempDirectory();
      // An npm update check leaves a live `cmd /c CALL node …npm-prefix.js` behind. `-Wait` waits for
      // that whole tree, so the helper would look hung long after the CLI exited; `WaitForExit()` on
      // the one process returns at once. The child exits by itself, so the test leaves no orphan.
      const shim = join(directory, "leaky.cmd");
      writeFileSync(
        shim,
        `@echo off\r\nstart "" /b "%SystemRoot%\\System32\\ping.exe" -n 8 127.0.0.1 > nul\r\nexit /b 7\r\n`,
      );
      const started = Date.now();
      const { result } = runLogin(shim, [], join(directory, "unused.json"), true, 30_000);
      const elapsed = Date.now() - started;
      expect(result.status).toBe(7);
      expect(elapsed).toBeLessThan(4_000);
    },
    120_000,
  );

  it.skipIf(!windows)(
    "exits non-zero when Start-Process fails to start the CLI",
    () => {
      const directory = tempDirectory();
      for (const missing of [join(directory, "missing.cmd"), join(directory, "missing.exe")]) {
        const { result } = runLogin(missing, ["login"], join(directory, "unused.json"));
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
      const output = join(directory, "tty.json");
      writeFileSync(probe, TTY_PROBE);
      const { result } = runLogin(process.execPath, [probe], output, true);
      // `-WindowStyle Hidden` hides the window without redirecting the handles: Ink still needs
      // `stdin`/`stdout` to be a console, a positive width, and working raw mode.
      expect(result.status).toBe(0);
    },
    120_000,
  );
});
