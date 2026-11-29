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

export { AccountLive };

export type ProbeRequest =
  | { op: "servers"; userIds: string[] }
  | { op: "profile"; userId: string }
  | { op: "credits"; userId: string }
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

async function probe(request: ProbeRequest, env: WorkerBindings): Promise<ProbeResult> {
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
  async fetch(request: Request, env: WorkerBindings): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/__probe" && request.method === "POST") {
      const body: ProbeRequest = await request.json();
      return Response.json(await probe(body, env));
    }
    const bindings = request.headers.get("x-probe-live") === "off" ? { ...env, ACCOUNT_LIVE_MODE: "off" } : env;
    return accountLiveResponse(request, bindings);
  },
};
