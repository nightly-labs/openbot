import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Deferred, Effect } from "effect";
import { isGoogleLocalSignInPage, startAcpAuthentication } from "../src/backend/acp-sign-in";
import { ANTIGRAVITY_UPDATE_ENV } from "../src/backend/cli";

const OUT = resolve(import.meta.dirname, "../.openbot-build/windows-gemini-sign-in-page-e2e");
const VERSION =
  process.argv.find((argument) => argument.startsWith("--version="))?.slice("--version=".length) ?? "1.5.32";
const ARCHIVE = `https://github.com/google-antigravity/antigravity-cli/releases/download/${VERSION}/agy_cli_windows_x64.zip`;
const PAGE_TIMEOUT_MS = 120_000;

const report: {
  version: string;
  passed: boolean;
  page: { kind: "local" | "google" | "other"; path: string; useWebSocket: string | null } | null;
  error?: string;
  probe?: { opener: string; stdout: string; stderr: string };
} = { version: VERSION, passed: false, page: null };

const root = await mkdtemp(join(tmpdir(), "openbot-windows-gemini-sign-in-"));

async function installRuntime(): Promise<string> {
  const response = await fetch(ARCHIVE);
  assert.equal(response.ok, true, `the ${VERSION} archive downloads`);
  const archive = join(root, "agy.zip");
  await writeFile(archive, new Uint8Array(await response.arrayBuffer()));
  const folder = join(root, "runtime");
  await mkdir(folder);
  execFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-xf", archive, "-C", folder]);
  return join(folder, "antigravity.exe");
}

function runtimeEnv(home: string): Record<string, string> {
  return {
    WSL_DISTRO_NAME: "OpenBot",
    ...ANTIGRAVITY_UPDATE_ENV,
    HOME: home,
    USERPROFILE: home,
    APPDATA: join(home, "AppData", "Roaming"),
    LOCALAPPDATA: join(home, "AppData", "Local"),
  };
}

function runtimeArgv(home: string): string[] {
  return ["acp", `--gemini-dir=${join(home, ".gemini")}`, "--app-data-dir=antigravity-acp"];
}

async function probeRuntime(executable: string, home: string) {
  const folder = join(root, "probe");
  await mkdir(folder, { recursive: true });
  await mkdir(join(home, "AppData", "Roaming"), { recursive: true });
  await mkdir(join(home, "AppData", "Local"), { recursive: true });
  await writeFile(
    join(folder, "rundll32.cmd"),
    [
      "@echo off",
      'set "PROBE=%~dp0calls"',
      "setlocal EnableDelayedExpansion",
      '>>"!PROBE!" echo(!CMDCMDLINE!',
      "exit 0",
      "",
    ].join("\r\n"),
  );
  const pathKey = Object.keys(process.env).findLast((name) => name.toUpperCase() === "PATH") ?? "PATH";
  const child = spawn(executable, runtimeArgv(home), {
    env: { ...process.env, ...runtimeEnv(home), [pathKey]: `${folder};${process.env[pathKey] ?? ""}` },
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => {
    stdout += String(chunk);
  });
  child.stderr.on("data", (chunk) => {
    stderr += String(chunk);
  });
  const line = (text: string) => child.stdin.write(`${text}\n`);
  line(
    '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":1,"clientCapabilities":{},"clientInfo":{"name":"openbot","version":"0.1.0"}}}',
  );
  await new Promise((done) => setTimeout(done, 5_000));
  line('{"jsonrpc":"2.0","id":2,"method":"authenticate","params":{"methodId":"oauth-personal"}}');
  await new Promise((done) => setTimeout(done, 45_000));
  if (child.pid) execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  const opener = await readFile(join(folder, "calls"), "utf8").catch(() => "(no rundll32 call)");
  return { opener, stdout: stdout.slice(-4_000), stderr: stderr.slice(-6_000) };
}

function firstOpenedPage(executable: string, home: string) {
  return Effect.scoped(
    Effect.gen(function* () {
      const opened = yield* Deferred.make<string>();
      const login = yield* startAcpAuthentication({
        executable,
        argv: runtimeArgv(home),
        env: runtimeEnv(home),
        methodId: "oauth-personal",
        timeoutMs: PAGE_TIMEOUT_MS,
        openSignInPage: {
          site: "google",
          open: (page) => Effect.runPromise(Deferred.succeed(opened, page).pipe(Effect.asVoid)),
        },
      });
      return yield* Effect.raceFirst(
        Deferred.await(opened),
        login.done.pipe(Effect.andThen(Effect.fail(new Error("The sign-in ended before a page opened.")))),
      );
    }),
  );
}

const home = join(root, "home");
let executable: string | null = null;
try {
  assert.equal(process.platform, "win32", "this check runs on Windows");
  executable = await installRuntime();
  await mkdir(join(home, "AppData", "Roaming"), { recursive: true });
  await mkdir(join(home, "AppData", "Local"), { recursive: true });
  const page = new URL(await Effect.runPromise(firstOpenedPage(executable, home)));
  const kind = isGoogleLocalSignInPage(page)
    ? "local"
    : page.origin === "https://accounts.google.com"
      ? "google"
      : "other";
  report.page = { kind, path: page.pathname, useWebSocket: page.searchParams.get("useWebSocket") };
  assert.notEqual(kind, "other", "OpenBot gets the Gemini sign-in page from the runtime");
  if (kind === "local") {
    assert.equal(page.searchParams.get("acpOnboarding"), "1", "the whole link arrives, also after its first &");
    assert.equal(report.page.useWebSocket, "false", "the local page opens over HTTP");
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
  if (executable) report.probe = await probeRuntime(executable, join(root, "probe-home"));
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }).catch(() => undefined);
}
