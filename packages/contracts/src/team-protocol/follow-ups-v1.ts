import {
  defaultFollowUpPreferences,
  FOLLOW_UP_TOPICS,
  type FollowUpPreferences,
  type FollowUpTopic,
  isFollowUpPreferences,
  isFollowUpZone,
} from "../follow-up-preferences";
import { integerInRange, isBoundedString, isIdentifier, isNullableBoundedString } from "../ipc-bounded-values";
import { isBoolean, isDynamicRecord, isOneOf } from "../runtime-values";
import {
  adminRoute,
  boolean,
  count,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
  variant,
} from "./admin-wire";

export const FOLLOW_UPS_CAPABILITY = "follow-ups-v1";
export const FOLLOW_UP_ROUTES = {
  status: "/v1/follow-ups/status",
  server: "/v1/follow-ups/server",
  list: "/v1/follow-ups/list",
  change: "/v1/follow-ups/change",
} as const;

export { FOLLOW_UP_TOPICS, type FollowUpTopic } from "../follow-up-preferences";
export const FOLLOW_UP_LIMITS = {
  agents: 100,
  items: 80,
  pending: 60,
  watches: 5,
  focus: 400,
  title: 140,
  reason: 360,
  evidence: 240,
  draft: 1200,
  dailyReviews: 12,
} as const;

export interface FollowUpSettings extends Omit<FollowUpPreferences, "revision"> {
  agentIds: string[] | null;
  focus: string;
  mailboxId: string | null;
  mailAgentId: string | null;
  github: boolean;
}

export function defaultFollowUpSettings(timezone: string): FollowUpSettings {
  const { revision: _revision, ...preferences } = defaultFollowUpPreferences(timezone);
  return {
    ...preferences,
    agentIds: null,
    focus: "",
    mailboxId: null,
    mailAgentId: null,
    github: false,
  };
}

const STATES = ["open", "done", "dismissed"] as const;
const SOURCES = ["chat", "email", "github"] as const;
export const FOLLOW_UP_ISSUES = ["provider", "budget", "mail", "github", "capacity"] as const;
export type FollowUpIssue = (typeof FOLLOW_UP_ISSUES)[number];

export interface FollowUpItem {
  id: string;
  agentId: string;
  topic: FollowUpTopic;
  source: (typeof SOURCES)[number];
  messageId: string | null;
  title: string;
  reason: string;
  evidence: string;
  draft: string | null;
  dueAt: string | null;
  snoozedUntil: string | null;
  resumedAt?: string;
  state: (typeof STATES)[number];
  pinned: boolean;
  updatedAt: string;
  sourceAt: string;
  previous?: { messageId: string; evidence: string; sourceAt: string };
}

export interface FollowUpMailbox {
  id: string;
  address: string;
}

export interface FollowUpWatch {
  repo: string;
  number: number;
  nextCheck: string;
}

export interface FollowUpPullLink {
  repo: string;
  number: number;
}

export interface FollowUpSnapshot {
  preferences: FollowUpPreferences | null;
  included: boolean;
  agents: { id: string; name: string }[];
  settings: FollowUpSettings;
  revision: number;
  items: FollowUpItem[];
  today: string[];
  reviewing: boolean;
  pending: number;
  watches: FollowUpWatch[];
  unwatched: FollowUpPullLink[];
  lastCheckedAt: string | null;
  nextCheckAt: string | null;
  reviewsToday: number;
  issue: FollowUpIssue | null;
  mailboxes: FollowUpMailbox[];
  githubAvailable: boolean;
}

const ACTIONS = ["done", "dismiss", "reopen", "pin", "unpin", "unsnooze"] as const;

export type FollowUpChange =
  | { kind: "settings"; settings: FollowUpSettings; revision: number; recent: boolean }
  | { kind: "review" }
  | { kind: "unwatch"; repo: string; number: number }
  | { kind: "watch"; repo: string; number: number }
  | { kind: "item"; id: string; action: (typeof ACTIONS)[number] }
  | { kind: "snooze"; id: string; until: string }
  | { kind: "undo"; id: string; updatedAt: string }
  | { kind: "edit"; id: string; title: string; dueAt: string | null; updatedAt: string }
  | { kind: "forget"; revision: number };

