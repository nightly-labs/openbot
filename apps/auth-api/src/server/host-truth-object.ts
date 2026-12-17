import { newerAccountBookmark } from "@openbot/contracts/account-bookmark";
import type { RemoteMemberRole } from "@openbot/contracts/signal-protocol/ticket";

export type HostTruthHost = {
  owner_user_id: string;
  auth_epoch: number;
  machine_token_hash: string | null;
  device_public_key: string | null;
  signal_home: string | null;
};

export type HostTruthMembership = {
  membership_id: string;
  user_id: string;
  role: RemoteMemberRole;
  status: "active" | "revoked";
};

export type HostTruthSession = {
  session_id: string;
  user_id: string;
  membership_id: string;
  auth_session_hash: string | null;
  expires_at: number;
};

export type HostTruthDatabase = "main" | "host";

export interface HostTruthSnapshot {
  bookmark: string;
  database?: "host";
  read_at?: number;
  host: HostTruthHost | null;
  memberships: readonly HostTruthMembership[];
  sessions: readonly HostTruthSession[];
}

export interface HostTruthApplied {
  applied: boolean;
  filled: boolean;
  changes: readonly string[];
  refused?: readonly string[];
}

export interface HostTruthExpected {
  host?: Partial<HostTruthHost> | null;
  membership?: { user_id: string; active: { membership_id: string; role: RemoteMemberRole } | null };
  session?: {
    session_id: string;
    open: { user_id: string; membership_id: string; expires_at: number } | null;
    ended_at: number | null;
    started_at?: number;
  };
}

export interface HostTruthComparison {
  filled: boolean;
  differences: readonly string[];
}

export interface HostTruthCopy {
  host: (HostTruthHost & { deleted: number }) | null;
  memberships: HostTruthMembership[];
  sessions: HostTruthSession[];
  differences: Record<string, number>;
  stale_at: number | null;
}

export type HostTruthAnswer = { state: "unsynced" | "stale" | "deleted" } | { state: "valid"; host: HostTruthHost };

type HostTruthTicketSession = HostTruthSession & {
  role: RemoteMemberRole;
  auth_epoch: number;
  signal_home: string | null;
};

export type HostTruthSessionAnswer =
  | { state: "unsynced" | "stale" | "deleted" | "missing" | "closed" | "inactive" }
  | { state: "valid"; bookmark: string | null; session: HostTruthTicketSession };

export interface HostTruthHostSessionsAnswer {
  host: HostTruthAnswer;
  sessions: HostTruthSessionAnswer[];
}

export type HostTruthStartAnswer =
  | { state: "unsynced" | "stale" | "deleted" | "inactive" }
  | {
      state: "valid";
      bookmark: string | null;
      membership: { membership_id: string; role: RemoteMemberRole };
      sessions: { session_id: string; expires_at: number }[];
    };

export type HostTruthMembershipAnswer =
  | { state: "unsynced" | "stale" | "deleted" }
  | { state: "valid"; membership: { membership_id: string; role: RemoteMemberRole } | null };

export type HostTruthMembersAnswer =
  | { state: "unsynced" | "stale" | "deleted" }
  | { state: "valid"; user_ids: string[]; bookmark: string | null };

export interface HostTruthStartInput {
  host_id: string;
  session_id: string;
  user_id: string;
  auth_session_hash: string;
  expires_at: number;
  roles: readonly RemoteMemberRole[];
  now: number;
}

export type HostTruthStarted =
  | { state: "unsynced" | "stale" | "deleted" | "inactive" | "forbidden" }
  | { state: "valid"; session_id: string; expires_at: number; created: boolean };

export interface HostTruthEndInput {
  host_id: string;
  session_id: string;
  actor_user_id: string;
  auth_session_hash: string | null;
  now: number;
}

export type HostTruthEnded =
  | { state: "unsynced" | "stale" | "deleted" | "missing" | "foreign" | "forbidden" | "protected" }
  | { state: "ended"; user_id: string; pushed?: boolean };

export type HostTruthOutboxRow = {
  session_id: string;
  host_id: string;
  user_id: string;
  membership_id: string;
  auth_session_hash: string | null;
  started_at: number;
  expires_at: number;
  ended_at: number | null;
  queued_at: number;
  version: number;
};

export interface HostTruthPending {
  count: number;
  oldest_queued_at: number | null;
  flushed_at: number | null;
}

