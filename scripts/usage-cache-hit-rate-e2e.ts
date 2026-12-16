import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  analyticsCacheHitRate,
  type HostAnalytics,
  type HostAnalyticsInput,
  type UsageTokens,
} from "@openbot/contracts/ipc";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/usage-cache-hit-rate");
const DAY_MS = 86_400_000;
const DAYS = 20;
const SAMPLES_PER_MODEL = 1500;
const AGENTS = 12;
const WARMUP_RUNS = 5;
const RUNS = 50;
const ALLOWED_GROWTH = 1.05;
const phaseArgument = process.argv.find((argument) => argument.startsWith("--phase="));
const PHASE = phaseArgument?.slice("--phase=".length) ?? "before";
assert.ok(PHASE === "before" || PHASE === "after", "--phase must be before or after");

const MODELS = [
  {
    provider: "claude",
    model: "claude-opus-5-5",
    tokens: { uncachedInput: 1000, cachedInput: 9000, cacheCreation: 500, output: 200 },
  },
  {
    provider: "codex",
    model: "gpt-5.5",
    tokens: { uncachedInput: 3000, cachedInput: 1000, cacheCreation: 0, output: 100 },
  },
] as const satisfies ReadonlyArray<{ provider: string; model: string; tokens: UsageTokens }>;

type HitRate = (row: UsageTokens) => number | null;

interface Timing {
  medianMs: number;
  meanMs: number;
  minMs: number;
  maxMs: number;
}

interface Report {
  phase: string;
  samples: number;
  hitRatePresent: boolean;
  hitRate: { overall: number | null; models: Record<string, number | null> } | null;
  expected: { overall: number; models: Record<string, number> };
  runs: number;
  buildMs: Timing;
  reportBytes: number;
  comparison?: { buildGrowth: number; bytesGrowth: number; allowedGrowth: number };
  checks: string[];
  passed: boolean;
  error?: string;
}

function expectedRate(rows: ReadonlyArray<UsageTokens>): number {
  let cached = 0;
  let input = 0;
  for (const row of rows) {
    cached += row.cachedInput ?? 0;
    input += (row.cachedInput ?? 0) + (row.uncachedInput ?? 0) + (row.cacheCreation ?? 0);
  }
  return cached / input;
}

const expected = {
  overall: expectedRate(MODELS.map((entry) => entry.tokens)),
  models: Object.fromEntries(MODELS.map((entry) => [entry.model, expectedRate([entry.tokens])])),
};

function day(offset: number): string {
  return new Date(Date.now() + offset * DAY_MS).toISOString().slice(0, 10);
}

function seed(database: OpenBotDatabase): number {
  const start = Math.floor(Date.now() / DAY_MS) * DAY_MS - (DAYS - 1) * DAY_MS + 3_600_000;
  const step = Math.floor(((DAYS - 1) * DAY_MS) / SAMPLES_PER_MODEL);
  let samples = 0;
  for (const [modelIndex, entry] of MODELS.entries()) {
    for (let i = 0; i < SAMPLES_PER_MODEL; i++) {
      database.usage.record({
        agentId: `agent-${i % AGENTS}`,
        sessionId: `session-${modelIndex}-${i % 40}`,
        turnId: `turn-${modelIndex}-${i}`,
        provider: entry.provider,
        model: entry.model,
        counterId: `counter-${modelIndex}-${i}`,
        tokens: { ...entry.tokens },
        baseline: false,
        reportedCost: 0.01,
        occurredAt: new Date(start + i * step).toISOString(),
      });
      samples++;
    }
  }
  return samples;
}

function deriveRates(report: HostAnalytics, hitRate: HitRate | null): Report["hitRate"] {
  if (!hitRate) return null;
  return {
    overall: hitRate(report.totals),
    models: Object.fromEntries(report.models.map((row) => [row.model, hitRate(row)])),
  };
}

function timing(samples: number[]): Timing {
  const sorted = [...samples].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return {
    medianMs: round(median),
    meanMs: round(samples.reduce((sum, value) => sum + value, 0) / samples.length),
    minMs: round(sorted[0] ?? 0),
    maxMs: round(sorted.at(-1) ?? 0),
  };
}

