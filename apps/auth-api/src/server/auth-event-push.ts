import {
  AUTH_EVENT_STORE_HEADER,
  AUTH_EVENT_STORE_VERSION,
  AUTH_EVENT_STORED_HEADER,
} from "@openbot/contracts/signal-protocol/auth-events";
import { Effect, Result, Schema } from "effect";
import { hmacSha256 } from "./crypto";
import { replicaD1 } from "./observed-d1";
import type { WorkerBindings } from "./types";

export type AuthEventPushMode = "off" | "on";

export type AuthEventOutbox = "main" | "host";

export function outboxSql(outbox: AuthEventOutbox, sql: string): string {
  return outbox === "host" ? sql.replaceAll("remote_auth_events", "host_auth_events") : sql;
}

export const AUTH_EVENT_RETRY_MS = 60_000;
export const AUTH_EVENT_SEND_CONCURRENCY = 6;
export const REMOTE_AUTH_EVENT_DELIVERED = Number.MAX_SAFE_INTEGER;

const AUTH_EVENT_SEND_TIMEOUT_MS = 5_000;

export type AuthEventFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

class AuthEventSendError extends Schema.TaggedError<AuthEventSendError>()("AuthEventSendError", {}) {}

export class HostRemoteSessionEndError extends Schema.TaggedError<HostRemoteSessionEndError>()(
  "HostRemoteSessionEndError",
  {},
) {}

export interface EndedRemoteSession {
  readonly host_id: string;
  readonly session_id: string;
}

export interface RevokeBatchRow {
  readonly host_id?: string;
  readonly session_id?: string;
  readonly id?: string;
  readonly user_id?: string;
}

interface PushedSessionEnds {
  readonly kept: readonly D1PreparedStatement[];
  readonly committed: (missed: boolean) => Effect.Effect<void>;
}

export interface RemoteSessionEndPush {
  readonly push: (
    database: D1Database,
    sessions: readonly EndedRemoteSession[],
    now: number,
    outbox?: AuthEventOutbox,
  ) => Effect.Effect<PushedSessionEnds>;
}

export interface RevokedAccountSession {
  readonly user_id: string;
  readonly token_hash: string;
}

export interface AuthEventSender {
  readonly webhookUrls: readonly string[];
  readonly webhookSecret: string | null;
  readonly fetch: AuthEventFetch;
  readonly now: number;
}

export interface PushedAuthEvents {
  readonly kept: readonly D1PreparedStatement[];
  readonly retryAt: number | null;
}

export function authEventPushMode(bindings: Pick<WorkerBindings, "AUTH_EVENT_PUSH">): AuthEventPushMode {
  return bindings.AUTH_EVENT_PUSH?.trim() === "on" ? "on" : "off";
}

export function remoteAuthWebhookUrls(
  bindings: Pick<WorkerBindings, "REMOTE_AUTH_WEBHOOK_URL" | "REMOTE_AUTH_WEBHOOK_URLS">,
): string[] {
  const urls = (bindings.REMOTE_AUTH_WEBHOOK_URLS ?? "")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);
  if (urls.length > 0) return [...new Set(urls)];
  const url = bindings.REMOTE_AUTH_WEBHOOK_URL?.trim();
  return url ? [url] : [];
}

export function remoteAuthWebhookSecret(bindings: Pick<WorkerBindings, "REMOTE_AUTH_WEBHOOK_SECRET">): string | null {
  return bindings.REMOTE_AUTH_WEBHOOK_SECRET?.trim() || null;
}

export function remoteSessionEndedPayload(session: EndedRemoteSession): string {
  return JSON.stringify({ type: "remote-session-ended", hostId: session.host_id, sessionId: session.session_id });
}

export interface RemoteSessionScope {
  readonly where: string;
  readonly binds: readonly (string | number)[];
}

export function boundRemoteSessions(revoking: string, binds: readonly (string | number)[]): RemoteSessionScope {
  return {
    where: `user_id = (SELECT user_id FROM auth_sessions WHERE ${revoking} AND revoked_at IS NULL LIMIT 1)
          AND ended_at IS NULL
          AND (auth_session_hash IS NULL
            OR auth_session_hash = (SELECT token_hash FROM auth_sessions WHERE ${revoking} AND revoked_at IS NULL LIMIT 1))`,
    binds: [...binds, ...binds],
  };
}

export const REVOKED_ACCOUNT_SESSIONS_SQL =
  "SELECT user_id, token_hash FROM auth_sessions WHERE id IN (SELECT value FROM json_each(?))";

export function revokedAccountRemoteSessions(revoked: readonly RevokedAccountSession[]): RemoteSessionScope {
  return {
    where: `user_id IN (SELECT value FROM json_each(?)) AND ended_at IS NULL
          AND (auth_session_hash IS NULL OR auth_session_hash IN (SELECT value FROM json_each(?)))`,
    binds: [
      JSON.stringify([...new Set(revoked.map((session) => session.user_id))]),
      JSON.stringify([...new Set(revoked.map((session) => session.token_hash))]),
    ],
  };
}

export function listedRemoteSessions(sessionIds: readonly string[]): RemoteSessionScope {
  return {
    where: "session_id IN (SELECT value FROM json_each(?)) AND ended_at IS NULL",
    binds: [JSON.stringify(sessionIds)],
  };
}

export function userRemoteSessions(userId: string): RemoteSessionScope {
  return { where: "user_id = ? AND ended_at IS NULL", binds: [userId] };
}

export function openRemoteSessionsStatement(database: D1Database, scope: RemoteSessionScope): D1PreparedStatement {
  return database.prepare(`SELECT host_id, session_id FROM remote_sessions WHERE ${scope.where}`).bind(...scope.binds);
}

