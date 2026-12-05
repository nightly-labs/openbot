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
  type AccountLiveFeature,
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
import { Effect, Option, Schema } from "effect";
import { ACCOUNT_LIVE_ACCOUNT_HEADER, accountLiveHostsOn, accountLiveTicketsOn } from "./account-live";
import { D1AuthRepository } from "./d1-auth-repository";
import { withD1ReplicaReads } from "./d1-request-session";
import { runApiEffect } from "./effect-runtime";
import { RemoteControlPlane, RemoteControlPlaneError, type SignedInAccount } from "./remote-control-plane";
import {
  type SessionTruthCheckInput,
  type SessionTruthCheckResult,
  type SessionTruthRead,
  type SessionTruthSnapshot,
  SessionTruthStore,
  type SessionTruthTicketInput,
  type SessionTruthTicketRead,
  type SessionTruthTouch,
} from "./session-truth-store";
import { requireWorkerBindings, type WorkerBindings } from "./types";

const ACCOUNT_LIVE_SOCKET_MAX_AGE_MS = 24 * 60 * 60_000;
const ACCOUNT_LIVE_TICKETS_IN_FLIGHT = 8;
const ACCOUNT_LIVE_HOSTS_IN_FLIGHT = 4;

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

function ticketError(id: string, status: number, code: string): AccountLiveTicketReply {
  return { type: "ticket-error", id, status, code };
}

function hostsError(id: string, status: number, code: string): string {
  return encodeAccountLiveHostsReply({ type: "hosts-error", id, status, code });
}

function accountExpired(account: AccountLiveAccount | undefined): account is undefined {
  return !account || ("until" in account && account.until <= Date.now());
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
  #version: number;
  #schema: boolean;
  #ticketsInFlight = 0;
  #hostsInFlight = 0;
  #bookmark: string | null = null;
  #remote: RemoteControlPlane | null = null;
  #auth: D1AuthRepository | null = null;
  #truth: SessionTruthStore | null = null;
  readonly #madeAt = Date.now();

  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, env);
    this.#schema = ctx.storage.sql.exec(SCHEMA_EXISTS).toArray().length > 0;
    const [row] = this.#schema ? ctx.storage.sql.exec<{ version: number }>(VERSION).toArray() : [];
    this.#version = row?.version ?? 0;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(ACCOUNT_LIVE_PING, ACCOUNT_LIVE_PONG));
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response(null, { status: 426 });
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    const account = requestAccount(request);
    server.serializeAttachment({
      connectedAt: Date.now(),
      ...(account ? { account } : {}),
      ...(wantsPresence(request) ? { presence: true } : {}),
    } satisfies AccountLiveSocket);
    this.#closeOldest();
    const features = this.#features();
    server.send(
      encodeAccountLiveMessage(
        features.length > 0
          ? { type: "state", version: this.#version, features }
          : { type: "state", version: this.#version },
      ),
    );
    return new Response(null, { status: 101, webSocket: client });
  }

  #features(): AccountLiveFeature[] {
    return [
      ...(accountLiveTicketsOn(this.env) ? (["tickets"] as const) : []),
      ...(accountLiveHostsOn(this.env) ? (["hosts"] as const) : []),
    ];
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
      return await runApiEffect(this.#issueTicket(account, request));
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
      const listed = await withD1ReplicaReads(this.env.DB, newerAccountBookmark(this.#bookmark, request.bookmark), () =>
        runApiEffect(this.#listHosts(account)),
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
    this.#auth ??= new D1AuthRepository(this.env.DB);
    return this.#auth;
  }

  #remoteControlPlane(): RemoteControlPlane {
    this.#remote ??= new RemoteControlPlane(requireWorkerBindings(this.env), {
      schedule: (work) => this.ctx.waitUntil(runApiEffect(work).catch(() => undefined)),
      ticketTruth: null,
    });
    return this.#remote;
  }

  override webSocketClose(socket: WebSocket, code: number): void {
    closeSocket(socket, code === 1005 || code === 1006 ? 1000 : code, "");
  }

  override webSocketError(socket: WebSocket): void {
    closeSocket(socket, 1011, "");
  }

  changed(topics: readonly AccountLiveTopic[], bookmark: string | null): number {
    this.#bookmark = newerAccountBookmark(this.#bookmark, bookmark);
    if (!this.#schema) {
      this.ctx.storage.sql.exec(SCHEMA);
      this.#schema = true;
    }
    const [row] = this.ctx.storage.sql.exec<{ version: number }>(NEXT_VERSION).toArray();
    this.#version = row?.version ?? this.#version + 1;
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

  signInRequests(): number {
    let sent = 0;
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(ACCOUNT_LIVE_SIGN_IN_REQUESTS);
        sent += 1;
      } catch {}
    }
    return sent;
  }

  sessionTruthSync(snapshot: SessionTruthSnapshot): void {
    this.#sessionTruth().sync(snapshot);
  }

  sessionTruthTouch(sessionId: string, usedAt: number): SessionTruthTouch {
    return this.#sessionTruth().touch(sessionId, usedAt);
  }

  sessionTruthRead(sessionId: string, now: number): SessionTruthRead {
    return this.#sessionTruth().read(sessionId, now);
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
