import type { ActivityKind, ActivityRow } from "./activity-truth";
import { laterUtcDay, SESSION_IDLE_TIMEOUT_MS } from "./session-policy";

export const SESSION_TRUTH_SETTLE_MS = 60_000;
const SESSION_TRUTH_PRUNE_AFTER_MS = 2 * 24 * 60 * 60_000;
const SESSION_TRUTH_IDLE_SLACK_MS = 2 * 24 * 60 * 60_000;

export interface SessionTruthAuthRow {
  readonly id: string;
  readonly tokenHash: string;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly usedAt: number;
  readonly revokedAt: number | null;
  readonly deviceId: string | null;
  readonly deviceName: string | null;
  readonly platform: string | null;
  readonly linkHostId: string | null;
}

export interface SessionTruthWatchRow {
  readonly id: string;
  readonly tokenHash: string;
  readonly parentHash: string;
  readonly publicKey: string;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly revokedAt: number | null;
}

type SnapshotProfile = {
  readonly id: string;
  readonly email: string;
  readonly name: string | null;
  readonly avatar_url: string | null;
  readonly analytics_enabled: number | null;
  readonly chat_color: string | null;
  readonly follow_up_preferences?: string | null;
};

export type SessionTruthUser = Required<SnapshotProfile>;

export interface SessionTruthSnapshot {
  readonly readAt: number;
  readonly userExists: boolean;
  readonly user?: SnapshotProfile | null;
  readonly authComplete: boolean;
  readonly watchComplete: boolean;
  readonly auth: readonly SessionTruthAuthRow[];
  readonly watch: readonly SessionTruthWatchRow[];
}

export type SessionTruthTouch = "updated" | "same" | "missing" | "unsynced";

export type SessionTruthRead =
  | { readonly state: "unsynced" | "stale" | "missing" | "invalid" | "uncertain" }
  | {
      readonly state: "valid";
      readonly syncedAt: number;
      readonly tokenHash?: string;
      readonly user: SessionTruthUser;
      readonly expiresAt: number;
      readonly usedAt: number;
      readonly mobile: boolean;
    };

export type SessionTruthWatchRead =
  | { readonly state: "unsynced" | "stale" | "missing" | "invalid" }
  | {
      readonly state: "valid";
      readonly syncedAt: number;
      readonly watchSessionId: string;
      readonly publicKey: string;
      readonly expiresAt: number;
    };

export interface SessionTruthTicketInput {
  readonly caller: { readonly id: string } | { readonly tokenHash: string };
  readonly ownerHash: string | null;
}

export type SessionTruthTicketRead =
  | { readonly state: "unsynced" | "stale" | "invalid" }
  | {
      readonly state: "valid";
      readonly syncedAt: number;
      readonly callerId: string;
      readonly callerHash: string;
      readonly callerUsedAt: number;
      readonly ownerId: string | null;
    };

export type SessionTruthCheck =
  | { readonly kind: "auth"; readonly id: string; readonly valid: boolean; readonly mobile: boolean }
  | { readonly kind: "watch"; readonly id: string; readonly valid: boolean }
  | {
      readonly kind: "list";
      readonly scope: "all" | "mobile";
      readonly sessions: readonly { readonly id: string; readonly mobile: boolean }[];
    };

export interface SessionTruthCheckInput {
  readonly check: SessionTruthCheck;
  readonly now: number;
  readonly settling: readonly string[];
}

export type SessionTruthCheckResult =
  | { readonly state: "unsynced" }
  | { readonly state: "checked"; readonly differences: readonly string[] };

type TruthRow = {
  kind: "auth" | "watch";
  id: string;
  token_hash: string;
  parent_hash: string | null;
  public_key: string | null;
  created_at: number;
  expires_at: number;
  used_at: number | null;
  revoked_at: number | null;
  device_id: string | null;
  device_name: string | null;
  platform: string | null;
  link_host_id: string | null;
};

type TruthState = "valid" | "invalid" | "uncertain";

type ProfileRow = SnapshotProfile & { read_at: number; stale_at: number | null };

