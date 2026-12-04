import type { ChartRow } from "../src/chart-types";

const DAY_MS = 86_400_000;
const START = Date.UTC(2026, 8, 1);

function wave(seed: number, index: number, base: number, swing: number, trend: number): number {
  const noise = Math.sin(index * 1.7 + seed * 3.1) * 0.35 + Math.sin(index * 0.43 + seed) * 0.65;
  return Math.round(base + trend * index + noise * swing);
}

export const dailyUsage: ChartRow[] = Array.from({ length: 90 }, (_, index) => ({
  day: new Date(START + index * DAY_MS),
  claude: wave(1, index, 4_200, 900, 38),
  codex: wave(2, index, 3_100, 700, 22),
  gemini: wave(3, index, 1_400, 500, 12),
}));

export const weeklyRevenue: ChartRow[] = Array.from({ length: 26 }, (_, index) => ({
  week: new Date(START + index * 7 * DAY_MS),
  revenue: wave(4, index, 18_000, 2_600, 640),
}));

export const monthlyRuns: ChartRow[] = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
].map((month, index) => ({
  month,
  routines: wave(5, index, 120, 30, 9),
  chats: wave(6, index, 210, 40, 6),
  channels: wave(7, index, 70, 20, 4),
}));

export const quarterlyMargin: ChartRow[] = [
  "Q1 2025",
  "Q2 2025",
  "Q3 2025",
  "Q4 2025",
  "Q1 2026",
  "Q2 2026",
  "Q3 2026",
].map((quarter, index) => ({
  quarter,
  margin: [-12, -4, 3, 9, 6, 14, 21][index],
}));

export const toolCalls: ChartRow[] = [
  { tool: "Read file", calls: 1_842 },
  { tool: "Run command", calls: 1_315 },
  { tool: "Edit file", calls: 964 },
  { tool: "Search the web", calls: 512 },
  { tool: "Open browser page", calls: 388 },
  { tool: "Send channel message", calls: 207 },
];

export const sparseLatency: ChartRow[] = Array.from({ length: 48 }, (_, index) => ({
  hour: new Date(START + index * 3_600_000),
  p50: index % 13 === 7 || index % 13 === 8 ? null : wave(8, index, 420, 80, 0),
  p95: index % 13 === 7 || index % 13 === 8 ? null : wave(9, index, 980, 160, 0),
}));

export const paletteRows: ChartRow[] = Array.from({ length: 24 }, (_, index) =>
  Object.fromEntries([
    ["step", index + 1],
    ...Array.from({ length: 9 }, (_, series) => [
      `s${series + 1}`,
      wave(series + 10, index, 40 + series * 12, 10, 0.8),
    ]),
  ]),
);

export const paletteSeries = Array.from({ length: 9 }, (_, series) => ({
  key: `s${series + 1}`,
  label: `Series ${series + 1}`,
}));
