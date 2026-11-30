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
const BLOCK_MS = 5_000;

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
  quiet: {},
};

function growHeapInTightLoop(ms: number): number {
  const kept: [string, unknown][][] = [];
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    kept.push(Object.entries({ marker, at: Date.now(), list: [1, 2, 3] }));
    if (kept.length > 200_000) kept.length = 0;
  }
  return kept.length;
}

function countTimerTicks(state: { ticks: number }): ReturnType<typeof setInterval> {
  return setInterval(() => {
    state.ticks += 1;
    JSON.stringify(Object.entries({ marker, ticks: state.ticks }));
  }, 5);
}

async function waitForRecord(path: string): Promise<boolean> {
  const deadline = Date.now() + RECORD_DEADLINE_MS;
  while (Date.now() < deadline) {
    if (existsSync(path)) return true;
    await delay(50);
  }
  return false;
}

const capture = MainStallStackCapture.start({
  workerPath,
  logsDirectory,
  appRoot: dirname(workerPath),
  thresholds: THRESHOLDS[scenario],
});
const state = { ticks: 0 };
const ticker = countTimerTicks(state);
const blockStartedAt = Date.now();
if (scenario !== "memory") growHeapInTightLoop(BLOCK_MS);
const blockedMs = Date.now() - blockStartedAt;
const recorded = scenario === "quiet" ? false : await waitForRecord(mainStallStacksPath(logsDirectory));
const ticksAtRecord = state.ticks;
await delay(200);
const ticksAfter = state.ticks;
clearInterval(ticker);
await Effect.runPromise(capture.close());
process.stdout.write(`${JSON.stringify({ scenario, blockedMs, recorded, ticksAtRecord, ticksAfter })}\n`);
