import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { IdleRestart as IdleRestartStatus, UpdateStatus } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { IdleRestart } from "../src/main/idle-restart";

const OUT = resolve(import.meta.dirname, "../.openbot-build/idle-restart-routine-hold-e2e");
const POLL_MS = 10;
const MAX_ROUTINE_HOLD_MS = 150;
const DEADLINE_MS = 5_000;

const report: {
  heldBeforeLimit?: boolean;
  heldAfterLimit?: boolean;
  stillWaitingAfterLimit?: boolean;
  relaunchesWhileBusy?: number;
  heldAtRelaunch?: boolean;
  relaunchesWhenIdle?: number;
  passed: boolean;
  error?: string;
} = { passed: false };

const status: UpdateStatus = {
  phase: "ready",
  currentVersion: "0.98.0",
  availableVersion: "0.99.0",
  progress: null,
  checkedAt: null,
  message: null,
  errorCode: null,
};

async function until(label: string, done: () => boolean): Promise<void> {
  const deadline = Date.now() + DEADLINE_MS;
  while (!done()) {
    if (Date.now() > deadline) throw new Error(`Timed out while waiting for ${label}.`);
    await new Promise((next) => setTimeout(next, 5));
  }
}

let busy = true;
let held = false;
let relaunches = 0;
let heldAtRelaunch = false;
let checks = 0;
let idleStatus: IdleRestartStatus | null = null;
const restart = new IdleRestart({
  updater: {
    getStatus: () => status,
    installHandedOff: () => false,
    installUpdate: () => Effect.void,
    stageUpdate: () => Effect.void,
    setIdleRestart: (next) => {
      idleStatus = next;
    },
  },
  describeReadiness: () => {
    checks += 1;
    return busy ? { safeToRestart: false, reasons: ["agent-turn"] } : { safeToRestart: true, reasons: [] };
  },
  holdRoutines: () => {
    held = true;
  },
  releaseRoutines: () => {
    held = false;
  },
  recordHold: () => {},
  relaunch: () => {
    relaunches += 1;
    heldAtRelaunch = held;
  },
  log: () => {},
  pollMs: POLL_MS,
  maxRoutineHoldMs: MAX_ROUTINE_HOLD_MS,
});

try {
  const requestedAt = Date.now();
  restart.request("relaunch");
  await until("the first busy checks", () => checks >= 3);
  report.heldBeforeLimit = held;
  assert.equal(held, true, "Routines were not held while an agent turn ran.");
  await until("the routine hold limit", () => Date.now() - requestedAt > MAX_ROUTINE_HOLD_MS + POLL_MS * 5);
  report.heldAfterLimit = held;
  report.stillWaitingAfterLimit = idleStatus !== null;
  report.relaunchesWhileBusy = relaunches;
  assert.equal(held, false, "Routines stayed held after the limit while the restart waited for idle.");
  assert.equal(report.stillWaitingAfterLimit, true, "The restart when idle stopped waiting.");
  assert.equal(relaunches, 0, "OpenBot restarted while an agent turn ran.");
  busy = false;
  await until("the restart when idle", () => relaunches === 1);
  report.relaunchesWhenIdle = relaunches;
  report.heldAtRelaunch = heldAtRelaunch;
  assert.equal(heldAtRelaunch, true, "Routines were not held again before the restart.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  restart.dispose();
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
process.exit(report.passed ? 0 : 1);
