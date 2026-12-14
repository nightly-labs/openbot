import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Effect, Exit, Schema } from "effect";
import { AccountDeletion } from "../src/server/account-deletion";
import { sha256 } from "../src/server/crypto";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { liveTokenOwners } from "../src/server/token-owner-reads";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-mobile-revoke-order");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const NOW = 1_800_000_000_000;
const LATER = NOW + 86_400_000;
const HOUR = 3_600_000;
const DEVICE_KEY = "device-public-key";
const DESKTOP_TOKEN = "desktop-token";
const PHONE_TOKEN = "phone-token";
const LINK = "link-hash";
const REDEEM_STEPS = ["link read", "desktop read", "pending session", "link use", "activation"] as const;

type Pause = (query: string) => Promise<void>;

const decodeCount = Schema.decodeUnknownSync(Schema.Struct({ count: Schema.Number }));
const decodeLink = Schema.decodeUnknownSync(
  Schema.Struct({ revoked_at: Schema.NullOr(Schema.Number), use_count: Schema.Number }),
);
const decodeUser = Schema.decodeUnknownSync(
  Schema.Struct({ deleted_at: Schema.NullOr(Schema.Number), deletion_scheduled_at: Schema.NullOr(Schema.Number) }),
);

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function migrated(directory: string): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
  return database;
}

function hash(value: string): Promise<string> {
  return Effect.runPromise(sha256(value));
}

function rows(database: DatabaseSync, sql: string): unknown[] {
  return JSON.parse(JSON.stringify(database.prepare(sql).all()));
}

function count(database: DatabaseSync, sql: string): number {
  return decodeCount(database.prepare(sql).get()).count;
}

