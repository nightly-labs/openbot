import { type DynamicRecord, isDynamicRecord, isNumber, isOneOf, isString, isValueArray } from "./runtime-values";

export const HEALTH_TYPES = [
  "steps",
  "distance",
  "activeEnergy",
  "heartRate",
  "restingHeartRate",
  "heartRateVariability",
  "sleep",
  "workouts",
  "weight",
  "bodyFat",
  "water",
  "caffeine",
  "dietaryEnergy",
  "protein",
  "carbohydrates",
  "fat",
  "mindfulMinutes",
] as const;

export type HealthType = (typeof HEALTH_TYPES)[number];

export const HEALTH_TOTAL_TYPES = [
  "steps",
  "distance",
  "activeEnergy",
  "water",
  "caffeine",
  "dietaryEnergy",
  "protein",
  "carbohydrates",
  "fat",
] as const satisfies readonly HealthType[];

export const HEALTH_RANGE_TYPES = [
  "heartRate",
  "restingHeartRate",
  "heartRateVariability",
  "weight",
  "bodyFat",
] as const satisfies readonly HealthType[];

export type HealthTotalType = (typeof HEALTH_TOTAL_TYPES)[number];
export type HealthRangeType = (typeof HEALTH_RANGE_TYPES)[number];
export type HealthQuantityType = HealthTotalType | HealthRangeType;

export type HealthUnit = "count" | "m" | "kcal" | "bpm" | "ms" | "kg" | "%" | "mL" | "mg" | "g" | "min";

export const HEALTH_UNITS = {
  steps: "count",
  distance: "m",
  activeEnergy: "kcal",
  heartRate: "bpm",
  restingHeartRate: "bpm",
  heartRateVariability: "ms",
  sleep: "min",
  workouts: "min",
  weight: "kg",
  bodyFat: "%",
  water: "mL",
  caffeine: "mg",
  dietaryEnergy: "kcal",
  protein: "g",
  carbohydrates: "g",
  fat: "g",
  mindfulMinutes: "min",
} as const satisfies Record<HealthType, HealthUnit>;

export const HEALTH_WRITE_RANGES = {
  steps: [1, 100_000],
  distance: [1, 500_000],
  activeEnergy: [1, 20_000],
  heartRate: [20, 300],
  weight: [1, 700],
  bodyFat: [1, 90],
  water: [1, 10_000],
  caffeine: [1, 2_000],
  dietaryEnergy: [1, 20_000],
  protein: [0.1, 1_000],
  carbohydrates: [0.1, 2_000],
  fat: [0.1, 1_000],
} as const satisfies Partial<Record<HealthQuantityType, readonly [number, number]>>;

export const HEALTH_WRITABLE_QUANTITY_TYPES = [
  "steps",
  "distance",
  "activeEnergy",
  "heartRate",
  "weight",
  "bodyFat",
  "water",
  "caffeine",
  "dietaryEnergy",
  "protein",
  "carbohydrates",
  "fat",
] as const satisfies readonly (keyof typeof HEALTH_WRITE_RANGES)[];

export type HealthWritableQuantityType = (typeof HEALTH_WRITABLE_QUANTITY_TYPES)[number];

export const HEALTH_INTERVAL_TYPES = ["sleep", "mindfulMinutes"] as const satisfies readonly HealthType[];

export type HealthIntervalType = (typeof HEALTH_INTERVAL_TYPES)[number];

export const HEALTH_WRITABLE_TYPES = [
  ...HEALTH_WRITABLE_QUANTITY_TYPES,
  ...HEALTH_INTERVAL_TYPES,
  "workouts",
] as const satisfies readonly HealthType[];

export const HEALTH_WORKOUT_ACTIVITIES = [
  "running",
  "walking",
  "cycling",
  "swimming",
  "hiking",
  "yoga",
  "strengthTraining",
  "hiit",
  "elliptical",
  "rowing",
  "dance",
  "pilates",
  "tennis",
  "soccer",
  "basketball",
  "climbing",
  "crossTraining",
  "stairs",
  "coreTraining",
  "mindAndBody",
  "other",
] as const;

export type HealthWorkoutActivity = (typeof HEALTH_WORKOUT_ACTIVITIES)[number];

export const HEALTH_INTERVALS = ["day", "week", "month", "total"] as const;

export type HealthInterval = (typeof HEALTH_INTERVALS)[number];

