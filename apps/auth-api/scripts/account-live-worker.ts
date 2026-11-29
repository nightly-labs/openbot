import { Effect } from "effect";
import { NO_ACCOUNT_ANALYTICS } from "../src/server/account-analytics";
import { withAccountLiveCredits } from "../src/server/account-live";
import { AccountLive } from "../src/server/account-live-object";
import { accountLiveResponse } from "../src/server/account-live-route";
import {
  authEventStatement,
  deliverPendingRemoteAuthEvents,
  notifyAccountProfileChanged,
  REMOTE_AUTH_EVENT_DELIVERED,
} from "../src/server/remote-control-plane";
import type { WorkerBindings } from "../src/server/types";

interface WrittenRows {
  readonly rowsWritten: number;
}

const MINIFLARE_TABLE_PREFIX = "__miniflare_";
const cursors = new WeakMap<DurableObjectState, WrittenRows[]>();

function measureRows(ctx: DurableObjectState): void {
  const opened: WrittenRows[] = [];
  const sql = ctx.storage.sql;
  const exec = sql.exec.bind(sql);
  function measuredExec<T extends Record<string, SqlStorageValue>>(
    query: string,
    ...bindings: SqlStorageValue[]
  ): SqlStorageCursor<T> {
    const cursor = exec<T>(query, ...bindings);
    if (!query.includes(MINIFLARE_TABLE_PREFIX)) opened.push(cursor);
    return cursor;
  }
  sql.exec = measuredExec;
  cursors.set(ctx, opened);
}

export class MeasuredAccountLive extends AccountLive {
  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    measureRows(ctx);
    super(ctx, env);
  }

  rowsWritten(): number {
    const opened = cursors.get(this.ctx);
    return opened ? opened.reduce((rows, cursor) => rows + cursor.rowsWritten, 0) : -1;
  }
}

interface ProbeBindings extends WorkerBindings {
  readonly ACCOUNT_LIVE_WRITES: DurableObjectNamespace<MeasuredAccountLive>;
}

export type ProbeRequest =
  | { op: "servers"; userIds: string[] }
  | { op: "profile"; userId: string }
  | { op: "credits"; userId: string }
  | { op: "writes"; userId: string }
  | { op: "outbox" };

export interface ProbeOutboxEvent {
  type: string | null;
  pendingTargets: string | null;
  delivered: boolean;
}

export interface ProbeResult {
  ok: true;
  scheduled?: number;
  events?: ProbeOutboxEvent[];
  rowsWritten?: number;
}

interface OutboxRow {
  payload: string;
  pending_targets: string | null;
  next_attempt_at: number;
}

function payloadType(payload: string): string | null {
  const match = /"type":"([^"]+)"/u.exec(payload);
  return match?.[1] ?? null;
}

async function runScheduled(work: Effect.Effect<void, unknown>[]): Promise<void> {
  for (const effect of work) await Effect.runPromise(Effect.exit(effect));
}

async function probe(request: ProbeRequest, env: ProbeBindings): Promise<ProbeResult> {
  const scheduled: Effect.Effect<void, unknown>[] = [];
  const schedule = (effect: Effect.Effect<void, unknown>) => {
    scheduled.push(effect);
  };
  if (request.op === "servers") {
    const now = Date.now();
    await env.DB.batch(
      request.userIds.map((userId) => authEventStatement(env.DB, { type: "account-servers-changed", userId }, now)),
    );
    await Effect.runPromise(Effect.exit(deliverPendingRemoteAuthEvents(env, now)));
    return { ok: true };
  }
  if (request.op === "profile") {
    await Effect.runPromise(Effect.exit(notifyAccountProfileChanged(env, request.userId, schedule)));
    await runScheduled(scheduled);
    return { ok: true, scheduled: scheduled.length };
  }
  if (request.op === "credits") {
    withAccountLiveCredits(NO_ACCOUNT_ANALYTICS, env, schedule).track(request.userId, {
      name: "credit_action",
      action: "purchased",
      wallet: "personal",
      credits: 10,
    });
    await runScheduled(scheduled);
    return { ok: true, scheduled: scheduled.length };
  }
  if (request.op === "writes") {
    const namespace = env.ACCOUNT_LIVE_WRITES;
    return { ok: true, rowsWritten: await namespace.get(namespace.idFromName(request.userId)).rowsWritten() };
  }
  const rows = await env.DB.prepare(
    "SELECT payload, pending_targets, next_attempt_at FROM remote_auth_events ORDER BY created_at",
  ).all<OutboxRow>();
  return {
    ok: true,
    events: rows.results.map((row) => ({
      type: payloadType(row.payload),
      pendingTargets: row.pending_targets,
      delivered: row.next_attempt_at === REMOTE_AUTH_EVENT_DELIVERED,
    })),
  };
}

export default {
  async fetch(request: Request, env: ProbeBindings): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/__probe" && request.method === "POST") {
      const body: ProbeRequest = await request.json();
      return Response.json(await probe(body, env));
    }
    const bindings = request.headers.get("x-probe-live") === "off" ? { ...env, ACCOUNT_LIVE_MODE: "off" } : env;
    return accountLiveResponse(request, bindings);
  },
};
