import { createHash, randomInt, randomUUID } from "node:crypto";
import { FOLLOW_UP_TOPICS } from "@openbot/contracts/team-protocol/follow-ups-v1";
import {
  ASSISTANCE_ISSUES,
  type AssistanceSettings,
  defaultAssistanceSettings,
  isAssistanceSettings,
  OFFER_KINDS,
} from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import { Schema } from "effect";
import { databaseRow, databaseRows, requiredStringColumn } from "../database/database-rows";
import { withTransaction } from "../database/sqlite-transaction";
import type { OpenBotDatabase } from "../openbot-database";
import { DAY, iso, MINUTE } from "./policy";
import { Mail } from "./store";

const Flags = { revision: Schema.Int, dailyLimitCents: Schema.NullOr(Schema.Int) };
const PendingCharge = Schema.Struct({
  id: Schema.String,
  agentId: Schema.String,
  providerKey: Schema.String,
  micros: Schema.Int,
  since: Schema.String,
});
const Spending = Schema.Struct({
  day: Schema.String,
  costMicros: Schema.Int,
  reservedMicros: Schema.Int,
  unknown: Schema.Int,
  tokens: Schema.Int,
  reviews: Schema.Int,
  investigations: Schema.Int,
  reservations: Schema.Array(Schema.String),
});
type Totals = typeof Spending.Type;
const Account = Schema.Struct({ ...Flags, usage: Spending });
const decodeAccount = Schema.decodeUnknownSync(Account);
const Reference = Schema.Struct({
  id: Schema.String,
  at: Schema.String,
  hash: Schema.String,
  localTime: Schema.String,
  role: Schema.optionalKey(Schema.Literals(["meeting", "arrival"])),
  zone: Schema.String,
});
export type Fact = typeof Reference.Type;
const Source = Schema.Struct({
  messageId: Schema.NullOr(Schema.String),
  at: Schema.String,
  evidence: Schema.String,
  hash: Schema.String,
});
const Offer = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literals(OFFER_KINDS),
  topic: Schema.Literals(FOLLOW_UP_TOPICS),
  version: Schema.Int,
  message: Schema.String,
  draft: Schema.String,
  expiresAt: Schema.String,
  laterUntil: Schema.NullOr(Schema.String),
  sources: Schema.Array(Source),
  plan: Schema.NullOr(Schema.Struct({ id: Schema.String, updatedAt: Schema.String })),
  mail: Schema.NullOr(Mail),
  notifiedAt: Schema.NullOr(Schema.String),
  verifyAt: Schema.NullOr(Schema.String),
  unavailable: Schema.Boolean,
  answered: Schema.Boolean,
});
export type SavedOffer = typeof Offer.Type;
const Key = Schema.Struct({ hash: Schema.String, at: Schema.String });
const State = Schema.Struct({
  version: Schema.Literal(1),
  revision: Schema.Int,
  settings: Schema.declare<AssistanceSettings>(isAssistanceSettings),
  usage: Spending,
  unsettled: Schema.Array(PendingCharge),
  providerKey: Schema.NullOr(Schema.String),
  stopped: Schema.Array(Schema.Literals(OFFER_KINDS)),
  feedback: Schema.Array(
    Schema.Struct({ kind: Schema.Literals(OFFER_KINDS), at: Schema.String, accepted: Schema.Boolean }),
  ),
  facts: Schema.Array(Reference),
  offers: Schema.Array(Offer),
  processed: Schema.Array(Key),
  contacts: Schema.Array(Schema.String),
  lastReminderAt: Schema.NullOr(Schema.String),
  lastCheckedAt: Schema.NullOr(Schema.String),
  issue: Schema.NullOr(Schema.Literals(ASSISTANCE_ISSUES)),
  quietChat: Schema.Int,
  quietMail: Schema.Int,
});
export type AssistanceState = typeof State.Type;
const decode = Schema.decodeUnknownSync(State);
export const nextRevision = () => randomInt(1, 2 ** 47);
export const fingerprint = (...values: unknown[]) =>
  createHash("sha256").update(JSON.stringify(values)).digest("base64url");
export const resetAt = (totals: Totals) => iso(Date.parse(totals.day) + DAY);

function spending(now: number, previous?: Totals): Totals {
  const day = iso(now).slice(0, 10);
  return previous && previous.day >= day
    ? previous
    : { day, costMicros: 0, reservedMicros: 0, unknown: 0, tokens: 0, reviews: 0, investigations: 0, reservations: [] };
}

