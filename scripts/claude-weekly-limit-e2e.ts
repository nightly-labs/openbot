import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ClaudeAgentClient } from "../src/backend/claude-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeAccountRateLimitsReadResult } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-weekly-limit-e2e");
const HOUR = 3_600_000;
const iso = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();
const seconds = (value: string) => Date.parse(value) / 1_000;

interface Bucket {
  utilization: number;
  resets_at: string;
}

interface ExtraUsage {
  is_enabled: boolean;
  monthly_limit: number | null;
  used_credits: number | null;
  utilization: number | null;
}

interface Case {
  name: string;
  model: string;
  rateLimits: Record<string, Bucket | ExtraUsage | null>;
  expected: { usedPercent: number; resetsAt: string; credits?: boolean };
}

const weekReset = iso(30);
const opusReset = iso(60);
const fiveHourReset = iso(2);

const cases: Case[] = [
  {
    name: "all-models weekly window is spent while the Opus window is not",
    model: "claude-opus-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 100, resets_at: weekReset },
      seven_day_opus: { utilization: 40, resets_at: opusReset },
    },
    expected: { usedPercent: 100, resetsAt: weekReset },
  },
  {
    name: "a full Opus value that Claude Code does not show does not spend the weekly window",
    model: "claude-opus-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 70, resets_at: weekReset },
      seven_day_opus: { utilization: 100, resets_at: opusReset },
    },
    expected: { usedPercent: 70, resetsAt: weekReset },
  },
  {
    name: "both weekly values are full, so the all-models reset holds",
    model: "claude-opus-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 100, resets_at: weekReset },
      seven_day_opus: { utilization: 100, resets_at: opusReset },
    },
    expected: { usedPercent: 100, resetsAt: weekReset },
  },
  {
    name: "equal use keeps the all-models window",
    model: "claude-opus-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 50, resets_at: weekReset },
      seven_day_opus: { utilization: 50, resets_at: opusReset },
    },
    expected: { usedPercent: 50, resetsAt: weekReset },
  },
  {
    name: "no model window uses the all-models weekly window",
    model: "claude-opus-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 35, resets_at: weekReset },
      seven_day_opus: null,
    },
    expected: { usedPercent: 35, resetsAt: weekReset },
  },
  {
    name: "a Sonnet model ignores the Opus window",
    model: "claude-sonnet-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 45, resets_at: weekReset },
      seven_day_opus: { utilization: 100, resets_at: opusReset },
      seven_day_sonnet: { utilization: 10, resets_at: opusReset },
    },
    expected: { usedPercent: 45, resetsAt: weekReset },
  },
  {
    name: "a full Sonnet-only window that Claude Code shows still blocks a Sonnet model",
    model: "claude-sonnet-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 40, resets_at: weekReset },
      seven_day_sonnet: { utilization: 100, resets_at: opusReset },
    },
    expected: { usedPercent: 100, resetsAt: opusReset },
  },
  {
    name: "extra usage that is on with credit left lets a spent weekly window keep working",
    model: "claude-opus-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 100, resets_at: weekReset },
      extra_usage: { is_enabled: true, monthly_limit: 50, used_credits: 12.5, utilization: 25 },
    },
    expected: { usedPercent: 100, resetsAt: weekReset, credits: true },
  },
  {
    name: "extra usage with no monthly limit has credit left",
    model: "claude-opus-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 100, resets_at: weekReset },
      extra_usage: { is_enabled: true, monthly_limit: null, used_credits: 80, utilization: null },
    },
    expected: { usedPercent: 100, resetsAt: weekReset, credits: true },
  },
  {
    name: "extra usage at its monthly limit gives no credit",
    model: "claude-opus-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 100, resets_at: weekReset },
      extra_usage: { is_enabled: true, monthly_limit: 50, used_credits: 50, utilization: 100 },
    },
    expected: { usedPercent: 100, resetsAt: weekReset, credits: false },
  },
  {
    name: "a zero monthly limit gives no credit",
    model: "claude-opus-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 100, resets_at: weekReset },
      extra_usage: { is_enabled: true, monthly_limit: 0, used_credits: 0, utilization: null },
    },
    expected: { usedPercent: 100, resetsAt: weekReset, credits: false },
  },
  {
    name: "extra usage that is off gives no credit",
    model: "claude-opus-5-5",
    rateLimits: {
      five_hour: { utilization: 20, resets_at: fiveHourReset },
      seven_day: { utilization: 100, resets_at: weekReset },
      extra_usage: { is_enabled: false, monthly_limit: 50, used_credits: 0, utilization: 0 },
    },
    expected: { usedPercent: 100, resetsAt: weekReset, credits: false },
  },
];

let answer: unknown = null;
const client = new ClaudeAgentClient(
  { executable: "claude", version: "2.1.332" },
  () => ({
    async *[Symbol.asyncIterator]() {
      yield { type: "system", subtype: "init" };
    },
    interrupt: async () => undefined,
    supportedModels: async () => [],
    setModel: async () => undefined,
    setPermissionMode: async () => undefined,
    applyFlagSettings: async () => undefined,
    close: () => undefined,
    usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET: async () => answer,
  }),
  undefined,
  5_000,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  () => true,
);
client.start();

const results: { name: string; secondary: unknown; credits: unknown; passed: boolean }[] = [];
try {
  for (const testCase of cases) {
    answer = { rate_limits_available: true, rate_limits: testCase.rateLimits };
    const read = await runCauseEffect(
      client.request("account/rateLimits/read", { model: testCase.model }, decodeAccountRateLimitsReadResult),
    );
    const secondary = read.rateLimits?.secondary;
    const credits = read.rateLimits?.credits;
    const passed =
      secondary?.usedPercent === testCase.expected.usedPercent &&
      secondary.resetsAt === seconds(testCase.expected.resetsAt) &&
      credits?.available === testCase.expected.credits;
    results.push({ name: testCase.name, secondary, credits, passed });
  }
} finally {
  await runCauseEffect(client.stop());
}

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ results }, null, 2)}\n`);
for (const result of results) process.stdout.write(`${result.passed ? "PASS" : "FAIL"} ${result.name}\n`);
assert.ok(
  results.every((result) => result.passed),
  "A Claude weekly usage reading did not report the window that blocks or the extra usage credit.",
);
