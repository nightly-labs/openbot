import { createHmac } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import {
  ACCOUNT_ANALYTICS_SCHEMA_VERSION,
  type AccountAnalyticsEvent,
  createAccountAnalytics,
  MAX_HOSTED_START_MS,
} from "../src/server/account-analytics";
import { HostedServerService } from "../src/server/hosted-server-service";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "hosted-start-time-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const SERVER_ID = "server-1";
const SANDBOX_ID = "bx_1";
const WEBHOOK_SECRET = "webhook-secret";
const ALERT_URL = "https://alerts.example.test/pool";
const OWNER = {
  id: "owner",
  email: "owner@example.test",
  name: null,
  avatarUrl: null,
  analyticsEnabled: null,
  chatColor: null,
};
const SECOND = 1_000;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

type Ready = Extract<AccountAnalyticsEvent, { name: "hosted_server_action" }>;

function migratedDatabase(): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of readdirSync(MIGRATIONS).sort()) database.exec(readFileSync(join(MIGRATIONS, name), "utf8"));
  return database;
}

async function workerTimesEachStart() {
  const database = migratedDatabase();
  const t0 = Date.UTC(2026, 10, 5, 12);
  const clock = { now: t0 };
  database
    .prepare("INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES (?, ?, ?, 1, 1)")
    .run(OWNER.id, `email:${OWNER.email}`, OWNER.email);
  database
    .prepare(
      `INSERT INTO hosted_servers(
         server_id, owner_user_id, name, provider_sandbox_id, size, plan, billing_interval, currency,
         desired_state, observed_state, idempotency_key, created_at, updated_at
       ) VALUES (?, ?, 'Cloud server', ?, 'default', 'standard', 'month', 'eur', 'running', 'stopped', 'key-1', 1, ?)`,
    )
    .run(SERVER_ID, OWNER.id, SANDBOX_ID, t0 - 10 * 60 * SECOND);

  let boatState = "archived";
  const boatFetch = async (input: string, init: RequestInit) => {
    const path = new URL(input).pathname.replace("/api/v1", "");
    if (path.endsWith("/resume")) return Response.json({ ok: true });
    if (path.endsWith("/commands"))
      return Response.json({ ok: true, type: "command.finished", exitCode: 0, stdout: "", stderr: "" });
    if ((init.method ?? "GET") === "GET")
      return Response.json({ ok: true, sandbox: { id: SANDBOX_ID, state: boatState } });
    return Response.json({ ok: true });
  };
  const tracked: Ready[] = [];
  const scheduled: Promise<void>[] = [];
  const service = new HostedServerService(
    {
      DB: sqliteD1(database),
      HOSTED_SERVERS_ENABLED: "true",
      BOAT_API_KEY: "boat-key",
      BOAT_WEBHOOK_SECRET: WEBHOOK_SECRET,
    },
    {
      fetch: boatFetch,
      now: () => clock.now,
      schedule: (work) => scheduled.push(Effect.runPromise(work)),
      analytics: {
        track: (_account, event) => {
          if (event.name === "hosted_server_action") tracked.push(event);
        },
      },
    },
  );
  const ready = () => tracked.filter((event) => event.action === "ready");
  const startTime = () =>
    database.prepare("SELECT start_requested_at FROM hosted_servers WHERE server_id = ?").get(SERVER_ID)
      ?.start_requested_at;
  let delivery = 0;
  const webhook = (type: string, state: string, at: number) => {
    clock.now = at;
    delivery += 1;
    const deliveryId = `delivery-${delivery}`;
    const timestamp = String(Math.floor(at / SECOND));
    const body = JSON.stringify({
      type,
      createdAt: new Date(at).toISOString(),
      data: { state, sandbox: { id: SANDBOX_ID } },
    });
    const signature = `v1=${createHmac("sha256", WEBHOOK_SECRET).update(`${deliveryId}.${timestamp}.${body}`).digest("hex")}`;
    return Effect.runPromise(service.handleWebhook({ deliveryId, timestamp, signature, body }));
  };

  clock.now = t0;
  const woken = await Effect.runPromise(service.wake(OWNER, SERVER_ID));
  await Promise.all(scheduled.splice(0));
  check("a client wake stores the start time", woken.state === "waking" && startTime() === t0, {
    state: woken.state,
    startRequestedAt: startTime(),
  });
  boatState = "running";
  await webhook("sandbox.ready", "running", t0 + 42 * SECOND);
  check(
    "the webhook of the usable sandbox sends one ready event with the time and reason of the wake",
    ready().length === 1 && ready()[0]?.durationMs === 42 * SECOND && ready()[0]?.reason === "message",
    ready(),
  );
  check("the ready event clears the start time", startTime() === null, { startRequestedAt: startTime() });
  await webhook("sandbox.ready", "running", t0 + 50 * SECOND);
  clock.now = t0 + 10 * 60 * SECOND;
  await Effect.runPromise(service.tick(clock.now));
  await Effect.runPromise(service.wake(OWNER, SERVER_ID));
  check("a later report of the running sandbox sends no second event", ready().length === 1, ready());

  const t1 = t0 + 20 * 60 * SECOND;
  boatState = "archived";
  await webhook("sandbox.archived", "archived", t1);
  await Promise.all(scheduled.splice(0));
  check("a provider stop stores the start time of the restart", startTime() === t1, { startRequestedAt: startTime() });
  boatState = "running";
  clock.now = t1 + 3 * 60 * SECOND;
  await Effect.runPromise(service.tick(clock.now));
  check(
    "the cron that sees the usable sandbox sends the ready event of the restart",
    ready().length === 2 && ready()[1]?.durationMs === 3 * 60 * SECOND && ready()[1]?.reason === "restart",
    ready(),
  );

  const t2 = t1 + 60 * 60 * SECOND;
  boatState = "archived";
  await webhook("sandbox.archived", "archived", t2);
  await Promise.all(scheduled.splice(0));
  database
    .prepare("UPDATE hosted_servers SET start_requested_at = ? WHERE server_id = ?")
    .run(t2 - MAX_HOSTED_START_MS - SECOND, SERVER_ID);
  boatState = "running";
  await webhook("sandbox.ready", "running", t2 + 30 * SECOND);
  check(
    "a start time older than the limit is cleared and sends no event",
    ready().length === 2 && startTime() === null,
    { ready: ready(), startRequestedAt: startTime() },
  );
}

