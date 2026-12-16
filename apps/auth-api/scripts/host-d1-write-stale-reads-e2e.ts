import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { Effect, Exit, Schema } from "effect";
import { sha256 } from "../src/server/crypto";
import { HOST_D1_TABLES } from "../src/server/host-d1-tables";
import { RemoteControlPlane, RemoteControlPlaneError } from "../src/server/remote-control-plane";
import type { AuthUser } from "../src/server/types";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-write-stale-reads");
const BASELINE = join(ROOT, "apps", "auth-api", "scripts", "host-d1-write-stale-reads.unset.json");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const WRITE_BASELINE = process.argv.includes("--write-baseline");
const NOW = 1_800_000_000_000;
const HOST = "host-1";
const BOT_ID = "7000000002";
const SLACK_APP = "A0SLACK";
const REPLICA_SESSION = "first-unconstrained";

function user(id: string): AuthUser {
  return { id, email: `${id}@example.test`, name: id, avatarUrl: null, analyticsEnabled: null, chatColor: null };
}

const OWNER = user("owner");
const MEMBER = user("member");
const JOINER = user("joiner");
const NEW_OWNER = user("new-owner");
const SEATS = [user("seat-1"), user("seat-2"), user("seat-3")];

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function migrate(database: DatabaseSync, directory: string) {
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
}

const decodeCell = Schema.decodeUnknownSync(Schema.Union([Schema.Null, Schema.String, Schema.Number]));
const decodeStatements = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Array(Schema.String)));

type Cell = ReturnType<typeof decodeCell>;

function value(database: DatabaseSync, sql: string, ...values: SQLInputValue[]): Cell {
  const row = database.prepare(sql).get(...values);
  return row ? decodeCell(Object.values(row)[0]) : null;
}

function hash(input: string): Promise<string> {
  return Effect.runPromise(sha256(input));
}

const ticketKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const TICKET_BINDINGS = {
  REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({
    ...(await crypto.subtle.exportKey("jwk", ticketKeys.privateKey)),
    kid: "ticket-1",
  }),
  REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({
    keys: [{ ...(await crypto.subtle.exportKey("jwk", ticketKeys.publicKey)), kid: "ticket-1" }],
  }),
  REMOTE_TICKET_KEY_ID: "ticket-1",
};

function recorded(database: DatabaseSync, statements: string[], sessions: string[]): D1Database {
  const d1 = sqliteD1(database, async (query) => {
    statements.push(query);
  });
  return {
    prepare: (query) => d1.prepare(query),
    batch: (statements) => d1.batch(statements),
    exec: (query) => d1.exec(query),
    dump: () => d1.dump(),
    withSession: (constraint) => {
      sessions.push(String(constraint));
      return d1.withSession(constraint);
    },
  };
}

interface World {
  readonly main: DatabaseSync;
  readonly host: DatabaseSync;
  readonly mainSql: string[];
  readonly hostSql: string[];
  readonly hostSessions: string[];
  readonly clock: { now: number };
  plane(options?: { write?: boolean; cuts?: string }): RemoteControlPlane;
}

function world(): World {
  const main = new DatabaseSync(":memory:");
  main.exec("PRAGMA foreign_keys = ON");
  migrate(main, MAIN_MIGRATIONS);
  const host = new DatabaseSync(":memory:");
  migrate(host, HOST_MIGRATIONS);
  for (const entry of [OWNER, MEMBER, JOINER, NEW_OWNER, ...SEATS]) {
    main
      .prepare("INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)")
      .run(entry.id, `email:${entry.email}`, entry.email, entry.name);
  }
  const mainSql: string[] = [];
  const hostSql: string[] = [];
  const mainSessions: string[] = [];
  const hostSessions: string[] = [];
  const mainD1 = recorded(main, mainSql, mainSessions);
  const hostD1 = recorded(host, hostSql, hostSessions);
  const apps = sqliteD1(new DatabaseSync(":memory:"));
  const clock = { now: NOW };
  return {
    main,
    host,
    mainSql,
    hostSql,
    hostSessions,
    clock,
    plane: (options = {}) =>
      new RemoteControlPlane(
        {
          DB: mainD1,
          REMOTE_AUTH_WEBHOOK_URL: "https://signal.test/internal/auth-events",
          REMOTE_AUTH_WEBHOOK_SECRET: "webhook-secret",
          ...TICKET_BINDINGS,
          TELEGRAM_BOT_ID: BOT_ID,
          TELEGRAM_BOT_USERNAME: "openbot_write_reads_e2e_bot",
          APPS_DB: apps,
          APPS_D1_MODE: "shadow",
          ...(options.cuts ? { TRUTH_ADD_BACK_CUTS: options.cuts } : {}),
        },
        {
          now: () => clock.now,
          fetch: async () => new Response(null, { status: 204 }),
          ...(options.write ? { hostTruthDatabase: hostD1 } : {}),
        },
      ),
  };
}

