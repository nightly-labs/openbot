import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";

const logger = createOpenBotLogger("windows-launcher-codex-start-e2e");
const OUTPUT = resolve(".openbot-build/windows-launcher-codex-start-e2e");
const BUNDLE = join(OUTPUT, "bundle");
const WORK = join(OUTPUT, "work");
const REPORT = join(OUTPUT, "report.json");
const ELECTRON = String(createRequire(import.meta.url)("electron"));

async function bundle(entry: string, name: string): Promise<void> {
  const result = await Bun.build({
    entrypoints: [resolve(entry)],
    outdir: BUNDLE,
    naming: `${name}.cjs`,
    target: "node",
    format: "cjs",
    external: ["electron"],
  });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
}

function runElectron(): Promise<number | null> {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    WINDOWS_LAUNCHER_CODEX_E2E_REPORT: REPORT,
    WINDOWS_LAUNCHER_CODEX_E2E_HOST: join(BUNDLE, "process-launcher-host.cjs"),
    WINDOWS_LAUNCHER_CODEX_E2E_WORK: WORK,
  };
  delete env.ELECTRON_RUN_AS_NODE;
  return new Promise((resolveExit, reject) => {
    const child = spawn(ELECTRON, [BUNDLE], { env, stdio: ["ignore", "inherit", "inherit"] });
    const deadline = setTimeout(() => child.kill("SIGKILL"), 120_000);
    child.once("error", reject);
    child.once("exit", (code) => {
      clearTimeout(deadline);
      resolveExit(code);
    });
  });
}

interface CodexRun {
  roundTrip: boolean;
  startBlockingMs: number;
  roundTripMs: number;
  stopMs: number;
  pid: number;
  grandchild: number;
  pidRunningAfterStop: boolean;
  grandchildRunningAfterStop: boolean;
}

interface RelayRun {
  toolAnswer: string;
  serverPid: number;
  serverRunningAfterClose: boolean;
  helperPid: number;
  helperRunningAfterClose: boolean;
  closeMs: number;
}

interface Report {
  failure?: string;
  platform: NodeJS.Platform;
  hostStarts: number;
  hostRequests: Record<string, number>;
  codex: { warmup: CodexRun; launcher: CodexRun; direct: CodexRun };
  relay: { launcher: RelayRun; direct: RelayRun };
}

rmSync(OUTPUT, { recursive: true, force: true });
mkdirSync(BUNDLE, { recursive: true });
writeFileSync(
  join(BUNDLE, "package.json"),
  JSON.stringify({ name: "windows-launcher-codex-start-e2e", main: "main.cjs" }),
);
await bundle("src/main/process-launcher-host.ts", "process-launcher-host");
await bundle("scripts/windows-launcher-codex-start-e2e-main.ts", "main");
const exitCode = await runElectron();
const report: Report = JSON.parse(readFileSync(REPORT, "utf8"));
if (report.failure) throw new Error(report.failure);

const treeEnds = (run: CodexRun) => report.platform !== "win32" || !run.grandchildRunningAfterStop;
const relayTreeEnds = (run: RelayRun) => report.platform !== "win32" || !run.helperRunningAfterClose;
const checks: Array<[string, boolean]> = [
  ["Electron exited cleanly", exitCode === 0],
  ["one launcher host started", report.hostStarts === 1],
  ["Codex and the MCP server started in the launcher host", report.hostRequests.spawn === 3],
  ["a Codex request through the launcher gets its answer", report.codex.launcher.roundTrip],
  ["Codex stop through the launcher ends the process", !report.codex.launcher.pidRunningAfterStop],
  ["Codex stop through the launcher ends the process tree on Windows", treeEnds(report.codex.launcher)],
  ["a Codex request with no launcher gets its answer", report.codex.direct.roundTrip],
  ["Codex stop with no launcher ends the process", !report.codex.direct.pidRunningAfterStop],
  ["Codex stop with no launcher ends the process tree on Windows", treeEnds(report.codex.direct)],
  ["an MCP tool call through the launcher gets its answer", report.relay.launcher.serverPid > 0],
  ["relay close through the launcher ends the MCP server", !report.relay.launcher.serverRunningAfterClose],
  [
    "relay close through the launcher ends the MCP server's child processes on Windows",
    relayTreeEnds(report.relay.launcher),
  ],
  ["an MCP tool call with no launcher gets its answer", report.relay.direct.serverPid > 0],
  ["relay close with no launcher ends the MCP server", !report.relay.direct.serverRunningAfterClose],
  ["relay close with no launcher ends the MCP server's child processes on Windows", relayTreeEnds(report.relay.direct)],
];

for (const [name, passed] of checks) logger.info(`${passed ? "pass" : "FAIL"}  ${name}`);
logger.info("Codex start blocking (ms)", {
  launcher: report.codex.launcher.startBlockingMs,
  direct: report.codex.direct.startBlockingMs,
});
logger.info(`Report: ${REPORT}`);
if (checks.some(([, passed]) => !passed)) process.exit(1);