async function openPanelBodyHasTheTime() {
  const bodies: unknown[] = [];
  const work: Promise<void>[] = [];
  const analytics = createAccountAnalytics({
    clientId: "client",
    clientSecret: "secret",
    fetch: async (_input, init) => {
      bodies.push(JSON.parse(String(init.body)));
      return new Response(null, { status: 202 });
    },
    schedule: (send) => work.push(Effect.runPromise(send)),
    database: sqliteD1(migratedDatabase()),
  });
  const event = (durationMs: number, reason: Ready["reason"] = "create"): Ready => ({
    name: "hosted_server_action",
    action: "ready",
    plan: "standard",
    size: "default",
    reason,
    durationMs,
  });
  analytics.track("owner", event(61_234));
  analytics.track("owner", event(MAX_HOSTED_START_MS + 1, "message"));
  analytics.track("owner", { name: "hosted_server_action", action: "woken", reason: "message", durationMs: 5 });
  await Promise.all(work);
  const properties = bodies.map((body) =>
    isDynamicRecord(body) && isDynamicRecord(body.payload) && isDynamicRecord(body.payload.properties)
      ? body.payload.properties
      : null,
  );
  check(
    "the OpenPanel body of ready has the action, reason, time and generation",
    properties[0]?.action === "ready" &&
      properties[0]?.reason === "create" &&
      properties[0]?.duration_ms === 61_234 &&
      properties[0]?.event_schema_version === ACCOUNT_ANALYTICS_SCHEMA_VERSION,
    properties[0],
  );
  check(
    "a time over the limit and a time on another action are dropped",
    properties[1]?.action === "ready" &&
      !("duration_ms" in (properties[1] ?? {})) &&
      properties[2]?.action === "woken" &&
      !("duration_ms" in (properties[2] ?? {})),
    properties.slice(1),
  );
}

