import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { Effect } from "effect";
import { getPlatformProxy } from "wrangler";
import { tickD1Split } from "../src/server/d1-split-copy";
import { tickHostD1 } from "../src/server/host-d1";
import { HOST_D1, HOST_D1_TABLES } from "../src/server/host-d1-tables";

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

function countingD1(database: D1Database, counter: { calls: number }): D1Database {
  const counted = <T>(result: T): T => {
    counter.calls += 1;
    return result;
  };
  return {
    prepare: (query) => counted(database.prepare(query)),
    batch: (statements) => counted(database.batch(statements)),
    exec: (query) => counted(database.exec(query)),
    withSession: (constraintOrBookmark) => counted(database.withSession(constraintOrBookmark)),
    dump: () => counted(database.dump()),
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
    ["insert", "update", "delete"].map((operation) => `${entry.name}:host_d1_${entry.name}_${operation}`),
  ).sort();
  const actualTriggers = triggers.map((row) => `${row.tbl_name}:${row.name}`).sort();
  check(
    "the main D1 has an insert, update and delete capture trigger on each of the 23 host tables, and no other",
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

  for (const mode of ["write", "read", "compare", "unknown"]) {
    await setCapture(1, 0);
    const calls = { calls: 0 };
    const result = await Effect.runPromise(
      tickHostD1({ DB: main, HOST_DB: countingD1(hosts, calls), HOST_D1_MODE: mode }, 2_000),
    );
    const enabled = await captureEnabled();
    check(
      `HOST_D1_MODE ${mode} runs as off: the cron turns capture off and makes 0 calls to HOST_DB`,
      result === null && enabled === 0 && calls.calls === 0,
      { result, enabled, hostCalls: calls.calls },
    );
  }

  const unbound = await Effect.runPromise(tickHostD1({ DB: main, HOST_D1_MODE: "shadow" }, 2_500));
  check(
    "HOST_D1_MODE shadow with no HOST_DB binding runs as off and keeps capture off",
    unbound === null && (await captureEnabled()) === 0,
    { result: unbound },
  );

  const sourceRows = await mainHostRows();
  const shadowCalls = { calls: 0 };
  const shadow = {
    DB: main,
    HOST_DB: countingD1(hosts, shadowCalls),
    HOST_D1_MODE: "shadow",
    HOST_D1_BACKFILL_ROWS: "3",
  };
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
    "HOST_D1_MODE shadow turns capture on and backfills each host table to HOST_DB in runs of HOST_D1_BACKFILL_ROWS rows",
    (await captureEnabled()) === 1 &&
      sourceRows > 3 &&
      runs.length > 1 &&
      backfillDifferent.length === 0 &&
      shadowCalls.calls > 0,
    { sourceRows, runs: runs.length, different: backfillDifferent, hostCalls: shadowCalls.calls },
  );
  check(
    "HOST_D1_MODE shadow keeps the main D1 as the truth and HOST_DB open",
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
    "with HOST_D1_MODE shadow, the next cron drains the captured inserts, updates and cascade deletes to HOST_DB",
    queued > 0 && leftAfterDrain === 0 && drainDifferent.length === 0 && (drain?.drained ?? 0) >= queued,
    { queued, left: leftAfterDrain, drain, different: drainDifferent },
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
