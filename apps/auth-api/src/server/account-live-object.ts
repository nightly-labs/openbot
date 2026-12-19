import { DurableObject } from "cloudflare:workers";
import { newerAccountBookmark } from "@openbot/contracts/account-bookmark";
import {
  ACCOUNT_LIVE_CAPS_PARAM,
  ACCOUNT_LIVE_HOSTS_MAX_BYTES,
  ACCOUNT_LIVE_PING,
  ACCOUNT_LIVE_PONG,
  ACCOUNT_LIVE_PRESENCE_CAP,
  ACCOUNT_LIVE_REPLACED_CLOSE_CODE,
  ACCOUNT_LIVE_SESSION_ENDED_CLOSE_CODE,
  ACCOUNT_LIVE_SIGN_IN_REQUESTS,
  ACCOUNT_LIVE_SOCKETS_PER_USER,
  type AccountLiveHostsReply,
  type AccountLiveHostsRequest,
  type AccountLiveTicketReply,
  type AccountLiveTicketRequest,
  type AccountLiveTopic,
  accountLiveCaps,
  decodeAccountLiveHostsRequest,
  decodeAccountLiveTicketRequest,
  encodeAccountLiveHostsReply,
  encodeAccountLiveMessage,
  encodeAccountLivePresence,
  encodeAccountLiveTicketReply,
} from "@openbot/contracts/account-live";
import { EXTENSION_SIGN_IN_TTL_MS, type ExtensionSignInRequests } from "@openbot/contracts/extension-sign-in";
import { Effect, Option, Schema } from "effect";
import {
  ACCOUNT_LIVE_ACCOUNT_HEADER,
  accountLiveFeatures,
  accountLiveHostsOn,
  accountLiveSignInStateOn,
  accountLiveTicketsOn,
  type SignInListRead,
} from "./account-live";
import {
  ACTIVITY_COPY_GAP_MS,
  ACTIVITY_COPY_ROWS,
  type ActivityKind,
  type ActivityRow,
  activityTruthMode,
  copyActivity,
} from "./activity-truth";
import {
  type BillingCopyRead,
  type BillingCopyReadInput,
  type BillingCopySnapshot,
  BillingCopyStore,
  type BillingCopySync,
} from "./billing-copy-store";
import { D1AuthRepository } from "./d1-auth-repository";
import { withD1ReplicaReads } from "./d1-request-session";
import { runApiEffect } from "./effect-runtime";
import { hostCopySinkName } from "./host-copy-sink-shard";
import { hostD1WriteTruth, withHostD1Truth } from "./host-d1";
import { HostListCopy, type HostListCopyReply } from "./host-list-copy";
import { outboxRetriesSpent, outboxRetryAt } from "./host-truth-outbox";
import { OBJECT_RESTORE_RESTART, type ObjectRestorePoint, objectRestorePoint } from "./object-restore-point";
import { observedD1 } from "./observed-d1";
import { RemoteControlPlane, RemoteControlPlaneError, type SignedInAccount } from "./remote-control-plane";
import { sessionActivity } from "./session-truth";
import {
  type SessionTruthAuthRow,
  type SessionTruthCheckInput,
  type SessionTruthCheckResult,
  type SessionTruthRead,
  type SessionTruthSnapshot,
  SessionTruthStore,
  type SessionTruthTicketInput,
  type SessionTruthTicketRead,
  type SessionTruthTouch,
  type SessionTruthWatchRead,
} from "./session-truth-store";
import { truthAddBackCuts } from "./truth-add-back-cuts";
import { type AuthUser, requireWorkerBindings, type WorkerBindings } from "./types";

const ACCOUNT_LIVE_SOCKET_MAX_AGE_MS = 24 * 60 * 60_000;
const ACCOUNT_LIVE_TICKETS_IN_FLIGHT = 8;
const SESSION_TRUTH_PRUNE_EVERY_MS = 24 * 60 * 60_000;
const ACCOUNT_LIVE_HOSTS_IN_FLIGHT = 4;
const SIGN_IN_LIST_FRESH_MS = 60_000;
const SIGN_IN_LIST_STORED_MS = 24 * 60 * 60_000;

const AccountLiveAccountSchema = Schema.Union([
  Schema.Struct({ authSessionHash: Schema.String, browser: Schema.Boolean }),
  Schema.Struct({ authSessionId: Schema.String, userId: Schema.String, until: Schema.Number }),
]);

