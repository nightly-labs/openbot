import {
  type ServerRecap,
  type ServerRecapAgent,
  type ServerRecapDaypart,
  type ServerRecapModel,
  type ServerRecapRoutine,
  serverRecapDayCount,
  serverRecapWeekCount,
  serverRecapWeekday,
  serverRecapWeekOf,
} from "@openbot/contracts/ipc";

export const WRAPPED_PROFILES = [
  "routineKeeper",
  "automator",
  "nightShift",
  "dynamicDuo",
  "teamCaptain",
  "modelLoyalist",
  "modelExplorer",
  "comeback",
  "sprinter",
  "regular",
  "earlyBird",
  "nightOwl",
  "weekendBuilder",
] as const;

export type WrappedProfile = (typeof WRAPPED_PROFILES)[number] | "highlight";

export type WrappedHighlight =
  | "agentShare"
  | "agentWeeks"
  | "rotation"
  | "modelWeeks"
  | "modelMix"
  | "scheduledRuns"
  | "onRepeat"
  | "activeWeeks"
  | "peakWeeks"
  | "comeback"
  | "aiHour"
  | "weekend";

export const WRAPPED_HIGHLIGHTS: Readonly<Record<WrappedProfile, readonly [WrappedHighlight, WrappedHighlight]>> = {
  routineKeeper: ["onRepeat", "scheduledRuns"],
  automator: ["scheduledRuns", "onRepeat"],
  nightShift: ["scheduledRuns", "onRepeat"],
  dynamicDuo: ["agentShare", "agentWeeks"],
  teamCaptain: ["rotation", "activeWeeks"],
  modelLoyalist: ["modelWeeks", "activeWeeks"],
  modelExplorer: ["modelMix", "activeWeeks"],
  comeback: ["comeback", "activeWeeks"],
  sprinter: ["peakWeeks", "activeWeeks"],
  regular: ["activeWeeks", "peakWeeks"],
  earlyBird: ["aiHour", "activeWeeks"],
  nightOwl: ["aiHour", "activeWeeks"],
  weekendBuilder: ["weekend", "activeWeeks"],
  highlight: ["peakWeeks", "activeWeeks"],
};

const LEAD_SHARE = 0.6;
const SPREAD_SHARE = 0.5;
const REGULAR_WEEKS = 3;
const NIGHT_START = 22;
const NIGHT_END = 6;
const COMEBACK_GAP_DAYS = 14;
const ACTIVE_DAYS_BEFORE_TODAY = 3;

export interface WrappedDay {
  index: number;
  date: Date;
  messages: number;
}

