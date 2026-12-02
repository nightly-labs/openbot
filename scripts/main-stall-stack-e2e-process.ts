import { existsSync } from "node:fs";
import { dirname } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { Effect } from "effect";
import {
  MainStallStackCapture,
  type MainStallStackThresholds,
  mainStallStacksPath,
} from "../src/main/main-stall-stack";

const NEVER_BYTES = Number.MAX_SAFE_INTEGER;
const RECORD_DEADLINE_MS = 20_000;
const QUIET_WINDOW_MS = 4_000;
const BLOCK_MS = 5_000;
const WARM_UP_MS = 300;
const CALIBRATION_MS = 1_000;

type Scenario = "stall" | "memory" | "quiet";

const [scenarioArgument, workerPath, logsDirectory, marker] = process.argv.slice(2);
if (!workerPath || !logsDirectory || !marker)
  throw new Error("Pass a scenario, a worker path, a logs folder and a marker.");

function readScenario(value: string | undefined): Scenario {
  if (value === "stall" || value === "memory" || value === "quiet") return value;
  throw new Error("The scenario must be stall, memory or quiet.");
}

const scenario = readScenario(scenarioArgument);

const THRESHOLDS: Record<Scenario, Partial<MainStallStackThresholds>> = {
  stall: {
    stallMs: 1_000,
    stalledRssBytes: 0,
    runawayRssBytes: NEVER_BYTES,
    samples: 3,
    sampleGapMs: 300,
    maxEpisodes: 1,
  },
  memory: {
    stallMs: NEVER_BYTES,
    stalledRssBytes: NEVER_BYTES,
    runawayRssBytes: 0,
    samples: 3,
    sampleGapMs: 300,
    maxEpisodes: 1,
  },
  quiet: {
    stallMs: 1_000,
    samples: 1,
    sampleGapMs: 0,
    maxEpisodes: 1,
  },
};

function growHeapInTightLoop(maxIterations: number, maxMs: number) {
  const kept: [string, unknown][][] = [];
  const deadline = Date.now() + maxMs;
  let iterations = 0;
  while (iterations < maxIterations && Date.now() < deadline) {
    kept.push(Object.entries({ marker, at: Date.now(), list: [1, 2, 3] }));
    if (kept.length > 200_000) kept.length = 0;
    iterations += 1;
  }
  return iterations;
}

function iterationsForBlock(): number {
  growHeapInTightLoop(Number.POSITIVE_INFINITY, WARM_UP_MS);
  const iterations = growHeapInTightLoop(Number.POSITIVE_INFINITY, CALIBRATION_MS);
  return Math.round((iterations * BLOCK_MS) / CALIBRATION_MS);
}

function countTimerTicks(state: { ticks: number }): ReturnType<typeof setInterval> {
  return setInterval(() => {
    state.ticks += 1;
    JSON.stringify(Object.entries({ marker, ticks: state.ticks }));
  }, 5);
}

async function waitForRecord(path: string, windowMs: number): Promise<boolean> {
  const deadline = Date.now() + windowMs;
  while (Date.now() < deadline) {
    if (existsSync(path)) return true;
    await delay(50);
  }
  return false;
}

const blockIterations = scenario === "memory" ? 0 : iterationsForBlock();
const capture = MainStallStackCapture.start({
  workerPath,
  logsDirectory,
  appRoot: dirname(workerPath),
  thresholds: THRESHOLDS[scenario],
});
const state = { ticks: 0 };
const ticker = countTimerTicks(state);
const blockStartedAt = Date.now();
growHeapInTightLoop(blockIterations, Number.POSITIVE_INFINITY);
const blockedMs = Date.now() - blockStartedAt;
const recorded = await waitForRecord(
  mainStallStacksPath(logsDirectory),
  scenario === "quiet" ? QUIET_WINDOW_MS : RECORD_DEADLINE_MS,
);
const ticksAtRecord = state.ticks;
await delay(200);
const ticksAfter = state.ticks;
clearInterval(ticker);
await Effect.runPromise(capture.close());
process.stdout.write(`${JSON.stringify({ scenario, blockedMs, recorded, ticksAtRecord, ticksAfter })}\n`);
