import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Effect, Exit } from "effect";
import { BillingService } from "../src/server/billing-service";
import { HostedServerService } from "../src/server/hosted-server-service";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "hosted-tick-scale-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const OWNER = "owner";
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const T0 = Date.UTC(2026, 11, 16, 12);
const FAILING_SANDBOX = "bx_failing_";
const CANDIDATE_PAGE = "AS sort_key";
const KEY_PAGE = "server_id > ?";
const CLAIM_SWEEP = "claim_token_hash IS NOT NULL AND claim_expires_at <= ?";

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

interface WorldOptions {
  readonly failQuery?: string;
}

function world(options: WorldOptions = {}) {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of readdirSync(MIGRATIONS).sort()) database.exec(readFileSync(join(MIGRATIONS, name), "utf8"));
  database
    .prepare("INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES (?, ?, ?, 1, 1)")
    .run(OWNER, "email:owner@example.test", "owner@example.test");
  const queries: string[] = [];
  const d1 = sqliteD1(database, async (query) => {
    queries.push(query);
    if (options.failQuery && query.includes(options.failQuery)) throw new Error("D1 query failed");
  });
  const boatDeletes: string[] = [];
  const boatFetch = async (input: string, init: RequestInit) => {
    const path = new URL(input).pathname.replace("/api/v1", "");
    const method = init.method ?? "GET";
    const sandboxId = decodeURIComponent(path.split("/")[2] ?? "");
    if (method === "DELETE") {
      boatDeletes.push(sandboxId);
      if (sandboxId.startsWith(FAILING_SANDBOX)) return Response.json({ ok: false }, { status: 500 });
    }
    return Response.json({ ok: true, sandbox: { id: sandboxId, state: "archived" } });
  };
  const billing = new BillingService({
    database: d1,
    billing: d1,
    secretKey: "sk_test_none",
    webhookSecret: null,
    fetch: async () => Response.json({ error: { type: "api_error" } }, { status: 500 }),
    now: () => T0,
  });
  const service = new HostedServerService(
    {
      DB: d1,
      HOSTED_SERVERS_ENABLED: "true",
      BOAT_API_KEY: "boat-key",
      BOAT_WEBHOOK_SECRET: "webhook-secret",
      HOSTED_SERVER_TEMPLATE: "tpl_1",
      REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ kty: "EC", crv: "P-256", d: "private-value-of-the-test-key" }),
    },
    {
      fetch: boatFetch,
      now: () => T0,
      billing,
      removeHost: () => Effect.void,
      schedule: () => undefined,
    },
  );
  const insert = database.prepare(
    `INSERT INTO hosted_servers(
       server_id, owner_user_id, name, provider_sandbox_id, provider_template, size, plan, billing_interval, currency,
       desired_state, observed_state, idempotency_key, created_at, updated_at
     ) VALUES (?, ?, ?, ?, 'tpl_1', 'default', 'standard', 'month', 'eur', ?, ?, ?, 1, ?)`,
  );
  const server = (id: string, state: { sandbox?: string; desired: string; observed: string; updatedAt: number }) =>
    insert.run(
      id,
      OWNER,
      `Server ${id}`,
      state.sandbox ?? null,
      state.desired,
      state.observed,
      `key-${id}`,
      state.updatedAt,
    );
  const subscribe = database.prepare(
    `INSERT INTO billing_subscriptions(
       stripe_subscription_id, user_id, stripe_customer_id, server_id, plan, interval, currency, amount, status,
       current_period_end, cancel_at_period_end, updated_at
     ) VALUES (?, ?, 'cus_1', ?, 'standard', 'month', 'eur', 2900, ?, ?, 0, ?)`,
  );
  const observed = (serverId: string) =>
    database.prepare("SELECT observed_state FROM hosted_servers WHERE server_id = ?").get(serverId)?.observed_state;
  const tick = (at: number) => Effect.runPromiseExit(service.tick(at));
  return { database, queries, boatDeletes, server, subscribe, observed, tick };
}

