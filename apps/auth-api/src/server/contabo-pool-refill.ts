import { Effect, Schema } from "effect";
import {
  CONTABO_REGION,
  ContaboApiError,
  type ContaboClient,
  type ContaboInstance,
  type ContaboOperatorKeys,
} from "./contabo-client";
import { contaboPoolUserData } from "./contabo-pool-user-data";
import { randomToken, sha256 } from "./crypto";
import type { HostedPoolAlert } from "./hosted-pool-alert";
import { POOL_SEEN_WITHIN_MS, poolLocations } from "./hosted-server-service";
import { d1Wrote } from "./observed-d1";

const CONTABO_POOL_BUFFER = 3;
export const CONTABO_SELF_PREPARE_STALE_MS = 45 * 60_000;
const CONTABO_REFILL_LEASE_MS = 10 * 60_000;
const POOL_REFERENCE = "pool";
const CONTABO_POOL_NAME = /^pool-[0-9a-f]{12}$/u;
const CONTABO_LOCATION = "CEU-01";
const LOCATION_OF_REGION: Readonly<Record<string, string>> = { [CONTABO_REGION]: CONTABO_LOCATION };
const PRODUCT_OF_CONTABO: Readonly<Record<string, string>> = { V153: "VPS01", V154: "VPS02", V155: "VPS03" };
const REFILLED: ReadonlyArray<{ product: string; contaboProduct: string }> = [
  { product: "VPS01", contaboProduct: "V153" },
  { product: "VPS03", contaboProduct: "V155" },
];
const ALIVE_STATUSES: ReadonlySet<string> = new Set([
  "provisioning",
  "installing",
  "running",
  "manual_provisioning",
  "pending_payment",
  "verification_required",
  "reset_password",
]);
const FREE_SQL =
  "p.removed_at IS NULL AND NOT EXISTS(SELECT 1 FROM hosted_servers h WHERE h.operator_host = p.host_id)";
const COUNTED_LOCATIONS = poolLocations("eur");

class ContaboPoolStoreError extends Schema.TaggedError<ContaboPoolStoreError>()("ContaboPoolStoreError", {
  message: Schema.String,
}) {}

export interface ContaboPoolRefill {
  database: D1Database;
  contabo: ContaboClient;
  alert: HostedPoolAlert | null;
  authApiUrl: string;
  now: number;
}

interface ContaboPoolRefillResult {
  adopted: number;
  ordered: number;
  prepared: number;
  failed: number;
  dead: string[];
}

interface FreeRow {
  host_id: string;
  product: string;
  assign_token_hash: string | null;
  seen_at: number | null;
  prepare_requested_at: number | null;
}

const store = <A>(operation: string, run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: () => new ContaboPoolStoreError({ message: `D1 ${operation} failed` }),
  });

export const refillContaboPool = Effect.fn("ContaboPool.refill")(function* (refill: ContaboPoolRefill) {
  const { database, now } = refill;
  const holder = randomToken(12);
  const leased = yield* store("lease", () =>
    database
      .prepare(
        `INSERT INTO hosted_pool_refill_lease(id, holder, expires_at) VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET holder = excluded.holder, expires_at = excluded.expires_at
         WHERE hosted_pool_refill_lease.expires_at <= ?`,
      )
      .bind(holder, now + CONTABO_REFILL_LEASE_MS, now)
      .run(),
  );
  if (!d1Wrote(leased)) return null;
  return yield* refillWithLease(refill).pipe(
    Effect.ensuring(
      store("lease release", () =>
        database.prepare("DELETE FROM hosted_pool_refill_lease WHERE id = 1 AND holder = ?").bind(holder).run(),
      ).pipe(Effect.ignore),
    ),
  );
});

