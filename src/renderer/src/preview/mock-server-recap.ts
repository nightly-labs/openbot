import {
  SERVER_RECAP_EDITION,
  type ServerRecap,
  serverRecapDayCount,
  serverRecapWeekCount,
  serverRecapWeekOf,
} from "@openbot/contracts/ipc";

interface RecapAgentPlan {
  id: string;
  name: string;
  turns: number;
  weeks: readonly number[];
}

interface RecapModelPlan {
  id: string;
  turns: number;
  tokens: number;
  outputTokens: number;
}

interface RecapRoutinePlan {
  id: string;
  name: string;
  runs: number;
  hour: number;
  weeks: readonly number[];
}

export interface ServerRecapPlan {
  seed: number;
  activeDays: number;
  messages: number;
  busiest: { day: number; messages: number };
  streak: { start: number; days: number };
  peakHour: number;
  agents: readonly RecapAgentPlan[];
  models: readonly RecapModelPlan[];
  routines: readonly RecapRoutinePlan[];
  otherRuns: number;
}

const START = SERVER_RECAP_EDITION.start;
const END = SERVER_RECAP_EDITION.end;

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function longestRun(active: readonly boolean[]): number {
  let best = 0;
  let run = 0;
  for (const on of active) {
    run = on ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

function runAt(active: readonly boolean[], index: number): number {
  let first = index;
  let last = index;
  while (active[first - 1]) first -= 1;
  while (active[last + 1]) last += 1;
  return last - first + 1;
}

function dailySeries(plan: ServerRecapPlan, days: number): number[] {
  const { busiest, streak } = plan;
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const next = random(plan.seed + attempt);
    const active = Array.from(
      { length: days },
      (_, index) => index >= streak.start && index < streak.start + streak.days,
    );
    active[busiest.day] = true;
    const order = Array.from({ length: days }, (_, index) => index)
      .filter((index) => !active[index] && index !== streak.start - 1 && index !== streak.start + streak.days)
      .map((index) => ({ index, key: next() ** (1 / (0.35 + index / days)) }))
      .sort((a, b) => b.key - a.key);
    for (const { index } of order) {
      if (active.filter(Boolean).length >= plan.activeDays) break;
      active[index] = true;
      if (longestRun(active) > streak.days || runAt(active, index) >= streak.days) active[index] = false;
    }
    if (active.filter(Boolean).length !== plan.activeDays || longestRun(active) !== streak.days) continue;
    const weights = active.map((on, index) => (on && index !== busiest.day ? 0.25 + next() * (0.4 + index / days) : 0));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const rest = plan.messages - busiest.messages;
    const series = weights.map((weight) => (weight > 0 ? Math.max(1, Math.floor((weight / total) * rest)) : 0));
    series[busiest.day] = busiest.messages;
    let missing = plan.messages - series.reduce((sum, value) => sum + value, 0);
    for (let index = 0; missing !== 0; index = (index + 7) % days) {
      const value = series[index] ?? 0;
      if (index === busiest.day || value === 0) continue;
      const step = missing > 0 ? 1 : value > 1 ? -1 : 0;
      series[index] = value + step;
      missing -= step;
    }
    if (Math.max(...series.filter((_, index) => index !== busiest.day)) < busiest.messages) return series;
  }
  return Array.from({ length: days }, () => 0);
}

function spread(total: number, weeks: readonly number[], length: number): number[] {
  const values = Array.from({ length }, () => 0);
  const used = weeks.filter((week) => week < length);
  used.forEach((week, index) => {
    values[week] = Math.floor(total / used.length) + (index < total % used.length ? 1 : 0);
  });
  return values;
}

function hours(total: number, peak: number): number[] {
  const weights = Array.from({ length: 24 }, (_, hour) => {
    const distance = Math.min(Math.abs(hour - peak), 24 - Math.abs(hour - peak));
    return hour >= 2 && hour < 6 ? 0.05 : 1 / (1 + distance * distance * 0.35);
  });
  const sum = weights.reduce((all, weight) => all + weight, 0);
  const values = weights.map((weight) => Math.floor((weight / sum) * total));
  values[peak] = (values[peak] ?? 0) + total - values.reduce((all, value) => all + value, 0);
  return values;
}

export function mockServerRecap(
  plan: ServerRecapPlan,
  agentNames: readonly { id: string; name: string }[] = [],
  end: string = END,
): ServerRecap {
  const dayCount = serverRecapDayCount(START, end);
  const weekCount = serverRecapWeekCount(START, end);
  const daily = plan.messages ? dailySeries(plan, dayCount) : Array.from({ length: dayCount }, () => 0);
  const userDaily = daily.map((value) => Math.round(value * 0.46));
  const userTotal = userDaily.reduce((sum, value) => sum + value, 0);
  const weeklyUser = Array.from({ length: weekCount }, () => 0);
  userDaily.forEach((value, index) => {
    const week = serverRecapWeekOf(START, index);
    weeklyUser[week] = (weeklyUser[week] ?? 0) + value;
  });
  const hourly = hours(userTotal, plan.peakHour);
  const share = (from: number, to: number) =>
    hourly.slice(from, to).reduce((sum, value) => sum + value, 0) / Math.max(1, userTotal);
  const parts = {
    morning: share(6, 12),
    afternoon: share(12, 18),
    evening: share(18, 22),
    night: share(22, 24) + share(0, 6),
  };
  const dayparts = {
    morning: weeklyUser.map((value) => Math.round(value * parts.morning)),
    afternoon: weeklyUser.map((value) => Math.round(value * parts.afternoon)),
    evening: weeklyUser.map((value) => Math.round(value * parts.evening)),
    night: weeklyUser.map((value) => Math.round(value * parts.night)),
  };
  const modelTurns = plan.models.reduce((sum, model) => sum + model.turns, 0);
  const activeWeeks = weeklyUser.flatMap((value, week) => (value > 0 ? [week] : []));
  return {
    year: SERVER_RECAP_EDITION.year,
    start: START,
    end,
    timeZone: "UTC",
    daily,
    userDaily,
    hourly,
    dayparts,
    activeAgents: plan.agents.length,
    agents: plan.agents.map((agent, index) => ({
      id: agentNames[index]?.id ?? agent.id,
      name: agentNames[index]?.name ?? agent.name,
      turns: agent.turns,
      weekly: spread(agent.turns, agent.weeks, weekCount),
    })),
    models: plan.models.map((model, index) => ({
      ...model,
      weekly: spread(
        model.turns,
        activeWeeks.filter((_, position) => position % plan.models.length <= plan.models.length - 1 - index),
        weekCount,
      ),
    })),
    tokens: plan.models.reduce((sum, model) => sum + model.tokens, 0),
    outputTokens: plan.models.reduce((sum, model) => sum + model.outputTokens, 0),
    otherRuns: modelTurns ? plan.otherRuns : 0,
    routines: plan.routines.map((routine) => ({
      id: routine.id,
      name: routine.name,
      scheduledRuns: routine.runs,
      weekly: spread(routine.runs, routine.weeks, weekCount),
      hourly: Array.from({ length: 24 }, (_, hour) => (hour === routine.hour ? routine.runs : 0)),
    })),
  };
}

const weeks = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => from + index * step);