export interface FollowUpStatus {
  ready: boolean;
}

export interface FollowUpInclusion {
  revision: number;
  included: boolean;
}

export interface FollowUpServerStatus extends FollowUpInclusion {
  preferences: FollowUpPreferences | null;
}

export function isFollowUpInclusion(value: unknown): value is FollowUpInclusion {
  return (
    isDynamicRecord(value) &&
    Object.keys(value).length === 2 &&
    integerInRange(value.revision, 0, Number.MAX_SAFE_INTEGER) &&
    isBoolean(value.included)
  );
}

export function isFollowUpServerStatus(value: unknown): value is FollowUpServerStatus {
  return (
    isDynamicRecord(value) &&
    Object.keys(value).length === 3 &&
    integerInRange(value.revision, 0, Number.MAX_SAFE_INTEGER) &&
    isBoolean(value.included) &&
    (value.preferences === null || isFollowUpPreferences(value.preferences))
  );
}

export function isFollowUpStatus(value: unknown): value is FollowUpStatus {
  return isDynamicRecord(value) && Object.keys(value).length === 1 && isBoolean(value.ready);
}

export interface FollowUpsEvent {
  type: "follow-ups-changed";
  ready: boolean;
  alert: boolean;
}

const limits = FOLLOW_UP_LIMITS;
function date(value: unknown): value is string {
  return isBoundedString(value, 24) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}

export function isFollowUpDay(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) &&
    value < "9999" &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}

function deadline(value: unknown): boolean {
  return value === null || isFollowUpDay(value) || (date(value) && value >= "1000" && value < "9999");
}

function unique<T>(values: unknown, limit: number, valid: (entry: unknown) => entry is T): values is T[] {
  return (
    Array.isArray(values) && values.length <= limit && values.every(valid) && new Set(values).size === values.length
  );
}

export function isFollowUpSettings(value: unknown): value is FollowUpSettings {
  return (
    isDynamicRecord(value) &&
    Object.keys(value).length === 11 &&
    isBoolean(value.enabled) &&
    (value.agentIds === null || unique(value.agentIds, limits.agents, isIdentifier)) &&
    unique(value.topics, FOLLOW_UP_TOPICS.length, (entry) => isOneOf(FOLLOW_UP_TOPICS, entry)) &&
    isBoundedString(value.focus, limits.focus) &&
    isFollowUpZone(value.timezone) &&
    integerInRange(value.startHour, 0, 23) &&
    integerInRange(value.endHour, 1, 24) &&
    value.startHour < value.endHour &&
    isBoolean(value.alerts) &&
    (value.mailboxId === null
      ? value.mailAgentId === null
      : isIdentifier(value.mailboxId) &&
        isIdentifier(value.mailAgentId) &&
        (value.agentIds === null || value.agentIds.includes(value.mailAgentId))) &&
    isBoolean(value.github) &&
    (!value.enabled || (value.agentIds?.length !== 0 && value.topics.length > 0))
  );
}

export function isFollowUpChange(value: unknown): value is FollowUpChange {
  if (!isDynamicRecord(value)) return false;
  switch (value.kind) {
    case "settings":
      return (
        isFollowUpSettings(value.settings) &&
        integerInRange(value.revision, 0, Number.MAX_SAFE_INTEGER) &&
        isBoolean(value.recent)
      );
    case "unwatch":
    case "watch":
      return isBoundedString(value.repo, 140) && integerInRange(value.number, 1, 999999999);
    case "review":
      return true;
    case "item":
      return isIdentifier(value.id) && isOneOf(ACTIONS, value.action);
    case "snooze":
      return isIdentifier(value.id) && date(value.until) && value.until < "9999";
    case "undo":
      return isIdentifier(value.id) && date(value.updatedAt);
    case "edit":
      return (
        isIdentifier(value.id) &&
        isBoundedString(value.title, limits.title) &&
        !!value.title.trim() &&
        deadline(value.dueAt) &&
        date(value.updatedAt)
      );
    case "forget":
      return integerInRange(value.revision, 0, Number.MAX_SAFE_INTEGER);
    default:
      return false;
  }
}

