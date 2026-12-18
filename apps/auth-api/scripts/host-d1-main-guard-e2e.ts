import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue, type SQLOutputValue } from "node:sqlite";
import { HOSTED_PLAN_SIZE } from "@openbot/contracts/hosted-servers";
import { Cause, Effect, Exit } from "effect";
import { BillingError } from "../src/server/billing-errors";
import { BillingService } from "../src/server/billing-service";
import { sha256 } from "../src/server/crypto";
import { HOST_D1_TABLES } from "../src/server/host-d1-tables";
import { HostedServerService, OPERATOR_HOST_DATA_KEPT_MS } from "../src/server/hosted-server-service";
import { RemoteControlPlane, RemoteControlPlaneError } from "../src/server/remote-control-plane";
import { PERSISTENT_SESSION_EXPIRES_AT } from "../src/server/session-policy";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-main-guard");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 10, 13, 12, 7);
const LATER = NOW + 365 * DAY;
const OLD = NOW - 3 * MINUTE;
const OWNER = "owner";
const CLAIM = "claim-token-of-the-test-server";
const ACTIVITY_TOKEN = "activity-session-token";
const STALE_SESSION = "sess_stale";
const HOST_TABLES = new Set(HOST_D1_TABLES.map((table) => table.name));
const MACHINE_TOKEN = "machine-token-of-the-test-host";
const PREVIOUS_TOKEN = "previous-session-token-of-the-test-host";
const ticketKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const TICKET_PRIVATE_JWK = JSON.stringify({
  ...(await crypto.subtle.exportKey("jwk", ticketKeys.privateKey)),
  kid: "ticket-1",
});
const TICKET_PUBLIC_JWKS = JSON.stringify({
  keys: [{ ...(await crypto.subtle.exportKey("jwk", ticketKeys.publicKey)), kid: "ticket-1" }],
});

type Row = Record<string, SQLOutputValue>;
type Pause = (query: string) => Promise<void>;
type Act = (world: World) => Promise<Exit.Exit<unknown, unknown>>;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

class EndedPlans extends BillingService {
  readonly cancelled: string[] = [];
  override readonly subscriptionEnded = () => Effect.succeed(true);
  override readonly closeCheckout = () => Effect.succeed({ status: "paid" as const });
  override readonly cancelSubscription = (subscriptionId: string) =>
    Effect.sync(() => {
      this.cancelled.push(subscriptionId);
    });
}

interface World {
  readonly ordered: boolean;
  readonly main: DatabaseSync;
  readonly host: DatabaseSync;
  readonly service: HostedServerService;
  readonly plans: BillingService;
  readonly remote: RemoteControlPlane;
  readonly noticed: RemoteControlPlane;
  readonly synced: string[];
  readonly billing: EndedPlans;
  readonly notices: { flushes: number };
  readonly mainQueries: string[];
  readonly hooks: { main: Pause | null; host: Pause | null; created: (() => void) | null };
  readonly close: () => void;
}

function migrate(database: DatabaseSync, directory: string) {
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
}

function mentions(sql: string, table: string): boolean {
  return new RegExp(`\\b${table}\\b`).test(sql);
}

function boatFetch(state: { hooks: World["hooks"] }) {
  return async (input: string, init: RequestInit) => {
    const path = new URL(input).pathname.replace("/api/v1", "");
    const method = init.method ?? "GET";
    if (method === "POST" && path === "/sandboxes") {
      const body = JSON.parse(String(init.body));
      state.hooks.created?.();
      return Response.json({
        ok: true,
        sandbox: { id: `bx_${String(body.env.OPENBOT_HOSTED_HOST_ID)}`, state: "provisioning" },
      });
    }
    if (path.endsWith("/commands"))
      return Response.json({ ok: true, type: "command.finished", exitCode: 0, stdout: "", stderr: "" });
    if (path.endsWith("/resume")) return Response.json({ ok: true, status: "running" });
    if (method === "GET") {
      const sandboxId = decodeURIComponent(path.split("/")[2] ?? "");
      return Response.json({ ok: true, sandbox: { id: sandboxId, state: "running" } });
    }
    return Response.json({ ok: true });
  };
}

function world(ordered: boolean): World {
  const main = new DatabaseSync(":memory:");
  migrate(main, MAIN_MIGRATIONS);
  let host = main;
  if (ordered) {
    host = new DatabaseSync(":memory:");
    migrate(host, HOST_MIGRATIONS);
    main.exec("PRAGMA foreign_keys = OFF");
  } else main.exec("PRAGMA foreign_keys = ON");
  main
    .prepare("INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES (?, ?, ?, 1, 1)")
    .run(OWNER, `email:${OWNER}@example.test`, `${OWNER}@example.test`);
  const mainQueries: string[] = [];
  const hooks: World["hooks"] = { main: null, host: null, created: null };
  const mainD1 = sqliteD1(main, async (query) => {
    mainQueries.push(query);
    await hooks.main?.(query);
  });
  const hostTruth = ordered ? sqliteD1(host, async (query) => hooks.host?.(query)) : null;
  const work: Promise<void>[] = [];
  const notices = { flushes: 0 };
  const billing = new EndedPlans({
    database: sqliteD1(main),
    billing: sqliteD1(main),
    secretKey: "sk_test_none",
    webhookSecret: null,
    fetch: async () => Response.json({ error: { type: "api_error" } }, { status: 500 }),
    now: () => NOW,
  });
  const service = new HostedServerService(
    {
      DB: mainD1,
      HOSTED_SERVERS_ENABLED: "true",
      HOSTED_SERVERS_ALLOWED_USER_IDS: OWNER,
      BOAT_API_KEY: "boat-key",
      BOAT_WEBHOOK_SECRET: "webhook-secret",
      HOSTED_SERVER_TEMPLATE: "tpl_1",
      REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ kty: "EC", crv: "P-256", d: "private-value-of-the-test-key" }),
      TRUTH_ADD_BACK_CUTS: "hosted-lifecycle",
    },
    {
      fetch: boatFetch({ hooks }),
      now: () => NOW,
      billing,
      removeHost: () => Effect.void,
      schedule: (effect) => work.push(Effect.runPromise(effect)),
      flushSessionRevocations: () =>
        Effect.sync(() => {
          notices.flushes += 1;
        }),
      ...(hostTruth ? { hostTruth } : {}),
    },
  );
  const plans = new BillingService({
    database: mainD1,
    billing: mainD1,
    secretKey: "sk_test_none",
    webhookSecret: null,
    fetch: async () => Response.json({ error: { type: "api_error" } }, { status: 500 }),
    now: () => NOW,
    ...(hostTruth ? { hostTruth } : {}),
  });
  const remote = new RemoteControlPlane(
    {
      DB: mainD1,
      REMOTE_TICKET_PRIVATE_JWK: TICKET_PRIVATE_JWK,
      REMOTE_TICKET_PUBLIC_JWKS: TICKET_PUBLIC_JWKS,
      REMOTE_TICKET_KEY_ID: "ticket-1",
    },
    {
      now: () => NOW,
      hostTruth: null,
      ticketTruth: null,
      truthSource: null,
      membershipTruth: null,
      ...(hostTruth ? { hostTruthDatabase: hostTruth } : {}),
    },
  );
  const synced: string[] = [];
  const noticed = new RemoteControlPlane(
    {
      DB: mainD1,
      REMOTE_TICKET_PRIVATE_JWK: TICKET_PRIVATE_JWK,
      REMOTE_TICKET_PUBLIC_JWKS: TICKET_PUBLIC_JWKS,
      REMOTE_TICKET_KEY_ID: "ticket-1",
    },
    {
      now: () => NOW,
      sessionTruth: {
        source: "d1",
        activity: null,
        read: null,
        answer: () => Effect.succeed(null),
        watch: () => Effect.succeed(null),
        changedNow: (userIds) =>
          Effect.sync(() => {
            for (const userId of userIds) if (userId) synced.push(userId);
          }),
        readWait: () => ({ ms: 0, far: false, at: "test" }),
        count: () => undefined,
        verifyRead: () => undefined,
        forget: () => Effect.void,
        touched: () => undefined,
        compareAuth: () => undefined,
        compareWatch: () => undefined,
        compareList: () => undefined,
      },
      hostTruth: null,
      ticketTruth: null,
      truthSource: null,
      membershipTruth: null,
      ...(hostTruth ? { hostTruthDatabase: hostTruth } : {}),
    },
  );
  return {
    ordered,
    main,
    host,
    service,
    plans,
    remote,
    noticed,
    synced,
    billing,
    notices,
    mainQueries,
    hooks,
    close: () => {
      if (host !== main) host.close();
      main.close();
    },
  };
}