export const DYNAMIC_DUO_PLAN: ServerRecapPlan = {
  seed: 2026,
  activeDays: 94,
  messages: 4_218,
  busiest: { day: 109, messages: 143 },
  streak: { start: 98, days: 12 },
  peakHour: 15,
  agents: [
    { id: "scout", name: "Scout", turns: 620, weeks: [1, 3, 4, 6, 8, 9, 12, 14, 15, 17, 19] },
    { id: "chief", name: "Chief", turns: 109, weeks: [2, 5, 9, 16] },
    { id: "research", name: "Research", turns: 64, weeks: [4, 11, 18] },
    { id: "sales", name: "Sales Outbound", turns: 46, weeks: [7, 13] },
    { id: "release", name: "Release Manager", turns: 32, weeks: [15, 20] },
    { id: "desk", name: "Desk Researcher", turns: 24, weeks: [10] },
    { id: "tests", name: "Test Writer", turns: 17, weeks: [21] },
  ],
  models: [
    { id: "claude-sonnet-5", turns: 565, tokens: 7_100_000, outputTokens: 900_000 },
    { id: "gpt-5.6-luna", turns: 228, tokens: 9_200_000, outputTokens: 800_000 },
    { id: "grok-4.6", turns: 82, tokens: 1_600_000, outputTokens: 300_000 },
    { id: "gemini-3-pro", turns: 37, tokens: 500_000, outputTokens: 100_000 },
  ],
  routines: [
    { id: "morning-brief", name: "Morning Brief", runs: 41, hour: 7, weeks: weeks(2, 20, 2) },
    { id: "inbox-sweep", name: "Inbox Sweep", runs: 22, hour: 12, weeks: weeks(10, 21, 3) },
  ],
  otherRuns: 120,
};

export const AUTOMATOR_PLAN: ServerRecapPlan = {
  seed: 7,
  activeDays: 61,
  messages: 2_906,
  busiest: { day: 66, messages: 118 },
  streak: { start: 44, days: 9 },
  peakHour: 9,
  agents: [
    { id: "chief", name: "Chief", turns: 260, weeks: [1, 2, 4, 6, 9, 12, 15, 18] },
    { id: "research", name: "Research", turns: 190, weeks: [3, 5, 8, 11, 14, 19] },
    { id: "sales", name: "Sales Outbound", turns: 120, weeks: [6, 10, 16] },
    { id: "scout", name: "Scout", turns: 70, weeks: [13, 20] },
  ],
  models: [
    { id: "gpt-5.6-luna", turns: 346, tokens: 6_400_000, outputTokens: 700_000 },
    { id: "claude-sonnet-5", turns: 230, tokens: 3_900_000, outputTokens: 500_000 },
    { id: "grok-4.6", turns: 64, tokens: 900_000, outputTokens: 100_000 },
  ],
  routines: [
    { id: "morning-brief", name: "Morning Brief", runs: 86, hour: 7, weeks: weeks(1, 21) },
    { id: "inbox-sweep", name: "Inbox Sweep", runs: 85, hour: 12, weeks: weeks(1, 21) },
    { id: "lead-digest", name: "Lead Digest", runs: 80, hour: 17, weeks: weeks(2, 21) },
    { id: "nightly-sync", name: "Nightly Sync", runs: 47, hour: 1, weeks: weeks(5, 21) },
    { id: "launch-week", name: "Launch Week Watch", runs: 14, hour: 15, weeks: [12] },
  ],
  otherRuns: 40,
};

export const EMPTY_PLAN: ServerRecapPlan = {
  seed: 1,
  activeDays: 0,
  messages: 0,
  busiest: { day: 0, messages: 0 },
  streak: { start: 0, days: 0 },
  peakHour: 12,
  agents: [],
  models: [],
  routines: [],
  otherRuns: 0,
};
