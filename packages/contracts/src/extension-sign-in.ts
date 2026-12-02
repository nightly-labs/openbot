import { isDynamicRecord, isNumber, isOneOf, isString } from "./runtime-values";

export const EXTENSION_SIGN_IN_START_PATH = "/v1/extension-sign-in/start";
export const EXTENSION_SIGN_IN_REQUESTS_PATH = "/v1/extension-sign-in/requests/";
export const EXTENSION_SIGN_IN_POLL_PATH = "/v1/extension-sign-in/poll";
export const EXTENSION_SIGN_IN_SNOOZE_PATH = "/v1/extension-sign-in/snooze";
export const EXTENSION_SIGN_IN_BROWSER_PATH = "extension-sign-in";

export const EXTENSION_SIGN_IN_TTL_MS = 5 * 60_000;
export const EXTENSION_SIGN_IN_POLL_INTERVAL_MS = 2_000;
export const EXTENSION_SIGN_IN_SNOOZED_FOREVER = 253_402_300_799_000;

export const EXTENSION_SIGN_IN_PLATFORMS = ["macos", "windows", "linux", "chromeos", "unknown"] as const;
export const EXTENSION_SIGN_IN_SNOOZES = ["1h", "8h", "24h", "off"] as const;
const EXTENSION_SIGN_IN_POLL_STATUSES = ["pending", "approved", "denied", "blocked", "expired"] as const;
const EXTENSION_SIGN_IN_ANSWER_STATUSES = ["approved", "blocked"] as const;
const REQUEST_ID_PATTERN = /^[0-9a-f-]{36}$/u;
const NUMBER_CHOICES = 3;

export type ExtensionSignInPlatform = (typeof EXTENSION_SIGN_IN_PLATFORMS)[number];
export type ExtensionSignInSnooze = (typeof EXTENSION_SIGN_IN_SNOOZES)[number];
export type ExtensionSignInPollStatus = (typeof EXTENSION_SIGN_IN_POLL_STATUSES)[number];
export type ExtensionSignInAnswerStatus = (typeof EXTENSION_SIGN_IN_ANSWER_STATUSES)[number];

export const EXTENSION_SIGN_IN_PLATFORM_NAMES: Readonly<Record<ExtensionSignInPlatform, string | null>> = {
  macos: "macOS",
  windows: "Windows",
  linux: "Linux",
  chromeos: "ChromeOS",
  unknown: null,
};

export const EXTENSION_SIGN_IN_SNOOZE_MS: Readonly<Record<Exclude<ExtensionSignInSnooze, "off">, number>> = {
  "1h": 60 * 60_000,
  "8h": 8 * 60 * 60_000,
  "24h": 24 * 60 * 60_000,
};

export interface ExtensionSignInStart {
  readonly pollToken: string;
  readonly number: number;
  readonly expiresAt: number;
  readonly pollIntervalMs: number;
}

export type ExtensionSignInPoll =
  | { readonly status: Exclude<ExtensionSignInPollStatus, "approved"> }
  | { readonly status: "approved"; readonly code: string };

export interface ExtensionSignInRequest {
  readonly id: string;
  readonly choices: readonly number[];
  readonly platform: ExtensionSignInPlatform;
  readonly createdAt: number;
  readonly expiresAt: number;
}

export interface ExtensionSignInRequests {
  readonly requests: readonly ExtensionSignInRequest[];
  readonly snoozedUntil: number | null;
}

export interface ExtensionSignInAnswer {
  readonly status: ExtensionSignInAnswerStatus;
}

export interface ExtensionSignInDenial {
  readonly snoozedUntil: number | null;
}

export interface ExtensionSignInAnswerInput {
  readonly id: string;
  readonly number: number;
}

export interface ExtensionSignInDenyInput {
  readonly id: string;
  readonly snooze: ExtensionSignInSnooze | null;
}

function isTimestamp(value: unknown): value is number {
  return isNumber(value) && Number.isSafeInteger(value) && value >= 0;
}

export function isExtensionSignInChoice(value: unknown): value is number {
  return isNumber(value) && Number.isSafeInteger(value) && value >= 10 && value <= 99;
}

function snoozedUntil(value: unknown): number | null {
  return isTimestamp(value) ? value : null;
}

export function isExtensionSignInRequestId(value: unknown): value is string {
  return isString(value) && REQUEST_ID_PATTERN.test(value);
}

export function decodeExtensionSignInStart(value: unknown): ExtensionSignInStart {
  if (
    !isDynamicRecord(value) ||
    !isString(value.pollToken) ||
    !isExtensionSignInChoice(value.number) ||
    !isTimestamp(value.expiresAt) ||
    !isTimestamp(value.pollIntervalMs)
  ) {
    throw new Error("The account service returned an invalid sign-in request.");
  }
  return {
    pollToken: value.pollToken,
    number: value.number,
    expiresAt: value.expiresAt,
    pollIntervalMs: value.pollIntervalMs,
  };
}

export function decodeExtensionSignInPoll(value: unknown): ExtensionSignInPoll {
  if (!isDynamicRecord(value) || !isOneOf(EXTENSION_SIGN_IN_POLL_STATUSES, value.status)) {
    throw new Error("The account service returned an invalid sign-in status.");
  }
  if (value.status !== "approved") return { status: value.status };
  if (!isString(value.code)) throw new Error("The account service returned an invalid sign-in status.");
  return { status: "approved", code: value.code };
}

function decodeRequest(value: unknown): ExtensionSignInRequest | null {
  if (!isDynamicRecord(value) || !isExtensionSignInRequestId(value.id)) return null;
  if (
    !Array.isArray(value.choices) ||
    value.choices.length !== NUMBER_CHOICES ||
    !value.choices.every(isExtensionSignInChoice)
  ) {
    return null;
  }
  if (!isTimestamp(value.createdAt) || !isTimestamp(value.expiresAt)) return null;
  return {
    id: value.id,
    choices: value.choices,
    platform: isOneOf(EXTENSION_SIGN_IN_PLATFORMS, value.platform) ? value.platform : "unknown",
    createdAt: value.createdAt,
    expiresAt: value.expiresAt,
  };
}

export function decodeExtensionSignInRequests(value: unknown): ExtensionSignInRequests {
  if (!isDynamicRecord(value) || !Array.isArray(value.requests)) {
    throw new Error("The account service returned invalid sign-in requests.");
  }
  return {
    requests: value.requests.map(decodeRequest).filter((request) => request !== null),
    snoozedUntil: snoozedUntil(value.snoozedUntil),
  };
}

export function decodeExtensionSignInAnswer(value: unknown): ExtensionSignInAnswer {
  if (!isDynamicRecord(value) || !isOneOf(EXTENSION_SIGN_IN_ANSWER_STATUSES, value.status)) {
    throw new Error("The account service returned an invalid answer.");
  }
  return { status: value.status };
}

export function decodeExtensionSignInDenial(value: unknown): ExtensionSignInDenial {
  if (!isDynamicRecord(value)) throw new Error("The account service returned an invalid answer.");
  return { snoozedUntil: snoozedUntil(value.snoozedUntil) };
}

export function extensionSignInRequestPath(id: string, action: "answer" | "deny"): string {
  return `${EXTENSION_SIGN_IN_REQUESTS_PATH}${encodeURIComponent(id)}/${action}`;
}

export function isExtensionSignInSnoozedForever(snoozedUntil: number | null): boolean {
  return snoozedUntil !== null && snoozedUntil >= EXTENSION_SIGN_IN_SNOOZED_FOREVER;
}
