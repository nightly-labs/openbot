import { Effect, Schema } from "effect";
import { OPEN_STATUSES_SQL } from "./billing-errors";
import { OPERATOR_HOST_DATA_KEPT_MS, POOL_SEEN_WITHIN_MS } from "./hosted-server-service";

const DAY_MS = 24 * 60 * 60_000;
const UNLISTED = "unknown";
const POOL_TOTAL = "all";

class HostedPoolSnapshotError extends Schema.TaggedError<HostedPoolSnapshotError>()("HostedPoolSnapshotError", {}) {}

export interface HostedPoolGroup {
  location: string;
  product: string;
  machines: number;
  free: number;
  ready: number;
  to_reinstall: number;
  plan_ended: number;
  cancel_scheduled: number;
  in_use: number;
  free_in_7d: number;
  free_in_30d: number;
}

interface PoolMachineRow {
  location: string;
  product: string;
  offered: number;
  server_id: string | null;
  desired_state: string | null;
  observed_state: string | null;
  plan_ended_at: number | null;
  deletion_scheduled_at: number | null;
}

interface PoolPlan {
  cancel_period_end: number | null;
  renewing: number;
  open_plan: number;
  any_plan: number;
}

type PoolRow = PoolMachineRow & PoolPlan;

const NO_PLAN: PoolPlan = { cancel_period_end: null, renewing: 0, open_plan: 0, any_plan: 0 };

const PLAN_COLUMNS = "h.server_id, h.desired_state, h.observed_state, h.plan_ended_at, h.deletion_scheduled_at";

const POOL_PLANS_SQL = `SELECT server_id,
    MAX(CASE WHEN status IN ${OPEN_STATUSES_SQL} AND cancel_at_period_end = 1 THEN current_period_end END) AS cancel_period_end,
    COALESCE(MAX(status IN ${OPEN_STATUSES_SQL} AND cancel_at_period_end = 0), 0) AS renewing,
    COALESCE(MAX(status IN ${OPEN_STATUSES_SQL}), 0) AS open_plan,
    1 AS any_plan
  FROM billing_subscriptions
  WHERE server_id IN (SELECT value FROM json_each(?))
  GROUP BY server_id`;

function poolCall<A>(operation: () => Promise<A>): Effect.Effect<A, HostedPoolSnapshotError> {
  return Effect.tryPromise({ try: operation, catch: () => new HostedPoolSnapshotError({}) });
}

const poolPlans = Effect.fn("HostedPool.plans")(function* (database: D1Database, machines: readonly PoolMachineRow[]) {
  const serverIds = [
    ...new Set(machines.flatMap((machine) => (machine.server_id === null ? [] : [machine.server_id]))),
  ];
  if (serverIds.length === 0) return new Map<string, PoolPlan>();
  const plans = yield* poolCall(() =>
    database.prepare(POOL_PLANS_SQL).bind(JSON.stringify(serverIds)).all<PoolPlan & { server_id: string }>(),
  );
  return new Map(plans.results.map(({ server_id, ...plan }) => [server_id, plan]));
});

export const readHostedPool = Effect.fn("HostedPool.read")(function* (
  databases: { readonly database: D1Database; readonly hosts: D1Database },
  now: number,
) {
  const machines = yield* poolCall(() =>
    databases.hosts
      .prepare(
        `SELECT p.location, p.product,
           (p.assign_token_hash IS NOT NULL AND COALESCE(p.seen_at, 0) > ?) AS offered, ${PLAN_COLUMNS}
         FROM operator_hosts p LEFT JOIN hosted_servers h ON h.operator_host = p.host_id
         WHERE p.removed_at IS NULL
         UNION ALL
         SELECT '${UNLISTED}', '${UNLISTED}', 0, ${PLAN_COLUMNS}
         FROM hosted_servers h
         WHERE h.operator_host IS NOT NULL AND NOT EXISTS(
           SELECT 1 FROM operator_hosts p WHERE p.host_id = h.operator_host AND p.removed_at IS NULL)`,
      )
      .bind(now - POOL_SEEN_WITHIN_MS)
      .all<PoolMachineRow>(),
  );
  if (machines.results.length === 0) return [];
  const plans = yield* poolPlans(databases.database, machines.results);
  const rows = machines.results.map(
    (machine): PoolRow => ({ ...machine, ...((machine.server_id && plans.get(machine.server_id)) || NO_PLAN) }),
  );
  const groups = new Map<string, HostedPoolGroup>();
  const group = (location: string, product: string) => {
    const key = `${location}\n${product}`;
    const existing = groups.get(key);
    if (existing) return existing;
    const created: HostedPoolGroup = {
      location,
      product,
      machines: 0,
      free: 0,
      ready: 0,
      to_reinstall: 0,
      plan_ended: 0,
      cancel_scheduled: 0,
      in_use: 0,
      free_in_7d: 0,
      free_in_30d: 0,
    };
    groups.set(key, created);
    return created;
  };
  const total = group(POOL_TOTAL, POOL_TOTAL);
  for (const row of rows) {
    const { state, freeAt } = machineState(row, now);
    for (const target of [group(row.location, row.product), total]) {
      target.machines += 1;
      target[state] += 1;
      if (state === "free" && row.offered) target.ready += 1;
      if (freeAt !== null && freeAt <= now + 7 * DAY_MS) target.free_in_7d += 1;
      if (freeAt !== null && freeAt <= now + 30 * DAY_MS) target.free_in_30d += 1;
    }
  }
  return [...groups.values()];
});

type MachineState = "free" | "to_reinstall" | "plan_ended" | "cancel_scheduled" | "in_use";

function machineState(row: PoolRow, now: number): { state: MachineState; freeAt: number | null } {
  if (row.server_id === null) return { state: "free", freeAt: now };
  if (row.desired_state === "deleted" || row.observed_state === "deleted")
    return { state: "to_reinstall", freeAt: now };
  if (row.desired_state === "stopped") {
    return {
      state: "plan_ended",
      freeAt: row.open_plan || !row.any_plan ? null : (row.plan_ended_at ?? now) + OPERATOR_HOST_DATA_KEPT_MS,
    };
  }
  if (row.deletion_scheduled_at !== null) return { state: "cancel_scheduled", freeAt: row.deletion_scheduled_at };
  if (row.cancel_period_end !== null && !row.renewing) {
    return { state: "cancel_scheduled", freeAt: row.cancel_period_end + OPERATOR_HOST_DATA_KEPT_MS };
  }
  return { state: "in_use", freeAt: null };
}