const SESSIONS_EXIST = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'truth_sessions'";
const DIFFERENCES_EXIST = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'truth_differences'";
const PROFILE_EXISTS = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'truth_profile'";
const ACTIVITY_EXISTS = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'truth_activity'";
const ACTIVITY_SCHEMA = `CREATE TABLE IF NOT EXISTS truth_activity (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  used_at INTEGER NOT NULL,
  queued_at INTEGER NOT NULL,
  PRIMARY KEY (kind, id)
) WITHOUT ROWID`;
const QUEUE_ACTIVITY = `INSERT INTO truth_activity(kind, id, used_at, queued_at) VALUES (?, ?, ?, ?)
ON CONFLICT(kind, id) DO UPDATE SET used_at = excluded.used_at, queued_at = excluded.queued_at`;
const ACTIVITY_DUE = "SELECT MIN(queued_at) AS queued_at FROM truth_activity";
const ACTIVITY_ROWS = "SELECT kind, id, used_at FROM truth_activity ORDER BY queued_at LIMIT ?";
const ACTIVITY_COPIED = "DELETE FROM truth_activity WHERE kind = ? AND id = ? AND used_at = ?";
const DELETE_ACTIVITY = "DELETE FROM truth_activity";
const SESSIONS_SCHEMA = `CREATE TABLE IF NOT EXISTS truth_sessions (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  parent_hash TEXT,
  public_key TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  revoked_at INTEGER,
  device_id TEXT,
  device_name TEXT,
  platform TEXT,
  link_host_id TEXT,
  PRIMARY KEY (kind, id)
) WITHOUT ROWID`;
const PROFILE_SCHEMA = `CREATE TABLE IF NOT EXISTS truth_profile (
  slot INTEGER PRIMARY KEY CHECK (slot = 1),
  id TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT,
  avatar_url TEXT,
  analytics_enabled INTEGER,
  chat_color TEXT,
  follow_up_preferences TEXT,
  read_at INTEGER NOT NULL,
  stale_at INTEGER
)`;
const DIFFERENCES_SCHEMA = `CREATE TABLE IF NOT EXISTS truth_differences (
  kind TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  last_at INTEGER NOT NULL
) WITHOUT ROWID`;
const ALL_ROWS = `SELECT kind, id, token_hash, parent_hash, public_key, created_at, expires_at, used_at, revoked_at,
  device_id, device_name, platform, link_host_id FROM truth_sessions`;
const UPSERT_ROW = `INSERT INTO truth_sessions(
  kind, id, token_hash, parent_hash, public_key, created_at, expires_at, used_at, revoked_at,
  device_id, device_name, platform, link_host_id
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(kind, id) DO UPDATE SET
  token_hash = excluded.token_hash, parent_hash = excluded.parent_hash, public_key = excluded.public_key,
  created_at = excluded.created_at, expires_at = excluded.expires_at, used_at = excluded.used_at,
  revoked_at = excluded.revoked_at, device_id = excluded.device_id, device_name = excluded.device_name,
  platform = excluded.platform, link_host_id = excluded.link_host_id`;
const DELETE_ROW = "DELETE FROM truth_sessions WHERE kind = ? AND id = ?";
const AUTH_ROW = `SELECT kind, id, token_hash, parent_hash, public_key, created_at, expires_at, used_at, revoked_at,
  device_id, device_name, platform, link_host_id FROM truth_sessions WHERE kind = 'auth' AND id = ?`;
const PROFILE_ROW = "SELECT * FROM truth_profile WHERE slot = 1";
const PROFILE_COLUMNS = "PRAGMA table_info(truth_profile)";
const ADD_FOLLOW_UP_PREFERENCES = "ALTER TABLE truth_profile ADD COLUMN follow_up_preferences TEXT";
const UPSERT_PROFILE = `INSERT INTO truth_profile(slot, id, email, name, avatar_url, analytics_enabled, chat_color,
  follow_up_preferences, read_at, stale_at)
VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(slot) DO UPDATE SET
  id = excluded.id, email = excluded.email, name = excluded.name, avatar_url = excluded.avatar_url,
  analytics_enabled = excluded.analytics_enabled, chat_color = excluded.chat_color,
  follow_up_preferences = excluded.follow_up_preferences, read_at = excluded.read_at, stale_at = excluded.stale_at`;
