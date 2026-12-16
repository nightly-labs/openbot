import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Fiber, Schema } from "effect";
import {
  restartWhenSetupIsStuck,
  STUCK_SETUP_RESTART_FILE,
  workBlockingStuckSetupRestart,
} from "../src/main/stuck-setup-restart";

const logger = createOpenBotLogger("hosted-stuck-setup-restart-e2e");
const OUT = resolve(import.meta.dirname, "../.openbot-build/hosted-stuck-setup-restart-e2e");
const SERVICE_UNIT = resolve(import.meta.dirname, "hosting/openbot.service");
const BOOT_ID_PATH = resolve(OUT, "boot_id");
const DELAY_MS = 50;
const RECHECK_MS = 10;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

interface HostedRun {
  restarts: number;
  log: string[];
}

interface HostedState {
  setupPending: boolean;
  work?: (check: number) => string[];
  bootIdPath?: string;
}

const userData = (name: string) => {
  const path = resolve(OUT, name);
  mkdirSync(path, { recursive: true });
  return path;
};

const bootTheComputer = () => writeFileSync(BOOT_ID_PATH, `${randomUUID()}\n`);

const runHost = async (userDataPath: string, state: HostedState): Promise<HostedRun> => {
  const result: HostedRun = { restarts: 0, log: [] };
  let checks = 0;
  await Effect.runPromise(
    restartWhenSetupIsStuck({
      userDataPath,
      bootIdPath: state.bootIdPath ?? BOOT_ID_PATH,
      delay: DELAY_MS,
      recheckInterval: RECHECK_MS,
      setupPending: () => state.setupPending,
      workBlockingRestart: () => {
        checks += 1;
        return state.work?.(checks) ?? [];
      },
      restart: Effect.sync(() => {
        result.restarts += 1;
      }),
      onDiagnostic: (message) => result.log.push(message),
    }),
  );
  return result;
};

const logged = (run: HostedRun, text: string) => run.log.some((line) => line.includes(text));

const decodeRestartRecord = Schema.decodeUnknownSync(Schema.Struct({ bootId: Schema.String }));
const recordedBootId = (userDataPath: string) =>
  decodeRestartRecord(JSON.parse(readFileSync(resolve(userDataPath, STUCK_SETUP_RESTART_FILE), "utf8"))).bootId;

const unit = readFileSync(SERVICE_UNIT, "utf8");
assert.match(unit, /^Restart=always$/m, "The hosted service does not start OpenBot again after it stops.");

const agentServiceWork = [
  "agent-turn",
  "queued-delivery",
  "drain-task",
  "routine-run",
  "channel-work",
  "provider-process",
];
const restartReasons = (work: readonly string[]) => [
  ...work,
  "routine-run",
  "client-use",
  "initialization",
  "file-transfer",
];
const blockingWork = {
  turnRunning: workBlockingStuckSetupRestart({ turnRunning: true, agentServiceWork, restartReasons }),
  noTurnRuns: workBlockingStuckSetupRestart({ turnRunning: false, agentServiceWork, restartReasons }),
};
assert.deepEqual(
  blockingWork.turnRunning,
  ["agent-turn", "drain-task", "routine-run", "channel-work", "routine-run", "file-transfer"],
  "Work that runs during the stuck setup did not block the restart.",
);
assert.deepEqual(
  blockingWork.noTurnRuns,
  ["routine-run", "file-transfer"],
  "Agent work that the last run left, and that waits for the providers, blocks the restart.",
);

bootTheComputer();

const finishedPath = userData("finished");
const finished = await runHost(finishedPath, { setupPending: false });
assert.equal(finished.restarts, 0, "A host with finished or failed agent setup restarted.");
assert.ok(!existsSync(resolve(finishedPath, STUCK_SETUP_RESTART_FILE)), "A host with finished setup kept a record.");

const busyPath = userData("busy");
const busyChecks: number[] = [];
const busyState: HostedState = {
  setupPending: true,
  work: (check) => {
    busyChecks.push(check);
    return check < 3 ? ["agent-turn"] : [];
  },
};
const busy = await runHost(busyPath, busyState);
assert.deepEqual(busyChecks, [1, 2, 3], "A host did not check the agent work again before the restart.");
assert.equal(busy.restarts, 1, "A host with stuck setup did not restart after the agent turn ended.");
assert.equal(busy.log.filter((line) => line.includes("until this stops: agent-turn.")).length, 1);

