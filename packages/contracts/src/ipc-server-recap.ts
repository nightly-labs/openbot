import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "./runtime-values";

export const SERVER_RECAP_EDITION = {
  year: 2026,
  start: "2026-08-01",
  end: "2026-12-31",
  closes: "2027-02-01",
} as const;

export const SERVER_RECAP_DAYPARTS = ["morning", "afternoon", "evening", "night"] as const;
export type ServerRecapDaypart = (typeof SERVER_RECAP_DAYPARTS)[number];

export const SERVER_RECAP_LIMITS = {
  days: 400,
  weeks: 60,
  agents: 100,
  models: 40,
  routines: 100,
  name: 200,
} as const;

export interface ServerRecapAgent {
  id: string;
  name: string;
  turns: number;
  weekly: readonly number[];
}

export interface ServerRecapModel {
  id: string;
  turns: number;
  tokens: number;
  outputTokens: number;
  weekly: readonly number[];
}

export interface ServerRecapRoutine {
  id: string;
  name: string;
  scheduledRuns: number;
  weekly: readonly number[];
  hourly: readonly number[];
}

export interface ServerRecap {
  year: number;
  start: string;
  end: string;
  timeZone: string;
  daily: readonly number[];
  userDaily: readonly number[];
  hourly: readonly number[];
  dayparts: Readonly<Record<ServerRecapDaypart, readonly number[]>>;
  activeAgents: number;
  agents: readonly ServerRecapAgent[];
  models: readonly ServerRecapModel[];
  tokens: number;
  outputTokens: number;
  otherRuns: number;
  routines: readonly ServerRecapRoutine[];
}

export interface ServerRecapRequest {
  year: number;
}

const DAY_MS = 86_400_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function serverRecapDayCount(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS) + 1;
}

export function serverRecapWeekday(start: string, dayIndex: number): number {
  return (new Date(Date.parse(`${start}T00:00:00Z`) + dayIndex * DAY_MS).getUTCDay() + 6) % 7;
}

export function serverRecapWeekOf(start: string, dayIndex: number): number {
  return Math.floor((serverRecapWeekday(start, 0) + dayIndex) / 7);
}

export function serverRecapWeekCount(start: string, end: string): number {
  return serverRecapWeekOf(start, serverRecapDayCount(start, end) - 1) + 1;
}

export function serverRecapEditionOpen(now: Date): boolean {
  return (
    now.getTime() >= Date.parse(`${SERVER_RECAP_EDITION.start}T00:00:00Z`) &&
    now.getTime() < Date.parse(`${SERVER_RECAP_EDITION.closes}T00:00:00Z`)
  );
}

function fail(): never {
  throw new Error("Invalid server recap.");
}

function count(value: unknown): number {
  return isNumber(value) && Number.isSafeInteger(value) && value >= 0 ? value : fail();
}

function text(value: unknown, maximum: number): string {
  return isString(value) && value.length <= maximum ? value : fail();
}

function day(value: unknown): string {
  return isString(value) && ISO_DAY.test(value) && Number.isFinite(Date.parse(`${value}T00:00:00Z`)) ? value : fail();
}

function counts(value: unknown, length: number): number[] {
  return Array.isArray(value) && value.length === length ? value.map(count) : fail();
}

function rows<T>(value: unknown, maximum: number, decode: (row: DynamicRecord) => T): T[] {
  if (!Array.isArray(value) || value.length > maximum) fail();
  return value.map((row) => (isDynamicRecord(row) ? decode(row) : fail()));
}

export function decodeServerRecap(value: unknown): ServerRecap {
  if (!isDynamicRecord(value) || !isDynamicRecord(value.dayparts)) fail();
  const start = day(value.start);
  const end = day(value.end);
  const days = serverRecapDayCount(start, end);
  if (days < 1 || days > SERVER_RECAP_LIMITS.days) fail();
  const weeks = serverRecapWeekCount(start, end);
  const dayparts = value.dayparts;
  return {
    year: count(value.year),
    start,
    end,
    timeZone: text(value.timeZone, 128),
    daily: counts(value.daily, days),
    userDaily: counts(value.userDaily, days),
    hourly: counts(value.hourly, 24),
    dayparts: {
      morning: counts(dayparts.morning, weeks),
      afternoon: counts(dayparts.afternoon, weeks),
      evening: counts(dayparts.evening, weeks),
      night: counts(dayparts.night, weeks),
    },
    activeAgents: count(value.activeAgents),
    agents: rows(value.agents, SERVER_RECAP_LIMITS.agents, (row) => ({
      id: text(row.id, SERVER_RECAP_LIMITS.name),
      name: text(row.name, SERVER_RECAP_LIMITS.name),
      turns: count(row.turns),
      weekly: counts(row.weekly, weeks),
    })),
    models: rows(value.models, SERVER_RECAP_LIMITS.models, (row) => ({
      id: text(row.id, SERVER_RECAP_LIMITS.name),
      turns: count(row.turns),
      tokens: count(row.tokens),
      outputTokens: count(row.outputTokens),
      weekly: counts(row.weekly, weeks),
    })),
    tokens: count(value.tokens),
    outputTokens: count(value.outputTokens),
    otherRuns: count(value.otherRuns),
    routines: rows(value.routines, SERVER_RECAP_LIMITS.routines, (row) => ({
      id: text(row.id, SERVER_RECAP_LIMITS.name),
      name: text(row.name, SERVER_RECAP_LIMITS.name),
      scheduledRuns: count(row.scheduledRuns),
      weekly: counts(row.weekly, weeks),
      hourly: counts(row.hourly, 24),
    })),
  };
}

export function decodeOptionalServerRecap(value: unknown): ServerRecap | null {
  return value === null ? null : decodeServerRecap(value);
}

export function parseServerRecapRequest(value: unknown): ServerRecapRequest {
  if (!isDynamicRecord(value) || value.year !== SERVER_RECAP_EDITION.year) fail();
  return { year: SERVER_RECAP_EDITION.year };
}
