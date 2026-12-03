import type { ChartSeries } from "../src/chart-types";
import type { GanttDeadline, GanttTask } from "../src/GanttChart";

export const ganttToday = "2026-12-01";

export const projectGroups: readonly ChartSeries[] = [
  { key: "research", label: "Research" },
  { key: "design", label: "Design" },
  { key: "build", label: "Build" },
  { key: "qa", label: "QA" },
  { key: "launch", label: "Launch" },
];

export const projectDeadline: GanttDeadline = { date: "2026-12-19", label: "Code freeze" };

export const projectPlan: readonly GanttTask[] = [
  {
    id: "competitors",
    name: "Competitor review",
    description: "Scout",
    group: "research",
    start: "2026-11-17",
    end: "2026-11-20",
    progress: 1,
  },
  {
    id: "interviews",
    name: "User interviews",
    description: "Scout",
    group: "research",
    start: "2026-11-18",
    end: "2026-11-25",
    progress: 1,
    dependencies: [{ id: "competitors", type: "SS" }],
  },
  {
    id: "flows",
    name: "User flows",
    description: "Ada",
    group: "design",
    start: "2026-11-26",
    end: "2026-12-01",
    progress: 0.9,
    dependencies: ["interviews"],
  },
  {
    id: "visual",
    name: "Visual design",
    description: "Ada",
    group: "design",
    start: "2026-11-30",
    end: "2026-12-04",
    progress: 0.45,
    dependencies: [{ id: "flows", type: "SS" }],
  },
  {
    id: "schema",
    name: "API schema",
    description: "Atlas",
    group: "build",
    start: "2026-11-23",
    end: "2026-11-27",
    progress: 1,
    dependencies: ["competitors"],
  },
  {
    id: "backend",
    name: "Sync service",
    description: "Atlas",
    group: "build",
    start: "2026-11-30",
    end: "2026-12-09",
    progress: 0.3,
    dependencies: ["schema"],
  },
  {
    id: "frontend",
    name: "Settings screens",
    description: "Atlas",
    group: "build",
    start: "2026-12-07",
    end: "2026-12-15",
    progress: 0,
    dependencies: ["visual"],
  },
  {
    id: "tests",
    name: "Integration tests",
    description: "Quill",
    group: "qa",
    start: "2026-12-10",
    end: "2026-12-16",
    progress: 0,
    dependencies: ["backend"],
  },
  {
    id: "beta",
    name: "Beta with ten users",
    description: "Quill",
    group: "qa",
    start: "2026-12-16",
    end: "2026-12-18",
    progress: 0,
    dependencies: ["frontend", { id: "tests", type: "FF" }],
  },
  {
    id: "notes",
    name: "Release notes",
    description: "Echo",
    group: "launch",
    start: "2026-12-17",
    end: "2026-12-18",
    progress: 0,
    dependencies: [{ id: "beta", type: "SS" }],
  },
  {
    id: "launch",
    name: "Launch post",
    description: "Echo",
    group: "launch",
    start: "2026-12-21",
    end: "2026-12-22",
    progress: 0,
    dependencies: ["beta", "notes"],
  },
];

export const runGroups: readonly ChartSeries[] = [
  { key: "succeeded", label: "Succeeded", color: "var(--chart-positive)" },
  { key: "failed", label: "Failed", color: "var(--chart-negative)" },
  { key: "scheduled", label: "Scheduled", color: "var(--chart-other)" },
];

type RoutinePlan = Readonly<{
  id: string;
  name: string;
  agent: string;
  times: readonly string[];
  minutes: number;
  everyDays: number;
  failed: readonly string[];
}>;

type RunGroup = "succeeded" | "failed" | "scheduled";

const RUN_DAYS = [
  "2026-11-25",
  "2026-11-26",
  "2026-11-27",
  "2026-11-28",
  "2026-11-29",
  "2026-11-30",
  "2026-12-01",
  "2026-12-02",
  "2026-12-03",
];

const NOW = "2026-12-01T14:00";

const routinePlans: readonly RoutinePlan[] = [
  {
    id: "inbox",
    name: "Morning inbox digest",
    agent: "Echo",
    times: ["08:00"],
    minutes: 40,
    everyDays: 1,
    failed: ["2026-11-28"],
  },
  {
    id: "backup",
    name: "Nightly backup check",
    agent: "Atlas",
    times: ["02:00"],
    minutes: 90,
    everyDays: 1,
    failed: [],
  },
  {
    id: "prices",
    name: "Price watch",
    agent: "Scout",
    times: ["11:00", "18:00"],
    minutes: 50,
    everyDays: 1,
    failed: ["2026-11-30"],
  },
  {
    id: "triage",
    name: "Pull request triage",
    agent: "Quill",
    times: ["10:00"],
    minutes: 180,
    everyDays: 2,
    failed: [],
  },
  {
    id: "report",
    name: "Weekly usage report",
    agent: "Ada",
    times: ["16:00"],
    minutes: 240,
    everyDays: 7,
    failed: [],
  },
];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function addMinutes(day: string, time: string, minutes: number): string {
  const [hours = "0", mins = "0"] = time.split(":");
  const total = Number(hours) * 60 + Number(mins) + minutes;
  return `${day}T${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

function runGroup(plan: RoutinePlan, day: string, start: string): RunGroup {
  if (start >= NOW) return "scheduled";
  return plan.failed.includes(day) ? "failed" : "succeeded";
}

export const routineRuns: readonly GanttTask[] = routinePlans.map((plan) => ({
  id: plan.id,
  name: plan.name,
  description: plan.agent,
  segments: RUN_DAYS.filter((_, index) => index % plan.everyDays === 0).flatMap((day) =>
    plan.times.map((time) => {
      const start = `${day}T${time}`;
      return { start, end: addMinutes(day, time, plan.minutes), group: runGroup(plan, day, start) };
    }),
  ),
}));