const DELETE_PROFILE = "DELETE FROM truth_profile";
const MARK_STALE = "UPDATE truth_profile SET stale_at = MAX(COALESCE(stale_at, 0), ?)";
const DELETE_ALL = "DELETE FROM truth_sessions";
const AUTH_ROW_BY_TOKEN = `SELECT kind, id, token_hash, parent_hash, public_key, created_at, expires_at, used_at, revoked_at,
  device_id, device_name, platform, link_host_id FROM truth_sessions WHERE kind = 'auth' AND token_hash = ? LIMIT 1`;
const WATCH_ROW_BY_TOKEN = `SELECT kind, id, token_hash, parent_hash, public_key, created_at, expires_at, used_at, revoked_at,
  device_id, device_name, platform, link_host_id FROM truth_sessions WHERE kind = 'watch' AND token_hash = ? LIMIT 1`;
const PRUNE_ROWS = `DELETE FROM truth_sessions
WHERE (revoked_at IS NOT NULL AND revoked_at <= ?1) OR expires_at <= ?1`;
const ROWS_LEFT = "SELECT 1 FROM truth_sessions LIMIT 1";
const AUTH_USED_AT = "SELECT used_at FROM truth_sessions WHERE kind = 'auth' AND id = ?";
const UPDATE_USED_AT = "UPDATE truth_sessions SET used_at = ? WHERE kind = 'auth' AND id = ?";
const USED_AT = "SELECT used_at FROM truth_sessions WHERE kind = ? AND id = ?";
const SET_USED_AT = "UPDATE truth_sessions SET used_at = ? WHERE kind = ? AND id = ?";
const COUNT_DIFFERENCE = `INSERT INTO truth_differences(kind, count, last_at) VALUES (?, 1, ?)
ON CONFLICT(kind) DO UPDATE SET count = truth_differences.count + 1, last_at = excluded.last_at`;

function rowKey(kind: string, id: string): string {
  return `${kind}:${id}`;
}

function authRow(row: SessionTruthAuthRow): TruthRow {
  return {
    kind: "auth",
    id: row.id,
    token_hash: row.tokenHash,
    parent_hash: null,
    public_key: null,
    created_at: row.createdAt,
    expires_at: row.expiresAt,
    used_at: row.usedAt,
    revoked_at: row.revokedAt,
    device_id: row.deviceId,
    device_name: row.deviceName,
    platform: row.platform,
    link_host_id: row.linkHostId,
  };
}

function watchRow(row: SessionTruthWatchRow): TruthRow {
  return {
    kind: "watch",
    id: row.id,
    token_hash: row.tokenHash,
    parent_hash: row.parentHash,
    public_key: row.publicKey,
    created_at: row.createdAt,
    expires_at: row.expiresAt,
    used_at: null,
    revoked_at: row.revokedAt,
    device_id: null,
    device_name: null,
    platform: null,
    link_host_id: null,
  };
}

function merged(existing: TruthRow | undefined, incoming: TruthRow): TruthRow {
  if (!existing) return incoming;
  return {
    ...incoming,
    revoked_at: existing.revoked_at ?? incoming.revoked_at,
    used_at:
      incoming.used_at !== null && laterUtcDay(existing.used_at, incoming.used_at)
        ? incoming.used_at
        : existing.used_at,
  };
}

const ROW_FIELDS = [
  "token_hash",
  "parent_hash",
  "public_key",
  "created_at",
  "expires_at",
  "used_at",
  "revoked_at",
  "device_id",
  "device_name",
  "platform",
  "link_host_id",
] as const;

function sameRow(left: TruthRow, right: TruthRow): boolean {
  return ROW_FIELDS.every((field) => left[field] === right[field]);
}

function rowValues(row: TruthRow): SqlStorageValue[] {
  return [
    row.kind,
    row.id,
    row.token_hash,
    row.parent_hash,
    row.public_key,
    row.created_at,
    row.expires_at,
    row.used_at,
    row.revoked_at,
    row.device_id,
    row.device_name,
    row.platform,
    row.link_host_id,
  ];
}

function authState(row: TruthRow | undefined, now: number): TruthState {
  if (!row || row.revoked_at !== null || row.expires_at <= now) return "invalid";
  const usedAt = row.used_at ?? row.created_at;
  if (usedAt > now - SESSION_IDLE_TIMEOUT_MS) return "valid";
  if (usedAt <= now - SESSION_IDLE_TIMEOUT_MS - SESSION_TRUTH_IDLE_SLACK_MS) return "invalid";
  return "uncertain";
}

