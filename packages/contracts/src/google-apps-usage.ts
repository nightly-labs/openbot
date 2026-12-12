import { isDynamicRecord, isOneOf, isString } from "./runtime-values";

export const GOOGLE_APPS = ["gmail", "calendar", "drive"] as const;
export type GoogleApp = (typeof GOOGLE_APPS)[number];

export const GOOGLE_APP_NAMES: Readonly<Record<GoogleApp, string>> = {
  gmail: "Gmail",
  calendar: "Google Calendar",
  drive: "Google Drive",
};

export const GOOGLE_APPS_FREE_CALLS = 5_000;
export const GOOGLE_APPS_CALLS_PER_CREDIT = 50;
export const GOOGLE_APPS_SEARCH_CALLS = 10;
export const GOOGLE_APPS_BLOCK_CREDITS = 1;
export const GOOGLE_APPS_BULK_CREDITS = 5;
export const GOOGLE_APPS_LIMIT_MAX = 100_000;
export const GOOGLE_APPS_PREVIOUS_DEFAULT_LIMIT = 500;
export const GOOGLE_APPS_DEFAULT_LIMIT = 5_000;
export const GOOGLE_APPS_MODEL_ID = "google-apps";
export const GOOGLE_APPS_TIER_CHANGE_MONTH = "2027-04";

export const GOOGLE_APPS_CREDITS_PATH = "/v1/google-apps/credits";

export const GOOGLE_APPS_STOPS = ["limit", "credits"] as const;
export type GoogleAppsStop = (typeof GOOGLE_APPS_STOPS)[number];

export type GoogleAppCalls = Readonly<Record<GoogleApp, number>>;

export interface GoogleAppsUsage {
  month: string;
  resetsAt: number;
  freeCalls: number;
  callsPerCredit: number;
  calls: GoogleAppCalls;
  paidCredits: number;
  limitCredits: number | null;
  stopped: GoogleAppsStop | null;
}

export interface GoogleAppsLimitUpdate {
  limitCredits: number | null;
}

export interface GoogleAppsCreditsRequest {
  month: string;
  requestId: string;
  credits: number;
}

export interface GoogleAppsCredits {
  month: string;
  paidCredits: number;
  receipt: string | null;
}

export const GOOGLE_APPS_MONTH_PATTERN = /^[0-9]{4}-(0[1-9]|1[0-2])$/u;
export const GOOGLE_APPS_RECEIPT_MAX_LENGTH = 2_048;
const MONTH = GOOGLE_APPS_MONTH_PATTERN;
const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const MAX_CALLS = 1_000_000_000;
const DAY_MS = 86_400_000;
const PACE_ROUNDING = 10;

export const NO_GOOGLE_APP_CALLS: GoogleAppCalls = { gmail: 0, calendar: 0, drive: 0 };

export function googleAppsMonth(now: Date): string {
  return now.toISOString().slice(0, 7);
}

export function googleAppsMonthEnd(month: string): number {
  const [year, monthNumber] = month.split("-").map(Number);
  return Date.UTC(year ?? 1970, monthNumber ?? 1, 1);
}

export function googleAppsMonthStart(month: string): number {
  const [year, monthNumber] = month.split("-").map(Number);
  return Date.UTC(year ?? 1970, (monthNumber ?? 1) - 1, 1);
}

export interface GoogleAppsPace {
  monthStart: number;
  days: number;
  perDay: number;
  pacedCalls: number;
}

export function googleAppsPace(
  usage: Pick<GoogleAppsUsage, "month" | "resetsAt" | "calls">,
  now: number,
): GoogleAppsPace {
  const monthStart = googleAppsMonthStart(usage.month);
  const days = Math.max(1, Math.round((usage.resetsAt - monthStart) / DAY_MS));
  const elapsedDays = Math.min(days, Math.max(1, Math.ceil((now - monthStart) / DAY_MS)));
  const used = googleAppsCallTotal(usage.calls);
  const perDay = used / elapsedDays;
  const pacedCalls = Math.max(used, Math.round((perDay * days) / PACE_ROUNDING) * PACE_ROUNDING);
  return { monthStart, days, perDay, pacedCalls };
}

export function googleAppsTierChanged(month: string): boolean {
  return month >= GOOGLE_APPS_TIER_CHANGE_MONTH;
}

export function isGoogleAppsMonth(value: unknown): value is string {
  return isString(value) && MONTH.test(value);
}

