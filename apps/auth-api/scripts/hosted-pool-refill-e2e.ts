import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Cause, Effect, Exit, Option, Schema } from "effect";
import { ContaboClient } from "../src/server/contabo-client";
import { CONTABO_SELF_PREPARE_STALE_MS, refillContaboPool } from "../src/server/contabo-pool-refill";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "hosted-pool-refill-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const MINUTE = 60_000;
const OPERATOR_KEYS = ["ssh-ed25519 AAAAoperatorOne one", "ssh-ed25519 AAAAoperatorTwo two"];

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const ContaboBody = Schema.Struct({
  productId: Schema.optional(Schema.String),
  region: Schema.optional(Schema.String),
  imageId: Schema.optional(Schema.String),
  displayName: Schema.optional(Schema.String),
  defaultUser: Schema.optional(Schema.String),
  userData: Schema.optional(Schema.String),
  period: Schema.optional(Schema.Number),
  sshKeys: Schema.optional(Schema.Array(Schema.Number)),
});
type ContaboBody = typeof ContaboBody.Type;
const decodeBody = Schema.decodeUnknownSync(ContaboBody);
const PoolRow = Schema.Struct({
  host_id: Schema.String,
  location: Schema.String,
  product: Schema.String,
  assign_token_hash: Schema.NullOr(Schema.String),
  seen_at: Schema.NullOr(Schema.Number),
  prepare_requested_at: Schema.NullOr(Schema.Number),
});
const decodeRows = Schema.decodeUnknownSync(Schema.Array(PoolRow));

interface FakeInstance {
  instanceId: number;
  displayName: string;
  region: string;
  productId: string;
  status: string;
}

function fakeContabo() {
  const instances = new Map<number, FakeInstance>();
  const orders: ContaboBody[] = [];
  const reinstalls: { instanceId: number; body: ContaboBody }[] = [];
  const signIns: string[] = [];
  let nextId = 202600001;
  let failNextOrder: "refuse" | "lost" | null = null;
  const failReinstall = new Set<number>();
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const page = (data: unknown[]) =>
    json({ data, _pagination: { size: 100, totalElements: data.length, totalPages: 1, page: 1 } });
  const fetch = async (input: string, init: RequestInit) => {
    const url = new URL(input);
    const method = init.method ?? "GET";
    if (url.host === "auth.contabo.com") {
      signIns.push(String(init.body));
      return json({ access_token: "token-1", expires_in: 300 });
    }
    const headers = new Headers(init.headers);
    if (
      headers.get("authorization") !== "Bearer token-1" ||
      !/^[0-9a-f-]{36}$/u.test(headers.get("x-request-id") ?? "")
    ) {
      return json({ message: "unauthorized" }, 401);
    }
    const path = url.pathname.replace("/v1", "");
    const body = decodeBody(init.body ? JSON.parse(String(init.body)) : {});
    if (method === "GET" && path === "/compute/instances") return page([...instances.values()]);
    if (method === "GET" && path === "/compute/images") {
      return page([
        { imageId: "image-2404", name: "ubuntu-24.04" },
        { imageId: "image-2604", name: "ubuntu-26.04" },
      ]);
    }
    if (method === "GET" && path === "/secrets") {
      return page([
        { secretId: 11, name: "openbot-operator-aaaa" },
        { secretId: 12, name: "openbot-operator-bbbb" },
        { secretId: 13, name: "someone-else" },
      ]);
    }
    if (method === "GET" && path === "/secrets/11") return json({ data: [{ secretId: 11, value: OPERATOR_KEYS[0] }] });
    if (method === "GET" && path === "/secrets/12") return json({ data: [{ secretId: 12, value: OPERATOR_KEYS[1] }] });
    if (method === "POST" && path === "/compute/instances") {
      orders.push(body);
      if ([...instances.values()].some((instance) => instance.displayName === body.displayName)) {
        return json(
          { statusCode: 400, message: "Bad Request There is already an instance with the same display name" },
          400,
        );
      }
      if (failNextOrder === "refuse") {
        failNextOrder = null;
        return json({ statusCode: 400, message: ["sshKeys must be an array", "period is invalid"] }, 400);
      }
      const instanceId = nextId++;
      instances.set(instanceId, {
        instanceId,
        displayName: String(body.displayName),
        region: String(body.region),
        productId: String(body.productId),
        status: "provisioning",
      });
      if (failNextOrder === "lost") {
        failNextOrder = null;
        return json({ message: "gateway timeout" }, 504);
      }
      return json({ data: [{ instanceId, productId: body.productId, region: body.region }] }, 201);
    }
    const reinstall = /^\/compute\/instances\/(\d+)$/u.exec(path);
    if (method === "PUT" && reinstall) {
      const instanceId = Number(reinstall[1]);
      if (failReinstall.has(instanceId)) return json({ message: "conflict" }, 409);
      reinstalls.push({ instanceId, body });
      const instance = instances.get(instanceId);
      if (instance) instance.status = "installing";
      return json({ data: [{ instanceId }] });
    }
    return json({ message: "not found" }, 404);
  };
  return {
    instances,
    orders,
    failReinstall,
    reinstalls,
    signIns,
    fetch,
    failNext: (kind: "refuse" | "lost") => {
      failNextOrder = kind;
    },
    add(instance: Omit<FakeInstance, "instanceId">) {
      const instanceId = nextId++;
      instances.set(instanceId, { instanceId, ...instance });
      return instanceId;
    },
    runAll() {
      for (const instance of instances.values()) instance.status = "running";
    },
  };
}

