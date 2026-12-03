import type { ChartMarker, ChartRow } from "../src/chart-types";

const DAY_MS = 86_400_000;
const START = Date.UTC(2026, 9, 1);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function wave(seed: number, index: number, base: number, swing: number, trend: number): number {
  const noise = Math.sin(index * 1.7 + seed * 3.1) * 0.35 + Math.sin(index * 0.43 + seed) * 0.65;
  return Math.round(base + trend * index + noise * swing);
}

function day(index: number): Date {
  return new Date(START + index * DAY_MS);
}

export const dailyCredits: ChartRow[] = Array.from({ length: 45 }, (_, index) => ({
  day: day(index),
  credits: wave(11, index, 860, 240, 9),
}));

export const launchWeek = { from: day(18), to: day(24) };

export const migrationDay = day(31);

export const agentTokens: ChartRow[] = Array.from({ length: 60 }, (_, index) => ({
  day: day(index),
  research: wave(12, index, 38_000, 7_000, 520),
  support: wave(13, index, 26_000, 5_000, -90),
}));

const FORECAST_FROM = 44;

export const tokenForecast: ChartRow[] = Array.from({ length: 60 }, (_, index) => {
  const actual = wave(14, index, 52_000, 6_500, 610);
  const projected = Math.round(52_000 + 610 * index + Math.sin(index * 0.5) * 1_800);
  return { day: day(index), tokens: index <= FORECAST_FROM ? actual : projected };
});

export const forecastFrom = day(FORECAST_FROM);

export const releaseMarkers: ChartMarker[] = [
  { x: "2026-10-07T00:00:00.000Z", label: "Release 0.80", detail: "Background routines" },
  { x: "2026-10-21T00:00:00.000Z", label: "Release 0.81", detail: "Channel replies" },
  { x: "2026-11-04T00:00:00.000Z", label: "Release 0.82", detail: "Pi agents" },
  { x: "2026-11-05T00:00:00.000Z", label: "Hotfix 0.82.1", detail: "Token count fix" },
  { x: "2026-11-18T00:00:00.000Z", label: "Release 0.83", detail: "Shared drawers" },
];

export const monthlyNet: ChartRow[] = MONTHS.map((month, index) => ({
  month,
  net: [-1_840, -920, 310, 1_260, 680, -420, 1_540, 2_310, 1_120, -260, 1_980, 2_760][index],
}));

export const weeklyNet: ChartRow[] = Array.from({ length: 26 }, (_, index) => ({
  week: new Date(START + index * 7 * DAY_MS),
  net: Math.round(Math.sin(index * 0.55) * 2_200 + index * 90 - 600),
}));

export const monthlyCredits: ChartRow[] = MONTHS.map((month, index) => ({
  month,
  models: wave(15, index, 3_400, 700, 120),
  media: wave(16, index, 1_100, 420, 60),
}));

export const routineRuns: ChartRow[] = MONTHS.map((month, index) => {
  const runs = wave(17, index, 140, 36, 11);
  return { month, runs, failed: Math.round(runs * (0.06 + ((index * 5) % 7) * 0.012)) };
});

export const routineRunsAverage: ChartRow[] = routineRuns.map((row, index) => {
  const window = routineRuns.slice(Math.max(0, index - 2), index + 1);
  const total = window.reduce((sum, item) => sum + (typeof item.runs === "number" ? item.runs : 0), 0);
  return { ...row, average: Math.round(total / window.length) };
});

export const creditsWithBudget: ChartRow[] = monthlyCredits.map((row, index) => ({
  ...row,
  bought: [4_000, 4_000, 5_000, 5_000, 5_000, 6_000, 6_000, 6_000, 6_500, 6_500, 7_000, 7_000][index],
}));

export const channelMessages: ChartRow[] = [
  { channel: "#support", messages: 2_480 },
  { channel: "#releases", messages: 1_920 },
  { channel: "#research", messages: 1_310 },
  { channel: "#sales", messages: 860 },
  { channel: "#design", messages: 540 },
  { channel: "#random", messages: 310 },
];