export function isFollowUpItem(value: unknown): value is FollowUpItem {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.id) &&
    isIdentifier(value.agentId) &&
    isOneOf(FOLLOW_UP_TOPICS, value.topic) &&
    isOneOf(SOURCES, value.source) &&
    (value.messageId === null || isIdentifier(value.messageId)) &&
    isBoundedString(value.title, limits.title) &&
    isBoundedString(value.reason, limits.reason) &&
    isBoundedString(value.evidence, limits.evidence) &&
    isNullableBoundedString(value.draft, limits.draft) &&
    deadline(value.dueAt) &&
    (value.snoozedUntil === null || date(value.snoozedUntil)) &&
    (value.resumedAt === undefined || date(value.resumedAt)) &&
    isOneOf(STATES, value.state) &&
    isBoolean(value.pinned) &&
    date(value.updatedAt) &&
    date(value.sourceAt) &&
    (value.previous === undefined ||
      (value.source === "chat" &&
        value.messageId !== null &&
        isDynamicRecord(value.previous) &&
        value.previous.messageId !== value.messageId &&
        Object.keys(value.previous).length === 3 &&
        isIdentifier(value.previous.messageId) &&
        isBoundedString(value.previous.evidence, limits.evidence) &&
        date(value.previous.sourceAt) &&
        value.previous.sourceAt < value.sourceAt))
  );
}

export function isFollowUpSnapshot(value: unknown): value is FollowUpSnapshot {
  return (
    isDynamicRecord(value) &&
    isFollowUpSettings(value.settings) &&
    isBoolean(value.included) &&
    (value.preferences === null || isFollowUpPreferences(value.preferences)) &&
    Array.isArray(value.agents) &&
    value.agents.length <= 500 &&
    value.agents.every(
      (agent) => isDynamicRecord(agent) && isIdentifier(agent.id) && isBoundedString(agent.name, 256),
    ) &&
    integerInRange(value.revision, 0, Number.MAX_SAFE_INTEGER) &&
    Array.isArray(value.items) &&
    value.items.length <= limits.items &&
    value.items.every(isFollowUpItem) &&
    integerInRange(value.pending, 0, limits.pending) &&
    Array.isArray(value.watches) &&
    value.watches.length <= limits.watches &&
    value.watches.every(
      (watch) =>
        isDynamicRecord(watch) &&
        isBoundedString(watch.repo, 140) &&
        integerInRange(watch.number, 1, 999999999) &&
        date(watch.nextCheck),
    ) &&
    Array.isArray(value.unwatched) &&
    value.unwatched.length <= limits.watches &&
    value.unwatched.every(
      (link) => isDynamicRecord(link) && isBoundedString(link.repo, 140) && integerInRange(link.number, 1, 999999999),
    ) &&
    unique(value.today, 3, isIdentifier) &&
    isBoolean(value.reviewing) &&
    (value.lastCheckedAt === null || date(value.lastCheckedAt)) &&
    (value.nextCheckAt === null || date(value.nextCheckAt)) &&
    integerInRange(value.reviewsToday, 0, limits.dailyReviews) &&
    (value.issue === null || isOneOf(FOLLOW_UP_ISSUES, value.issue)) &&
    isBoolean(value.githubAvailable) &&
    Array.isArray(value.mailboxes) &&
    value.mailboxes.length <= 10 &&
    value.mailboxes.every(
      (mailbox) => isDynamicRecord(mailbox) && isIdentifier(mailbox.id) && isBoundedString(mailbox.address, 320),
    )
  );
}

export function decodeFollowUpsResponse(value: unknown): FollowUpSnapshot {
  if (!isFollowUpSnapshot(value)) throw new Error("Invalid follow-ups.");
  return value;
}

