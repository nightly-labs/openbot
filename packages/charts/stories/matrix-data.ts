import type { ChartRow } from "../src/chart-types";

const DAY_COUNT = 365;
const FIRST_DAY = new Date(2025, 11, 1);

function unit(seed: number): number {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43_758.5453;
  return value - Math.floor(value);
}

function isoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export const dailyRuns: readonly ChartRow[] = Array.from({ length: DAY_COUNT }, (_, index) => {
  const date = new Date(FIRST_DAY.getFullYear(), FIRST_DAY.getMonth(), FIRST_DAY.getDate() + index);
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  const growth = 0.45 + (index / DAY_COUNT) * 0.9;
  const quiet = unit(index + 3) < (weekend ? 0.45 : 0.08);
  const burst = unit(index + 101) > 0.94 ? 2.2 : 1;
  const runs = quiet ? 0 : Math.round((weekend ? 4 : 14) * growth * burst * (0.4 + unit(index + 47)));
  return { day: isoDay(date), runs };
});

export const recentRuns: readonly ChartRow[] = dailyRuns.slice(-91);

const agents = [
  { key: "research", runs: 26, duration: 95, tokens: 52, credits: 8 },
  { key: "support", runs: 30, duration: 28, tokens: 14, credits: 2 },
  { key: "coder", runs: 22, duration: 210, tokens: 118, credits: 18 },
  { key: "ops", runs: 18, duration: 55, tokens: 30, credits: 4 },
];

const runLabels = new Map([
  ["research", "Research"],
  ["support", "Support"],
  ["coder", "Coder"],
  ["ops", "Ops"],
]);

export const agentRuns: readonly ChartRow[] = agents.flatMap((agent, agentIndex) =>
  Array.from({ length: agent.runs }, (_, run) => {
    const seed = agentIndex * 100 + run;
    const duration = Math.round(agent.duration * (0.35 + unit(seed + 7) * 1.3));
    const tokens = Math.round(agent.tokens * (0.4 + (duration / agent.duration) * 0.55 + unit(seed + 13) * 0.35));
    const credits = Math.max(1, Math.round(agent.credits * (0.5 + unit(seed + 29))));
    return {
      run: `${runLabels.get(agent.key) ?? agent.key} run ${run + 1}`,
      agent: agent.key,
      duration,
      tokens: tokens * 1000,
      credits,
    };
  }),
);

export const toolRetries: readonly ChartRow[] = agents.flatMap((agent, agentIndex) =>
  Array.from({ length: 16 }, (_, run) => {
    const seed = agentIndex * 50 + run + 500;
    return {
      run: `${runLabels.get(agent.key) ?? agent.key} run ${run + 1}`,
      agent: agent.key,
      retries: Math.floor(unit(seed) * 5),
      minutes: Math.round(4 + unit(seed + 3) * 20 + agentIndex * 3),
    };
  }),
);

export const agentSeries = [
  { key: "research", label: "Research" },
  { key: "support", label: "Support" },
  { key: "coder", label: "Coder" },
  { key: "ops", label: "Ops" },
];

export const agentScores: readonly ChartRow[] = [
  { metric: "Speed", research: 62, support: 91, coder: 48 },
  { metric: "Cost", research: 70, support: 88, coder: 41 },
  { metric: "Success rate", research: 84, support: 76, coder: 93 },
  { metric: "Tool use", research: 78, support: 52, coder: 95 },
  { metric: "Context use", research: 90, support: 45, coder: 72 },
];

export const scoreSeries = [
  { key: "research", label: "Research" },
  { key: "support", label: "Support" },
  { key: "coder", label: "Coder" },
];

export const weeklyTokens: readonly ChartRow[] = [
  { metric: "Monday", tokens: 182 },
  { metric: "Tuesday", tokens: 240 },
  { metric: "Wednesday", tokens: 215 },
  { metric: "Thursday", tokens: 268 },
  { metric: "Friday", tokens: 230 },
  { metric: "Saturday", tokens: 74 },
  { metric: "Sunday", tokens: 58 },
];
