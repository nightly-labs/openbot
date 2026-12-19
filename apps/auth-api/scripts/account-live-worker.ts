import { Effect } from "effect";
import { issueAccessToken } from "../src/server/access-tokens";
import { NO_ACCOUNT_ANALYTICS } from "../src/server/account-analytics";
import { accountLiveStore, withAccountLiveCredits } from "../src/server/account-live";
import { AccountLive } from "../src/server/account-live-object";
import { accountLiveResponse } from "../src/server/account-live-route";
import { hostListResponse } from "../src/server/host-list-route";
import { hostTruthStore } from "../src/server/host-truth";
import { rememberD1Overload } from "../src/server/observed-d1";
import {
  authEventStatement,
  deliverPendingRemoteAuthEvents,
  notifyAccountProfileChanged,
  REMOTE_AUTH_EVENT_DELIVERED,
  RemoteControlPlane,
} from "../src/server/remote-control-plane";
import { syncSessionTruthUsers } from "../src/server/session-truth";
import type { SessionTruthTicketInput, SessionTruthTicketRead } from "../src/server/session-truth-store";
import type { WorkerBindings } from "../src/server/types";
import { createWorkerHandler } from "../src/server/worker-handler";
import { DownHostState, SourceHostState } from "./host-truth-source-worker";
import { MeasuredAccountLive, measuredQueries } from "./measured-account-live";

export { DownHostState, MeasuredAccountLive, SourceHostState };

export type TruthObjects = "truth" | "truth-down";

const TRUTH_VARS = {
  HOST_STATE_MODE: "off",
  HOST_TRUTH_MODE: "read",
  HOST_TRUTH_SOURCE: "object",
  SESSION_TRUTH_MODE: "read",
  SESSION_TRUTH_SOURCE: "object",
  TICKET_TRUTH_MODE: "read",
  TICKET_TRUTH_READ_WAIT_MS: "50",
  TRUTH_ADD_BACK_CUTS: "ticket,start",
};

function truthBindings(env: ProbeBindings, objects: TruthObjects): WorkerBindings {
  return objects === "truth-down"
    ? { ...env, ...TRUTH_VARS, ACCOUNT_LIVE: env.ACCOUNT_LIVE_TRUTH_DOWN, HOST_STATE: env.HOST_STATE_DOWN }
    : { ...env, ...TRUTH_VARS, ACCOUNT_LIVE: env.ACCOUNT_LIVE_TRUTH, HOST_STATE: env.HOST_STATE_TRUTH };
}

export class TruthAccountLive extends MeasuredAccountLive {
  #ticketCalls = 0;

  constructor(ctx: DurableObjectState, env: ProbeBindings, objects: TruthObjects = "truth") {
    super(ctx, truthBindings(env, objects));
  }

  override sessionTruthTicket(input: SessionTruthTicketInput, now: number): SessionTruthTicketRead {
    this.#ticketCalls += 1;
    return super.sessionTruthTicket(input, now);
  }

  ticketCalls(): number {
    return this.#ticketCalls;
  }
}

export class DownTruthAccountLive extends TruthAccountLive {
  constructor(ctx: DurableObjectState, env: ProbeBindings) {
    super(ctx, env, "truth-down");
  }
}

export class SignInStateAccountLive extends MeasuredAccountLive {
  #socketsAtFailure: number | null = null;

  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, { ...env, EXTENSION_SIGN_IN_LIST_MODE: "object" });
  }

  failNoticeRead(): number {
    const sql = this.ctx.storage.sql;
    const exec = sql.exec.bind(sql);
    sql.exec = <T extends Record<string, SqlStorageValue>>(query: string, ...bindings: SqlStorageValue[]) => {
      if (query.includes("sign_in_notice")) {
        sql.exec = exec;
        this.#socketsAtFailure = this.ctx.getWebSockets().length;
        throw new Error("The notice read failed.");
      }
      return exec<T>(query, ...bindings);
    };
    return measuredQueries(this.ctx);
  }

  socketsAtFailure(): number | null {
    return this.#socketsAtFailure;
  }
}

export class TicketsOffAccountLive extends AccountLive {
  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, { ...env, ACCOUNT_LIVE_TICKETS: "off" });
  }
}

export class HostsOffAccountLive extends AccountLive {
  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, {
      ...env,
      ACCOUNT_LIVE_HOSTS: "off",
      EXTENSION_SIGN_IN_LIST_MODE: "object",
      ACCOUNT_LIVE_SIGN_IN_STATE: "off",
    });
  }
}

export class ThrowingAccountLive extends AccountLive {
  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("x-probe-live") === "overload") return new Response(null, { status: 500 });
    throw new Error("DO transport reset");
  }
}

interface ProbeBindings extends WorkerBindings {
  readonly ACCOUNT_LIVE_WRITES: DurableObjectNamespace<MeasuredAccountLive>;
  readonly ACCOUNT_LIVE_TICKETS_OFF: DurableObjectNamespace<AccountLive>;
  readonly ACCOUNT_LIVE_HOSTS_OFF: DurableObjectNamespace<AccountLive>;
  readonly ACCOUNT_LIVE_SIGN_IN: DurableObjectNamespace<SignInStateAccountLive>;
  readonly ACCOUNT_LIVE_TRUTH: DurableObjectNamespace<TruthAccountLive>;
  readonly ACCOUNT_LIVE_TRUTH_DOWN: DurableObjectNamespace<DownTruthAccountLive>;
  readonly ACCOUNT_LIVE_THROWS: DurableObjectNamespace<ThrowingAccountLive>;
  readonly HOST_STATE_TRUTH: DurableObjectNamespace<SourceHostState>;
  readonly HOST_STATE_DOWN: DurableObjectNamespace<DownHostState>;
}

