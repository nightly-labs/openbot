import { Effect } from "effect";
import {
  type AuthEventFetch,
  authEventPushMode,
  pushAuthEventPayloads,
  remoteAuthWebhookSecret,
  remoteAuthWebhookUrls,
  remoteSessionEndedPayload,
} from "./auth-event-push";
import { runApiEffect } from "./effect-runtime";
import { outboxRetriesSpent, outboxRetryAt } from "./host-truth-outbox";
import type { WorkerBindings } from "./types";

export const HOST_AUTH_PUSH_TABLE = "host_auth_push";

const HOST_AUTH_PUSH_ROWS = 50;
const HOST_AUTH_PUSH_KEPT_MS = 24 * 60 * 60_000;

const SCHEMA = `CREATE TABLE IF NOT EXISTS ${HOST_AUTH_PUSH_TABLE} (
  id INTEGER PRIMARY KEY,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  failures INTEGER NOT NULL DEFAULT 0,
  next_at INTEGER NOT NULL
)`;
const QUEUE = `INSERT INTO ${HOST_AUTH_PUSH_TABLE}(payload, created_at, next_at) VALUES (?, ?, ?)`;
const NEXT_AT = `SELECT MIN(next_at) AS next_at FROM ${HOST_AUTH_PUSH_TABLE}`;
const DUE = `SELECT id, payload, failures FROM ${HOST_AUTH_PUSH_TABLE} WHERE next_at <= ? ORDER BY id LIMIT ${HOST_AUTH_PUSH_ROWS}`;
const DROP_OLD = `DELETE FROM ${HOST_AUTH_PUSH_TABLE} WHERE created_at <= ?`;
const DELETE_SENT = `DELETE FROM ${HOST_AUTH_PUSH_TABLE} WHERE id IN (SELECT value FROM json_each(?))`;
const RETRY = `UPDATE ${HOST_AUTH_PUSH_TABLE} SET failures = ?, next_at = ? WHERE id IN (SELECT value FROM json_each(?))`;

interface QueuedAuthEvent {
  readonly id: number;
  readonly payload: string;
  readonly failures: number;
}

export type HostAuthPushBindings = Pick<
  WorkerBindings,
  "DB" | "AUTH_EVENT_PUSH" | "REMOTE_AUTH_WEBHOOK_URL" | "REMOTE_AUTH_WEBHOOK_URLS" | "REMOTE_AUTH_WEBHOOK_SECRET"
>;

export function hostAuthPushOn(env: HostAuthPushBindings): boolean {
  return authEventPushMode(env) === "on";
}

export class HostAuthPush {
  readonly #sql: SqlStorage;
  #schema: boolean;
  #nextAt: number | null | undefined;

  constructor(sql: SqlStorage, tables: ReadonlySet<string>) {
    this.#sql = sql;
    this.#schema = tables.has(HOST_AUTH_PUSH_TABLE);
    this.#nextAt = this.#schema ? undefined : null;
  }

  queue(hostId: string, sessionId: string, now: number): void {
    if (!this.#schema) {
      this.#sql.exec(SCHEMA);
      this.#schema = true;
    }
    this.#sql.exec(QUEUE, remoteSessionEndedPayload({ host_id: hostId, session_id: sessionId }), now, now);
    this.#nextAt = this.#nextAt === undefined || this.#nextAt === null ? now : Math.min(this.#nextAt, now);
  }

  dueAt(): number | null {
    if (this.#nextAt !== undefined) return this.#nextAt;
    const [row] = this.#sql.exec<{ next_at: number | null }>(NEXT_AT).toArray();
    this.#nextAt = row?.next_at ?? null;
    return this.#nextAt;
  }

  async flush(env: HostAuthPushBindings, now: number, fetcher: AuthEventFetch): Promise<void> {
    if (!this.#schema) return;
    if (this.#sql.exec(DROP_OLD, now - HOST_AUTH_PUSH_KEPT_MS).rowsWritten > 0) {
      console.error("Host auth events were dropped after one day.");
    }
    const due = this.#sql.exec<{ id: number; payload: string; failures: number }>(DUE, now).toArray();
    this.#nextAt = undefined;
    if (due.length === 0) return;
    const sent = await runApiEffect(pushQueuedAuthEvents(env, due, now, fetcher));
    const ids = JSON.stringify(due.map((event) => event.id));
    if (sent) {
      this.#sql.exec(DELETE_SENT, ids);
    } else {
      const failures = Math.max(...due.map((event) => event.failures));
      const next = outboxRetriesSpent(failures) ? 1 : failures + 1;
      this.#sql.exec(RETRY, next, outboxRetryAt(Date.now(), next), ids);
      console.error("Host auth events could not be kept in D1.");
    }
    this.#nextAt = undefined;
  }
}

const pushQueuedAuthEvents = Effect.fn("HostAuthPush.push")(function* (
  env: HostAuthPushBindings,
  due: readonly QueuedAuthEvent[],
  now: number,
  fetcher: AuthEventFetch,
) {
  const pushed = yield* pushAuthEventPayloads(
    env.DB,
    {
      webhookUrls: remoteAuthWebhookUrls(env),
      webhookSecret: remoteAuthWebhookSecret(env),
      fetch: fetcher,
      now,
    },
    due.map((event) => event.payload),
  );
  if (pushed.kept.length === 0) return true;
  return yield* Effect.tryPromise(() => env.DB.batch([...pushed.kept])).pipe(
    Effect.as(true),
    Effect.catch(() => Effect.succeed(false)),
  );
});
