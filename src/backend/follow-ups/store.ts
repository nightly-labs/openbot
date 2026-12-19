import { type FollowUpPreferences, isFollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import {
  defaultFollowUpSettings,
  FOLLOW_UP_ISSUES,
  type FollowUpItem,
  type FollowUpSettings,
  isFollowUpItem,
  isFollowUpSettings,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import { Schema } from "effect";
import { databaseRow, databaseRows, optionalStringColumn, requiredStringColumn } from "../database/database-rows";
import { withTransaction } from "../database/sqlite-transaction";
import type { OpenBotDatabase } from "../openbot-database";

export const Mail = Schema.Struct({
  mailboxId: Schema.String,
  folderPath: Schema.String,
  uid: Schema.Int,
  messageId: Schema.String,
});
export type FollowUpMail = typeof Mail.Type;

const Signal = Schema.Struct({
  providerKey: Schema.optional(Schema.String),
  agentId: Schema.String,
  messageId: Schema.String,
  at: Schema.String,
  collectUntil: Schema.optional(Schema.String),
  priority: Schema.optional(Schema.Boolean),
  sharedHold: Schema.optional(
    Schema.Struct({ account: Schema.String, reason: Schema.Literals(["pricing", "limit", "usage"]) }),
  ),
  retryAt: Schema.optional(Schema.String),
  attempts: Schema.optional(Schema.Int),
  mail: Schema.NullOr(Mail),
  mailReview: Schema.optional(Schema.Struct({ key: Schema.String, answer: Schema.String })),
});
export type FollowUpSignal = typeof Signal.Type;

export const ReplyCondition = Schema.Struct({
  person: Schema.Trim.check(Schema.isNonEmpty(), Schema.isMaxLength(60)),
  subject: Schema.Trim.check(Schema.isNonEmpty(), Schema.isMaxLength(80)),
  kind: Schema.Literals(["approval", "reply"]),
  beforeDay: Schema.optional(Schema.Boolean),
});

const ReplyWatch = Schema.Struct({
  ...ReplyCondition.fields,
  mailboxId: Schema.String,
  draft: Schema.NullOr(Schema.String),
  settledAt: Schema.optional(Schema.String),
});
export type ReplyWatch = typeof ReplyWatch.Type;

const Entry = Schema.Struct({
  providerKey: Schema.optional(Schema.String),
  item: Schema.declare<FollowUpItem>(isFollowUpItem),
  previous: Schema.optional(
    Schema.Struct({
      item: Schema.declare<FollowUpItem>(isFollowUpItem),
      notified: Schema.Boolean,
      wait: Schema.optional(ReplyWatch),
    }),
  ),
  reviewedThrough: Schema.optional(Schema.String),
  mail: Schema.NullOr(Mail),
  wait: Schema.optional(ReplyWatch),
  notified: Schema.Boolean,
  notifiedAt: Schema.optional(Schema.String),
  privateAlerted: Schema.optional(Schema.Boolean),
  edited: Schema.Boolean,
  verifyAt: Schema.NullOr(Schema.String),
  verificationFailed: Schema.optional(Schema.Boolean),
});
export type FollowUpEntry = typeof Entry.Type;

const Pull = Schema.Struct({
  agentId: Schema.String,
  messageId: Schema.String,
  at: Schema.String,
  repo: Schema.String,
  number: Schema.Int,
  nextCheck: Schema.String,
  lastFailure: Schema.NullOr(Schema.String),
});
export type FollowUpPull = typeof Pull.Type;

const Parked = Schema.Struct({
  agentIds: Schema.Array(Schema.String),
  mail: Schema.NullOr(
    Schema.Struct({
      agentId: Schema.String,
      mailboxId: Schema.NullOr(Schema.String),
      providerKey: Schema.NullOr(Schema.String),
    }),
  ),
  items: Schema.Array(Entry),
  watches: Schema.Array(Pull),
  pending: Schema.Array(Signal),
  resume: Schema.NullOr(Schema.Struct({ included: Schema.Boolean, enabled: Schema.Boolean })),
});
export type FollowUpParked = typeof Parked.Type;

const Unwatched = Schema.Struct({
  pull: Pull,
  items: Schema.Array(Entry),
  at: Schema.String,
});

const Post = Schema.Struct({
  providerKey: Schema.optional(Schema.String),
  agentId: Schema.String,
  threadId: Schema.String,
  messageId: Schema.String,
  itemIds: Schema.Array(Schema.String),
  at: Schema.String,
  used: Schema.Boolean,
});
export type FollowUpPostRecord = typeof Post.Type;

const State = Schema.Struct({
  posts: Schema.optional(Schema.Array(Post)),
  parked: Schema.optional(Parked),
  unwatched: Schema.optional(Schema.Array(Unwatched)),
  zoneAt: Schema.optional(Schema.String),
  preferences: Schema.optional(Schema.NullOr(Schema.declare<FollowUpPreferences>(isFollowUpPreferences))),
  included: Schema.optional(Schema.Boolean),
  mailProviderKey: Schema.optional(Schema.NullOr(Schema.String)),
  settings: Schema.declare<FollowUpSettings>(isFollowUpSettings),
  revision: Schema.Int,
  pending: Schema.Array(Signal),
  watches: Schema.Array(Pull),
  items: Schema.Array(Entry),
  reviewed: Schema.Array(Schema.String),
  quietSources: Schema.optional(
    Schema.Array(Schema.Struct({ key: Schema.String, empty: Schema.Int, at: Schema.String })),
  ),
  reviewAt: Schema.NullOr(Schema.String),
  lastCheckedAt: Schema.NullOr(Schema.String),
  issue: Schema.NullOr(Schema.Literals(FOLLOW_UP_ISSUES)),
  day: Schema.String,
  reviews: Schema.Int,
  alertDay: Schema.String,
  privateAlertDay: Schema.optional(Schema.String),
});
const decode = Schema.decodeUnknownSync(State);
export type FollowUpState = typeof State.Type;

export function initialState(timezone?: string | null): FollowUpState {
  return {
    preferences: null,
    included: true,
    settings: defaultFollowUpSettings(timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone),
    revision: 0,
    pending: [],
    watches: [],
    items: [],
    reviewed: [],
    reviewAt: null,
    lastCheckedAt: null,
    issue: null,
    day: "",
    reviews: 0,
    alertDay: "",
  };
}

export class FollowUpStore {
  constructor(private readonly database: Pick<OpenBotDatabase, "connection">) {}

  read(memberId: string): FollowUpState | null {
    const row = databaseRow(
      this.database.connection.prepare("SELECT state_json FROM proactive_follow_ups WHERE member_id = ?").get(memberId),
    );
    return row && decode(JSON.parse(requiredStringColumn(row, "state_json")));
  }

  adoptLocal(localId: string, memberId: string): FollowUpState | null {
    return withTransaction(this.database.connection, () => {
      const row = databaseRow(
        this.database.connection
          .prepare(
            "UPDATE proactive_follow_ups SET member_id = ? WHERE member_id = ? AND NOT EXISTS (SELECT 1 FROM proactive_follow_ups WHERE member_id = ?) RETURNING state_json",
          )
          .get(memberId, localId, memberId),
      );
      if (row)
        this.database.connection
          .prepare("UPDATE proactive_assistance SET member_id = ? WHERE member_id = ?")
          .run(memberId, localId);
      return row && decode(JSON.parse(requiredStringColumn(row, "state_json")));
    });
  }

  write(memberId: string, state: FollowUpState, due: string | null): void {
    this.database.connection
      .prepare(
        `INSERT INTO proactive_follow_ups (member_id, state_json, next_due_at) VALUES (?, ?, ?)
       ON CONFLICT(member_id) DO UPDATE SET state_json = excluded.state_json, next_due_at = excluded.next_due_at`,
      )
      .run(memberId, JSON.stringify(state), due);
  }

  forget(memberId: string): void {
    withTransaction(this.database.connection, () => {
      this.database.connection.prepare("DELETE FROM proactive_assistance WHERE member_id = ?").run(memberId);
      this.database.connection.prepare("DELETE FROM proactive_follow_ups WHERE member_id = ?").run(memberId);
    });
  }

  members(): string[] {
    return databaseRows(this.database.connection.prepare("SELECT member_id FROM proactive_follow_ups").all()).map(
      (row) => requiredStringColumn(row, "member_id"),
    );
  }

  resumeLimitedReviews(now: string) {
    this.database.connection
      .prepare(
        `UPDATE proactive_follow_ups SET next_due_at = ?
       WHERE next_due_at > ? AND json_extract(state_json, '$.issue') = 'budget'
         AND json_extract(state_json, '$.settings.enabled') = 1 AND json_array_length(state_json, '$.pending') > 0`,
      )
      .run(now, now);
  }

  mailSubscribers(id: string): string[] {
    return databaseRows(
      this.database.connection
        .prepare(
          `SELECT member_id FROM proactive_follow_ups
           WHERE json_extract(state_json,'$.settings.enabled') = 1
           AND json_extract(state_json,'$.settings.mailboxId') = ?
           AND EXISTS (SELECT 1 FROM json_each(state_json,'$.settings.topics') WHERE value = 'waiting')`,
        )
        .all(id),
    ).map((row) => requiredStringColumn(row, "member_id"));
  }

  nextDueAt(busy: ReadonlySet<string>): string | null {
    const rows = databaseRows(
      this.database.connection
        .prepare(
          "SELECT member_id,next_due_at FROM proactive_follow_ups WHERE next_due_at IS NOT NULL ORDER BY next_due_at LIMIT ?",
        )
        .all(busy.size + 1),
    );
    const row = rows.find((value) => !busy.has(requiredStringColumn(value, "member_id")));
    return row ? optionalStringColumn(row, "next_due_at") : null;
  }

  due(now: string): string[] {
    return databaseRows(
      this.database.connection
        .prepare("SELECT member_id FROM proactive_follow_ups WHERE next_due_at <= ? ORDER BY next_due_at LIMIT 20")
        .all(now),
    ).map((row) => requiredStringColumn(row, "member_id"));
  }
}