export function initialAssistance(now: number): AssistanceState {
  return {
    version: 1,
    revision: 0,
    settings: defaultAssistanceSettings(),
    providerKey: null,
    usage: spending(now),
    unsettled: [],
    stopped: [],
    feedback: [],
    facts: [],
    offers: [],
    processed: [],
    contacts: [],
    lastReminderAt: null,
    lastCheckedAt: null,
    issue: null,
    quietChat: 0,
    quietMail: 0,
  };
}

export function remember(state: AssistanceState, now: number, hashes: readonly string[]): AssistanceState {
  const keys = new Map(state.processed.map((key) => [key.hash, key]));
  for (const hash of hashes) keys.set(hash, { hash, at: iso(now) });
  return { ...state, processed: [...keys.values()].filter((key) => Date.parse(key.at) + 30 * DAY > now).slice(-120) };
}

export interface MeasuredUsage {
  tokens: number;
  costUsd: number | null;
}

export interface Reservation extends Schema.Schema.Type<typeof PendingCharge> {
  memberId: string;
  day: string;
}

function blocked(totals: Totals, limit: number | null, estimate: number | null) {
  if (limit === null) return null;
  if (estimate === null) return "pricing";
  if (totals.unknown) return "usage";
  return totals.costMicros + totals.reservedMicros + estimate > limit * 10000 ? "limit" : null;
}

function hold(totals: Totals, id: string, micros: number, investigation: boolean): Totals {
  return {
    ...totals,
    reservations: [...totals.reservations, id].slice(-60),
    reservedMicros: totals.reservedMicros + micros,
    unknown: totals.unknown + 1,
    reviews: totals.reviews + Number(!investigation),
    investigations: totals.investigations + Number(investigation),
  };
}

export class AssistanceStore {
  constructor(private readonly database: Pick<OpenBotDatabase, "connection">) {}

  transaction<T>(work: () => T): T {
    return withTransaction(this.database.connection, work);
  }

  read(memberId: string, now: number): AssistanceState | null {
    const row = databaseRow(
      this.database.connection.prepare("SELECT state_json FROM proactive_assistance WHERE member_id = ?").get(memberId),
    );
    if (!row) return null;
    const state = decode(JSON.parse(requiredStringColumn(row, "state_json")));
    const usage = spending(now, state.usage);
    return { ...state, usage, unsettled: usage === state.usage ? state.unsettled : [] };
  }

  write(memberId: string, state: AssistanceState) {
    this.database.connection
      .prepare(
        "INSERT INTO proactive_assistance (member_id,state_json) VALUES (?,?) ON CONFLICT(member_id) DO UPDATE SET state_json=excluded.state_json",
      )
      .run(memberId, JSON.stringify(state));
  }

  account(key: string, now: number): typeof Account.Type {
    const row = databaseRow(
      this.database.connection
        .prepare("SELECT state_json FROM proactive_assistance_accounts WHERE provider_key = ?")
        .get(key),
    );
    if (!row) return { revision: 0, dailyLimitCents: null, usage: spending(now) };
    const account = decodeAccount(JSON.parse(requiredStringColumn(row, "state_json")));
    return { ...account, usage: spending(now, account.usage) };
  }

  unsettledMembers(now: number, providerKey: string | null) {
    return databaseRows(
      this.database.connection
        .prepare(
          `SELECT member_id FROM proactive_assistance
           WHERE json_extract(state_json, '$.usage.day') >= ? AND EXISTS (
             SELECT 1 FROM json_each(state_json, '$.unsettled')
             WHERE ? IS NULL OR json_extract(value, '$.providerKey') = ?
           )`,
        )
        .all(iso(now).slice(0, 10), providerKey, providerKey),
    ).map((row) => requiredStringColumn(row, "member_id"));
  }

  deferredMembers(providerKey: string, usageOnly: boolean) {
    return databaseRows(
      this.database.connection
        .prepare(
          "SELECT member_id FROM proactive_assistance WHERE json_extract(state_json, '$.providerKey') = ? AND json_extract(state_json, '$.issue') IN ('limit', 'pricing', 'usage') AND (? = 0 OR json_extract(state_json, '$.issue') = 'usage')",
        )
        .all(providerKey, Number(usageOnly)),
    ).map((row) => requiredStringColumn(row, "member_id"));
  }

