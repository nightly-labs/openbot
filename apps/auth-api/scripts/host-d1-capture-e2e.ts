import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { Effect, Schema } from "effect";
import { getPlatformProxy } from "wrangler";
import { NO_ACCOUNT_ANALYTICS } from "../src/server/account-analytics";
import { tickD1Split } from "../src/server/d1-split-copy";
import { setD1SplitDefer } from "../src/server/d1-split-mode";
import {
  type HostD1ModeBindings,
  hostD1,
  hostD1DisplayReads,
  hostD1Main,
  hostD1Mode,
  tickHostD1,
} from "../src/server/host-d1";
import { HOST_D1, HOST_D1_TABLES } from "../src/server/host-d1-tables";
import { observedD1, observedD1Session, primaryD1, replicaD1 } from "../src/server/observed-d1";
import { recordServerUsage } from "../src/server/server-usage";
import { truthAddBackCuts } from "../src/server/truth-add-back-cuts";
import { requireWorkerBindings } from "../src/server/types";
import { checkHostD1 } from "./host-d1-check";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const SOURCE = join(ROOT, "apps", "auth-api");
const OUT_DIR = join(ROOT, ".openbot-build", "host-d1-capture");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const MAIN_NAME = "openbot-auth-host-capture";
const HOST_NAME = "openbot-hosts-host-capture";
const USER_ID = "host-capture-user";
const TOKEN_HASH = "host-capture-token-hash";

interface Check {
  readonly name: string;
  readonly passed: boolean;
  readonly detail?: unknown;
}

type HostTick = Effect.Success<ReturnType<typeof tickHostD1>>;

interface ChangeRow {
  readonly table_name: string;
  readonly row_key: string;
}

const checks: Check[] = [];
const check = (name: string, passed: boolean, detail?: unknown) => {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
};

const sameList = (left: readonly string[], right: readonly string[]) =>
  left.length === right.length && left.every((value, index) => value === right[index]);

const sameChanges = (actual: readonly ChangeRow[], expected: readonly ChangeRow[]) =>
  actual.length === expected.length &&
  actual.every(
    (row, index) => row.table_name === expected[index]?.table_name && row.row_key === expected[index]?.row_key,
  );

const change = (table: string, ...key: string[]): ChangeRow => ({ table_name: table, row_key: JSON.stringify(key) });

const ProductionVars = Schema.Struct({ vars: Schema.Struct({ TRUTH_ADD_BACK_CUTS: Schema.String }) });
const productionCuts = Schema.decodeUnknownSync(Schema.fromJsonString(ProductionVars))(
  await readFile(join(SOURCE, "wrangler.jsonc"), "utf8"),
).vars.TRUTH_ADD_BACK_CUTS;
const productionCutsWithoutHost = productionCuts
  .split(",")
  .filter((name) => !name.startsWith("host-d1-"))
  .join(",");
const compareCuts = `${productionCutsWithoutHost},host-d1-compare`;

const deferred: Promise<void>[] = [];
setD1SplitDefer((work) => {
  deferred.push(work);
});
const settleDeferred = async () => {
  await Promise.all(deferred.splice(0));
};

function countingD1(
  database: D1Database,
  counter: { calls: number },
  beforePrepare?: (query: string) => void,
): D1Database {
  const counted = <T>(result: T): T => {
    counter.calls += 1;
    return result;
  };
  return {
    prepare: (query) => {
      beforePrepare?.(query);
      return counted(database.prepare(query));
    },
    batch: (statements) => counted(database.batch(statements)),
    exec: (query) => counted(database.exec(query)),
    withSession: (constraintOrBookmark) => counted(database.withSession(constraintOrBookmark)),
    dump: () => counted(database.dump()),
  };
}

function failingReadsD1(database: D1Database): D1Database {
  return {
    prepare: (query) =>
      database.prepare(query.includes("_d1_state") ? query : "SELECT host_id FROM host_d1_missing_table"),
    batch: (statements) => database.batch(statements),
    exec: (query) => database.exec(query),
    withSession: (constraintOrBookmark) => database.withSession(constraintOrBookmark),
    dump: () => database.dump(),
  };
}

const work = await mkdtemp(join(tmpdir(), "host-d1-capture-e2e-"));
const state = join(work, "state");
const config = join(work, "wrangler.jsonc");
await writeFile(
  config,
  JSON.stringify({
    name: "host-d1-capture-e2e",
    compatibility_date: "2026-08-18",
    compatibility_flags: ["nodejs_compat"],
    d1_databases: [
      {
        binding: "DB",
        database_name: MAIN_NAME,
        database_id: "host-capture-main",
        migrations_dir: join(SOURCE, "migrations"),
      },
      {
        binding: "HOST_DB",
        database_name: HOST_NAME,
        database_id: "host-capture-hosts",
        migrations_dir: join(SOURCE, "migrations-hosts"),
      },
    ],
  }),
);
for (const name of [MAIN_NAME, HOST_NAME]) {
  await run(WRANGLER, ["d1", "migrations", "apply", name, "--local", "--persist-to", state, "-c", config], {
    cwd: work,
    env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
    maxBuffer: 64 * 1024 * 1024,
  });
}
const proxy = await getPlatformProxy<{ DB: D1Database; HOST_DB: D1Database }>({
  configPath: config,
  persist: { path: join(state, "v3") },
  envFiles: [],
});