async function deleteQueueRotates() {
  const state = world();
  for (let index = 0; index < 25; index += 1) {
    const id = `failing-${String(index).padStart(2, "0")}`;
    state.server(id, {
      sandbox: `${FAILING_SANDBOX}${id}`,
      desired: "deleted",
      observed: "stopped",
      updatedAt: T0 - DAY + index,
    });
  }
  state.server("deletable", {
    sandbox: "bx_deletable",
    desired: "deleted",
    observed: "stopped",
    updatedAt: T0 - MINUTE,
  });
  const first = await state.tick(T0);
  const afterFirst = state.observed("deletable");
  const second = await state.tick(T0 + 5 * MINUTE);
  check(
    "a delete that keeps failing does not block the deletes after it",
    Exit.isSuccess(first) && Exit.isSuccess(second) && state.observed("deletable") === "deleted",
    { afterFirst, afterSecond: state.observed("deletable"), boatDeletes: state.boatDeletes.length },
  );
  const failingLeft = state.database
    .prepare(
      "SELECT COUNT(*) AS count FROM hosted_servers WHERE server_id LIKE 'failing-%' AND observed_state = 'stopped'",
    )
    .get()?.count;
  const retried = state.database
    .prepare("SELECT COUNT(*) AS count FROM hosted_servers WHERE server_id LIKE 'failing-%' AND updated_at >= ?")
    .get(T0)?.count;
  check("a failed delete stays queued and moves to the end of the queue", failingLeft === 25 && retried === 25, {
    failingLeft,
    retried,
  });
  state.database.close();
}

async function failedStepDoesNotStopTheTick() {
  const state = world({ failQuery: CLAIM_SWEEP });
  state.server("deletable", { sandbox: "bx_deletable", desired: "deleted", observed: "stopped", updatedAt: T0 - DAY });
  const exit = await state.tick(T0);
  check(
    "a failed step does not stop the other steps, and the tick still reports the failure",
    Exit.isFailure(exit) && state.observed("deletable") === "deleted",
    { exit: Exit.isFailure(exit) ? "failure" : "success", observed: state.observed("deletable") },
  );
  state.database.close();
}

async function candidatesComeInPages() {
  const state = world();
  const old = T0 - 2 * DAY;
  for (let index = 0; index < 1200; index += 1) {
    const id = `held-${String(index).padStart(4, "0")}`;
    state.server(id, { desired: "running", observed: "awaiting_payment", updatedAt: old });
    state.subscribe.run(`sub_${id}`, OWNER, id, "unpaid", Math.floor((T0 + 30 * DAY) / 1000), old);
  }
  state.server("zz-abandoned", { desired: "running", observed: "awaiting_payment", updatedAt: old });
  const exit = await state.tick(T0);
  const pages = state.queries.filter((query) => query.includes(CANDIDATE_PAGE)).length;
  const keyPages = state.queries.filter((query) => query.includes(KEY_PAGE)).length;
  const offsetPages = state.queries.filter((query) => query.includes("OFFSET")).length;
  check(
    "an abandoned checkout after more than two pages of candidates is removed",
    Exit.isSuccess(exit) && state.observed("zz-abandoned") === "deleted",
    { observed: state.observed("zz-abandoned"), exit: Exit.isSuccess(exit) ? "success" : "failure" },
  );
  check("the candidate reads come in key pages of 500", pages >= 6 && keyPages >= 4 && offsetPages === 0, {
    pages,
    keyPages,
    offsetPages,
  });
  const kept = state.database
    .prepare(
      "SELECT COUNT(*) AS count FROM hosted_servers WHERE server_id LIKE 'held-%' AND observed_state = 'awaiting_payment'",
    )
    .get()?.count;
  check("servers with an open plan stay as they are", kept === 1200, { kept });
  state.database.close();
}

async function run() {
  await deleteQueueRotates();
  await failedStepDoesNotStopTheTick();
  await candidatesComeInPages();
}

await run().catch((error: unknown) => {
  check("the E2E ran to its end", false, error instanceof Error ? error.stack : String(error));
});
await mkdir(OUT, { recursive: true });
const failed = checks.filter((entry) => !entry.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed: failed.length === 0, checks }, null, 2)}\n`);
for (const entry of checks) console.info(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
if (failed.length > 0) {
  for (const entry of failed) console.error(entry.name, JSON.stringify(entry.detail, null, 2));
  process.exit(1);
}