function insert(database: DatabaseSync, table: string, values: Record<string, SQLInputValue>) {
  const columns = Object.keys(values);
  database
    .prepare(`INSERT INTO ${table}(${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`)
    .run(...Object.values(values));
}

function server(state: World, serverId: string, fields: Record<string, SQLInputValue> = {}) {
  insert(state.host, "hosted_servers", {
    server_id: serverId,
    owner_user_id: OWNER,
    name: serverId,
    provider_template: "tpl_1",
    size: HOSTED_PLAN_SIZE.starter,
    plan: "starter",
    billing_interval: "month",
    currency: "usd",
    desired_state: "running",
    observed_state: "running",
    idempotency_key: serverId,
    created_at: NOW - DAY,
    updated_at: NOW,
    ...fields,
  });
}

function subscription(state: World, serverId: string, status: string, fields: Record<string, SQLInputValue> = {}) {
  insert(state.main, "billing_subscriptions", {
    stripe_subscription_id: `sub_${serverId}`,
    user_id: OWNER,
    stripe_customer_id: "cus_owner",
    server_id: serverId,
    plan: "starter",
    interval: "month",
    currency: "usd",
    amount: 900,
    status,
    current_period_end: NOW + 30 * DAY,
    cancel_at_period_end: 0,
    updated_at: NOW,
    ...fields,
  });
}

function session(state: World, id: string, fields: Record<string, SQLInputValue> = {}) {
  insert(state.main, "auth_sessions", {
    id,
    user_id: OWNER,
    token_hash: `hash-${id}`,
    expires_at: LATER,
    created_at: NOW - DAY,
    last_used_at: NOW - DAY,
    ...fields,
  });
}

function archive(state: World, serverId: string) {
  insert(state.host, "hosted_server_archives", {
    object_key: `${serverId}.tar`,
    server_id: serverId,
    region: "eu",
    bucket: "archives",
    version_id: "v1",
    size_bytes: 10,
    sha256: "a".repeat(64),
    wrapped_key: "wrapped",
    plan_ended_at: NOW - DAY,
    delete_after: NOW + 30 * DAY,
    created_at: NOW - DAY,
  });
}

function rows(database: DatabaseSync, sql: string, ...values: SQLInputValue[]): Row[] {
  return database.prepare(sql).all(...values);
}

function sessionState(state: World, id: unknown): string | null {
  if (id === null) return null;
  const [found] = rows(state.main, "SELECT expires_at, revoked_at FROM auth_sessions WHERE id = ?", String(id));
  const known = String(id).startsWith("sess_") ? String(id) : "new";
  if (!found) return `${known}:missing`;
  if (found.revoked_at !== null) return `${known}:revoked`;
  return Number(found.expires_at) > NOW ? `${known}:live` : `${known}:expired`;
}

function snapshot(state: World) {
  return {
    servers: rows(state.host, "SELECT * FROM hosted_servers ORDER BY server_id").map(
      (row): Row => ({
        ...row,
        auth_session_id: sessionState(state, row.auth_session_id),
      }),
    ),
    sessions: rows(state.main, "SELECT * FROM auth_sessions ORDER BY id")
      .map((row) => ({
        ...row,
        id: String(row.id).startsWith("sess_") ? row.id : "new",
        token_hash: String(row.id).startsWith("sess_") ? row.token_hash : "new",
      }))
      .map((row) => JSON.stringify(row))
      .sort(),
    directory: rows(state.main, "SELECT kind, user_id FROM session_token_directory ORDER BY kind, user_id"),
    operatorHosts: rows(state.host, "SELECT * FROM operator_hosts ORDER BY host_id"),
  };
}

function serverRow(state: World, serverId: string): Row {
  return rows(state.host, "SELECT * FROM hosted_servers WHERE server_id = ?", serverId)[0] ?? {};
}

function failureCode(exit: Exit.Exit<unknown, unknown>): string | null {
  if (Exit.isSuccess(exit)) return null;
  const failure = Cause.squash(exit.cause);
  return failure instanceof RemoteControlPlaneError || failure instanceof BillingError ? failure.code : "other";
}

function newId(id: SQLOutputValue): SQLOutputValue {
  return typeof id === "string" && !id.startsWith("sess_") && !id.startsWith("rs_") ? "new" : id;
}

function liveNewSessions(state: World): number {
  return rows(
    state.main,
    "SELECT id FROM auth_sessions WHERE id NOT LIKE 'sess_%' AND revoked_at IS NULL AND expires_at > ?",
    NOW,
  ).length;
}

function remoteSnapshot(state: World) {
  const accounts = snapshot(state);
  return {
    transfers: rows(state.host, "SELECT transfer_id, status, host_session_id FROM remote_owner_transfers").map(
      (row): Row => ({ ...row, host_session_id: sessionState(state, row.host_session_id) }),
    ),
    remoteSessions: rows(state.host, "SELECT * FROM remote_sessions ORDER BY started_at, session_id").map(
      (row): Row => ({ ...row, session_id: newId(row.session_id ?? null) }),
    ),
    known: rows(
      state.main,
      "SELECT id FROM auth_sessions WHERE id LIKE 'sess_%' AND id <> ? ORDER BY id",
      STALE_SESSION,
    ).map((row) => sessionState(state, row.id)),
    liveNew: liveNewSessions(state),
    sessions: accounts.sessions,
    directory: accounts.directory,
  };
}

function planSnapshot(state: World) {
  return {
    servers: rows(state.host, "SELECT server_id, move_requested_at FROM hosted_servers ORDER BY server_id"),
    subscriptions: rows(state.main, "SELECT stripe_subscription_id, status FROM billing_subscriptions ORDER BY 1"),
  };
}

function remoteHost(state: World, hostId: string, machineHash: string | null = null) {
  insert(state.host, "remote_hosts", {
    host_id: hostId,
    owner_user_id: OWNER,
    name: hostId,
    machine_token_hash: machineHash,
    created_at: NOW - DAY,
    updated_at: NOW - DAY,
  });
}

