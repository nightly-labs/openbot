import { integerInRange, isIdentifier } from "../ipc-bounded-values";
import { isBoolean, isDynamicRecord, isOneOf } from "../runtime-values";
import {
  type AdminDecoder,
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

export const ASSISTANCE_CAPABILITY = "proactive-assistance-v1";
export const ASSISTANCE_ROUTES = {
  list: "/v1/proactive-assistance/list",
  change: "/v1/proactive-assistance/change",
} as const;
export const CONTACT_FREQUENCIES = ["quiet", "normal", "active"] as const;
export const OFFER_KINDS = ["conflict", "unblocked", "nextStep"] as const;
export const ASSISTANCE_ISSUES = [
  "paused",
  "access",
  "provider",
  "capacity",
  "pricing",
  "limit",
  "usage",
  "mail",
  "reserve",
  "model",
] as const;
const ACTIONS = ["accept", "later", "resume", "dismiss", "stop"] as const;
export type OfferKind = (typeof OFFER_KINDS)[number];
export type ContactFrequency = (typeof CONTACT_FREQUENCIES)[number];
export type AssistanceIssue = (typeof ASSISTANCE_ISSUES)[number];

export interface AssistanceSettings {
  agentId: string | null;
  selection: string | null;
  frequency: ContactFrequency;
  contact: boolean;
  allowUnpriced: boolean;
  dailyLimitCents: number | null;
  reservePercent: number;
}

export function defaultAssistanceSettings(): AssistanceSettings {
  return {
    agentId: null,
    selection: null,
    frequency: "normal",
    contact: false,
    allowUnpriced: false,
    dailyLimitCents: null,
    reservePercent: 0,
  };
}

export interface AssistanceOffer {
  id: string;
  kind: OfferKind;
  version: number;
  message: string;
  draft: string;
  expiresAt: string;
  laterUntil: string | null;
  sources: { messageId: string | null; evidence: string; at: string }[];
}

export interface AssistanceChoice {
  agentId: string;
  selection: string;
  provider: string;
  model: string;
  priced: boolean;
  remainingPercent: number | null;
}

export function reserveBlocksReview(remainingPercent: number | null, reservePercent: number) {
  return remainingPercent === null ? reservePercent > 0 : remainingPercent <= reservePercent;
}

export interface AssistanceSnapshot {
  revision: number;
  settings: AssistanceSettings;
  choices: AssistanceChoice[];
  routines: { id: string; name: string; expression: string | null; nextRunAt: string; timezone: string }[];
  offers: AssistanceOffer[];
  stopped: OfferKind[];
  ratings: { kind: OfferKind; accepted: boolean }[];
  quiet: { kind: OfferKind; until: string }[];
  lastCheckedAt: string | null;
  nextCheckAt: string | null;
  pending: number;
  issue: AssistanceIssue | null;
  usage: {
    reviews: number;
    investigations: number;
    tokens: number;
    unknown: number;
    costMicros: number;
    reservedMicros: number;
    resetAt: string;
  };
  account: {
    revision: number;
    dailyLimitCents: number | null;
    costMicros: number;
    reservedMicros: number;
    unknown: number;
  } | null;
}

export type AssistanceChange =
  | { kind: "settings"; revision: number; settings: AssistanceSettings }
  | { kind: "account"; revision: number; accountRevision: number; dailyLimitCents: number | null }
  | { kind: "reset"; revision: number }
  | { kind: "offer"; revision: number; id: string; version: number; action: (typeof ACTIONS)[number] };

function limit(value: unknown): value is number | null {
  return value === null || integerInRange(value, 1, 1000000);
}

export function isAssistanceSettings(value: unknown): value is AssistanceSettings {
  return (
    isDynamicRecord(value) &&
    Object.keys(value).length === 7 &&
    (value.agentId === null
      ? value.selection === null
      : isIdentifier(value.agentId) && isIdentifier(value.selection)) &&
    isOneOf(CONTACT_FREQUENCIES, value.frequency) &&
    isBoolean(value.contact) &&
    isBoolean(value.allowUnpriced) &&
    limit(value.dailyLimitCents) &&
    integerInRange(value.reservePercent, 0, 100)
  );
}

export function isAssistanceChange(value: unknown): value is AssistanceChange {
  if (!isDynamicRecord(value) || !integerInRange(value.revision, 0, Number.MAX_SAFE_INTEGER)) return false;
  const length = Object.keys(value).length;
  switch (value.kind) {
    case "settings":
      return length === 3 && isAssistanceSettings(value.settings);
    case "account":
      return (
        length === 4 &&
        integerInRange(value.accountRevision, 0, Number.MAX_SAFE_INTEGER) &&
        limit(value.dailyLimitCents)
      );
    case "reset":
      return length === 2;
    case "offer":
      return (
        length === 5 &&
        isIdentifier(value.id) &&
        integerInRange(value.version, 0, Number.MAX_SAFE_INTEGER) &&
        isOneOf(ACTIONS, value.action)
      );
    default:
      return false;
  }
}

function settings(value: unknown) {
  if (!isAssistanceSettings(value)) throw new Error("Invalid assistance settings.");
  return { ...value };
}
const kind = oneOf(...OFFER_KINDS);
const instant = (value: unknown) => {
  if (
    typeof value !== "string" ||
    value.length !== 24 ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString() !== value
  )
    throw new Error("Invalid assistance time.");
  return value;
};
const dailyLimitCents = (value: unknown) => {
  if (!limit(value)) throw new Error("Invalid assistance limit.");
  return value;
};
const money = { costMicros: count, reservedMicros: count, unknown: count };
function exact(shape: Record<string, AdminDecoder>): AdminDecoder {
  const decode = fields(shape);
  return (value) => {
    if (!isDynamicRecord(value) || Object.keys(value).length !== Object.keys(shape).length)
      throw new Error("Invalid assistance fields.");
    return decode(value);
  };
}
const snapshot = exact({
  revision: count,
  settings,
  choices: list(
    exact({
      agentId: identifier,
      selection: identifier,
      provider: string(128),
      model: string(256),
      priced: boolean,
      remainingPercent: nullable((value) => {
        if (!integerInRange(value, 0, 100)) throw new Error("Invalid account usage.");
        return value;
      }),
    }),
    500,
  ),
  routines: list(
    exact({
      id: identifier,
      name: string(160),
      expression: nullable(string(256)),
      nextRunAt: instant,
      timezone: string(80),
    }),
    20,
  ),
  offers: list(
    exact({
      id: identifier,
      kind,
      version: count,
      message: string(480),
      draft: string(1200),
      expiresAt: instant,
      laterUntil: nullable(instant),
      sources: list(exact({ messageId: nullable(identifier), evidence: string(240), at: instant }), 3),
    }),
    20,
  ),
  stopped: list(kind, OFFER_KINDS.length),
  ratings: list(exact({ kind, accepted: boolean }), OFFER_KINDS.length),
  quiet: list(exact({ kind, until: instant }), OFFER_KINDS.length),
  lastCheckedAt: nullable(instant),
  nextCheckAt: nullable(instant),
  pending: count,
  issue: nullable(oneOf(...ASSISTANCE_ISSUES)),
  usage: exact({ reviews: count, investigations: count, tokens: count, ...money, resetAt: instant }),
  account: nullable(exact({ revision: count, dailyLimitCents, ...money })),
});

export function isAssistanceSnapshot(value: unknown): value is AssistanceSnapshot {
  try {
    snapshot(value);
    return (
      isDynamicRecord(value) &&
      integerInRange(value.pending, 0, 60) &&
      Array.isArray(value.offers) &&
      value.offers.every(
        (offer) =>
          isDynamicRecord(offer) &&
          Array.isArray(offer.sources) &&
          offer.sources.length > 0 &&
          typeof offer.message === "string" &&
          !!offer.message.trim() &&
          typeof offer.draft === "string" &&
          !!offer.draft.trim(),
      )
    );
  } catch {
    return false;
  }
}
export function decodeAssistanceResponse(value: unknown): AssistanceSnapshot {
  if (!isAssistanceSnapshot(value)) throw new Error("Invalid assistance response.");
  return value;
}

const change = variant({
  settings: fields({ kind: oneOf("settings"), revision: count, settings }),
  account: fields({ kind: oneOf("account"), revision: count, accountRevision: count, dailyLimitCents }),
  reset: fields({ kind: oneOf("reset"), revision: count }),
  offer: fields({ kind: oneOf("offer"), revision: count, id: identifier, version: count, action: oneOf(...ACTIONS) }),
});

export const ASSISTANCE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [ASSISTANCE_ROUTES.list, adminRoute(empty, snapshot)],
  [
    ASSISTANCE_ROUTES.change,
    adminRoute((value) => {
      if (!isAssistanceChange(value)) throw new Error("Invalid assistance change.");
      return change(value);
    }, snapshot),
  ],
]);