function same(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function failing(database: DatabaseSync, name: string, event: string): () => void {
  database.exec(`CREATE TRIGGER ${name} BEFORE ${event} BEGIN SELECT RAISE(ABORT, 'write failed'); END`);
  return () => database.exec(`DROP TRIGGER ${name}`);
}

interface World {
  readonly main: DatabaseSync;
  readonly host: DatabaseSync;
  readonly ordered: boolean;
}

async function world(ordered: boolean): Promise<World> {
  const main = migrated(MAIN_MIGRATIONS);
  const host = ordered ? migrated(HOST_MIGRATIONS) : main;
  main.exec(`
    INSERT INTO users(id, identity_key, email, created_at, updated_at, deletion_scheduled_at)
    VALUES ('user', 'email:user', 'user@example.test', 1, 1, ${NOW - 1});
  `);
  const session = main.prepare(
    `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
     VALUES (?, 'user', ?, ?, ?, ?)`,
  );
  session.run("desktop", await hash(DESKTOP_TOKEN), LATER, NOW - 1_000, NOW - 1_000);
  session.run("phone-old", await hash(PHONE_TOKEN), LATER, NOW - 2_000, NOW - 1_000);
  main
    .prepare(
      `INSERT INTO mobile_auth_sessions(session_id, user_id, device_id, device_name, platform, created_at, connect_link_host_id)
       VALUES ('phone-old', 'user', 'phone', 'Phone', 'ios', ?, 'host')`,
    )
    .run(NOW - 2_000);
  host
    .prepare(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, device_public_key, created_at, updated_at)
       VALUES ('host', 'user', 'Host', ?, 1, 1)`,
    )
    .run(DEVICE_KEY);
  host
    .prepare(
      `INSERT INTO mobile_connect_links(link_hash, user_id, desktop_session_id, host_id, host_fingerprint, created_at, use_count)
       VALUES (?, 'user', 'desktop', 'host', ?, ?, 1)`,
    )
    .run(LINK, await hash(DEVICE_KEY), NOW - 3_000);
  return { main, host, ordered };
}

function repository(state: World, pause?: Pause): D1AuthRepository {
  const main = sqliteD1(state.main, pause);
  return state.ordered
    ? new D1AuthRepository(main, { hostTruth: sqliteD1(state.host, pause) })
    : new D1AuthRepository(main);
}

function redeem(state: World, id: string, pause?: Pause) {
  return Effect.runPromiseExit(
    repository(state, pause).redeemMobileConnectLink({
      linkHash: LINK,
      now: NOW,
      session: { id, token: `${id}-token`, expiresAt: LATER },
      device: { id: "phone", name: "Phone", platform: "ios" },
    }),
  );
}

function revoke(state: World, pause?: Pause) {
  return Effect.runPromiseExit(
    repository(state, pause).revokeMobileConnectLink({ userId: "user", hostId: "host", now: NOW }),
  );
}

function redeemed(exit: Exit.Exit<unknown, unknown>): boolean {
  return Exit.isSuccess(exit) && exit.value !== null;
}

function redeemStep(query: string): number {
  if (query.includes("FROM mobile_connect_links l")) return 0;
  if (query.includes("SELECT 1 AS live FROM auth_sessions d")) return 1;
  if (query.includes("INSERT INTO auth_sessions")) return 2;
  if (query.includes("UPDATE mobile_connect_links SET last_used_at")) return 3;
  if (query.includes("SET expires_at = ?")) return 4;
  return -1;
}

function stopAt(step: number): Pause {
  return async (query) => {
    if (redeemStep(query) === step) throw new Error("Worker stopped");
  };
}

async function signedIn(state: World, token: string, at = NOW): Promise<boolean> {
  const user = await Effect.runPromise(repository(state).authenticate(token, at));
  return user !== null;
}

function liveOnHost(state: World): number {
  return count(
    state.main,
    `SELECT COUNT(*) AS count FROM auth_sessions a JOIN mobile_auth_sessions m ON m.session_id = a.id
     WHERE m.connect_link_host_id = 'host' AND a.revoked_at IS NULL AND a.expires_at > ${NOW}`,
  );
}

function link(state: World) {
  return decodeLink(state.host.prepare("SELECT revoked_at, use_count FROM mobile_connect_links").get());
}

function sessionRows(state: World) {
  return {
    sessions: rows(
      state.main,
      "SELECT id, user_id, token_hash, expires_at, created_at, last_used_at, revoked_at FROM auth_sessions ORDER BY id",
    ),
    mobile: rows(
      state.main,
      "SELECT session_id, user_id, device_id, platform, created_at, connect_link_host_id FROM mobile_auth_sessions ORDER BY session_id",
    ),
    link: rows(state.host, "SELECT link_hash, revoked_at, last_used_at, use_count FROM mobile_connect_links"),
  };
}

async function happyPath() {
  const batch = await world(false);
  const batchExit = await redeem(batch, "mobile");
  const ordered = await world(true);
  const orderedExit = await redeem(ordered, "mobile");
  check(
    "with the host truth on HOST_DB, redeemMobileConnectLink gives the same rows as the batch path",
    redeemed(batchExit) && redeemed(orderedExit) && same(sessionRows(batch), sessionRows(ordered)),
    { batch: sessionRows(batch), ordered: sessionRows(ordered) },
  );
  check(
    "after activation the new session signs in and the old phone session is revoked",
    (await signedIn(ordered, "mobile-token")) && !(await signedIn(ordered, PHONE_TOKEN)),
  );
}

async function pendingRefused() {
  const state = await world(true);
  const tokenHash = await hash("pending-token");
  const views: { pendingRow: boolean; beforeActivation: boolean; afterExpiry: boolean; phoneKept: boolean }[] = [];
  const exit = await redeem(state, "pending", async (query) => {
    if (redeemStep(query) !== 3) return;
    const repo = repository(state);
    const at = async (time: number) => {
      const owners = await Effect.runPromise(
        liveTokenOwners({ database: sqliteD1(state.main), sessionTruth: null, hashes: [tokenHash], now: time }),
      );
      const devices = await Effect.runPromise(repo.listMobileAuthDevices("user", time, null));
      const sessions = await Effect.runPromise(repo.listAccountSessions("user", DESKTOP_TOKEN, time));
      return [
        (await Effect.runPromise(repo.authenticate("pending-token", time))) !== null,
        (await Effect.runPromise(repo.authenticateTokenHash(tokenHash, time))) !== null,
        (await Effect.runPromise(repo.authenticateSessionId("pending", "user", time))) !== null,
        (await Effect.runPromise(repo.authenticateDesktopSession("pending-token", time))) !== null,
        (await Effect.runPromise(repo.sessionForToken("pending-token", time))) !== null,
        owners.size > 0,
        devices.some((device) => device.sessionId === "pending"),
        sessions.some((session) => session.sessionId === "pending"),
      ];
    };
    views.push({
      pendingRow: count(state.main, "SELECT COUNT(*) AS count FROM auth_sessions WHERE id = 'pending'") === 1,
      beforeActivation: (await at(NOW)).some(Boolean),
      afterExpiry: (await at(NOW + HOUR)).some(Boolean),
      phoneKept: await signedIn(state, PHONE_TOKEN),
    });
    throw new Error("Worker stopped");
  });
  const seen = views[0];
  check(
    "the pending session is refused by every auth check before activation and after its expiry, and the phone keeps its session",
    Exit.isFailure(exit) &&
      seen?.pendingRow === true &&
      !seen.beforeActivation &&
      !seen.afterExpiry &&
      seen.phoneKept &&
      (await signedIn(state, PHONE_TOKEN)) &&
      !(await signedIn(state, "pending-token", NOW + HOUR)),
    seen,
  );
}

async function desktopEnds() {
  const state = await world(true);
  const exit = await redeem(state, "orphan", async (query) => {
    if (redeemStep(query) === 4) state.main.exec("UPDATE auth_sessions SET revoked_at = 1 WHERE id = 'desktop'");
  });
  check(
    "when the desktop session ends before activation, the redeem is refused and the phone keeps its session",
    Exit.isSuccess(exit) &&
      exit.value === null &&
      (await signedIn(state, PHONE_TOKEN)) &&
      !(await signedIn(state, "orphan-token")),
  );
}

async function retried(state: World, id: string) {
  const exit = await redeem(state, id);
  return (
    redeemed(exit) &&
    (await signedIn(state, `${id}-token`)) &&
    !(await signedIn(state, PHONE_TOKEN)) &&
    liveOnHost(state) === 1
  );
}

async function stops() {
  const results: unknown[] = [];
  let passed = true;
  for (const [step, name] of REDEEM_STEPS.entries()) {
    const state = await world(true);
    const exit = await redeem(state, "stopped", stopAt(step));
    const kept = await signedIn(state, PHONE_TOKEN);
    const stoppedLive = await signedIn(state, "stopped-token");
    const again = await retried(state, "retry");
    results.push({ name, failed: Exit.isFailure(exit), kept, stoppedLive, again, link: link(state) });
    passed &&= Exit.isFailure(exit) && kept && !stoppedLive && again && link(state).revoked_at === null;
  }
  check(
    "a Worker stop before each redeem step keeps the phone session, leaves no live session, and a retry with the same link redeems",
    passed,
    results,
  );
}

async function failures() {
  const cases = [
    { name: "pending session", database: "main", trigger: "fail_pending", event: "INSERT ON auth_sessions" },
    { name: "link use", database: "host", trigger: "fail_use", event: "UPDATE ON mobile_connect_links" },
    { name: "activation", database: "main", trigger: "fail_activate", event: "UPDATE OF expires_at ON auth_sessions" },
  ] as const;
  const results: unknown[] = [];
  let activation: { useAfterFailure: number; link: unknown } | null = null;
  let passed = true;
  for (const entry of cases) {
    const state = await world(true);
    const restore = failing(entry.database === "main" ? state.main : state.host, entry.trigger, entry.event);
    const exit = await redeem(state, "failed");
    restore();
    const kept = await signedIn(state, PHONE_TOKEN);
    const failedLive = await signedIn(state, "failed-token");
    const useAfterFailure = link(state).use_count;
    const again = await retried(state, "retry");
    results.push({ name: entry.name, failed: Exit.isFailure(exit), kept, failedLive, useAfterFailure, again });
    if (entry.name === "activation") activation = { useAfterFailure, link: link(state) };
    passed &&= Exit.isFailure(exit) && kept && !failedLive && again && link(state).revoked_at === null;
  }
  check(
    "a failure of each redeem write keeps the phone session, leaves no live session, and a retry with the same link redeems",
    passed,
    results,
  );
  check(
    "a failed activation counts one link use without a session, and the link stays valid because it has no use limit",
    activation !== null &&
      activation.useAfterFailure === 2 &&
      same(activation.link, { revoked_at: null, use_count: 3 }),
    activation,
  );
}

async function interleaving(firstGap: number, secondGap: number) {
  const state = await world(true);
  const atSecond = Promise.withResolvers<void>();
  const goSecond = Promise.withResolvers<void>();
  let revoking: Promise<unknown> | null = null;
  let revokeCalls = 0;
  const revokePause: Pause = async () => {
    revokeCalls += 1;
    if (revokeCalls !== 2) return;
    atSecond.resolve();
    await goSecond.promise;
  };
  const reach = async (gap: number) => {
    if (gap === firstGap && !revoking) {
      revoking = revoke(state, revokePause);
      await atSecond.promise;
    }
    if (gap === secondGap && revoking) {
      goSecond.resolve();
      await revoking;
    }
  };
  const exit = await redeem(state, "racing", async (query) => {
    const step = redeemStep(query);
    if (step >= 0) await reach(step);
  });
  await reach(REDEEM_STEPS.length);
  goSecond.resolve();
  if (!revoking) revoking = revoke(state);
  await revoking;
  return {
    redeemed: redeemed(exit),
    linkRevoked: link(state).revoked_at !== null,
    live: liveOnHost(state),
    desktop: await signedIn(state, DESKTOP_TOKEN),
  };
}

async function races() {
  const results: unknown[] = [];
  let passed = true;
  const gaps = REDEEM_STEPS.length;
  for (let firstGap = 0; firstGap <= gaps; firstGap += 1) {
    for (let secondGap = firstGap; secondGap <= gaps; secondGap += 1) {
      const outcome = await interleaving(firstGap, secondGap);
      const name = `link revoke before ${REDEEM_STEPS[firstGap] ?? "end"}, sessions revoke before ${REDEEM_STEPS[secondGap] ?? "end"}`;
      results.push({ name, ...outcome });
      passed &&= outcome.linkRevoked && outcome.live === 0 && outcome.desktop;
    }
  }
  check(
    "in each of the 21 orders of the two revoke steps among the redeem steps, no live session stays on the revoked link",
    passed && results.length === 21,
    results,
  );
}

async function revokeStops() {
  const state = await world(true);
  const exit = await revoke(state, async (query) => {
    if (query.includes("UPDATE auth_sessions SET revoked_at")) throw new Error("Worker stopped");
  });
  const linkRevoked = link(state).revoked_at !== null;
  const refused = await redeem(state, "late");
  const between = { linkRevoked, phone: await signedIn(state, PHONE_TOKEN), refused: !redeemed(refused) };
  const again = await revoke(state);
  check(
    "a revoke stopped after the link step already refuses the link, and a retry revokes the sessions",
    Exit.isFailure(exit) &&
      between.linkRevoked &&
      between.refused &&
      Exit.isSuccess(again) &&
      liveOnHost(state) === 0 &&
      (await signedIn(state, DESKTOP_TOKEN)),
    between,
  );
  const failed = await world(true);
  const restore = failing(failed.host, "fail_revoke", "UPDATE ON mobile_connect_links");
  const failure = await revoke(failed);
  restore();
  const unchanged = (await signedIn(failed, PHONE_TOKEN)) && link(failed).revoked_at === null;
  const retry = await revoke(failed);
  check(
    "when the link revoke on HOST_DB fails, no session changes, and a retry revokes the link and the sessions",
    Exit.isFailure(failure) &&
      unchanged &&
      Exit.isSuccess(retry) &&
      link(failed).revoked_at !== null &&
      liveOnHost(failed) === 0,
    { unchanged },
  );
}

function deletion(state: World): AccountDeletion {
  const repo = repository(state);
  return new AccountDeletion({
    database: sqliteD1(state.main),
    remote: () => ({
      ownedHosts: () => Effect.succeed([]),
      memberships: () => Effect.succeed([]),
      removeOwnedHost: () => Effect.void,
      leave: () => Effect.void,
      endUserSessions: () => Effect.void,
    }),
    closeAccount: (userId, at) => repo.closeAccount(userId, at),
    removeAvatar: () => Effect.void,
    profileChanged: () => Effect.void,
  });
}

function user(state: World) {
  return decodeUser(state.main.prepare("SELECT deleted_at, deletion_scheduled_at FROM users WHERE id = 'user'").get());
}

async function closeAccountRetry() {
  const state = await world(true);
  const jobs = deletion(state);
  const restore = failing(state.main, "fail_close", "UPDATE OF deleted_at ON users");
  const first = await Effect.runPromise(jobs.tick(NOW));
  restore();
  const afterFailure = { ...user(state), link: link(state) };
  const early = await Effect.runPromise(jobs.tick(NOW + 1));
  const retry = await Effect.runPromise(jobs.tick(NOW + HOUR));
  const afterRetry = user(state);
  check(
    "when the main step of closeAccount fails, the links on HOST_DB are already revoked and the user is not deleted yet",
    first.failed === 1 &&
      afterFailure.deleted_at === null &&
      afterFailure.link.revoked_at !== null &&
      (afterFailure.deletion_scheduled_at ?? 0) > NOW,
    { first, afterFailure },
  );
  check(
    "the deletion lease retry picks the account up again and completes closeAccount",
    early.deleted === 0 &&
      retry.deleted === 1 &&
      afterRetry.deleted_at === NOW + HOUR &&
      count(state.main, "SELECT COUNT(*) AS count FROM auth_sessions WHERE revoked_at IS NULL") === 0 &&
      link(state).revoked_at === afterFailure.link.revoked_at,
    { early, retry, afterRetry },
  );
}

await happyPath();
await pendingRefused();
await stops();
await desktopEnds();
await failures();
await races();
await revokeStops();
await closeAccountRetry();

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
const failed = checks.filter((entry) => !entry.passed);
if (failed.length > 0) {
  console.error(JSON.stringify(failed, null, 2));
  process.exit(1);
}
