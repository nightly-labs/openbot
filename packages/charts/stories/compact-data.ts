import type { ChartRow } from "../src/chart-types";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const START = Date.UTC(2026, 8, 1);

function noise(seed: number, index: number): number {
  return Math.sin(index * 1.7 + seed * 3.1) * 0.35 + Math.sin(index * 0.43 + seed) * 0.65;
}

function series(seed: number, length: number, base: number, swing: number, trend: number): number[] {
  return Array.from({ length }, (_, index) =>
    Math.max(0, Math.round(base + trend * index + noise(seed, index) * swing)),
  );
}

function daily(key: string, values: readonly number[]): ChartRow[] {
  return values.map((value, index) => ({ day: new Date(START + index * DAY_MS), [key]: value }));
}

export const agentTokens = daily("tokens", series(11, 30, 182_000, 34_000, 2_400));

export const routineRuns = daily("runs", series(12, 21, 46, 14, 0.6));

export const creditsSpent = daily("credits", series(13, 30, 640, 120, -6));

export const toolCalls: ChartRow[] = series(14, 24, 310, 140, 4).map((calls, index) => ({
  hour: new Date(START + index * HOUR_MS),
  calls,
}));

export const channelMessages = daily("messages", series(15, 30, 1_240, 260, 9));

export type StatTile = Readonly<{
  title: string;
  key: string;
  rows: readonly ChartRow[];
  variant: "line" | "area" | "bar";
  unit: "number" | "credits";
}>;

export const statTiles: readonly StatTile[] = [
  { title: "Tokens", key: "tokens", rows: agentTokens, variant: "area", unit: "number" },
  { title: "Routine runs", key: "runs", rows: routineRuns, variant: "bar", unit: "number" },
  { title: "Credits spent", key: "credits", rows: creditsSpent, variant: "line", unit: "credits" },
  { title: "Channel messages", key: "messages", rows: channelMessages, variant: "line", unit: "number" },
];

export type AgentActivity = Readonly<{ agent: string; runs: number; rows: readonly ChartRow[] }>;

export const agentActivity: readonly AgentActivity[] = [
  { agent: "Research Scout", seed: 21, base: 38 },
  { agent: "Inbox Triage", seed: 22, base: 64 },
  { agent: "Release Notes", seed: 23, base: 12 },
  { agent: "Support Desk", seed: 24, base: 51 },
  { agent: "Weekly Digest", seed: 25, base: 7 },
].map((entry) => {
  const values = series(entry.seed, 14, entry.base, entry.base * 0.4, entry.base * 0.02);
  return { agent: entry.agent, runs: values.reduce((sum, value) => sum + value, 0), rows: daily("runs", values) };
});

export const nearPrice: ChartRow[] = (() => {
  const rows: ChartRow[] = [];
  let close = 2.84;
  for (let index = 0; index < 90; index += 1) {
    const open = close;
    const drift = Math.sin(index / 9) * 0.018 + Math.sin(index / 23 + 1.2) * 0.012;
    const move = drift + noise(31, index) * 0.035;
    close = Math.max(0.5, open * (1 + move));
    const spread = Math.abs(noise(32, index)) * 0.03 + 0.008;
    const high = Math.max(open, close) * (1 + spread * 0.6);
    const low = Math.min(open, close) * (1 - spread * 0.5);
    const volume = Math.round((4_200_000 + Math.abs(move) * 90_000_000 + noise(33, index) * 900_000) / 1000) * 1000;
    rows.push({
      day: new Date(START + index * DAY_MS),
      open: round(open),
      high: round(high),
      low: round(low),
      close: round(close),
      volume,
    });
  }
  return rows;
})();

export const nearPriceMonth: ChartRow[] = nearPrice.slice(60);

function round(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}
