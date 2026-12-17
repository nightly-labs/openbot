import { isIdentifier } from "./ipc-bounded-values";
import { isDynamicRecord } from "./runtime-values";

export const NOTIFICATION_KINDS = [
  "input",
  "approval",
  "sign-in",
  "browser",
  "reply",
  "failed",
  "workflow",
  "channel",
  "thread",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const NEEDS_ME_NOTIFICATION_KINDS: readonly NotificationKind[] = ["input", "approval", "sign-in", "browser"];
export const MUTE_EXEMPT_NOTIFICATION_KINDS: readonly NotificationKind[] = ["input", "approval"];

export const NOTIFICATION_DEVICES = ["computer", "phone"] as const;
export type NotificationDevice = (typeof NOTIFICATION_DEVICES)[number];
export type NotificationDevices = Record<NotificationDevice, boolean>;

export const NOTIFICATION_RULE_LEVELS = ["default", "all", "needs-me", "nothing", "custom"] as const;
export type NotificationRuleLevel = (typeof NOTIFICATION_RULE_LEVELS)[number];

export const NOTIFICATION_SCOPES = ["server", "agent", "channel"] as const;
export type NotificationScope = (typeof NOTIFICATION_SCOPES)[number];

export const NOTIFICATION_SERVER_SCOPE_ID = "server";

export const NOTIFICATION_AWAY_SECONDS = [30, 60, 120, 300, 600] as const;
export const DEFAULT_NOTIFICATION_AWAY_SECONDS = 30;
export const NOTIFICATION_EXCEPTION_LIMIT = 1000;
const AGENT_ID_LIMIT = 1000;

export interface NotificationMute {
  until: number | null;
}

export interface NotificationException {
  scope: NotificationScope;
  id: string;
  level: NotificationRuleLevel;
  kinds: NotificationKind[];
  devices: NotificationDevices;
  mute: NotificationMute | null;
}

export interface NotificationDefaults {
  kinds: NotificationKind[];
  phoneOnlyWhenAway: boolean;
  awayAfterSeconds: number;
  updatedAt: number;
  onlyMyAgents?: boolean;
}

export interface NotificationRules {
  saved: boolean;
  defaults: NotificationDefaults;
  exceptions: NotificationException[];
  otherMembersAgentIds?: string[];
}

export interface SetNotificationDefaultsInput {
  defaults: NotificationDefaults;
}

export interface SetNotificationExceptionInput {
  exception: NotificationException;
}

export interface RemoveNotificationExceptionInput {
  scope: NotificationScope;
  id: string;
}

export const ALL_NOTIFICATION_DEVICES: NotificationDevices = { computer: true, phone: true };

export function isNotificationKind(value: unknown): value is NotificationKind {
  return typeof value === "string" && NOTIFICATION_KINDS.some((kind) => kind === value);
}

export function knownNotificationKinds(value: unknown): NotificationKind[] | null {
  if (!Array.isArray(value) || value.length > 64) return null;
  return NOTIFICATION_KINDS.filter((kind) => value.includes(kind));
}

function isRuleLevel(value: unknown): value is NotificationRuleLevel {
  return typeof value === "string" && NOTIFICATION_RULE_LEVELS.some((level) => level === value);
}

function isScope(value: unknown): value is NotificationScope {
  return typeof value === "string" && NOTIFICATION_SCOPES.some((scope) => scope === value);
}

function decodeDevices(value: unknown): NotificationDevices | null {
  if (!isDynamicRecord(value)) return null;
  const computer = value.computer;
  const phone = value.phone;
  if (typeof computer !== "boolean" || typeof phone !== "boolean") return null;
  return { computer, phone };
}

function decodeMute(value: unknown): NotificationMute | null | undefined {
  if (value === null) return null;
  if (!isDynamicRecord(value)) return undefined;
  const until = value.until;
  if (until === null) return { until: null };
  return typeof until === "number" && Number.isSafeInteger(until) && until > 0 ? { until } : undefined;
}

function isAwaySeconds(value: unknown): value is number {
  return typeof value === "number" && NOTIFICATION_AWAY_SECONDS.some((seconds) => seconds === value);
}

export function decodeNotificationException(value: unknown): NotificationException | null {
  if (!isDynamicRecord(value)) return null;
  const scope = value.scope;
  const id = value.id;
  const level = value.level;
  if (!isScope(scope) || !isRuleLevel(level)) return null;
  if (scope === "server" ? id !== NOTIFICATION_SERVER_SCOPE_ID : !isIdentifier(id)) return null;
  const kinds = knownNotificationKinds(value.kinds);
  const devices = decodeDevices(value.devices);
  const mute = decodeMute(value.mute);
  if (!kinds || !devices || mute === undefined || typeof id !== "string") return null;
  return { scope, id, level, kinds, devices, mute };
}

export function decodeNotificationDefaults(value: unknown): NotificationDefaults | null {
  if (!isDynamicRecord(value)) return null;
  const kinds = knownNotificationKinds(value.kinds);
  const phoneOnlyWhenAway = value.phoneOnlyWhenAway;
  const awayAfterSeconds = value.awayAfterSeconds;
  const updatedAt = value.updatedAt;
  const onlyMyAgents = value.onlyMyAgents;
  if (
    !kinds ||
    typeof phoneOnlyWhenAway !== "boolean" ||
    !isAwaySeconds(awayAfterSeconds) ||
    typeof updatedAt !== "number" ||
    !Number.isSafeInteger(updatedAt) ||
    updatedAt < 0 ||
    (onlyMyAgents !== undefined && typeof onlyMyAgents !== "boolean")
  )
    return null;
  return { kinds, phoneOnlyWhenAway, awayAfterSeconds, updatedAt, ...(onlyMyAgents ? { onlyMyAgents } : {}) };
}

export function isNotificationRules(value: unknown): value is NotificationRules {
  if (!isDynamicRecord(value) || typeof value.saved !== "boolean" || !decodeNotificationDefaults(value.defaults))
    return false;
  const exceptions = value.exceptions;
  if (!Array.isArray(exceptions) || exceptions.length > NOTIFICATION_EXCEPTION_LIMIT) return false;
  const others = value.otherMembersAgentIds;
  if (others !== undefined && !(Array.isArray(others) && others.length <= AGENT_ID_LIMIT && others.every(isIdentifier)))
    return false;
  const keys = new Set<string>();
  for (const entry of exceptions) {
    const exception = decodeNotificationException(entry);
    if (!exception) return false;
    keys.add(notificationScopeKey(exception));
  }
  return keys.size === exceptions.length;
}

export function notificationScopeKey(scope: Pick<NotificationException, "scope" | "id">): string {
  return `${scope.scope}:${scope.id}`;
}

export function parseSetNotificationDefaultsInput(value: unknown): SetNotificationDefaultsInput {
  const defaults =
    isDynamicRecord(value) && Object.keys(value).length === 1 ? decodeNotificationDefaults(value.defaults) : null;
  if (!defaults) throw new Error("Invalid notification defaults request.");
  return { defaults };
}

export function parseSetNotificationExceptionInput(value: unknown): SetNotificationExceptionInput {
  const exception =
    isDynamicRecord(value) && Object.keys(value).length === 1 ? decodeNotificationException(value.exception) : null;
  if (!exception) throw new Error("Invalid notification exception request.");
  return { exception };
}

export function parseRemoveNotificationExceptionInput(value: unknown): RemoveNotificationExceptionInput {
  if (
    !isDynamicRecord(value) ||
    Object.keys(value).some((key) => key !== "scope" && key !== "id") ||
    !isScope(value.scope) ||
    (value.scope === "server" ? value.id !== NOTIFICATION_SERVER_SCOPE_ID : !isIdentifier(value.id)) ||
    typeof value.id !== "string"
  )
    throw new Error("Invalid notification exception request.");
  return { scope: value.scope, id: value.id };
}
