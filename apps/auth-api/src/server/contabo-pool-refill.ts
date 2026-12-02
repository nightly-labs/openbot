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

export const CONTABO_POOL_BUFFER = 3;
export const CONTABO_SELF_PREPARE_STALE_MS = 45 * 60_000;
const POOL_REFERENCE = "pool";
const CONTABO_LOCATION = "CEU-01";
const LOCATION_OF_REGION: Readonly<Record<string, string>> = { [CONTABO_REGION]: CONTABO_LOCATION };
const PRODUCT_OF_CONTABO: Readonly<Record<string, string>> = { V153: "VPS01", V154: "VPS02", V155: "VPS03" };
const REFILLED: ReadonlyArray<{ product: string; contaboProduct: string }> = [
  { product: "VPS01", contaboProduct: "V153" },
  { product: "VPS03", contaboProduct: "V155" },
];
const FREE_SQL =
  "p.removed_at IS NULL AND NOT EXISTS(SELECT 1 FROM hosted_servers h WHERE h.operator_host = p.host_id)";

class ContaboPoolStoreError extends Schema.TaggedError<ContaboPoolStoreError>()("ContaboPoolStoreError", {}) {}

export interface ContaboPoolRefill {
  database: D1Database;
  contabo: ContaboClient;
  alert: HostedPoolAlert | null;
  authApiUrl: string;
  now: number;
}

export interface ContaboPoolRefillResult {
  adopted: number;
  ordered: number;
  prepared: number;
}

const store = <A>(operation: () => Promise<A>) =>
  Effect.tryPromise({ try: operation, catch: () => new ContaboPoolStoreError({}) });

export const refillContaboPool = Effect.fn("ContaboPool.refill")(function* (refill: ContaboPoolRefill) {
  const { database, contabo, now } = refill;
  const alert = (text: string) => refill.alert?.(text) ?? Effect.void;
  const instances = new Map((yield* contabo.instances()).map((instance) => [instance.instanceId, instance]));
  const known = new Set(
    (yield* store(() =>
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

  const free = new Map(
    (yield* store(() =>
      database
        .prepare(`SELECT p.product, COUNT(*) AS machines FROM operator_hosts p WHERE ${FREE_SQL} GROUP BY p.product`)
        .all<{ product: string; machines: number }>(),
    )).results.map((row) => [row.product, row.machines]),
  );
  let order: { imageId: string; keys: ContaboOperatorKeys } | null = null;
  let ordered = 0;
  for (const { product, contaboProduct } of REFILLED) {
    const missing = CONTABO_POOL_BUFFER - (free.get(product) ?? 0);
    for (let index = 0; index < missing; index += 1) {
      order ??= { imageId: yield* contabo.ubuntuImage(), keys: yield* requireKeys(contabo) };
      const instanceId = yield* contabo.create({
        productId: contaboProduct,
        imageId: order.imageId,
        sshKeys: order.keys.secretIds,
        displayName: POOL_REFERENCE,
      });
      const hostId = `contabo:${instanceId}`;
      yield* insertMachine(database, hostId, CONTABO_LOCATION, product, now);
      ordered += 1;
      yield* alert(
        `🛒 **Pool** bought ${hostId} · ${contaboProduct} for ${product} · ${(free.get(product) ?? 0) + index + 1} of ${CONTABO_POOL_BUFFER} free`,
      );
    }
  }

  const due = (yield* store(() =>
    database
      .prepare(
        `SELECT p.host_id, p.prepare_requested_at FROM operator_hosts p
         WHERE p.host_id LIKE 'contabo:%' AND ${FREE_SQL} AND p.prepare_requested_at IS NOT NULL
           AND p.prepare_requested_at <= ?
           AND (p.assign_token_hash IS NULL OR p.seen_at IS NULL OR p.seen_at < p.prepare_requested_at)
         ORDER BY p.added_at, p.host_id`,
      )
      .bind(now - CONTABO_SELF_PREPARE_STALE_MS)
      .all<{ host_id: string; prepare_requested_at: number }>(),
  )).results;
  let prepared = 0;
  for (const row of due) {
    const instance = instances.get(Number(row.host_id.slice("contabo:".length)));
    if (instance?.status !== "running") continue;
    order ??= { imageId: yield* contabo.ubuntuImage(), keys: yield* requireKeys(contabo) };
    const token = randomToken();
    const hash = yield* sha256(token).pipe(Effect.mapError(() => new ContaboPoolStoreError({})));
    const claimed = yield* store(() =>
      database
        .prepare(
          `UPDATE operator_hosts SET assign_token_hash = ?, seen_at = NULL, prepare_requested_at = ?
           WHERE host_id = ? AND prepare_requested_at = ? AND removed_at IS NULL
             AND NOT EXISTS(SELECT 1 FROM hosted_servers h WHERE h.operator_host = operator_hosts.host_id)`,
        )
        .bind(hash, now, row.host_id, row.prepare_requested_at)
        .run(),
    );
    if (claimed.meta.changes !== 1) continue;
    yield* contabo.reinstall(instance.instanceId, {
      imageId: order.imageId,
      sshKeys: order.keys.secretIds,
      userData: contaboPoolUserData({
        hostId: row.host_id,
        token,
        authApiUrl: refill.authApiUrl,
        operatorKeys: order.keys.keys,
      }),
    });
    prepared += 1;
    if (row.prepare_requested_at > 0) {
      yield* alert(
        `🟠 **Pool** ${row.host_id} was not ready ${Math.round(CONTABO_SELF_PREPARE_STALE_MS / 60_000)} min after its self-prepare · reinstalled again`,
      );
    }
  }
  return { adopted, ordered, prepared } satisfies ContaboPoolRefillResult;
});

function poolMachine(instance: ContaboInstance) {
  const location = LOCATION_OF_REGION[instance.region];
  const product = PRODUCT_OF_CONTABO[instance.productId];
  if (instance.displayName !== POOL_REFERENCE || !location || !product) return null;
  return { hostId: `contabo:${instance.instanceId}`, location, product };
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
  return store(() =>
    database
      .prepare(
        `INSERT INTO operator_hosts(host_id, location, product, added_at, removed_at, prepare_requested_at)
         VALUES (?, ?, ?, ?, NULL, 0) ON CONFLICT(host_id) DO NOTHING`,
      )
      .bind(hostId, location, product, now)
      .run(),
  );
}