function same(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function hostNamed(state: World): string[] {
  return state.mainQueries.filter((query) => [...HOST_TABLES].some((table) => mentions(query, table)));
}

function columns(database: DatabaseSync, table: string): string[] {
  return rows(database, "SELECT name FROM pragma_table_info(?)", table).map((row) => String(row.name));
}

function copyToMain(state: World, table: string) {
  const mainColumns = columns(state.main, table);
  const shared = columns(state.host, table).filter((column) => mainColumns.includes(column));
  state.main.exec(`DELETE FROM ${table}`);
  for (const row of rows(state.host, `SELECT ${shared.join(", ")} FROM ${table}`))
    insert(state.main, table, Object.fromEntries(shared.map((column) => [column, row[column] ?? null])));
}

function staleMainCopies(state: World) {
  session(state, STALE_SESSION);
  if (!state.ordered) return;
  copyToMain(state, "hosted_servers");
  copyToMain(state, "operator_hosts");
  state.main
    .prepare(
      `UPDATE hosted_servers SET auth_session_id = ?, claim_token_hash = 'stale-claim-' || server_id, claim_expires_at = ?,
       claim_redeemed_at = NULL, lifecycle_token = 'stale-lifecycle', lifecycle_lease_until = ?,
       deletion_scheduled_at = NULL, deletion_subscription_id = 'sub_stale', lease_until = ?`,
    )
    .run(STALE_SESSION, LATER, LATER, LATER);
  state.main.prepare("UPDATE operator_hosts SET assign_token_hash = 'stale-assign', seen_at = NULL").run();
  copyToMain(state, "remote_hosts");
  copyToMain(state, "remote_owner_transfers");
  state.main.prepare("UPDATE remote_hosts SET machine_token_hash = 'stale-machine', name = 'stale-name'").run();
  state.main.prepare("UPDATE remote_owner_transfers SET host_session_id = ?, status = 'cancelled'").run(STALE_SESSION);
}

function mainCopies(state: World) {
  return [...HOST_TABLES].map((table) => rows(state.main, `SELECT * FROM ${table}`));
}

function stopAt(text: string): Pause {
  return async (query) => {
    if (query.includes(text)) throw new Error("Worker stopped");
  };
}

function run(effect: Effect.Effect<unknown, unknown>) {
  return Effect.runPromiseExit(effect);
}

const tick: Act = (state) => run(state.service.tick(NOW));

function parity(name: string, seed: (state: World) => void, act: Act) {
  return compare(name, seed, act, snapshot);
}

async function compare<View>(name: string, seed: (state: World) => void, act: Act, view: (state: World) => View) {
  const batch = world(false);
  const ordered = world(true);
  for (const state of [batch, ordered]) {
    seed(state);
    staleMainCopies(state);
  }
  const copies = mainCopies(ordered);
  const batchExit = await act(batch);
  ordered.mainQueries.length = 0;
  const orderedExit = await act(ordered);
  const expected = view(batch);
  const actual = view(ordered);
  check(`${name}: the ordered path gives the same rows as the batch path`, same(expected, actual), {
    expected,
    actual,
  });
  check(`${name}: both paths give the same result`, Exit.isSuccess(batchExit) === Exit.isSuccess(orderedExit));
  const named = hostNamed(ordered);
  check(`${name}: no main D1 statement of the ordered path names a host table`, named.length === 0, named);
  check(
    `${name}: the ordered path does not read or change the stale host-table copies of the main D1`,
    same(copies, mainCopies(ordered)) && sessionState(ordered, STALE_SESSION) === `${STALE_SESSION}:live`,
  );
  batch.close();
  ordered.close();
  return expected;
}

async function ordered(seed: (state: World) => void) {
  const state = world(true);
  seed(state);
  staleMainCopies(state);
  return state;
}

async function keepScheduledServer() {
  const seed = (state: World) => {
    server(state, "a1", {
      provider_sandbox_id: "bx_a1",
      deletion_scheduled_at: NOW + DAY,
      deletion_subscription_id: "sub_a1",
    });
    subscription(state, "a1", "active");
    server(state, "a2", {
      provider_sandbox_id: "bx_a2",
      deletion_scheduled_at: NOW + DAY,
      deletion_subscription_id: "sub_a2",
    });
    subscription(state, "a2", "active", { cancel_at_period_end: 1, current_period_end: NOW + HOUR });
  };
  const sync = (serverId: string) => ({
    subscriptionId: `sub_${serverId}`,
    userId: OWNER,
    serverId,
    status: "active" as const,
    plan: "starter" as const,
    interval: "month" as const,
    currency: "usd" as const,
    storageTier: 0 as const,
  });
  const act: Act = async (state) => {
    const first = await run(state.service.onSubscriptionSynced(sync("a1")));
    const second = await run(state.service.onSubscriptionSynced(sync("a2")));
    return Exit.isFailure(first) ? first : second;
  };
  const expected = await parity("onSubscriptionSynced", seed, act);
  const kept = expected.servers.find((row) => row.server_id === "a1");
  const scheduled = expected.servers.find((row) => row.server_id === "a2");
  check(
    "onSubscriptionSynced: a renewed plan clears the deletion, and the host-only guard keeps a cancelled plan",
    kept?.deletion_scheduled_at === null && scheduled?.deletion_scheduled_at === NOW + DAY,
  );
  for (const [step, side, text] of [
    ["the main read fails", "main", "AS subscriptions"],
    ["the Worker stops before the host write", "host", "json_each(?) s"],
  ] as const) {
    const state = await ordered(seed);
    state.hooks[side] = stopAt(text);
    const exit = await run(state.service.onSubscriptionSynced(sync("a1")));
    const unchanged = serverRow(state, "a1").deletion_scheduled_at === NOW + DAY;
    state.hooks[side] = null;
    await run(state.service.onSubscriptionSynced(sync("a1")));
    check(
      `onSubscriptionSynced: when ${step}, nothing changes and a retry clears the deletion`,
      Exit.isFailure(exit) && unchanged && serverRow(state, "a1").deletion_scheduled_at === null,
    );
    state.close();
  }
  const race = await ordered(seed);
  race.hooks.host = async (query) => {
    if (!query.includes("json_each(?) s")) return;
    race.host
      .prepare(
        "UPDATE hosted_servers SET deletion_scheduled_at = ?, deletion_subscription_id = 'sub_a1' WHERE server_id = 'a1'",
      )
      .run(NOW + 2 * DAY);
  };
  const raced = await run(race.service.onSubscriptionSynced(sync("a1")));
  check(
    "onSubscriptionSynced: a schedule that setServerRenewal writes between the main read and the host write stays",
    Exit.isSuccess(raced) &&
      serverRow(race, "a1").deletion_scheduled_at === NOW + 2 * DAY &&
      serverRow(race, "a1").deletion_subscription_id === "sub_a1",
    serverRow(race, "a1"),
  );
  race.close();
}

async function deleteScheduled() {
  const seed = (state: World) => {
    session(state, "sess_b1");
    server(state, "b1", {
      provider_sandbox_id: "bx_b1",
      auth_session_id: "sess_b1",
      deletion_scheduled_at: NOW - 1_000,
      deletion_subscription_id: "sub_b1",
    });
    subscription(state, "b1", "canceled", { cancel_at_period_end: 1, current_period_end: NOW - 2_000 });
    session(state, "sess_b2");
    server(state, "b2", {
      provider_sandbox_id: "bx_b2",
      auth_session_id: "sess_b2",
      deletion_scheduled_at: NOW - 1_000,
      deletion_subscription_id: "sub_b2",
    });
    subscription(state, "b2", "active");
  };
  const expected = await parity("#deleteScheduled", seed, tick);
  const deleted = expected.servers.find((row) => row.server_id === "b1");
  const blocked = expected.servers.find((row) => row.server_id === "b2");
  check(
    "#deleteScheduled: an ended plan deletes the server, and an open plan on the main D1 stops the delete",
    deleted?.observed_state === "deleted" &&
      deleted.auth_session_id === "sess_b1:revoked" &&
      blocked?.desired_state === "running" &&
      blocked.auth_session_id === "sess_b2:live",
  );
  for (const [step, side, text] of [
    ["the main read fails", "main", "AS blocked"],
    ["the Worker stops before the host write", "host", "deletion_scheduled_at = ? AND deletion_scheduled_at <= ?"],
  ] as const) {
    const state = await ordered(seed);
    state.hooks[side] = stopAt(text);
    await tick(state);
    const row = serverRow(state, "b1");
    const unchanged = row.desired_state === "running" && row.lifecycle_token === null;
    state.hooks[side] = null;
    await tick(state);
    check(
      `#deleteScheduled: when ${step}, nothing changes and the next tick deletes the server`,
      unchanged && serverRow(state, "b1").observed_state === "deleted",
      { row },
    );
    state.close();
  }
}

async function finishDelete() {
  const seed = (state: World) => {
    session(state, "sess_c1");
    server(state, "c1", { provider_sandbox_id: "bx_c1", auth_session_id: "sess_c1", desired_state: "deleted" });
  };
  const expected = await parity("#finishDelete", seed, tick);
  const deleted = expected.servers.find((row) => row.server_id === "c1");
  check(
    "#finishDelete: the server is deleted and its session is revoked",
    deleted?.observed_state === "deleted" && deleted.auth_session_id === "sess_c1:revoked",
  );
  const hostFails = await ordered(seed);
  hostFails.hooks.host = stopAt("observed_state = 'deleted'");
  await tick(hostFails);
  const revokedFirst =
    sessionState(hostFails, "sess_c1") === "sess_c1:revoked" && serverRow(hostFails, "c1").observed_state === "running";
  hostFails.hooks.host = null;
  await tick(hostFails);
  check(
    "#finishDelete: when the Worker stops after the session revoke, the session stays revoked and the next tick deletes the server",
    revokedFirst && serverRow(hostFails, "c1").observed_state === "deleted",
  );
  hostFails.close();
  const race = await ordered(seed);
  race.hooks.host = async (query) => {
    if (!query.includes("observed_state = 'deleted', claim_token_hash = NULL")) return;
    session(race, "sess_new");
    race.host.prepare("UPDATE hosted_servers SET auth_session_id = 'sess_new' WHERE server_id = 'c1'").run();
  };
  await tick(race);
  check(
    "#finishDelete: a session that the server gets between the host read and the host write is also revoked",
    serverRow(race, "c1").observed_state === "deleted" &&
      sessionState(race, "sess_c1") === "sess_c1:revoked" &&
      sessionState(race, "sess_new") === "sess_new:revoked",
  );
  race.close();
  const mainFails = await ordered(seed);
  mainFails.hooks.main = stopAt("UPDATE auth_sessions SET revoked_at");
  await tick(mainFails);
  const unchanged =
    sessionState(mainFails, "sess_c1") === "sess_c1:live" && serverRow(mainFails, "c1").observed_state === "running";
  mainFails.hooks.main = null;
  await tick(mainFails);
  check(
    "#finishDelete: when the session revoke fails, nothing changes and the next tick completes the delete",
    unchanged &&
      sessionState(mainFails, "sess_c1") === "sess_c1:revoked" &&
      serverRow(mainFails, "c1").observed_state === "deleted",
  );
  mainFails.close();
}

async function stopArchivedUnpaid() {
  const seed = (state: World) => {
    for (const serverId of ["d1", "d2"]) {
      server(state, serverId, { observed_state: "awaiting_payment", provider_template: null, updated_at: OLD });
      archive(state, serverId);
    }
  };
  const expected = await parity("tick archived unpaid stop", seed, tick);
  check(
    "tick archived unpaid stop: archived servers with no open plan stop",
    expected.servers.every((row) => row.desired_state === "stopped" && row.observed_error === "plan_ended"),
  );
  const race = await ordered(seed);
  race.hooks.main = async (query) => {
    if (query.includes("json_group_array(DISTINCT server_id)")) subscription(race, "d2", "active");
  };
  await tick(race);
  check(
    "tick archived unpaid stop: a plan that the main read finds keeps its server",
    serverRow(race, "d1").desired_state === "stopped" && serverRow(race, "d2").desired_state === "running",
  );
  race.close();
  const late = await ordered(seed);
  late.hooks.host = async (query) => {
    if (query.includes("server_id NOT IN (SELECT value FROM json_each(?))")) subscription(late, "d2", "active");
  };
  await tick(late);
  check(
    "tick archived unpaid stop: a plan that opens after the main read does not stop the stop",
    serverRow(late, "d1").desired_state === "stopped" && serverRow(late, "d2").desired_state === "stopped",
  );
  late.hooks.host = null;
  await run(late.service.onSubscriptionSynced(syncFor("d2")));
  check(
    "tick archived unpaid stop: a later sync of the new plan starts the server again and keeps the plan",
    serverRow(late, "d2").desired_state === "running" && late.billing.cancelled.length === 0,
    { row: serverRow(late, "d2"), cancelled: late.billing.cancelled },
  );
  late.close();
  const stops = await ordered(seed);
  stops.hooks.host = stopAt("server_id NOT IN (SELECT value FROM json_each(?))");
  const exit = await tick(stops);
  const unchanged = serverRow(stops, "d1").desired_state === "running";
  stops.hooks.host = null;
  await tick(stops);
  check(
    "tick archived unpaid stop: when the Worker stops before the host write, nothing changes and the next tick stops the servers",
    Exit.isFailure(exit) && unchanged && serverRow(stops, "d1").desired_state === "stopped",
  );
  stops.close();
}

async function deleteExpired() {
  const ended = NOW - OPERATOR_HOST_DATA_KEPT_MS - 1_000;
  const seed = (state: World) => {
    server(state, "e1", {
      provider_template: null,
      desired_state: "stopped",
      observed_state: "stopped",
      plan_ended_at: ended,
    });
    archive(state, "e1");
    subscription(state, "e1", "canceled", { current_period_end: ended });
  };
  const expected = await parity("#deleteExpired", seed, tick);
  check(
    "#deleteExpired: a server with pool data and an ended plan is deleted",
    expected.servers[0]?.observed_state === "deleted",
  );
  const race = await ordered(seed);
  race.hooks.main = async (query) => {
    if (query.includes("SELECT 1 AS open FROM billing_subscriptions"))
      insert(race.main, "billing_subscriptions", {
        stripe_subscription_id: "sub_e1_new",
        user_id: OWNER,
        stripe_customer_id: "cus_owner",
        server_id: "e1",
        plan: "starter",
        interval: "month",
        currency: "usd",
        amount: 900,
        status: "active",
        current_period_end: NOW + 30 * DAY,
        cancel_at_period_end: 0,
        updated_at: NOW,
      });
  };
  await tick(race);
  check(
    "#deleteExpired: a new plan that the main read finds stops the delete",
    serverRow(race, "e1").desired_state === "stopped",
  );
  race.close();
  const late = await ordered(seed);
  late.hooks.host = async (query) => {
    if (query.includes("plan_ended_at = ?\n         AND lifecycle_token = ?"))
      subscription(late, "e1_new", "active", { server_id: "e1" });
  };
  await tick(late);
  late.hooks.host = null;
  const lateDeleted = serverRow(late, "e1").observed_state === "deleted";
  await run(late.service.onSubscriptionSynced({ ...syncFor("e1"), subscriptionId: "sub_e1_new" }));
  check(
    "#deleteExpired: a plan that opens after the main read does not stop the delete, and a later sync cancels it",
    lateDeleted && same(late.billing.cancelled, ["sub_e1_new"]),
    { row: serverRow(late, "e1"), cancelled: late.billing.cancelled },
  );
  late.close();
  const stops = await ordered(seed);
  stops.hooks.host = stopAt("plan_ended_at = ?\n         AND lifecycle_token = ?");
  await tick(stops);
  const unchanged = serverRow(stops, "e1").desired_state === "stopped";
  stops.hooks.host = null;
  await tick(stops);
  check(
    "#deleteExpired: when the Worker stops before the host write, nothing changes and the next tick deletes the server",
    unchanged && serverRow(stops, "e1").observed_state === "deleted",
  );
  stops.close();
}

async function deleteForRefund() {
  const seed = (state: World) => {
    session(state, "sess_f1");
    server(state, "f1", { provider_sandbox_id: "bx_f1", auth_session_id: "sess_f1" });
    subscription(state, "f1", "canceled");
    server(state, "f2", { provider_sandbox_id: "bx_f2" });
    subscription(state, "f2", "active");
  };
  const refund = (state: World, serverId: string) => run(state.service.deleteForRefund({ userId: OWNER, serverId }));
  const act: Act = async (state) => {
    const first = await refund(state, "f1");
    const second = await refund(state, "f2");
    return Exit.isFailure(first) ? first : second;
  };
  const expected = await parity("deleteForRefund", seed, act);
  const deleted = expected.servers.find((row) => row.server_id === "f1");
  const kept = expected.servers.find((row) => row.server_id === "f2");
  check(
    "deleteForRefund: a refunded server is deleted, and an open plan on the main D1 keeps a server",
    deleted?.observed_state === "deleted" && kept?.desired_state === "running",
  );
  const race = await ordered(seed);
  race.hooks.main = async (query) => {
    if (query.includes("SELECT 1 AS open FROM billing_subscriptions"))
      race.main.prepare("UPDATE billing_subscriptions SET status = 'active' WHERE server_id = 'f1'").run();
  };
  await refund(race, "f1");
  check(
    "deleteForRefund: a plan that the main read finds keeps the server",
    serverRow(race, "f1").desired_state === "running" && serverRow(race, "f1").lifecycle_token === null,
  );
  race.close();
  const late = await ordered(seed);
  late.hooks.host = async (query) => {
    if (query.startsWith("UPDATE hosted_servers SET desired_state = 'deleted'"))
      late.main.prepare("UPDATE billing_subscriptions SET status = 'active' WHERE server_id = 'f1'").run();
  };
  await refund(late, "f1");
  late.hooks.host = null;
  const lateDeleted = serverRow(late, "f1").observed_state === "deleted";
  await run(late.service.onSubscriptionSynced(syncFor("f1")));
  check(
    "deleteForRefund: a plan that opens after the main read does not stop the delete, and a later sync cancels it",
    lateDeleted && same(late.billing.cancelled, ["sub_f1"]),
    { row: serverRow(late, "f1"), cancelled: late.billing.cancelled },
  );
  late.close();
  const stops = await ordered(seed);
  stops.hooks.host = async (query) => {
    if (query.startsWith("UPDATE hosted_servers SET desired_state = 'deleted'")) throw new Error("Worker stopped");
  };
  const exit = await refund(stops, "f1");
  const unchanged =
    serverRow(stops, "f1").desired_state === "running" && serverRow(stops, "f1").lifecycle_token === null;
  stops.hooks.host = null;
  await refund(stops, "f1");
  check(
    "deleteForRefund: when the Worker stops before the host write, nothing changes and a retry deletes the server",
    Exit.isFailure(exit) && unchanged && serverRow(stops, "f1").observed_state === "deleted",
  );
  stops.close();
}

function claimSessionChanges(state: World, serverId: string, text: string) {
  state.hooks.host = async (query) => {
    if (!query.includes(text)) return;
    session(state, "sess_new");
    state.host.prepare("UPDATE hosted_servers SET auth_session_id = 'sess_new' WHERE server_id = ?").run(serverId);
  };
}

async function wake() {
  const seed = (state: World) => {
    session(state, "sess_g1", { revoked_at: NOW - HOUR });
    server(state, "g1", {
      provider_sandbox_id: "bx_g1",
      auth_session_id: "sess_g1",
      observed_state: "stopped",
      claim_token_hash: "old-claim",
      claim_expires_at: NOW + HOUR,
      updated_at: OLD,
    });
    subscription(state, "g1", "active");
    session(state, "sess_g2");
    server(state, "g2", {
      provider_sandbox_id: "bx_g2",
      auth_session_id: "sess_g2",
      observed_state: "stopped",
      claim_token_hash: "old-claim-2",
      claim_expires_at: NOW + HOUR,
      updated_at: OLD,
    });
    subscription(state, "g2", "active");
  };
  const expected = await parity("#wake", seed, tick);
  const reopened = expected.servers.find((row) => row.server_id === "g1");
  const kept = expected.servers.find((row) => row.server_id === "g2");
  check(
    "#wake: a revoked session opens a new claim, and a live session keeps the claim",
    reopened?.observed_state === "waking" &&
      reopened.claim_token_hash !== "old-claim" &&
      kept?.observed_state === "waking" &&
      kept.claim_token_hash === "old-claim-2",
  );
  const race = await ordered(seed);
  claimSessionChanges(race, "g1", "observed_state = 'waking'");
  await tick(race);
  check(
    "#wake: a session that changes between the main read and the host write keeps the claim",
    serverRow(race, "g1").observed_state === "waking" && serverRow(race, "g1").claim_token_hash === "old-claim",
  );
  race.close();
  const stops = await ordered(seed);
  stops.hooks.host = stopAt("observed_state = 'waking'");
  await tick(stops);
  const unchanged = serverRow(stops, "g1").observed_state === "stopped";
  stops.hooks.host = null;
  await tick(stops);
  check(
    "#wake: when the Worker stops before the host write, nothing changes and the next tick wakes the server",
    unchanged && serverRow(stops, "g1").observed_state === "waking",
  );
  stops.close();
}

function syncFor(serverId: string, currency: "usd" | "eur" = "usd") {
  return {
    subscriptionId: `sub_${serverId}`,
    userId: OWNER,
    serverId,
    status: "active" as const,
    plan: "starter" as const,
    interval: "month" as const,
    currency,
    storageTier: 0 as const,
  };
}

async function provision() {
  const seed = (state: World) => {
    session(state, "sess_h1", { revoked_at: NOW - HOUR });
    server(state, "h1", { observed_state: "awaiting_payment", provider_template: null, auth_session_id: "sess_h1" });
    subscription(state, "h1", "active");
  };
  const act: Act = (state) => run(state.service.onSubscriptionSynced(syncFor("h1")));
  const expected = await parity("#provision", seed, act);
  check(
    "#provision: a paid server gets a Boat sandbox and a new claim",
    expected.servers[0]?.provider_sandbox_id === "bx_h1" && expected.servers[0]?.claim_token_hash !== null,
  );
  const stops = await ordered(seed);
  stops.hooks.host = stopAt("observed_state = 'creating', last_wake_reason = 'create'");
  const exit = await act(stops);
  const unchanged = serverRow(stops, "h1").observed_state === "awaiting_payment";
  stops.hooks.host = null;
  await act(stops);
  check(
    "#provision: when the Worker stops before the host write, nothing changes and a retry provisions the server",
    Exit.isFailure(exit) && unchanged && serverRow(stops, "h1").provider_sandbox_id === "bx_h1",
  );
  stops.close();
}

async function adopt() {
  const seed = (state: World) => {
    session(state, "sess_m1", { revoked_at: NOW - HOUR });
    server(state, "m1", { observed_state: "awaiting_payment", provider_template: null, auth_session_id: "sess_m1" });
    subscription(state, "m1", "active");
    state.hooks.created = () =>
      state.host
        .prepare(
          "UPDATE hosted_servers SET observed_state = 'error', observed_error = 'provider_error' WHERE server_id = 'm1'",
        )
        .run();
  };
  const act: Act = (state) => run(state.service.onSubscriptionSynced(syncFor("m1")));
  const expected = await parity("#adopt", seed, act);
  check(
    "#adopt: a server that failed while Boat made its sandbox adopts the sandbox",
    expected.servers[0]?.provider_sandbox_id === "bx_m1" && expected.servers[0]?.observed_state === "starting",
  );
  const race = await ordered(seed);
  const claimBefore = () => serverRow(race, "m1").claim_token_hash;
  let claimAtAdopt: unknown = null;
  race.hooks.host = async (query) => {
    if (!query.includes("observed_state = 'error' AND provider_sandbox_id IS NULL")) return;
    claimAtAdopt = claimBefore();
    session(race, "sess_new");
    race.host.prepare("UPDATE hosted_servers SET auth_session_id = 'sess_new' WHERE server_id = 'm1'").run();
  };
  await act(race);
  check(
    "#adopt: a session that changes between the main read and the host write keeps the claim",
    serverRow(race, "m1").provider_sandbox_id === "bx_m1" && serverRow(race, "m1").claim_token_hash === claimAtAdopt,
  );
  race.close();
  const stops = await ordered(seed);
  stops.hooks.host = stopAt("observed_state = 'error' AND provider_sandbox_id IS NULL");
  await act(stops);
  check(
    "#adopt: when the Worker stops before the host write, the server stays in error with no sandbox, as when the batch write fails",
    serverRow(stops, "m1").observed_state === "error" && serverRow(stops, "m1").provider_sandbox_id === null,
  );
  stops.close();
}

async function assignPoolMachine() {
  const seed = (state: World) => {
    server(state, "k1", { observed_state: "awaiting_payment", provider_template: null, currency: "eur" });
    subscription(state, "k1", "active", { currency: "eur" });
    insert(state.host, "operator_hosts", {
      host_id: "leaseweb:1",
      location: "AMS-01",
      product: "VPS01",
      added_at: NOW - DAY,
      assign_token_hash: "assign-hash",
      seen_at: NOW - MINUTE,
    });
  };
  const act: Act = (state) => run(state.service.onSubscriptionSynced(syncFor("k1", "eur")));
  const expected = await parity("#assignPoolMachine", seed, act);
  check(
    "#assignPoolMachine: a paid server gets the ready pool machine",
    expected.servers[0]?.operator_host === "leaseweb:1" && expected.servers[0]?.observed_state === "starting",
  );
  const race = await ordered(seed);
  claimSessionChanges(race, "k1", "UPDATE hosted_servers SET operator_host = ?");
  await act(race);
  check(
    "#assignPoolMachine: a live session that appears between the main read and the host write stops the assignment",
    serverRow(race, "k1").operator_host === null,
  );
  race.close();
  const stops = await ordered(seed);
  stops.hooks.host = stopAt("UPDATE hosted_servers SET operator_host = ?");
  await act(stops);
  const row = serverRow(stops, "k1");
  check(
    "#assignPoolMachine: when the Worker stops before the host write, the machine stays free and the server gets a Boat sandbox",
    row.operator_host === null &&
      row.provider_sandbox_id === "bx_k1" &&
      rows(stops.host, "SELECT assign_token_hash FROM operator_hosts")[0]?.assign_token_hash === "assign-hash",
    row,
  );
  stops.close();
}

async function redeemClaim() {
  const claimHash = await Effect.runPromise(sha256(CLAIM));
  const seed = (state: World) => {
    session(state, "sess_i1");
    server(state, "i1", {
      provider_sandbox_id: "bx_i1",
      auth_session_id: "sess_i1",
      claim_token_hash: claimHash,
      claim_expires_at: NOW + HOUR,
    });
  };
  const redeem = (state: World) => run(state.service.redeemClaim(CLAIM));
  const expected = await parity("redeemClaim", seed, redeem);
  check(
    "redeemClaim: the server gets a new live session and the old session is revoked",
    expected.servers[0]?.auth_session_id === "new:live" &&
      expected.sessions.some((row) => row.includes('"id":"sess_i1"') && !row.includes('"revoked_at":null')),
  );
  const liveSessions = (state: World) =>
    rows(
      state.main,
      "SELECT id FROM auth_sessions WHERE revoked_at IS NULL AND expires_at > ? AND id != ?",
      NOW,
      STALE_SESSION,
    ).length;
  const firstFails = await ordered(seed);
  firstFails.hooks.main = stopAt("INSERT INTO auth_sessions");
  const firstExit = await redeem(firstFails);
  const untouched = sessionState(firstFails, "sess_i1") === "sess_i1:live" && liveSessions(firstFails) === 1;
  firstFails.hooks.main = null;
  const firstRetry = await redeem(firstFails);
  check(
    "redeemClaim: when step 1 fails, nothing changes and a retry redeems the claim",
    Exit.isFailure(firstExit) &&
      untouched &&
      firstFails.notices.flushes === 1 &&
      Exit.isSuccess(firstRetry) &&
      sessionState(firstFails, serverRow(firstFails, "i1").auth_session_id) === "new:live",
  );
  firstFails.close();
  for (const [step, side, text] of [
    ["after step 1", "host", "claim_redeemed_at = COALESCE(claim_redeemed_at, ?)"],
    ["after step 2", "main", "UPDATE auth_sessions SET expires_at = ?"],
  ] as const) {
    const state = await ordered(seed);
    state.hooks[side] = stopAt(text);
    const exit = await redeem(state);
    const between = {
      server: sessionState(state, serverRow(state, "i1").auth_session_id),
      old: sessionState(state, "sess_i1"),
      live: liveSessions(state),
      flushes: state.notices.flushes,
    };
    state.hooks[side] = null;
    const retry = await redeem(state);
    check(
      `redeemClaim: when the Worker stops ${step}, no session is live and a retry redeems the claim`,
      Exit.isFailure(exit) &&
        between.old === "sess_i1:revoked" &&
        between.live === 0 &&
        between.flushes === 1 &&
        Exit.isSuccess(retry) &&
        sessionState(state, serverRow(state, "i1").auth_session_id) === "new:live" &&
        liveSessions(state) === 1,
      between,
    );
    state.close();
  }
  const lost = await ordered(seed);
  lost.hooks.host = async (query) => {
    if (query.includes("claim_redeemed_at = COALESCE(claim_redeemed_at, ?)"))
      lost.host.prepare("UPDATE hosted_servers SET claim_token_hash = 'other-claim' WHERE server_id = 'i1'").run();
  };
  const lostExit = await redeem(lost);
  check(
    "redeemClaim: when step 2 changes no row, the revoke of step 1 is sent at once and the claim is refused",
    Exit.isFailure(lostExit) &&
      sessionState(lost, "sess_i1") === "sess_i1:revoked" &&
      liveSessions(lost) === 0 &&
      lost.notices.flushes === 1,
    { flushes: lost.notices.flushes },
  );
  lost.close();
  const moved = await ordered(seed);
  moved.hooks.host = async (query) => {
    if (query.includes("claim_redeemed_at = COALESCE(claim_redeemed_at, ?)"))
      moved.host.prepare("UPDATE hosted_servers SET owner_user_id = 'other' WHERE server_id = 'i1'").run();
  };
  const movedExit = await redeem(moved);
  check(
    "redeemClaim: when the owner changes before step 2, the claim is refused and the revoke of step 1 is sent",
    Exit.isFailure(movedExit) &&
      serverRow(moved, "i1").claim_redeemed_at === null &&
      sessionState(moved, "sess_i1") === "sess_i1:revoked" &&
      liveSessions(moved) === 0 &&
      moved.notices.flushes === 1,
    { flushes: moved.notices.flushes },
  );
  moved.close();
  const poolSeed = (state: World) => {
    insert(state.host, "operator_hosts", {
      host_id: "leaseweb:2",
      location: "AMS-01",
      product: "VPS01",
      added_at: NOW - DAY,
      assign_token_hash: "assign-hash",
      seen_at: NOW - MINUTE,
    });
    server(state, "i2", {
      provider_template: null,
      operator_host: "leaseweb:2",
      observed_state: "starting",
      last_wake_reason: "create",
      start_requested_at: NOW - MINUTE,
      claim_token_hash: claimHash,
      claim_expires_at: NOW + HOUR,
    });
  };
  const pool = await parity("redeemClaim on a pool machine", poolSeed, redeem);
  check(
    "redeemClaim on a pool machine: the server runs and the machine assign token is cleared",
    pool.servers[0]?.observed_state === "running" && pool.operatorHosts[0]?.assign_token_hash === null,
  );
  const custom = await ordered((state) => {
    poolSeed(state);
    state.host.prepare("UPDATE hosted_servers SET configuration = ? WHERE server_id = 'i2'").run("AMS-01.24.500.usd");
    subscription(state, "i2", "active");
  });
  const queued = () => rows(custom.main, "SELECT status FROM custom_server_ready_emails WHERE server_id = 'i2'");
  custom.hooks.main = stopAt("UPDATE auth_sessions SET expires_at = ?");
  const interrupted = await redeem(custom);
  const beforeRetry = queued();
  custom.hooks.main = null;
  const recovered = await redeem(custom);
  const repeated = await redeem(custom);
  check(
    "redeemClaim queues one custom server notice when activation fails after the host write and the claim retries",
    Exit.isFailure(interrupted) &&
      beforeRetry.length === 0 &&
      Exit.isSuccess(recovered) &&
      Exit.isSuccess(repeated) &&
      same(queued(), [{ status: "pending" }]),
    { beforeRetry, afterRetry: queued() },
  );
  custom.close();
}

async function reuseUnpaid() {
  const key = "create-key-after-the-paid-checkout";
  const user = {
    id: OWNER,
    email: `${OWNER}@example.test`,
    name: null,
    avatarUrl: null,
    analyticsEnabled: null,
    chatColor: null,
  };
  const input = { name: "Server", plan: "starter", interval: "month", currency: "usd" };
  const seed = (state: World) =>
    server(state, "k1", {
      provider_template: null,
      observed_state: "awaiting_payment",
      checkout_session_id: "cs_k1",
      idempotency_key: "first-create-key-of-k1",
    });
  const create = (state: World) =>
    run(state.service.create(user, input, key, { target: "web", origin: "https://openbot.test" }));
  const expected = await parity("create on an unpaid server with a paid checkout", seed, create);
  check(
    "create on an unpaid server with a paid checkout: the server gets the new idempotency key",
    expected.servers.length === 1 && expected.servers[0]?.idempotency_key === key,
  );
  const state = await ordered(seed);
  const first = await create(state);
  const retry = await create(state);
  check(
    "create on an unpaid server with a paid checkout: a retry with the same key gives the same server",
    Exit.isSuccess(first) &&
      Exit.isSuccess(retry) &&
      rows(state.host, "SELECT server_id FROM hosted_servers").length === 1 &&
      serverRow(state, "k1").idempotency_key === key,
  );
  state.close();
}

async function reportActivity() {
  const tokenHash = await Effect.runPromise(sha256(ACTIVITY_TOKEN));
  const seed = (state: World) => {
    session(state, "sess_j1", { token_hash: tokenHash });
    server(state, "j1", { provider_sandbox_id: "bx_j1", auth_session_id: "sess_j1" });
  };
  const report = (state: World) =>
    run(state.service.reportActivity(ACTIVITY_TOKEN, "j1", { inUse: true, nextRunAt: NOW + HOUR }));
  const expected = await parity("reportActivity", seed, report);
  check(
    "reportActivity: the activity and the next run are written",
    expected.servers[0]?.last_active_at === NOW && expected.servers[0]?.next_run_at === NOW + HOUR,
  );
  await parity(
    "reportActivity with a revoked session",
    (state) => {
      seed(state);
      state.main.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE id = 'sess_j1'").run(NOW - HOUR);
    },
    async (state) => {
      const exit = await report(state);
      check(
        `reportActivity with a revoked session: refused (${state.ordered ? "ordered" : "batch"})`,
        Exit.isFailure(exit),
      );
      return exit;
    },
  );
  const stops = await ordered(seed);
  stops.hooks.host = stopAt("RETURNING server_id");
  const exit = await report(stops);
  const unchanged = serverRow(stops, "j1").last_active_at === null;
  stops.hooks.host = null;
  await report(stops);
  check(
    "reportActivity: when the Worker stops before the host write, nothing changes and a retry writes the activity",
    Exit.isFailure(exit) && unchanged && serverRow(stops, "j1").last_active_at === NOW,
  );
  stops.close();
}

async function hostTableScanWorks() {
  const state = world(false);
  session(state, "sess_c1");
  server(state, "c1", { provider_sandbox_id: "bx_c1", auth_session_id: "sess_c1", desired_state: "deleted" });
  state.mainQueries.length = 0;
  session(state, "sess_d");
  server(state, "x1", { observed_state: "awaiting_payment", provider_template: null, updated_at: OLD });
  archive(state, "x1");
  await tick(state);
  check("the host table scan sees the batch statements that name a host table", hostNamed(state).length > 0);
  state.close();
}

async function requestPlanMove() {
  const seed = (status: string) => (state: World) => {
    insert(state.host, "operator_hosts", {
      host_id: "leaseweb:3",
      location: "AMS-01",
      product: "VPS01",
      added_at: NOW - DAY,
      seen_at: NOW - MINUTE,
    });
    server(state, "m1", {
      plan: "standard",
      size: HOSTED_PLAN_SIZE.standard,
      provider_template: null,
      operator_host: "leaseweb:3",
    });
    subscription(state, "m1", status, { plan: "standard" });
  };
  const move = (state: World) => run(state.plans.requestPlanMove(OWNER, { subscriptionId: "sub_m1" }));
  const expected = await compare("requestPlanMove", seed("active"), move, planSnapshot);
  check("requestPlanMove: the move request is written", expected.servers[0]?.move_requested_at === NOW, expected);
  const refused = await compare(
    "requestPlanMove with a canceled subscription",
    seed("canceled"),
    async (state) => {
      const exit = await move(state);
      check(
        `requestPlanMove with a canceled subscription: refused (${state.ordered ? "ordered" : "batch"})`,
        failureCode(exit) === "plan_change_unavailable",
      );
      return exit;
    },
    planSnapshot,
  );
  check(
    "requestPlanMove with a canceled subscription: nothing is written",
    refused.servers[0]?.move_requested_at === null,
  );
  for (const [step, side, text] of [
    ["before the main read", "main", "SELECT server_id FROM billing_subscriptions"],
    ["before the host write", "host", "move_requested_at = COALESCE"],
  ] as const) {
    const state = await ordered(seed("active"));
    state.hooks[side] = stopAt(text);
    const exit = await move(state);
    const unchanged = serverRow(state, "m1").move_requested_at === null;
    state.hooks[side] = null;
    const retry = await move(state);
    check(
      `requestPlanMove: when the Worker stops ${step}, nothing is written and a retry writes the request`,
      Exit.isFailure(exit) && unchanged && Exit.isSuccess(retry) && serverRow(state, "m1").move_requested_at === NOW,
    );
    state.close();
  }
  const raced = await ordered(seed("active"));
  raced.hooks.host = async (query) => {
    if (!query.includes("move_requested_at = COALESCE")) return;
    raced.hooks.host = null;
    raced.main
      .prepare("UPDATE billing_subscriptions SET status = 'canceled' WHERE stripe_subscription_id = 'sub_m1'")
      .run();
  };
  const racedExit = await move(raced);
  check(
    "requestPlanMove: a cancel between the main read and the host write acts as a cancel just after the request",
    Exit.isSuccess(racedExit) && serverRow(raced, "m1").move_requested_at === NOW,
  );
  raced.close();
  const handedOn = await ordered(seed("active"));
  handedOn.hooks.host = async (query) => {
    if (!query.includes("move_requested_at = COALESCE")) return;
    handedOn.hooks.host = null;
    handedOn.host.prepare("UPDATE hosted_servers SET owner_user_id = 'other' WHERE server_id = 'm1'").run();
  };
  const handedOnExit = await move(handedOn);
  check(
    "requestPlanMove: an owner change between the main read and the host write writes no move request",
    Exit.isFailure(handedOnExit) && serverRow(handedOn, "m1").move_requested_at === null,
    { failure: failureCode(handedOnExit) },
  );
  handedOn.close();
}

async function issueTransferredOwnerSession() {
  const machineHash = await Effect.runPromise(sha256(MACHINE_TOKEN));
  const previousHash = await Effect.runPromise(sha256(PREVIOUS_TOKEN));
  const seed = (state: World) => {
    insert(state.main, "users", {
      id: "from",
      identity_key: "email:from@example.test",
      email: "from@example.test",
      created_at: 1,
      updated_at: 1,
    });
    remoteHost(state, "h1", machineHash);
    session(state, "sess_old", { user_id: "from" });
    session(state, "sess_prev", { token_hash: previousHash });
    session(state, "sess_keep");
    insert(state.host, "remote_owner_transfers", {
      transfer_id: "t1",
      host_id: "h1",
      from_user_id: "from",
      to_email: `${OWNER}@example.test`,
      to_user_id: OWNER,
      status: "accepted",
      created_at: NOW - HOUR,
      expires_at: NOW + DAY,
      updated_at: NOW - MINUTE,
      host_session_id: "sess_old",
    });
  };
  const issue = (state: World) => run(state.remote.issueTransferredOwnerSession("h1", MACHINE_TOKEN, PREVIOUS_TOKEN));
  const expected = await compare("issueTransferredOwnerSession", seed, issue, remoteSnapshot);
  check(
    "issueTransferredOwnerSession: the old sessions are revoked and the transfer names the one new live session",
    same(expected.known, ["sess_keep:live", "sess_old:revoked", "sess_prev:revoked"]) &&
      expected.transfers[0]?.host_session_id === "new:live" &&
      expected.liveNew === 1,
    expected,
  );
  for (const [step, side, text] of [
    ["after step 1", "host", "UPDATE remote_owner_transfers SET host_session_id"],
    ["after step 2", "main", "UPDATE auth_sessions SET expires_at = ?"],
  ] as const) {
    const state = await ordered(seed);
    state.hooks[side] = stopAt(text);
    const exit = await issue(state);
    const between = remoteSnapshot(state);
    state.hooks[side] = null;
    const retry = await issue(state);
    const after = remoteSnapshot(state);
    check(
      `issueTransferredOwnerSession: when the Worker stops ${step}, no new session is live and a retry issues one`,
      Exit.isFailure(exit) &&
        between.liveNew === 0 &&
        between.known[1] === "sess_old:revoked" &&
        Exit.isSuccess(retry) &&
        after.transfers[0]?.host_session_id === "new:live" &&
        after.liveNew === 1,
      { between, after },
    );
    state.close();
  }
  const stale = await ordered(seed);
  let newer: Promise<Exit.Exit<unknown, unknown>> | null = null;
  stale.hooks.host = async (query) => {
    if (!query.includes("UPDATE remote_owner_transfers SET host_session_id")) return;
    stale.hooks.host = null;
    newer = issue(stale);
    await newer;
  };
  const older = await issue(stale);
  const newerExit = newer ? await newer : null;
  const staleState = remoteSnapshot(stale);
  check(
    "issueTransferredOwnerSession: a stale call gets 409 and the newer session stays live",
    failureCode(older) === "owner_session_superseded" &&
      newerExit !== null &&
      Exit.isSuccess(newerExit) &&
      staleState.transfers[0]?.host_session_id === "new:live" &&
      staleState.liveNew === 1,
    staleState,
  );
  stale.close();
  const carol = (state: World) =>
    insert(state.main, "users", {
      id: "carol",
      identity_key: "email:carol@example.test",
      email: "carol@example.test",
      created_at: 1,
      updated_at: 1,
    });
  const secondTransfer = (state: World) =>
    insert(state.host, "remote_owner_transfers", {
      transfer_id: "t2",
      host_id: "h1",
      from_user_id: OWNER,
      to_email: "carol@example.test",
      to_user_id: "carol",
      status: "accepted",
      created_at: NOW - MINUTE,
      expires_at: NOW + DAY,
      updated_at: NOW,
      host_session_id: null,
    });
  const handedOn = await ordered((state) => {
    seed(state);
    carol(state);
    secondTransfer(state);
    state.host.prepare("UPDATE remote_hosts SET owner_user_id = 'carol' WHERE host_id = 'h1'").run();
  });
  handedOn.main
    .prepare("UPDATE remote_hosts SET owner_user_id = ?, machine_token_hash = ? WHERE host_id = 'h1'")
    .run(OWNER, machineHash);
  const handedOnExit = await issue(handedOn);
  const handedOnState = remoteSnapshot(handedOn);
  const handedOnTransfers = Object.fromEntries(
    handedOnState.transfers.map((row) => [String(row.transfer_id), row.host_session_id]),
  );
  check(
    "issueTransferredOwnerSession: after A to B and then B to C, with the main D1 still saying B, the session goes to C",
    Exit.isSuccess(handedOnExit) &&
      handedOnTransfers.t2 === "new:live" &&
      handedOnTransfers.t1 === "sess_old:live" &&
      handedOnState.liveNew === 1 &&
      rows(
        handedOn.main,
        "SELECT user_id FROM auth_sessions WHERE id NOT LIKE 'sess_%' AND revoked_at IS NULL AND expires_at > ?",
        NOW,
      )[0]?.user_id === "carol",
    { handedOnState, handedOnExit },
  );
  handedOn.close();
  const moved = await ordered((state) => {
    seed(state);
    carol(state);
  });
  moved.hooks.host = async (query) => {
    if (!query.includes("UPDATE remote_owner_transfers SET host_session_id")) return;
    moved.hooks.host = null;
    secondTransfer(moved);
    moved.host.prepare("UPDATE remote_hosts SET owner_user_id = 'carol' WHERE host_id = 'h1'").run();
  };
  const movedExit = await issue(moved);
  const between = remoteSnapshot(moved);
  const movedRetry = await issue(moved);
  const movedAfter = remoteSnapshot(moved);
  const movedTransfers = Object.fromEntries(
    movedAfter.transfers.map((row) => [String(row.transfer_id), row.host_session_id]),
  );
  check(
    "issueTransferredOwnerSession: a B to C change before the host write gets 409 for B, and a retry gives the session to C",
    failureCode(movedExit) === "owner_session_superseded" &&
      between.liveNew === 0 &&
      Exit.isSuccess(movedRetry) &&
      movedTransfers.t1 === "sess_old:revoked" &&
      movedTransfers.t2 === "new:live" &&
      movedAfter.liveNew === 1,
    { between, movedAfter },
  );
  moved.close();
  const noticed = await ordered((state) => {
    seed(state);
    carol(state);
  });
  noticed.hooks.host = async (query) => {
    if (!query.includes("UPDATE remote_owner_transfers SET host_session_id")) return;
    noticed.hooks.host = null;
    secondTransfer(noticed);
    noticed.host.prepare("UPDATE remote_hosts SET owner_user_id = 'carol' WHERE host_id = 'h1'").run();
  };
  const noticedExit = await run(noticed.noticed.issueTransferredOwnerSession("h1", MACHINE_TOKEN, PREVIOUS_TOKEN));
  check(
    "issueTransferredOwnerSession: a 409 after the revoke sends the session notice for the owner and the old owner",
    failureCode(noticedExit) === "owner_session_superseded" &&
      [OWNER, "from"].every((userId) => noticed.synced.includes(userId)),
    { synced: noticed.synced, failure: failureCode(noticedExit) },
  );
  noticed.close();
}

async function startSession() {
  const seed = (fields: Record<string, SQLInputValue>) => (state: World) => {
    remoteHost(state, "h2");
    insert(state.host, "remote_memberships", {
      membership_id: "mem_s",
      host_id: "h2",
      user_id: OWNER,
      role: "owner",
      status: "active",
      created_at: NOW - DAY,
      updated_at: NOW - DAY,
    });
    session(state, "sess_s", fields);
    insert(state.host, "remote_sessions", {
      session_id: "rs_old",
      host_id: "h2",
      user_id: OWNER,
      membership_id: "mem_s",
      started_at: NOW - DAY,
      expires_at: NOW - HOUR,
      auth_session_hash: "hash-other",
    });
  };
  const start = (state: World) => run(state.remote.startSession(OWNER, "h2", "hash-sess_s"));
  const activeRows = (state: World) =>
    rows(
      state.host,
      "SELECT session_id, expires_at FROM remote_sessions WHERE ended_at IS NULL AND auth_session_hash = 'hash-sess_s'",
    );
  const expected = await compare("startSession", seed({}), start, remoteSnapshot);
  check(
    "startSession: the expired row is ended and one new session starts",
    expected.remoteSessions.length === 2 &&
      expected.remoteSessions[0]?.session_id === "rs_old" &&
      expected.remoteSessions[0]?.ended_at === NOW &&
      expected.remoteSessions[1]?.session_id === "new" &&
      expected.remoteSessions[1]?.ended_at === null &&
      expected.remoteSessions[1]?.expires_at === PERSISTENT_SESSION_EXPIRES_AT,
    expected.remoteSessions,
  );
  const revoked = await compare(
    "startSession with a revoked account session",
    seed({ revoked_at: NOW - HOUR }),
    async (state) => {
      const exit = await start(state);
      check(
        `startSession with a revoked account session: 401 (${state.ordered ? "ordered" : "batch"})`,
        failureCode(exit) === "auth_session_revoked",
      );
      return exit;
    },
    remoteSnapshot,
  );
  check(
    "startSession with a revoked account session: no session starts",
    revoked.remoteSessions.every((row) => row.session_id === "rs_old"),
    revoked.remoteSessions,
  );
  const raced = await ordered(seed({}));
  raced.hooks.host = async (query) => {
    if (!query.includes("INSERT OR IGNORE INTO remote_sessions")) return;
    raced.hooks.host = null;
    raced.main.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE id = 'sess_s'").run(NOW);
  };
  const racedExit = await start(raced);
  const racedRows = rows(raced.host, "SELECT ended_at FROM remote_sessions WHERE session_id <> 'rs_old'");
  check(
    "startSession: a revoke between the main read and the host insert ends the new row and gives 401",
    failureCode(racedExit) === "auth_session_revoked" && racedRows.length === 1 && racedRows[0]?.ended_at === NOW,
    racedRows,
  );
  raced.close();
  const stops = await ordered(seed({}));
  stops.hooks.host = stopAt("INSERT OR IGNORE INTO remote_sessions");
  const stopped = await start(stops);
  const none = activeRows(stops).length === 0;
  stops.hooks.host = null;
  const retried = await start(stops);
  check(
    "startSession: when the Worker stops before the host insert, no session starts and a retry starts one",
    Exit.isFailure(stopped) && none && Exit.isSuccess(retried) && activeRows(stops).length === 1,
  );
  stops.close();
  const late = await ordered(seed({}));
  let inserted = false;
  late.hooks.host = async (query) => {
    if (query.includes("INSERT OR IGNORE INTO remote_sessions")) inserted = true;
  };
  late.hooks.main = async (query) => {
    if (inserted && query.includes("SELECT 1 AS live FROM auth_sessions")) throw new Error("Worker stopped");
  };
  const lateExit = await start(late);
  const kept = activeRows(late);
  late.hooks.host = null;
  late.hooks.main = null;
  const lateRetry = await start(late);
  check(
    "startSession: when the Worker stops before the second main check, a retry returns the same live session",
    Exit.isFailure(lateExit) &&
      kept.length === 1 &&
      Exit.isSuccess(lateRetry) &&
      same(lateRetry.value, {
        sessionId: kept[0]?.session_id,
        hostId: "h2",
        expiresAt: PERSISTENT_SESSION_EXPIRES_AT,
      }) &&
      activeRows(late).length === 1,
    { kept, lateRetry },
  );
  late.close();
}

await hostTableScanWorks();
await keepScheduledServer();
await deleteScheduled();
await finishDelete();
await stopArchivedUnpaid();
await deleteExpired();
await deleteForRefund();
await wake();
await provision();
await adopt();
await assignPoolMachine();
await redeemClaim();
await reuseUnpaid();
await reportActivity();
await requestPlanMove();
await issueTransferredOwnerSession();
await startSession();

const failed = checks.filter((entry) => !entry.passed);
await mkdir(OUT, { recursive: true });
await writeFile(
  join(OUT, "report.json"),
  `${JSON.stringify({ generatedAt: new Date().toISOString(), passed: failed.length === 0, checks }, null, 2)}\n`,
);
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
if (failed.length > 0) {
  for (const entry of failed) console.error(JSON.stringify(entry, null, 2).slice(0, 4000));
  process.exit(1);
}
