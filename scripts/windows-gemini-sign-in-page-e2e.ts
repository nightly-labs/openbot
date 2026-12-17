import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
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

function firstOpenedPage(executable: string, home: string) {
  return Effect.scoped(
    Effect.gen(function* () {
      const opened = yield* Deferred.make<string>();
      const login = yield* startAcpAuthentication({
        executable,
        argv: ["acp", `--gemini-dir=${join(home, ".gemini")}`, "--app-data-dir=antigravity-acp"],
        env: {
          WSL_DISTRO_NAME: "OpenBot",
          ...ANTIGRAVITY_UPDATE_ENV,
          HOME: home,
          USERPROFILE: home,
          APPDATA: join(home, "AppData", "Roaming"),
          LOCALAPPDATA: join(home, "AppData", "Local"),
        },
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

try {
  assert.equal(process.platform, "win32", "this check runs on Windows");
  const executable = await installRuntime();
  const home = join(root, "home");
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
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
