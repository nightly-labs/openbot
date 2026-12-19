import { readdirSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { Effect, Exit, Schema } from "effect";
import { applyAppsHostChanges } from "../src/server/apps-d1";
import { pruneDeliveredHostAuthEvents, pruneExpiredAuthData } from "../src/server/auth-data-retention";
import { encodeBase64Url, sha256 } from "../src/server/crypto";
import { setD1SplitDefer } from "../src/server/d1-split-mode";
import { DiscordAppService } from "../src/server/discord-app";
import { HOST_D1_TABLES } from "../src/server/host-d1-tables";
import {
  deliverPendingRemoteAuthEvents,
  REMOTE_AUTH_EVENT_DELIVERED,
  REMOTE_AUTH_EVENT_RETENTION_MS,
  RemoteControlPlane,
} from "../src/server/remote-control-plane";
import { SIGNAL_ENTRY_CRON } from "../src/server/signal-entry-failover";
import { SlackAppService } from "../src/server/slack-app";
import type { AuthUser } from "../src/server/types";
import { createWorkerHandler } from "../src/server/worker-handler";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-auth-event-outbox");
const DATABASES = join(OUT, "databases");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const CRON_BASELINE = join(ROOT, "apps", "auth-api", "scripts", "host-d1-write-cron.unset.json");
const WRITE_BASELINE = process.argv.includes("--write-baseline");
const SIGNAL_URL = "https://signal.test/internal/auth-events";
const SECRET = "webhook-secret";
const NOW = 1_800_000_000_000;
const HOST = "host-1";
const SECOND_HOST = "host-2";
const BOT_ID = "7000000002";
const SLACK_APP = "A0SLACK";
const decodeNames = Schema.decodeUnknownSync(Schema.Array(Schema.Struct({ name: Schema.String })));
const decodeTriggers = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ name: Schema.String, tbl_name: Schema.String, sql: Schema.String })),
);
const decodeRetries = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ attempts: Schema.Number, next_attempt_at: Schema.Number })),
);
const decodeCronBaseline = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Record(Schema.String, Schema.Array(Schema.String))),
);
const ProductionVars = Schema.Struct({ vars: Schema.Struct({ TRUTH_ADD_BACK_CUTS: Schema.String }) });
const PRODUCTION_CUTS = Schema.decodeUnknownSync(Schema.fromJsonString(ProductionVars))(
  readFileSync(join(ROOT, "apps", "auth-api", "wrangler.jsonc"), "utf8"),
).vars.TRUTH_ADD_BACK_CUTS;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gu;

function user(id: string): AuthUser {
  return { id, email: `${id}@example.test`, name: id, avatarUrl: null, analyticsEnabled: null, chatColor: null };
}

const OWNER = user("owner");
const MEMBER = user("member");
const JOINER = user("joiner");
const NEW_OWNER = user("new-owner");

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function migrate(database: DatabaseSync, directory: string) {
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
}

function rows(database: DatabaseSync, sql: string, ...values: (string | number)[]): unknown[] {
  return JSON.parse(JSON.stringify(database.prepare(sql).all(...values)));
}

function count(database: DatabaseSync, sql: string, ...values: (string | number)[]): number {
  return Number(database.prepare(sql).get(...values)?.count);
}

function same(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function hash(value: string): Promise<string> {
  return Effect.runPromise(sha256(value));
}

function failOn(database: DatabaseSync, table: string, action: "INSERT" | "UPDATE"): () => void {
  const trigger = `fail_${table}_${action.toLowerCase()}`;
  database.exec(
    `CREATE TRIGGER ${trigger} BEFORE ${action} ON ${table} BEGIN SELECT RAISE(ABORT, 'host write failed'); END`,
  );
  return () => database.exec(`DROP TRIGGER ${trigger}`);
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

const hostGrantKeys = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);

interface Sent {
  readonly body: string;
  readonly status: number;
}

function fakeSignal() {
  const sent: Sent[] = [];
  const state = { status: 204, sent };
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === "https://slack.com/api/oauth.v2.access") {
      return Response.json({
        ok: true,
        token_type: "bot",
        access_token: "xoxb-outbox",
        bot_user_id: "U3",
        app_id: SLACK_APP,
        team: { id: "T3", name: "Outbox team" },
      });
    }
    if (url === "https://discord.com/api/v10/oauth2/token") {
      return Response.json({
        access_token: "discord-outbox",
        guild: { id: "100000000000000004", name: "Outbox guild" },
      });
    }
    if (url !== SIGNAL_URL) return new Response(null, { status: 204 });
    const body = String(init?.body);
    state.sent.push({ body, status: state.status });
    return new Response(null, { status: state.status });
  };
  return { state, fetch };
}

type Signal = ReturnType<typeof fakeSignal>;

function delivered(signal: Signal): string[] {
  return signal.state.sent.filter((entry) => entry.status < 300).map((entry) => entry.body);
}

function normalized(bodies: readonly string[]): string[] {
  return bodies.map((body) => body.replace(UUID, "<uuid>")).sort();
}

let databaseCount = 0;

interface Pair {
  readonly main: DatabaseSync;
  readonly host: DatabaseSync | null;
  readonly signal: Signal;
  readonly clock: { now: number };
  readonly bindings: {
    readonly DB: D1Database;
    readonly REMOTE_AUTH_WEBHOOK_URL: string;
    readonly REMOTE_AUTH_WEBHOOK_SECRET: string;
  };
  plane(options?: { drop?: boolean; batchPath?: boolean }): RemoteControlPlane;
  hostOutbox(): D1Database | null;
}

type Layout = "one" | "attached" | "separate";