export function isGoogleAppsRequestId(value: unknown): value is string {
  return isString(value) && REQUEST_ID.test(value);
}

export function isGoogleAppsLimit(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= GOOGLE_APPS_LIMIT_MAX;
}

function isCallCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= MAX_CALLS;
}

export function googleAppsCallTotal(calls: GoogleAppCalls): number {
  return GOOGLE_APPS.reduce((sum, app) => sum + calls[app], 0);
}

export function googleAppsAllowance(usage: Pick<GoogleAppsUsage, "freeCalls" | "callsPerCredit" | "paidCredits">) {
  return usage.freeCalls + usage.paidCredits * usage.callsPerCredit;
}

export function googleAppsLimitReached(usage: GoogleAppsUsage): boolean {
  if (usage.stopped === "limit") return true;
  if (usage.limitCredits === null || usage.paidCredits + GOOGLE_APPS_BLOCK_CREDITS <= usage.limitCredits) return false;
  return googleAppsAllowance(usage) - googleAppsCallTotal(usage.calls) < GOOGLE_APPS_SEARCH_CALLS;
}

function parseCalls(value: unknown): GoogleAppCalls | null {
  if (!isDynamicRecord(value)) return null;
  const { gmail, calendar, drive } = value;
  if (!isCallCount(gmail) || !isCallCount(calendar) || !isCallCount(drive)) return null;
  return { gmail, calendar, drive };
}

export function parseGoogleAppsUsage(value: unknown): GoogleAppsUsage | null {
  if (!isDynamicRecord(value) || !isGoogleAppsMonth(value.month)) return null;
  const calls = parseCalls(value.calls);
  if (!calls) return null;
  const { resetsAt, freeCalls, callsPerCredit, paidCredits, limitCredits, stopped } = value;
  if (typeof resetsAt !== "number" || !Number.isSafeInteger(resetsAt)) return null;
  if (!isCallCount(freeCalls) || !isCallCount(callsPerCredit) || callsPerCredit === 0) return null;
  if (!isCallCount(paidCredits)) return null;
  if (limitCredits !== null && !isGoogleAppsLimit(limitCredits)) return null;
  if (stopped !== null && !isOneOf(GOOGLE_APPS_STOPS, stopped)) return null;
  return { month: value.month, resetsAt, freeCalls, callsPerCredit, calls, paidCredits, limitCredits, stopped };
}

export function decodeGoogleAppsUsage(value: unknown): GoogleAppsUsage {
  const usage = parseGoogleAppsUsage(value);
  if (!usage) throw new Error("Invalid Google apps usage.");
  return usage;
}

export function parseGoogleAppsLimitUpdate(value: unknown): GoogleAppsLimitUpdate | null {
  if (!isDynamicRecord(value)) return null;
  const { limitCredits } = value;
  if (limitCredits !== null && !isGoogleAppsLimit(limitCredits)) return null;
  return { limitCredits };
}

export function isGoogleAppsBlock(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= GOOGLE_APPS_BLOCK_CREDITS &&
    value <= GOOGLE_APPS_BULK_CREDITS
  );
}

export function parseGoogleAppsCreditsRequest(value: unknown): GoogleAppsCreditsRequest | null {
  if (!isDynamicRecord(value) || !isGoogleAppsMonth(value.month) || !isGoogleAppsRequestId(value.requestId))
    return null;
  const credits = value.credits ?? GOOGLE_APPS_BLOCK_CREDITS;
  if (!isGoogleAppsBlock(credits)) return null;
  return { month: value.month, requestId: value.requestId, credits };
}

export function isGoogleAppsReceipt(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= GOOGLE_APPS_RECEIPT_MAX_LENGTH;
}

export function parseGoogleAppsCredits(value: unknown): GoogleAppsCredits | null {
  if (!isDynamicRecord(value) || !isGoogleAppsMonth(value.month) || !isCallCount(value.paidCredits)) return null;
  const receipt = value.receipt ?? null;
  if (receipt !== null && !isGoogleAppsReceipt(receipt)) return null;
  return { month: value.month, paidCredits: value.paidCredits, receipt };
}

export function decodeGoogleAppsCredits(value: unknown): GoogleAppsCredits {
  const credits = parseGoogleAppsCredits(value);
  if (!credits) throw new Error("Invalid Google apps credits.");
  return credits;
}

export function googleAppsJobPrefix(serverId: string, month: string): string {
  return `${GOOGLE_APPS_MODEL_ID}:${serverId}:${month}:`;
}