export function missedRemoteSessionEndsStatement(
  database: D1Database,
  scope: RemoteSessionScope,
  pushed: readonly EndedRemoteSession[],
  now: number,
  outbox: AuthEventOutbox = "main",
): D1PreparedStatement {
  return database
    .prepare(
      outboxSql(
        outbox,
        `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
       SELECT lower(hex(randomblob(16))),
              json_object('type', 'remote-session-ended', 'hostId', host_id, 'sessionId', session_id),
              ?, 0, ?
         FROM remote_sessions
        WHERE ${scope.where} AND session_id NOT IN (SELECT value FROM json_each(?))`,
      ),
    )
    .bind(now, now, ...scope.binds, JSON.stringify(pushed.map((session) => session.session_id)));
}

export function endRemoteSessionsStatement(
  database: D1Database,
  scope: RemoteSessionScope,
  now: number,
): D1PreparedStatement {
  return database
    .prepare(`UPDATE remote_sessions SET ended_at = ? WHERE ${scope.where} RETURNING host_id, session_id`)
    .bind(now, ...scope.binds);
}

function hostCall<A>(operation: () => Promise<A>): Effect.Effect<A, HostRemoteSessionEndError> {
  return Effect.tryPromise({ try: operation, catch: () => new HostRemoteSessionEndError({}) });
}

export const endRemoteSessionsOnHost = Effect.fn("AuthEventPush.endRemoteSessionsOnHost")(function* (
  hosts: D1Database,
  push: RemoteSessionEndPush | null,
  scope: RemoteSessionScope,
  now: number,
) {
  const open = push
    ? ((yield* hostCall(() => openRemoteSessionsStatement(replicaD1(hosts), scope).all<EndedRemoteSession>()))
        .results ?? [])
    : [];
  const pushed = push ? yield* push.push(hosts, open, now, "host") : null;
  const [missed, ended] = (yield* hostCall(() =>
    hosts.batch<EndedRemoteSession>([
      ...(pushed?.kept ?? []),
      missedRemoteSessionEndsStatement(hosts, scope, open, now, "host"),
      endRemoteSessionsStatement(hosts, scope, now),
    ]),
  )).slice(-2);
  if (pushed) yield* pushed.committed((missed?.meta.changes ?? 0) > 0);
  return ended?.results ?? [];
});

export const sendAuthEvent = Effect.fn("AuthEventPush.send")(function* (
  sender: Pick<AuthEventSender, "webhookSecret" | "fetch" | "now">,
  url: string,
  payload: string,
  store: boolean,
  deadline: AbortSignal = AbortSignal.timeout(AUTH_EVENT_SEND_TIMEOUT_MS),
) {
  if (!sender.webhookSecret) return yield* new AuthEventSendError({});
  const timestamp = Math.floor(sender.now / 1_000).toString();
  const signature = yield* hmacSha256(sender.webhookSecret, `${timestamp}.${payload}`).pipe(
    Effect.mapError(() => new AuthEventSendError({})),
  );
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "OpenBot-Timestamp": timestamp,
    "OpenBot-Signature": signature,
  };
  if (store) headers[AUTH_EVENT_STORE_HEADER] = AUTH_EVENT_STORE_VERSION;
  const response = yield* Effect.tryPromise({
    try: (signal) =>
      sender.fetch(url, {
        method: "POST",
        headers,
        body: payload,
        signal: AbortSignal.any([signal, deadline]),
      }),
    catch: () => new AuthEventSendError({}),
  });
  if (!response.ok) return yield* new AuthEventSendError({});
  return response.headers.get(AUTH_EVENT_STORED_HEADER) === AUTH_EVENT_STORE_VERSION;
});

export const pushAuthEventPayloads = Effect.fn("AuthEventPush.push")(function* (
  database: D1Database,
  sender: AuthEventSender,
  payloads: readonly string[],
  outbox: AuthEventOutbox = "main",
) {
  const webhookUrls = sender.webhookSecret ? sender.webhookUrls : [];
  const sends = payloads.flatMap((payload, index) => webhookUrls.map((url) => ({ index, url, payload })));
  const deadline = AbortSignal.timeout(AUTH_EVENT_SEND_TIMEOUT_MS);
  const sent = yield* Effect.forEach(
    sends,
    ({ index, url, payload }) =>
      Effect.result(sendAuthEvent(sender, url, payload, true, deadline)).pipe(
        Effect.map((result) => ({ index, url, result })),
      ),
    { concurrency: AUTH_EVENT_SEND_CONCURRENCY },
  );
  const retryAt = sender.now + AUTH_EVENT_RETRY_MS;
  const fallbacks = payloads.flatMap((payload, index) => {
    const targets = sent.filter((target) => target.index === index);
    const stored =
      targets.length > 0 && targets.every(({ result }) => Result.isSuccess(result) && result.success === true);
    if (stored) return [];
    return [{ payload, failed: targets.filter(({ result }) => Result.isFailure(result)).map(({ url }) => url) }];
  });
  const kept = fallbacks.map(({ payload, failed }) =>
    database
      .prepare(
        outboxSql(
          outbox,
          `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at, attempted_at, pending_targets)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ),
      )
      .bind(
        crypto.randomUUID(),
        payload,
        sender.now,
        failed.length > 0 ? 1 : 0,
        failed.length > 0 ? retryAt : REMOTE_AUTH_EVENT_DELIVERED,
        sender.now,
        failed.length > 0 ? JSON.stringify(failed) : null,
      ),
  );
  const pushed: PushedAuthEvents = {
    kept,
    retryAt: fallbacks.some(({ failed }) => failed.length > 0) ? retryAt : null,
  };
  return pushed;
});
