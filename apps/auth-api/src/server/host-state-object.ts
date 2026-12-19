import { DurableObject } from "cloudflare:workers";
import { isAccountBookmark } from "@openbot/contracts/account-bookmark";
import {
  ACCOUNT_LIVE_PING,
  ACCOUNT_LIVE_PONG,
  decodeHostLiveActivityRequest,
  encodeHostLiveActivityResult,
  HOST_LIVE_CREDENTIAL_CLOSE_CODE,
} from "@openbot/contracts/account-live";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import type { RemoteMemberRole } from "@openbot/contracts/signal-protocol/ticket";
import { Effect, Option, Schema, Semaphore } from "effect";
import { runApiEffect } from "./effect-runtime";
import { HOST_AUTH_PUSH_TABLE, HostAuthPush, hostAuthPushOn } from "./host-auth-push";
import { hostCopySinkName } from "./host-copy-sink-shard";
import { sameHash } from "./host-credential-cache";
import { hostD1WriteTruth, resolveHostD1Truth, withHostD1Truth } from "./host-d1";
import {
  announceHostPresence,
  HOST_LIVE_CREDENTIAL_HEADER,
  HOST_LIVE_HOST_HEADER,
  HOST_LIVE_OFFLINE_DELAY_MS,
  HOST_LIVE_SOCKETS_PER_HOST,
  hostLivePushOn,
} from "./host-live";
import {
  HOST_LIVE_PUSH_CONCURRENCY,
  HOST_LIVE_PUSH_STATE,
  HOST_LIVE_PUSH_UNAVAILABLE,
  HOST_LIVE_PUSH_WAITING_LIMIT,
  type HostLiveCredentialCheck,
  type HostLivePushOutcome,
  relayHostLiveActivity,
} from "./host-live-push";
import { hostCopyFresh } from "./host-state";
import {
  HOST_TRUTH_TABLES,
  type HostTruthAnswer,
  type HostTruthApplied,
  type HostTruthComparison,
  type HostTruthCopy,
  type HostTruthEnded,
  type HostTruthEndInput,
  type HostTruthExpected,
  type HostTruthHostSessionsAnswer,
  type HostTruthMembersAnswer,
  type HostTruthMembershipAnswer,
  type HostTruthOutboxRow,
  type HostTruthPending,
  type HostTruthSessionAnswer,
  type HostTruthSnapshot,
  type HostTruthStartAnswer,
  type HostTruthStarted,
  type HostTruthStartInput,
  HostTruthTables,
} from "./host-truth-object";
import {
  flushHostTruthOutbox,
  HOST_TRUTH_OUTBOX_GAP_MS,
  type HostTruthSource,
  hostTruthSource,
  type OutboxFlush,
  outboxRetriesSpent,
  outboxRetryAt,
} from "./host-truth-outbox";
import { OBJECT_RESTORE_RESTART, type ObjectRestorePoint, objectRestorePoint } from "./object-restore-point";
import { observedD1, primaryD1, replicaD1 } from "./observed-d1";
import { truthAddBackCuts } from "./truth-add-back-cuts";
import type { WorkerBindings } from "./types";

export interface HostStateCredential {
  host_id: string;
  owner_user_id: string;
  name: string;
  logo_key: string | null;
  auth_epoch: number;
  machine_token_hash: string | null;
  device_public_key: string | null;
  signal_home: string | null;
  signal_home_failed: string | null;
  signal_home_failed_at: number | null;
}

export interface HostStateSession {
  session_id: string;
  session_host_id: string;
  session_user_id: string;
  expires_at: number;
  ended_at: number | null;
  auth_session_hash: string | null;
  auth_live: number;
  membership_id: string;
  host_id: string;
  user_id: string;
  role: RemoteMemberRole;
  status: "active" | "revoked";
  auth_epoch: number;
  signal_home: string | null;
}

export interface HostStateListing {
  key_handovers: string;
  owner_licenses: string;
  custom_member_limit: number | null;
  server_entitlements: string;
}

export interface HostStateCopy<Value> {
  value: Value;
  checkedAt: number;
}

export interface HostStateQuery {
  credential?: boolean;
  sessions?: readonly string[];
  listing?: boolean;
}