function close(actual: number | null | undefined, wanted: number, label: string): void {
  assert.ok(typeof actual === "number", `${label}: the hit rate is missing`);
  assert.ok(Math.abs(actual - wanted) < 1e-12, `${label}: hit rate ${actual} is not ${wanted}`);
}

async function main(): Promise<Report> {
  mkdirSync(OUT, { recursive: true });
  const root = await mkdtemp(join(tmpdir(), "openbot-usage-cache-hit-rate-"));
  const database = new OpenBotDatabase(join(root, "profile"));
  const report: Report = {
    phase: PHASE,
    samples: 0,
    hitRatePresent: false,
    hitRate: null,
    expected,
    runs: RUNS,
    buildMs: { medianMs: 0, meanMs: 0, minMs: 0, maxMs: 0 },
    reportBytes: 0,
    checks: [],
    passed: false,
  };
  try {
    await runCauseEffect(database.initialize());
    report.samples = seed(database);
    const hitRate = PHASE === "after" ? analyticsCacheHitRate : null;
    report.hitRatePresent = hitRate !== null;
    const input: HostAnalyticsInput = { startDate: day(-(DAYS + 9)), endDate: day(0), timeZone: "UTC" };
    const build = () => {
      const built = database.usage.readHost(input);
      return { built, rates: deriveRates(built, hitRate) };
    };
    for (let i = 0; i < WARMUP_RUNS; i++) build();
    const samples: number[] = [];
    let last = build();
    for (let i = 0; i < RUNS; i++) {
      const started = performance.now();
      last = build();
      samples.push(performance.now() - started);
    }
    report.buildMs = timing(samples);
    report.reportBytes = Buffer.byteLength(JSON.stringify(last.built));
    report.hitRate = last.rates;
    const { totals } = last.built;
    assert.equal(totals.cachedInput, SAMPLES_PER_MODEL * (MODELS[0].tokens.cachedInput + MODELS[1].tokens.cachedInput));
    assert.equal(
      totals.uncachedInput,
      SAMPLES_PER_MODEL * (MODELS[0].tokens.uncachedInput + MODELS[1].tokens.uncachedInput),
    );
    report.checks.push("the report sums the seeded cached and uncached input");

    if (PHASE === "after") {
      assert.ok(report.hitRate, "the cache hit rate is not available");
      close(report.hitRate.overall, expected.overall, "overall");
      for (const entry of MODELS)
        close(report.hitRate.models[entry.model], expected.models[entry.model] ?? -1, entry.model);
      report.checks.push("the overall and per-model hit rates equal the hand-computed values");
      const beforePath = join(OUT, "before.json");
      assert.ok(existsSync(beforePath), "run --phase=before first");
      const before: Report = JSON.parse(readFileSync(beforePath, "utf8"));
      const buildGrowth = report.buildMs.medianMs / before.buildMs.medianMs;
      const bytesGrowth = report.reportBytes / before.reportBytes;
      report.comparison = { buildGrowth, bytesGrowth, allowedGrowth: ALLOWED_GROWTH };
      assert.ok(bytesGrowth <= ALLOWED_GROWTH, `the report grew by ${bytesGrowth}`);
      report.checks.push("the serialized report did not grow more than 5%");
      assert.ok(buildGrowth <= ALLOWED_GROWTH, `the median build time grew by ${buildGrowth}`);
      report.checks.push("the median report build time did not grow more than 5%");
    }
    report.passed = true;
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error);
  } finally {
    database.close();
    await rm(root, { recursive: true, force: true });
    writeFileSync(join(OUT, `${PHASE}.json`), `${JSON.stringify(report, null, 2)}\n`);
  }
  return report;
}

const report = await main();
process.stdout.write(`${JSON.stringify(report, null, 2)}\nReport: ${join(OUT, `${PHASE}.json`)}\n`);
if (!report.passed) process.exitCode = 1;