function openAuth(row: TruthRow | undefined, now: number): row is TruthRow {
  return row !== undefined && row.revoked_at === null && row.expires_at > now;
}

function watchState(row: TruthRow | undefined, parent: TruthRow | undefined, now: number): "valid" | "invalid" {
  if (!row || row.revoked_at !== null || row.expires_at <= now) return "invalid";
  if (!parent || parent.revoked_at !== null || parent.expires_at <= now) return "invalid";
  return "valid";
}

function settled(row: TruthRow | undefined, now: number): boolean {
  if (!row) return true;
  return Math.max(row.created_at, row.revoked_at ?? 0) <= now - SESSION_TRUTH_SETTLE_MS;
}

export class SessionTruthStore {
  readonly #storage: DurableObjectStorage;
  #sessions: boolean | null = null;
  #differences: boolean | null = null;
  #profiles: boolean | null = null;
  #activity: boolean | null = null;

  constructor(storage: DurableObjectStorage) {
    this.#storage = storage;
  }

  #sessionsExist(): boolean {
    this.#sessions ??= this.#storage.sql.exec(SESSIONS_EXIST).toArray().length > 0;
    return this.#sessions;
  }

  #differencesExist(): boolean {
    this.#differences ??= this.#storage.sql.exec(DIFFERENCES_EXIST).toArray().length > 0;
    return this.#differences;
  }

  #profilesExist(): boolean {
    this.#profiles ??= this.#storage.sql.exec(PROFILE_EXISTS).toArray().length > 0;
    return this.#profiles;
  }

  #activityExists(): boolean {
    this.#activity ??= this.#storage.sql.exec(ACTIVITY_EXISTS).toArray().length > 0;
    return this.#activity;
  }

  #profile(): ProfileRow | null {
    if (!this.#profilesExist()) return null;
    return this.#storage.sql.exec<ProfileRow>(PROFILE_ROW).toArray()[0] ?? null;
  }

  #rows(): Map<string, TruthRow> {
    const rows = new Map<string, TruthRow>();
    for (const row of this.#storage.sql.exec<TruthRow>(ALL_ROWS).toArray()) rows.set(rowKey(row.kind, row.id), row);
    return rows;
  }

  sync(snapshot: SessionTruthSnapshot): void {
    this.#storage.transactionSync(() => {
      if (!this.#sessionsExist()) {
        this.#storage.sql.exec(SESSIONS_SCHEMA);
        this.#sessions = true;
      }
      if (!this.#profilesExist()) {
        this.#storage.sql.exec(PROFILE_SCHEMA);
        this.#profiles = true;
      }
      const profile = this.#profile();
      if (profile && snapshot.readAt < profile.read_at) return;
      if (!snapshot.userExists) {
        this.#storage.sql.exec(DELETE_ALL);
        this.#storage.sql.exec(DELETE_PROFILE);
        if (this.#activityExists()) this.#storage.sql.exec(DELETE_ACTIVITY);
        return;
      }
      const existing = this.#rows();
      const incoming = [...snapshot.auth.map(authRow), ...snapshot.watch.map(watchRow)];
      const seen = new Set<string>();
      for (const row of incoming) {
        const key = rowKey(row.kind, row.id);
        seen.add(key);
        const before = existing.get(key);
        const next = merged(before, row);
        if (before && sameRow(before, next)) continue;
        this.#storage.sql.exec(UPSERT_ROW, ...rowValues(next));
      }
      const settledBefore = snapshot.readAt - SESSION_TRUTH_SETTLE_MS;
      for (const [key, row] of existing) {
        if (seen.has(key) || row.created_at >= settledBefore) continue;
        if (row.kind === "auth" ? !snapshot.authComplete : !snapshot.watchComplete) continue;
        this.#storage.sql.exec(DELETE_ROW, row.kind, row.id);
      }
      const user = snapshot.user;
      if (!user) {
        this.#storage.sql.exec(DELETE_PROFILE);
        return;
      }
      if (profile?.follow_up_preferences === undefined) {
        const columns = this.#storage.sql.exec<{ name: string }>(PROFILE_COLUMNS).toArray();
        if (!columns.some((column) => column.name === "follow_up_preferences")) {
          this.#storage.sql.exec(ADD_FOLLOW_UP_PREFERENCES);
        }
      }
      const preferences =
        user.follow_up_preferences === undefined && profile?.id === user.id
          ? profile.follow_up_preferences
          : user.follow_up_preferences;
      const staleAt = profile?.stale_at != null && profile.stale_at >= snapshot.readAt ? profile.stale_at : null;
      this.#storage.sql.exec(
        UPSERT_PROFILE,
        user.id,
        user.email,
        user.name,
        user.avatar_url,
        user.analytics_enabled,
        user.chat_color,
        preferences ?? null,
        snapshot.readAt,
        staleAt,
      );
    });
  }

  read(id: string, now: number): SessionTruthRead {
    if (!this.#sessionsExist()) return { state: "unsynced" };
    const profile = this.#profile();
    if (!profile) return { state: "unsynced" };
    if (profile.stale_at !== null) return { state: "stale" };
    const row = this.#storage.sql.exec<TruthRow>(AUTH_ROW, id).toArray()[0];
    if (!row) return { state: "missing" };
    const state = authState(row, now);
    if (state !== "valid") return { state };
    return {
      state: "valid",
      syncedAt: profile.read_at,
      tokenHash: row.token_hash,
      user: {
        id: profile.id,
        email: profile.email,
        name: profile.name,
        avatar_url: profile.avatar_url,
        analytics_enabled: profile.analytics_enabled,
        chat_color: profile.chat_color,
        follow_up_preferences: profile.follow_up_preferences ?? null,
      },
      expiresAt: row.expires_at,
      usedAt: row.used_at ?? row.created_at,
      mobile: row.device_id !== null,
    };
  }

  watchRead(tokenHash: string, now: number): SessionTruthWatchRead {
    if (!this.#sessionsExist()) return { state: "unsynced" };
    const profile = this.#profile();
    if (!profile) return { state: "unsynced" };
    if (profile.stale_at !== null) return { state: "stale" };
    const row = this.#storage.sql.exec<TruthRow>(WATCH_ROW_BY_TOKEN, tokenHash).toArray()[0];
    if (!row) return { state: "missing" };
    const parent =
      row.parent_hash === null
        ? undefined
        : this.#storage.sql.exec<TruthRow>(AUTH_ROW_BY_TOKEN, row.parent_hash).toArray()[0];
    if (watchState(row, parent, now) !== "valid" || row.public_key === null) return { state: "invalid" };
    return {
      state: "valid",
      syncedAt: profile.read_at,
      watchSessionId: row.id,
      publicKey: row.public_key,
      expiresAt: row.expires_at,
    };
  }

  prune(now: number): boolean {
    if (!this.#sessionsExist()) return false;
    const ended = now - SESSION_TRUTH_PRUNE_AFTER_MS;
    this.#storage.sql.exec(PRUNE_ROWS, ended);
    return this.#storage.sql.exec(ROWS_LEFT).toArray().length > 0;
  }

  ticketRead(input: SessionTruthTicketInput, now: number): SessionTruthTicketRead {
    if (!this.#sessionsExist()) return { state: "unsynced" };
    const profile = this.#profile();
    if (!profile) return { state: "unsynced" };
    if (profile.stale_at !== null) return { state: "stale" };
    const caller =
      "id" in input.caller
        ? this.#storage.sql.exec<TruthRow>(AUTH_ROW, input.caller.id).toArray()[0]
        : this.#storage.sql.exec<TruthRow>(AUTH_ROW_BY_TOKEN, input.caller.tokenHash).toArray()[0];
    if (!openAuth(caller, now)) return { state: "invalid" };
    const owner =
      input.ownerHash === null
        ? null
        : input.ownerHash === caller.token_hash
          ? caller
          : this.#storage.sql.exec<TruthRow>(AUTH_ROW_BY_TOKEN, input.ownerHash).toArray()[0];
    if (owner !== null && !openAuth(owner, now)) return { state: "invalid" };
    return {
      state: "valid",
      syncedAt: profile.read_at,
      callerId: caller.id,
      callerHash: caller.token_hash,
      callerUsedAt: caller.used_at ?? caller.created_at,
      ownerId: owner?.id ?? null,
    };
  }

  markStale(at: number): void {
    if (this.#profilesExist()) this.#storage.sql.exec(MARK_STALE, at);
  }

  touch(id: string, usedAt: number): SessionTruthTouch {
    if (!this.#sessionsExist()) return "unsynced";
    const [row] = this.#storage.sql.exec<{ used_at: number | null }>(AUTH_USED_AT, id).toArray();
    if (!row) return "missing";
    if (!laterUtcDay(row.used_at, usedAt)) return "same";
    this.#storage.sql.exec(UPDATE_USED_AT, usedAt, id);
    return "updated";
  }

  use(kind: ActivityKind, id: string, usedAt: number): SessionTruthTouch {
    if (!this.#sessionsExist()) return "unsynced";
    const [row] = this.#storage.sql.exec<{ used_at: number | null }>(USED_AT, kind, id).toArray();
    if (!row) return "missing";
    if (!laterUtcDay(row.used_at, usedAt)) return "same";
    this.#storage.transactionSync(() => {
      if (!this.#activityExists()) {
        this.#storage.sql.exec(ACTIVITY_SCHEMA);
        this.#activity = true;
      }
      this.#storage.sql.exec(SET_USED_AT, usedAt, kind, id);
      this.#storage.sql.exec(QUEUE_ACTIVITY, kind, id, usedAt, usedAt);
    });
    return "updated";
  }

  activityQueuedAt(): number | null {
    if (!this.#activityExists()) return null;
    const [row] = this.#storage.sql.exec<{ queued_at: number | null }>(ACTIVITY_DUE).toArray();
    return row?.queued_at ?? null;
  }

  activityRows(limit: number): ActivityRow[] {
    if (!this.#activityExists()) return [];
    return this.#storage.sql.exec<{ kind: ActivityKind; id: string; used_at: number }>(ACTIVITY_ROWS, limit).toArray();
  }

  activityCopied(rows: readonly ActivityRow[]): void {
    if (!this.#activityExists() || rows.length === 0) return;
    this.#storage.transactionSync(() => {
      for (const row of rows) this.#storage.sql.exec(ACTIVITY_COPIED, row.kind, row.id, row.used_at);
    });
  }

  check(input: SessionTruthCheckInput): SessionTruthCheckResult {
    if (!this.#sessionsExist()) return { state: "unsynced" };
    const differences = this.#differencesOf(input);
    if (differences.length > 0) this.#count(differences, input.now);
    return { state: "checked", differences };
  }

  #differencesOf({ check, now, settling }: SessionTruthCheckInput): string[] {
    const rows = this.#rows();
    const skipped = new Set(settling);
    const quiet = (id: string, kind: "auth" | "watch") => !skipped.has(id) && settled(rows.get(rowKey(kind, id)), now);
    if (check.kind === "auth") {
      if (!quiet(check.id, "auth")) return [];
      const row = rows.get(rowKey("auth", check.id));
      const state = authState(row, now);
      if (check.valid && state === "invalid") return ["auth.missing"];
      if (!check.valid && state === "valid") return ["auth.extra"];
      if (check.valid && state === "valid" && (row?.device_id != null) !== check.mobile) return ["auth.mobile"];
      return [];
    }
    if (check.kind === "watch") {
      if (!quiet(check.id, "watch")) return [];
      const row = rows.get(rowKey("watch", check.id));
      const parent = [...rows.values()].find((item) => item.kind === "auth" && item.token_hash === row?.parent_hash);
      const state = watchState(row, parent, now);
      if (check.valid && state === "invalid") return ["watch.missing"];
      if (!check.valid && state === "valid") return ["watch.extra"];
      return [];
    }
    const listed = new Set(check.sessions.map((session) => session.id));
    const differences = new Set<string>();
    for (const session of check.sessions) {
      if (!quiet(session.id, "auth")) continue;
      if (authState(rows.get(rowKey("auth", session.id)), now) === "invalid") differences.add("list.missing");
    }
    for (const row of rows.values()) {
      if (row.kind !== "auth" || listed.has(row.id) || !quiet(row.id, "auth")) continue;
      if (check.scope === "mobile" && row.device_id === null) continue;
      if (authState(row, now) === "valid") differences.add("list.extra");
    }
    return [...differences];
  }

  #count(differences: readonly string[], now: number): void {
    this.#storage.transactionSync(() => {
      if (!this.#differencesExist()) {
        this.#storage.sql.exec(DIFFERENCES_SCHEMA);
        this.#differences = true;
      }
      for (const kind of differences) this.#storage.sql.exec(COUNT_DIFFERENCE, kind, now);
    });
  }
}