try {
  const main = proxy.env.DB;
  const hosts = proxy.env.HOST_DB;
  const sql = (query: string, ...values: (string | number | null)[]) => main.prepare(query).bind(...values);
  const exec = (query: string, ...values: (string | number | null)[]) => sql(query, ...values).run();
  const changes = async () =>
    (await main.prepare("SELECT table_name, row_key FROM host_d1_changes ORDER BY change_id").all<ChangeRow>()).results;
  const clearChanges = () => exec("DELETE FROM host_d1_changes");
  const setCapture = (enabled: 0 | 1, bypass: 0 | 1) =>
    exec("UPDATE host_d1_capture SET enabled = ?1, bypass = ?2 WHERE id = 1", enabled, bypass);
  const columnsOf = async (database: D1Database, table: string) =>
    (
      await database
        .prepare("SELECT name, pk FROM pragma_table_info(?1) ORDER BY cid")
        .bind(table)
        .all<{ name: string; pk: number }>()
    ).results;

  const insertHost = (hostId: string) =>
    exec(
      "INSERT INTO remote_hosts (host_id, owner_user_id, name, created_at, updated_at) VALUES (?1, ?2, 'Host', 1, 1)",
      hostId,
      USER_ID,
    );
  const insertMembership = (membershipId: string, hostId: string) =>
    exec(
      `INSERT INTO remote_memberships (membership_id, host_id, user_id, role, created_at, updated_at)
       VALUES (?1, ?2, ?3, 'owner', 1, 1)`,
      membershipId,
      hostId,
      USER_ID,
    );
  const writeParentAndChild = async (hostId: string, membershipId: string) => {
    await insertHost(hostId);
    await insertMembership(membershipId, hostId);
    await exec("UPDATE remote_hosts SET name = 'Renamed', updated_at = 2 WHERE host_id = ?1", hostId);
    await exec("UPDATE remote_memberships SET role = 'admin', updated_at = 2 WHERE membership_id = ?1", membershipId);
    await exec("DELETE FROM remote_memberships WHERE membership_id = ?1", membershipId);
    await exec("DELETE FROM remote_hosts WHERE host_id = ?1", hostId);
  };

  const capture = await main
    .prepare("SELECT enabled, epoch, closed, bypass, copy_failures FROM host_d1_capture WHERE id = 1")
    .first();
  check(
    "the migration makes the capture gate off, open and with no bypass",
    capture?.enabled === 0 && capture?.closed === 0 && capture?.bypass === 0 && capture?.epoch === 0,
    capture,
  );

  const triggers = (
    await main
      .prepare(
        "SELECT name, tbl_name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'host\\_d1\\_%' ESCAPE '\\'",
      )
      .all<{ name: string; tbl_name: string }>()
  ).results;
  const expectedTriggers = HOST_D1_TABLES.flatMap((entry) =>
    ["insert", "update", "delete", "fence_insert", "fence_update", "fence_delete"].map(
      (operation) => `${entry.name}:host_d1_${entry.name}_${operation}`,
    ),
  ).sort();
  const actualTriggers = triggers.map((row) => `${row.tbl_name}:${row.name}`).sort();
  check(
    "the main D1 has an insert, update and delete capture and fence trigger on each of the 23 host tables, and no other",
    HOST_D1_TABLES.length === 23 && sameList(actualTriggers, expectedTriggers),
    { triggers: actualTriggers.length, expected: expectedTriggers.length },
  );

  const columnMismatches: unknown[] = [];
  for (const entry of HOST_D1_TABLES) {
    const mainColumns = await columnsOf(main, entry.name);
    const hostColumns = await columnsOf(hosts, entry.name);
    const mainKey = mainColumns
      .filter((column) => column.pk > 0)
      .sort((left, right) => left.pk - right.pk)
      .map((column) => column.name);
    const matches =
      sameList(
        mainColumns.map((column) => column.name),
        entry.columns,
      ) &&
      sameList(
        hostColumns.map((column) => column.name),
        entry.columns,
      ) &&
      sameList(mainKey, entry.key);
    if (!matches) columnMismatches.push({ table: entry.name, main: mainColumns, host: hostColumns });
  }
  check(
    "HOST_D1 lists the same columns and primary key as the main D1 and openbot-hosts for each table",
    columnMismatches.length === 0,
    columnMismatches,
  );

  await exec(
    "INSERT INTO users (id, identity_key, email, created_at, updated_at) VALUES (?1, ?1, 'host-capture@example.test', 1, 1)",
    USER_ID,
  );

  await writeParentAndChild("host-off", "membership-off");
  const off = await changes();
  check("with capture off, host table writes give 0 change rows", off.length === 0, off);

  await insertHost("host-route");
  await setCapture(1, 0);
  const steps: { name: string; write: () => Promise<unknown>; expected: ChangeRow[] }[] = [
    {
      name: "an insert on the parent table remote_hosts",
      write: () => insertHost("host-on"),
      expected: [change("remote_hosts", "host-on")],
    },
    {
      name: "an insert on the child table remote_memberships",
      write: () => insertMembership("membership-on", "host-on"),
      expected: [change("remote_memberships", "membership-on")],
    },
    {
      name: "an update on the parent table remote_hosts",
      write: () => exec("UPDATE remote_hosts SET name = 'Renamed', updated_at = 2 WHERE host_id = 'host-on'"),
      expected: [change("remote_hosts", "host-on")],
    },
    {
      name: "an update on the child table remote_memberships",
      write: () =>
        exec("UPDATE remote_memberships SET role = 'admin', updated_at = 2 WHERE membership_id = 'membership-on'"),
      expected: [change("remote_memberships", "membership-on")],
    },
    {
      name: "a delete on the child table remote_memberships",
      write: () => exec("DELETE FROM remote_memberships WHERE membership_id = 'membership-on'"),
      expected: [change("remote_memberships", "membership-on")],
    },
    {
      name: "a delete on the parent table remote_hosts",
      write: () => exec("DELETE FROM remote_hosts WHERE host_id = 'host-on'"),
      expected: [change("remote_hosts", "host-on")],
    },
    {
      name: "an insert on the table with a two-column key telegram_chat_routes",
      write: () =>
        exec(
          `INSERT INTO telegram_chat_routes (bot_id, chat_id, host_id, account_id, linked_at)
           VALUES ('bot-two-key', 'chat-1', 'host-route', ?1, 1)`,
          USER_ID,
        ),
      expected: [change("telegram_chat_routes", "bot-two-key", "chat-1")],
    },
    {
      name: "an update that changes the key of telegram_chat_routes",
      write: () => exec("UPDATE telegram_chat_routes SET chat_id = 'chat-2' WHERE bot_id = 'bot-two-key'"),
      expected: [
        change("telegram_chat_routes", "bot-two-key", "chat-2"),
        change("telegram_chat_routes", "bot-two-key", "chat-1"),
      ],
    },
  ];
  for (const step of steps) {
    await clearChanges();
    await step.write();
    const rows = await changes();
    check(
      `with capture on, ${step.name} gives ${step.expected.length === 1 ? "one change row" : "a row for the new and the old key"}`,
      sameChanges(rows, step.expected),
      rows,
    );
  }

  await insertHost("host-meta-changes");
  const captured = await exec(
    "UPDATE remote_hosts SET name = 'Counted', updated_at = 3 WHERE host_id = 'host-meta-changes'",
  );
  await setCapture(0, 0);
  const plain = await exec(
    "UPDATE remote_hosts SET name = 'Plain', updated_at = 4 WHERE host_id = 'host-meta-changes'",
  );
  await setCapture(1, 0);
  check(
    "with capture on, a host row update reports meta.changes 2 (the row and its change row); with capture off it reports 1",
    captured.meta.changes === 2 && plain.meta.changes === 1,
    { captured: captured.meta.changes, plain: plain.meta.changes },
  );

  await insertHost("host-cascade");
  await insertMembership("membership-cascade", "host-cascade");
  await clearChanges();
  await exec("DELETE FROM remote_hosts WHERE host_id = 'host-cascade'");
  const cascade = await changes();
  check(
    "with capture on, a parent delete also records the child rows that the main D1 foreign key cascade deletes",
    cascade.length === 2 &&
      cascade.some((row) => row.table_name === "remote_hosts") &&
      cascade.some((row) => row.table_name === "remote_memberships"),
    cascade,
  );

  await setCapture(1, 1);
  await clearChanges();
  await writeParentAndChild("host-bypass", "membership-bypass");
  const bypass = await changes();
  check("with capture on and bypass 1, host table writes give 0 change rows", bypass.length === 0, bypass);

  await setCapture(0, 0);
  await exec(
    `INSERT INTO auth_sessions (id, user_id, token_hash, expires_at, created_at, last_used_at)
     VALUES ('host-capture-session', ?1, ?2, 9999999999999, 1, 1)`,
    USER_ID,
    TOKEN_HASH,
  );
  await insertHost("host-revoke");
  await insertMembership("membership-revoke", "host-revoke");
  await exec(
    `INSERT INTO remote_sessions (session_id, host_id, user_id, membership_id, started_at, expires_at, auth_session_hash)
     VALUES ('remote-session-revoke', 'host-revoke', ?1, 'membership-revoke', 1, 9999999999999, ?2)`,
    USER_ID,
    TOKEN_HASH,
  );
  await setCapture(1, 0);
  await clearChanges();
  await exec("UPDATE auth_sessions SET revoked_at = 5 WHERE id = 'host-capture-session'");
  const revoke = await changes();
  const ended = await main
    .prepare("SELECT ended_at FROM remote_sessions WHERE session_id = 'remote-session-revoke'")
    .first<{ ended_at: number | null }>();
  const events = await main
    .prepare("SELECT count(*) AS n FROM remote_auth_events WHERE payload LIKE '%remote-session-revoke%'")
    .first<{ n: number }>();
  check(
    "a revoke of an auth_sessions row ends its remote session, and capture records the remote_sessions change of auth_session_revokes_remote_sessions",
    sameChanges(revoke, [change("remote_sessions", "remote-session-revoke")]) && ended?.ended_at === 5,
    { changes: revoke, endedAt: ended?.ended_at },
  );
  check(
    "the revoke trigger still writes its remote_auth_events row on the main D1, which capture does not record",
    events?.n === 1 && !revoke.some((row) => row.table_name === "remote_auth_events"),
    events,
  );

  const hostCalls = { calls: 0 };
  const tick = await Effect.runPromise(
    tickD1Split(HOST_D1, { main, split: countingD1(hosts, hostCalls), mode: "off", backfillRows: 400 }, 1_000),
  );
  const afterTick = await main.prepare("SELECT enabled FROM host_d1_capture WHERE id = 1").first<{ enabled: number }>();
  const leftAfterTick = await changes();
  check(
    "the shared engine with the host prefix in mode off turns capture off, clears the outbox and makes 0 calls to HOST_DB",
    tick === null && afterTick?.enabled === 0 && leftAfterTick.length === 0 && hostCalls.calls === 0,
    { tick, enabled: afterTick?.enabled, left: leftAfterTick.length, hostCalls: hostCalls.calls },
  );

  const captureEnabled = async () =>
    (await main.prepare("SELECT enabled FROM host_d1_capture WHERE id = 1").first<{ enabled: number }>())?.enabled;
  const tableRows = async (database: D1Database, entry: (typeof HOST_D1_TABLES)[number]) =>
    JSON.stringify(
      (
        await database
          .prepare(`SELECT ${entry.columns.join(", ")} FROM ${entry.name} ORDER BY ${entry.key.join(", ")}`)
          .all()
      ).results,
    );
  const differentTables = async () => {
    const different: string[] = [];
    for (const entry of HOST_D1_TABLES) {
      if ((await tableRows(main, entry)) !== (await tableRows(hosts, entry))) different.push(entry.name);
    }
    return different;
  };
  const mainHostRows = async () => {
    let total = 0;
    for (const entry of HOST_D1_TABLES) {
      const row = await main.prepare(`SELECT count(*) AS n FROM ${entry.name}`).first<{ n: number }>();
      total += row?.n ?? 0;
    }
    return total;
  };

  const offSettings: { label: string; bindings: HostD1ModeBindings }[] = [
    ...["unknown"].map((mode) => ({
      label: `HOST_D1_MODE ${mode}`,
      bindings: { HOST_D1_MODE: mode },
    })),
    ...[
      "on",
      "list,host-d1-shadow,host-d1-compare",
      `${compareCuts},host-d1-read`,
      "host-d1-shadow,host-d1-read",
      "host-d1-read,host-d1-write",
      productionCutsWithoutHost,
    ].map((cuts) => ({ label: `TRUTH_ADD_BACK_CUTS ${cuts}`, bindings: { TRUTH_ADD_BACK_CUTS: cuts } })),
    {
      label: `HOST_D1_MODE off before TRUTH_ADD_BACK_CUTS ${compareCuts}`,
      bindings: { HOST_D1_MODE: "off", TRUTH_ADD_BACK_CUTS: compareCuts },
    },
    {
      label: "HOST_D1_MODE off before TRUTH_ADD_BACK_CUTS host-d1-read",
      bindings: { HOST_D1_MODE: "off", TRUTH_ADD_BACK_CUTS: "host-d1-read" },
    },
    {
      label: "HOST_D1_MODE off before TRUTH_ADD_BACK_CUTS host-d1-write",
      bindings: { HOST_D1_MODE: "off", TRUTH_ADD_BACK_CUTS: "host-d1-write" },
    },
  ];
  for (const setting of offSettings) {
    await setCapture(1, 0);
    const calls = { calls: 0 };
    const bindings = { DB: main, HOST_DB: countingD1(hosts, calls), ...setting.bindings };
    const result = await Effect.runPromise(tickHostD1(bindings, 2_000));
    const enabled = await captureEnabled();
    const requestDb = hostD1Main(bindings);
    const hostReads = hostD1(bindings);
    const displayReads = hostD1DisplayReads(bindings);
    await settleDeferred();
    check(
      `${setting.label} runs as off: the cron turns capture off, the request path keeps the main D1 handle for main and host reads, and nothing calls HOST_DB`,
      hostD1Mode(bindings) === "off" &&
        result === null &&
        enabled === 0 &&
        requestDb === main &&
        hostReads === main &&
        displayReads === main &&
        hostD1DisplayReads(bindings) === main &&
        calls.calls === 0,
      {
        mode: hostD1Mode(bindings),
        result,
        enabled,
        sameHandle: requestDb === main,
        sameHostHandle: hostReads === main,
        hostCalls: calls.calls,
      },
    );
  }

  const productionCutSet = [...truthAddBackCuts({ TRUTH_ADD_BACK_CUTS: productionCuts })].sort();
  const cutSetWithoutHost = [...truthAddBackCuts({ TRUTH_ADD_BACK_CUTS: productionCutsWithoutHost })].sort();
  const compareCutSet = [...truthAddBackCuts({ TRUTH_ADD_BACK_CUTS: compareCuts })].sort();
  check(
    "the host-d1-read member of the production TRUTH_ADD_BACK_CUTS and the host-d1-compare member add no add-back cut",
    productionCuts.split(",").includes("host-d1-read") &&
      !productionCuts.split(",").includes("host-d1-compare") &&
      productionCutSet.length === 17 &&
      sameList(productionCutSet, cutSetWithoutHost) &&
      sameList(compareCutSet, cutSetWithoutHost),
    { productionCuts, cuts: productionCutSet, compareCuts: compareCutSet },
  );
  check(
    "HOST_D1_MODE takes precedence over TRUTH_ADD_BACK_CUTS, and an empty HOST_D1_MODE uses TRUTH_ADD_BACK_CUTS",
    hostD1Mode({ HOST_DB: hosts, HOST_D1_MODE: "compare", TRUTH_ADD_BACK_CUTS: compareCuts }) === "compare" &&
      hostD1Mode({ HOST_DB: hosts, HOST_D1_MODE: "shadow", TRUTH_ADD_BACK_CUTS: "host-d1-compare" }) === "shadow" &&
      hostD1Mode({ HOST_DB: hosts, HOST_D1_MODE: " ", TRUTH_ADD_BACK_CUTS: compareCuts }) === "compare" &&
      hostD1Mode({ HOST_DB: hosts, TRUTH_ADD_BACK_CUTS: " host-d1-compare , list" }) === "compare" &&
      hostD1Mode({ HOST_DB: hosts, HOST_D1_MODE: "read" }) === "read" &&
      hostD1Mode({ HOST_DB: hosts, HOST_D1_MODE: "read", TRUTH_ADD_BACK_CUTS: compareCuts }) === "read" &&
      hostD1Mode({ HOST_DB: hosts, HOST_D1_MODE: "compare", TRUTH_ADD_BACK_CUTS: "host-d1-read" }) === "compare" &&
      hostD1Mode({ HOST_DB: hosts, TRUTH_ADD_BACK_CUTS: `${productionCutsWithoutHost},host-d1-read` }) === "read" &&
      hostD1Mode({ HOST_DB: hosts, TRUTH_ADD_BACK_CUTS: `${productionCutsWithoutHost},host-d1-write` }) === "write" &&
      hostD1Mode({ HOST_DB: hosts, HOST_D1_MODE: "write" }) === "write" &&
      hostD1Mode({ HOST_DB: hosts, HOST_D1_MODE: "write", TRUTH_ADD_BACK_CUTS: productionCuts }) === "write" &&
      hostD1Mode({ HOST_DB: hosts, HOST_D1_MODE: "read", TRUTH_ADD_BACK_CUTS: "host-d1-write" }) === "read" &&
      hostD1Mode({ HOST_DB: hosts, TRUTH_ADD_BACK_CUTS: productionCuts }) === "read" &&
      hostD1Mode({ TRUTH_ADD_BACK_CUTS: "host-d1-write" }) === "off" &&
      hostD1Mode({ TRUTH_ADD_BACK_CUTS: productionCuts }) === "off" &&
      hostD1Mode({ TRUTH_ADD_BACK_CUTS: compareCuts }) === "off" &&
      hostD1Mode({ TRUTH_ADD_BACK_CUTS: "host-d1-read" }) === "off",
  );

  const unbound = await Effect.runPromise(tickHostD1({ DB: main, TRUTH_ADD_BACK_CUTS: productionCuts }, 2_500));
  check(
    "the production TRUTH_ADD_BACK_CUTS with no HOST_DB binding runs as off and keeps capture off",
    unbound === null && (await captureEnabled()) === 0,
    { result: unbound },
  );

  const sourceRows = await mainHostRows();
  const shadowCalls = { calls: 0 };
  const shadow = {
    DB: main,
    HOST_DB: countingD1(hosts, shadowCalls),
    TRUTH_ADD_BACK_CUTS: `${productionCutsWithoutHost},host-d1-shadow`,
    HOST_D1_BACKFILL_ROWS: "3",
  };
  check(
    "the production cuts with host-d1-shadow select shadow, and the request path keeps the main D1 handle",
    hostD1Mode(shadow) === "shadow" && hostD1Main(shadow) === main,
  );
  const runs: HostTick[] = [];
  let now = 3_000;
  for (let run = 0; run < 40; run += 1) {
    now += 60_000;
    const result = await Effect.runPromise(tickHostD1(shadow, now));
    runs.push(result);
    const pending = await hosts
      .prepare("SELECT count(*) AS n FROM host_d1_backfill WHERE phase != 'done'")
      .first<{ n: number }>();
    const done = await hosts.prepare("SELECT count(*) AS n FROM host_d1_backfill").first<{ n: number }>();
    if (pending?.n === 0 && done?.n === HOST_D1_TABLES.length) break;
  }
  const backfillDifferent = await differentTables();
  const shadowState = await hosts
    .prepare("SELECT truth, closed FROM host_d1_state WHERE id = 1")
    .first<{ truth: string; closed: number }>();
  check(
    "the production cuts with host-d1-shadow turn capture on and backfill each host table to HOST_DB in runs of HOST_D1_BACKFILL_ROWS rows",
    (await captureEnabled()) === 1 &&
      sourceRows > 3 &&
      runs.length > 1 &&
      backfillDifferent.length === 0 &&
      shadowCalls.calls > 0,
    { sourceRows, runs: runs.length, different: backfillDifferent, hostCalls: shadowCalls.calls },
  );
  check(
    "shadow keeps the main D1 as the truth and HOST_DB open",
    shadowState?.truth === "main" && shadowState.closed === 0 && runs.every((result) => result?.truth === "main"),
    shadowState,
  );

  await insertHost("host-shadow");
  await insertMembership("membership-shadow", "host-shadow");
  await exec("UPDATE remote_hosts SET name = 'Shadow', updated_at = 9 WHERE host_id = 'host-route'");
  await exec("DELETE FROM remote_hosts WHERE host_id = 'host-revoke'");
  const queued = (await changes()).length;
  now += 60_000;
  const drain = await Effect.runPromise(tickHostD1(shadow, now));
  const drainDifferent = await differentTables();
  const leftAfterDrain = (await changes()).length;
  check(
    "in shadow, the next cron drains the captured inserts, updates and cascade deletes to HOST_DB",
    queued > 0 && leftAfterDrain === 0 && drainDifferent.length === 0 && (drain?.drained ?? 0) >= queued,
    { queued, left: leftAfterDrain, drain, different: drainDifferent },
  );

  const compareCalls = { calls: 0 };
  const compare = {
    DB: main,
    HOST_DB: countingD1(hosts, compareCalls),
    TRUTH_ADD_BACK_CUTS: compareCuts,
    HOST_D1_COMPARE_SAMPLE: "1",
    HOST_D1_BACKFILL_ROWS: "3",
  };
  const sampled = hostD1Main(compare);
  check(
    "the TRUTH_ADD_BACK_CUTS with host-d1-compare selects compare, and the request path gets one sampled main D1 handle for each isolate",
    hostD1Mode(compare) === "compare" && sampled !== main && hostD1Main(compare) === sampled,
  );
  const hostRead = "SELECT host_id, name FROM remote_hosts WHERE host_id = ?1";
  const memberRead = "SELECT membership_id, role FROM remote_memberships WHERE host_id = ?1 ORDER BY membership_id";
  const joinRead = `SELECT m.membership_id, u.email FROM remote_memberships m JOIN users u ON u.id = m.user_id
    WHERE m.host_id = ?1`;
  const sampleReads = async () => {
    const host = await sampled.prepare(hostRead).bind("host-route").first<{ name: string }>();
    await sampled.prepare(memberRead).bind("host-shadow").all();
    await sampled.prepare(joinRead).bind("host-shadow").all();
    await settleDeferred();
    return host;
  };
  const compareCounts = async () =>
    await hosts
      .prepare(
        "SELECT coalesce(sum(same), 0) AS same, coalesce(sum(different), 0) AS different, coalesce(sum(failed), 0) AS failed FROM host_d1_compare_counts",
      )
      .first<{ same: number; different: number; failed: number }>();
  const pendingCompares = async () =>
    (
      await hosts
        .prepare("SELECT tables FROM host_d1_compare_pending ORDER BY created_at, query_key")
        .all<{ tables: string }>()
    ).results.map((row) => row.tables);

  const backfillEpochs = async () =>
    (
      await hosts
        .prepare("SELECT DISTINCT epoch FROM host_d1_backfill WHERE phase = 'done' ORDER BY epoch")
        .all<{ epoch: number }>()
    ).results.map((row) => String(row.epoch));
  const bucket = { get: async () => null, put: async () => null, delete: async () => undefined };
  const limiter = { limit: async () => ({ success: true }) };
  const routeEnv = (cuts: string) => ({
    ...compare,
    TRUTH_ADD_BACK_CUTS: cuts,
    AVATARS: bucket,
    SKILLS: bucket,
    SITES: bucket,
    MARKETPLACE_INGRESS_RATE_LIMITER: limiter,
    MARKETPLACE_MUTATION_RATE_LIMITER: limiter,
    MARKETPLACE_UPLOAD_RATE_LIMITER: limiter,
    SITE_REPORT_RATE_LIMITER: limiter,
    GITHUB_TOKEN_RATE_LIMITER: limiter,
  });
  const routeBindings = requireWorkerBindings(routeEnv(compareCuts));
  await routeBindings.DB.prepare("SELECT host_id, name FROM remote_hosts WHERE host_id = ?1")
    .bind("host-route")
    .first();
  await settleDeferred();
  const routeQueued = await pendingCompares();
  check(
    "in compare, the routes that read the bindings from the cloudflare:workers env also queue sampled host reads",
    routeBindings.DB !== observedD1(main) && sameList(routeQueued, ['["remote_hosts"]']),
    routeQueued,
  );
  await hosts.prepare("DELETE FROM host_d1_compare_pending").run();
  const routeOffCalls = compareCalls.calls;
  const offBindings = requireWorkerBindings(routeEnv(productionCutsWithoutHost));
  await offBindings.DB.prepare("SELECT host_id, name FROM remote_hosts WHERE host_id = ?1").bind("host-route").first();
  await settleDeferred();
  check(
    "with host D1 off, the route bindings keep the observed main D1 and send no statement to HOST_DB",
    offBindings.DB === observedD1(main) &&
      compareCalls.calls === routeOffCalls &&
      (await pendingCompares()).length === 0,
    { calls: compareCalls.calls - routeOffCalls },
  );
  const shadowEpochs = await backfillEpochs();
  await sampleReads();
  const queuedCompares = await pendingCompares();
  check(
    "in compare, the request path queues each sampled read of host tables only, and not a join with a main D1 table",
    sameList([...queuedCompares].sort(), ['["remote_hosts"]', '["remote_memberships"]']),
    queuedCompares,
  );
  now += 60_000;
  const firstCompare = await Effect.runPromise(tickHostD1(compare, now));
  const compareEpochs = await backfillEpochs();
  check(
    "a switch from shadow to compare keeps the backfill epoch, so the copy does not start again",
    shadowEpochs.length === 1 && sameList(compareEpochs, shadowEpochs),
    { shadowEpochs, compareEpochs },
  );
  const sameCounts = await compareCounts();
  const firstDifferences = await hosts
    .prepare("SELECT count(*) AS n FROM host_d1_compare_differences")
    .first<{ n: number }>();
  check(
    "in compare after the backfill, the cron compares the queued reads on both databases and finds 0 differences",
    firstCompare?.mode === "compare" &&
      firstCompare.truth === "main" &&
      firstCompare.compared === 2 &&
      sameCounts?.same === 2 &&
      sameCounts.different === 0 &&
      sameCounts.failed === 0 &&
      firstDifferences?.n === 0 &&
      (await pendingCompares()).length === 0,
    { tick: firstCompare, counts: sameCounts, differences: firstDifferences?.n },
  );

  await hosts.prepare("UPDATE remote_hosts SET name = 'Planted' WHERE host_id = 'host-route'").run();
  const servedHost = await sampleReads();
  now += 60_000;
  const secondCompare = await Effect.runPromise(tickHostD1(compare, now));
  const plantedCounts = await compareCounts();
  const planted = await hosts
    .prepare("SELECT table_name, sql, main_rows, host_rows FROM host_d1_compare_differences")
    .all<{ table_name: string; sql: string; main_rows: number; host_rows: number }>();
  check(
    "in compare, the cron finds a difference planted on HOST_DB and keeps it in host_d1_compare_differences",
    secondCompare?.compared === 2 &&
      plantedCounts?.different === 1 &&
      plantedCounts.same === 3 &&
      planted.results.length === 1 &&
      planted.results[0]?.table_name === "remote_hosts" &&
      planted.results[0]?.sql === hostRead,
    { tick: secondCompare, counts: plantedCounts, differences: planted.results },
  );
  const compareState = await hosts
    .prepare("SELECT truth, closed FROM host_d1_state WHERE id = 1")
    .first<{ truth: string; closed: number }>();
  check(
    "compare keeps the main D1 as the truth, and the request path reads the main D1 rows, not the planted HOST_DB row",
    servedHost?.name !== "Planted" &&
      compareState?.truth === "main" &&
      compareState.closed === 0 &&
      secondCompare?.truth === "main",
    { served: servedHost?.name, state: compareState },
  );

  const report = await checkHostD1({ config, env: null, local: true, persistTo: state }, now);
  check(
    "api:host-d1:check reads the host split state: truth main, capture on, all 23 tables backfilled, and same false for the planted difference",
    report.truth === "main" &&
      report.capture &&
      report.backfill.done === HOST_D1_TABLES.length &&
      report.settled &&
      report.same === false &&
      !report.comparisonReady &&
      report.compare.totals.different === 1 &&
      report.differences.length === 1,
    {
      truth: report.truth,
      capture: report.capture,
      settled: report.settled,
      same: report.same,
      backfill: report.backfill.done,
      totals: report.compare.totals,
    },
  );

  const replicaView = replicaD1(sampled);
  await replicaView.prepare(hostRead).bind("host-route").first();
  await primaryD1(sampled).prepare(memberRead).bind("host-shadow").all();
  await observedD1Session(sampled, "first-primary").prepare(hostRead).bind("host-shadow").first();
  await replicaD1(main).prepare(memberRead).bind("host-route").all();
  await settleDeferred();
  const viewQueued = await pendingCompares();
  now += 60_000;
  const viewCompare = await Effect.runPromise(tickHostD1(compare, now));
  check(
    "in compare, the replica, primary and session views of the sampled handle queue their host reads, the views are kept for each isolate, and an unsampled handle queues none",
    sameList([...viewQueued].sort(), ['["remote_hosts"]', '["remote_hosts"]', '["remote_memberships"]']) &&
      viewCompare?.compared === 3 &&
      replicaD1(sampled) === replicaView &&
      (await pendingCompares()).length === 0,
    { queued: viewQueued, tick: viewCompare },
  );

  const failingTableRead = "SELECT name FROM remote_hosts WHERE host_id = ?1";
  let interrupted = 0;
  const interruptedCompare = {
    ...compare,
    HOST_DB: countingD1(hosts, compareCalls, (query) => {
      if (query === failingTableRead) {
        interrupted += 1;
        throw new Error("D1_ERROR: Network connection lost");
      }
    }),
  };
  const enqueueRead = (key: string, query: string, attempts = 0) =>
    hosts
      .prepare(
        `INSERT INTO host_d1_compare_pending (query_key, sql, params, tables, created_at, attempts)
       VALUES (?1, ?2, '["host-shadow"]', '["remote_hosts"]', ?3, ?4)`,
      )
      .bind(key, query, now, attempts);
  const initialCounts = await compareCounts();
  await hosts.batch([
    enqueueRead("retry", failingTableRead),
    ...Array.from({ length: 26 }, (_, index) => enqueueRead(`read-${index}`, hostRead)),
  ]);
  now += 60_000;
  const busy = await Effect.runPromise(tickHostD1(interruptedCompare, now));
  const retry = await hosts
    .prepare("SELECT attempts FROM host_d1_compare_pending WHERE query_key = 'retry'")
    .first<number>("attempts");
  check(
    "a network error leaves one sample for the next run and other samples with the same time finish",
    interrupted === 1 && busy?.compared === 26 && retry === 1 && (await pendingCompares()).length === 1,
    { interrupted, compared: busy?.compared, retry },
  );
  now += 60_000;
  const recovered = await Effect.runPromise(tickHostD1(compare, now));
  const afterRetry = await compareCounts();
  check(
    "a read after recovery records the match once and keeps earlier differences",
    recovered?.compared === 1 &&
      initialCounts !== null &&
      afterRetry?.same === initialCounts.same + 27 &&
      afterRetry.failed === initialCounts.failed &&
      afterRetry.different === initialCounts.different &&
      (await pendingCompares()).length === 0,
    { initialCounts, afterRetry },
  );
  await hosts.batch([
    enqueueRead("exhausted", failingTableRead, 1),
    enqueueRead("broken", "SELECT no_such_column FROM remote_hosts WHERE host_id = ?1"),
  ]);
  now += 60_000;
  const permanent = await Effect.runPromise(tickHostD1(interruptedCompare, now));
  const failedCounts = await compareCounts();
  check(
    "a second network failure and a schema error each count as a failed comparison",
    permanent?.compared === 2 &&
      afterRetry !== null &&
      failedCounts?.failed === afterRetry.failed + 2 &&
      (await pendingCompares()).length === 0,
    { afterRetry, failedCounts },
  );

  const readCuts = productionCuts;
  const readBindings = (database: D1Database) => ({
    DB: main,
    HOST_DB: database,
    TRUTH_ADD_BACK_CUTS: readCuts,
    HOST_D1_COMPARE_SAMPLE: "1",
    HOST_D1_BACKFILL_ROWS: "3",
  });
  const settledHandle = async (bindings: ReturnType<typeof readBindings>) => {
    const first = hostD1DisplayReads(bindings);
    await settleDeferred();
    return { first, handle: hostD1DisplayReads(bindings) };
  };
  const hostName = async (database: D1Database, hostId: string) =>
    (await database.prepare(hostRead).bind(hostId).first<{ host_id: string; name: string }>())?.name ?? null;

  const readCalls = { calls: 0 };
  const read = readBindings(countingD1(hosts, readCalls));
  const readSampled = hostD1Main(read);
  check(
    "the production cuts with host-d1-read select read, and the request path gets one sampled main D1 handle for each isolate",
    hostD1Mode(read) === "read" && readSampled !== main && hostD1Main(read) === readSampled,
  );
  const stale = await settledHandle(read);
  check(
    "in read, while the last sync is older than 3 minutes, the display reads keep the main D1 handle",
    stale.first === main && stale.handle === main && readCalls.calls === 1,
    { stateReads: readCalls.calls },
  );

  await readSampled.prepare(memberRead).bind("host-shadow").all();
  await settleDeferred();
  const readQueued = await pendingCompares();
  now += 60_000;
  const readTick = await Effect.runPromise(tickHostD1(read, now));
  const readEpochs = await backfillEpochs();
  const readState = await hosts
    .prepare("SELECT truth, closed FROM host_d1_state WHERE id = 1")
    .first<{ truth: string; closed: number }>();
  check(
    "a switch from compare to read keeps the backfill epoch, the cron still compares the queued reads, and the main D1 stays the truth",
    sameList(readQueued, ['["remote_memberships"]']) &&
      readTick?.mode === "read" &&
      readTick.truth === "main" &&
      readTick.compared === 1 &&
      sameList(readEpochs, compareEpochs) &&
      readState?.truth === "main" &&
      readState.closed === 0,
    { queued: readQueued, tick: readTick, compareEpochs, readEpochs, state: readState },
  );

  const freshTick = await Effect.runPromise(tickHostD1(read, Date.now()));
  const settledCalls = { calls: 0 };
  const settled = readBindings(countingD1(hosts, settledCalls));
  const firstCall = hostD1DisplayReads(settled);
  const ready = await settledHandle(settled);
  const stateReads = settledCalls.calls;
  const readName = await hostName(ready.handle, "host-route");
  const mainName = await hostName(main, "host-route");
  check(
    "in read after a fresh sync of all host tables, hostD1DisplayReads gives one HOST_DB handle after 1 background state read and returns the HOST_DB row, and hostD1 keeps the main D1 handle",
    freshTick?.mode === "read" &&
      ready.first === main &&
      firstCall === main &&
      ready.handle !== main &&
      hostD1DisplayReads(settled) === ready.handle &&
      hostD1(settled) === main &&
      stateReads === 1 &&
      readName === "Planted" &&
      mainName !== "Planted",
    { tick: freshTick, stateReads, readName, mainName },
  );
  check(
    "a settled HOST_DB is not used in compare, or when host-d1-read and host-d1-compare are both set",
    hostD1DisplayReads({ ...settled, TRUTH_ADD_BACK_CUTS: compareCuts }) === main &&
      hostD1DisplayReads({ ...settled, TRUTH_ADD_BACK_CUTS: `${compareCuts},host-d1-read` }) === main &&
      hostD1DisplayReads({ ...settled, HOST_D1_MODE: "compare" }) === main,
  );

  const usage = async (hosts: D1Database) =>
    (
      await Effect.runPromise(
        recordServerUsage({ database: main, hosts }, NO_ACCOUNT_ANALYTICS, USER_ID, {
          serverId: "host-read",
          day: "2026-12-13",
          aiTasks: 1,
          activeMembers: 1,
          clients: { web: { activeMembers: 1, messages: 1 } },
        }),
      )
    ).recorded;
  await insertHost("host-read");
  const readWrites = (await changes()).length;
  const beforeCopy = await hostName(ready.handle, "host-read");
  const onMain = await hostName(main, "host-read");
  const onHostD1 = await hostName(hostD1(settled), "host-read");
  const usageBeforeCopy = await usage(hostD1DisplayReads(settled));
  const copyTick = await Effect.runPromise(tickHostD1(read, Date.now()));
  const afterCopy = await hostName(ready.handle, "host-read");
  const usageAfterCopy = await usage(hostD1DisplayReads(settled));
  check(
    "in read, host writes stay on the main D1, hostD1 reads them at once, and the server usage display read finds them on HOST_DB only after the next cron copy",
    readWrites > 0 &&
      onMain === "Host" &&
      onHostD1 === "Host" &&
      beforeCopy === null &&
      usageBeforeCopy === false &&
      (copyTick?.drained ?? 0) >= readWrites &&
      afterCopy === "Host" &&
      usageAfterCopy === true &&
      (await changes()).length === 0,
    { queued: readWrites, onMain, onHostD1, beforeCopy, usageBeforeCopy, tick: copyTick, afterCopy, usageAfterCopy },
  );

  const failing = readBindings(failingReadsD1(hosts));
  const failingReads = await settledHandle(failing);
  const failedName = await hostName(failingReads.handle, "host-read");
  const afterFailure = hostD1DisplayReads(failing);
  check(
    "in read, when a HOST_DB display read fails, the main D1 answers the same read, and the next display read keeps the main D1 handle",
    failingReads.handle !== main && failedName === "Host" && afterFailure === main,
    { failedName, afterFailureIsMain: afterFailure === main },
  );

  await hosts.prepare("UPDATE host_d1_backfill SET phase = 'copy' WHERE table_name = 'remote_hosts'").run();
  const partial = await settledHandle(readBindings(countingD1(hosts, { calls: 0 })));
  await hosts.prepare("UPDATE host_d1_backfill SET phase = 'done' WHERE table_name = 'remote_hosts'").run();
  check(
    "in read, while one host table is not backfilled for the current epoch, the display reads keep the main D1 handle",
    partial.first === main && partial.handle === main,
  );

  const checkedAt = Date.now();
  const days = Array.from({ length: 9 }, (_, index) =>
    new Date(checkedAt - (7 - index) * 86_400_000).toISOString().slice(0, 10),
  );
  const dayRow = (day: string) =>
    hosts
      .prepare("INSERT INTO host_d1_compare_counts (day, table_name, same) VALUES (?1, 'remote_hosts', 1)")
      .bind(day);
  const checkWindow = () => checkHostD1({ config, env: null, local: true, persistTo: state }, checkedAt);
  const gap = days[0];
  if (!gap) throw new Error("Missing test day");
  await hosts.batch(days.filter((day) => day !== gap).map(dayRow));
  const incomplete = await checkWindow();
  check(
    "the check requires seven full UTC days and excludes tomorrow even with seven matching dates",
    incomplete.settled &&
      incomplete.same === true &&
      !incomplete.comparisonReady &&
      incomplete.compare.totals.same === 7 &&
      incomplete.compare.daily.length === 8 &&
      incomplete.compare.daily[0]?.day === gap &&
      incomplete.compare.daily[0].same === 0,
    incomplete.compare.daily,
  );
  await dayRow(gap).run();
  const fullWeek = await checkWindow();
  check(
    "the check accepts a settled copy with matches for seven full UTC days and today",
    fullWeek.comparisonReady &&
      fullWeek.compare.totals.same === 8 &&
      fullWeek.compare.tables.length === 1 &&
      fullWeek.compare.tables[0]?.same === 8,
    { comparisonReady: fullWeek.comparisonReady, daily: fullWeek.compare.daily },
  );
  await hosts.prepare("UPDATE host_d1_state SET closed = 1 WHERE id = 1").run();
  const rolledBack = await checkWindow();
  check(
    "a completed rollback keeps the secondary closed and can pass the comparison check",
    rolledBack.truth === "main" && rolledBack.splitState.closed === 1 && rolledBack.comparisonReady,
  );
  await main.prepare("UPDATE host_d1_capture SET closed = 1 WHERE id = 1").run();
  const switching = await checkWindow();
  check("a closed primary blocks readiness during a switch", !switching.comparisonReady && switching.same === true);
  await main.prepare("UPDATE host_d1_capture SET closed = 0 WHERE id = 1").run();
  await hosts.prepare("UPDATE host_d1_state SET closed = 0 WHERE id = 1").run();
  await enqueueRead("deferred", failingTableRead, 1).run();
  const deferredRead = await checkWindow();
  check(
    "a sample that awaits a retry keeps the comparison open after a full week of matches",
    deferredRead.same === true && !deferredRead.comparisonReady && deferredRead.splitState.compare_deferred === 1,
  );
  await hosts.prepare("DELETE FROM host_d1_compare_pending WHERE query_key = 'deferred'").run();
  await main.prepare("UPDATE host_d1_capture SET last_failure_at = ?1 WHERE id = 1").bind(checkedAt).run();
  const failedCopy = await checkWindow();
  check(
    "a copy failure after the last sync blocks the switch even when the last sync is recent",
    failedCopy.settled && failedCopy.same === true && !failedCopy.comparisonReady,
  );
  await main.prepare("UPDATE host_d1_capture SET last_failure_at = NULL WHERE id = 1").run();
  const today = new Date(checkedAt).toISOString().slice(0, 10);
  await hosts.prepare("UPDATE host_d1_compare_counts SET unsettled = 1 WHERE day = ?1").bind(today).run();
  const unresolved = await checkWindow();
  check(
    "the check keeps incomplete comparisons separate from matching results and blocks the switch",
    unresolved.same === true && !unresolved.comparisonReady && unresolved.compare.totals.unsettled === 1,
    unresolved.compare.totals,
  );

  const offCalls = { calls: 0 };
  const offAgain = await Effect.runPromise(
    tickHostD1({ DB: main, HOST_DB: countingD1(hosts, offCalls), HOST_D1_MODE: "off" }, now + 60_000),
  );
  await insertHost("host-after-off");
  const afterOff = await changes();
  check(
    "a change of HOST_D1_MODE back to off turns capture off: later host writes give 0 change rows and the cron makes 0 calls to HOST_DB",
    offAgain === null && (await captureEnabled()) === 0 && afterOff.length === 0 && offCalls.calls === 0,
    { result: offAgain, left: afterOff.length, hostCalls: offCalls.calls },
  );
} finally {
  await proxy.dispose();
  await rm(work, { recursive: true, force: true });
}

await mkdir(OUT_DIR, { recursive: true });
const report = { checkedAt: new Date().toISOString(), passed: checks.every((item) => item.passed), checks };
await writeFile(join(OUT_DIR, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const item of checks) process.stdout.write(`${item.passed ? "pass" : "FAIL"}  ${item.name}\n`);
process.stdout.write(`Report: ${join(OUT_DIR, "report.json")}\n`);
if (!report.passed) process.exitCode = 1;
