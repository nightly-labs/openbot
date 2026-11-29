import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Fiber, Schema } from "effect";
import { restartWhenSetupIsStuck, STUCK_SETUP_RESTART_FILE } from "../src/main/stuck-setup-restart";

const logger = createOpenBotLogger("hosted-stuck-setup-restart-e2e");
const OUT = resolve(import.meta.dirname, "../.openbot-build/hosted-stuck-setup-restart-e2e");
const SERVICE_UNIT = resolve(import.meta.dirname, "hosting/openbot.service");
const DELAY_MS = 50;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

interface HostedRun {
  restarts: number;
  log: string[];
}

const run = async (name: string, options: { bootedAt: number; setupSucceeded: boolean }): Promise<HostedRun> => {
  const userDataPath = resolve(OUT, name);
  mkdirSync(userDataPath, { recursive: true });
  return startRun(userDataPath, options);
};

const startRun = async (
  userDataPath: string,
  options: { bootedAt: number; setupSucceeded: boolean },
): Promise<HostedRun> => {
  const result: HostedRun = { restarts: 0, log: [] };
  await Effect.runPromise(
    restartWhenSetupIsStuck({
      userDataPath,
      bootedAt: options.bootedAt,
      delay: DELAY_MS,
      setupSucceeded: () => options.setupSucceeded,
      restart: Effect.sync(() => {
        result.restarts += 1;
      }),
      onDiagnostic: (message) => result.log.push(message),
    }),
  );
  return result;
};

const decodeRestartRecord = Schema.decodeUnknownSync(Schema.Struct({ restartedAt: Schema.Finite }));
const restartedAtOf = (userDataPath: string) =>
  decodeRestartRecord(JSON.parse(readFileSync(resolve(userDataPath, STUCK_SETUP_RESTART_FILE), "utf8"))).restartedAt;

const unit = readFileSync(SERVICE_UNIT, "utf8");
assert.match(unit, /^Restart=always$/m, "The hosted service does not start OpenBot again after it stops.");

const bootedAt = Date.now() - 60_000;

const finished = await run("finished", { bootedAt, setupSucceeded: true });
assert.equal(finished.restarts, 0, "A host with finished agent setup restarted.");
assert.ok(!existsSync(resolve(OUT, "finished", STUCK_SETUP_RESTART_FILE)), "A host with finished setup kept a record.");

const stuckPath = resolve(OUT, "stuck");
const stuck = await run("stuck", { bootedAt, setupSucceeded: false });
assert.equal(stuck.restarts, 1, "A host with stuck agent setup did not restart.");
assert.ok(restartedAtOf(stuckPath) > bootedAt, "The restart record is older than the boot.");
assert.ok(
  stuck.log.some((line) => line.includes("the service starts it again")),
  "The restart was not logged.",
);

const sameBoot = await startRun(stuckPath, { bootedAt, setupSucceeded: false });
assert.equal(sameBoot.restarts, 0, "A host restarted twice in the same boot.");
assert.ok(
  sameBoot.log.some((line) => line.includes("does not restart again")),
  "The skipped restart was not logged.",
);

const nextBoot = await startRun(stuckPath, { bootedAt: restartedAtOf(stuckPath) + 1, setupSucceeded: false });
assert.equal(nextBoot.restarts, 1, "A host did not restart after the computer started again.");

const damagedPath = resolve(OUT, "damaged");
mkdirSync(damagedPath, { recursive: true });
writeFileSync(resolve(damagedPath, STUCK_SETUP_RESTART_FILE), "{not json");
const damaged = await startRun(damagedPath, { bootedAt, setupSucceeded: false });
assert.equal(damaged.restarts, 1, "A damaged restart record stopped the restart.");

const readOnlyPath = resolve(OUT, "read-only");
mkdirSync(readOnlyPath, { recursive: true });
chmodSync(readOnlyPath, 0o500);
const readOnly = await startRun(readOnlyPath, { bootedAt, setupSucceeded: false });
chmodSync(readOnlyPath, 0o700);
assert.equal(readOnly.restarts, 0, "A host restarted without a restart record.");
assert.ok(
  readOnly.log.some((line) => line.includes("cannot record a restart")),
  "The skipped restart was not logged.",
);

const stoppedPath = resolve(OUT, "stopped");
mkdirSync(stoppedPath, { recursive: true });
let stoppedRestarts = 0;
const stoppedFiber = Effect.runFork(
  restartWhenSetupIsStuck({
    userDataPath: stoppedPath,
    bootedAt,
    delay: 60_000,
    setupSucceeded: () => false,
    restart: Effect.sync(() => {
      stoppedRestarts += 1;
    }),
    onDiagnostic: () => {},
  }),
);
await Effect.runPromise(Fiber.interrupt(stoppedFiber));
assert.equal(stoppedRestarts, 0, "A host restarted after its shutdown started.");
assert.ok(!existsSync(resolve(stoppedPath, STUCK_SETUP_RESTART_FILE)), "A stopped host kept a record.");

const report = {
  ok: true,
  checkedAt: new Date().toISOString(),
  delayMs: DELAY_MS,
  serviceRestartsOpenBot: true,
  finished,
  stuck,
  sameBoot,
  nextBoot,
  damaged,
  readOnly,
  stopped: { restarts: stoppedRestarts },
};
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
logger.info(`Passed. Report: ${resolve(OUT, "report.json")}`);