export type AccountLiveAccount = typeof AccountLiveAccountSchema.Type;

interface AccountLiveSocket {
  connectedAt: number;
  account?: AccountLiveAccount;
  presence?: true;
}

const SCHEMA_EXISTS = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'live_state'";
const SCHEMA =
  "CREATE TABLE IF NOT EXISTS live_state (slot INTEGER PRIMARY KEY CHECK (slot = 1), version INTEGER NOT NULL)";
const VERSION = "SELECT version FROM live_state WHERE slot = 1";
const NEXT_VERSION = `INSERT INTO live_state(slot, version) VALUES (1, 1)
ON CONFLICT(slot) DO UPDATE SET version = live_state.version + 1
RETURNING version`;
const SIGN_IN_NOTICE_EXISTS = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sign_in_notice'";
const SIGN_IN_NOTICE_SCHEMA =
  "CREATE TABLE IF NOT EXISTS sign_in_notice (slot INTEGER PRIMARY KEY CHECK (slot = 1), at INTEGER NOT NULL)";
const SIGN_IN_NOTICE_AT = "SELECT at FROM sign_in_notice WHERE slot = 1";
const SIGN_IN_NOTICE_SET = `INSERT INTO sign_in_notice(slot, at) VALUES (1, ?)
ON CONFLICT(slot) DO UPDATE SET at = excluded.at`;
const SIGN_IN_LIST_EXISTS = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sign_in_list'";
const SIGN_IN_LIST_SCHEMA =
  "CREATE TABLE IF NOT EXISTS sign_in_list (slot INTEGER PRIMARY KEY CHECK (slot = 1), empty_at INTEGER, bookmark TEXT)";
const SIGN_IN_LIST_ROW = "SELECT empty_at, bookmark FROM sign_in_list WHERE slot = 1";
const SIGN_IN_LIST_SET = `INSERT INTO sign_in_list(slot, empty_at, bookmark) VALUES (1, ?, ?)
ON CONFLICT(slot) DO UPDATE SET empty_at = excluded.empty_at, bookmark = excluded.bookmark`;
const EMPTY_SIGN_IN_LIST: ExtensionSignInRequests = { requests: [], snoozedUntil: null };

const decodeSocketInfo = Schema.decodeUnknownOption(
  Schema.Struct({
    connectedAt: Schema.Number,
    account: Schema.optionalKey(AccountLiveAccountSchema),
    presence: Schema.optionalKey(Schema.Literal(true)),
  }),
);
const decodeAccount = Schema.decodeUnknownOption(Schema.fromJsonString(AccountLiveAccountSchema));

function socketInfo(socket: WebSocket): AccountLiveSocket {
  return Option.getOrElse(decodeSocketInfo(socket.deserializeAttachment()), () => ({ connectedAt: 0 }));
}

function requestAccount(request: Request): AccountLiveAccount | undefined {
  const header = request.headers.get(ACCOUNT_LIVE_ACCOUNT_HEADER);
  return header === null ? undefined : Option.getOrUndefined(decodeAccount(header));
}

function wantsPresence(request: Request): boolean {
  return accountLiveCaps(new URL(request.url).searchParams.get(ACCOUNT_LIVE_CAPS_PARAM)).has(ACCOUNT_LIVE_PRESENCE_CAP);
}

function signedInAccount(account: AccountLiveAccount): SignedInAccount {
  return "authSessionHash" in account
    ? { authSessionHash: account.authSessionHash }
    : { authSessionId: account.authSessionId, userId: account.userId };
}

function endedSessions(snapshot: SessionTruthSnapshot, now: number): readonly SessionTruthAuthRow[] {
  return snapshot.auth.filter((row) => row.revokedAt !== null || row.expiresAt <= now);
}

function accountEnded(
  account: AccountLiveAccount,
  snapshot: SessionTruthSnapshot,
  ended: readonly SessionTruthAuthRow[],
): boolean {
  if (!snapshot.userExists) return true;
  return "authSessionHash" in account
    ? ended.some((row) => row.tokenHash === account.authSessionHash)
    : ended.some((row) => row.id === account.authSessionId);
}

function earliest(left: number | null, right: number | null): number | null {
  if (left === null) return right;
  return right === null ? left : Math.min(left, right);
}

function ticketError(id: string, status: number, code: string): AccountLiveTicketReply {
  return { type: "ticket-error", id, status, code };
}

