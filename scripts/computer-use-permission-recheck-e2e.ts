import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { CuaDriverRuntime, type SpawnDriverProcess } from "../src/main/cua-driver-runtime";

const OUT = resolve(import.meta.dirname, "../.openbot-build/computer-use-permission-recheck");
const BURST = 5;
const logger = createOpenBotLogger("computer-use-permission-recheck-e2e");

interface Probe {
  runtime: CuaDriverRuntime;
  grant: (granted: boolean) => void;
  failNextRead: () => void;
  checks: () => number;
  mcpAnnouncements: () => number;
  quit: () => void;
}

async function makeProbe(directory: string): Promise<Probe> {
  let screenRecording = false;
  let checks = 0;
  let announcements = 0;
  let quitting = false;
  let failNextRead = false;
  const spawnProcess: SpawnDriverProcess = () => spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"]);
  const runtime = new CuaDriverRuntime({
    executable: process.execPath,
    endpoint: { kind: "unix-socket", directory: join(directory, "socket") },
    stateDirectory: join(directory, "state"),
    supported: true,
    hostBundleId: "run.openbot.permission-recheck-e2e",
    platform: "darwin",
    spawnProcess,
    waitForSocket: async () => {},
    readPermissions: async () => {
      checks += 1;
      if (failNextRead) {
        failNextRead = false;
        throw new Error("The driver did not answer.");
      }
      return [
        { id: "screen-recording", granted: screenRecording },
        { id: "accessibility", granted: true },
      ];
    },
    quitting: () => quitting,
  });
  runtime.onMcpServerChanged(() => {
    announcements += 1;
  });
  return {
    runtime,
    grant: (granted) => {
      screenRecording = granted;
    },
    failNextRead: () => {
      failNextRead = true;
    },
    checks: () => checks,
    mcpAnnouncements: () => announcements,
    quit: () => {
      quitting = true;
    },
  };
}

async function main(): Promise<void> {
  const directory = await mkdtemp(join(tmpdir(), "cua-recheck-"));
  const probes: Probe[] = [];
  try {
    const probe = await makeProbe(join(directory, "grant"));
    probes.push(probe);
    const beforeRead = probe.checks();
    await Effect.runPromise(probe.runtime.recheckMissingPermissions());
    const checksBeforeFirstRead = probe.checks() - beforeRead;
    const first = await Effect.runPromise(probe.runtime.state());
    const missingAtStart = probe.runtime.missingPermissions();
    probe.grant(true);
    const missingAfterGrantBeforeFocus = probe.runtime.missingPermissions();
    const beforeBurst = probe.checks();
    await Promise.all(
      Array.from({ length: BURST }, () => Effect.runPromise(probe.runtime.recheckMissingPermissions())),
    );
    const burstChecks = probe.checks() - beforeBurst;
    const afterFocus = probe.runtime.lastState.status;
    const missingAfterFocus = probe.runtime.missingPermissions();
    const toolsForProviders = probe.runtime.mcpServerForProviders() !== null;
    const announcementsAfterReady = probe.mcpAnnouncements();
    const beforeReadyFocus = probe.checks();
    await Effect.runPromise(probe.runtime.recheckMissingPermissions());
    const checksWhenReady = probe.checks() - beforeReadyFocus;

    const denied = await makeProbe(join(directory, "denied"));
    probes.push(denied);
    await Effect.runPromise(denied.runtime.state());
    const deniedStart = denied.checks();
    const firstFocus = performance.now();
    await Effect.runPromise(denied.runtime.recheckMissingPermissions());
    denied.grant(true);
    await Effect.runPromise(denied.runtime.recheckMissingPermissions());
    const quickReturnMs = Math.round(performance.now() - firstFocus);
    const quickReturnChecks = denied.checks() - deniedStart;
    const quickReturnStatus = denied.runtime.lastState.status;

    const failing = await makeProbe(join(directory, "failing"));
    probes.push(failing);
    await Effect.runPromise(failing.runtime.state());
    failing.grant(true);
    failing.failNextRead();
    await Effect.runPromise(failing.runtime.recheckMissingPermissions());
    const statusAfterFailedFocus = failing.runtime.lastState.status;
    const recoveredAfterFailedFocus = await new Promise<boolean>((done) => {
      const timeout = setTimeout(() => done(false), 15_000);
      failing.runtime.onStateChanged((state) => {
        if (state.status !== "ready") return;
        clearTimeout(timeout);
        done(true);
      });
    });

    const quitting = await makeProbe(join(directory, "quitting"));
    probes.push(quitting);
    await Effect.runPromise(quitting.runtime.state());
    quitting.grant(true);
    quitting.quit();
    const beforeQuitFocus = quitting.checks();
    await Effect.runPromise(quitting.runtime.recheckMissingPermissions());
    const checksWhileQuitting = quitting.checks() - beforeQuitFocus;

    const report = {
      noCheckBeforeFirstRead: checksBeforeFirstRead === 0,
      firstStatus: first.status,
      missingAtStart,
      missingAfterGrantBeforeFocus,
      focusBurst: { calls: BURST, checks: burstChecks },
      afterFocus,
      missingAfterFocus,
      toolsForProviders,
      announcementsAfterReady,
      checksWhenReady,
      quickReturn: { ms: quickReturnMs, checks: quickReturnChecks, status: quickReturnStatus },
      failedFocus: { status: statusAfterFailedFocus, recovered: recoveredAfterFailedFocus },
      checksWhileQuitting,
    };
    const failures = [
      !report.noCheckBeforeFirstRead && "a focus before the first permission read started a check",
      report.firstStatus !== "permissions-required" && "the first check did not report missing permissions",
      !missingAtStart.includes("screen-recording") && "Screen Recording was not missing at the start",
      !missingAfterGrantBeforeFocus.includes("screen-recording") && "the saved state changed with no check",
      burstChecks !== 1 && `a focus burst ran ${burstChecks} checks, not 1`,
      afterFocus !== "ready" && `the focus check left the state ${afterFocus}`,
      missingAfterFocus.length > 0 && "permissions stayed missing after the focus check",
      !toolsForProviders && "providers got no Computer Use tools after the focus check",
      announcementsAfterReady < 1 && "the ready state did not refresh provider tools",
      checksWhenReady !== 0 && "a focus while ready started a check",
      quickReturnChecks !== 2 && `a quick return ran ${quickReturnChecks} checks, not 2`,
      quickReturnStatus !== "ready" && "a grant made soon after the last focus check was lost",
      statusAfterFailedFocus !== "error" && "a failed focus check did not report an error",
      !recoveredAfterFailedFocus && "Computer Use did not become ready after a failed focus check",
      checksWhileQuitting !== 0 && "a focus while quitting started a check",
    ].filter((failure): failure is string => typeof failure === "string");
    mkdirSync(OUT, { recursive: true });
    writeFileSync(
      join(OUT, "report.json"),
      `${JSON.stringify({ ...report, passed: failures.length === 0, failures }, null, 2)}\n`,
    );
    if (failures.length > 0) throw new Error(`Computer Use permission recheck E2E failed: ${failures.join("; ")}`);
    logger.info(`Computer Use permission recheck E2E passed. Report: ${join(OUT, "report.json")}`);
  } finally {
    for (const probe of probes) await Effect.runPromise(probe.runtime.stop()).catch(() => undefined);
    await rm(directory, { recursive: true, force: true });
  }
}

await main();