function decodeUserData(userData: string) {
  const files = new Map<string, string>();
  for (const match of userData.matchAll(/- path: (\S+)\n(?: {4}\w+: .*\n)*? {4}content: (\S+)/gu)) {
    files.set(match[1] ?? "", Buffer.from(match[2] ?? "", "base64").toString("utf8"));
  }
  return files;
}

async function run() {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of readdirSync(MIGRATIONS).sort()) database.exec(readFileSync(join(MIGRATIONS, name), "utf8"));
  database
    .prepare(
      "INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES ('owner', 'email:o@example.test', 'o@example.test', 1, 1)",
    )
    .run();
  const machine = database.prepare(
    `INSERT INTO operator_hosts(host_id, location, product, added_at, removed_at, assign_token_hash, seen_at, prepare_requested_at)
     VALUES (?, ?, ?, 1, ?, ?, ?, ?)`,
  );
  machine.run("leaseweb:101", "AMS-01", "VPS01", null, "hash-101", null, null);
  machine.run("leaseweb:104", "WDC-02", "VPS01", null, "hash-104", null, null);
  machine.run("leaseweb:105", "FRA-01", "VPS01", null, "hash-105", null, null);
  machine.run("leaseweb:106", "AMS-01", "VPS03", null, "hash-106", null, null);
  machine.run("leaseweb:102", "AMS-01", "VPS03", 5, null, null, null);
  machine.run("leaseweb:103", "AMS-01", "VPS02", null, null, null, null);
  machine.run("contabo:202500001", "CEU-01", "VPS01", null, null, null, null);

  const contabo = fakeContabo();
  const orphan = contabo.add({ displayName: "pool-0123456789ab", region: "EU", productId: "V155", status: "running" });
  const foreign = contabo.add({ displayName: "custom-01 acme", region: "EU", productId: "V155", status: "running" });
  contabo.instances.set(202500001, {
    instanceId: 202500001,
    displayName: "pool",
    region: "EU",
    productId: "V153",
    status: "running",
  });
  const alerts: string[] = [];
  const t0 = Date.UTC(2026, 11, 2, 12);
  const polling = new Set(["leaseweb:101", "leaseweb:104", "leaseweb:105", "leaseweb:106"]);
  const refill = (now: number) => {
    const seen = database.prepare("UPDATE operator_hosts SET seen_at = ? WHERE host_id = ?");
    for (const hostId of polling) seen.run(now - 10_000, hostId);
    return Effect.runPromiseExit(
      refillContaboPool({
        database: sqliteD1(database),
        contabo: new ContaboClient(
          { clientId: "id", clientSecret: "secret", user: "u@example.test", password: "pw" },
          contabo.fetch,
        ),
        alert: (text) => Effect.sync(() => void alerts.push(text)),
        authApiUrl: "https://api.openbot.run",
        now,
      }),
    );
  };
  const rows = () =>
    decodeRows(
      database
        .prepare(
          "SELECT host_id, location, product, assign_token_hash, seen_at, prepare_requested_at FROM operator_hosts ORDER BY host_id",
        )
        .all(),
    );
  const row = (hostId: string) => rows().find((item) => item.host_id === hostId);
  const value = <A>(exit: Exit.Exit<A, unknown>) => (Exit.isSuccess(exit) ? exit.value : null);

  const first = value(await refill(t0));
  const managed = rows().filter((item) => item.prepare_requested_at !== null);
  check(
    "the first run adopts the pool instance that D1 does not have, and leaves an instance with another reference",
    row(`contabo:${orphan}`)?.product === "VPS03" &&
      row(`contabo:${orphan}`)?.location === "CEU-01" &&
      row(`contabo:${foreign}`) === undefined &&
      first?.adopted === 1,
    { first, orphan: row(`contabo:${orphan}`) },
  );
  check(
    "it buys up to 3 machines of VPS01 and VPS03, counting ready machines of the euro locations at every provider and its own machines in progress",
    first?.ordered === 2 &&
      contabo.orders.filter((order) => order.productId === "V153").length === 1 &&
      contabo.orders.filter((order) => order.productId === "V155").length === 1 &&
      !contabo.orders.some((order) => order.productId === "V154"),
    { first, orders: contabo.orders.map((order) => order.productId) },
  );
  check(
    "each order is a 12-month EU instance with its own reference pool-<12 hex>, the newest Ubuntu image, root and the operator key secrets",
    new Set(contabo.orders.map((order) => order.displayName)).size === contabo.orders.length &&
      contabo.orders.every(
        (order) =>
          order.region === "EU" &&
          order.period === 12 &&
          /^pool-[0-9a-f]{12}$/u.test(String(order.displayName)) &&
          order.imageId === "image-2604" &&
          order.defaultUser === "root" &&
          JSON.stringify(order.sshKeys) === "[11,12]",
      ),
    contabo.orders,
  );
  check(
    "each bought or adopted machine waits for its first self-prepare, and the machines of the operator do not",
    managed.length === 3 &&
      managed.every((item) =>
        item.host_id === `contabo:${orphan}`
          ? item.prepare_requested_at === t0 && item.assign_token_hash !== null
          : item.prepare_requested_at === 0 && item.assign_token_hash === null,
      ) &&
      row("contabo:202500001")?.prepare_requested_at === null,
    managed,
  );
  check(
    "the adopted machine, already running, gets its self-prepare in the same run",
    first?.prepared === 1 && contabo.reinstalls.length === 1 && contabo.reinstalls[0]?.instanceId === orphan,
    { first, reinstalls: contabo.reinstalls.map((item) => item.instanceId) },
  );

  const second = value(await refill(t0 + 5 * MINUTE));
  check(
    "a machine that is not running yet waits, and a full buffer buys nothing",
    second?.ordered === 0 && second.prepared === 0 && contabo.orders.length === 2,
    second,
  );

  contabo.runAll();
  const third = value(await refill(t0 + 10 * MINUTE));
  const reinstalled = contabo.reinstalls.slice(1);
  const files = decodeUserData(String(reinstalled[0]?.body.userData ?? ""));
  const preparedRow = row(`contabo:${reinstalled[0]?.instanceId}`);
  const token = (files.get("/etc/openbot-pool-prepare/token") ?? "").trim();
  const tokenHash = token
    ? Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))).toString("base64url")
    : "";
  check(
    "each bought machine that runs gets one reinstall with the self-prepare user data",
    third?.prepared === 2 &&
      new Set(contabo.reinstalls.map((item) => item.instanceId)).size === 3 &&
      reinstalled.every(
        (item) => item.body.imageId === "image-2604" && JSON.stringify(item.body.sshKeys) === "[11,12]",
      ),
    { third, reinstalls: contabo.reinstalls.map((item) => item.instanceId) },
  );
  check(
    "the user data names the machine and the account service, holds the operator keys, and D1 has only the hash of its token",
    files.get("/etc/openbot-pool-prepare/prepare.env") ===
      `HOST=contabo:${reinstalled[0]?.instanceId}\nAUTH_API=https://api.openbot.run\n` &&
      Buffer.from(files.get("/etc/openbot-pool-prepare/operator-keys") ?? "", "base64").toString("utf8") ===
        `${OPERATOR_KEYS.join("\n")}\n` &&
      /^[A-Za-z0-9_-]{43}$/u.test(token) &&
      preparedRow?.assign_token_hash === tokenHash &&
      preparedRow?.seen_at === null &&
      preparedRow?.prepare_requested_at === t0 + 10 * MINUTE &&
      (files.get("/usr/local/sbin/openbot-pool-self-prepare") ?? "").includes("move-from-boat.sh prepare"),
    { files: [...files.keys()], row: preparedRow },
  );
  check(
    "the Contabo sign-in sends the credentials only to the Contabo token endpoint, once for the run",
    contabo.signIns.length === 3 && contabo.signIns.every((body) => body.includes("grant_type=password")),
    contabo.signIns.length,
  );

  const fourth = value(await refill(t0 + 20 * MINUTE));
  check("a self-prepare that is younger than 45 minutes is not started again", fourth?.prepared === 0, fourth);

  const readyHost = `contabo:${reinstalled[0]?.instanceId}`;
  const lateHost = `contabo:${reinstalled[1]?.instanceId}`;
  database.prepare("UPDATE operator_hosts SET seen_at = ? WHERE host_id = ?").run(t0 + 15 * MINUTE, readyHost);
  polling.add(readyHost);
  for (const instance of contabo.instances.values()) instance.status = "running";
  const alertsBefore = alerts.length;
  const late = t0 + 10 * MINUTE + CONTABO_SELF_PREPARE_STALE_MS + MINUTE;
  const fifth = value(await refill(late));
  const again = contabo.reinstalls.slice(3).map((item) => `contabo:${item.instanceId}`);
  check(
    "after 45 minutes each machine that never asked for a server is reinstalled again, with an alert, and a ready one is not",
    fifth?.prepared === 2 &&
      !again.includes(readyHost) &&
      again.includes(lateHost) &&
      alerts.slice(alertsBefore).filter((text) => text.includes("was not ready")).length === 2,
    { fifth, again, alerts: alerts.slice(alertsBefore) },
  );

  database
    .prepare(
      `INSERT INTO hosted_servers(server_id, owner_user_id, name, operator_host, size, plan, billing_interval, currency,
         desired_state, observed_state, idempotency_key, created_at, updated_at)
       VALUES ('bought', 'owner', 'Bought', ?, 'small', 'starter', 'month', 'eur', 'running', 'starting', 'key-bought', 1, 1)`,
    )
    .run(readyHost);
  const sixth = value(await refill(late + 5 * MINUTE));
  check(
    "a purchase that takes a ready machine buys one new machine of its product",
    sixth?.ordered === 1 &&
      contabo.orders.at(-1)?.productId === (row(readyHost)?.product === "VPS01" ? "V153" : "V155"),
    { sixth, product: row(readyHost)?.product },
  );

  database.prepare("UPDATE operator_hosts SET removed_at = 9 WHERE product = 'VPS01'").run();
  contabo.failNext("lost");
  const instancesBeforeLost = contabo.instances.size;
  const lost = await refill(late + 10 * MINUTE);
  const lostInstance = [...contabo.instances.values()].at(-1)?.instanceId;
  check(
    "an order whose answer is lost fails the run and stores nothing",
    Exit.isFailure(lost) &&
      contabo.instances.size === instancesBeforeLost + 1 &&
      row(`contabo:${lostInstance}`) === undefined,
    { lost: Exit.isFailure(lost), lostInstance },
  );
  const ordersBefore = contabo.orders.length;
  const recovered = value(await refill(late + 15 * MINUTE));
  check(
    "the next run adopts the lost instance, counts it, and buys only the rest of the buffer",
    recovered?.adopted === 1 &&
      recovered.ordered === 2 &&
      row(`contabo:${lostInstance}`)?.prepare_requested_at === 0 &&
      contabo.orders.length === ordersBefore + 2,
    { recovered, orders: contabo.orders.length - ordersBefore },
  );

  database.prepare("UPDATE operator_hosts SET removed_at = 9 WHERE product = 'VPS01'").run();
  contabo.failNext("refuse");
  const instancesBeforeRefused = contabo.instances.size;
  const rowsBeforeRefused = rows().length;
  const refused = await refill(late + 20 * MINUTE);
  const refusedMessage = Exit.isFailure(refused)
    ? Option.getOrUndefined(Cause.findErrorOption(refused.cause))?.message
    : undefined;
  check(
    "a refused order fails the run with the reason of Contabo, and no instance and no row is added",
    refusedMessage === "Contabo order failed: 400 · sshKeys must be an array; period is invalid" &&
      contabo.instances.size === instancesBeforeRefused &&
      rows().length === rowsBeforeRefused,
    { refusedMessage, instances: contabo.instances.size - instancesBeforeRefused },
  );

  database
    .prepare("INSERT INTO hosted_pool_refill_lease(id, holder, expires_at) VALUES (1, 'other', ?)")
    .run(late + 60 * MINUTE);
  const ordersBeforeLease = contabo.orders.length;
  const leased = await refill(late + 25 * MINUTE);
  check(
    "a run that finds the lease of another run does nothing",
    Exit.isSuccess(leased) && leased.value === null && contabo.orders.length === ordersBeforeLease,
    Exit.isSuccess(leased) ? leased.value : "failed",
  );
  database.prepare("DELETE FROM hosted_pool_refill_lease").run();

  const orphanInstance = contabo.instances.get(orphan);
  if (orphanInstance) orphanInstance.status = "stopped";
  const hourly = Date.UTC(2026, 11, 2, 14);
  const alertsBeforeDead = alerts.length;
  const deadRun = value(await refill(hourly));
  check(
    "a machine of the Worker that Contabo stopped is not counted: it is replaced and named in an alert",
    deadRun?.dead.includes(`contabo:${orphan} (stopped)`) === true &&
      contabo.orders.at(-1)?.productId === "V155" &&
      alerts.slice(alertsBeforeDead).some((text) => text.includes("not alive") && text.includes(`contabo:${orphan}`)),
    { deadRun, alerts: alerts.slice(alertsBeforeDead) },
  );
  check(
    "the lease is released after a run",
    database.prepare("SELECT COUNT(*) AS n FROM hosted_pool_refill_lease").get()?.n === 0,
  );

  for (const instance of contabo.instances.values())
    if (instance.status === "provisioning") instance.status = "running";
  const failing = deadRun ? [...contabo.instances.values()].at(-1)?.instanceId : undefined;
  if (failing !== undefined) contabo.failReinstall.add(failing);
  const failingRun = value(await refill(hourly + 5 * MINUTE));
  check(
    "a refused reinstall rolls its machine back and does not stop the other self-prepares",
    failingRun?.failed === 1 && (failingRun.prepared ?? 0) > 0 && row(`contabo:${failing}`)?.prepare_requested_at === 0,
    { failingRun, failing: row(`contabo:${failing}`) },
  );
  const silentHost = `contabo:${failingRun ? [...contabo.instances.values()].at(-2)?.instanceId : ""}`;
  const silentRow = row(silentHost);
  const silentAt = (silentRow?.prepare_requested_at ?? 0) + MINUTE;
  database.prepare("UPDATE operator_hosts SET seen_at = ? WHERE host_id = ?").run(silentAt, silentHost);
  const silentInstance = contabo.instances.get(Number(silentHost.slice("contabo:".length)));
  if (silentInstance) silentInstance.status = "running";
  const reinstallsBeforeSilent = contabo.reinstalls.length;
  const silentRun = value(await refill(silentAt + CONTABO_SELF_PREPARE_STALE_MS + MINUTE));
  check(
    "a machine of the Worker that was ready and then stopped asking for a server is replaced and prepared again",
    (silentRun?.ordered ?? 0) > 0 &&
      contabo.reinstalls.slice(reinstallsBeforeSilent).some((item) => `contabo:${item.instanceId}` === silentHost),
    { silentRun, silentHost, silentRow },
  );
  check(
    "a running machine of the operator is never reinstalled by the Worker",
    !contabo.reinstalls.some((item) => item.instanceId === 202500001) &&
      row("contabo:202500001")?.prepare_requested_at === null,
  );
}

await run();
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
for (const item of checks) console.log(`${item.passed ? "ok  " : "FAIL"} ${item.name}`);
console.log(`Report: ${join(OUT, "report.json")}`);
if (checks.some((item) => !item.passed)) process.exitCode = 1;