export const HEALTH_LIMITS = {
  rangeDays: 400,
  values: 120,
  writeEntries: 20,
  entryHours: 24,
  workoutEnergyKcal: 20_000,
  workoutDistanceMeters: 500_000,
  workouts: 30,
  buckets: 400,
  answer: 7_900,
  timeZone: 64,
  futureMs: 5 * 60_000,
} as const;

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const NUMBER_LIMIT = 1_000_000_000;
const BUCKET_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;

export interface HealthReadRequest {
  action: "read";
  types: HealthType[];
  start: string;
  end: string;
  interval: HealthInterval;
}

export interface HealthQuantityEntry {
  type: HealthWritableQuantityType;
  value: number;
  start: string;
  end?: string;
}

export interface HealthIntervalEntry {
  type: HealthIntervalType;
  start: string;
  end: string;
}

export interface HealthWorkoutEntry {
  type: "workouts";
  activity: HealthWorkoutActivity;
  start: string;
  end: string;
  energyKcal?: number;
  distanceMeters?: number;
}

export type HealthWriteEntry = HealthQuantityEntry | HealthIntervalEntry | HealthWorkoutEntry;

export interface HealthWriteRequest {
  action: "write";
  entries: HealthWriteEntry[];
}

export type UiBlockHealthRequest = HealthReadRequest | HealthWriteRequest;

export function isHealthTotalType(type: HealthType): type is HealthTotalType {
  return isOneOf(HEALTH_TOTAL_TYPES, type);
}

export function isHealthWritableQuantityType(type: string): type is HealthWritableQuantityType {
  return isOneOf(HEALTH_WRITABLE_QUANTITY_TYPES, type);
}

export function isHealthRangeType(type: HealthType): type is HealthRangeType {
  return isOneOf(HEALTH_RANGE_TYPES, type);
}

export function healthBucketLimit(interval: HealthInterval, startMs: number, endMs: number): number {
  const span = Math.max(0, endMs - startMs);
  switch (interval) {
    case "total":
      return 1;
    case "day":
      return Math.ceil(span / DAY_MS) + 1;
    case "week":
      return Math.ceil(span / (7 * DAY_MS)) + 1;
    case "month":
      return Math.ceil(span / (28 * DAY_MS)) + 1;
  }
}

export function healthReadValueCount(request: Pick<HealthReadRequest, "types" | "interval" | "start" | "end">): number {
  const series = request.types.filter((type) => type !== "workouts").length;
  return series * healthBucketLimit(request.interval, Date.parse(request.start), Date.parse(request.end));
}

export function healthTypesOf(request: UiBlockHealthRequest): HealthType[] {
  if (request.action === "read") return [...request.types];
  return [...new Set(request.entries.map((entry) => entry.type))];
}