function splitDatabases(): { main: DatabaseSync; host: DatabaseSync } {
  databaseCount += 1;
  const hostPath = join(DATABASES, `host-${databaseCount}.sqlite`);
  const mainPath = join(DATABASES, `main-${databaseCount}.sqlite`);
  const host = new DatabaseSync(hostPath);
  migrate(host, HOST_MIGRATIONS);
  const main = new DatabaseSync(mainPath);
  migrate(main, MAIN_MIGRATIONS);
  const hostTables = new Set(
    decodeNames(rows(host, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")).map(
      (row) => row.name,
    ),
  );
  const crossTriggers = decodeTriggers(
    rows(main, "SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger' AND sql IS NOT NULL"),
  ).filter(
    (row) =>
      !hostTables.has(row.tbl_name) && [...hostTables].some((table) => new RegExp(`\\b${table}\\b`, "u").test(row.sql)),
  );
  main.exec("PRAGMA foreign_keys = OFF");
  for (const trigger of crossTriggers) main.exec(`DROP TRIGGER ${trigger.name}`);
  const mainTables = decodeNames(
    rows(main, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"),
  ).map((row) => row.name);
  for (const table of mainTables) if (hostTables.has(table)) main.exec(`DROP TABLE ${table}`);
  main.prepare("ATTACH DATABASE ? AS hosts").run(hostPath);
  for (const trigger of crossTriggers) {
    main.exec(trigger.sql.replace(/^CREATE TRIGGER/u, "CREATE TEMP TRIGGER"));
  }
  main.exec("PRAGMA foreign_keys = ON");
  return { main, host };
}

function separateDatabases(): { main: DatabaseSync; host: DatabaseSync } {
  const host = new DatabaseSync(":memory:");
  migrate(host, HOST_MIGRATIONS);
  const main = new DatabaseSync(":memory:");
  main.exec("PRAGMA foreign_keys = ON");
  migrate(main, MAIN_MIGRATIONS);
  return { main, host };
}

function oneDatabase(): { main: DatabaseSync; host: null } {
  const main = new DatabaseSync(":memory:");
  main.exec("PRAGMA foreign_keys = ON");
  migrate(main, MAIN_MIGRATIONS);
  return { main, host: null };
}

function pair(layout: Layout): Pair {
  const databases =
    layout === "attached" ? splitDatabases() : layout === "separate" ? separateDatabases() : oneDatabase();
  const { main, host } = databases;
  for (const entry of [OWNER, MEMBER, JOINER, NEW_OWNER]) {
    main
      .prepare("INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)")
      .run(entry.id, `email:${entry.email}`, entry.email, entry.name);
  }
  const signal = fakeSignal();
  const clock = { now: NOW };
  const mainD1 = sqliteD1(main);
  const hostD1 = host ? sqliteD1(host) : null;
  const apps = sqliteD1(new DatabaseSync(":memory:"));
  const bindings = { DB: mainD1, REMOTE_AUTH_WEBHOOK_URL: SIGNAL_URL, REMOTE_AUTH_WEBHOOK_SECRET: SECRET };
  return {
    main,
    host,
    signal,
    clock,
    bindings,
    hostOutbox: () => hostD1,
    plane: (options = {}) =>
      new RemoteControlPlane(
        {
          ...bindings,
          ...TICKET_BINDINGS,
          TELEGRAM_BOT_ID: BOT_ID,
          TELEGRAM_BOT_USERNAME: "openbot_outbox_e2e_bot",
          APPS_DB: apps,
          APPS_D1_MODE: "shadow",
        },
        {
          now: () => clock.now,
          fetch: signal.fetch,
          ...(options.drop ? { schedule: () => undefined } : {}),
          ...(hostD1 && !options.batchPath ? { hostTruthDatabase: hostD1 } : {}),
        },
      ),
  };
}

async function run<A, E>(operation: Effect.Effect<A, E>): Promise<A> {
  const exit = await Effect.runPromiseExit(operation);
  if (Exit.isSuccess(exit)) return exit.value;
  throw new Error(`Operation failed: ${JSON.stringify(exit.cause)}`);
}

function mainEvents(target: Pair): number {
  return count(target.main, "SELECT COUNT(*) AS count FROM main.remote_auth_events");
}

function hostEvents(target: Pair, sql = "SELECT COUNT(*) AS count FROM host_auth_events"): number {
  return target.host ? count(target.host, sql) : 0;
}

function membershipId(target: Pair, hostId: string, userId: string): string {
  return String(
    target.main
      .prepare("SELECT membership_id FROM remote_memberships WHERE host_id = ? AND user_id = ?")
      .get(hostId, userId)?.membership_id,
  );
}

function pendingTransferId(target: Pair, hostId: string): string {
  return String(
    target.main
      .prepare("SELECT transfer_id FROM remote_owner_transfers WHERE host_id = ? AND status = 'pending'")
      .get(hostId)?.transfer_id,
  );
}

function openSessionId(target: Pair, userId: string): string {
  return String(
    target.main
      .prepare("SELECT session_id FROM remote_sessions WHERE user_id = ? AND ended_at IS NULL ORDER BY started_at DESC")
      .get(userId)?.session_id,
  );
}

async function seedAuthSession(target: Pair, userId: string, token: string) {
  target.main
    .prepare(
      `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(`auth-${userId}-${token}`, userId, await hash(token), NOW + 86_400_000, NOW - 1_000, NOW - 1_000);
  return hash(token);
}

type Coverage = "events" | "silent" | "uncovered";

interface StepResult {
  readonly name: string;
  readonly coverage: Coverage;
  readonly payloads: string[];
  readonly mainEventsAdded: number;
  readonly hostEventsAdded: number;
}

async function scenario(split: boolean) {
  const target = pair(split ? "attached" : "one");
  const plane = target.plane();
  const steps: StepResult[] = [];
  const step = async (name: string, coverage: Coverage, action: () => Promise<unknown>) => {
    const sentBefore = target.signal.state.sent.length;
    const mainBefore = mainEvents(target);
    const hostBefore = hostEvents(target);
    target.clock.now += 1_000;
    await action();
    steps.push({
      name,
      coverage,
      payloads: normalized(
        target.signal.state.sent
          .slice(sentBefore)
          .filter((entry) => entry.status < 300)
          .map((entry) => entry.body),
      ),
      mainEventsAdded: mainEvents(target) - mainBefore,
      hostEventsAdded: hostEvents(target) - hostBefore,
    });
  };
  let machineToken = "";
  let secondToken = "";
  await step("registerHost", "events", async () => {
    const registered = await run(
      plane.registerHost(OWNER, { hostId: HOST, name: "Studio", ownerMembershipId: "membership-owner" }),
    );
    machineToken = registered.machineToken ?? "";
  });
  await step("registerHost (second host)", "events", async () => {
    const registered = await run(
      plane.registerHost(OWNER, { hostId: SECOND_HOST, name: "Spare", ownerMembershipId: "membership-owner-2" }),
    );
    secondToken = registered.machineToken ?? "";
  });
  let inviteToken = "";
  await step("createInvite", "uncovered", async () => {
    inviteToken = (await run(plane.createInvite(OWNER, { hostId: HOST, role: "member" }))).token;
  });
  await step("acceptInvite", "events", () => run(plane.acceptInvite(MEMBER, inviteToken)));
  await step("changeMembership", "events", () =>
    run(
      plane.changeMembership(OWNER.id, {
        hostId: HOST,
        membershipId: membershipId(target, HOST, MEMBER.id),
        role: "admin",
      }),
    ),
  );
  await step("joinByCompanySignIn", "events", () =>
    run(plane.joinByCompanySignIn(HOST, JOINER.id, { restore: false })),
  );
  const memberAuth = await seedAuthSession(target, MEMBER.id, "member-desktop");
  await step("startSession", "uncovered", () => run(plane.startSession(MEMBER.id, HOST, memberAuth)));
  await step("endSession", "events", () =>
    run(plane.endSession(MEMBER.id, openSessionId(target, MEMBER.id), memberAuth)),
  );
  await step("startSession (again)", "uncovered", () => run(plane.startSession(MEMBER.id, HOST, memberAuth)));
  await step("endUserSessions", "events", () => run(plane.endUserSessions(MEMBER.id)));
  const routeTime = target.clock.now - 500;
  target.main.exec(`
    INSERT INTO webhook_routes(route_id, host_id, account_id, connected_at) VALUES ('route-1', '${HOST}', '${OWNER.id}', ${routeTime});
    INSERT INTO slack_workspace_routes(team_id, host_id, account_id, app_id, bot_user_id, connected_at)
      VALUES ('T1', '${HOST}', '${OWNER.id}', '${SLACK_APP}', 'U1', ${routeTime});
    INSERT INTO slack_workspace_routes(team_id, host_id, account_id, app_id, bot_user_id, connected_at)
      VALUES ('T2', '${HOST}', '${OWNER.id}', '${SLACK_APP}', 'U2', ${routeTime});
    INSERT INTO discord_guild_routes(guild_id, host_id, account_id, connected_at) VALUES ('100000000000000001', '${HOST}', '${OWNER.id}', ${routeTime});
    INSERT INTO discord_guild_routes(guild_id, host_id, account_id, connected_at) VALUES ('100000000000000002', '${HOST}', '${OWNER.id}', ${routeTime});
    INSERT INTO discord_guild_routes(guild_id, host_id, account_id, connected_at) VALUES ('100000000000000003', '${HOST}', '${OWNER.id}', ${routeTime});
  `);
  await step("disconnectWebhookRoute", "events", () =>
    run(plane.disconnectWebhookRoute(HOST, machineToken, "route-1")),
  );
  await step("disconnectSlackWorkspace", "events", () => run(plane.disconnectSlackWorkspace(HOST, machineToken, "T1")));
  await step("removeSlackWorkspace", "events", () =>
    run(plane.removeSlackWorkspace({ appId: SLACK_APP, teamId: "T2", removedAt: target.clock.now })),
  );
  await step("disconnectDiscordGuild", "events", () =>
    run(plane.disconnectDiscordGuild(HOST, machineToken, "100000000000000001")),
  );
  await step("removeDiscordGuild", "events", () => run(plane.removeDiscordGuild("100000000000000002")));
  await step("reconcileDiscordGuilds", "events", () =>
    run(plane.reconcileDiscordGuilds({ guilds: [], before: target.clock.now })),
  );
  const services = {
    SLACK_CLIENT_ID: "slack-client",
    SLACK_CLIENT_SECRET: "slack-secret",
    SLACK_STATE_SECRET: "s".repeat(32),
    DISCORD_CLIENT_ID: "discord-client",
    DISCORD_CLIENT_SECRET: "discord-secret",
    DISCORD_STATE_SECRET: "d".repeat(32),
  };
  const hostOutbox = target.hostOutbox();
  const serviceOptions = {
    fetch: target.signal.fetch,
    now: () => target.clock.now,
    flushAuthEvents: () =>
      deliverPendingRemoteAuthEvents(target.bindings, target.clock.now, target.signal.fetch, hostOutbox),
    ...(hostOutbox ? { hostTruth: hostOutbox } : {}),
  };
  const grantKey = encodeBase64Url(new Uint8Array(await crypto.subtle.exportKey("raw", hostGrantKeys.publicKey)));
  const grantRequest = {
    hostId: HOST,
    hostNonce: "outbox-nonce-0001",
    hostPublicKey: grantKey,
    redirectUri: "https://openbot.test/callback",
  };
  await step("SlackAppService.complete", "events", async () => {
    const slack = new SlackAppService({ ...target.bindings, ...services }, serviceOptions);
    const state = new URL(await run(slack.authorizeUrl(OWNER, grantRequest))).searchParams.get("state") ?? "";
    await run(slack.complete({ code: "slack-code", state, redirectUri: grantRequest.redirectUri }));
  });
  await step("DiscordAppService.complete", "events", async () => {
    const discord = new DiscordAppService({ ...target.bindings, ...services }, serviceOptions);
    const state = new URL(await run(discord.authorizeUrl(OWNER, grantRequest))).searchParams.get("state") ?? "";
    await run(discord.complete({ code: "discord-code", state, redirectUri: grantRequest.redirectUri }));
  });
  await step("linkTelegramChat", "events", async () => {
    const { code } = await run(plane.issueTelegramLinkCode(HOST, machineToken));
    await run(plane.linkTelegramChat({ botId: BOT_ID, chatId: "880101", code }));
  });
  await step("disconnectTelegramChat", "events", () => run(plane.disconnectTelegramChat(HOST, machineToken, "880101")));
  await step("createOwnerTransfer", "events", () =>
    run(plane.createOwnerTransfer(OWNER, { hostId: HOST, email: NEW_OWNER.email })),
  );
  await step("declineOwnerTransfer", "events", () =>
    run(plane.declineOwnerTransfer(NEW_OWNER, pendingTransferId(target, HOST))),
  );
  await step("createOwnerTransfer (again)", "events", () =>
    run(plane.createOwnerTransfer(OWNER, { hostId: HOST, email: NEW_OWNER.email })),
  );
  await step("cancelOwnerTransfer", "events", () => run(plane.cancelOwnerTransfer(OWNER, HOST)));
  await step("createOwnerTransfer (email without an account)", "silent", () =>
    run(plane.createOwnerTransfer(OWNER, { hostId: HOST, email: "nobody@example.test" })),
  );
  await step("cancelOwnerTransfer (email without an account)", "silent", () =>
    run(plane.cancelOwnerTransfer(OWNER, HOST)),
  );
  await step("createOwnerTransfer (to accept)", "events", () =>
    run(plane.createOwnerTransfer(OWNER, { hostId: HOST, email: NEW_OWNER.email })),
  );
  await step("acceptOwnerTransfer", "events", () =>
    run(plane.acceptOwnerTransfer(NEW_OWNER, pendingTransferId(target, HOST))),
  );
  await step("revokeHostCredential", "events", () =>
    run(plane.revokeHostCredential(OWNER, { hostId: SECOND_HOST, machineToken: secondToken })),
  );
  await step("deleteHost", "events", () => run(plane.deleteHost(NEW_OWNER.id, HOST)));
  target.clock.now += 3_600_000;
  const lateBefore = target.signal.state.sent.length;
  await run(
    deliverPendingRemoteAuthEvents(target.bindings, target.clock.now, target.signal.fetch, target.hostOutbox()),
  );
  const late = normalized(
    target.signal.state.sent
      .slice(lateBefore)
      .filter((entry) => entry.status < 300)
      .map((entry) => entry.body),
  );
  const apps = rows(
    target.main,
    "SELECT kind, host_id, from_user_id, to_user_id FROM apps_host_changes ORDER BY created_at, kind",
  );
  const pendingHostApps = target.host ? count(target.host, "SELECT COUNT(*) AS count FROM host_apps_changes") : 0;
  const undelivered =
    count(
      target.main,
      "SELECT COUNT(*) AS count FROM main.remote_auth_events WHERE next_attempt_at <> ?",
      REMOTE_AUTH_EVENT_DELIVERED,
    ) +
    hostEvents(
      target,
      `SELECT COUNT(*) AS count FROM host_auth_events WHERE next_attempt_at <> ${REMOTE_AUTH_EVENT_DELIVERED}`,
    );
  return { steps, late, apps, pendingHostApps, undelivered, all: normalized(delivered(target.signal)) };
}

async function sameEventsAsBatchPath() {
  const batch = await scenario(false);
  const split = await scenario(true);
  const stepNames = batch.steps.map((entry) => entry.name);
  const differences = batch.steps.flatMap((entry, index) => {
    const other = split.steps[index];
    return other && same(entry.payloads, other.payloads)
      ? []
      : [{ step: entry.name, batch: entry.payloads, split: other?.payloads }];
  });
  check(
    "each covered function delivers the same events to Signal with the host outbox as with the batch path",
    differences.length === 0 &&
      same(
        stepNames,
        split.steps.map((entry) => entry.name),
      ) &&
      same(batch.all, split.all),
    {
      differences,
      batchCount: batch.all.length,
      splitCount: split.all.length,
      steps: split.steps.map((entry) => ({
        step: entry.name,
        events: entry.payloads.length,
        hostRows: entry.hostEventsAdded,
      })),
    },
  );
  const silent = batch.steps
    .filter(
      (entry) => (entry.coverage === "events") === (entry.payloads.length === 0) && entry.coverage !== "uncovered",
    )
    .map((entry) => entry.name);
  check(
    "each covered step delivers at least one event, so the comparison is not empty; a transfer to an email without an account delivers none on both paths",
    silent.length === 0,
    { silent },
  );
  const onMain = split.steps
    .filter((entry) => entry.coverage !== "uncovered" && entry.mainEventsAdded > 0)
    .map((entry) => ({ step: entry.name, added: entry.mainEventsAdded }));
  const onHost = split.steps
    .filter((entry) => entry.coverage === "events" && entry.hostEventsAdded === 0)
    .map((entry) => entry.name);
  check(
    "with the host outbox, the covered functions write their events to host_auth_events and none to remote_auth_events",
    onMain.length === 0 && onHost.length === 0,
    { onMain, withoutHostEvents: onHost },
  );
  check(
    "after the last drain no event waits in either outbox, and the late drain sends nothing again",
    batch.undelivered === 0 && split.undelivered === 0 && batch.late.length === 0 && split.late.length === 0,
    { batch: batch.undelivered, split: split.undelivered, batchLate: batch.late, splitLate: split.late },
  );
  check(
    "the owner change and deleteHost move the same apps changes to the main D1, and host_apps_changes is empty after the move",
    batch.apps.length > 0 && same(batch.apps, split.apps) && split.pendingHostApps === 0,
    { batch: batch.apps, split: split.apps, pendingHostApps: split.pendingHostApps },
  );
}

async function registeredPair(options: { drop?: boolean } = {}) {
  const target = pair("attached");
  const plane = target.plane(options);
  const registered = await run(
    target.plane().registerHost(OWNER, { hostId: HOST, name: "Studio", ownerMembershipId: "membership-owner" }),
  );
  const invite = await run(plane.createInvite(OWNER, { hostId: HOST, role: "member" }));
  await run(target.plane().acceptInvite(MEMBER, invite.token));
  target.clock.now += 1_000;
  return { target, plane, machineToken: registered.machineToken ?? "" };
}

function memberRole(target: Pair): string {
  return String(
    target.main.prepare("SELECT role FROM remote_memberships WHERE host_id = ? AND user_id = ?").get(HOST, MEMBER.id)
      ?.role,
  );
}

async function failedHostBatch() {
  const { target, plane } = await registeredPair();
  const host = target.host;
  if (!host) throw new Error("The split pair has no host database.");
  const before = {
    role: memberRole(target),
    host: hostEvents(target),
    main: mainEvents(target),
    sent: target.signal.state.sent.length,
  };
  const restoreEvents = failOn(host, "host_auth_events", "INSERT");
  const eventFailed = await Effect.runPromiseExit(
    plane.changeMembership(OWNER.id, {
      hostId: HOST,
      membershipId: membershipId(target, HOST, MEMBER.id),
      role: "admin",
    }),
  );
  const afterEventFailure = {
    role: memberRole(target),
    host: hostEvents(target),
    main: mainEvents(target),
    sent: target.signal.state.sent.length,
  };
  restoreEvents();
  const restoreRows = failOn(host, "remote_memberships", "UPDATE");
  const rowFailed = await Effect.runPromiseExit(
    plane.changeMembership(OWNER.id, {
      hostId: HOST,
      membershipId: membershipId(target, HOST, MEMBER.id),
      role: "admin",
    }),
  );
  const afterRowFailure = {
    role: memberRole(target),
    host: hostEvents(target),
    main: mainEvents(target),
    sent: target.signal.state.sent.length,
  };
  restoreRows();
  check(
    "when the event insert of the host batch fails, the membership row does not change and no event is written or sent",
    Exit.isFailure(eventFailed) && same(before, afterEventFailure),
    { before, afterEventFailure },
  );
  check(
    "when the row write of the host batch fails, no event is written to either outbox and none is sent",
    Exit.isFailure(rowFailed) && same(before, afterRowFailure),
    { before, afterRowFailure },
  );
}

async function stopBeforeDrain() {
  const { target, plane } = await registeredPair({ drop: true });
  const sentBefore = target.signal.state.sent.length;
  await run(
    plane.changeMembership(OWNER.id, {
      hostId: HOST,
      membershipId: membershipId(target, HOST, MEMBER.id),
      role: "admin",
    }),
  );
  const waiting = hostEvents(
    target,
    `SELECT COUNT(*) AS count FROM host_auth_events WHERE next_attempt_at <> ${REMOTE_AUTH_EVENT_DELIVERED}`,
  );
  const sentAtStop = target.signal.state.sent.length - sentBefore;
  target.clock.now += 3 * 60_000;
  await run(
    deliverPendingRemoteAuthEvents(target.bindings, target.clock.now, target.signal.fetch, target.hostOutbox()),
  );
  const sent = delivered(target.signal).slice(sentBefore);
  const left = hostEvents(
    target,
    `SELECT COUNT(*) AS count FROM host_auth_events WHERE next_attempt_at <> ${REMOTE_AUTH_EVENT_DELIVERED}`,
  );
  check(
    "a request that stops before its drain leaves the event in host_auth_events, and the next drain delivers it",
    waiting > 0 && sentAtStop === 0 && sent.length === waiting && left === 0,
    { waiting, sentAtStop, sent, left },
  );
}

async function oncePerEventAcrossRetries() {
  const { target, plane } = await registeredPair();
  const sentBefore = target.signal.state.sent.length;
  target.signal.state.status = 503;
  await run(
    plane.changeMembership(OWNER.id, {
      hostId: HOST,
      membershipId: membershipId(target, HOST, MEMBER.id),
      role: "admin",
    }),
  );
  const failedTries = target.signal.state.sent.length - sentBefore;
  const retry = decodeRetries(
    rows(
      target.host ?? target.main,
      `SELECT attempts, next_attempt_at FROM host_auth_events WHERE next_attempt_at <> ${REMOTE_AUTH_EVENT_DELIVERED}`,
    ),
  );
  target.signal.state.status = 204;
  const early = target.clock.now + 30_000;
  await run(deliverPendingRemoteAuthEvents(target.bindings, early, target.signal.fetch, target.hostOutbox()));
  const afterEarly = target.signal.state.sent.length - sentBefore;
  for (const offset of [61_000, 120_000, 3_600_000]) {
    await run(
      deliverPendingRemoteAuthEvents(
        target.bindings,
        target.clock.now + offset,
        target.signal.fetch,
        target.hostOutbox(),
      ),
    );
  }
  const successes = delivered(target.signal).slice(0);
  const counts = new Map<string, number>();
  for (const body of target.signal.state.sent.slice(sentBefore).filter((entry) => entry.status < 300)) {
    counts.set(body.body, (counts.get(body.body) ?? 0) + 1);
  }
  check(
    "a failed send keeps the host event with one attempt and the first backoff, and a drain before the backoff sends nothing",
    failedTries > 0 &&
      retry.length === failedTries &&
      retry.every((row) => row.attempts === 1 && row.next_attempt_at === target.clock.now + 60_000) &&
      afterEarly === failedTries,
    { failedTries, retry, afterEarly },
  );
  check(
    "across the retries and later drains, Signal accepts each host event exactly once",
    counts.size === failedTries && [...counts.values()].every((value) => value === 1),
    { accepted: [...counts], all: successes.length },
  );
}

async function bothDrainsDuringSwitch() {
  const { target } = await registeredPair();
  const oldPlane = target.plane({ drop: true, batchPath: true });
  const newPlane = target.plane({ drop: true });
  const sentBefore = target.signal.state.sent.length;
  await run(oldPlane.removeDiscordGuild("100000000000000009"));
  target.main.exec(
    `INSERT INTO discord_guild_routes(guild_id, host_id, account_id, connected_at) VALUES ('100000000000000010', '${HOST}', '${OWNER.id}', 1)`,
  );
  target.main.exec(
    `INSERT INTO discord_guild_routes(guild_id, host_id, account_id, connected_at) VALUES ('100000000000000011', '${HOST}', '${OWNER.id}', 1)`,
  );
  await run(oldPlane.removeDiscordGuild("100000000000000010"));
  await run(newPlane.removeDiscordGuild("100000000000000011"));
  const waitingMain = count(
    target.main,
    "SELECT COUNT(*) AS count FROM main.remote_auth_events WHERE next_attempt_at <> ?",
    REMOTE_AUTH_EVENT_DELIVERED,
  );
  const waitingHost = hostEvents(
    target,
    `SELECT COUNT(*) AS count FROM host_auth_events WHERE next_attempt_at <> ${REMOTE_AUTH_EVENT_DELIVERED}`,
  );
  target.clock.now += 3 * 60_000;
  await Promise.all([
    Effect.runPromise(deliverPendingRemoteAuthEvents(target.bindings, target.clock.now, target.signal.fetch)),
    Effect.runPromise(
      deliverPendingRemoteAuthEvents(target.bindings, target.clock.now, target.signal.fetch, target.hostOutbox()),
    ),
    Effect.runPromise(
      deliverPendingRemoteAuthEvents(target.bindings, target.clock.now, target.signal.fetch, target.hostOutbox()),
    ),
  ]);
  const sent = target.signal.state.sent
    .slice(sentBefore)
    .filter((entry) => entry.status < 300)
    .map((entry) => entry.body);
  const guilds = sent.map((body) => String(JSON.parse(body).guildId)).sort();
  check(
    "during the switch, an old Worker drain and two new drains deliver the events of both outboxes, each one once",
    waitingMain === 1 && waitingHost === 1 && same(guilds, ["100000000000000010", "100000000000000011"]),
    { waitingMain, waitingHost, guilds },
  );
  const merged = await run(newPlane.authEventsAfter({ attemptedAt: 0, eventId: "" }, 100));
  const mainOnly = await run(oldPlane.authEventsAfter({ attemptedAt: 0, eventId: "" }, 100));
  const mergedGuilds = merged.events
    .map((event) => JSON.parse(event.payload))
    .filter((payload) => payload.type === "discord-route-revoked")
    .map((payload) => String(payload.guildId))
    .sort();
  const order = merged.events.map((event) => [event.attemptedAt, event.eventId]);
  const sorted = [...order].sort((left, right) =>
    left[0] === right[0] ? String(left[1]).localeCompare(String(right[1])) : Number(left[0]) - Number(right[0]),
  );
  check(
    "the catch-up page reads both outboxes in attempted order with the host outbox, and only the main outbox without it",
    same(mergedGuilds, ["100000000000000010", "100000000000000011"]) &&
      same(order, sorted) &&
      mainOnly.events.every((event) => JSON.parse(event.payload).guildId !== "100000000000000011"),
    { mergedGuilds, order, mainOnly: mainOnly.events.length },
  );
}

function requireHost(target: Pair): DatabaseSync {
  if (!target.host) throw new Error("The pair has no host database.");
  return target.host;
}

function requireHostD1(target: Pair): D1Database {
  const outbox = target.hostOutbox();
  if (!outbox) throw new Error("The pair has no host database.");
  return outbox;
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

function copyTruthToMain(target: Pair) {
  copyHostRows(requireHost(target), target.main);
}

function mainHostRows(target: Pair): string {
  return JSON.stringify(HOST_D1_TABLES.map(({ name }) => rows(target.main, `SELECT * FROM ${name} ORDER BY rowid`)));
}

function seedSite(target: Pair, ownerId: string) {
  target.main.exec(`
    INSERT INTO hosted_sites(id, user_id, hostname, title, description, framework, status, created_at, updated_at, server_id)
      VALUES ('site-1', '${ownerId}', 'site-1.example.test', 'Site', 'Site', 'vanilla', 'active', 1, 1, '${HOST}');
    INSERT INTO server_site_limits(server_id, owner_user_id, site_limit, created_at, updated_at)
      VALUES ('${HOST}', '${ownerId}', 5, 1, 1);
    CREATE TEMP TABLE site_moves(from_user_id TEXT NOT NULL, to_user_id TEXT NOT NULL);
    CREATE TEMP TRIGGER log_site_moves AFTER UPDATE OF user_id ON hosted_sites
      WHEN old.user_id <> new.user_id
      BEGIN INSERT INTO site_moves(from_user_id, to_user_id) VALUES (old.user_id, new.user_id); END;
  `);
}

function siteState(target: Pair) {
  return {
    site: rows(target.main, "SELECT user_id, server_id FROM hosted_sites WHERE id = 'site-1'"),
    limit: rows(target.main, `SELECT owner_user_id FROM server_site_limits WHERE server_id = '${HOST}'`),
    moves: rows(target.main, "SELECT from_user_id, to_user_id FROM temp.site_moves ORDER BY rowid"),
  };
}

function drain(target: Pair) {
  return run(
    deliverPendingRemoteAuthEvents(target.bindings, target.clock.now, target.signal.fetch, target.hostOutbox()),
  );
}

function applyApps(target: Pair, withTruth = true) {
  return run(applyAppsHostChanges({ DB: target.bindings.DB }, withTruth ? requireHostD1(target) : null));
}

async function separateRegistered() {
  const target = pair("separate");
  const plane = target.plane();
  await run(
    target
      .plane({ batchPath: true })
      .registerHost(OWNER, { hostId: HOST, name: "Studio", ownerMembershipId: "membership-owner" }),
  );
  await drain(target);
  copyHostRows(target.main, requireHost(target));
  seedSite(target, OWNER.id);
  target.clock.now += 1_000;
  return { target, plane };
}

async function transferOwner(target: Pair, plane: RemoteControlPlane, from: AuthUser, to: AuthUser) {
  await run(plane.createOwnerTransfer(from, { hostId: HOST, email: to.email }));
  copyTruthToMain(target);
  target.clock.now += 1_000;
  await run(plane.acceptOwnerTransfer(to, pendingTransferId(target, HOST)));
  copyTruthToMain(target);
  target.clock.now += 1_000;
}

async function separateOwnerChangeAndRemoval() {
  const { target, plane } = await separateRegistered();
  const host = requireHost(target);
  const mainBefore = mainHostRows(target);
  const mainEventsBefore = mainEvents(target);
  await run(plane.createOwnerTransfer(OWNER, { hostId: HOST, email: NEW_OWNER.email }));
  const transferId = String(
    host.prepare("SELECT transfer_id FROM remote_owner_transfers WHERE status = 'pending'").get()?.transfer_id,
  );
  const createWroteOnlyHost = mainHostRows(target) === mainBefore;
  copyTruthToMain(target);
  target.clock.now += 1_000;
  const beforeAccept = mainHostRows(target);
  await run(plane.acceptOwnerTransfer(NEW_OWNER, transferId));
  const acceptWroteOnlyHost = mainHostRows(target) === beforeAccept;
  const truthOwner = host.prepare("SELECT owner_user_id FROM remote_hosts WHERE host_id = ?").get(HOST)?.owner_user_id;
  copyTruthToMain(target);
  target.clock.now += 1_000;
  await drain(target);
  const movedTransfer = rows(target.main, "SELECT kind, from_user_id, to_user_id FROM apps_host_changes");
  const transferApplied = await applyApps(target);
  const afterTransfer = siteState(target);
  const beforeDelete = mainHostRows(target);
  await run(plane.deleteHost(NEW_OWNER.id, HOST));
  const deleteWroteOnlyHost = mainHostRows(target) === beforeDelete;
  const truthHostLeft = count(host, "SELECT COUNT(*) AS count FROM remote_hosts WHERE host_id = ?", HOST);
  const staleMainRegistered = count(
    target.main,
    "SELECT COUNT(*) AS count FROM remote_hosts WHERE host_id = ? AND owner_user_id = ? AND machine_token_hash IS NOT NULL",
    HOST,
    NEW_OWNER.id,
  );
  target.clock.now += 1_000;
  await drain(target);
  const movedRemove = rows(target.main, "SELECT kind, from_user_id, to_user_id FROM apps_host_changes");
  const removeApplied = await applyApps(target);
  const final = siteState(target);
  const mainEventsAdded = mainEvents(target) - mainEventsBefore;
  const undelivered = count(
    host,
    "SELECT COUNT(*) AS count FROM host_auth_events WHERE next_attempt_at <> ?",
    REMOTE_AUTH_EVENT_DELIVERED,
  );
  const sentTypes = [...new Set(delivered(target.signal).map((body) => String(JSON.parse(body).type)))].sort();
  check(
    "with two separate databases, the owner transfer and deleteHost write the host rows only on HOST_DB and their events only to host_auth_events",
    createWroteOnlyHost &&
      acceptWroteOnlyHost &&
      deleteWroteOnlyHost &&
      truthOwner === NEW_OWNER.id &&
      truthHostLeft === 0 &&
      mainEventsAdded === 0 &&
      undelivered === 0 &&
      sentTypes.includes("remote-auth-changed") &&
      sentTypes.includes("account-servers-changed"),
    {
      createWroteOnlyHost,
      acceptWroteOnlyHost,
      deleteWroteOnlyHost,
      truthOwner,
      truthHostLeft,
      mainEventsAdded,
      undelivered,
      sentTypes,
    },
  );
  check(
    "with two separate databases, the drain moves each apps change to the main D1 and the truth-checked consumer applies it; the removal applies although the main copy still shows the host registered",
    same(movedTransfer, [{ kind: "transfer", from_user_id: OWNER.id, to_user_id: NEW_OWNER.id }]) &&
      transferApplied.applied === 1 &&
      same(afterTransfer.site, [{ user_id: NEW_OWNER.id, server_id: HOST }]) &&
      same(afterTransfer.limit, [{ owner_user_id: NEW_OWNER.id }]) &&
      same(movedRemove, [{ kind: "remove", from_user_id: NEW_OWNER.id, to_user_id: null }]) &&
      staleMainRegistered === 1 &&
      removeApplied.applied === 1 &&
      same(final.site, [{ user_id: NEW_OWNER.id, server_id: null }]) &&
      same(final.moves, [{ from_user_id: OWNER.id, to_user_id: NEW_OWNER.id }]) &&
      count(target.main, "SELECT COUNT(*) AS count FROM apps_host_changes") === 0 &&
      count(host, "SELECT COUNT(*) AS count FROM host_apps_changes") === 0,
    { movedTransfer, transferApplied, afterTransfer, movedRemove, staleMainRegistered, removeApplied, final },
  );
}

interface StoredAppsChange {
  readonly change_id: string;
  readonly kind: string;
  readonly host_id: string;
  readonly from_user_id: string | null;
  readonly to_user_id: string | null;
  readonly created_at: number;
}

const decodeStoredChanges = Schema.decodeUnknownSync(
  Schema.Array(
    Schema.Struct({
      change_id: Schema.String,
      kind: Schema.String,
      host_id: Schema.String,
      from_user_id: Schema.NullOr(Schema.String),
      to_user_id: Schema.NullOr(Schema.String),
      created_at: Schema.Number,
    }),
  ),
);

function storedAppsChanges(database: DatabaseSync, table: "host_apps_changes" | "apps_host_changes") {
  return decodeStoredChanges(
    rows(database, `SELECT change_id, kind, host_id, from_user_id, to_user_id, created_at FROM ${table}`),
  );
}

function waitingAppsChanges(target: Pair): readonly StoredAppsChange[] {
  return storedAppsChanges(requireHost(target), "host_apps_changes");
}

function leaveAgain(target: Pair, change: StoredAppsChange) {
  requireHost(target)
    .prepare(
      `INSERT INTO host_apps_changes(change_id, kind, host_id, from_user_id, to_user_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(change.change_id, change.kind, change.host_id, change.from_user_id, change.to_user_id, change.created_at);
}

async function appsMoveRepeats() {
  const { target, plane } = await separateRegistered();
  await transferOwner(target, target.plane({ drop: true }), OWNER, NEW_OWNER);
  const [first] = waitingAppsChanges(target);
  if (!first) throw new Error("The owner change left no host change.");
  await drain(target);
  leaveAgain(target, first);
  await drain(target);
  check(
    "two moves of a host change before the consumer runs keep one entry on main",
    storedAppsChanges(target.main, "apps_host_changes").length === 1 && waitingAppsChanges(target).length === 0,
  );
  const firstApplied = await applyApps(target);
  leaveAgain(target, first);
  await drain(target);
  const repeatMoved = count(target.main, "SELECT COUNT(*) AS count FROM apps_host_changes");
  const repeatApplied = await applyApps(target);
  const afterRepeat = siteState(target);
  check(
    "a host apps change that a stopped drain moves again after the consumer used it changes no site",
    firstApplied.applied === 1 &&
      repeatMoved === 1 &&
      repeatApplied.applied === 1 &&
      same(afterRepeat.site, [{ user_id: NEW_OWNER.id, server_id: HOST }]) &&
      same(afterRepeat.moves, [{ from_user_id: OWNER.id, to_user_id: NEW_OWNER.id }]) &&
      count(target.main, "SELECT COUNT(*) AS count FROM apps_host_changes") === 0 &&
      waitingAppsChanges(target).length === 0,
    { firstApplied, repeatMoved, repeatApplied, afterRepeat },
  );
  await transferOwner(target, plane, NEW_OWNER, OWNER);
  await drain(target);
  const backApplied = await applyApps(target);
  leaveAgain(target, first);
  await drain(target);
  const staleApplied = await applyApps(target);
  const afterStale = siteState(target);
  check(
    "after A->B and B->A, an old A->B change that a stopped drain moves again keeps the sites and the site limit with the truth owner A, and each transfer moves the sites once",
    backApplied.applied === 1 &&
      staleApplied.applied === 1 &&
      same(afterStale.site, [{ user_id: OWNER.id, server_id: HOST }]) &&
      same(afterStale.limit, [{ owner_user_id: OWNER.id }]) &&
      same(afterStale.moves, [
        { from_user_id: OWNER.id, to_user_id: NEW_OWNER.id },
        { from_user_id: NEW_OWNER.id, to_user_id: OWNER.id },
      ]),
    { backApplied, staleApplied, afterStale },
  );
  leaveAgain(target, first);
  await drain(target);
  const onMain = await applyApps(target, false);
  const afterRollback = siteState(target);
  check(
    "a change that moved before rollback still checks the current owner on main when the consumer runs after rollback",
    onMain.applied === 1 && same(afterRollback, afterStale),
    { onMain, afterRollback },
  );
}

async function waitingTransfersApplyToTruthOwner() {
  const { target } = await separateRegistered();
  const host = requireHost(target);
  host.exec(`
    UPDATE remote_hosts SET owner_user_id = '${JOINER.id}' WHERE host_id = '${HOST}';
    INSERT INTO host_apps_changes(change_id, kind, host_id, from_user_id, to_user_id, created_at)
      VALUES ('chain-1', 'transfer', '${HOST}', '${OWNER.id}', '${NEW_OWNER.id}', 1);
    INSERT INTO host_apps_changes(change_id, kind, host_id, from_user_id, to_user_id, created_at)
      VALUES ('chain-2', 'transfer', '${HOST}', '${NEW_OWNER.id}', '${JOINER.id}', 2);
  `);
  await drain(target);
  const applied = await applyApps(target);
  const state = siteState(target);
  check(
    "two transfers that wait together (A->B, B->C) move the sites and the site limit to the truth owner C",
    applied.applied === 2 &&
      same(state.site, [{ user_id: JOINER.id, server_id: HOST }]) &&
      same(state.limit, [{ owner_user_id: JOINER.id }]),
    { applied, state },
  );
}

async function hostAuthEventRetention() {
  const target = pair("separate");
  const host = requireHost(target);
  const cutoff = NOW - REMOTE_AUTH_EVENT_RETENTION_MS;
  const insert = host.prepare(
    `INSERT INTO host_auth_events(event_id, payload, created_at, attempts, next_attempt_at, attempted_at)
     VALUES (?, '{}', ?, 1, ?, ?)`,
  );
  insert.run("old-delivered", cutoff - 1, REMOTE_AUTH_EVENT_DELIVERED, cutoff);
  insert.run("at-cutoff-delivered", cutoff, REMOTE_AUTH_EVENT_DELIVERED, cutoff);
  insert.run("old-pending", cutoff - 1, NOW, cutoff);
  insert.run("new-delivered", NOW - 1_000, REMOTE_AUTH_EVENT_DELIVERED, NOW);
  const first = await run(pruneDeliveredHostAuthEvents(requireHostD1(target), NOW));
  const second = await run(pruneDeliveredHostAuthEvents(requireHostD1(target), NOW));
  const left = rows(host, "SELECT event_id FROM host_auth_events ORDER BY event_id").map((row) =>
    String(Schema.decodeUnknownSync(Schema.Struct({ event_id: Schema.String }))(row).event_id),
  );
  check(
    "the host retention deletes delivered host_auth_events rows at the same age as remote_auth_events, and keeps pending and new rows",
    first === 2 && second === 0 && same(left, ["new-delivered", "old-pending"]),
    { first, second, left },
  );
}

const CRON_RUN = NOW + 35 * 60_000;
const CRON_OFF_HOUR = NOW + 5 * 60_000;
const HOST_TRUTH_READ =
  "host primary: SELECT owner_user_id, machine_token_hash IS NOT NULL AS registered FROM remote_hosts WHERE host_id = ?";
const deferredSplitWork: Promise<void>[] = [];
setD1SplitDefer((work) => {
  deferredSplitWork.push(work);
});

async function settleSplitWork() {
  while (deferredSplitWork.length > 0) await Promise.all(deferredSplitWork.splice(0));
}

function recordedD1(database: DatabaseSync, label: string, log: string[]): D1Database {
  const routed = (route: string) =>
    sqliteD1(database, async (query) => {
      log.push(`${label} ${route}: ${query}`);
    });
  const primary = routed("primary");
  return {
    prepare: (query) => primary.prepare(query),
    batch: (statements) => primary.batch(statements),
    exec: (query) => primary.exec(query),
    dump: () => primary.dump(),
    withSession: (constraint) => routed(`session ${String(constraint)}`).withSession(constraint),
  };
}

function eventIds(database: DatabaseSync, table: string): string[] {
  return rows(database, `SELECT event_id FROM ${table} ORDER BY event_id`).map((row) =>
    String(Schema.decodeUnknownSync(Schema.Struct({ event_id: Schema.String }))(row).event_id),
  );
}

async function cronSeed() {
  const { target } = await separateRegistered();
  const host = requireHost(target);
  const cutoff = CRON_RUN - REMOTE_AUTH_EVENT_RETENTION_MS;
  host.prepare("UPDATE remote_hosts SET owner_user_id = ? WHERE host_id = ?").run(JOINER.id, HOST);
  target.main
    .prepare(
      `INSERT INTO apps_host_changes(change_id, kind, host_id, from_user_id, to_user_id, created_at)
       VALUES ('cron-transfer', 'transfer', ?, ?, ?, 1)`,
    )
    .run(HOST, OWNER.id, NEW_OWNER.id);
  const hostEvent = host.prepare(
    `INSERT INTO host_auth_events(event_id, payload, created_at, attempts, next_attempt_at, attempted_at)
     VALUES (?, '{}', ?, 1, ?, ?)`,
  );
  hostEvent.run("host-old-delivered", cutoff - 1, REMOTE_AUTH_EVENT_DELIVERED, cutoff);
  hostEvent.run("host-old-pending", cutoff - 1, CRON_RUN + 3_600_000, cutoff);
  hostEvent.run("host-new-delivered", CRON_RUN - 1_000, REMOTE_AUTH_EVENT_DELIVERED, CRON_RUN);
  target.main
    .prepare(
      `INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
       VALUES ('main-old-delivered', '{}', ?, 1, ?)`,
    )
    .run(cutoff - 1, REMOTE_AUTH_EVENT_DELIVERED);
  return target;
}

interface CronSettings {
  readonly host: boolean;
  readonly cuts?: string;
  readonly mode?: string;
}

interface CronRun {
  readonly target: Pair;
  readonly log: string[];
  readonly hostEventsBeforeHourly: string[];
  readonly fetched: string[];
}

async function runCron(settings: CronSettings): Promise<CronRun> {
  const target = await cronSeed();
  if (settings.host && settings.cuts === "host-d1-write" && settings.mode !== "off") {
    requireHost(target)
      .prepare("UPDATE host_d1_state SET truth = 'host', reverse = 1, synced_at = ? WHERE id = 1")
      .run(CRON_RUN);
  }
  const log: string[] = [];
  const fetched: string[] = [];
  const bindings = {
    DB: recordedD1(target.main, "main", log),
    ...(settings.host ? { HOST_DB: recordedD1(requireHost(target), "host", log) } : {}),
    ...(settings.cuts === undefined ? {} : { TRUTH_ADD_BACK_CUTS: settings.cuts }),
    ...(settings.mode === undefined ? {} : { HOST_D1_MODE: settings.mode }),
  };
  const handler = createWorkerHandler(
    () => new Response(null, { status: 404 }),
    pruneExpiredAuthData,
    () => undefined,
  );
  const originalFetch = globalThis.fetch;
  const refusedFetch = async (input: string | URL | Request) => {
    fetched.push(input instanceof Request ? input.url : String(input));
    return new Response(null, { status: 503 });
  };
  globalThis.fetch = Object.assign(refusedFetch, { preconnect: originalFetch.preconnect });
  try {
    await handler.scheduled({ scheduledTime: CRON_RUN, cron: SIGNAL_ENTRY_CRON }, bindings);
    await settleSplitWork();
    await handler.scheduled({ scheduledTime: CRON_OFF_HOUR }, bindings);
    await settleSplitWork();
    const hostEventsBeforeHourly = eventIds(requireHost(target), "host_auth_events");
    await handler.scheduled({ scheduledTime: CRON_RUN }, bindings);
    await settleSplitWork();
    return { target, log, hostEventsBeforeHourly, fetched };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

const GATE_OFF: readonly [string, CronSettings][] = [
  ["no HOST_DB", { host: false }],
  ["HOST_DB with no host member", { host: true }],
  ["HOST_DB with the production TRUTH_ADD_BACK_CUTS", { host: true, cuts: PRODUCTION_CUTS }],
  ["HOST_DB with host-d1-write and HOST_D1_MODE off", { host: true, cuts: "host-d1-write", mode: "off" }],
  ["host-d1-write with no HOST_DB", { host: false, cuts: "host-d1-write" }],
];

async function cronGateOffKeepsStatements() {
  const recorded: Record<string, string[]> = {};
  for (const [name, settings] of GATE_OFF) {
    const cron = await runCron(settings);
    recorded[name] = cron.log;
    if (WRITE_BASELINE) continue;
    const state = siteState(cron.target);
    check(
      `gate off (${name}): the cron sends no host_auth_events statement and no host truth read, keeps every host_auth_events row and applies the apps change as before`,
      !cron.log.some((entry) => entry.includes("host_auth_events") || entry === HOST_TRUTH_READ) &&
        same(eventIds(requireHost(cron.target), "host_auth_events"), [
          "host-new-delivered",
          "host-old-delivered",
          "host-old-pending",
        ]) &&
        same(state.site, [{ user_id: NEW_OWNER.id, server_id: HOST }]),
      { state, hostStatements: cron.log.filter((entry) => entry.startsWith("host ")).length },
    );
    if (!settings.host || settings.cuts === PRODUCTION_CUTS) continue;
    check(
      `gate off (${name}): the cron sends no statement to HOST_DB`,
      cron.log.every((entry) => entry.startsWith("main ")),
      { hostStatements: cron.log.filter((entry) => !entry.startsWith("main ")) },
    );
  }
  if (WRITE_BASELINE) {
    await writeFile(CRON_BASELINE, `${JSON.stringify(recorded, null, 2)}\n`);
    console.log(`Wrote ${Object.keys(recorded).length} cron statement logs to ${CRON_BASELINE}`);
    return;
  }
  const expected = decodeCronBaseline(readFileSync(CRON_BASELINE, "utf8"));
  for (const [name] of GATE_OFF) {
    const actual = recorded[name] ?? [];
    const baseline = expected[name] ?? [];
    const firstDifference = actual.findIndex((statement, index) => statement !== baseline[index]);
    check(
      `gate off (${name}): the cron sends the same SQL, in the same order, to the same database as the code before this change`,
      baseline.length > 0 && actual.length === baseline.length && firstDifference === -1,
      {
        statements: actual.length,
        baseline: baseline.length,
        ...(firstDifference === -1
          ? {}
          : { index: firstDifference, actual: actual[firstDifference], expected: baseline[firstDifference] }),
      },
    );
  }
}

async function cronGateOnUsesHostTruth() {
  const cron = await runCron({ host: true, cuts: "host-d1-write" });
  const state = siteState(cron.target);
  check(
    "gate on: the cron apps change reads remote_hosts on the HOST_DB primary, not on the main D1, and moves the sites to the HOST_DB owner",
    cron.log.includes(HOST_TRUTH_READ) &&
      !cron.log.some((entry) => entry.startsWith("main ") && entry.includes("remote_hosts")) &&
      same(state.site, [{ user_id: JOINER.id, server_id: HOST }]) &&
      same(state.limit, [{ owner_user_id: JOINER.id }]),
    { state, hostStatements: cron.log.filter((entry) => entry.startsWith("host ")) },
  );
  check(
    "gate on: the hourly retention deletes the old delivered host_auth_events rows on the HOST_DB primary, keeps pending and new rows, and the five-minute tick does not",
    same(cron.hostEventsBeforeHourly, ["host-new-delivered", "host-old-delivered", "host-old-pending"]) &&
      same(eventIds(requireHost(cron.target), "host_auth_events"), ["host-new-delivered", "host-old-pending"]) &&
      cron.log.some((entry) => entry.startsWith("host primary: DELETE FROM host_auth_events")) &&
      !cron.log.some((entry) => !entry.startsWith("host primary: ") && entry.includes("host_auth_events")),
    {
      before: cron.hostEventsBeforeHourly,
      after: eventIds(requireHost(cron.target), "host_auth_events"),
    },
  );
  check(
    "gate on: the hourly retention still deletes the old delivered remote_auth_events rows on the main D1",
    !eventIds(cron.target.main, "remote_auth_events").includes("main-old-delivered"),
    { left: eventIds(cron.target.main, "remote_auth_events") },
  );
}

async function cronAfterRollback() {
  const { target } = await separateRegistered();
  const host = requireHost(target);
  const payload = JSON.stringify({ type: "remote-session-ended", hostId: HOST, sessionId: "before-rollback" });
  host
    .prepare(
      "INSERT INTO host_auth_events(event_id, payload, created_at, next_attempt_at) VALUES ('before-rollback', ?, ?, ?)",
    )
    .run(payload, NOW, NOW);
  host
    .prepare(
      `INSERT INTO host_apps_changes(change_id, kind, host_id, from_user_id, to_user_id, created_at)
     VALUES ('before-rollback', 'transfer', ?, ?, ?, ?)`,
    )
    .run(HOST, OWNER.id, NEW_OWNER.id, NOW);
  const [first] = waitingAppsChanges(target);
  if (!first) throw new Error("The host queue has no transfer.");
  host.exec("UPDATE host_d1_state SET truth = 'main', closed = 1, reverse = 0 WHERE id = 1");
  target.main.prepare("UPDATE remote_hosts SET owner_user_id = ? WHERE host_id = ?").run(NEW_OWNER.id, HOST);
  const handler = createWorkerHandler(() => new Response(null, { status: 404 }));
  const bindings = { ...target.bindings, HOST_DB: requireHostD1(target), TRUTH_ADD_BACK_CUTS: "host-d1-read" };
  const sweep = () => rows(host, "SELECT cursor, swept_at FROM host_account_revoke_sweep");
  const sweepBefore = sweep();
  const event = () =>
    decodeRetries(
      rows(host, "SELECT attempts, next_attempt_at FROM host_auth_events WHERE event_id = 'before-rollback'"),
    )[0];
  const tick = async (offset: number) => {
    await handler.scheduled({ scheduledTime: CRON_RUN + offset, cron: SIGNAL_ENTRY_CRON }, bindings);
    await settleSplitWork();
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = Object.assign(target.signal.fetch, { preconnect: originalFetch.preconnect });
  try {
    target.signal.state.status = 503;
    await tick(0);
    target.signal.state.status = 204;
    await tick(30_000);
    const pending = event();
    check(
      "after rollback the host event keeps its retry delay when Signal is unavailable",
      pending?.attempts === 1 &&
        pending.next_attempt_at === CRON_RUN + 60_000 &&
        !delivered(target.signal).includes(payload),
      pending,
    );
    await tick(61_000);
    await tick(121_000);
    const received = delivered(target.signal).filter((body) => body === payload).length;
    const left = rows(host, "SELECT change_id FROM host_apps_changes");
    const state = siteState(target);
    check(
      "after rollback the cron delivers the host event once and applies the app change to the owner on main",
      received === 1 &&
        event()?.next_attempt_at === REMOTE_AUTH_EVENT_DELIVERED &&
        left.length === 0 &&
        same(state.site, [{ user_id: NEW_OWNER.id, server_id: HOST }]) &&
        same(state.moves, [{ from_user_id: OWNER.id, to_user_id: NEW_OWNER.id }]),
      { received, left, state, event: event() },
    );
    target.main.prepare("UPDATE remote_hosts SET owner_user_id = ? WHERE host_id = ?").run(OWNER.id, HOST);
    target.main
      .prepare(
        `INSERT INTO apps_host_changes(change_id, kind, host_id, from_user_id, to_user_id, created_at)
         VALUES ('return-on-main', 'transfer', ?, ?, ?, ?)`,
      )
      .run(HOST, NEW_OWNER.id, OWNER.id, CRON_RUN + 122_000);
    await tick(181_000);
    leaveAgain(target, first);
    await tick(241_000);
    await tick(301_000);
    const afterRepeat = siteState(target);
    check(
      "after rollback a repeated host transfer cannot return the sites or the site limit to a former owner",
      waitingAppsChanges(target).length === 0 &&
        storedAppsChanges(target.main, "apps_host_changes").length === 0 &&
        same(afterRepeat.site, [{ user_id: OWNER.id, server_id: HOST }]) &&
        same(afterRepeat.limit, [{ owner_user_id: OWNER.id }]) &&
        same(afterRepeat.moves, [
          { from_user_id: OWNER.id, to_user_id: NEW_OWNER.id },
          { from_user_id: NEW_OWNER.id, to_user_id: OWNER.id },
        ]),
      afterRepeat,
    );
    check(
      "delivery after rollback does not run the session revocation sweep on the closed host database",
      same(sweepBefore, sweep()),
      { before: sweepBefore, after: sweep() },
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

await rm(OUT, { recursive: true, force: true });
await mkdir(DATABASES, { recursive: true });
if (WRITE_BASELINE) {
  await cronGateOffKeepsStatements();
  await rm(DATABASES, { recursive: true, force: true });
  process.exit(0);
}
await sameEventsAsBatchPath();
await failedHostBatch();
await stopBeforeDrain();
await oncePerEventAcrossRetries();
await bothDrainsDuringSwitch();
await appsMoveRepeats();
await separateOwnerChangeAndRemoval();
await waitingTransfersApplyToTruthOwner();
await hostAuthEventRetention();
await cronGateOffKeepsStatements();
await cronGateOnUsesHostTruth();
await cronAfterRollback();
await rm(DATABASES, { recursive: true, force: true });

await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
const failed = checks.filter((entry) => !entry.passed);
if (failed.length > 0) {
  console.error(JSON.stringify(failed, null, 2));
  process.exit(1);
}
