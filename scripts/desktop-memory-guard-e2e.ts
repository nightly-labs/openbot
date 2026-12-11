import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { MemoryHold } from "../src/backend/agent/memory-hold";
import { lowMemoryStopText } from "../src/backend/host-memory";
import { DesktopMemory } from "../src/main/desktop-memory";

const OUT = resolve(import.meta.dirname, "../.openbot-build/desktop-memory-guard-e2e");
const report: { passed: boolean; steps: { name: string; passed: boolean; detail?: string }[]; error?: string } = {
  passed: false,
  steps: [],
};

function step(name: string, check: () => void): void {
  try {
    check();
    report.steps.push({ name, passed: true });
  } catch (error) {
    report.steps.push({ name, passed: false, detail: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

async function waitFor(label: string, ready: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    if (ready()) return;
    await new Promise<void>((done) => setImmediate(done));
  }
  throw new Error(`Timed out waiting for ${label}.`);
}

let pressure = 1;
let clock = 1_000_000;
const errors: string[] = [];
const calls: string[] = [];
const emitted: { code: string; message: string; agentId?: string }[] = [];
const memory = new DesktopMemory({
  onError: (message) => errors.push(message),
  readPressure: Effect.sync(() => pressure),
  now: () => clock,
});
let chosenLimit: number | null = null;
const hold = new MemoryHold({
  memory,
  chosenTurnLimit: () => chosenLimit,
  hooks: {
    scheduleAll: () => calls.push("scheduleAll"),
    retryWaiting: () => calls.push("retryWaiting"),
    releaseIdleThreads: () => Effect.sync(() => void calls.push("releaseIdleThreads")),
    releaseQuietBackgroundThreads: () => Effect.sync(() => void calls.push("releaseQuietBackgroundThreads")),
    releaseIdleBrowserTabs: () => Effect.sync(() => void calls.push("releaseIdleBrowserTabs")),
    emitError: (code, error, agentId) =>
      emitted.push({
        code,
        message: error instanceof Error ? error.message : String(error),
        ...(agentId ? { agentId } : {}),
      }),
  },
});

async function sample(value: number, secondsLater = 5): Promise<void> {
  pressure = value;
  clock += secondsLater * 1_000;
  calls.length = 0;
  await Effect.runPromise(memory.tick());
  await waitFor("the memory hold to sample", () => calls.includes("retryWaiting"));
}

try {
  hold.start();
  await sample(1);
  step("normal pressure lets turns start and sets no turn limit", () => {
    assert.equal(memory.level(), "ok");
    assert.equal(hold.mayDrain("agent-1"), true);
    assert.equal(hold.turnLimit(), null);
    chosenLimit = 3;
    assert.equal(hold.turnLimit(), 3);
    chosenLimit = null;
  });

  await sample(2);
  await sample(2, 20);
  step("a short warning does not hold turns", () => {
    assert.equal(memory.level(), "ok");
    assert.equal(hold.mayDrain("agent-1"), true);
    assert.deepEqual(calls, ["retryWaiting"]);
  });

  await sample(2, 10);
  await waitFor("the quiet background release", () => calls.includes("releaseQuietBackgroundThreads"));
  step("a warning that lasts 30 seconds holds turns and closes quiet background work", () => {
    assert.equal(memory.level(), "low");
    assert.equal(hold.mayDrain("agent-1"), false);
    assert.ok(!calls.includes("releaseIdleThreads"));
  });

  hold.held("agent-1");
  step("the held message is written for a computer", () => {
    assert.deepEqual(emitted, [
      { code: "host_memory_low", message: sourceText("error.agent.lowMemoryComputer"), agentId: "agent-1" },
    ]);
  });

  await sample(4);
  await waitFor("the critical release", () => calls.includes("releaseIdleBrowserTabs"));
  step("critical pressure also releases idle threads and browser tabs", () => {
    assert.equal(memory.level(), "critical");
    assert.ok(calls.includes("releaseIdleThreads"));
    assert.ok(calls.includes("releaseQuietBackgroundThreads"));
    assert.equal(memory.recentShortage(), true);
    assert.equal(
      lowMemoryStopText(memory, "Claude"),
      sourceText("error.provider.lowMemoryStoppedComputer", { provider: "Claude" }),
    );
  });

  await sample(2);
  step("a warning after critical keeps turns held", () => {
    assert.equal(memory.level(), "low");
    assert.equal(hold.mayDrain("agent-1"), false);
  });

  await sample(1);
  await waitFor("the waiting turns to be scheduled", () => calls.includes("scheduleAll"));
  step("normal pressure starts the waiting turns again", () => {
    assert.equal(memory.level(), "ok");
    assert.equal(hold.mayDrain("agent-1"), true);
  });

  await sample(1, 60);
  step("the shortage is forgotten after a minute", () => {
    assert.equal(memory.recentShortage(), false);
    assert.equal(lowMemoryStopText(memory, "Claude"), null);
  });

  const systemErrors: string[] = [];
  const system = new DesktopMemory({ onError: (message) => systemErrors.push(message) });
  let systemSamples = 0;
  system.subscribe(() => {
    systemSamples += 1;
  });
  await Effect.runPromise(system.tick());
  await Effect.runPromise(system.tick());
  step("the system reading gives a level on macOS and fails safe elsewhere", () => {
    assert.equal(systemSamples, 2);
    if (process.platform === "darwin") {
      assert.ok(["ok", "low", "critical"].includes(system.level()));
      assert.deepEqual(systemErrors, []);
    } else {
      assert.equal(system.level(), "ok");
      assert.deepEqual(systemErrors, ["This computer could not read its memory pressure."]);
    }
  });

  report.passed = report.steps.every((entry) => entry.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await Effect.runPromise(hold.dispose());
  await Effect.runPromise(memory.stop());
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ ...report, errors }, null, 2)}\n`);
  for (const entry of report.steps) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