const settledPath = userData("settled-while-busy");
const settledState: HostedState = { setupPending: true };
settledState.work = (check) => {
  if (check === 2) settledState.setupPending = false;
  return ["file-transfer"];
};
const settled = await runHost(settledPath, settledState);
assert.equal(settled.restarts, 0, "A host restarted after its setup finished during a file transfer.");
assert.ok(!existsSync(resolve(settledPath, STUCK_SETUP_RESTART_FILE)), "A settled host kept a record.");

const stuckPath = userData("stuck");
const stuck = await runHost(stuckPath, { setupPending: true });
assert.equal(stuck.restarts, 1, "A host with stuck agent setup did not restart.");
assert.equal(recordedBootId(stuckPath), readFileSync(BOOT_ID_PATH, "utf8").trim(), "The record has another boot.");
assert.ok(logged(stuck, "the service starts it again"), "The restart was not logged.");

const sameBoot = await runHost(stuckPath, { setupPending: true });
assert.equal(sameBoot.restarts, 0, "A host restarted twice in the same boot.");
assert.ok(logged(sameBoot, "does not restart again"), "The skipped restart was not logged.");

bootTheComputer();
const nextBoot = await runHost(stuckPath, { setupPending: true });
assert.equal(nextBoot.restarts, 1, "A host did not restart after the computer started again.");

const noBootId = await runHost(userData("no-boot-id"), {
  setupPending: true,
  bootIdPath: resolve(OUT, "missing-boot-id"),
});
assert.equal(noBootId.restarts, 0, "A host restarted without a boot ID.");
assert.ok(logged(noBootId, "cannot read the boot ID"), "The skipped restart was not logged.");

const damagedPath = userData("damaged");
writeFileSync(resolve(damagedPath, STUCK_SETUP_RESTART_FILE), "{not json");
const damaged = await runHost(damagedPath, { setupPending: true });
assert.equal(damaged.restarts, 1, "A damaged restart record stopped the restart.");

const runsAsRoot = process.getuid?.() === 0;
let readOnly: HostedRun | null = null;
if (!runsAsRoot) {
  const readOnlyPath = userData("read-only");
  chmodSync(readOnlyPath, 0o500);
  readOnly = await runHost(readOnlyPath, { setupPending: true });
  chmodSync(readOnlyPath, 0o700);
  assert.equal(readOnly.restarts, 0, "A host restarted without a restart record.");
  assert.ok(logged(readOnly, "cannot record a restart"), "The skipped restart was not logged.");
}

const stoppedPath = userData("stopped");
let stoppedRestarts = 0;
const stoppedFiber = Effect.runFork(
  restartWhenSetupIsStuck({
    userDataPath: stoppedPath,
    bootIdPath: BOOT_ID_PATH,
    delay: 60_000,
    recheckInterval: RECHECK_MS,
    setupPending: () => true,
    workBlockingRestart: () => [],
    restart: Effect.sync(() => {
      stoppedRestarts += 1;
    }),
    onDiagnostic: () => {},
  }),
);
await Effect.runPromise(Effect.yieldNow);
await Effect.runPromise(Fiber.interrupt(stoppedFiber));
assert.equal(stoppedRestarts, 0, "A host restarted after its shutdown started.");
assert.ok(!existsSync(resolve(stoppedPath, STUCK_SETUP_RESTART_FILE)), "A stopped host kept a record.");

const report = {
  ok: true,
  checkedAt: new Date().toISOString(),
  delayMs: DELAY_MS,
  serviceRestartsOpenBot: true,
  blockingWork,
  finished,
  busy,
  settled,
  stuck,
  sameBoot,
  nextBoot,
  noBootId,
  damaged,
  readOnly: readOnly ?? { skipped: "The script runs as root, and root ignores the directory mode." },
  stopped: { restarts: stoppedRestarts },
};
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
logger.info(`Passed. Report: ${resolve(OUT, "report.json")}`);