export interface WrappedStory {
  recap: ServerRecap;
  days: WrappedDay[];
  weeks: number;
  weekly: number[];
  activeWeeks: boolean[];
  messages: number;
  activeDays: number;
  streak: { start: number; length: number };
  busiest: WrappedDay;
  turns: number;
  agents: ServerRecapAgent[];
  leadAgent: ServerRecapAgent | null;
  runnerUp: ServerRecapAgent | null;
  leadShare: number;
  runnerUpShare: number;
  regularAgents: ServerRecapAgent[];
  models: ServerRecapModel[];
  modelTurns: number;
  topModel: ServerRecapModel | null;
  topModelShare: number;
  tokenLeader: ServerRecapModel | null;
  modelLedWeeks: boolean[];
  modelMixWeeks: boolean[];
  routines: ServerRecapRoutine[];
  scheduledRuns: number;
  nightRuns: number;
  runHourly: number[];
  topRoutine: ServerRecapRoutine | null;
  recurringRoutines: number;
  rotationWeeks: boolean[];
  peakWeeks: boolean[];
  typicalWeek: number;
  gap: { days: number; returnWeek: number } | null;
  aiHour: number;
  daypart: ServerRecapDaypart;
  weekdayAverages: number[];
  weekends: number;
  profile: WrappedProfile;
  highlights: readonly [WrappedHighlight, WrappedHighlight];
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const activeIn = (weekly: readonly number[]) => weekly.filter((value) => value > 0).length;

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return 0;
  return sorted.length % 2 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

function longestRun(values: readonly number[]): { start: number; length: number } {
  let best = { start: 0, length: 0 };
  let run = { start: 0, length: 0 };
  values.forEach((value, index) => {
    run =
      value > 0 ? { start: run.length ? run.start : index, length: run.length + 1 } : { start: index + 1, length: 0 };
    if (run.length > best.length) best = run;
  });
  return best;
}

function isNight(hour: number): boolean {
  return hour >= NIGHT_START || hour < NIGHT_END;
}

function fullWeeks(recap: ServerRecap, weeks: number): boolean[] {
  return Array.from({ length: weeks }, (_, week) => {
    let days = 0;
    recap.daily.forEach((_, index) => {
      if (serverRecapWeekOf(recap.start, index) === week) days += 1;
    });
    return days === 7;
  });
}

function longestGap(recap: ServerRecap, activity: readonly number[]): { days: number; returnWeek: number } | null {
  let best: { days: number; returnWeek: number } | null = null;
  let lastActive = -1;
  activity.forEach((value, index) => {
    if (value === 0) return;
    const gap = lastActive >= 0 ? index - lastActive - 1 : 0;
    if (gap >= COMEBACK_GAP_DAYS && (best === null || gap > best.days))
      best = { days: gap, returnWeek: serverRecapWeekOf(recap.start, index) };
    lastActive = index;
  });
  return best;
}

export function hasRecapActivity(recap: ServerRecap): boolean {
  return recap.daily.some((value) => value > 0);
}

function zonedToday(timeZone: string, now: Date): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function recapShownFor(recap: ServerRecap, now: Date): boolean {
  const daysBeforeToday = serverRecapDayCount(recap.start, zonedToday(recap.timeZone, now)) - 1;
  const activeDays = recap.userDaily.slice(0, Math.max(0, daysBeforeToday)).filter((value) => value > 0).length;
  return activeDays >= ACTIVE_DAYS_BEFORE_TODAY;
}

export function buildWrappedStory(recap: ServerRecap): WrappedStory {
  const activity = recap.userDaily.some((value) => value > 0) ? recap.userDaily : recap.daily;
  const weeks = serverRecapWeekCount(recap.start, recap.end);
  const startTime = Date.parse(`${recap.start}T00:00:00Z`);
  const days = activity.map((messages, index) => ({
    index,
    date: new Date(startTime + index * 86_400_000),
    messages,
  }));
  const weekly = Array.from({ length: weeks }, () => 0);
  const activeDaysPerWeek = Array.from({ length: weeks }, () => 0);
  activity.forEach((value, index) => {
    const week = serverRecapWeekOf(recap.start, index);
    weekly[week] = (weekly[week] ?? 0) + value;
    if (value > 0) activeDaysPerWeek[week] = (activeDaysPerWeek[week] ?? 0) + 1;
  });
  const activeWeeks = weekly.map((value) => value > 0);
  const busiest = days.reduce(
    (best, day) => (day.messages > best.messages ? day : best),
    days[0] ?? { index: 0, date: new Date(startTime), messages: 0 },
  );

  const agents = [...recap.agents].sort((a, b) => b.turns - a.turns);
  const turns = sum(agents.map((agent) => agent.turns));
  const leadAgent = agents[0] ?? null;
  const runnerUp = agents[1] ?? null;
  const leadShare = leadAgent && turns > 0 ? leadAgent.turns / turns : 0;
  const runnerUpShare = runnerUp && turns > 0 ? runnerUp.turns / turns : 0;
  const regularAgents = agents.filter((agent) => activeIn(agent.weekly) >= REGULAR_WEEKS);
  const rotationWeeks = Array.from(
    { length: weeks },
    (_, week) => agents.filter((agent) => (agent.weekly[week] ?? 0) > 0).length >= 2,
  );

  const models = [...recap.models].sort((a, b) => b.turns - a.turns);
  const modelTurns = sum(models.map((model) => model.turns));
  const topModel = models[0] ?? null;
  const topModelShare = topModel && modelTurns > 0 ? topModel.turns / modelTurns : 0;
  const tokenLeader = [...recap.models].sort((a, b) => b.tokens - a.tokens)[0] ?? null;
  const modelLedWeeks = Array.from({ length: weeks }, (_, week) => {
    const leader = models.reduce<ServerRecapModel | null>(
      (best, model) => ((model.weekly[week] ?? 0) > (best?.weekly[week] ?? 0) ? model : best),
      null,
    );
    return leader !== null && leader.id === topModel?.id;
  });
  const modelMixWeeks = Array.from(
    { length: weeks },
    (_, week) => models.filter((model) => (model.weekly[week] ?? 0) > 0).length >= 2,
  );

  const routines = [...recap.routines].sort((a, b) => b.scheduledRuns - a.scheduledRuns);
  const scheduledRuns = sum(routines.map((routine) => routine.scheduledRuns));
  const runHourly = Array.from({ length: 24 }, (_, hour) => sum(routines.map((routine) => routine.hourly[hour] ?? 0)));
  const nightRuns = sum(runHourly.filter((_, hour) => isNight(hour)));
  const topRoutine = routines[0] ?? null;
  const recurringRoutines = routines.filter((routine) => activeIn(routine.weekly) >= 2).length;

  const activeWeekTotals = weekly.filter((value) => value > 0);
  const typicalWeek = median(activeWeekTotals);
  const peakWeeks = weekly.map((value) => typicalWeek > 0 && value >= typicalWeek * 2);
  const gap = longestGap(recap, activity);
  const aiHour = recap.hourly.reduce((best, value, hour) => (value > (recap.hourly[best] ?? 0) ? hour : best), 0);
  const daypartTotals = (["morning", "afternoon", "evening", "night"] as const).map((part) => ({
    part,
    total: sum(recap.dayparts[part]),
    weeks: activeIn(recap.dayparts[part]),
  }));
  const topDaypart = daypartTotals.reduce((best, entry) => (entry.total > best.total ? entry : best));
  const weekdayTotals = Array.from({ length: 7 }, () => ({ messages: 0, days: 0 }));
  activity.forEach((value, index) => {
    const entry = weekdayTotals[serverRecapWeekday(recap.start, index)];
    if (!entry) return;
    entry.messages += value;
    entry.days += 1;
  });
  const weekdayAverages = weekdayTotals.map((entry) => (entry.days ? entry.messages / entry.days : 0));
  const weekendWeeks = new Set<number>();
  activity.forEach((value, index) => {
    if (value > 0 && serverRecapWeekday(recap.start, index) >= 5)
      weekendWeeks.add(serverRecapWeekOf(recap.start, index));
  });
  const weekdayAverage = sum(weekdayAverages.slice(0, 5)) / 5;
  const weekendAverage = sum(weekdayAverages.slice(5)) / 2;
  const complete = fullWeeks(recap, weeks);

  const sprinterPeaks = peakWeeks.flatMap((on, week) => (on ? [week] : []));
  const sprinter =
    sprinterPeaks.length >= 2 &&
    sprinterPeaks.some((first, index) => {
      const second = sprinterPeaks[index + 1];
      if (second === undefined) return false;
      for (let week = first + 1; week < second; week += 1)
        if (complete[week] && (weekly[week] ?? 0) < typicalWeek) return true;
      return false;
    });

  const rules: Record<(typeof WRAPPED_PROFILES)[number], () => boolean> = {
    routineKeeper: () =>
      topRoutine !== null &&
      scheduledRuns > 0 &&
      topRoutine.scheduledRuns / scheduledRuns >= 0.5 &&
      activeIn(topRoutine.weekly) >= REGULAR_WEEKS,
    automator: () => scheduledRuns > recap.otherRuns && recurringRoutines >= 2,
    nightShift: () => nightRuns >= 5 && scheduledRuns > 0 && nightRuns / scheduledRuns >= 0.25,
    dynamicDuo: () => recap.activeAgents >= 2 && leadShare >= LEAD_SHARE,
    teamCaptain: () => turns > 0 && leadShare <= SPREAD_SHARE && regularAgents.length >= 3,
    modelLoyalist: () =>
      topModelShare >= LEAD_SHARE &&
      modelLedWeeks.filter(Boolean).length > activeIn(topModel?.weekly ?? []) / 2 &&
      modelLedWeeks.filter(Boolean).length > activeWeeks.filter(Boolean).length / 2,
    modelExplorer: () => modelTurns > 0 && topModelShare <= SPREAD_SHARE && modelMixWeeks.filter(Boolean).length >= 3,
    comeback: () => gap !== null && activeWeeks.slice(gap.returnWeek).filter(Boolean).length >= 2,
    sprinter: () => sprinter,
    regular: () =>
      complete.filter(Boolean).length >= 4 &&
      activeWeeks.filter(Boolean).length > weeks / 2 &&
      median(activeDaysPerWeek.filter((value) => value > 0)) >= 3,
    earlyBird: () => topDaypart.total > 0 && topDaypart.part === "morning" && topDaypart.weeks >= REGULAR_WEEKS,
    nightOwl: () =>
      topDaypart.total > 0 &&
      (topDaypart.part === "evening" || topDaypart.part === "night") &&
      topDaypart.weeks >= REGULAR_WEEKS,
    weekendBuilder: () => weekendAverage > weekdayAverage && weekendWeeks.size >= 3,
  };
  const profile: WrappedProfile = WRAPPED_PROFILES.find((name) => rules[name]()) ?? "highlight";

  return {
    recap,
    days,
    weeks,
    weekly,
    activeWeeks,
    messages: sum(activity),
    activeDays: activity.filter((value) => value > 0).length,
    streak: longestRun(activity),
    busiest,
    turns,
    agents,
    leadAgent,
    runnerUp,
    leadShare,
    runnerUpShare,
    regularAgents,
    models,
    modelTurns,
    topModel,
    topModelShare,
    tokenLeader,
    modelLedWeeks,
    modelMixWeeks,
    routines,
    scheduledRuns,
    nightRuns,
    runHourly,
    topRoutine,
    recurringRoutines,
    rotationWeeks,
    peakWeeks,
    typicalWeek,
    gap,
    aiHour,
    daypart: topDaypart.part,
    weekdayAverages,
    weekends: weekendWeeks.size,
    profile,
    highlights: WRAPPED_HIGHLIGHTS[profile],
  };
}
