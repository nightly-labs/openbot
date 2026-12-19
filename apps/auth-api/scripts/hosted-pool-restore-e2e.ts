import { randomBytes, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Result } from "effect";
import {
  ARCHIVE_REGION,
  B2_BUCKET,
  newArchiveKey,
  presign,
  wrapArchiveKey,
} from "../../../scripts/hosting/pool-archive";
import { BillingService } from "../src/server/billing-service";
import { randomToken, sha256 } from "../src/server/crypto";
import {
  ARCHIVE_DOWNLOAD_SECONDS,
  archiveRestore,
  hostedArchiveKeys,
  presignArchiveDownload,
  unwrapArchiveKey,
} from "../src/server/hosted-archive-restore";
import {
  HostedServerService,
  OPERATOR_HOST_DATA_KEPT_MS,
  POOL_RESTORE_MAX_FAILURES,
  POOL_RESTORE_VERSION,
} from "../src/server/hosted-server-service";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "hosted-pool-restore-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const ALERT_URL = "https://alerts.example/webhook";
const OWNER = {
  id: "owner",
  email: "owner@example.test",
  name: null,
  avatarUrl: null,
  analyticsEnabled: null,
  chatColor: null,
};
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WRAP_SECRET = randomBytes(32);
const B2_WORKER = { id: "003worker-key-id", secret: "worker-application-key" };

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function migratedDatabase(): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of readdirSync(MIGRATIONS).sort()) database.exec(readFileSync(join(MIGRATIONS, name), "utf8"));
  return database;
}

async function failure(call: Effect.Effect<unknown, unknown>) {
  const result = await Effect.runPromise(Effect.result(call));
  if (Result.isSuccess(result)) return null;
  const error = result.failure;
  return isDynamicRecord(error) ? { status: error.status, code: error.code, reason: error.reason } : { status: null };
}

function storedArchive(serverId: string, createdAt: number, suffix = ".tar.age") {
  const key = newArchiveKey();
  const objectKey = `${ARCHIVE_REGION}/${serverId}/${String(createdAt).padStart(13, "0")}${suffix}`;
  return {
    identity: key.identity,
    archive: {
      server_id: serverId,
      object_key: objectKey,
      region: ARCHIVE_REGION,
      bucket: B2_BUCKET,
      version_id: `4_z${serverId.replaceAll("-", "")}_v1`,
      size_bytes: 123_456,
      sha256: randomBytes(32).toString("hex"),
      wrapped_key: wrapArchiveKey(WRAP_SECRET, key.identity, serverId, objectKey),
    },
  };
}

async function workerOpensTheNodeArchive() {
  const { identity, archive } = storedArchive(randomUUID(), Date.UTC(2026, 10, 19, 9));
  const keys = hostedArchiveKeys({
    HOSTED_ARCHIVE_KEY_SECRET: WRAP_SECRET.toString("base64"),
    B2_WORKER_KEY_ID_EU: B2_WORKER.id,
    B2_WORKER_APPLICATION_KEY_EU: B2_WORKER.secret,
  });
  const unwrapped = keys ? await Effect.runPromise(unwrapArchiveKey(keys.wrapSecret, archive)) : null;
  check(
    "WebCrypto in the Worker unwraps the age key that the Node sync wrapped",
    unwrapped === identity && /^AGE-SECRET-KEY-1[0-9A-Z]{58}$/u.test(identity),
  );
  const otherServer = keys
    ? await failure(unwrapArchiveKey(keys.wrapSecret, { ...archive, server_id: randomUUID() }))
    : null;
  const otherObject = keys
    ? await failure(unwrapArchiveKey(keys.wrapSecret, { ...archive, object_key: `${archive.object_key}x` }))
    : null;
  const otherSecret = await failure(unwrapArchiveKey(new Uint8Array(randomBytes(32)), archive));
  check(
    "the wrapped key does not open for another server, another object or another secret",
    otherServer?.reason === "wrapped_key_invalid" &&
      otherObject?.reason === "wrapped_key_invalid" &&
      otherSecret?.reason === "wrapped_key_invalid",
    { otherServer, otherObject, otherSecret },
  );
  check(
    "a bad or short archive secret, or a missing B2 key, gives no archive keys and no exception",
    hostedArchiveKeys({
      HOSTED_ARCHIVE_KEY_SECRET: "not base64 !",
      B2_WORKER_KEY_ID_EU: "a",
      B2_WORKER_APPLICATION_KEY_EU: "b",
    }) === null &&
      hostedArchiveKeys({
        HOSTED_ARCHIVE_KEY_SECRET: randomBytes(16).toString("base64"),
        B2_WORKER_KEY_ID_EU: "a",
        B2_WORKER_APPLICATION_KEY_EU: "b",
      }) === null &&
      hostedArchiveKeys({ HOSTED_ARCHIVE_KEY_SECRET: WRAP_SECRET.toString("base64") }) === null,
  );

  let worker = "";
  let node = "";
  for (let attempt = 0; attempt < 3 && (worker === "" || worker !== node); attempt += 1) {
    worker = await Effect.runPromise(
      presignArchiveDownload({ keyId: B2_WORKER.id, applicationKey: B2_WORKER.secret }, archive, Date.now()),
    );
    node = presign(B2_WORKER, "GET", archive.object_key, { versionId: archive.version_id }, ARCHIVE_DOWNLOAD_SECONDS);
  }
  const url = new URL(worker);
  check(
    "the Worker download URL is the same SigV4 URL that the Node B2 client signs, for one version, for one hour",
    worker === node &&
      url.host === "s3.eu-central-003.backblazeb2.com" &&
      url.pathname === `/${B2_BUCKET}/${archive.object_key}` &&
      url.searchParams.get("versionId") === archive.version_id &&
      url.searchParams.get("X-Amz-Expires") === "3600" &&
      /^[0-9a-f]{64}$/u.test(url.searchParams.get("X-Amz-Signature") ?? ""),
    { worker, node },
  );
  const unknownRegion = await failure(archiveRestore(keys, { ...archive, region: "us" }, Date.now()));
  const notConfigured = await failure(archiveRestore(null, archive, Date.now()));
  check(
    "an archive in an unknown region, or a Worker with no archive keys, gives no restore",
    unknownRegion?.reason === "unknown_region" && notConfigured?.reason === "not_configured",
    { unknownRegion, notConfigured },
  );
}

