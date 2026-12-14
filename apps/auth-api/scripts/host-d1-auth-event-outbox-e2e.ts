import { readdirSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Effect, Exit, Schema } from "effect";
import { encodeBase64Url, sha256 } from "../src/server/crypto";
import { DiscordAppService } from "../src/server/discord-app";
import {
  deliverPendingRemoteAuthEvents,
  REMOTE_AUTH_EVENT_DELIVERED,
  RemoteControlPlane,
} from "../src/server/remote-control-plane";
import { SlackAppService } from "../src/server/slack-app";
import type { AuthUser } from "../src/server/types";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-auth-event-outbox");
const DATABASES = join(OUT, "databases");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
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

function pair(split: boolean): Pair {
  const databases = split
    ? splitDatabases()
    : (() => {
        const main = new DatabaseSync(":memory:");
        main.exec("PRAGMA foreign_keys = ON");
        migrate(main, MAIN_MIGRATIONS);
        return { main, host: null };
      })();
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
  const target = pair(split);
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
  const target = pair(true);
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

async function appsMoveRepeats() {
  const { target } = await registeredPair();
  const host = target.host;
  if (!host) throw new Error("The split pair has no host database.");
  const change = `INSERT INTO host_apps_changes(change_id, kind, host_id, from_user_id, to_user_id, created_at)
    VALUES ('change-1', 'transfer', '${HOST}', '${OWNER.id}', '${NEW_OWNER.id}', ${target.clock.now})`;
  host.exec(change);
  await run(
    deliverPendingRemoteAuthEvents(target.bindings, target.clock.now, target.signal.fetch, target.hostOutbox()),
  );
  host.exec(change);
  await run(
    deliverPendingRemoteAuthEvents(target.bindings, target.clock.now, target.signal.fetch, target.hostOutbox()),
  );
  const moved = rows(target.main, "SELECT change_id, kind, host_id, from_user_id, to_user_id FROM apps_host_changes");
  const left = count(host, "SELECT COUNT(*) AS count FROM host_apps_changes");
  check(
    "the drain moves a host apps change to the main D1 once, also when a stop after the main insert makes it move again",
    same(moved, [
      { change_id: "change-1", kind: "transfer", host_id: HOST, from_user_id: OWNER.id, to_user_id: NEW_OWNER.id },
    ]) && left === 0,
    { moved, left },
  );
}

await rm(OUT, { recursive: true, force: true });
await mkdir(DATABASES, { recursive: true });
await sameEventsAsBatchPath();
await failedHostBatch();
await stopBeforeDrain();
await oncePerEventAcrossRetries();
await bothDrainsDuringSwitch();
await appsMoveRepeats();
await rm(DATABASES, { recursive: true, force: true });

await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
const failed = checks.filter((entry) => !entry.passed);
if (failed.length > 0) {
  console.error(JSON.stringify(failed, null, 2));
  process.exit(1);
}