export interface HostStateSnapshot {
  generation: number;
  credential: HostStateCopy<HostStateCredential> | null;
  sessions: Record<string, HostStateCopy<HostStateSession>>;
  listing: HostStateCopy<HostStateListing> | null;
  bookmark?: string | null;
  hostBookmark?: string | null;
}

export interface HostStateFill {
  credential?: HostStateCopy<HostStateCredential>;
  sessions?: readonly HostStateCopy<HostStateSession>[];
  listing?: HostStateCopy<HostStateListing>;
  bookmark?: HostStateCopy<string>;
  hostBookmark?: HostStateCopy<string>;
}

export type HostStateInvalidation = "all" | "access";

const HOST_STATE_SESSION_COPY_LIMIT = 256;

const HOST_TRUTH_OUTBOX_ROWS = 1_000;

const CREDENTIAL_KEY = "v1:credential";
const LISTING_KEY = "v1:listing";
const BOOKMARK_KEY = "v1:bookmark";
const HOST_BOOKMARK_KEY = "v1:host-bookmark";
const SESSION_KEY_PREFIX = "v1:session:";

const TABLES = `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${["host_copy", "host_presence", HOST_AUTH_PUSH_TABLE, ...HOST_TRUTH_TABLES].map((name) => `'${name}'`).join(", ")})`;

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS host_state (slot INTEGER PRIMARY KEY CHECK (slot = 1), generation INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS host_copy (key TEXT PRIMARY KEY, value TEXT NOT NULL, checked_at INTEGER NOT NULL)",
];

const PRESENCE_SCHEMA =
  "CREATE TABLE IF NOT EXISTS host_presence (slot INTEGER PRIMARY KEY CHECK (slot = 1), offline_at INTEGER NOT NULL)";

const OFFLINE_AT = "SELECT offline_at FROM host_presence WHERE slot = 1";

const MARK_OFFLINE = `INSERT INTO host_presence(slot, offline_at) VALUES (1, ?)
ON CONFLICT(slot) DO UPDATE SET offline_at = excluded.offline_at`;

const MARK_ONLINE = "DELETE FROM host_presence WHERE slot = 1";

const GENERATION = "SELECT generation FROM host_state WHERE slot = 1";

const INVALIDATE = `INSERT INTO host_state(slot, generation) VALUES (1, 1)
ON CONFLICT(slot) DO UPDATE SET generation = host_state.generation + 1
RETURNING generation`;

const COPIES = "SELECT key, value, checked_at FROM host_copy WHERE key IN (SELECT value FROM json_each(?))";

const STORE_COPY = `INSERT INTO host_copy(key, value, checked_at) VALUES (?, ?, ?)
ON CONFLICT(key) DO UPDATE SET value = excluded.value, checked_at = excluded.checked_at`;

const PRUNE_STALE = "DELETE FROM host_copy WHERE checked_at < ?";

const PRUNE_SESSIONS = `DELETE FROM host_copy WHERE key IN (
  SELECT key FROM host_copy WHERE key LIKE 'v1:session:%' ORDER BY checked_at DESC LIMIT -1 OFFSET ?
)`;

function sessionKey(sessionId: string): string {
  return `${SESSION_KEY_PREFIX}${sessionId}`;
}

function storedBookmark(value: string): string | null {
  const bookmark = JSON.parse(value);
  return isAccountBookmark(bookmark) ? bookmark : null;
}

interface HostLiveSocket {
  connectedAt: number;
  hostId: string;
  credential?: string;
}

const decodeHostLiveSocket = Schema.decodeUnknownOption(
  Schema.Struct({ connectedAt: Schema.Number, hostId: Schema.String, credential: Schema.optionalKey(Schema.String) }),
);

const HOST_LIVE_CREDENTIAL_RECHECK_MS = 30_000;
const HOST_CREDENTIAL = "SELECT machine_token_hash FROM remote_hosts WHERE host_id = ? LIMIT 1";

interface CheckedCredential {
  hash: string;
  checkedAt: number;
}

function hostLiveSocket(socket: WebSocket): HostLiveSocket | null {
  return Option.getOrNull(decodeHostLiveSocket(socket.deserializeAttachment()));
}

function earliest(left: number | null, right: number | null): number | null {
  if (left === null) return right;
  return right === null ? left : Math.min(left, right);
}

function closeSocket(socket: WebSocket, code: number): void {
  try {
    socket.close(code, "");
  } catch {}
}