const stripeCallsOfAllWorlds: string[][] = [];

function world(options: { archiveKeys?: boolean } = {}) {
  const database = migratedDatabase();
  const t0 = Date.UTC(2026, 10, 19, 12);
  const clock = { now: t0 };
  database
    .prepare("INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES (?, ?, ?, 1, 1)")
    .run(OWNER.id, `email:${OWNER.email}`, OWNER.email);
  const alerts: string[] = [];
  const sandboxes: string[] = [];
  const boatFetch = async (input: string, init: RequestInit) => {
    if (input === ALERT_URL) {
      alerts.push(String(JSON.parse(String(init.body)).content));
      return new Response(null, { status: 204 });
    }
    const path = new URL(input).pathname.replace("/api/v1", "");
    if ((init.method ?? "GET") === "POST" && path === "/sandboxes") {
      const body = JSON.parse(String(init.body));
      sandboxes.push(String(body.env.OPENBOT_HOSTED_HOST_ID));
      return Response.json({ ok: true, sandbox: { id: `bx_${sandboxes.length}`, state: "provisioning" } });
    }
    return Response.json({ ok: true, type: "command.finished", exitCode: 0, stdout: "", stderr: "" });
  };
  const stripeCalls: string[] = [];
  stripeCallsOfAllWorlds.push(stripeCalls);
  const billing = new BillingService({
    database: sqliteD1(database),
    billing: sqliteD1(database),
    secretKey: "sk_test_none",
    webhookSecret: null,
    fetch: async (input) => {
      stripeCalls.push(String(input));
      return Response.json({ error: { type: "api_error" } }, { status: 500 });
    },
    now: () => clock.now,
  });
  const work: Promise<void>[] = [];
  const service = new HostedServerService(
    {
      DB: sqliteD1(database),
      HOSTED_SERVERS_ENABLED: "true",
      BOAT_API_KEY: "boat-key",
      BOAT_WEBHOOK_SECRET: "webhook-secret",
      HOSTED_SERVER_TEMPLATE: "tpl_1",
      HOSTED_POOL_ALERT_WEBHOOK_URL: ALERT_URL,
      REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ kty: "EC", crv: "P-256", d: "private-value-of-the-test-key" }),
      ...(options.archiveKeys === false
        ? {}
        : {
            HOSTED_ARCHIVE_KEY_SECRET: WRAP_SECRET.toString("base64"),
            B2_WORKER_KEY_ID_EU: B2_WORKER.id,
            B2_WORKER_APPLICATION_KEY_EU: B2_WORKER.secret,
          }),
    },
    {
      fetch: boatFetch,
      now: () => clock.now,
      removeHost: () => Effect.void,
      billing,
      schedule: (effect) => work.push(Effect.runPromise(effect)),
    },
  );
  const settle = () => Promise.all(work.splice(0));

  const tokens = new Map<string, string>();
  let added = 0;
  const machine = async (id: number) => {
    const hostId = `leaseweb:${id}`;
    const token = randomToken();
    tokens.set(hostId, token);
    added += 1;
    database
      .prepare(
        `INSERT INTO operator_hosts(host_id, location, product, added_at, assign_token_hash, seen_at)
         VALUES (?, 'AMS-01', 'VPS02', ?, ?, ?)`,
      )
      .run(hostId, added, await Effect.runPromise(sha256(token)), clock.now);
    return hostId;
  };
  const machineToken = (hostId: string) =>
    database.prepare("SELECT assign_token_hash FROM operator_hosts WHERE host_id = ?").get(hostId)?.assign_token_hash ??
    null;
  const poll = (hostId: string, restoreVersion?: number, restored?: string) =>
    Effect.runPromise(service.poolAssignment(hostId, tokens.get(hostId), restoreVersion, restored));
  const pollFailure = (hostId: string, restoreVersion?: number, restored?: string) =>
    failure(service.poolAssignment(hostId, tokens.get(hostId), restoreVersion, restored));
  const pollReadingZstd = (hostId: string) =>
    Effect.runPromise(
      service.poolAssignment(hostId, tokens.get(hostId), POOL_RESTORE_VERSION, undefined, undefined, undefined, true),
    );
  const reportFailed = (hostId: string, serverId: string, machineFault = false) =>
    Effect.runPromise(
      service.poolAssignment(hostId, tokens.get(hostId), POOL_RESTORE_VERSION, undefined, serverId, machineFault),
    );
  const reportFailedFailure = (hostId: string, serverId: string) =>
    failure(service.poolAssignment(hostId, tokens.get(hostId), POOL_RESTORE_VERSION, undefined, serverId));
  const restoreFailures = (serverId: string) =>
    database.prepare("SELECT restore_failures FROM hosted_servers WHERE server_id = ?").get(serverId)?.restore_failures;

  const archived = (planEndedAt: number, suffix?: string) => {
    const serverId = randomUUID();
    database
      .prepare(
        `INSERT INTO hosted_servers(
           server_id, owner_user_id, name, provider_template, operator_host, size, plan, billing_interval, currency,
           desired_state, observed_state, observed_error, idempotency_key, plan_ended_at, created_at, updated_at
         ) VALUES (?, ?, 'Archived', NULL, NULL, 'default', 'standard', 'month', 'eur', 'stopped', 'stopped',
           'plan_ended', ?, ?, 1, ?)`,
      )
      .run(serverId, OWNER.id, `key-${serverId}`, planEndedAt, planEndedAt);
    database
      .prepare(
        `INSERT INTO billing_subscriptions(
           stripe_subscription_id, user_id, stripe_customer_id, server_id, plan, interval, currency, amount, status,
           current_period_end, cancel_at_period_end, updated_at
         ) VALUES (?, ?, 'cus_1', ?, 'standard', 'month', 'eur', 900, 'canceled', ?, 0, ?)`,
      )
      .run(`sub_${serverId}`, OWNER.id, serverId, planEndedAt, planEndedAt);
    const { identity, archive } = storedArchive(serverId, planEndedAt + HOUR, suffix);
    database
      .prepare(
        `INSERT INTO hosted_server_archives(object_key, server_id, region, bucket, version_id, size_bytes, sha256,
           wrapped_key, plan_ended_at, delete_after, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        archive.object_key,
        serverId,
        archive.region,
        archive.bucket,
        archive.version_id,
        archive.size_bytes,
        archive.sha256,
        archive.wrapped_key,
        planEndedAt,
        planEndedAt + OPERATOR_HOST_DATA_KEPT_MS,
        planEndedAt + HOUR,
      );
    return { serverId, identity, archive };
  };
  const subscription = async (serverId: string, status: "active" | "canceled") => {
    database
      .prepare(
        "UPDATE billing_subscriptions SET status = ?, current_period_end = ?, updated_at = ? WHERE server_id = ?",
      )
      .run(status, clock.now + 30 * DAY, clock.now, serverId);
    await Effect.runPromise(
      service.onSubscriptionSynced({
        subscriptionId: `sub_${serverId}`,
        userId: OWNER.id,
        serverId,
        status,
        plan: "standard",
        interval: "month",
        currency: "eur",
        storageTier: 0,
      }),
    );
    await settle();
  };
  const row = (serverId: string) =>
    database
      .prepare(
        `SELECT desired_state, observed_state, observed_error, operator_host, provider_sandbox_id, last_wake_reason,
           claim_token_hash, start_requested_at, checkout_session_id FROM hosted_servers WHERE server_id = ?`,
      )
      .get(serverId);
  const archiveRow = (serverId: string) =>
    database.prepare("SELECT restored_at, deleted_at FROM hosted_server_archives WHERE server_id = ?").get(serverId);
  const listed = async (serverId: string) =>
    (await Effect.runPromise(service.list(OWNER))).servers.find((server) => server.serverId === serverId);
  const status = (serverId: string) => Effect.runPromise(service.status(OWNER, serverId));
  const tick = async (at: number) => {
    clock.now = at;
    await Effect.runPromise(service.tick(at));
    await settle();
  };
  return {
    database,
    t0,
    clock,
    alerts,
    settle,
    sandboxes,
    machine,
    machineToken,
    poll,
    pollFailure,
    pollReadingZstd,
    reportFailed,
    reportFailedFailure,
    restoreFailures,
    archived,
    subscription,
    row,
    archiveRow,
    listed,
    status,
    tick,
  };
}

async function renewRestoresFromThePool() {
  const w = world();
  const planEndedAt = w.t0 - 2 * DAY;
  const first = w.archived(planEndedAt);
  const endedSummary = await w.listed(first.serverId);
  check(
    "an archived server whose plan ended shows the date when its data is deleted",
    endedSummary?.state === "stopped" &&
      endedSummary.error === "plan_ended" &&
      endedSummary.dataKeptUntil === planEndedAt + OPERATOR_HOST_DATA_KEPT_MS &&
      endedSummary.restoring === undefined,
    endedSummary,
  );

  const machine = await w.machine(2001);
  await w.subscription(first.serverId, "active");
  const assigned = w.row(first.serverId);
  check(
    "a renewed archived server takes a ready pool machine for its restore, with no boat sandbox",
    assigned?.desired_state === "running" &&
      assigned.observed_state === "starting" &&
      assigned.operator_host === machine &&
      assigned.last_wake_reason === "restart" &&
      assigned.start_requested_at === w.clock.now &&
      typeof assigned.claim_token_hash === "string" &&
      w.sandboxes.length === 0,
    { row: assigned, sandboxes: w.sandboxes },
  );
  const restoringSummary = await w.listed(first.serverId);
  const restoringStatus = await w.status(first.serverId);
  check(
    "the list and the status show the restore as `starting` with `restoring`, and no delete date",
    restoringSummary?.state === "starting" &&
      restoringSummary.restoring === true &&
      restoringSummary.dataKeptUntil === undefined &&
      restoringStatus.state === "starting" &&
      restoringStatus.restoring === true,
    { restoringSummary, restoringStatus },
  );

  const answer = await w.poll(machine, POOL_RESTORE_VERSION);
  const restore = answer.state === "assigned" ? answer.restore : undefined;
  check(
    "the machine gets the server, a claim, the age key, a one-hour download URL, the checksum and the size",
    answer.state === "assigned" &&
      answer.serverId === first.serverId &&
      answer.claim.length >= 16 &&
      restore?.key === first.identity &&
      restore.sha256 === first.archive.sha256 &&
      restore.bytes === first.archive.size_bytes &&
      new URL(restore.url).searchParams.get("versionId") === first.archive.version_id,
    { state: answer.state, serverId: answer.state === "assigned" ? answer.serverId : null },
  );
  check(
    "the answer is JSON that the sed patterns of openbot-pool-wait read",
    restore !== undefined &&
      JSON.stringify(answer).includes(`"restore":{"url":"${restore.url}"`) &&
      /"key":"AGE-SECRET-KEY-1[0-9A-Z]{58}"/u.test(JSON.stringify(answer)) &&
      /"sha256":"[0-9a-f]{64}"/u.test(JSON.stringify(answer)),
  );

  const other = await w.machine(2002);
  const wrongReport = await w.pollFailure(other, POOL_RESTORE_VERSION, first.serverId);
  const badId = await w.pollFailure(machine, POOL_RESTORE_VERSION, "not-a-server");
  check(
    "a restore report from another machine, or with a bad server ID, is refused",
    wrongReport?.status === 401 && badId?.status === 401 && w.row(first.serverId)?.observed_state === "starting",
    { wrongReport, badId },
  );

  w.clock.now += 20 * MINUTE;
  const report = await w.poll(machine, POOL_RESTORE_VERSION, first.serverId);
  const reportedRow = w.row(first.serverId);
  const reportedArchive = w.archiveRow(first.serverId);
  const retry = await w.poll(machine, POOL_RESTORE_VERSION, first.serverId);
  await w.settle();
  const restoredAlerts = w.alerts.filter((alert) => alert.startsWith("♻️ **Restored**"));
  check(
    "the restore report posts one Restored alert with the machine and the restore time",
    restoredAlerts.length === 1 &&
      restoredAlerts[0] ===
        `♻️ **Restored** · standard server · ${first.serverId.slice(0, 8)} · machine ${machine} · 20 min`,
    { alerts: w.alerts },
  );
  check(
    "the restore report marks the archive restored and the server running, and a retry gets the same answer",
    report.state === "restored" &&
      retry.state === "restored" &&
      reportedRow?.observed_state === "running" &&
      reportedArchive?.restored_at === w.clock.now &&
      reportedArchive.deleted_at === null &&
      w.machineToken(machine) !== null,
    { report, retry, row: reportedRow, archive: reportedArchive },
  );
  const runningSummary = await w.listed(first.serverId);
  check(
    "a restored server shows `running` with no `restoring`",
    runningSummary?.state === "running" && runningSummary.restoring === undefined,
    runningSummary,
  );
  const restoredAt = w.clock.now;
  await w.tick(restoredAt + 60 * MINUTE);
  const lateRetry = await w.poll(machine, POOL_RESTORE_VERSION, first.serverId);
  check(
    "a report retry 1 hour after the restore still gets `restored`, so a lost answer does not stop the start",
    w.machineToken(machine) !== null && lateRetry.state === "restored",
    { token: w.machineToken(machine), lateRetry },
  );
  await w.tick(restoredAt + 2 * HOUR + MINUTE);
  const afterTick = await w.pollFailure(machine, POOL_RESTORE_VERSION, first.serverId);
  check(
    "a tick 2 hours after the restore removes the offer token of the restored machine",
    w.machineToken(machine) === null && afterTick?.status === 401,
    { token: w.machineToken(machine), afterTick },
  );
}

async function restoreWaitsAndOldMachinesStepAside() {
  const w = world();
  const waiting = w.archived(w.t0 - 3 * DAY);
  w.database
    .prepare("UPDATE hosted_servers SET checkout_session_id = ? WHERE server_id = ?")
    .run("cs_paid_restore", waiting.serverId);
  await w.subscription(waiting.serverId, "active");
  const waited = w.row(waiting.serverId);
  check("a waiting restore keeps the paid checkout session", waited?.checkout_session_id === "cs_paid_restore");
  const waitAlerts = () => w.alerts.filter((alert) => alert.startsWith("🛠️ **Restore waits**"));
  check(
    "with no ready machine, a renewed archived server waits for one and does not start empty in a boat sandbox",
    waited?.desired_state === "running" &&
      waited.observed_state === "awaiting_payment" &&
      waited.operator_host === null &&
      waited.start_requested_at === w.t0 &&
      w.sandboxes.length === 0 &&
      waitAlerts().length === 1 &&
      waitAlerts()[0] ===
        `🛠️ **Restore waits** · standard server · eur · ${waiting.serverId.slice(0, 8)} · no ready VPS02 in AMS-01, FRA-01, CEU-01`,
    { row: waited, alerts: w.alerts },
  );
  const waitingStatus = await w.status(waiting.serverId);
  check(
    "a waiting restore shows `starting` with `restoring`",
    waitingStatus.state === "starting" && waitingStatus.restoring === true,
    waitingStatus,
  );
  await w.tick(w.t0 + 5 * MINUTE);
  check(
    "the next tick tries again with no second alert and no boat sandbox",
    waitAlerts().length === 1 && w.sandboxes.length === 0 && w.row(waiting.serverId)?.operator_host === null,
    { alerts: w.alerts },
  );

  w.clock.now = w.t0 + 10 * MINUTE;
  const old = await w.machine(3001);
  await w.tick(w.clock.now);
  check(
    "a tick gives the waiting restore a machine that became ready",
    w.row(waiting.serverId)?.operator_host === old && w.row(waiting.serverId)?.observed_state === "starting",
    w.row(waiting.serverId),
  );
  const oldAnswer = await w.poll(old);
  const released = w.row(waiting.serverId);
  check(
    "a machine whose openbot-pool-wait cannot restore gets no server, loses its offer, and the operator gets an alert",
    oldAnswer.state === "waiting" &&
      released?.operator_host === null &&
      released.observed_state === "awaiting_payment" &&
      released.claim_token_hash === null &&
      w.machineToken(old) === null &&
      w.alerts.at(-1) ===
        `🛠️ **Pool restore lost** · standard server · ${waiting.serverId.slice(0, 8)} · machine ${old} · its openbot-pool-wait cannot restore an archive · prepare it again`,
    { answer: oldAnswer, row: released, alert: w.alerts.at(-1) },
  );

  w.clock.now = w.t0 + 15 * MINUTE;
  const fresh = await w.machine(3002);
  await w.tick(w.clock.now);
  check(
    "the released restore takes the next ready machine",
    w.row(waiting.serverId)?.operator_host === fresh && w.sandboxes.length === 0,
    w.row(waiting.serverId),
  );
  const assignedAt = w.clock.now;
  await w.tick(assignedAt + 2 * HOUR);
  check(
    "a restore that runs for 2 hours keeps its machine",
    w.row(waiting.serverId)?.operator_host === fresh,
    w.row(waiting.serverId),
  );
  await w.tick(assignedAt + 3 * HOUR + MINUTE);
  const lost = w.row(waiting.serverId);
  check(
    "a restore with no report in 3 hours leaves its machine, which loses its offer, counts as a failed restore, and the operator gets an alert",
    lost?.operator_host !== fresh &&
      w.restoreFailures(waiting.serverId) === 1 &&
      w.machineToken(fresh) === null &&
      w.archiveRow(waiting.serverId)?.restored_at === null &&
      w.alerts.some(
        (alert) =>
          alert ===
          `🛠️ **Pool restore lost** · standard server · ${waiting.serverId.slice(0, 8)} · machine ${fresh} · no restore report in 3 h · it can have customer data · install it again`,
      ),
    { row: lost, alerts: w.alerts },
  );
}

async function zstdArchiveSkipsMachinesWithoutZstd() {
  const w = world();
  const waiting = w.archived(w.t0 - 3 * DAY, ".tar.zst.age");
  await w.subscription(waiting.serverId, "active");
  w.clock.now = w.t0 + 10 * MINUTE;
  const old = await w.machine(3101);
  await w.tick(w.clock.now);
  const oldAnswer = await w.poll(old, POOL_RESTORE_VERSION);
  const released = w.row(waiting.serverId);
  check(
    "a machine whose openbot-pool-wait has no Zstandard gets no Zstandard archive, loses its offer, and the operator gets an alert",
    oldAnswer.state === "waiting" &&
      released?.operator_host === null &&
      released.observed_state === "awaiting_payment" &&
      w.restoreFailures(waiting.serverId) === 0 &&
      w.machineToken(old) === null &&
      w.alerts.at(-1) ===
        `🛠️ **Pool restore lost** · standard server · ${waiting.serverId.slice(0, 8)} · machine ${old} · its openbot-pool-wait cannot read a Zstandard archive · prepare it again`,
    { answer: oldAnswer, row: released, alert: w.alerts.at(-1) },
  );

  w.clock.now = w.t0 + 15 * MINUTE;
  const fresh = await w.machine(3102);
  await w.tick(w.clock.now);
  const answer = await w.pollReadingZstd(fresh);
  check(
    "a machine that reads Zstandard gets the Zstandard archive",
    answer.state === "assigned" &&
      answer.serverId === waiting.serverId &&
      answer.restore?.key === waiting.identity &&
      answer.restore.sha256 === waiting.archive.sha256,
    { state: answer.state },
  );

  const plain = w.archived(w.t0 - 3 * DAY);
  await w.subscription(plain.serverId, "active");
  w.clock.now = w.t0 + 20 * MINUTE;
  const reader = await w.machine(3103);
  await w.tick(w.clock.now);
  const plainAnswer = await w.pollReadingZstd(reader);
  check(
    "a machine that reads Zstandard still gets a plain archive",
    plainAnswer.state === "assigned" &&
      plainAnswer.serverId === plain.serverId &&
      plainAnswer.restore?.key === plain.identity,
    { state: plainAnswer.state },
  );
}

async function failedRestoreGoesToTheNextMachineAtOnce() {
  const w = world();
  const { serverId } = w.archived(w.t0 - DAY);
  const first = await w.machine(4001);
  const second = await w.machine(4002);
  await w.subscription(serverId, "active");
  const assigned = await w.poll(first, POOL_RESTORE_VERSION);
  const lostAlerts = () => w.alerts.filter((alert) => alert.startsWith("🛠️ **Pool restore lost**"));
  const waitAlerts = () => w.alerts.filter((alert) => alert.startsWith("🛠️ **Restore waits**"));
  check(
    "the failure test starts with the restore on the first ready machine",
    assigned.state === "assigned" && w.row(serverId)?.operator_host === first,
    w.row(serverId),
  );

  const wrongMachine = await w.reportFailedFailure(second, serverId);
  const badId = await w.reportFailedFailure(first, "not-a-server");
  check(
    "a failure report from another machine, or with a bad server ID, is refused and changes nothing",
    wrongMachine?.status === 401 &&
      badId?.status === 401 &&
      w.row(serverId)?.operator_host === first &&
      w.restoreFailures(serverId) === 0 &&
      lostAlerts().length === 0,
    { wrongMachine, badId },
  );

  const report = await w.reportFailed(first, serverId);
  const released = w.row(serverId);
  check(
    "a failure report releases the server at once, counts the failure, and keeps the archive",
    report.state === "released" &&
      JSON.stringify(report) === '{"state":"released"}' &&
      released?.operator_host === null &&
      released.observed_state === "awaiting_payment" &&
      released.claim_token_hash === null &&
      released.start_requested_at === null &&
      w.restoreFailures(serverId) === 1 &&
      w.archiveRow(serverId)?.restored_at === null,
    { report, row: released },
  );
  check(
    "the machine that failed loses its offer, and the operator gets one alert with the count",
    w.machineToken(first) === null &&
      lostAlerts().length === 1 &&
      lostAlerts()[0] ===
        `🛠️ **Pool restore lost** · standard server · ${serverId.slice(0, 8)} · machine ${first} · the restore failed (1 of ${POOL_RESTORE_MAX_FAILURES}) · it can have customer data · install it again`,
    { alerts: w.alerts },
  );
  const repeated = await w.reportFailedFailure(first, serverId);
  check(
    "a repeated failure report gets 401, which the machine reads as released, and is not counted again",
    repeated?.status === 401 && w.restoreFailures(serverId) === 1 && lostAlerts().length === 1,
    repeated,
  );
  const releasedStatus = await w.status(serverId);
  check(
    "a released restore still shows `starting` with `restoring`",
    releasedStatus.state === "starting" && releasedStatus.restoring === true,
    releasedStatus,
  );

  w.clock.now += 3 * MINUTE;
  await w.poll(second, POOL_RESTORE_VERSION);
  await w.tick(w.clock.now);
  check(
    "the next tick gives the restore to the next ready machine, with no 3-hour wait and no boat sandbox",
    w.row(serverId)?.operator_host === second &&
      w.row(serverId)?.observed_state === "starting" &&
      w.sandboxes.length === 0,
    w.row(serverId),
  );

  await w.poll(second, POOL_RESTORE_VERSION);
  const secondReport = await w.reportFailed(second, serverId);
  w.clock.now += 3 * MINUTE;
  const third = await w.machine(4003);
  await w.tick(w.clock.now);
  const stopped = w.row(serverId);
  check(
    `after ${POOL_RESTORE_MAX_FAILURES} failures the restore takes no more machines and the operator gets one Restore waits alert`,
    secondReport.state === "released" &&
      w.restoreFailures(serverId) === POOL_RESTORE_MAX_FAILURES &&
      w.machineToken(second) === null &&
      stopped?.operator_host === null &&
      stopped.observed_state === "awaiting_payment" &&
      w.machineToken(third) !== null &&
      waitAlerts().length === 1 &&
      waitAlerts()[0] ===
        `🛠️ **Restore waits** · standard server · eur · ${serverId.slice(0, 8)} · its restore failed ${POOL_RESTORE_MAX_FAILURES} times · examine the archive, then set restore_failures = 0`,
    { row: stopped, alerts: w.alerts },
  );
  w.clock.now += 5 * MINUTE;
  await w.poll(third, POOL_RESTORE_VERSION);
  await w.tick(w.clock.now);
  check(
    "the next tick sends no second Restore waits alert and takes no machine",
    waitAlerts().length === 1 && w.row(serverId)?.operator_host === null,
    { alerts: w.alerts },
  );

  w.database.prepare("UPDATE hosted_servers SET restore_failures = 0 WHERE server_id = ?").run(serverId);
  w.clock.now += 5 * MINUTE;
  await w.poll(third, POOL_RESTORE_VERSION);
  await w.tick(w.clock.now);
  await w.poll(third, POOL_RESTORE_VERSION);
  const restored = await w.poll(third, POOL_RESTORE_VERSION, serverId);
  check(
    "after the operator resets the count, the restore takes the next machine, and its report runs the server",
    restored.state === "restored" &&
      w.row(serverId)?.operator_host === third &&
      w.row(serverId)?.observed_state === "running" &&
      w.restoreFailures(serverId) === 0,
    w.row(serverId),
  );
}

async function machineFaultIsNotCounted() {
  const w = world();
  const { serverId } = w.archived(w.t0 - DAY);
  const broken = await w.machine(5001);
  const good = await w.machine(5002);
  await w.subscription(serverId, "active");
  await w.poll(broken, POOL_RESTORE_VERSION);
  const report = await w.reportFailed(broken, serverId, true);
  check(
    "a failure of the machine before the download releases the server and takes the machine out, with no count",
    report.state === "released" &&
      w.row(serverId)?.operator_host === null &&
      w.machineToken(broken) === null &&
      w.restoreFailures(serverId) === 0 &&
      w.alerts.at(-1) ===
        `🛠️ **Pool restore lost** · standard server · ${serverId.slice(0, 8)} · machine ${broken} · the machine failed before the download · prepare it again`,
    { report, row: w.row(serverId), alerts: w.alerts },
  );
  w.clock.now += 3 * MINUTE;
  await w.poll(good, POOL_RESTORE_VERSION);
  await w.tick(w.clock.now);
  check(
    "the next tick gives the restore to the next ready machine",
    w.row(serverId)?.operator_host === good,
    w.row(serverId),
  );
}

async function restoreWaitEndsWithThePlan() {
  const w = world();
  const planEndedAt = w.t0 - DAY;
  const waiting = w.archived(planEndedAt);
  await w.subscription(waiting.serverId, "active");
  const before = w.row(waiting.serverId);
  w.clock.now = w.t0 + MINUTE;
  await w.subscription(waiting.serverId, "canceled");
  await w.tick(w.t0 + 10 * MINUTE);
  const ended = w.row(waiting.serverId);
  const endedSummary = await w.listed(waiting.serverId);
  check(
    "a plan that ends while its restore waits stops the server and keeps the archive, with no delete of the server",
    before?.observed_state === "awaiting_payment" &&
      ended?.desired_state === "stopped" &&
      ended.observed_state === "stopped" &&
      ended.observed_error === "plan_ended" &&
      w.archiveRow(waiting.serverId)?.deleted_at === null &&
      endedSummary?.dataKeptUntil === planEndedAt + OPERATOR_HOST_DATA_KEPT_MS,
    { before, ended, summary: endedSummary },
  );

  const noKeys = world({ archiveKeys: false });
  const blocked = noKeys.archived(noKeys.t0 - DAY);
  await noKeys.machine(4001);
  await noKeys.subscription(blocked.serverId, "active");
  check(
    "a Worker with no archive keys does not give an archived server a machine or a boat sandbox, and alerts once",
    noKeys.row(blocked.serverId)?.operator_host === null &&
      noKeys.sandboxes.length === 0 &&
      noKeys.alerts.filter((alert) => alert.endsWith("· the Worker has no archive keys")).length === 1,
    { row: noKeys.row(blocked.serverId), alerts: noKeys.alerts },
  );

  const sealed = world();
  const unreadable = sealed.archived(sealed.t0 - DAY);
  sealed.database
    .prepare("UPDATE hosted_server_archives SET wrapped_key = ? WHERE server_id = ?")
    .run("v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAA", unreadable.serverId);
  const idle = await sealed.machine(5001);
  await sealed.subscription(unreadable.serverId, "active");
  check(
    "an archive that the Worker cannot open does not take a machine, and the operator gets one alert",
    sealed.row(unreadable.serverId)?.operator_host === null &&
      sealed.machineToken(idle) !== null &&
      sealed.sandboxes.length === 0 &&
      sealed.alerts.filter((alert) => alert.endsWith("· its archive cannot be opened")).length === 1,
    { row: sealed.row(unreadable.serverId), alerts: sealed.alerts },
  );

  const stopped = world();
  const late = stopped.archived(stopped.t0 - DAY);
  const host = await stopped.machine(6001);
  await stopped.subscription(late.serverId, "active");
  await stopped.poll(host, POOL_RESTORE_VERSION);
  stopped.database
    .prepare("UPDATE hosted_servers SET desired_state = 'stopped' WHERE server_id = ?")
    .run(late.serverId);
  const lateReport = await stopped.pollFailure(host, POOL_RESTORE_VERSION, late.serverId);
  check(
    "a restore report for a server that is no longer wanted running is refused and keeps the archive",
    lateReport?.status === 401 &&
      stopped.archiveRow(late.serverId)?.restored_at === null &&
      stopped.row(late.serverId)?.observed_state === "starting",
    { lateReport, row: stopped.row(late.serverId), archive: stopped.archiveRow(late.serverId) },
  );
}

async function planMoveRestoresOnTheNewPlan() {
  const w = world();
  const old = "leaseweb:3001";
  w.database
    .prepare(
      `INSERT INTO operator_hosts(host_id, location, product, added_at, assign_token_hash, seen_at)
       VALUES (?, 'AMS-01', 'VPS01', 0, NULL, NULL)`,
    )
    .run(old);
  const serverId = randomUUID();
  const moveStartedAt = w.t0 - 10 * MINUTE;
  w.database
    .prepare(
      `INSERT INTO hosted_servers(
         server_id, owner_user_id, name, provider_template, operator_host, size, plan, billing_interval, currency,
         desired_state, observed_state, idempotency_key, move_started_at, created_at, updated_at
       ) VALUES (?, ?, 'Moving', NULL, ?, 'default', 'standard', 'month', 'eur', 'running', 'stopping', ?, ?, 1, ?)`,
    )
    .run(serverId, OWNER.id, old, `key-${serverId}`, moveStartedAt, moveStartedAt);
  w.database
    .prepare(
      `INSERT INTO billing_subscriptions(
         stripe_subscription_id, user_id, stripe_customer_id, server_id, plan, interval, currency, amount, status,
         current_period_end, cancel_at_period_end, updated_at
       ) VALUES (?, ?, 'cus_1', ?, 'standard', 'month', 'eur', 5000, 'active', ?, 0, ?)`,
    )
    .run(`sub_${serverId}`, OWNER.id, serverId, w.t0 + 20 * DAY, w.t0);
  const saving = await w.listed(serverId);
  const savingStatus = await w.status(serverId);
  check(
    "while sync saves the data of a plan move, the list and the status show `starting` and the new plan, with no restore",
    saving?.state === "starting" &&
      saving.movingTo === "standard" &&
      saving.restoring === undefined &&
      savingStatus.state === "starting" &&
      savingStatus.movingTo === "standard" &&
      savingStatus.restoring === undefined &&
      savingStatus.sleeping === false,
    { saving, savingStatus },
  );

  const { identity, archive } = storedArchive(serverId, moveStartedAt + 5 * MINUTE);
  w.database
    .prepare(
      `INSERT INTO hosted_server_archives(object_key, server_id, region, bucket, version_id, size_bytes, sha256,
         wrapped_key, plan_ended_at, delete_after, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      archive.object_key,
      serverId,
      archive.region,
      archive.bucket,
      archive.version_id,
      archive.size_bytes,
      archive.sha256,
      archive.wrapped_key,
      moveStartedAt,
      moveStartedAt + OPERATOR_HOST_DATA_KEPT_MS,
      moveStartedAt + 5 * MINUTE,
    );
  w.database
    .prepare(
      `UPDATE hosted_servers SET operator_host = NULL, observed_state = 'awaiting_payment', updated_at = ?
       WHERE server_id = ?`,
    )
    .run(w.t0, serverId);
  const released = await w.status(serverId);
  check(
    "after sync releases the old machine, the status shows the copy step of the move",
    released.state === "starting" && released.movingTo === "standard" && released.restoring === true,
    released,
  );

  w.clock.now = w.t0 + 3 * MINUTE;
  const machine = await w.machine(3002);
  await w.tick(w.clock.now);
  const assigned = w.row(serverId);
  check(
    "the cron restores a released plan move on a ready machine of the new plan, with no boat sandbox",
    assigned?.desired_state === "running" &&
      assigned.observed_state === "starting" &&
      assigned.operator_host === machine &&
      w.sandboxes.length === 0,
    { row: assigned, sandboxes: w.sandboxes },
  );
  const answer = await w.poll(machine, POOL_RESTORE_VERSION);
  check(
    "the new machine gets the archive of the move",
    answer.state === "assigned" && answer.serverId === serverId && answer.restore?.key === identity,
    { state: answer.state },
  );

  w.clock.now += 15 * MINUTE;
  await w.poll(machine, POOL_RESTORE_VERSION, serverId);
  await w.settle();
  const done = await w.listed(serverId);
  const doneRow = w.database
    .prepare("SELECT observed_state, move_started_at, operator_host FROM hosted_servers WHERE server_id = ?")
    .get(serverId);
  check(
    "the restore report ends the move: the server runs on the new machine and shows no plan move",
    done?.state === "running" &&
      done.movingTo === undefined &&
      doneRow?.observed_state === "running" &&
      doneRow.move_started_at === null &&
      doneRow.operator_host === machine &&
      w.archiveRow(serverId)?.restored_at === w.clock.now,
    { done, doneRow },
  );
}

function noStripeCalls() {
  check(
    "the restore makes no Stripe call",
    stripeCallsOfAllWorlds.every((calls) => calls.length === 0),
    stripeCallsOfAllWorlds,
  );
}

let passed = false;
try {
  await workerOpensTheNodeArchive();
  await renewRestoresFromThePool();
  await restoreWaitsAndOldMachinesStepAside();
  await zstdArchiveSkipsMachinesWithoutZstd();
  await failedRestoreGoesToTheNextMachineAtOnce();
  await machineFaultIsNotCounted();
  await restoreWaitEndsWithThePlan();
  await planMoveRestoresOnTheNewPlan();
  noStripeCalls();
  passed = checks.every((item) => item.passed);
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
}
for (const item of checks) console.log(`${item.passed ? "ok  " : "FAIL"} ${item.name}`);
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exit(1);