export const HOST_TRUTH_TABLES = [
  "truth_host",
  "truth_membership",
  "truth_session",
  "truth_difference",
  "truth_mark",
  "truth_outbox",
  "truth_flush",
  "truth_source",
] as const;

const HOST_TRUTH_ENDING_MS = 5 * 60_000;

const HOST_TRUTH_MARK_SLACK_MS = 2_000;

const HOST_FIELDS = [
  "owner_user_id",
  "auth_epoch",
  "machine_token_hash",
  "device_public_key",
  "signal_home",
] as const satisfies readonly (keyof HostTruthHost)[];

const MEMBERSHIP_FIELDS = ["user_id", "role", "status"] as const satisfies readonly (keyof HostTruthMembership)[];

const SESSION_FIELDS = [
  "user_id",
  "membership_id",
  "auth_session_hash",
  "expires_at",
] as const satisfies readonly (keyof HostTruthSession)[];

const TRUTH_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS truth_host (slot INTEGER PRIMARY KEY CHECK (slot = 1), owner_user_id TEXT NOT NULL,
    auth_epoch INTEGER NOT NULL, machine_token_hash TEXT, device_public_key TEXT, signal_home TEXT,
    deleted INTEGER NOT NULL, bookmark TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS truth_membership (membership_id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
    role TEXT NOT NULL, status TEXT NOT NULL, bookmark TEXT NOT NULL) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS truth_session (session_id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
    membership_id TEXT NOT NULL, auth_session_hash TEXT, expires_at INTEGER NOT NULL, bookmark TEXT NOT NULL) WITHOUT ROWID`,
];

const OUTBOX_SCHEMA = `CREATE TABLE IF NOT EXISTS truth_outbox (session_id TEXT PRIMARY KEY, host_id TEXT NOT NULL,
  user_id TEXT NOT NULL, membership_id TEXT NOT NULL, auth_session_hash TEXT, started_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL, ended_at INTEGER, queued_at INTEGER NOT NULL, version INTEGER NOT NULL) WITHOUT ROWID`;

const SOURCE_SCHEMA =
  "CREATE TABLE IF NOT EXISTS truth_source (slot INTEGER PRIMARY KEY CHECK (slot = 1), database TEXT NOT NULL)";

const TRUTH_SOURCE = "SELECT database FROM truth_source WHERE slot = 1";

const STORE_SOURCE = `INSERT INTO truth_source(slot, database) VALUES (1, ?)
ON CONFLICT(slot) DO UPDATE SET database = excluded.database`;

const SOURCE_BOOKMARKS = [
  "UPDATE truth_host SET bookmark = ?",
  "UPDATE truth_membership SET bookmark = ?",
  "UPDATE truth_session SET bookmark = ?",
];

const FLUSH_SCHEMA =
  "CREATE TABLE IF NOT EXISTS truth_flush (slot INTEGER PRIMARY KEY CHECK (slot = 1), flushed_at INTEGER NOT NULL)";

const QUEUE_SESSION = `INSERT INTO truth_outbox(session_id, host_id, user_id, membership_id, auth_session_hash, started_at,
  expires_at, ended_at, queued_at, version)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
ON CONFLICT(session_id) DO UPDATE SET ended_at = coalesce(truth_outbox.ended_at, excluded.ended_at),
  version = truth_outbox.version + 1`;

const PENDING_ROWS = `SELECT session_id, host_id, user_id, membership_id, auth_session_hash, started_at, expires_at, ended_at,
  queued_at, version
FROM truth_outbox ORDER BY ended_at IS NULL, queued_at, session_id LIMIT ?`;

const PENDING_SUMMARY = "SELECT count(*) AS count, min(queued_at) AS oldest_queued_at FROM truth_outbox";

const PENDING_IDS = "SELECT session_id FROM truth_outbox";

const FLUSHED_ROWS = `DELETE FROM truth_outbox WHERE (session_id, version) IN (
  SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?)
)`;

const FLUSHED_AT = "SELECT flushed_at FROM truth_flush WHERE slot = 1";

const STORE_FLUSHED_AT = `INSERT INTO truth_flush(slot, flushed_at) VALUES (1, ?)
ON CONFLICT(slot) DO UPDATE SET flushed_at = max(truth_flush.flushed_at, excluded.flushed_at)`;

const USER_HASH_SESSIONS = `SELECT session_id, user_id, membership_id, auth_session_hash, expires_at FROM truth_session
WHERE user_id = ? AND auth_session_hash = ? ORDER BY expires_at DESC, session_id`;

const USER_ROLE = `SELECT role FROM truth_membership WHERE user_id = ? ORDER BY status = 'active' DESC LIMIT 1`;

const DELETE_SESSION = "DELETE FROM truth_session WHERE session_id = ?";

const DIFFERENCE_SCHEMA =
  "CREATE TABLE IF NOT EXISTS truth_difference (kind TEXT PRIMARY KEY, count INTEGER NOT NULL, last_at INTEGER NOT NULL) WITHOUT ROWID";

const MARK_SCHEMA =
  "CREATE TABLE IF NOT EXISTS truth_mark (slot INTEGER PRIMARY KEY CHECK (slot = 1), stale_at INTEGER NOT NULL)";

const MARK_STALE = `INSERT INTO truth_mark(slot, stale_at) VALUES (1, ?)
ON CONFLICT(slot) DO UPDATE SET stale_at = max(truth_mark.stale_at, excluded.stale_at)`;

const STALE_AT = "SELECT stale_at FROM truth_mark WHERE slot = 1";

const CLEAR_MARK = "DELETE FROM truth_mark WHERE slot = 1 AND stale_at < ?";

const TRUTH_BOOKMARK = `SELECT max(bookmark) AS bookmark FROM (
  SELECT bookmark FROM truth_host
  UNION ALL SELECT max(bookmark) FROM truth_membership
  UNION ALL SELECT max(bookmark) FROM truth_session
)`;

const HOST_ROW =
  "SELECT owner_user_id, auth_epoch, machine_token_hash, device_public_key, signal_home, deleted FROM truth_host WHERE slot = 1";

const STORE_HOST = `INSERT INTO truth_host(slot, owner_user_id, auth_epoch, machine_token_hash, device_public_key, signal_home, deleted, bookmark)
VALUES (1, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(slot) DO UPDATE SET owner_user_id = excluded.owner_user_id, auth_epoch = excluded.auth_epoch,
  machine_token_hash = excluded.machine_token_hash, device_public_key = excluded.device_public_key,
  signal_home = excluded.signal_home, deleted = excluded.deleted, bookmark = excluded.bookmark`;

const MEMBERSHIPS = "SELECT membership_id, user_id, role, status FROM truth_membership";

const STORE_MEMBERSHIP = `INSERT INTO truth_membership(membership_id, user_id, role, status, bookmark) VALUES (?, ?, ?, ?, ?)
ON CONFLICT(membership_id) DO UPDATE SET user_id = excluded.user_id, role = excluded.role, status = excluded.status,
  bookmark = excluded.bookmark`;

const SESSIONS = "SELECT session_id, user_id, membership_id, auth_session_hash, expires_at FROM truth_session";

const STORE_SESSION = `INSERT INTO truth_session(session_id, user_id, membership_id, auth_session_hash, expires_at, bookmark)
VALUES (?, ?, ?, ?, ?, ?)
ON CONFLICT(session_id) DO UPDATE SET user_id = excluded.user_id, membership_id = excluded.membership_id,
  auth_session_hash = excluded.auth_session_hash, expires_at = excluded.expires_at, bookmark = excluded.bookmark`;

const ACTIVE_MEMBERSHIP =
  "SELECT membership_id, role FROM truth_membership WHERE user_id = ? AND status = 'active' LIMIT 1";

const ACTIVE_MEMBERS = "SELECT DISTINCT user_id FROM truth_membership WHERE status = 'active'";

const OPEN_SESSION = "SELECT user_id, membership_id, expires_at FROM truth_session WHERE session_id = ?";

const TICKET_SESSION =
  "SELECT session_id, user_id, membership_id, auth_session_hash, expires_at FROM truth_session WHERE session_id = ?";

const MEMBERSHIP_ROW = "SELECT membership_id, user_id, role, status FROM truth_membership WHERE membership_id = ?";

const START_SESSIONS = `SELECT session_id, expires_at FROM truth_session
WHERE user_id = ? AND membership_id = ? AND auth_session_hash = ? AND expires_at > ? ORDER BY session_id`;

const COUNT_DIFFERENCES = `INSERT INTO truth_difference(kind, count, last_at)
SELECT value, 1, ? FROM json_each(?) WHERE true
ON CONFLICT(kind) DO UPDATE SET count = truth_difference.count + 1, last_at = excluded.last_at`;

const DIFFERENCES = "SELECT kind, count FROM truth_difference";

function differentFields<Row, Field extends keyof Row>(
  current: Row,
  next: Row,
  fields: readonly Field[],
  prefix: string,
): string[] {
  return fields.filter((field) => current[field] !== next[field]).map((field) => `${prefix}.${String(field)}`);
}

export class HostTruthTables {
  readonly #sql: SqlStorage;
  readonly #storage: DurableObjectStorage;
  #schema: boolean;
  #differenceSchema: boolean;
  #markSchema: boolean;
  #outboxSchema: boolean;
  #flushSchema: boolean;
  #sourceSchema: boolean;
  #source: HostTruthDatabase | undefined;
  #bookmark: string | null | undefined;
  #flushedAt: number | null | undefined;
  #copyBookmarks: Record<HostTruthDatabase, string | null> = { main: null, host: null };
  #copiedTo: HostTruthDatabase | null = null;
  #primaryHasNoHost = false;

  constructor(storage: DurableObjectStorage, tables: ReadonlySet<string>) {
    this.#storage = storage;
    this.#sql = storage.sql;
    this.#schema = tables.has("truth_host");
    this.#differenceSchema = tables.has("truth_difference");
    this.#markSchema = tables.has("truth_mark");
    this.#outboxSchema = tables.has("truth_outbox");
    this.#flushSchema = tables.has("truth_flush");
    this.#sourceSchema = tables.has("truth_source");
  }

  start(input: HostTruthStartInput): HostTruthStarted {
    return this.#storage.transactionSync((): HostTruthStarted => {
      const answer = this.read();
      if (answer.state !== "valid") return answer;
      const [membership] = this.#sql
        .exec<{ membership_id: string; role: RemoteMemberRole }>(ACTIVE_MEMBERSHIP, input.user_id)
        .toArray();
      if (!membership) return { state: "inactive" };
      if (!input.roles.includes(membership.role)) return { state: "forbidden" };
      const current = this.#sql
        .exec<HostTruthSession>(USER_HASH_SESSIONS, input.user_id, input.auth_session_hash)
        .toArray();
      const reused = current.find(
        (session) => session.membership_id === membership.membership_id && session.expires_at > input.now,
      );
      if (reused)
        return { state: "valid", session_id: reused.session_id, expires_at: reused.expires_at, created: false };
      for (const session of current) this.#endSession(input.host_id, session, input.now);
      this.#sql.exec(
        STORE_SESSION,
        input.session_id,
        input.user_id,
        membership.membership_id,
        input.auth_session_hash,
        input.expires_at,
        this.#appliedBookmark() ?? "",
      );
      this.#queue({
        session_id: input.session_id,
        host_id: input.host_id,
        user_id: input.user_id,
        membership_id: membership.membership_id,
        auth_session_hash: input.auth_session_hash,
        started_at: input.now,
        expires_at: input.expires_at,
        ended_at: null,
        queued_at: input.now,
      });
      return { state: "valid", session_id: input.session_id, expires_at: input.expires_at, created: true };
    });
  }

  end(input: HostTruthEndInput): HostTruthEnded {
    return this.#storage.transactionSync((): HostTruthEnded => {
      const answer = this.read();
      if (answer.state !== "valid") return answer;
      const [session] = this.#sql.exec<HostTruthSession>(TICKET_SESSION, input.session_id).toArray();
      if (!session) return { state: "missing" };
      if (
        input.auth_session_hash !== null &&
        (session.user_id !== input.actor_user_id || session.auth_session_hash !== input.auth_session_hash)
      ) {
        return { state: "foreign" };
      }
      if (session.user_id !== input.actor_user_id) {
        const [actor] = this.#sql
          .exec<{ membership_id: string; role: RemoteMemberRole }>(ACTIVE_MEMBERSHIP, input.actor_user_id)
          .toArray();
        if (!actor || (actor.role !== "owner" && actor.role !== "admin")) return { state: "forbidden" };
        const [target] =
          actor.role === "owner" ? [] : this.#sql.exec<{ role: string }>(USER_ROLE, session.user_id).toArray();
        if (target?.role === "owner") return { state: "protected" };
      }
      this.#endSession(input.host_id, session, input.now);
      return { state: "ended", user_id: session.user_id };
    });
  }

  #endSession(hostId: string, session: HostTruthSession, now: number): void {
    this.#sql.exec(DELETE_SESSION, session.session_id);
    this.#queue({
      session_id: session.session_id,
      host_id: hostId,
      user_id: session.user_id,
      membership_id: session.membership_id,
      auth_session_hash: session.auth_session_hash,
      started_at: now,
      expires_at: session.expires_at,
      ended_at: now,
      queued_at: now,
    });
  }

  #queue(row: Omit<HostTruthOutboxRow, "version">): void {
    if (!this.#outboxSchema) {
      this.#sql.exec(OUTBOX_SCHEMA);
      this.#outboxSchema = true;
    }
    this.#sql.exec(
      QUEUE_SESSION,
      row.session_id,
      row.host_id,
      row.user_id,
      row.membership_id,
      row.auth_session_hash,
      row.started_at,
      row.expires_at,
      row.ended_at,
      row.queued_at,
    );
  }

  pending(limit: number): HostTruthOutboxRow[] {
    if (!this.#outboxSchema) return [];
    return this.#sql.exec<HostTruthOutboxRow>(PENDING_ROWS, limit).toArray();
  }

  pendingSummary(): HostTruthPending {
    const flushed_at = this.#lastFlushAt();
    if (!this.#outboxSchema) return { count: 0, oldest_queued_at: null, flushed_at };
    const [row] = this.#sql.exec<{ count: number; oldest_queued_at: number | null }>(PENDING_SUMMARY).toArray();
    return { count: row?.count ?? 0, oldest_queued_at: row?.oldest_queued_at ?? null, flushed_at };
  }

  flushed(
    rows: readonly HostTruthOutboxRow[],
    startedAt: number,
    bookmark: string | null,
    database: HostTruthDatabase,
  ): void {
    this.#storage.transactionSync(() => {
      if (!this.#flushSchema) {
        this.#sql.exec(FLUSH_SCHEMA);
        this.#flushSchema = true;
      }
      this.#sql.exec(STORE_FLUSHED_AT, startedAt);
      if (rows.length > 0 && this.#outboxSchema) {
        this.#sql.exec(FLUSHED_ROWS, JSON.stringify(rows.map((row) => [row.session_id, row.version])));
      }
    });
    this.#flushedAt = Math.max(this.#flushedAt ?? startedAt, startedAt);
    this.#copyBookmarks[database] = newerAccountBookmark(this.#copyBookmarks[database], bookmark);
    this.#copiedTo = database;
  }

  #lastFlushAt(): number | null {
    if (this.#flushedAt === undefined) {
      const [row] = this.#flushSchema ? this.#sql.exec<{ flushed_at: number }>(FLUSHED_AT).toArray() : [];
      this.#flushedAt = row?.flushed_at ?? null;
    }
    return this.#flushedAt;
  }

  #pendingIds(): Set<string> {
    if (!this.#outboxSchema) return new Set();
    return new Set(
      this.#sql
        .exec<{ session_id: string }>(PENDING_IDS)
        .toArray()
        .map((row) => row.session_id),
    );
  }

  #readBeforeFlush(snapshot: HostTruthSnapshot): boolean {
    const database = snapshot.database ?? "main";
    if (this.#copiedTo !== null && this.#copiedTo !== database) return true;
    const copied = this.#copyBookmarks[database];
    if (copied !== null) {
      return snapshot.bookmark !== copied && newerAccountBookmark(snapshot.bookmark, copied) === copied;
    }
    const flushedAt = this.#lastFlushAt();
    return (
      flushedAt !== null && snapshot.read_at !== undefined && snapshot.read_at <= flushedAt + HOST_TRUTH_MARK_SLACK_MS
    );
  }

  #staleAt(): number | null {
    if (!this.#markSchema) return null;
    const [row] = this.#sql.exec<{ stale_at: number }>(STALE_AT).toArray();
    return row?.stale_at ?? null;
  }

  #clearMark(readAt: number | undefined): void {
    if (readAt === undefined || !this.#markSchema) return;
    this.#sql.exec(CLEAR_MARK, readAt - HOST_TRUTH_MARK_SLACK_MS);
  }

  markStale(at: number): void {
    if (!this.#markSchema) {
      this.#sql.exec(MARK_SCHEMA);
      this.#markSchema = true;
    }
    this.#sql.exec(MARK_STALE, at);
  }

  read(): HostTruthAnswer {
    const host = this.#host();
    if (!host) return { state: "unsynced" };
    if (this.#staleAt() !== null) return { state: "stale" };
    if (host.deleted !== 0) return { state: "deleted" };
    return {
      state: "valid",
      host: {
        owner_user_id: host.owner_user_id,
        auth_epoch: host.auth_epoch,
        machine_token_hash: host.machine_token_hash,
        device_public_key: host.device_public_key,
        signal_home: host.signal_home,
      },
    };
  }

  readSession(sessionId: string, now: number): HostTruthSessionAnswer {
    const answer = this.read();
    if (answer.state !== "valid") return answer;
    const [session] = this.#sql.exec<HostTruthSession>(TICKET_SESSION, sessionId).toArray();
    if (!session) return { state: "missing" };
    if (session.expires_at <= now) return { state: "closed" };
    const [membership] = this.#sql.exec<HostTruthMembership>(MEMBERSHIP_ROW, session.membership_id).toArray();
    if (!membership || membership.status !== "active" || membership.user_id !== session.user_id) {
      return { state: "inactive" };
    }
    return {
      state: "valid",
      bookmark: this.#answerBookmark(),
      session: {
        ...session,
        role: membership.role,
        auth_epoch: answer.host.auth_epoch,
        signal_home: answer.host.signal_home,
      },
    };
  }

  readHostSessions(sessionIds: readonly string[], now: number): HostTruthHostSessionsAnswer {
    return {
      host: this.read(),
      sessions: sessionIds.map((sessionId) => this.readSession(sessionId, now)),
    };
  }

  readMembership(userId: string): HostTruthMembershipAnswer {
    if (!this.#schema && this.#primaryHasNoHost && this.#staleAt() === null) return { state: "deleted" };
    const answer = this.read();
    if (answer.state !== "valid") return answer;
    const [membership] = this.#sql
      .exec<{ membership_id: string; role: RemoteMemberRole }>(ACTIVE_MEMBERSHIP, userId)
      .toArray();
    return { state: "valid", membership: membership ?? null };
  }

  readMembers(): HostTruthMembersAnswer {
    if (!this.#schema && this.#primaryHasNoHost && this.#staleAt() === null) return { state: "deleted" };
    const answer = this.read();
    if (answer.state !== "valid") return answer;
    const members = this.#sql.exec<{ user_id: string }>(ACTIVE_MEMBERS).toArray();
    return { state: "valid", user_ids: members.map((row) => row.user_id), bookmark: this.#answerBookmark() };
  }

  readStart(userId: string, authSessionHash: string, now: number): HostTruthStartAnswer {
    const answer = this.read();
    if (answer.state !== "valid") return answer;
    const [membership] = this.#sql
      .exec<{ membership_id: string; role: RemoteMemberRole }>(ACTIVE_MEMBERSHIP, userId)
      .toArray();
    if (!membership) return { state: "inactive" };
    const sessions = this.#sql
      .exec<{ session_id: string; expires_at: number }>(
        START_SESSIONS,
        userId,
        membership.membership_id,
        authSessionHash,
        now,
      )
      .toArray();
    return { state: "valid", bookmark: this.#answerBookmark(), membership, sessions };
  }

  #answerBookmark(): string | null {
    return this.#truthSource() === "host" ? null : this.#appliedBookmark();
  }

  #truthSource(): HostTruthDatabase {
    if (this.#source === undefined) {
      const [row] = this.#sourceSchema ? this.#sql.exec<{ database: string }>(TRUTH_SOURCE).toArray() : [];
      this.#source = row?.database === "host" ? "host" : "main";
    }
    return this.#source;
  }

  #storeSource(database: HostTruthDatabase, bookmark: string): void {
    if (!this.#sourceSchema) {
      this.#sql.exec(SOURCE_SCHEMA);
      this.#sourceSchema = true;
    }
    this.#sql.exec(STORE_SOURCE, database);
    for (const statement of SOURCE_BOOKMARKS) this.#sql.exec(statement, bookmark);
  }

  #appliedBookmark(): string | null {
    if (this.#bookmark === undefined) {
      const [row] = this.#schema ? this.#sql.exec<{ bookmark: string | null }>(TRUTH_BOOKMARK).toArray() : [];
      this.#bookmark = row?.bookmark ?? null;
    }
    return this.#bookmark;
  }

  #host(): (HostTruthHost & { deleted: number }) | null {
    if (!this.#schema) return null;
    const [row] = this.#sql.exec<HostTruthHost & { deleted: number }>(HOST_ROW).toArray();
    return row ?? null;
  }

  apply(snapshot: HostTruthSnapshot): HostTruthApplied {
    const database = snapshot.database ?? "main";
    const switched = database !== this.#truthSource();
    const applied = this.#appliedBookmark();
    if (
      !switched &&
      applied !== null &&
      newerAccountBookmark(applied, snapshot.bookmark) === applied &&
      applied !== snapshot.bookmark
    ) {
      const stored = this.#host();
      const refused =
        stored && stored.deleted === 0 && snapshot.host
          ? differentFields(stored, snapshot.host, HOST_FIELDS, "host")
          : [];
      return { applied: false, filled: true, changes: [], refused };
    }
    const current = this.#host();
    const filled = current !== null && current.deleted === 0;
    if (!this.#schema && snapshot.host === null) {
      this.#clearMark(snapshot.read_at);
      this.#primaryHasNoHost = true;
      return { applied: true, filled, changes: [] };
    }
    const changes = this.#storage.transactionSync(() => {
      this.#clearMark(snapshot.read_at);
      const written = this.#write(snapshot, current);
      if (switched) this.#storeSource(database, snapshot.bookmark);
      return written;
    });
    if (switched) this.#source = database;
    this.#bookmark = switched ? snapshot.bookmark : newerAccountBookmark(applied, snapshot.bookmark);
    return { applied: true, filled, changes: [...new Set(changes)].sort() };
  }

  #write(snapshot: HostTruthSnapshot, current: (HostTruthHost & { deleted: number }) | null): string[] {
    if (!this.#schema) {
      for (const statement of TRUTH_SCHEMA) this.#sql.exec(statement);
      this.#schema = true;
    }
    const bookmark = snapshot.bookmark;
    const changes: string[] = [];
    const next = snapshot.host;
    if (next === null) {
      if (current && current.deleted === 0) {
        this.#sql.exec(
          STORE_HOST,
          current.owner_user_id,
          current.auth_epoch,
          current.machine_token_hash,
          current.device_public_key,
          current.signal_home,
          1,
          bookmark,
        );
        changes.push("host.deleted");
      }
    } else {
      const hostChanges = current
        ? [...differentFields(current, next, HOST_FIELDS, "host"), ...(current.deleted === 0 ? [] : ["host.restored"])]
        : ["host.added"];
      if (hostChanges.length > 0) {
        this.#sql.exec(
          STORE_HOST,
          next.owner_user_id,
          next.auth_epoch,
          next.machine_token_hash,
          next.device_public_key,
          next.signal_home,
          0,
          bookmark,
        );
        changes.push(...hostChanges);
      }
    }
    changes.push(...this.#writeMemberships(next === null ? [] : snapshot.memberships, bookmark));
    if (next === null) changes.push(...this.#writeSessions([], bookmark, new Set()));
    else if (!this.#readBeforeFlush(snapshot))
      changes.push(...this.#writeSessions(snapshot.sessions, bookmark, this.#pendingIds()));
    return changes;
  }

  #writeMemberships(memberships: readonly HostTruthMembership[], bookmark: string): string[] {
    const current = new Map(
      this.#sql
        .exec<HostTruthMembership>(MEMBERSHIPS)
        .toArray()
        .map((row) => [row.membership_id, row]),
    );
    const changes: string[] = [];
    for (const membership of memberships) {
      const stored = current.get(membership.membership_id);
      current.delete(membership.membership_id);
      const changed = stored
        ? differentFields(stored, membership, MEMBERSHIP_FIELDS, "membership")
        : ["membership.added"];
      if (changed.length === 0) continue;
      this.#sql.exec(
        STORE_MEMBERSHIP,
        membership.membership_id,
        membership.user_id,
        membership.role,
        membership.status,
        bookmark,
      );
      changes.push(...changed);
    }
    if (current.size > 0) {
      this.#sql.exec(
        "DELETE FROM truth_membership WHERE membership_id IN (SELECT value FROM json_each(?))",
        JSON.stringify([...current.keys()]),
      );
      changes.push("membership.removed");
    }
    return changes;
  }

  #writeSessions(sessions: readonly HostTruthSession[], bookmark: string, pending: ReadonlySet<string>): string[] {
    const current = new Map(
      this.#sql
        .exec<HostTruthSession>(SESSIONS)
        .toArray()
        .filter((row) => !pending.has(row.session_id))
        .map((row) => [row.session_id, row]),
    );
    const changes: string[] = [];
    for (const session of sessions) {
      if (pending.has(session.session_id)) continue;
      const stored = current.get(session.session_id);
      current.delete(session.session_id);
      const changed = stored ? differentFields(stored, session, SESSION_FIELDS, "session") : ["session.added"];
      if (changed.length === 0) continue;
      this.#sql.exec(
        STORE_SESSION,
        session.session_id,
        session.user_id,
        session.membership_id,
        session.auth_session_hash,
        session.expires_at,
        bookmark,
      );
      changes.push(...changed);
    }
    if (current.size > 0) {
      this.#sql.exec(
        "DELETE FROM truth_session WHERE session_id IN (SELECT value FROM json_each(?))",
        JSON.stringify([...current.keys()]),
      );
      changes.push("session.removed");
    }
    return changes;
  }

  compare(expected: HostTruthExpected, now: number): HostTruthComparison {
    const host = this.#host();
    if (!host) return { filled: false, differences: [] };
    const differences = this.#hostDifferences(host, expected, now);
    if (differences.length === 0) return { filled: true, differences };
    if (!this.#differenceSchema) {
      this.#sql.exec(DIFFERENCE_SCHEMA);
      this.#differenceSchema = true;
    }
    this.#sql.exec(COUNT_DIFFERENCES, now, JSON.stringify(differences));
    return { filled: true, differences };
  }

  #hostDifferences(host: HostTruthHost & { deleted: number }, expected: HostTruthExpected, now: number): string[] {
    if (expected.host === null) return host.deleted === 0 ? ["host.present"] : [];
    return host.deleted === 0 ? this.#differences(host, expected, now) : ["host.deleted"];
  }

  #differences(host: HostTruthHost, expected: HostTruthExpected, now: number): string[] {
    const differences: string[] = [];
    if (expected.host) {
      for (const field of HOST_FIELDS) {
        if (field in expected.host && expected.host[field] !== host[field]) differences.push(`host.${field}`);
      }
    }
    if (expected.membership) {
      const [stored] = this.#sql
        .exec<{ membership_id: string; role: string }>(ACTIVE_MEMBERSHIP, expected.membership.user_id)
        .toArray();
      const active = expected.membership.active;
      if (!active && stored) differences.push("membership.active");
      else if (active && !stored) differences.push("membership.missing");
      else if (active && stored) {
        if (active.membership_id !== stored.membership_id) differences.push("membership.membership_id");
        if (active.role !== stored.role) differences.push("membership.role");
      }
    }
    if (expected.session) {
      const [stored] = this.#sql
        .exec<{ user_id: string; membership_id: string; expires_at: number }>(OPEN_SESSION, expected.session.session_id)
        .toArray();
      const open = expected.session.open;
      const endedAt = expected.session.ended_at;
      if (!open && stored)
        differences.push(endedAt !== null && endedAt > now - HOST_TRUTH_ENDING_MS ? "session.ending" : "session.open");
      else if (open && !stored) differences.push("session.missing");
      else if (open && stored) {
        if (open.user_id !== stored.user_id) differences.push("session.user_id");
        if (open.membership_id !== stored.membership_id) differences.push("session.membership_id");
        if (open.expires_at !== stored.expires_at) differences.push("session.expires_at");
      }
    }
    return differences;
  }

  copy(): HostTruthCopy {
    const differences = this.#differenceSchema
      ? Object.fromEntries(
          this.#sql
            .exec<{ kind: string; count: number }>(DIFFERENCES)
            .toArray()
            .map((row) => [row.kind, row.count]),
        )
      : {};
    const stale_at = this.#staleAt();
    if (!this.#schema) return { host: null, memberships: [], sessions: [], differences, stale_at };
    return {
      host: this.#host(),
      memberships: this.#sql.exec<HostTruthMembership>(MEMBERSHIPS).toArray(),
      sessions: this.#sql.exec<HostTruthSession>(SESSIONS).toArray(),
      differences,
      stale_at,
    };
  }
}