async function run<A, E>(operation: Effect.Effect<A, E>): Promise<A> {
  const exit = await Effect.runPromiseExit(operation);
  if (Exit.isSuccess(exit)) return exit.value;
  throw new Error(`Operation failed: ${JSON.stringify(exit.cause)}`);
}

type Attempt<A> = { readonly ok: true; readonly value: A } | { readonly ok: false; readonly code: string };

async function attempt<A, E>(operation: Effect.Effect<A, E>): Promise<Attempt<A>> {
  try {
    const exit = await Effect.runPromiseExit(operation);
    if (Exit.isSuccess(exit)) return { ok: true, value: exit.value };
    const failure = exit.cause.reasons.find((reason) => reason._tag === "Fail");
    const error = failure?._tag === "Fail" ? failure.error : null;
    return { ok: false, code: error instanceof RemoteControlPlaneError ? error.code : JSON.stringify(exit.cause) };
  } catch (error) {
    return { ok: false, code: `defect: ${String(error)}` };
  }
}

function failed(result: Attempt<unknown>): string | null {
  return result.ok ? null : result.code;
}

function copyHostRows(from: DatabaseSync, to: DatabaseSync) {
  to.exec("PRAGMA foreign_keys = OFF");
  for (const { name } of HOST_D1_TABLES) {
    for (const row of from.prepare(`SELECT * FROM ${name}`).all()) {
      const columns = Object.keys(row);
      to.prepare(
        `INSERT OR REPLACE INTO ${name}(${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
      ).run(...columns.map((column): SQLInputValue => row[column] ?? null));
    }
  }
  to.exec("PRAGMA foreign_keys = ON");
}

function role(database: DatabaseSync, userId: string): Cell {
  return value(
    database,
    "SELECT role || ':' || status FROM remote_memberships WHERE host_id = ? AND user_id = ?",
    HOST,
    userId,
  );
}

function hostRow(database: DatabaseSync, hostId = HOST): Cell {
  return value(database, "SELECT owner_user_id || ':' || name FROM remote_hosts WHERE host_id = ?", hostId);
}

interface Registered {
  readonly target: World;
  readonly machineToken: string;
}

async function registered(): Promise<Registered> {
  const target = world();
  const result = await run(
    target.plane().registerHost(OWNER, { hostId: HOST, name: "Studio", ownerMembershipId: "membership-owner" }),
  );
  copyHostRows(target.main, target.host);
  target.clock.now += 1_000;
  target.hostSessions.length = 0;
  return { target, machineToken: result.machineToken ?? "" };
}

const replicaReads: { scenario: string; sessions: number }[] = [];
function noteReplicaReads(scenario: string, target: World) {
  replicaReads.push({ scenario, sessions: target.hostSessions.filter((entry) => entry === REPLICA_SESSION).length });
}

async function acceptInviteReadsTruth() {
  const { target } = await registered();
  const invite = await run(target.plane().createInvite(OWNER, { hostId: HOST, role: "member" }));
  copyHostRows(target.main, target.host);
  target.main.exec("DELETE FROM remote_invites");
  const result = await attempt(target.plane({ write: true }).acceptInvite(MEMBER, invite.token));
  noteReplicaReads("acceptInvite", target);
  check(
    "acceptInvite: an invite that is only on HOST_DB is accepted, and the membership is written only to HOST_DB",
    result.ok && role(target.host, MEMBER.id) === "member:active" && role(target.main, MEMBER.id) === null,
    { error: failed(result), host: role(target.host, MEMBER.id), main: role(target.main, MEMBER.id) },
  );
}

async function memberLimitReadsTruth() {
  const { target } = await registered();
  const invite = await run(target.plane().createInvite(OWNER, { hostId: HOST, role: "member" }));
  copyHostRows(target.main, target.host);
  target.host
    .prepare(
      "INSERT INTO server_member_limits(server_id, owner_user_id, member_limit, created_at, updated_at) VALUES (?, ?, 1, ?, ?)",
    )
    .run(HOST, OWNER.id, NOW, NOW);
  const result = await attempt(target.plane({ write: true }).acceptInvite(MEMBER, invite.token));
  noteReplicaReads("memberLimit", target);
  check(
    "#memberLimit: a member limit of 1 that is only on HOST_DB refuses the invite",
    !result.ok && result.code !== "invite_invalid" && role(target.host, MEMBER.id) === null,
    { error: failed(result), host: role(target.host, MEMBER.id) },
  );
}

async function memberSeatReadsTruth() {
  const { target } = await registered();
  const invite = await run(target.plane().createInvite(OWNER, { hostId: HOST, role: "member" }));
  copyHostRows(target.main, target.host);
  const insert = target.main.prepare(
    `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
     VALUES (?, ?, ?, 'member', 'active', ?, ?)`,
  );
  for (const seat of SEATS) insert.run(`membership-${seat.id}`, HOST, seat.id, NOW, NOW);
  const result = await attempt(target.plane({ write: true }).acceptInvite(MEMBER, invite.token));
  noteReplicaReads("requireMemberSeat", target);
  check(
    "#requireMemberSeat: stale extra members on the main D1 do not use the seats that HOST_DB has free",
    result.ok && role(target.host, MEMBER.id) === "member:active",
    { error: failed(result), host: role(target.host, MEMBER.id) },
  );
}

async function ownerLicenseReadsTruth() {
  const { target } = await registered();
  const invite = await run(target.plane().createInvite(OWNER, { hostId: HOST, role: "member" }));
  copyHostRows(target.main, target.host);
  const insert = target.host.prepare(
    `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
     VALUES (?, ?, ?, 'member', 'active', ?, ?)`,
  );
  for (const seat of SEATS) insert.run(`membership-${seat.id}`, HOST, seat.id, NOW, NOW);
  target.main.exec("PRAGMA foreign_keys = OFF");
  target.main.prepare("DELETE FROM remote_hosts WHERE host_id = ?").run(HOST);
  target.main.exec("PRAGMA foreign_keys = ON");
  target.main
    .prepare(
      `INSERT INTO licenses(stripe_subscription_id, user_id, stripe_customer_id, users, currency, status, current_period_end, updated_at)
       VALUES ('sub_write_reads', ?, 'cus_write_reads', 10, 'eur', 'active', ?, ?)`,
    )
    .run(OWNER.id, NOW + 30 * 86_400_000, NOW);
  const result = await attempt(target.plane({ write: true }).acceptInvite(MEMBER, invite.token));
  noteReplicaReads("ownerLicenseForHost", target);
  check(
    "#ownerLicense: the host owner comes from HOST_DB and the license from the main D1, so the license raises the member limit",
    result.ok && role(target.host, MEMBER.id) === "member:active",
    { error: failed(result), host: role(target.host, MEMBER.id) },
  );
}

async function registerRemovedOwnerReadsTruth(cuts?: string) {
  const { target, machineToken } = await registered();
  target.host.prepare("UPDATE remote_hosts SET machine_token_hash = NULL WHERE host_id = ?").run(HOST);
  target.host.prepare("UPDATE remote_memberships SET status = 'revoked' WHERE user_id = ?").run(OWNER.id);
  const result = await attempt(
    target.plane({ write: true, ...(cuts ? { cuts } : {}) }).registerHost(OWNER, {
      hostId: HOST,
      name: "Studio",
      ownerMembershipId: "membership-owner",
      machineToken,
      automatic: true,
    }),
  );
  noteReplicaReads(`registerHost removed owner${cuts ? ` (${cuts})` : ""}`, target);
  check(
    `registerHost${cuts ? ` with TRUTH_ADD_BACK_CUTS=${cuts}` : ""}: an automatic registration reads the host and the owner membership from HOST_DB, so a removed owner gets host_removed`,
    !result.ok && result.code === "host_removed",
    { error: failed(result) },
  );
}

async function requireRoleRefusesStaleAdmin() {
  const { target } = await registered();
  target.main
    .prepare(
      `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
       VALUES ('membership-admin', ?, ?, 'admin', 'active', ?, ?)`,
    )
    .run(HOST, MEMBER.id, NOW, NOW);
  const result = await attempt(target.plane({ write: true }).listInvites(MEMBER.id, HOST));
  check(
    "#requireRole: an admin that is only on the stale main D1 is refused on both the replica and the primary read",
    !result.ok && result.code === "remote_permission_denied",
    { error: failed(result) },
  );
}

async function joinedMember(): Promise<Registered> {
  const state = await registered();
  const { target } = state;
  const invite = await run(target.plane().createInvite(OWNER, { hostId: HOST, role: "member" }));
  copyHostRows(target.main, target.host);
  target.main.exec("DELETE FROM remote_invites");
  await run(target.plane({ write: true }).acceptInvite(MEMBER, invite.token));
  target.clock.now += 1_000;
  target.hostSessions.length = 0;
  return state;
}

async function changeMembershipReadsTruth() {
  const { target } = await joinedMember();
  const membershipId = String(
    value(target.host, "SELECT membership_id FROM remote_memberships WHERE user_id = ?", MEMBER.id),
  );
  const result = await attempt(
    target.plane({ write: true }).changeMembership(OWNER.id, { hostId: HOST, membershipId, role: "admin" }),
  );
  noteReplicaReads("changeMembership", target);
  check(
    "changeMembership: a membership that is only on HOST_DB is changed on HOST_DB",
    result.ok && role(target.host, MEMBER.id) === "admin:active" && role(target.main, MEMBER.id) === null,
    { error: failed(result), host: role(target.host, MEMBER.id), main: role(target.main, MEMBER.id) },
  );
}

async function requireRoleReadsTruth() {
  const { target } = await registered();
  target.host
    .prepare(
      `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
       VALUES ('membership-admin', ?, ?, 'admin', 'active', ?, ?)`,
    )
    .run(HOST, MEMBER.id, NOW, NOW);
  const result = await attempt(target.plane({ write: true }).listInvites(MEMBER.id, HOST));
  check(
    "#requireRole: an admin that is only on HOST_DB passes the role check (replica read, then primary)",
    result.ok,
    { error: failed(result) },
  );
}

async function endSessionReadsTruth() {
  const { target } = await registered();
  for (const database of [target.main, target.host]) {
    database
      .prepare(
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
         VALUES ('membership-admin', ?, ?, 'admin', 'active', ?, ?)`,
      )
      .run(HOST, MEMBER.id, NOW, NOW);
  }
  target.host
    .prepare(
      `INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at)
       VALUES ('session-owner', ?, ?, 'membership-owner', ?, ?)`,
    )
    .run(HOST, OWNER.id, NOW, NOW + 3_600_000);
  target.main.prepare("DELETE FROM remote_memberships WHERE user_id = ?").run(OWNER.id);
  const result = await attempt(target.plane({ write: true }).endSession(MEMBER.id, "session-owner"));
  noteReplicaReads("endSession", target);
  check(
    "endSession: an admin cannot end the owner's session when only HOST_DB has the owner membership",
    !result.ok &&
      result.code === "owner_membership_protected" &&
      value(target.host, "SELECT ended_at FROM remote_sessions WHERE session_id = 'session-owner'") === null,
    { error: failed(result) },
  );
}

async function companySignInReadsTruth() {
  const { target } = await registered();
  target.host
    .prepare(
      `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at, removed_at)
       VALUES ('membership-joiner', ?, ?, 'member', 'revoked', ?, ?, ?)`,
    )
    .run(HOST, JOINER.id, NOW, NOW, NOW);
  const result = await attempt(target.plane({ write: true }).joinByCompanySignIn(HOST, JOINER.id, { restore: false }));
  noteReplicaReads("joinByCompanySignIn", target);
  check(
    "joinByCompanySignIn: a member that HOST_DB has removed is not joined again",
    result.ok && result.value === "removed" && role(target.host, JOINER.id) === "member:revoked",
    { result: result.ok ? result.value : result.code, host: role(target.host, JOINER.id) },
  );
}

async function registerRotateReadsTruth(cuts?: string) {
  const { target } = await registered();
  const result = await attempt(
    target
      .plane({ write: true, ...(cuts ? { cuts } : {}) })
      .registerHost(OWNER, { hostId: HOST, name: "Studio", ownerMembershipId: "membership-owner" }),
  );
  const token = result.ok ? (result.value.machineToken ?? "") : "";
  const truthHash = value(target.host, "SELECT machine_token_hash FROM remote_hosts WHERE host_id = ?", HOST);
  noteReplicaReads(`registerHost rotate${cuts ? ` (${cuts})` : ""}`, target);
  check(
    `registerHost${cuts ? ` with TRUTH_ADD_BACK_CUTS=${cuts}` : ""}: the read after a credential rotation reads HOST_DB, so the registration is not reported as superseded`,
    result.ok && token !== "" && truthHash === (await hash(token)),
    { error: failed(result) },
  );
}

async function registerRenameWritesTruth() {
  const { target, machineToken } = await registered();
  const result = await attempt(
    target.plane({ write: true }).registerHost(OWNER, {
      hostId: HOST,
      name: "Renamed",
      ownerMembershipId: "membership-owner",
      machineToken,
      rotateCredential: false,
    }),
  );
  noteReplicaReads("registerHost rename", target);
  check(
    "registerHost without a rotation: the new name is written to HOST_DB and the main D1 is not changed",
    result.ok &&
      result.value.machineToken === null &&
      hostRow(target.host) === `${OWNER.id}:Renamed` &&
      hostRow(target.main) === `${OWNER.id}:Studio`,
    { error: failed(result), host: hostRow(target.host), main: hostRow(target.main) },
  );
}

async function reservationReadsTruth() {
  const { target } = await registered();
  target.host
    .prepare(
      `INSERT INTO hosted_servers(
         server_id, owner_user_id, name, size, plan, billing_interval, currency, desired_state, observed_state,
         idempotency_key, created_at, updated_at
       ) VALUES ('host-reserved', ?, 'Reserved', 'default', 'standard', 'month', 'eur', 'running', 'running', 'reserve-1', ?, ?)`,
    )
    .run(NEW_OWNER.id, NOW, NOW);
  const result = await attempt(
    target
      .plane({ write: true })
      .registerHost(OWNER, { hostId: "host-reserved", name: "Taken", ownerMembershipId: "membership-taken" }),
  );
  noteReplicaReads("requireHostReservation", target);
  check(
    "#requireHostReservation: a hosted server reservation that is only on HOST_DB stops another account",
    !result.ok && hostRow(target.host, "host-reserved") === null,
    { error: failed(result), host: hostRow(target.host, "host-reserved") },
  );
}

function pendingTransfer(database: DatabaseSync): string {
  return String(value(database, "SELECT transfer_id FROM remote_owner_transfers WHERE status = 'pending'"));
}

async function acceptOwnerTransferReadsTruth() {
  const { target } = await registered();
  const plane = target.plane({ write: true });
  await run(plane.createOwnerTransfer(OWNER, { hostId: HOST, email: NEW_OWNER.email }));
  target.clock.now += 1_000;
  const result = await attempt(plane.acceptOwnerTransfer(NEW_OWNER, pendingTransfer(target.host)));
  noteReplicaReads("acceptOwnerTransfer", target);
  check(
    "acceptOwnerTransfer: a transfer that is only on HOST_DB is accepted, and HOST_DB gets the new owner",
    result.ok && hostRow(target.host) === `${NEW_OWNER.id}:Studio` && hostRow(target.main) === `${OWNER.id}:Studio`,
    { error: failed(result), host: hostRow(target.host), main: hostRow(target.main) },
  );
}

async function billedReadsTruth() {
  const { target } = await registered();
  const plane = target.plane({ write: true });
  await run(plane.createOwnerTransfer(OWNER, { hostId: HOST, email: NEW_OWNER.email }));
  copyHostRows(target.host, target.main);
  target.clock.now += 1_000;
  target.host
    .prepare(
      `INSERT INTO custom_server_offers(
         host_id, plan_name, amount, currency, billing_interval, vcpu, memory_gb, storage_gb, personalized_support,
         checkout_session_id, created_at, updated_at
       ) VALUES (?, 'Custom', 1000, 'eur', 'month', 2, 4, 40, 0, 'cs_test_write_reads', ?, ?)`,
    )
    .run(HOST, target.clock.now, target.clock.now);
  const result = await attempt(plane.acceptOwnerTransfer(NEW_OWNER, pendingTransfer(target.host)));
  noteReplicaReads("isBilled", target);
  check(
    "#isBilled: an open custom server checkout that is only on HOST_DB stops the owner transfer",
    !result.ok && result.code === "owner_transfer_hosted" && hostRow(target.host) === `${OWNER.id}:Studio`,
    { error: failed(result), host: hostRow(target.host) },
  );
}

async function deleteHostMovesCredits() {
  const { target } = await registered();
  target.main.exec("PRAGMA foreign_keys = OFF");
  target.main.prepare("DELETE FROM remote_hosts WHERE host_id = ?").run(HOST);
  target.main.exec("PRAGMA foreign_keys = ON");
  target.main
    .prepare(
      `INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
       VALUES ('seed-server-credits', NULL, ?, 50, 'transfer', ?, 'seed', ?)`,
    )
    .run(HOST, OWNER.id, NOW);
  const result = await attempt(target.plane({ write: true }).deleteHost(OWNER.id, HOST));
  const moved = value(
    target.main,
    "SELECT COALESCE(SUM(amount_tenths), 0) FROM credit_ledger WHERE user_id = ? AND kind = 'transfer'",
    OWNER.id,
  );
  noteReplicaReads("deleteHost", target);
  check(
    "deleteHost: #moveServerCredits reads the owner from HOST_DB, so the server credits move to the owner",
    result.ok && moved === 50 && hostRow(target.host) === null,
    { error: failed(result), moved, host: hostRow(target.host) },
  );
}

async function slackDisconnectReadsTruth() {
  const { target, machineToken } = await registered();
  target.host
    .prepare(
      `INSERT INTO slack_workspace_routes(team_id, host_id, account_id, app_id, bot_user_id, connected_at)
       VALUES ('T1', ?, ?, ?, 'U1', ?)`,
    )
    .run(HOST, OWNER.id, SLACK_APP, NOW);
  const result = await attempt(target.plane({ write: true }).disconnectSlackWorkspace(HOST, machineToken, "T1"));
  const left = value(target.host, "SELECT COUNT(*) FROM slack_workspace_routes WHERE team_id = 'T1'");
  noteReplicaReads("disconnectSlackWorkspace", target);
  check(
    "disconnectSlackWorkspace: a Slack route that is only on HOST_DB is removed from HOST_DB",
    result.ok && left === 0,
    { error: failed(result), left },
  );
}

async function discordReconcileReadsTruth() {
  const { target } = await registered();
  target.host
    .prepare(
      "INSERT INTO discord_guild_routes(guild_id, host_id, account_id, connected_at) VALUES ('100000000000000001', ?, ?, ?)",
    )
    .run(HOST, OWNER.id, NOW - 500);
  const result = await attempt(
    target.plane({ write: true }).reconcileDiscordGuilds({ guilds: [], before: target.clock.now }),
  );
  const left = value(target.host, "SELECT COUNT(*) FROM discord_guild_routes");
  noteReplicaReads("reconcileDiscordGuilds", target);
  check(
    "reconcileDiscordGuilds: a guild route that is only on HOST_DB and that the bot left is removed from HOST_DB",
    result.ok && left === 0,
    { error: failed(result), left },
  );
}

async function telegramDisconnectReadsTruth() {
  const { target, machineToken } = await registered();
  target.host
    .prepare(
      "INSERT INTO telegram_chat_routes(bot_id, chat_id, host_id, account_id, linked_at) VALUES (?, '880101', ?, ?, ?)",
    )
    .run(BOT_ID, HOST, OWNER.id, NOW);
  const result = await attempt(target.plane({ write: true }).disconnectTelegramChat(HOST, machineToken, "880101"));
  const left = value(target.host, "SELECT COUNT(*) FROM telegram_chat_routes");
  noteReplicaReads("disconnectTelegramChat", target);
  check(
    "disconnectTelegramChat: a Telegram route that is only on HOST_DB is removed from HOST_DB",
    result.ok && left === 0,
    { error: failed(result), left },
  );
}

async function telegramCode(state: Registered): Promise<string> {
  const { target, machineToken } = state;
  const { code } = await run(target.plane().issueTelegramLinkCode(HOST, machineToken));
  copyHostRows(target.main, target.host);
  target.main.exec("DELETE FROM telegram_link_codes");
  target.hostSessions.length = 0;
  return code;
}

async function telegramLinkReadsTruth() {
  const state = await registered();
  const { target } = state;
  const code = await telegramCode(state);
  const result = await attempt(
    target.plane({ write: true }).linkTelegramChat({ botId: BOT_ID, chatId: "880102", code }),
  );
  const route = value(target.host, "SELECT host_id FROM telegram_chat_routes WHERE chat_id = '880102'");
  noteReplicaReads("linkTelegramChat", target);
  check(
    "#telegramLinkState: a link code that is only on HOST_DB links the chat on HOST_DB",
    result.ok && route === HOST,
    { error: failed(result), route },
  );
}

async function telegramRepairWritesTruth() {
  const state = await registered();
  const { target } = state;
  const code = await telegramCode(state);
  target.host
    .prepare(
      "INSERT INTO telegram_chat_routes(bot_id, chat_id, host_id, account_id, linked_at) VALUES (?, '880103', ?, ?, ?)",
    )
    .run(BOT_ID, HOST, OWNER.id, NOW);
  const result = await attempt(
    target.plane({ write: true }).linkTelegramChat({ botId: BOT_ID, chatId: "880103", code }),
  );
  const codeChat = value(target.host, "SELECT chat_id FROM telegram_link_codes WHERE code_hash = ?", await hash(code));
  noteReplicaReads("linkTelegramChat repair", target);
  check(
    "#telegramLinkState: when HOST_DB already has the route, the code is marked as used on HOST_DB",
    result.ok && codeChat === "880103",
    { error: failed(result), codeChat },
  );
}

async function unsetFlow() {
  const target = world();
  const plane = target.plane();
  const registeredHost = await run(
    plane.registerHost(OWNER, { hostId: HOST, name: "Studio", ownerMembershipId: "membership-owner" }),
  );
  const machineToken = registeredHost.machineToken ?? "";
  target.clock.now += 1_000;
  await run(
    plane.registerHost(OWNER, {
      hostId: HOST,
      name: "Renamed",
      ownerMembershipId: "membership-owner",
      machineToken,
      rotateCredential: false,
    }),
  );
  target.clock.now += 1_000;
  const rotated = await run(
    target
      .plane({ cuts: "register" })
      .registerHost(OWNER, { hostId: HOST, name: "Renamed", ownerMembershipId: "membership-owner" }),
  );
  const token = rotated.machineToken ?? "";
  target.clock.now += 1_000;
  const invite = await run(plane.createInvite(OWNER, { hostId: HOST, role: "member" }));
  await run(plane.acceptInvite(MEMBER, invite.token));
  await run(plane.listInvites(OWNER.id, HOST));
  const membershipId = String(
    value(target.main, "SELECT membership_id FROM remote_memberships WHERE user_id = ?", MEMBER.id),
  );
  await run(plane.changeMembership(OWNER.id, { hostId: HOST, membershipId, role: "admin" }));
  await run(plane.joinByCompanySignIn(HOST, JOINER.id, { restore: false }));
  target.main
    .prepare(
      `INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at)
       VALUES ('session-owner', ?, ?, 'membership-owner', ?, ?)`,
    )
    .run(HOST, OWNER.id, target.clock.now, target.clock.now + 3_600_000);
  const endSession = await attempt(plane.endSession(MEMBER.id, "session-owner"));
  const { code } = await run(plane.issueTelegramLinkCode(HOST, token));
  await run(plane.linkTelegramChat({ botId: BOT_ID, chatId: "880101", code }));
  await run(plane.disconnectTelegramChat(HOST, token, "880101"));
  target.main
    .prepare(
      `INSERT INTO slack_workspace_routes(team_id, host_id, account_id, app_id, bot_user_id, connected_at)
       VALUES ('T1', ?, ?, ?, 'U1', ?)`,
    )
    .run(HOST, OWNER.id, SLACK_APP, target.clock.now - 500);
  target.main
    .prepare(
      "INSERT INTO discord_guild_routes(guild_id, host_id, account_id, connected_at) VALUES ('100000000000000001', ?, ?, ?)",
    )
    .run(HOST, OWNER.id, target.clock.now - 500);
  await run(plane.disconnectSlackWorkspace(HOST, token, "T1"));
  await run(plane.reconcileDiscordGuilds({ guilds: [], before: target.clock.now }));
  await run(plane.createOwnerTransfer(OWNER, { hostId: HOST, email: NEW_OWNER.email }));
  target.clock.now += 1_000;
  await run(plane.acceptOwnerTransfer(NEW_OWNER, pendingTransfer(target.main)));
  target.main
    .prepare(
      `INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
       VALUES ('seed-server-credits', NULL, ?, 50, 'transfer', ?, 'seed', ?)`,
    )
    .run(HOST, NEW_OWNER.id, target.clock.now);
  await run(plane.deleteHost(NEW_OWNER.id, HOST));
  check(
    "option unset: the same flows send no statement to the host database and open no session on it",
    target.hostSql.length === 0 &&
      target.hostSessions.length === 0 &&
      failed(endSession) === "owner_membership_protected",
    { hostStatements: target.hostSql.length, hostSessions: target.hostSessions.length, endSession: failed(endSession) },
  );
  const statements = target.mainSql;
  if (WRITE_BASELINE) {
    await writeFile(BASELINE, `${JSON.stringify(statements, null, 2)}\n`);
    console.log(`Wrote ${statements.length} statements to ${BASELINE}`);
    return;
  }
  const expected = decodeStatements(readFileSync(BASELINE, "utf8"));
  const firstDifference = statements.findIndex((statement, index) => statement !== expected[index]);
  check(
    "option unset: the main D1 gets the same SQL, in the same order, as the code before this change",
    expected.length > 0 && statements.length === expected.length && firstDifference === -1,
    {
      statements: statements.length,
      baseline: expected.length,
      ...(firstDifference === -1
        ? {}
        : { index: firstDifference, actual: statements[firstDifference], expected: expected[firstDifference] }),
    },
  );
}

const scenarios: [string, () => Promise<void>][] = [
  ["acceptInvite", acceptInviteReadsTruth],
  ["memberLimit", memberLimitReadsTruth],
  ["requireMemberSeat", memberSeatReadsTruth],
  ["ownerLicense", ownerLicenseReadsTruth],
  ["changeMembership", changeMembershipReadsTruth],
  ["requireRole", requireRoleReadsTruth],
  ["requireRole stale admin", requireRoleRefusesStaleAdmin],
  ["endSession", endSessionReadsTruth],
  ["joinByCompanySignIn", companySignInReadsTruth],
  ["registerHost rotate", () => registerRotateReadsTruth()],
  ["registerHost rotate (register cut)", () => registerRotateReadsTruth("register")],
  ["registerHost removed owner", () => registerRemovedOwnerReadsTruth()],
  ["registerHost removed owner (register cut)", () => registerRemovedOwnerReadsTruth("register")],
  ["registerHost rename", registerRenameWritesTruth],
  ["requireHostReservation", reservationReadsTruth],
  ["acceptOwnerTransfer", acceptOwnerTransferReadsTruth],
  ["isBilled", billedReadsTruth],
  ["deleteHost", deleteHostMovesCredits],
  ["disconnectSlackWorkspace", slackDisconnectReadsTruth],
  ["reconcileDiscordGuilds", discordReconcileReadsTruth],
  ["disconnectTelegramChat", telegramDisconnectReadsTruth],
  ["linkTelegramChat", telegramLinkReadsTruth],
  ["linkTelegramChat repair", telegramRepairWritesTruth],
  ["option unset", unsetFlow],
];

await mkdir(OUT, { recursive: true });
for (const [name, scenario] of scenarios) {
  try {
    await scenario();
  } catch (error) {
    check(`${name}: the scenario runs to the end`, false, { error: String(error) });
  }
}
if (!WRITE_BASELINE) {
  const withReplica = replicaReads.filter((entry) => entry.sessions > 0);
  check(
    "write mode: no write path above opens a HOST_DB replica session, so each HOST_DB read that decides a write reads the primary",
    replicaReads.length > 0 && withReplica.length === 0,
    { withReplica },
  );
}

await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
const failures = checks.filter((entry) => !entry.passed);
if (failures.length > 0) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}
