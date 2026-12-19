import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type AgentProviderId, agentProviderName, type ProviderRuntimeSnapshot } from "@openbot/contracts/ipc";
import { sourceTextValues } from "@openbot/i18n";
import { sourceText } from "@openbot/i18n/source";
import { normalizeMessage } from "@openbot/user-errors/reference";
import lockValue from "../native-runtime.lock.json";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { ProviderRuntimeManager, runtimeTarget } from "../src/main/provider-runtime-manager";
import { parseAgentRuntimeLock } from "./agent-runtime-lock";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-update-check-failed-e2e");
const lock = parseAgentRuntimeLock(lockValue);
const target =
  runtimeTarget(process.platform, process.arch) ?? assert.fail("this platform has managed provider runtimes");
const codexApi = lock.codex.repository.replace("https://github.com/", "https://api.github.com/repos/");

type GitHub = "ok" | "rate-limited" | "down";

interface Outcome {
  error: string | null;
  statusBeforeError: boolean;
  codexAvailableVersion: string | null;
}

interface Report {
  passed: boolean;
  target: string;
  codexRateLimited?: Outcome;
  codexOff?: Outcome;
  codexChecked?: Outcome;
  codexRateLimitedAfterCheck?: Outcome;
  allSourcesDown?: Outcome;
}

const report: Report = { passed: false, target };
const root = await mkdtemp(join(tmpdir(), "openbot-provider-update-check-failed-e2e-"));
const managers: ProviderRuntimeManager[] = [];

function releaseFetch(github: () => GitHub) {
  return async (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input);
    const mode = github();
    if (mode === "down") throw new TypeError("fetch failed");
    if (url.startsWith("https://api.github.com/")) {
      if (mode === "rate-limited")
        return new Response(JSON.stringify({ message: "API rate limit exceeded" }), {
          status: 403,
          headers: { "x-ratelimit-remaining": "0" },
        });
      if (url !== `${codexApi}/releases/latest`) return new Response("{}", { status: 404 });
      return Response.json({
        tag_name: `rust-v${lock.codex.version}`,
        assets: [{ name: lock.codex.artifacts[target].asset, digest: `sha256:${"a".repeat(64)}`, size: 10 }],
      });
    }
    if (url === `${lock.grok.distribution}/stable`) return new Response(lock.grok.version);
    if (url.startsWith(`${lock.grok.distribution}/`))
      return new Response("x", { status: 206, headers: { "content-range": "bytes 0-0/100" } });
    throw new TypeError("fetch failed");
  };
}

async function openManager(name: string, on: readonly AgentProviderId[], github: () => GitHub) {
  const manager = new ProviderRuntimeManager({
    root: join(root, name),
    isProviderOn: (provider) => on.includes(provider),
    lock,
    fetchImpl: releaseFetch(github),
  });
  managers.push(manager);
  await runCauseEffect(manager.initialize());
  return manager;
}

async function check(manager: ProviderRuntimeManager): Promise<Outcome> {
  let statusSeen = false;
  const listener = (_snapshot: ProviderRuntimeSnapshot) => {
    statusSeen = true;
  };
  manager.on("status", listener);
  try {
    await runCauseEffect(manager.checkForUpdates());
    return { error: null, statusBeforeError: false, codexAvailableVersion: availableCodex(manager) };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : String(error),
      statusBeforeError: statusSeen,
      codexAvailableVersion: availableCodex(manager),
    };
  } finally {
    manager.off("status", listener);
  }
}

function availableCodex(manager: ProviderRuntimeManager): string | null {
  return manager.getStatus().providers.codex.availableVersion ?? null;
}

try {
  const rateLimited = await openManager("rate-limited", ["codex"], () => "rate-limited");
  report.codexRateLimited = await check(rateLimited);
  assert.equal(
    report.codexRateLimited.error,
    sourceText("error.provider.releaseCheckFailed", { names: agentProviderName("codex") }),
    "a manual check names the provider in use whose newest version it could not get",
  );
  assert.equal(report.codexRateLimited.statusBeforeError, true, "the status of the other providers goes out first");
  const ipcError = new Error(
    `Error invoking remote method 'providerRuntimes:check': Error: ${report.codexRateLimited.error}`,
  );
  assert.equal(
    sourceTextValues(normalizeMessage(ipcError), "error.provider.releaseCheckFailed")?.names,
    agentProviderName("codex"),
    "the renderer reads which providers the check could not get",
  );

  const codexOff = await openManager("codex-off", ["grok"], () => "rate-limited");
  report.codexOff = await check(codexOff);
  assert.equal(report.codexOff.error, null, "a failed lookup of a provider that is off gives no error");

  let github: GitHub = "ok";
  const checked = await openManager("checked", ["codex"], () => github);
  report.codexChecked = await check(checked);
  assert.equal(report.codexChecked.error, null, "a check that gets every newest version gives no error");
  github = "rate-limited";
  report.codexRateLimitedAfterCheck = await check(checked);
  assert.equal(
    report.codexRateLimitedAfterCheck.error,
    null,
    "a later failed lookup keeps the newest version from the earlier check and gives no error",
  );

  const down = await openManager("down", ["codex"], () => "down");
  report.allSourcesDown = await check(down);
  assert.equal(
    report.allSourcesDown.error,
    sourceText("error.provider.releaseSourcesUnreachable"),
    "a check that reaches no release source keeps its own error",
  );

  report.passed = true;
} finally {
  await Promise.all(managers.map((manager) => runCauseEffect(manager.stop()).catch(() => undefined)));
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
