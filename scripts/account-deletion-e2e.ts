import { type ChildProcess, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { DatabaseSync } from "node:sqlite";
import {
  ACCOUNT_DELETION_DELAY_DAYS,
  type AccountDeletionStatus,
  parseAccountDeletionStatus,
} from "@openbot/contracts/account-deletion";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { CentralAuthManager } from "../src/main/central-auth-manager";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "account-deletion-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const SERVER = join(ROOT, "apps", "auth-api", "scripts", "account-deletion-server.ts");
const START_LIMIT_MS = 20_000;
const DELAY_MS = ACCOUNT_DELETION_DELAY_DAYS * 24 * 60 * 60_000;
const CLOCK_SLACK_MS = 60_000;
const OWNER_EMAIL = "leaving@example.com";
const PAYER_EMAIL = "payer@example.com";
const RETRY_EMAIL = "retry@example.com";
const RETRY_HOST = "retry-rack";
const FRIEND_ID = "friend";
const RESEND_COOLDOWN_MS = 2 * 60_000;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function stringField(value: unknown, key: string): string {
  if (!isDynamicRecord(value)) return "";
  const field = value[key];
  return isString(field) ? field : "";
}

interface TickResult {
  deleted: number;
  stopped: number;
  failed: number;
}

function recordOf(value: unknown): DynamicRecord {
  return isDynamicRecord(value) ? value : {};
}

function tickResult(value: unknown): TickResult | null {
  const record = recordOf(value);
  const { deleted, stopped, failed } = record;
  return isNumber(deleted) && isNumber(stopped) && isNumber(failed) ? { deleted, stopped, failed } : null;
}

function startAccountServer(databasePath: string): Promise<{ child: ChildProcess; port: number }> {
  const child = spawn(process.execPath, [SERVER, databasePath], { stdio: ["ignore", "pipe", "inherit"] });
  return new Promise((resolvePort, reject) => {
    const timer = setTimeout(() => reject(new Error("The account server did not start.")), START_LIMIT_MS);
    child.once("exit", (code) => reject(new Error(`The account server stopped with code ${code}.`)));
    if (!child.stdout) return reject(new Error("The account server has no output."));
    createInterface({ input: child.stdout }).once("line", (line) => {
      clearTimeout(timer);
      const port = Number(JSON.parse(line).port);
      if (!Number.isInteger(port)) return reject(new Error("The account server has no port."));
      resolvePort({ child, port });
    });
  });
}

function addCustomOffer(database: DatabaseSync, hostId: string, status: string) {
  const now = Date.now();
  database
    .prepare(
      `INSERT INTO custom_server_offers(host_id, plan_name, amount, currency, billing_interval, vcpu, memory_gb,
         storage_gb, personalized_support, subscription_status, created_at, updated_at)
       VALUES (?, 'Rack', 5000, 'usd', 'month', 4, 8, 100, 0, ?, ?, ?)`,
    )
    .run(hostId, status, now, now);
}

function deletionRow(database: DatabaseSync, userId: string) {
  const row = database
    .prepare("SELECT deletion_scheduled_at, deletion_attempts, deleted_at FROM users WHERE id = ?")
    .get(userId);
  return isDynamicRecord(row) ? row : {};
}

function addHost(database: DatabaseSync, hostId: string, ownerId: string, memberIds: readonly string[]) {
  const now = Date.now();
  database
    .prepare(
      "INSERT INTO remote_hosts(host_id, owner_user_id, name, auth_epoch, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)",
    )
    .run(hostId, ownerId, hostId, now, now);
  for (const userId of [ownerId, ...memberIds]) {
    database
      .prepare(
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'active', ?, ?)`,
      )
      .run(randomUUID(), hostId, userId, userId === ownerId ? "owner" : "member", now, now);
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-account-deletion-"));
const databasePath = join(root, "auth.db");
const database = new DatabaseSync(databasePath);
database.exec("PRAGMA foreign_keys = ON");
for (const name of (await readdir(MIGRATIONS)).sort()) database.exec(await readFile(join(MIGRATIONS, name), "utf8"));

let server: ChildProcess | undefined;
let error: string | undefined;
try {
  const started = await startAccountServer(databasePath);
  server = started.child;
  const apiUrl = `http://127.0.0.1:${started.port}`;

  async function signIn(email: string): Promise<{ token: string; userId: string }> {
    const start = await fetch(`${apiUrl}/v1/auth/email/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const sent = recordOf(await start.json());
    const verify = await fetch(`${apiUrl}/v1/auth/email/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        challengeId: stringField(sent, "challengeId"),
        code: stringField(sent, "developmentCode"),
      }),
    });
    const signedIn = recordOf(await verify.json());
    const userId = stringField(signedIn.user, "id");
    const token = stringField(signedIn, "sessionToken");
    if (!token || !userId) throw new Error(`Could not sign in ${email} (${start.status}, ${verify.status}).`);
    return { token, userId };
  }

  async function deletionOverHttp(token: string, method: "GET" | "POST" | "DELETE") {
    const response = await fetch(`${apiUrl}/v1/me/deletion`, {
      method,
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseAccountDeletionStatus(await response.json());
  }

  async function tick(now: number): Promise<TickResult | null> {
    const response = await fetch(`${apiUrl}/test/tick`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ now }),
    });
    return tickResult(await response.json());
  }

  const desktop = new CentralAuthManager({
    apiUrl,
    storagePath: join(root, "session.bin"),
    encrypt: (value) => Buffer.from(value),
    decrypt: (value) => value.toString(),
  });
  try {
    await runCauseEffect(desktop.initialize());
    const sent = await runCauseEffect(desktop.requestEmailCode(OWNER_EMAIL));
    if (sent.status !== "code_sent" || !sent.developmentCode) throw new Error("The desktop got no sign-in code.");
    const signedIn = await runCauseEffect(desktop.verifyEmailCode(sent.challengeId, sent.developmentCode));
    if (signedIn.status !== "signed_in") throw new Error("The desktop did not sign in.");
    const userId = signedIn.user.id;
    const stored = Buffer.from(await readFile(join(root, "session.bin"), "utf8"), "base64").toString();
    const desktopToken = stringField(JSON.parse(stored), "sessionToken");
    const status = (method: "GET" | "POST" | "DELETE") => runCauseEffect(desktop.accountDeletion(method));

    const fresh = await status("GET");
    check(
      "a new account has no deletion and no blockers",
      fresh.scheduledAt === null && fresh.blockers.paidPlans === 0 && fresh.blockers.sharedServers === 0,
      fresh,
    );

    const now = Date.now();
    database
      .prepare(`INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`)
      .run(FRIEND_ID, `email:${FRIEND_ID}@example.com`, `${FRIEND_ID}@example.com`, now, now);
    database
      .prepare(
        `INSERT INTO billing_subscriptions(stripe_subscription_id, user_id, stripe_customer_id, plan, interval, currency, status, updated_at)
         VALUES ('sub-leaving', ?, 'cus-leaving', 'pro', 'month', 'usd', 'active', ?)`,
      )
      .run(userId, now);
    const paying = await status("POST");
    check(
      "an account with an open plan cannot schedule a deletion",
      paying.scheduledAt === null && paying.blockers.paidPlans === 1,
      paying,
    );

    database
      .prepare("UPDATE billing_subscriptions SET status = 'canceled' WHERE stripe_subscription_id = 'sub-leaving'")
      .run();
    addHost(database, "shared-office", userId, [FRIEND_ID]);
    const sharing = await status("POST");
    check(
      "an account that owns a server with another member cannot schedule a deletion",
      sharing.scheduledAt === null && sharing.blockers.paidPlans === 0 && sharing.blockers.sharedServers === 1,
      sharing,
    );

    database
      .prepare("UPDATE remote_memberships SET status = 'revoked' WHERE host_id = 'shared-office' AND user_id = ?")
      .run(FRIEND_ID);
    addHost(database, "friend-server", FRIEND_ID, [userId]);
    const before = Date.now();
    const scheduled = await status("POST");
    const after = Date.now();
    const scheduledAt = scheduled.scheduledAt;
    check(
      `an account with no blockers schedules the deletion ${ACCOUNT_DELETION_DELAY_DAYS} days later`,
      scheduledAt !== null && scheduledAt >= before + DELAY_MS && scheduledAt <= after + DELAY_MS,
      scheduled,
    );
    if (scheduledAt === null) throw new Error("The deletion was not scheduled.");

    const again = await status("POST");
    check("a second schedule keeps the first date", again.scheduledAt === scheduledAt, again);

    const early = await tick(scheduledAt - CLOCK_SLACK_MS);
    const stillThere = await status("GET");
    check("the job does not delete the account before the date", stillThere.scheduledAt === scheduledAt, {
      tick: early,
      status: stillThere,
    });

    const cancelled = await status("DELETE");
    check("the desktop cancels the deletion", cancelled.scheduledAt === null, cancelled);
    const afterCancel = await tick(scheduledAt + CLOCK_SLACK_MS);
    const kept = database.prepare("SELECT email, deleted_at FROM users WHERE id = ?").get(userId);
    check(
      "the job keeps a cancelled account after the date",
      isDynamicRecord(kept) && kept.email === OWNER_EMAIL && kept.deleted_at === null,
      { tick: afterCancel, user: kept },
    );

    const rescheduled = await status("POST");
    const dueAt = rescheduled.scheduledAt;
    if (dueAt === null) throw new Error("The deletion was not scheduled again.");

    const payer = await signIn(PAYER_EMAIL);
    const payerScheduled = await deletionOverHttp(payer.token, "POST");
    database
      .prepare(
        `INSERT INTO billing_subscriptions(stripe_subscription_id, user_id, stripe_customer_id, plan, interval, currency, status, updated_at)
         VALUES ('sub-payer', ?, 'cus-payer', 'pro', 'month', 'usd', 'active', ?)`,
      )
      .run(payer.userId, Date.now());

    const retry = await signIn(RETRY_EMAIL);
    addHost(database, RETRY_HOST, retry.userId, []);
    addCustomOffer(database, RETRY_HOST, "active");
    const customPaying = await deletionOverHttp(retry.token, "POST");
    check(
      "an account that pays for a custom server cannot schedule a deletion",
      customPaying?.scheduledAt === null && customPaying.blockers.paidPlans === 1,
      customPaying,
    );
    database
      .prepare(
        "UPDATE custom_server_offers SET subscription_status = 'canceled', checkout_session_id = 'cs_open', updated_at = ? WHERE host_id = ?",
      )
      .run(Date.now(), RETRY_HOST);
    const retryScheduled = await deletionOverHttp(retry.token, "POST");
    const retryDueAt = retryScheduled?.scheduledAt ?? null;
    if (retryDueAt === null) throw new Error("The retry account did not schedule a deletion.");
    database.prepare("UPDATE users SET deletion_lease_until = ? WHERE id = ?").run(Date.now() + 60_000, retry.userId);
    const cancelWhileRunning = await deletionOverHttp(retry.token, "DELETE");
    check(
      "a cancel waits while the job deletes the account",
      cancelWhileRunning?.scheduledAt === retryDueAt,
      cancelWhileRunning,
    );
    database.prepare("UPDATE users SET deletion_lease_until = NULL WHERE id = ?").run(retry.userId);

    const dueNow = dueAt + CLOCK_SLACK_MS;
    const due = await tick(dueNow);
    check(
      "the job deletes one due account, stops one that started to pay, and fails one with an open server checkout",
      due?.deleted === 1 && due.stopped === 1 && due.failed === 1,
      { tick: due, payerScheduled },
    );
    const failedRow = deletionRow(database, retry.userId);
    const retryAt = failedRow.deletion_scheduled_at;
    check(
      "the job tries a failed deletion again later and counts the attempt",
      isNumber(retryAt) && retryAt > dueNow && failedRow.deletion_attempts === 1 && failedRow.deleted_at === null,
      failedRow,
    );
    database.prepare("UPDATE custom_server_offers SET checkout_session_id = NULL WHERE host_id = ?").run(RETRY_HOST);
    const retried = isNumber(retryAt) ? await tick(retryAt + CLOCK_SLACK_MS) : null;
    const retriedRow = deletionRow(database, retry.userId);
    check(
      "the next try deletes the account",
      retried?.deleted === 1 && retried.failed === 0 && isNumber(retriedRow.deleted_at),
      { tick: retried, user: retriedRow },
    );

    const closed = database
      .prepare(
        "SELECT id, identity_key, email, name, avatar_url, chat_color, analytics_enabled, deletion_scheduled_at, deleted_at FROM users WHERE id = ?",
      )
      .get(userId);
    check(
      "the deleted account keeps its ID and loses its email and profile",
      isDynamicRecord(closed) &&
        closed.email === `deleted-${userId}@deleted.openbot.invalid` &&
        closed.identity_key === `deleted:${userId}` &&
        closed.name === null &&
        closed.avatar_url === null &&
        closed.deletion_scheduled_at === null &&
        isNumber(closed.deleted_at),
      closed,
    );

    const openSessions = database
      .prepare("SELECT COUNT(*) AS count FROM auth_sessions WHERE user_id = ? AND revoked_at IS NULL")
      .get(userId);
    const me = await fetch(`${apiUrl}/v1/me`, { headers: { Authorization: `Bearer ${desktopToken}` } });
    check(
      "the deleted account has no open session and the desktop session stops",
      isDynamicRecord(openSessions) && openSessions.count === 0 && me.status === 401,
      { openSessions, me: me.status },
    );

    const memberships = database
      .prepare("SELECT host_id, status FROM remote_memberships WHERE user_id = ? ORDER BY host_id")
      .all(userId);
    const ownedHosts = database
      .prepare("SELECT host_id, machine_token_hash FROM remote_hosts WHERE owner_user_id = ?")
      .all(userId);
    check(
      "the deleted account leaves each server, and its own servers lose their members and machine token",
      memberships.length === 1 &&
        memberships.every((row) => row.host_id === "friend-server" && row.status !== "active") &&
        ownedHosts.length === 1 &&
        ownedHosts.every((row) => row.host_id === "shared-office" && row.machine_token_hash === null),
      { memberships, ownedHosts },
    );

    const billing = database
      .prepare("SELECT stripe_subscription_id FROM billing_subscriptions WHERE user_id = ?")
      .all(userId);
    check("the billing records of the deleted account stay", billing.length === 1, billing);

    const payerStatus: AccountDeletionStatus | null = await deletionOverHttp(payer.token, "GET");
    check(
      "the job cancels the deletion of an account that started to pay",
      payerStatus?.scheduledAt === null && payerStatus.blockers.paidPlans === 1,
      payerStatus,
    );

    database
      .prepare("UPDATE email_login_challenges SET created_at = created_at - ? WHERE email = ?")
      .run(RESEND_COOLDOWN_MS, OWNER_EMAIL);
    const returning = await signIn(OWNER_EMAIL);
    check("the same email can make a new account", returning.userId !== userId, {
      before: userId,
      after: returning.userId,
    });
  } finally {
    await runCauseEffect(desktop.dispose());
  }
} catch (cause) {
  error = cause instanceof Error ? cause.message : String(cause);
} finally {
  if (server && server.exitCode === null) {
    const stopped = new Promise((done) => server?.once("exit", done));
    server.kill("SIGTERM");
    await stopped;
  }
  database.close();
  await rm(root, { recursive: true, force: true });
}

const passed = !error && checks.length > 0 && checks.every((item) => item.passed);
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks, error }, null, 2)}\n`);
for (const item of checks) process.stdout.write(`${item.passed ? "PASS" : "FAIL"} ${item.name}\n`);
process.stdout.write(
  `${passed ? "PASS" : "FAIL"}${error ? `: ${error}` : ""}: report in ${join(OUT, "report.json")}\n`,
);
if (!passed) process.exitCode = 1;