function parseTime(value: unknown): number | null {
  if (!isString(value) || value.length > 40) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function isoTime(value: unknown): string | null {
  const time = parseTime(value);
  return time === null ? null : new Date(time).toISOString();
}

function finiteIn(value: unknown, min: number, max: number): value is number {
  return isNumber(value) && Number.isFinite(value) && value >= min && value <= max;
}

function parseReadRequest(record: DynamicRecord): HealthReadRequest | null {
  if (!Array.isArray(record.types) || record.types.length === 0 || record.types.length > HEALTH_TYPES.length)
    return null;
  const types: HealthType[] = [];
  for (const type of record.types) {
    if (!isOneOf(HEALTH_TYPES, type) || types.includes(type)) return null;
    types.push(type);
  }
  const start = isoTime(record.start);
  const end = isoTime(record.end);
  if (!start || !end || !isOneOf(HEALTH_INTERVALS, record.interval)) return null;
  const startMs = Date.parse(start);
  const endMs = Date.parse(end);
  if (endMs <= startMs || endMs - startMs > HEALTH_LIMITS.rangeDays * DAY_MS) return null;
  const request: HealthReadRequest = { action: "read", types, start, end, interval: record.interval };
  return healthReadValueCount(request) <= HEALTH_LIMITS.values ? request : null;
}

function parseSpan(record: DynamicRecord): { start: string; end: string } | null {
  const start = isoTime(record.start);
  const end = isoTime(record.end);
  if (!start || !end) return null;
  const span = Date.parse(end) - Date.parse(start);
  return span > 0 && span <= HEALTH_LIMITS.entryHours * HOUR_MS ? { start, end } : null;
}

function parseWriteEntry(value: unknown): HealthWriteEntry | null {
  if (!isDynamicRecord(value)) return null;
  const type = value.type;
  if (isOneOf(HEALTH_WRITABLE_QUANTITY_TYPES, type)) {
    const [min, max] = HEALTH_WRITE_RANGES[type];
    const start = isoTime(value.start);
    if (!start || !finiteIn(value.value, min, max)) return null;
    const entry: HealthQuantityEntry = { type, value: value.value, start };
    if (value.end === undefined) return entry;
    const span = parseSpan(value);
    return span ? { ...entry, end: span.end } : null;
  }
  if (isOneOf(HEALTH_INTERVAL_TYPES, type)) {
    const span = parseSpan(value);
    return span ? { type, ...span } : null;
  }
  if (type !== "workouts" || !isOneOf(HEALTH_WORKOUT_ACTIVITIES, value.activity)) return null;
  const span = parseSpan(value);
  if (!span) return null;
  const entry: HealthWorkoutEntry = { type, activity: value.activity, ...span };
  if (value.energyKcal !== undefined) {
    if (!finiteIn(value.energyKcal, 1, HEALTH_LIMITS.workoutEnergyKcal)) return null;
    entry.energyKcal = value.energyKcal;
  }
  if (value.distanceMeters !== undefined) {
    if (!finiteIn(value.distanceMeters, 1, HEALTH_LIMITS.workoutDistanceMeters)) return null;
    entry.distanceMeters = value.distanceMeters;
  }
  return entry;
}

function parseWriteRequest(record: DynamicRecord): HealthWriteRequest | null {
  if (
    !Array.isArray(record.entries) ||
    record.entries.length === 0 ||
    record.entries.length > HEALTH_LIMITS.writeEntries
  )
    return null;
  const entries: HealthWriteEntry[] = [];
  for (const candidate of record.entries) {
    const entry = parseWriteEntry(candidate);
    if (!entry) return null;
    entries.push(entry);
  }
  return { action: "write", entries };
}

export function parseHealthRequest(value: unknown): UiBlockHealthRequest | null {
  if (!isDynamicRecord(value)) return null;
  if (value.action === "read") return parseReadRequest(value);
  if (value.action === "write") return parseWriteRequest(value);
  return null;
}

export function copyHealthRequest(request: UiBlockHealthRequest): UiBlockHealthRequest {
  if (request.action === "read") return { ...request, types: [...request.types] };
  return { action: "write", entries: request.entries.map((entry) => ({ ...entry })) };
}

export type HealthRange = [average: number, min: number, max: number];

export type HealthSleep = [asleep: number, inBed: number, awake: number, core: number, deep: number, rem: number];

export type HealthWorkout = [
  activity: HealthWorkoutActivity,
  start: string,
  minutes: number,
  energyKcal: number | null,
  distanceMeters: number | null,
];

export interface HealthReadAnswer {
  timeZone: string;
  buckets: string[];
  totals: Partial<Record<HealthTotalType | "mindfulMinutes", (number | null)[]>>;
  ranges: Partial<Record<HealthRangeType, (HealthRange | null)[]>>;
  latest: Partial<Record<HealthRangeType, [value: number, at: string]>>;
  sleep?: (HealthSleep | null)[];
  workouts?: HealthWorkout[];
  moreWorkouts?: boolean;
}

export const HEALTH_WRITE_RESULTS = ["saved", "denied", "failed"] as const;

export type HealthWriteResult = (typeof HEALTH_WRITE_RESULTS)[number];

export interface HealthWriteAnswer {
  results: HealthWriteResult[];
}

function readNumbers(value: unknown, length: number, min: number): number[] | null {
  if (!Array.isArray(value) || value.length !== length) return null;
  const numbers: number[] = [];
  for (const item of value) {
    if (!finiteIn(item, min, NUMBER_LIMIT)) return null;
    numbers.push(item);
  }
  return numbers;
}

function readBuckets(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > HEALTH_LIMITS.buckets) return null;
  const buckets: string[] = [];
  for (const bucket of value) {
    if (!isString(bucket) || !BUCKET_PATTERN.test(bucket)) return null;
    buckets.push(bucket);
  }
  return buckets;
}

function readSeries<T>(value: unknown, length: number, item: (entry: unknown) => T | null): (T | null)[] | null {
  if (!Array.isArray(value) || value.length !== length) return null;
  const series: (T | null)[] = [];
  for (const entry of value) {
    if (entry === null) {
      series.push(null);
      continue;
    }
    const read = item(entry);
    if (read === null) return null;
    series.push(read);
  }
  return series;
}

function readTotal(value: unknown): number | null {
  return finiteIn(value, 0, NUMBER_LIMIT) ? value : null;
}

function readRange(value: unknown): HealthRange | null {
  const numbers = readNumbers(value, 3, 0);
  return numbers ? [numbers[0] ?? 0, numbers[1] ?? 0, numbers[2] ?? 0] : null;
}