export function followUpsEvent(value: unknown): FollowUpsEvent | null {
  if (!isDynamicRecord(value) || value.type !== "follow-ups-changed") return null;
  if (!isBoolean(value.ready) || !isBoolean(value.alert)) throw new Error("Invalid follow-up event.");
  return { type: "follow-ups-changed", ready: value.ready, alert: value.alert };
}

function inclusion(value: unknown) {
  if (!isFollowUpInclusion(value)) throw new Error("Invalid follow-up server selection.");
  return { ...value };
}

function personal(value: unknown) {
  if (!isFollowUpPreferences(value)) throw new Error("Invalid personal follow-up preferences.");
  return { ...value };
}
function zone(value: unknown) {
  if (!isFollowUpZone(value)) throw new Error("Invalid follow-up time zone.");
  return value;
}
const settings = fields({
  enabled: boolean,
  agentIds: nullable(list(identifier, limits.agents)),
  topics: list(oneOf(...FOLLOW_UP_TOPICS), FOLLOW_UP_TOPICS.length),
  focus: string(limits.focus),
  timezone: zone,
  startHour: count,
  endHour: count,
  alerts: boolean,
  mailboxId: nullable(identifier),
  mailAgentId: nullable(identifier),
  github: boolean,
});
const instant = string(24);
const item = fields(
  {
    id: identifier,
    agentId: identifier,
    topic: oneOf(...FOLLOW_UP_TOPICS),
    source: oneOf(...SOURCES),
    messageId: nullable(identifier),
    title: string(limits.title),
    reason: string(limits.reason),
    evidence: string(limits.evidence),
    draft: nullable(string(limits.draft)),
    dueAt: nullable(instant),
    snoozedUntil: nullable(instant),
    state: oneOf(...STATES),
    pinned: boolean,
    updatedAt: instant,
    sourceAt: instant,
  },
  {
    resumedAt: instant,
    previous: fields({ messageId: identifier, evidence: string(limits.evidence), sourceAt: instant }),
  },
);
const snapshot = fields({
  preferences: nullable(personal),
  included: boolean,
  agents: list(fields({ id: identifier, name: string(256) }), 500),
  settings,
  revision: count,
  items: list(item, limits.items),
  today: list(identifier, 3),
  reviewing: boolean,
  pending: count,
  watches: list(fields({ repo: string(140), number: count, nextCheck: instant }), 5),
  unwatched: list(fields({ repo: string(140), number: count }), 5),
  lastCheckedAt: nullable(instant),
  nextCheckAt: nullable(instant),
  reviewsToday: count,
  issue: nullable(oneOf(...FOLLOW_UP_ISSUES)),
  githubAvailable: boolean,
  mailboxes: list(fields({ id: identifier, address: string(320) }), 10),
});
const change = variant({
  settings: fields({ kind: oneOf("settings"), settings, revision: count, recent: boolean }),
  review: fields({ kind: oneOf("review") }),
  unwatch: fields({ kind: oneOf("unwatch"), repo: string(140), number: count }),
  watch: fields({ kind: oneOf("watch"), repo: string(140), number: count }),
  item: fields({ kind: oneOf("item"), id: identifier, action: oneOf(...ACTIONS) }),
  snooze: fields({ kind: oneOf("snooze"), id: identifier, until: instant }),
  undo: fields({ kind: oneOf("undo"), id: identifier, updatedAt: instant }),
  edit: fields({
    kind: oneOf("edit"),
    id: identifier,
    title: string(limits.title),
    dueAt: nullable(instant),
    updatedAt: instant,
  }),
  forget: fields({ kind: oneOf("forget"), revision: count }),
});

export const FOLLOW_UP_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [FOLLOW_UP_ROUTES.status, adminRoute(fields({ preferences: nullable(personal) }), fields({ ready: boolean }))],
  [
    FOLLOW_UP_ROUTES.server,
    adminRoute(
      fields({ change: nullable(inclusion) }),
      fields({ revision: count, included: boolean, preferences: nullable(personal) }),
    ),
  ],
  [FOLLOW_UP_ROUTES.list, adminRoute(empty, snapshot)],
  [FOLLOW_UP_ROUTES.change, adminRoute(change, snapshot)],
]);