const handler = createWorkerHandler(hostListResponse);

export type ProbeObjects = "default" | "sign-in-state";

export type ProbeRequest =
  | { op: "servers"; userIds: string[] }
  | { op: "profile"; userId: string }
  | { op: "credits"; userId: string }
  | { op: "writes"; userId: string; objects?: ProbeObjects }
  | { op: "cold-presence" | "notice-failure"; userId: string }
  | { op: "sign-in-requests"; userId: string; objects?: ProbeObjects }
  | { op: "access-token"; userId: string; expiresInMs: number }
  | { op: "revoke"; userId: string }
  | { op: "many-hosts"; userId: string; count: number; nameLength: number }
  | { op: "outbox" }
  | { op: "truth-sync"; userId: string; hostId: string; objects: TruthObjects }
  | { op: "truth-end"; userId: string; hostId: string; sessionId: string }
  | { op: "truth-calls"; userId: string; hostId: string; objects: TruthObjects };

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
  restarted?: boolean;
  queries?: number;
  socketsAtFailure?: number | null;
  accessToken?: string;
  copiedToD1?: boolean;
  ticketCalls?: number;
  hostRowsWritten?: number;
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
  if (request.op === "truth-sync") {
    const bindings = truthBindings(env, request.objects);
    await Effect.runPromise(syncSessionTruthUsers(bindings, [request.userId]));
    const hosts = request.objects === "truth" ? hostTruthStore(bindings) : null;
    if (hosts) await Effect.runPromise(hosts.sync([request.hostId], Date.now(), true));
    return { ok: true };
  }
  if (request.op === "truth-end") {
    const plane = new RemoteControlPlane(truthBindings(env, "truth"), { schedule });
    await Effect.runPromise(plane.endSession(request.userId, request.sessionId));
    await runScheduled(scheduled);
    await env.HOST_STATE_TRUTH.get(env.HOST_STATE_TRUTH.idFromName(request.hostId)).probeFlush();
    const copied = await env.DB.prepare("SELECT ended_at FROM remote_sessions WHERE session_id = ?")
      .bind(request.sessionId)
      .first<{ ended_at: number | null }>();
    await env.DB.prepare("UPDATE remote_sessions SET ended_at = NULL WHERE session_id = ?")
      .bind(request.sessionId)
      .run();
    return { ok: true, copiedToD1: typeof copied?.ended_at === "number" };
  }
  if (request.op === "truth-calls") {
    const accounts = request.objects === "truth" ? env.ACCOUNT_LIVE_TRUTH : env.ACCOUNT_LIVE_TRUTH_DOWN;
    const account = accounts.get(accounts.idFromName(request.userId));
    const host =
      request.objects === "truth"
        ? env.HOST_STATE_TRUTH.get(env.HOST_STATE_TRUTH.idFromName(request.hostId))
        : env.HOST_STATE_DOWN.get(env.HOST_STATE_DOWN.idFromName(request.hostId));
    return {
      ok: true,
      ticketCalls: await account.ticketCalls(),
      rowsWritten: await account.rowsWritten(),
      hostRowsWritten: await host.rowsWritten(),
    };
  }
  if (request.op === "cold-presence") {
    const namespace = env.ACCOUNT_LIVE_SIGN_IN;
    const id = namespace.idFromName(request.userId);
    const account = namespace.get(id);
    await account.changed(["profile"], null);
    await account.signInRequests();
    const restarted = await account.restart().then(
      () => false,
      () => true,
    );
    const cold = namespace.get(id);
    await cold.presence("probe", true, Date.now());
    return { ok: true, restarted, queries: await cold.failNoticeRead(), rowsWritten: await cold.rowsWritten() };
  }
  if (request.op === "notice-failure") {
    const namespace = env.ACCOUNT_LIVE_SIGN_IN;
    return { ok: true, socketsAtFailure: await namespace.get(namespace.idFromName(request.userId)).socketsAtFailure() };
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
    if (url.pathname === "/v2/remote/hosts/" && request.method === "GET") return handler.fetch(request, env);
    const mode = request.headers.get("x-probe-live");
    if (mode === "unbound") {
      const { ACCOUNT_LIVE: _unbound, ...unbound } = env;
      return accountLiveResponse(request, unbound);
    }
    if (mode === "tickets-off")
      return accountLiveResponse(request, { ...env, ACCOUNT_LIVE: env.ACCOUNT_LIVE_TICKETS_OFF });
    if (mode === "hosts-off") return accountLiveResponse(request, { ...env, ACCOUNT_LIVE: env.ACCOUNT_LIVE_HOSTS_OFF });
    if (mode === "sign-in-state")
      return accountLiveResponse(request, { ...env, ACCOUNT_LIVE: env.ACCOUNT_LIVE_SIGN_IN });
    if (mode === "truth") return accountLiveResponse(request, { ...env, ACCOUNT_LIVE: env.ACCOUNT_LIVE_TRUTH });
    if (mode === "truth-down")
      return accountLiveResponse(request, { ...env, ACCOUNT_LIVE: env.ACCOUNT_LIVE_TRUTH_DOWN });
    if (mode === "overload") rememberD1Overload();
    if (mode === "fetch-throws" || mode === "overload")
      return handler.fetch(request, { ...env, ACCOUNT_LIVE: env.ACCOUNT_LIVE_THROWS });
    return handler.fetch(request, env);
  },
};