function readSleep(value: unknown): HealthSleep | null {
  const numbers = readNumbers(value, 6, 0);
  return numbers
    ? [numbers[0] ?? 0, numbers[1] ?? 0, numbers[2] ?? 0, numbers[3] ?? 0, numbers[4] ?? 0, numbers[5] ?? 0]
    : null;
}

function readOptionalNumber(value: unknown): number | null | undefined {
  if (value === null) return null;
  return finiteIn(value, 0, NUMBER_LIMIT) ? value : undefined;
}

function readWorkout(value: unknown): HealthWorkout | null {
  if (!isValueArray(value) || value.length !== 5) return null;
  const [activity, start, minutes, energy, distance] = value;
  const at = isoTime(start);
  const energyKcal = readOptionalNumber(energy);
  const distanceMeters = readOptionalNumber(distance);
  if (
    !isOneOf(HEALTH_WORKOUT_ACTIVITIES, activity) ||
    !at ||
    !finiteIn(minutes, 0, NUMBER_LIMIT) ||
    energyKcal === undefined ||
    distanceMeters === undefined
  )
    return null;
  return [activity, at, minutes, energyKcal, distanceMeters];
}

function readRecordOf<K extends string, V>(
  value: unknown,
  keys: readonly K[],
  item: (entry: unknown) => V | null,
): Partial<Record<K, V>> | null {
  if (value === undefined) return {};
  if (!isDynamicRecord(value)) return null;
  const result: Partial<Record<K, V>> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!isOneOf(keys, key)) return null;
    const read = item(entry);
    if (read === null) return null;
    result[key] = read;
  }
  return result;
}

export function parseHealthReadAnswer(value: unknown): HealthReadAnswer | null {
  if (!isDynamicRecord(value) || value.v !== 1) return null;
  const { timeZone } = value;
  if (!isString(timeZone) || timeZone.length === 0 || timeZone.length > HEALTH_LIMITS.timeZone) return null;
  const buckets = readBuckets(value.buckets);
  if (!buckets) return null;
  const length = buckets.length;
  const totals = readRecordOf(value.totals, [...HEALTH_TOTAL_TYPES, "mindfulMinutes"] as const, (entry) =>
    readSeries(entry, length, readTotal),
  );
  const ranges = readRecordOf(value.ranges, HEALTH_RANGE_TYPES, (entry) => readSeries(entry, length, readRange));
  const latest = readRecordOf(value.latest, HEALTH_RANGE_TYPES, (entry): [number, string] | null => {
    if (!Array.isArray(entry) || entry.length !== 2) return null;
    const at = isoTime(entry[1]);
    return finiteIn(entry[0], 0, NUMBER_LIMIT) && at ? [entry[0], at] : null;
  });
  if (!totals || !ranges || !latest) return null;
  const answer: HealthReadAnswer = { timeZone, buckets, totals, ranges, latest };
  if (value.sleep !== undefined) {
    const sleep = readSeries(value.sleep, length, readSleep);
    if (!sleep) return null;
    answer.sleep = sleep;
  }
  if (value.workouts !== undefined) {
    if (!Array.isArray(value.workouts) || value.workouts.length > HEALTH_LIMITS.workouts) return null;
    const workouts: HealthWorkout[] = [];
    for (const entry of value.workouts) {
      const workout = readWorkout(entry);
      if (!workout) return null;
      workouts.push(workout);
    }
    answer.workouts = workouts;
    if (value.moreWorkouts !== undefined) {
      if (typeof value.moreWorkouts !== "boolean") return null;
      answer.moreWorkouts = value.moreWorkouts;
    }
  }
  return answer;
}

export function encodeHealthReadAnswer(answer: HealthReadAnswer): string {
  return JSON.stringify({ v: 1, ...answer });
}

export function decodeHealthReadAnswer(text: string): HealthReadAnswer | null {
  if (text.length > HEALTH_LIMITS.answer) return null;
  try {
    return parseHealthReadAnswer(JSON.parse(text));
  } catch {
    return null;
  }
}

export function encodeHealthWriteAnswer(answer: HealthWriteAnswer): string {
  return JSON.stringify({ v: 1, results: answer.results });
}

export function decodeHealthWriteAnswer(text: string, entries: number): HealthWriteAnswer | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isDynamicRecord(value) || value.v !== 1 || !Array.isArray(value.results)) return null;
  if (value.results.length !== entries) return null;
  const results: HealthWriteResult[] = [];
  for (const result of value.results) {
    if (!isOneOf(HEALTH_WRITE_RESULTS, result)) return null;
    results.push(result);
  }
  return { results };
}