async function workerFailsLostStarts() {
  const database = migratedDatabase();
  const now = Date.UTC(2026, 11, 9, 12);
  const clock = { now };
  const lostAt = now - 31 * 60 * SECOND;
  const leaseMs = 2 * 60 * 60 * SECOND;
  database
    .prepare("INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES (?, ?, ?, 1, 1)")
    .run(OWNER.id, `email:${OWNER.email}`, OWNER.email);
  const insert = (
    serverId: string,
    fields: {
      desired?: string;
      observed: string;
      error?: string;
      requestedAt: number;
      moveStartedAt?: number;
      leaseUntil?: number;
    },
  ) =>
    database
      .prepare(
        `INSERT INTO hosted_servers(
           server_id, owner_user_id, name, provider_sandbox_id, size, plan, billing_interval, currency,
           desired_state, observed_state, observed_error, idempotency_key, created_at, updated_at,
           start_requested_at, move_started_at, lease_until
         ) VALUES (?, ?, 'Cloud server', ?, 'default', 'standard', 'month', 'eur', ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      )
      .run(
        serverId,
        OWNER.id,
        `bx_${serverId}`,
        fields.desired ?? "running",
        fields.observed,
        fields.error ?? null,
        `key-${serverId}`,
        now,
        fields.requestedAt,
        fields.moveStartedAt ?? null,
        fields.leaseUntil ?? null,
      );
  insert("lost-starting", { observed: "starting", requestedAt: lostAt });
  insert("lost-creating", { observed: "creating", requestedAt: lostAt });
  insert("lost-waking", { observed: "waking", requestedAt: lostAt, leaseUntil: lostAt + leaseMs });
  insert("recent-resume", { observed: "waking", requestedAt: lostAt, leaseUntil: now - 10 * 60 * SECOND + leaseMs });
  insert("recent-starting", { observed: "starting", requestedAt: now - 29 * 60 * SECOND });
  insert("provider-limit", { observed: "waking", error: "provider_limit", requestedAt: lostAt });
  insert("moving", { observed: "starting", requestedAt: lostAt, moveStartedAt: lostAt });
  insert("idle-wake", { desired: "idle", observed: "waking", requestedAt: lostAt });
  insert("restoring", { observed: "starting", requestedAt: lostAt });
  database
    .prepare(
      `INSERT INTO hosted_server_archives(
         object_key, server_id, region, bucket, version_id, size_bytes, sha256, wrapped_key,
         plan_ended_at, delete_after, created_at
       ) VALUES ('archive-1', 'restoring', 'eu', 'bucket', 'v1', 1, ?, 'key', 1, ?, 1)`,
    )
    .run("a".repeat(64), now + 24 * 60 * 60 * SECOND);

  const alerts: string[] = [];
  const boatFetch = async (input: string, init: RequestInit) => {
    if (input === ALERT_URL) {
      alerts.push(String(JSON.parse(String(init.body)).content));
      return new Response(null, { status: 204 });
    }
    const path = new URL(input).pathname.replace("/api/v1", "");
    if (path.endsWith("/resume")) return Response.json({ ok: true });
    if (path.endsWith("/commands"))
      return Response.json({ ok: true, type: "command.finished", exitCode: 0, stdout: "", stderr: "" });
    if ((init.method ?? "GET") === "GET")
      return Response.json({ ok: true, sandbox: { id: path.split("/").at(-1), state: "provisioning" } });
    return Response.json({ ok: true });
  };
  const scheduled: Promise<void>[] = [];
  const setupFailures: Ready[] = [];
  const service = new HostedServerService(
    {
      DB: sqliteD1(database),
      HOSTED_SERVERS_ENABLED: "true",
      BOAT_API_KEY: "boat-key",
      BOAT_WEBHOOK_SECRET: WEBHOOK_SECRET,
      HOSTED_POOL_ALERT_WEBHOOK_URL: ALERT_URL,
    },
    {
      fetch: boatFetch,
      now: () => clock.now,
      schedule: (work) => scheduled.push(Effect.runPromise(work)),
      analytics: {
        track: (_account, event) => {
          if (event.name === "hosted_server_action" && event.action === "setup_failed") setupFailures.push(event);
        },
      },
    },
  );
  const row = (serverId: string) =>
    database
      .prepare("SELECT observed_state, observed_error, start_requested_at FROM hosted_servers WHERE server_id = ?")
      .get(serverId);
  const failed = (serverId: string) => {
    const value = row(serverId);
    return value?.observed_state === "error" && value.observed_error === "start_failed";
  };

  await Effect.runPromise(service.tick(now));
  await Promise.all(scheduled.splice(0));
  check(
    "a start that stays in creating or starting, or in waking after its resume, for 30 minutes becomes a start failure",
    ["lost-starting", "lost-creating", "lost-waking"].every(failed),
    ["lost-starting", "lost-creating", "lost-waking"].map(row),
  );
  const kept = ["recent-starting", "recent-resume", "provider-limit", "moving", "idle-wake", "restoring"];
  check(
    "a recent start, a recent resume, a provider limit wait, a move, a background wake and a restore keep their state",
    kept.every((serverId) => !failed(serverId)),
    kept.map(row),
  );
  check(
    "each lost start sends one operator alert and one setup failure event",
    alerts.length === 3 &&
      alerts.every((text) => text.includes("Start lost")) &&
      setupFailures.length === 3 &&
      setupFailures.every((event) => event.error === "start_failed" && event.machine === "boat"),
    { alerts, setupFailures },
  );

  clock.now = now + 5 * 60 * SECOND;
  await Effect.runPromise(service.tick(clock.now));
  await Promise.all(scheduled.splice(0));
  check(
    "a later tick fails a start that passed the limit since, with no second alert for the earlier ones",
    alerts.length === 4 && failed("recent-starting") && alerts[3]?.includes("recent-s") === true,
    alerts,
  );
  check(
    "a provider limit wait that goes through after the limit is not failed",
    !failed("provider-limit"),
    row("provider-limit"),
  );

  let delivery = 0;
  const webhook = (serverId: string, type: string, state: string) => {
    delivery += 1;
    const deliveryId = `lost-delivery-${delivery}`;
    const timestamp = String(Math.floor(clock.now / SECOND));
    const body = JSON.stringify({
      type,
      createdAt: new Date(clock.now).toISOString(),
      data: { state, sandbox: { id: `bx_${serverId}` } },
    });
    const signature = `v1=${createHmac("sha256", WEBHOOK_SECRET).update(`${deliveryId}.${timestamp}.${body}`).digest("hex")}`;
    return Effect.runPromise(service.handleWebhook({ deliveryId, timestamp, signature, body }));
  };
  clock.now = now + 10 * 60 * SECOND;
  const lostWakingStart = row("lost-waking")?.start_requested_at;
  await webhook("lost-waking", "sandbox.archived", "archived");
  await Promise.all(scheduled.splice(0));
  await Effect.runPromise(service.tick(clock.now));
  await Promise.all(scheduled.splice(0));
  check(
    "a failed start whose machine is archived stays failed and is not started again with no Retry",
    failed("lost-waking") && row("lost-waking")?.start_requested_at === lostWakingStart && alerts.length === 4,
    { lostWaking: row("lost-waking"), alerts },
  );
  await webhook("lost-creating", "sandbox.ready", "running");
  await Promise.all(scheduled.splice(0));
  check(
    "a failed start whose machine becomes usable later is running again",
    row("lost-creating")?.observed_state === "running",
    row("lost-creating"),
  );

  const woken = await Effect.runPromise(service.wake(OWNER, "lost-starting"));
  await Promise.all(scheduled.splice(0));
  check(
    "Retry on a failed start starts the machine again with a new start time",
    woken.state === "waking" && row("lost-starting")?.start_requested_at === clock.now,
    { state: woken.state, row: row("lost-starting") },
  );
}

let passed = false;
try {
  await workerTimesEachStart();
  await workerFailsLostStarts();
  await openPanelBodyHasTheTime();
  passed = checks.every((item) => item.passed);
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
}
for (const item of checks) console.log(`${item.passed ? "ok  " : "FAIL"} ${item.name}`);
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exit(1);