const refillWithLease = Effect.fn("ContaboPool.refillWithLease")(function* (refill: ContaboPoolRefill) {
  const { database, contabo, now } = refill;
  const alert = (text: string) => refill.alert?.(text) ?? Effect.void;
  const instances = new Map((yield* contabo.instances()).map((instance) => [instance.instanceId, instance]));
  const instanceOf = (hostId: string) => instances.get(Number(hostId.slice("contabo:".length)));
  const known = new Set(
    (yield* store("machine list", () =>
      database.prepare("SELECT host_id FROM operator_hosts WHERE host_id LIKE 'contabo:%'").all<{ host_id: string }>(),
    )).results.map((row) => row.host_id),
  );

  let adopted = 0;
  for (const instance of instances.values()) {
    const machine = poolMachine(instance);
    if (!machine || known.has(machine.hostId)) continue;
    yield* insertMachine(database, machine.hostId, machine.location, machine.product, now);
    adopted += 1;
    yield* alert(`🧲 **Pool** adopted ${machine.hostId} · ${machine.location} ${machine.product}`);
  }

  const freeRows = (yield* store("free machine list", () =>
    database
      .prepare(
        `SELECT p.host_id, p.product, p.assign_token_hash, p.seen_at, p.prepare_requested_at
         FROM operator_hosts p WHERE ${FREE_SQL}
           AND p.location IN (${COUNTED_LOCATIONS.map(() => "?").join(", ")})`,
      )
      .bind(...COUNTED_LOCATIONS)
      .all<FreeRow>(),
  )).results;
  const dead: string[] = [];
  const counted = new Map<string, number>();
  for (const row of freeRows) {
    const ready = row.assign_token_hash !== null && (row.seen_at ?? 0) > now - POOL_SEEN_WITHIN_MS;
    const managed = row.prepare_requested_at !== null && row.host_id.startsWith("contabo:");
    const preparing =
      managed &&
      (row.assign_token_hash === null || row.seen_at === null || row.seen_at < (row.prepare_requested_at ?? 0));
    const status = managed ? instanceOf(row.host_id)?.status : undefined;
    if (managed && !ALIVE_STATUSES.has(status ?? "")) dead.push(`${row.host_id} (${status ?? "missing"})`);
    if (ready || (preparing && ALIVE_STATUSES.has(status ?? ""))) {
      counted.set(row.product, (counted.get(row.product) ?? 0) + 1);
    }
  }
  if (dead.length > 0 && new Date(now).getUTCMinutes() < 5) {
    yield* alert(`🔴 **Pool** Contabo machines that are not alive and not counted · ${dead.join(", ")}`);
  }

  let order: { imageId: string; keys: ContaboOperatorKeys } | null = null;
  let ordered = 0;
  for (const { product, contaboProduct } of REFILLED) {
    const have = counted.get(product) ?? 0;
    for (let index = have; index < CONTABO_POOL_BUFFER; index += 1) {
      order ??= { imageId: yield* contabo.ubuntuImage(), keys: yield* requireKeys(contabo) };
      const instanceId = yield* contabo.create({
        productId: contaboProduct,
        imageId: order.imageId,
        sshKeys: order.keys.secretIds,
        displayName: contaboPoolName(),
      });
      const hostId = `contabo:${instanceId}`;
      yield* insertMachine(database, hostId, CONTABO_LOCATION, product, now);
      ordered += 1;
      yield* alert(
        `🛒 **Pool** bought ${hostId} · ${contaboProduct} for ${product} · ${index + 1} of ${CONTABO_POOL_BUFFER} free`,
      );
    }
  }

  const due = (yield* store("self-prepare list", () =>
    database
      .prepare(
        `SELECT p.host_id, p.prepare_requested_at FROM operator_hosts p
         WHERE p.host_id LIKE 'contabo:%' AND ${FREE_SQL} AND p.prepare_requested_at IS NOT NULL
           AND p.prepare_requested_at <= ?
           AND (p.assign_token_hash IS NULL OR p.seen_at IS NULL OR p.seen_at < p.prepare_requested_at
             OR p.seen_at <= ?)
         ORDER BY p.added_at, p.host_id`,
      )
      .bind(now - CONTABO_SELF_PREPARE_STALE_MS, now - CONTABO_SELF_PREPARE_STALE_MS)
      .all<{ host_id: string; prepare_requested_at: number }>(),
  )).results;
  let prepared = 0;
  let failed = 0;
  for (const row of due) {
    const instance = instanceOf(row.host_id);
    if (instance?.status !== "running") continue;
    order ??= { imageId: yield* contabo.ubuntuImage(), keys: yield* requireKeys(contabo) };
    const token = randomToken();
    const hash = yield* sha256(token).pipe(
      Effect.mapError(() => new ContaboPoolStoreError({ message: "token hash failed" })),
    );
    const claimed = yield* store("self-prepare claim", () =>
      database
        .prepare(
          `UPDATE operator_hosts SET assign_token_hash = ?, seen_at = NULL, prepare_requested_at = ?
           WHERE host_id = ? AND prepare_requested_at = ? AND removed_at IS NULL
             AND NOT EXISTS(SELECT 1 FROM hosted_servers h WHERE h.operator_host = operator_hosts.host_id)`,
        )
        .bind(hash, now, row.host_id, row.prepare_requested_at)
        .run(),
    );
    if (!d1Wrote(claimed)) continue;
    const reinstalled = yield* contabo
      .reinstall(instance.instanceId, {
        imageId: order.imageId,
        sshKeys: order.keys.secretIds,
        userData: contaboPoolUserData({
          hostId: row.host_id,
          token,
          authApiUrl: refill.authApiUrl,
          operatorKeys: order.keys.keys,
        }),
      })
      .pipe(
        Effect.as(true),
        Effect.catch((error) =>
          Effect.gen(function* () {
            console.error("Contabo self-prepare request failed.", { hostId: row.host_id, message: error.message });
            yield* store("self-prepare rollback", () =>
              database
                .prepare(
                  "UPDATE operator_hosts SET prepare_requested_at = ? WHERE host_id = ? AND prepare_requested_at = ?",
                )
                .bind(row.prepare_requested_at, row.host_id, now)
                .run(),
            );
            return false;
          }),
        ),
      );
    if (!reinstalled) {
      failed += 1;
      continue;
    }
    prepared += 1;
    if (row.prepare_requested_at > 0) {
      yield* alert(
        `🟠 **Pool** ${row.host_id} was not ready ${Math.round(CONTABO_SELF_PREPARE_STALE_MS / 60_000)} min after its self-prepare · reinstalled again`,
      );
    }
  }
  return { adopted, ordered, prepared, failed, dead } satisfies ContaboPoolRefillResult;
});

function poolMachine(instance: ContaboInstance) {
  const location = LOCATION_OF_REGION[instance.region];
  const product = PRODUCT_OF_CONTABO[instance.productId];
  const name = instance.displayName ?? "";
  if ((name !== POOL_REFERENCE && !CONTABO_POOL_NAME.test(name)) || !location || !product) return null;
  return { hostId: `contabo:${instance.instanceId}`, location, product };
}

function contaboPoolName() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `pool-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

function requireKeys(contabo: ContaboClient) {
  return contabo
    .operatorKeys()
    .pipe(
      Effect.flatMap((keys) =>
        keys.keys.length > 0 ? Effect.succeed(keys) : Effect.fail(new ContaboApiError(404, "operator key lookup")),
      ),
    );
}

function insertMachine(database: D1Database, hostId: string, location: string, product: string, now: number) {
  return store("machine insert", () =>
    database
      .prepare(
        `INSERT INTO operator_hosts(host_id, location, product, added_at, removed_at, prepare_requested_at)
         VALUES (?, ?, ?, ?, NULL, 0) ON CONFLICT(host_id) DO NOTHING`,
      )
      .bind(hostId, location, product, now)
      .run(),
  );
}