function emptySnapshot(generation: number): HostStateSnapshot {
  return { generation, credential: null, sessions: {}, listing: null, bookmark: null, hostBookmark: null };
}

interface HostTables {
  copy: boolean;
  presence: boolean;
  readonly truth: HostTruthTables;
  readonly authPush: HostAuthPush;
}

export class HostState extends DurableObject<WorkerBindings> {
  #tables: HostTables | undefined;
  #generation: number | undefined;
  #invalidationFailed = false;
  #offlineAt: number | null | undefined;
  #hostId: string | null = null;
  #announcing: Promise<void> = Promise.resolve();
  #presenceDueAt: number | null | undefined;
  #flushFailures = 0;
  #retryAt: number | null = null;
  #flushing: Promise<number> | null = null;
  #checkedCredential: CheckedCredential | null = null;
  #pushesWaiting = 0;
  readonly #pushPermits = Semaphore.makeUnsafe(HOST_LIVE_PUSH_CONCURRENCY);

  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(ACCOUNT_LIVE_PING, ACCOUNT_LIVE_PONG));
  }

  #hostTables(): HostTables {
    if (this.#tables) return this.#tables;
    const storage = this.ctx.storage;
    const tables = new Set(
      storage.sql
        .exec<{ name: string }>(TABLES)
        .toArray()
        .map((row) => row.name),
    );
    this.#tables = {
      copy: tables.has("host_copy"),
      presence: tables.has("host_presence"),
      truth: new HostTruthTables(storage, tables),
      authPush: new HostAuthPush(storage.sql, tables),
    };
    return this.#tables;
  }

  #isOffline(): boolean {
    if (this.#offlineAt === undefined) {
      const [presence] = this.#hostTables().presence
        ? this.ctx.storage.sql.exec<{ offline_at: number }>(OFFLINE_AT).toArray()
        : [];
      this.#offlineAt = presence?.offline_at ?? null;
    }
    return this.#offlineAt !== null;
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response(null, { status: 426 });
    const hostId = request.headers.get(HOST_LIVE_HOST_HEADER);
    if (!hostId) return new Response(null, { status: 400 });
    const credential = request.headers.get(HOST_LIVE_CREDENTIAL_HEADER);
    const wasOffline = this.#isOffline();
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      connectedAt: Date.now(),
      hostId,
      ...(credential ? { credential } : {}),
    } satisfies HostLiveSocket);
    this.#hostId = hostId;
    this.#presenceDueAt = null;
    this.#closeOldestHostSockets();
    if (credential && hostLivePushOn(this.env)) server.send(HOST_LIVE_PUSH_STATE);
    if (wasOffline) this.#markOnline(hostId);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (!hostLivePushOn(this.env)) return;
    const request = decodeHostLiveActivityRequest(message);
    if (!request) return;
    const attached = hostLiveSocket(socket);
    const credential = attached?.credential;
    if (!attached || !credential) return;
    const outcome = await this.#queuedPush(attached.hostId, credential, request.push);
    try {
      socket.send(encodeHostLiveActivityResult({ id: request.id, ...outcome }));
    } catch {}
    if (outcome.status === 401) this.#closeCredentialSockets((other) => other === credential);
  }

  closeHostSockets(keepCredential: string | null): number {
    this.#checkedCredential = null;
    return this.#closeCredentialSockets(
      (credential) => keepCredential === null || credential === undefined || !sameHash(credential, keepCredential),
    );
  }

  #queuedPush(hostId: string, credential: string, body: DynamicRecord): Promise<HostLivePushOutcome> {
    if (this.#pushesWaiting >= HOST_LIVE_PUSH_WAITING_LIMIT) return Promise.resolve(HOST_LIVE_PUSH_UNAVAILABLE);
    this.#pushesWaiting += 1;
    const relay = relayHostLiveActivity(this.env, hostId, body, this.#credentialCheck(hostId, credential));
    return runApiEffect(
      this.#pushPermits.withPermit(relay).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            this.#pushesWaiting -= 1;
          }),
        ),
      ),
    );
  }

  #closeCredentialSockets(matches: (credential: string | undefined) => boolean): number {
    let closed = 0;
    for (const socket of this.ctx.getWebSockets()) {
      const attached = hostLiveSocket(socket);
      if (!attached || !matches(attached.credential)) continue;
      closeSocket(socket, HOST_LIVE_CREDENTIAL_CLOSE_CODE);
      closed += 1;
    }
    return closed;
  }

  #credentialCheck(hostId: string, credential: string): Effect.Effect<HostLiveCredentialCheck> {
    return Effect.suspend(() => {
      const now = Date.now();
      const checked = this.#checkedCredential;
      if (
        checked &&
        now >= checked.checkedAt &&
        now - checked.checkedAt < HOST_LIVE_CREDENTIAL_RECHECK_MS &&
        sameHash(checked.hash, credential)
      )
        return Effect.succeed<HostLiveCredentialCheck>("valid");
      const copy = this.#invalidationFailed ? null : this.read({ credential: true }).credential;
      if (
        hostCopyFresh(copy, now) &&
        copy.value.machine_token_hash &&
        sameHash(copy.value.machine_token_hash, credential)
      )
        return Effect.sync(() => this.#credentialChecked(credential, now));
      return this.#storedCredential(hostId, credential).pipe(
        Effect.map((stored) => (stored === "valid" ? this.#credentialChecked(credential, now) : stored)),
      );
    });
  }

  #credentialChecked(credential: string, checkedAt: number): HostLiveCredentialCheck {
    this.#checkedCredential = { hash: credential, checkedAt };
    return "valid";
  }

  #storedCredential(hostId: string, credential: string): Effect.Effect<HostLiveCredentialCheck> {
    const read = (database: D1Database) =>
      Effect.tryPromise(() =>
        database.prepare(HOST_CREDENTIAL).bind(hostId).first<{ machine_token_hash: string | null }>(),
      ).pipe(Effect.map((row) => (row?.machine_token_hash ? sameHash(row.machine_token_hash, credential) : false)));
    return Effect.tryPromise(() => resolveHostD1Truth(this.env)).pipe(
      Effect.flatMap((truth) => {
        const hostTruth = truth === "host" && this.env.HOST_DB ? primaryD1(this.env.HOST_DB) : null;
        return hostTruth
          ? read(hostTruth)
          : read(replicaD1(this.env.DB)).pipe(
              Effect.flatMap((matches) => (matches ? Effect.succeed(true) : read(primaryD1(this.env.DB)))),
            );
      }),
      Effect.map((matches): HostLiveCredentialCheck => (matches ? "valid" : "invalid")),
      Effect.catch(() =>
        Effect.sync(() => console.error("Host live credential check failed.")).pipe(
          Effect.as<HostLiveCredentialCheck>("unknown"),
        ),
      ),
    );
  }

  override async webSocketClose(socket: WebSocket, code: number): Promise<void> {
    closeSocket(socket, code === 1005 || code === 1006 ? 1000 : code);
    await this.#hostLeft(socket);
  }

  override async webSocketError(socket: WebSocket): Promise<void> {
    closeSocket(socket, 1011);
    await this.#hostLeft(socket);
  }

  override async alarm(): Promise<void> {
    const now = Date.now();
    const outboxDueAt = this.#outboxDueAt();
    const outboxDue = outboxDueAt !== null && outboxDueAt <= now;
    const authPushAt = this.#hostTables().authPush.dueAt();
    const authPushDue = authPushAt !== null && authPushAt <= now;
    const presenceDue = this.#presenceDue(now, outboxDue || authPushDue);
    if (authPushDue) await this.#hostTables().authPush.flush(this.env, now, this.authEventFetch());
    if (outboxDue) await this.#flushOutbox(false);
    if (presenceDue) await this.#presenceAlarm();
    await this.#resetAlarm();
  }

  #presenceAt(): number | null | undefined {
    if (this.#presenceDueAt !== undefined) return this.#presenceDueAt;
    return this.#openHostSockets() > 0 || this.#isOffline() ? null : undefined;
  }

  #presenceDue(now: number, otherDue: boolean): boolean {
    const presenceAt = this.#presenceAt();
    if (presenceAt !== undefined) return presenceAt !== null && presenceAt <= now;
    if (!otherDue) return true;
    this.#presenceDueAt = now + HOST_LIVE_OFFLINE_DELAY_MS;
    return false;
  }

  async #resetAlarm(): Promise<void> {
    const current = await this.ctx.storage.getAlarm();
    const due = earliest(this.#outboxDueAt(), this.#hostTables().authPush.dueAt());
    const presenceAt = this.#presenceAt();
    const known = presenceAt === undefined ? HostState.#possiblePresenceAlarm(current) : presenceAt;
    const next = known === null ? due : due === null ? known : Math.min(due, known);
    if (next === null) {
      if (current !== null) await this.ctx.storage.deleteAlarm();
      return;
    }
    if (current !== next) await this.ctx.storage.setAlarm(next);
  }

  static #possiblePresenceAlarm(current: number | null): number | null {
    return current !== null && current <= Date.now() + HOST_LIVE_OFFLINE_DELAY_MS ? current : null;
  }

  async #presenceAlarm(): Promise<void> {
    this.#presenceDueAt = null;
    if (this.#openHostSockets() > 0 || this.#isOffline()) return;
    const hostId = this.#hostId ?? this.ctx.id.name;
    if (!hostId) return;
    const at = Date.now();
    const tables = this.#hostTables();
    if (!tables.presence) {
      this.ctx.storage.sql.exec(PRESENCE_SCHEMA);
      tables.presence = true;
    }
    this.ctx.storage.sql.exec(MARK_OFFLINE, at);
    this.#offlineAt = at;
    await this.#announce(hostId, false, at);
  }

  async #hostLeft(socket: WebSocket): Promise<void> {
    const left = hostLiveSocket(socket);
    if (left) this.#hostId = left.hostId;
    if (this.#openHostSockets(socket) > 0 || this.#isOffline()) return;
    this.#presenceDueAt = Date.now() + HOST_LIVE_OFFLINE_DELAY_MS;
    await this.#resetAlarm();
  }

  protected authEventFetch(): (input: string | URL | Request, init?: RequestInit) => Promise<Response> {
    return (input, init) => fetch(input, init);
  }

  protected truthSource(): HostTruthSource {
    return hostTruthSource(this.env);
  }

  protected outboxGapMs(): number {
    return this.truthSource() === "object" ? HOST_TRUTH_OUTBOX_GAP_MS : 0;
  }

  #outboxDueAt(): number | null {
    const pending = this.#hostTables().truth.pendingSummary();
    if (pending.oldest_queued_at === null) return null;
    const due = Math.max(pending.oldest_queued_at, pending.flushed_at ?? 0) + this.outboxGapMs();
    return this.#retryAt === null ? due : Math.max(due, this.#retryAt);
  }

  #flushOutbox(force: boolean): Promise<number> {
    if (this.#flushing) return this.#flushing;
    const flushing = this.#runFlush(force).finally(() => {
      this.#flushing = null;
    });
    this.#flushing = flushing;
    return flushing;
  }

  async #runFlush(force: boolean): Promise<number> {
    const rows = this.#hostTables().truth.pending(HOST_TRUTH_OUTBOX_ROWS);
    if (rows.length === 0) return 0;
    const startedAt = Date.now();
    const cuts = truthAddBackCuts(this.env);
    const flushed =
      !force && cuts.has("batch")
        ? await this.#copyThroughSink(rows, startedAt)
        : await withHostD1Truth(this.env, () =>
            flushHostTruthOutbox(observedD1(this.env.DB), rows, startedAt, cuts.has("flush"), this.#hostTruth()),
          );
    if (!flushed.copied) {
      if (!force) {
        this.#flushFailures = outboxRetriesSpent(this.#flushFailures) ? 1 : this.#flushFailures + 1;
        this.#retryAt = outboxRetryAt(Date.now(), this.#flushFailures);
      }
      console.error("Host truth outbox flush failed.");
      return 0;
    }
    this.#flushFailures = 0;
    this.#retryAt = null;
    this.#hostTables().truth.flushed(rows, startedAt, flushed.bookmark, flushed.database ?? "main");
    if (flushed.diverged) this.#hostTables().truth.markStale(Date.now());
    return rows.length;
  }

  async #copyThroughSink(rows: readonly HostTruthOutboxRow[], startedAt: number): Promise<OutboxFlush> {
    const sinks = this.env.HOST_COPY_SINK;
    const hostId = rows[0]?.host_id;
    if (sinks && hostId) {
      try {
        return await sinks.get(sinks.idFromName(hostCopySinkName(hostId))).copy(rows);
      } catch {
        console.error("Host copy sink call failed.");
      }
    }
    return await withHostD1Truth(this.env, () =>
      flushHostTruthOutbox(observedD1(this.env.DB), rows, startedAt, true, this.#hostTruth()),
    );
  }

  #hostTruth(): D1Database | undefined {
    return hostD1WriteTruth(this.env) ?? undefined;
  }

  #markOnline(hostId: string): void {
    this.ctx.storage.sql.exec(MARK_ONLINE);
    this.#offlineAt = null;
    this.ctx.waitUntil(this.#announce(hostId, true, Date.now()));
  }

  #announce(hostId: string, online: boolean, at: number): Promise<void> {
    const announced = this.#announcing
      .then(() => withHostD1Truth(this.env, () => runApiEffect(announceHostPresence(this.env, hostId, online, at))))
      .then(
        () => undefined,
        () => undefined,
      );
    this.#announcing = announced;
    return announced;
  }

  #openHostSockets(except?: WebSocket): number {
    return this.ctx.getWebSockets().filter((socket) => socket !== except && socket.readyState === WebSocket.OPEN)
      .length;
  }

  #closeOldestHostSockets(): void {
    const sockets = this.ctx.getWebSockets();
    const extra = sockets.length - HOST_LIVE_SOCKETS_PER_HOST;
    if (extra <= 0) return;
    const oldest = sockets
      .map((socket) => ({ socket, connectedAt: hostLiveSocket(socket)?.connectedAt ?? 0 }))
      .sort((left, right) => left.connectedAt - right.connectedAt)
      .slice(0, extra);
    for (const { socket } of oldest) closeSocket(socket, 1000);
  }

  #currentGeneration(): number {
    if (this.#generation !== undefined) return this.#generation;
    const [row] = this.#hostTables().copy
      ? this.ctx.storage.sql.exec<{ generation: number }>(GENERATION).toArray()
      : [];
    this.#generation = row?.generation ?? 0;
    return this.#generation;
  }

  #ensureSchema(): void {
    const tables = this.#hostTables();
    if (tables.copy) return;
    for (const statement of SCHEMA) this.ctx.storage.sql.exec(statement);
    tables.copy = true;
  }

  #assertUsable(): void {
    if (this.#invalidationFailed) throw new Error("The host state invalidation failed.");
  }

  read(query: HostStateQuery): HostStateSnapshot {
    this.#assertUsable();
    const snapshot = emptySnapshot(this.#currentGeneration());
    if (!this.#hostTables().copy) return snapshot;
    const keys = [
      ...(query.credential ? [CREDENTIAL_KEY] : []),
      ...(query.listing ? [LISTING_KEY] : []),
      ...(query.sessions ?? []).map(sessionKey),
    ];
    if (keys.length === 0) return snapshot;
    const rows = this.ctx.storage.sql
      .exec<{ key: string; value: string; checked_at: number }>(
        COPIES,
        JSON.stringify([...keys, BOOKMARK_KEY, HOST_BOOKMARK_KEY]),
      )
      .toArray();
    for (const row of rows) {
      const checkedAt = row.checked_at;
      if (row.key === CREDENTIAL_KEY) snapshot.credential = { value: JSON.parse(row.value), checkedAt };
      else if (row.key === LISTING_KEY) snapshot.listing = { value: JSON.parse(row.value), checkedAt };
      else if (row.key === BOOKMARK_KEY) snapshot.bookmark = storedBookmark(row.value);
      else if (row.key === HOST_BOOKMARK_KEY) snapshot.hostBookmark = storedBookmark(row.value);
      else snapshot.sessions[row.key.slice(SESSION_KEY_PREFIX.length)] = { value: JSON.parse(row.value), checkedAt };
    }
    return snapshot;
  }

  fill(generation: number, staleBefore: number, entries: HostStateFill): boolean {
    this.#assertUsable();
    if (generation !== this.#currentGeneration()) return false;
    this.#ensureSchema();
    const sql = this.ctx.storage.sql;
    const store = (key: string, copy: HostStateCopy<unknown>) =>
      sql.exec(STORE_COPY, key, JSON.stringify(copy.value), copy.checkedAt);
    this.ctx.storage.transactionSync(() => {
      if (entries.credential) store(CREDENTIAL_KEY, entries.credential);
      if (entries.listing) store(LISTING_KEY, entries.listing);
      if (entries.bookmark) store(BOOKMARK_KEY, entries.bookmark);
      if (entries.hostBookmark) store(HOST_BOOKMARK_KEY, entries.hostBookmark);
      for (const session of entries.sessions ?? []) store(sessionKey(session.value.session_id), session);
      sql.exec(PRUNE_STALE, staleBefore);
      if (entries.sessions?.length) sql.exec(PRUNE_SESSIONS, HOST_STATE_SESSION_COPY_LIMIT);
    });
    return true;
  }

  invalidate(scope: HostStateInvalidation = "all"): number {
    try {
      const previous = this.#currentGeneration();
      this.#ensureSchema();
      const sql = this.ctx.storage.sql;
      const generation = this.ctx.storage.transactionSync(() => {
        const [row] = sql.exec<{ generation: number }>(INVALIDATE).toArray();
        if (scope === "access") sql.exec("DELETE FROM host_copy WHERE key <> ?", LISTING_KEY);
        else sql.exec("DELETE FROM host_copy");
        return row?.generation ?? previous + 1;
      });
      this.#generation = generation;
      this.#invalidationFailed = false;
      return generation;
    } catch (error) {
      this.#invalidationFailed = true;
      throw error;
    }
  }

  syncTruth(snapshot: HostTruthSnapshot): HostTruthApplied {
    return this.#hostTables().truth.apply(snapshot);
  }

  compareTruth(expected: HostTruthExpected, now: number): HostTruthComparison {
    return this.#hostTables().truth.compare(expected, now);
  }

  truthCopy(): HostTruthCopy {
    return this.#hostTables().truth.copy();
  }

  async readTruth(): Promise<HostTruthAnswer> {
    await this.#drainOnRead();
    return this.#hostTables().truth.read();
  }

  async readTruthSession(sessionId: string, now: number): Promise<HostTruthSessionAnswer> {
    await this.#drainOnRead();
    return this.#hostTables().truth.readSession(sessionId, now);
  }

  async readTruthHostSessions(sessionIds: readonly string[], now: number): Promise<HostTruthHostSessionsAnswer> {
    await this.#drainOnRead();
    return this.#hostTables().truth.readHostSessions(sessionIds, now);
  }

  async #drainOnRead(): Promise<void> {
    if (this.truthSource() === "drain") await this.#resetAlarm();
  }

  readTruthMembership(userId: string): HostTruthMembershipAnswer {
    return this.#hostTables().truth.readMembership(userId);
  }

  readTruthMembers(): HostTruthMembersAnswer {
    return this.#hostTables().truth.readMembers();
  }

  readTruthStart(userId: string, authSessionHash: string, now: number): HostTruthStartAnswer {
    return this.#hostTables().truth.readStart(userId, authSessionHash, now);
  }

  restorePoint(at: number | null): Promise<ObjectRestorePoint> {
    return objectRestorePoint(this.ctx.storage, at);
  }

  restoreTo(bookmark: string): Promise<string> {
    return this.ctx.storage.onNextSessionRestoreBookmark(bookmark);
  }

  restart(): void {
    this.ctx.abort(OBJECT_RESTORE_RESTART);
  }

  markTruthStale(at: number): void {
    this.#hostTables().truth.markStale(at);
  }

  async startTruthSession(input: HostTruthStartInput): Promise<HostTruthStarted> {
    const started = this.#hostTables().truth.start(input);
    if (started.state === "valid" && started.created) await this.#resetAlarm();
    return started;
  }

  async endTruthSession(input: HostTruthEndInput): Promise<HostTruthEnded> {
    const ended = this.#hostTables().truth.end(input);
    if (ended.state !== "ended") return ended;
    const pushed = hostAuthPushOn(this.env);
    if (pushed) this.#hostTables().authPush.queue(input.host_id, input.session_id, input.now);
    await this.#resetAlarm();
    return pushed ? { ...ended, pushed } : ended;
  }

  pendingTruth(): HostTruthPending {
    return this.#hostTables().truth.pendingSummary();
  }

  async flushTruth(): Promise<HostTruthPending> {
    await this.#flushOutbox(true);
    await this.#resetAlarm();
    return this.#hostTables().truth.pendingSummary();
  }
}