  deferredReviews(key: string, usageOnly: boolean) {
    return databaseRows(
      this.database.connection
        .prepare(
          `SELECT member_id FROM proactive_follow_ups WHERE EXISTS (
         SELECT 1 FROM json_each(state_json, '$.pending') WHERE json_extract(value, '$.sharedHold.account') = ?
         AND (? = 0 OR json_extract(value, '$.sharedHold.reason') = 'usage')
       )`,
        )
        .all(key, Number(usageOnly)),
    ).map((row) => requiredStringColumn(row, "member_id"));
  }

  saveAccount(key: string, account: typeof Account.Type) {
    this.database.connection
      .prepare(
        "INSERT INTO proactive_assistance_accounts (provider_key,state_json) VALUES (?,?) ON CONFLICT(provider_key) DO UPDATE SET state_json=excluded.state_json",
      )
      .run(key, JSON.stringify(account));
  }

  budgetIssue(state: AssistanceState | null, account: typeof Account.Type, estimate: number | null) {
    return (
      (state && blocked(state.usage, state.settings.dailyLimitCents, estimate)) ??
      blocked(account.usage, account.dailyLimitCents, estimate) ??
      (state && estimate === null && !state.settings.allowUnpriced ? ("pricing" as const) : null)
    );
  }

  reserve(
    memberId: string,
    now: number,
    selection: string,
    key: string,
    estimate: number | null,
    investigation: boolean,
  ): Reservation | "pricing" | "usage" | "limit" | null {
    return this.transaction(() => {
      const state = this.read(memberId, now);
      if (
        !state?.providerKey ||
        !state.settings.agentId ||
        state.settings.selection !== selection ||
        state.processed.some((entry) => entry.hash === key)
      )
        return null;
      const providerKey = state.providerKey;
      const account = this.account(providerKey, now);
      const reason = this.budgetIssue(state, account, estimate);
      if (reason) return reason;
      const micros = estimate ?? 0;
      const id = `assistance-${investigation ? "investigation" : "review"}:${randomUUID()}`;
      const charge = { id, providerKey, micros, since: iso(now - MINUTE), agentId: state.settings.agentId };
      const unsettled = [...state.unsettled, charge].slice(-60);
      this.write(
        memberId,
        remember({ ...state, usage: hold(state.usage, id, micros, investigation), unsettled }, now, [key]),
      );
      this.saveAccount(providerKey, { ...account, usage: hold(account.usage, id, micros, investigation) });
      return {
        ...charge,
        memberId,
        day: state.usage.day,
      } satisfies Reservation;
    });
  }

  reserveSharedReview(memberId: string, agentId: string, providerKey: string, now: number, estimate: number | null) {
    return this.transaction(() => {
      const account = this.account(providerKey, now);
      const reason = this.budgetIssue(null, account, estimate);
      if (reason) return reason;
      const micros = estimate ?? 0;
      const state = this.read(memberId, now) ?? initialAssistance(now);
      const id = `follow-up:${randomUUID()}`;
      const charge = { id, providerKey, micros, since: iso(now - MINUTE), agentId };
      this.write(memberId, { ...state, unsettled: [...state.unsettled, charge].slice(-60) });
      this.saveAccount(providerKey, { ...account, usage: hold(account.usage, id, micros, false) });
      return { ...charge, memberId, day: state.usage.day } satisfies Reservation;
    });
  }

  settle(reservation: Reservation, now: number, measured: MeasuredUsage) {
    return this.transaction(() => {
      const { id, memberId, micros, providerKey, day } = reservation;
      const state = this.read(memberId, now);
      const account = this.account(providerKey, now);
      const settle = (stored: Totals) => {
        if (!stored.reservations.includes(reservation.id)) return stored;
        const totals = { ...stored, reservations: stored.reservations.filter((id) => id !== reservation.id) };
        return measured.costUsd === null
          ? { ...totals, tokens: totals.tokens + measured.tokens }
          : {
              ...totals,
              reservedMicros: totals.reservedMicros - micros,
              unknown: totals.unknown - 1,
              costMicros: totals.costMicros + Math.ceil(measured.costUsd * 1000000),
              tokens: totals.tokens + measured.tokens,
            };
      };
      if (state?.usage.day === day)
        this.write(memberId, {
          ...state,
          usage: settle(state.usage),
          unsettled: state.unsettled.filter((entry) => entry.id !== id),
        });
      if (!account.usage.reservations.includes(id)) return false;
      this.saveAccount(providerKey, { ...account, usage: settle(account.usage) });
      return account.dailyLimitCents !== null;
    });
  }
}