function hostsError(id: string, status: number, code: string): string {
  return encodeAccountLiveHostsReply({ type: "hosts-error", id, status, code });
}

function accountExpired(account: AccountLiveAccount | undefined): account is undefined {
  return !account || ("until" in account && account.until <= Date.now());
}

function currentSignInList(listed: ExtensionSignInRequests, now: number): ExtensionSignInRequests {
  return {
    requests: listed.requests.filter((request) => request.expiresAt > now),
    snoozedUntil: listed.snoozedUntil !== null && listed.snoozedUntil > now ? listed.snoozedUntil : null,
  };
}

function emptySignInList(listed: ExtensionSignInRequests): boolean {
  return listed.requests.length === 0 && listed.snoozedUntil === null;
}

function sendSafely(socket: WebSocket, message: string): void {
  try {
    socket.send(message);
  } catch {}
}

function closeSocket(socket: WebSocket, code: number, reason: string): void {
  try {
    socket.close(code, reason);
  } catch {}
}

export class AccountLive extends DurableObject<WorkerBindings> {
  #version: number | undefined;
  #schema = false;
  #ticketsInFlight = 0;
  #hostsInFlight = 0;
  #bookmark: string | null = null;
  #remote: RemoteControlPlane | null = null;
  #remoteHostTruth: D1Database | null = null;
  #auth: D1AuthRepository | null = null;
  #authHostTruth: D1Database | null = null;
  #truth: SessionTruthStore | null = null;
  #billingCopy: BillingCopyStore | null = null;
  #signInNoticeAt: number | null | undefined;
  readonly #signInListEpoch = crypto.randomUUID();
  #signInListChanges = 0;
  #signInListed: { readonly at: number; readonly listed: ExtensionSignInRequests } | null = null;
  #signInListBookmark: string | null = null;
  #signInStore: { readonly emptyAt: number | null } | null | undefined;
  #pruneArmed = false;
  #pruneAt: number | null | undefined;
  #copyFailures = 0;
  #copyRetryAt: number | null = null;
  #copiedAt: number | null = null;
  #copying: Promise<void> | null = null;
  readonly #madeAt = Date.now();
  readonly #hostListCopy = new HostListCopy({
    read: (user, bookmark) =>
      withHostD1Truth(this.env, () =>
        withD1ReplicaReads(this.env.DB, newerAccountBookmark(this.#bookmark, bookmark), () =>
          runApiEffect(this.#remoteControlPlane().listHostsWithTransfers(user)),
        ),
      ).then((listed) => ({ body: listed.value, bookmark: listed.bookmark })),
  });

  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(ACCOUNT_LIVE_PING, ACCOUNT_LIVE_PONG));
  }

  #currentVersion(): number {
    if (this.#version !== undefined) return this.#version;
    const sql = this.ctx.storage.sql;
    this.#schema = sql.exec(SCHEMA_EXISTS).toArray().length > 0;
    const [row] = this.#schema ? sql.exec<{ version: number }>(VERSION).toArray() : [];
    this.#version = row?.version ?? 0;
    return this.#version;
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response(null, { status: 426 });
    const version = this.#currentVersion();
    const features = accountLiveFeatures(this.env);
    const waiting = features.includes("sign-in-requests") && this.#signInWaiting(Date.now());
    const state = encodeAccountLiveMessage(
      features.length > 0 ? { type: "state", version, features } : { type: "state", version },
    );
    const account = requestAccount(request);
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      connectedAt: Date.now(),
      ...(account ? { account } : {}),
      ...(wantsPresence(request) ? { presence: true } : {}),
    } satisfies AccountLiveSocket);
    this.#closeOldest();
    server.send(state);
    if (waiting) server.send(ACCOUNT_LIVE_SIGN_IN_REQUESTS);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const hosts = accountLiveHostsOn(this.env) ? decodeAccountLiveHostsRequest(message) : null;
    if (hosts) {
      sendSafely(socket, await this.#hostsReply(socketInfo(socket).account, hosts));
      return;
    }
    if (!accountLiveTicketsOn(this.env)) return;
    const request = decodeAccountLiveTicketRequest(message);
    if (!request) return;
    sendSafely(socket, encodeAccountLiveTicketReply(await this.#ticketReply(socketInfo(socket).account, request)));
  }

  async #ticketReply(
    account: AccountLiveAccount | undefined,
    request: AccountLiveTicketRequest,
  ): Promise<AccountLiveTicketReply> {
    if (accountExpired(account)) return ticketError(request.id, 401, "sign_in_required");
    if (this.#ticketsInFlight >= ACCOUNT_LIVE_TICKETS_IN_FLIGHT) return ticketError(request.id, 429, "rate_limited");
    this.#ticketsInFlight += 1;
    try {
      return await withHostD1Truth(this.env, () => runApiEffect(this.#issueTicket(account, request)));
    } catch (error) {
      if (error instanceof RemoteControlPlaneError) return ticketError(request.id, error.status, error.code);
      console.error("Account live ticket failed.");
      return ticketError(request.id, 503, "service_unavailable");
    } finally {
      this.#ticketsInFlight -= 1;
    }
  }

  #issueTicket(account: AccountLiveAccount, request: AccountLiveTicketRequest) {
    const remote = this.#remoteControlPlane();
    return Effect.gen(function* () {
      const signedIn = yield* remote.findSignedInSession({
        ...signedInAccount(account),
        sessionId: request.sessionId,
        boundToAuthSession: "browser" in account && account.browser,
      });
      if (!signedIn) return ticketError(request.id, 401, "sign_in_required");
      const issued = yield* remote.issueSignedInSessionTicket(signedIn, request.clientPublicKey);
      return {
        type: "ticket",
        id: request.id,
        ticket: issued.ticket,
        expiresAt: issued.expiresAt,
        signalUrl: issued.signalUrl,
      } satisfies AccountLiveTicketReply;
    });
  }

  async #hostsReply(account: AccountLiveAccount | undefined, request: AccountLiveHostsRequest): Promise<string> {
    if (accountExpired(account)) return hostsError(request.id, 401, "unauthorized");
    if (this.#hostsInFlight >= ACCOUNT_LIVE_HOSTS_IN_FLIGHT) return hostsError(request.id, 429, "rate_limited");
    this.#hostsInFlight += 1;
    try {
      const listed = await withHostD1Truth(this.env, () =>
        withD1ReplicaReads(this.env.DB, newerAccountBookmark(this.#bookmark, request.bookmark), () =>
          runApiEffect(this.#listHosts(account)),
        ),
      );
      if (!listed.value) return hostsError(request.id, 401, "unauthorized");
      const reply = encodeAccountLiveHostsReply({
        type: "hosts",
        id: request.id,
        body: listed.value,
        bookmark: listed.bookmark,
      } satisfies AccountLiveHostsReply);
      if (new TextEncoder().encode(reply).byteLength > ACCOUNT_LIVE_HOSTS_MAX_BYTES)
        return hostsError(request.id, 413, "too_large");
      return reply;
    } catch (error) {
      if (error instanceof RemoteControlPlaneError) return hostsError(request.id, error.status, error.code);
      console.error("Account live server list failed.");
      return hostsError(request.id, 503, "service_unavailable");
    } finally {
      this.#hostsInFlight -= 1;
    }
  }

  #listHosts(account: AccountLiveAccount) {
    const auth = this.#authRepository();
    const remote = this.#remoteControlPlane();
    return Effect.gen(function* () {
      const now = Date.now();
      const user =
        "authSessionHash" in account
          ? yield* auth.authenticateTokenHash(account.authSessionHash, now, "replica")
          : yield* auth.authenticateSessionId(account.authSessionId, account.userId, now, "replica");
      if (!user) return null;
      return yield* remote.listHostsWithTransfers(user);
    });
  }

  #authRepository(): D1AuthRepository {
    const hostTruth = hostD1WriteTruth(this.env);
    if (this.#auth && this.#authHostTruth !== hostTruth) this.#auth = null;
    this.#authHostTruth = hostTruth;
    this.#auth ??=
      activityTruthMode(this.env) === "object"
        ? new D1AuthRepository(observedD1(this.env.DB), {
            activity: sessionActivity(this.env, (work) =>
              this.ctx.waitUntil(runApiEffect(work).catch(() => undefined)),
            ),
            hostTruth,
          })
        : new D1AuthRepository(observedD1(this.env.DB), { hostTruth });
    return this.#auth;
  }

  #remoteControlPlane(): RemoteControlPlane {
    const hostTruth = hostD1WriteTruth(this.env);
    if (this.#remote && this.#remoteHostTruth !== hostTruth) this.#remote = null;
    this.#remoteHostTruth = hostTruth;
    this.#remote ??= new RemoteControlPlane(requireWorkerBindings(this.env), {
      schedule: (work) => this.ctx.waitUntil(runApiEffect(work).catch(() => undefined)),
      localTicketAccount: {
        owns: (userId) => this.env.ACCOUNT_LIVE?.idFromName(userId).equals(this.ctx.id) ?? false,
        read: (input, now) => this.#sessionTruth().ticketRead(input, now),
      },
    });
    return this.#remote;
  }

  override webSocketClose(socket: WebSocket, code: number): void {
    closeSocket(socket, code === 1005 || code === 1006 ? 1000 : code, "");
  }

  override webSocketError(socket: WebSocket): void {
    closeSocket(socket, 1011, "");
  }

  hostList(user: AuthUser, bookmark: string | null): Promise<HostListCopyReply> {
    return this.#hostListCopy.list(user, bookmark, Date.now());
  }

  changed(topics: readonly AccountLiveTopic[], bookmark: string | null): number {
    const previous = this.#currentVersion();
    this.#bookmark = newerAccountBookmark(this.#bookmark, bookmark);
    if (topics.includes("servers") || topics.includes("profile")) this.#hostListCopy.clear();
    if (!this.#schema) {
      this.ctx.storage.sql.exec(SCHEMA);
      this.#schema = true;
    }
    const [row] = this.ctx.storage.sql.exec<{ version: number }>(NEXT_VERSION).toArray();
    this.#version = row?.version ?? previous + 1;
    const message = encodeAccountLiveMessage({ type: "changed", version: this.#version, topics, bookmark });
    const expiredBefore = Date.now() - ACCOUNT_LIVE_SOCKET_MAX_AGE_MS;
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(message);
      } catch {
        continue;
      }
      if (socketInfo(socket).connectedAt < expiredBefore)
        closeSocket(socket, ACCOUNT_LIVE_SESSION_ENDED_CLOSE_CODE, "Check the session again.");
    }
    return this.#version;
  }

  presence(host: string, online: boolean, at: number): number {
    const message = encodeAccountLivePresence({ type: "presence", host, online, at });
    let sent = 0;
    for (const socket of this.ctx.getWebSockets()) {
      if (!socketInfo(socket).presence) continue;
      try {
        socket.send(message);
        sent += 1;
      } catch {}
    }
    return sent;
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

  signInRequests(bookmark: string | null = null): number {
    this.#signInListChanges += 1;
    this.#signInListed = null;
    const stored = this.#signInStored();
    this.#signInListBookmark = newerAccountBookmark(this.#signInListBookmark, bookmark);
    if (stored) this.#storeSignInList(null);
    if (accountLiveSignInStateOn(this.env)) this.#noteSignInRequest(Date.now());
    let sent = 0;
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(ACCOUNT_LIVE_SIGN_IN_REQUESTS);
        sent += 1;
      } catch {}
    }
    return sent;
  }

  signInList(now: number, store = false): SignInListRead {
    const cached = this.#signInListed;
    const fresh = cached !== null && now >= cached.at && now - cached.at < SIGN_IN_LIST_FRESH_MS;
    const stored = store && !fresh && this.#signInStoredEmpty(now);
    return {
      version: this.#signInListVersion(),
      listed: fresh ? currentSignInList(cached.listed, now) : stored ? EMPTY_SIGN_IN_LIST : null,
      bookmark: this.#signInListBookmark,
    };
  }

  signInListed(version: string, listed: ExtensionSignInRequests, now: number, store = false): boolean {
    if (version !== this.#signInListVersion()) return false;
    this.#signInListed = { at: now, listed };
    if (!store) return true;
    if (emptySignInList(listed)) this.#storeSignInList(now);
    else if (typeof this.#signInStored()?.emptyAt === "number") this.#storeSignInList(null);
    return true;
  }

  signInPending(id: string, bookmark: string | null, now: number): boolean {
    const listed = this.signInList(now, true).listed;
    if (listed === null || listed.requests.some((request) => request.id === id)) return false;
    this.signInRequests(bookmark);
    return true;
  }

  #signInStoredEmpty(now: number): boolean {
    const at = this.#signInStored()?.emptyAt;
    return typeof at === "number" && now >= at && now - at < SIGN_IN_LIST_STORED_MS;
  }

  #signInStored(): { readonly emptyAt: number | null } | null {
    if (this.#signInStore === undefined) {
      const sql = this.ctx.storage.sql;
      const exists = sql.exec(SIGN_IN_LIST_EXISTS).toArray().length > 0;
      const [row] = exists
        ? sql.exec<{ empty_at: number | null; bookmark: string | null }>(SIGN_IN_LIST_ROW).toArray()
        : [];
      this.#signInListBookmark = newerAccountBookmark(this.#signInListBookmark, row?.bookmark ?? null);
      this.#signInStore = exists ? { emptyAt: row?.empty_at ?? null } : null;
    }
    return this.#signInStore;
  }

  #storeSignInList(emptyAt: number | null): void {
    const sql = this.ctx.storage.sql;
    if (!this.#signInStored()) sql.exec(SIGN_IN_LIST_SCHEMA);
    sql.exec(SIGN_IN_LIST_SET, emptyAt, this.#signInListBookmark);
    this.#signInStore = { emptyAt };
  }

  #signInListVersion(): string {
    return `${this.#signInListEpoch}:${this.#signInListChanges}`;
  }

  #signInWaiting(now: number): boolean {
    if (this.#signInNoticeAt === undefined) {
      const sql = this.ctx.storage.sql;
      const exists = sql.exec(SIGN_IN_NOTICE_EXISTS).toArray().length > 0;
      const [row] = exists ? sql.exec<{ at: number }>(SIGN_IN_NOTICE_AT).toArray() : [];
      this.#signInNoticeAt = row?.at ?? null;
    }
    return this.#signInNoticeAt !== null && now - this.#signInNoticeAt < EXTENSION_SIGN_IN_TTL_MS;
  }

  #noteSignInRequest(now: number): void {
    const sql = this.ctx.storage.sql;
    if (typeof this.#signInNoticeAt !== "number") sql.exec(SIGN_IN_NOTICE_SCHEMA);
    sql.exec(SIGN_IN_NOTICE_SET, now);
    this.#signInNoticeAt = now;
  }

  async sessionTruthSync(snapshot: SessionTruthSnapshot): Promise<void> {
    this.#sessionTruth().sync(snapshot);
    this.#closeEndedSessions(snapshot);
    await this.#armPrune();
  }

  sessionTruthTouch(sessionId: string, usedAt: number): SessionTruthTouch {
    return this.#sessionTruth().touch(sessionId, usedAt);
  }

  async sessionTruthUse(kind: ActivityKind, id: string, usedAt: number): Promise<SessionTruthTouch> {
    const touch = this.#sessionTruth().use(kind, id, usedAt);
    if (touch === "updated") await this.#armActivityCopy();
    return touch;
  }

  sessionTruthRead(sessionId: string, now: number): SessionTruthRead & { readonly ageMs: number } {
    return { ...this.#sessionTruth().read(sessionId, now), ageMs: Date.now() - this.#madeAt };
  }

  sessionTruthWatchRead(tokenHash: string, now: number): SessionTruthWatchRead {
    return this.#sessionTruth().watchRead(tokenHash, now);
  }

  override async alarm(): Promise<void> {
    const copyAt = this.#activityCopyAt();
    const copyDue = copyAt !== null && copyAt <= Date.now();
    if (copyDue) await this.#copyActivity();
    const now = Date.now();
    if (!copyDue || this.#pruneAt === undefined || (this.#pruneAt !== null && this.#pruneAt <= now)) {
      this.#pruneArmed = this.#sessionTruth().prune(now);
      this.#pruneAt = this.#pruneArmed ? now + SESSION_TRUTH_PRUNE_EVERY_MS : null;
    }
    const next = earliest(this.#activityCopyAt(), this.#pruneAt ?? null);
    if (next !== null) await this.ctx.storage.setAlarm(next);
  }

  #activityCopyAt(): number | null {
    const queuedAt = this.#sessionTruth().activityQueuedAt();
    if (queuedAt === null) return null;
    const due = Math.max(queuedAt, this.#copiedAt ?? 0) + ACTIVITY_COPY_GAP_MS;
    return this.#copyRetryAt === null ? due : Math.max(due, this.#copyRetryAt);
  }

  async #armActivityCopy(): Promise<void> {
    const due = this.#activityCopyAt();
    if (due === null) return;
    const current = await this.ctx.storage.getAlarm();
    if (current === null || current > due) await this.ctx.storage.setAlarm(due);
  }

  #copyActivity(): Promise<void> {
    if (this.#copying) return this.#copying;
    const copying = this.#runActivityCopy().finally(() => {
      this.#copying = null;
    });
    this.#copying = copying;
    return copying;
  }

  async #runActivityCopy(): Promise<void> {
    const rows = this.#sessionTruth().activityRows(ACTIVITY_COPY_ROWS);
    if (rows.length === 0) return;
    const startedAt = Date.now();
    if (!(await this.#copyActivityRows(rows))) {
      this.#copyFailures = outboxRetriesSpent(this.#copyFailures) ? 1 : this.#copyFailures + 1;
      this.#copyRetryAt = outboxRetryAt(Date.now(), this.#copyFailures);
      console.error("Activity copy failed.");
      return;
    }
    this.#copyFailures = 0;
    this.#copyRetryAt = null;
    this.#copiedAt = startedAt;
    this.#sessionTruth().activityCopied(rows);
  }

  async #copyActivityRows(rows: readonly ActivityRow[]): Promise<boolean> {
    const sinks = this.env.HOST_COPY_SINK;
    const shardKey = rows[0]?.id;
    if (sinks && shardKey && truthAddBackCuts(this.env).has("activity")) {
      try {
        return await sinks.get(sinks.idFromName(hostCopySinkName(shardKey))).activity(rows);
      } catch {
        console.error("Activity copy sink call failed.");
      }
    }
    return await copyActivity(this.env.DB, rows);
  }

  async #armPrune(): Promise<void> {
    if (this.#pruneArmed) return;
    this.#pruneArmed = true;
    const pruneAt = Date.now() + SESSION_TRUTH_PRUNE_EVERY_MS;
    this.#pruneAt = pruneAt;
    try {
      const current = await this.ctx.storage.getAlarm();
      if (current === null || current > pruneAt) await this.ctx.storage.setAlarm(pruneAt);
    } catch {
      this.#pruneArmed = false;
      this.#pruneAt = undefined;
    }
  }

  sessionTruthTicket(input: SessionTruthTicketInput, now: number): SessionTruthTicketRead {
    return this.#sessionTruth().ticketRead(input, now);
  }

  sessionTruthStale(at: number): void {
    this.#sessionTruth().markStale(at);
  }

  sessionTruthCheck(input: SessionTruthCheckInput): SessionTruthCheckResult & { readonly ageMs: number } {
    return { ...this.#sessionTruth().check(input), ageMs: Date.now() - this.#madeAt };
  }

  sessionTruthPing(): boolean {
    return true;
  }

  #sessionTruth(): SessionTruthStore {
    this.#truth ??= new SessionTruthStore(this.ctx.storage);
    return this.#truth;
  }

  billingCopySync(snapshot: BillingCopySnapshot): BillingCopySync {
    return this.#billingCopyStore().sync(snapshot);
  }

  billingCopyRead(input: BillingCopyReadInput): BillingCopyRead {
    return this.#billingCopyStore().read(input);
  }

  billingCopyStale(at: number): void {
    this.#billingCopyStore().markStale(at);
  }

  #billingCopyStore(): BillingCopyStore {
    this.#billingCopy ??= new BillingCopyStore(this.ctx.storage);
    return this.#billingCopy;
  }

  #closeEndedSessions(snapshot: SessionTruthSnapshot): void {
    const ended = endedSessions(snapshot, Date.now());
    if (snapshot.userExists && ended.length === 0) return;
    for (const socket of this.ctx.getWebSockets()) {
      const account = socketInfo(socket).account;
      if (account && accountEnded(account, snapshot, ended))
        closeSocket(socket, ACCOUNT_LIVE_SESSION_ENDED_CLOSE_CODE, "Check the session again.");
    }
  }

  #closeOldest(): void {
    const sockets = this.ctx.getWebSockets();
    const extra = sockets.length - ACCOUNT_LIVE_SOCKETS_PER_USER;
    if (extra <= 0) return;
    const oldest = sockets
      .map((socket) => ({ socket, connectedAt: socketInfo(socket).connectedAt }))
      .sort((left, right) => left.connectedAt - right.connectedAt)
      .slice(0, extra);
    for (const { socket } of oldest)
      closeSocket(socket, ACCOUNT_LIVE_REPLACED_CLOSE_CODE, "A newer connection replaced this one.");
  }
}
