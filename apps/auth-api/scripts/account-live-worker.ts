import { Effect } from "effect";
import { issueAccessToken } from "../src/server/access-tokens";
import { NO_ACCOUNT_ANALYTICS } from "../src/server/account-analytics";
import { accountLiveStore, withAccountLiveCredits } from "../src/server/account-live";
import { AccountLive } from "../src/server/account-live-object";
import { accountLiveResponse } from "../src/server/account-live-route";
import { hostListResponse } from "../src/server/host-list-route";
import {
  authEventStatement,
  deliverPendingRemoteAuthEvents,
  notifyAccountProfileChanged,
  REMOTE_AUTH_EVENT_DELIVERED,
} from "../src/server/remote-control-plane";
import type { WorkerBindings } from "../src/server/types";
import { createWorkerHandler } from "../src/server/worker-handler";

interface WrittenRows {
  readonly rowsWritten: number;
}

const MINIFLARE_TABLE_PREFIX = "__miniflare_";
const cursors = new WeakMap<DurableObjectState, WrittenRows[]>();

export function measureRows(ctx: DurableObjectState): void {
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

export function measuredRowsWritten(ctx: DurableObjectState): number {
  const opened = cursors.get(ctx);
  return opened ? opened.reduce((rows, cursor) => rows + cursor.rowsWritten, 0) : -1;
}

export class MeasuredAccountLive extends AccountLive {
  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    measureRows(ctx);
    super(ctx, env);
  }

  rowsWritten(): number {
    return measuredRowsWritten(this.ctx);
  }
}

export class SignInStateAccountLive extends MeasuredAccountLive {
  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, { ...env, ACCOUNT_LIVE_SIGN_IN_STATE: "on" });
  }
}

export class TicketsOffAccountLive extends AccountLive {
  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, { ...env, ACCOUNT_LIVE_TICKETS: "off" });
  }
}

export class HostsOffAccountLive extends AccountLive {
  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, { ...env, ACCOUNT_LIVE_HOSTS: "off" });
  }
}

interface ProbeBindings extends WorkerBindings {
  readonly ACCOUNT_LIVE_WRITES: DurableObjectNamespace<MeasuredAccountLive>;
  readonly ACCOUNT_LIVE_TICKETS_OFF: DurableObjectNamespace<AccountLive>;
  readonly ACCOUNT_LIVE_HOSTS_OFF: DurableObjectNamespace<AccountLive>;
  readonly ACCOUNT_LIVE_SIGN_IN: DurableObjectNamespace<SignInStateAccountLive>;
}

const hostList = createWorkerHandler(hostListResponse);

export type ProbeObjects = "default" | "sign-in-state";

export type ProbeRequest =
  | { op: "servers"; userIds: string[] }
  | { op: "profile"; userId: string }
  | { op: "credits"; userId: string }
  | { op: "writes"; userId: string; objects?: ProbeObjects }
  | { op: "sign-in-requests"; userId: string; objects?: ProbeObjects }
  | { op: "access-token"; userId: string; expiresInMs: number }
  | { op: "revoke"; userId: string }
  | { op: "many-hosts"; userId: string; count: number; nameLength: number }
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
  accessToken?: string;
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
  if (request.op === "access-token") {
    const now = Date.now();
    const issued = await Effect.runPromise(
      issueAccessToken(
        env.SITE_REPORT_HASH_SECRET ?? "",
        { sessionId: `auth-${request.userId}`, userId: request.userId, expiresAt: now + request.expiresInMs },
        now,
      ),
    );
    return { ok: true, accessToken: issued.accessToken };
  }
  if (request.op === "revoke") {
    await env.DB.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ?")
      .bind(Date.now(), request.userId)
      .run();
    return { ok: true };
  }
  if (request.op === "many-hosts") {
    const ids = JSON.stringify(Array.from({ length: request.count }, (_, index) => `bulk-${request.userId}-${index}`));
    const name = "n".repeat(request.nameLength);
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, device_public_key, auth_epoch, created_at, updated_at) SELECT value, ?, ? || value, 'bulk-machine-' || value, 'bulk-device-' || value, 1, 1, 1 FROM json_each(?)",
      ).bind(request.userId, name, ids),
      env.DB.prepare(
        "INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) SELECT value || ':' || ?, value, ?, 'owner', 'active', 1, 1 FROM json_each(?)",
      ).bind(request.userId, request.userId, ids),
    ]);
    return { ok: true };
  }
  if (request.op === "sign-in-requests") {
    const store = accountLiveStore(
      request.objects === "sign-in-state" ? { ...env, ACCOUNT_LIVE: env.ACCOUNT_LIVE_SIGN_IN } : env,
    );
    if (store) await Effect.runPromise(store.signInRequests(request.userId));
    return { ok: true };
  }
  if (request.op === "writes") {
    const namespace = request.objects === "sign-in-state" ? env.ACCOUNT_LIVE_SIGN_IN : env.ACCOUNT_LIVE_WRITES;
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
    if (url.pathname === "/v2/remote/hosts/" && request.method === "GET") return hostList.fetch(request, env);
    const mode = request.headers.get("x-probe-live");
    if (mode === "off") return accountLiveResponse(request, { ...env, ACCOUNT_LIVE_MODE: "off" });
    if (mode === "tickets-off")
      return accountLiveResponse(request, { ...env, ACCOUNT_LIVE: env.ACCOUNT_LIVE_TICKETS_OFF });
    if (mode === "hosts-off") return accountLiveResponse(request, { ...env, ACCOUNT_LIVE: env.ACCOUNT_LIVE_HOSTS_OFF });
    if (mode === "sign-in-state")
      return accountLiveResponse(request, { ...env, ACCOUNT_LIVE: env.ACCOUNT_LIVE_SIGN_IN });
    return accountLiveResponse(request, env);
  },
};
