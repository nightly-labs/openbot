import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Effect } from "effect";
import { ACCOUNT_ANALYTICS_SCHEMA_VERSION, createAccountAnalytics } from "../src/server/account-analytics";
import { readServerUsageReport, recordServerUsage, type ServerUsageReport } from "../src/server/server-usage";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "server-usage-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const NOON_25TH = Date.parse("2026-11-25T11:00:00Z");

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function migratedDatabase(): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of readdirSync(MIGRATIONS).sort()) database.exec(readFileSync(join(MIGRATIONS, name), "utf8"));
  for (const id of ["owner", "member", "opted-out", "hosted-owner"]) {
    database
      .prepare("INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES (?, ?, ?, 1, 1)")
      .run(id, `email:${id}`, `${id}@example.test`);
  }
  database.prepare("UPDATE users SET analytics_enabled = 0, analytics_answered_at = 1 WHERE id = 'opted-out'").run();
  database.prepare("UPDATE users SET analytics_enabled = 1, analytics_answered_at = 1 WHERE id = 'hosted-owner'").run();
  const host = database.prepare(
    "INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at) VALUES (?, ?, 'Host', 1, 1)",
  );
  host.run("self-host", "owner");
  host.run("off-host", "opted-out");
  host.run("hosted-host", "hosted-owner");
  database
    .prepare(
      `INSERT INTO hosted_servers(server_id, owner_user_id, name, size, plan, billing_interval, currency,
         desired_state, observed_state, idempotency_key, created_at, updated_at)
       VALUES ('hosted-host', 'hosted-owner', 'Hosted', 'default', 'standard', 'month', 'eur',
         'running', 'running', 'key', 1, 1)`,
    )
    .run();
  return database;
}

interface SentBody {
  payload: {
    name: string;
    profileId?: string;
    properties: {
      day?: string;
      kind?: string;
      time_zone?: string;
      ai_tasks?: number;
      active_members?: number;
      phone_members?: number;
      phone_messages?: number;
      report_id?: string;
      web_members?: number;
      web_messages?: number;
      desktop_members?: number;
      desktop_messages?: number;
      watch_members?: number;
      watch_messages?: number;
      extension_members?: number;
      extension_messages?: number;
      other_members?: number;
      other_messages?: number;
      event_schema_version?: number;
      __timestamp?: string;
    };
  };
}

async function main() {
  const sqlite = migratedDatabase();
  const database = sqliteD1(sqlite);
  const sent: SentBody[] = [];
  const scheduled: Effect.Effect<void>[] = [];
  const analytics = createAccountAnalytics({
    clientId: "client",
    clientSecret: "secret",
    database,
    schedule: (send) => scheduled.push(send),
    fetch: async (_input, init) => {
      sent.push(JSON.parse(String(init.body)));
      return new Response("{}", { status: 200 });
    },
  });
  const report = (serverId: string, day = "2026-11-24"): ServerUsageReport => ({
    serverId,
    day,
    aiTasks: 7,
    activeMembers: 2,
    clients: { phone: { activeMembers: 2, messages: 5 }, web: { activeMembers: 1, messages: 1 } },
  });
  const recordDay = async (caller: string, serverId: string, day: string) => {
    const result = await Effect.runPromise(
      recordServerUsage({ database, hosts: database }, analytics, caller, report(serverId, day)),
    );
    await Effect.runPromise(Effect.all(scheduled.splice(0), { discard: true }));
    return result;
  };
  const record = (caller: string, serverId: string) => recordDay(caller, serverId, "2026-11-24");

  const self = await record("owner", "self-host");
  const hosted = await record("hosted-owner", "hosted-host");
  check(
    "an owner records the usage of a self-run server and of a hosted server",
    self.recorded && hosted.recorded && sent.length === 2,
    { self, hosted, sent: sent.length },
  );
  check(
    "the kind tells a self-run server from a hosted server",
    sent[0]?.payload.properties.kind === "self" && sent[1]?.payload.properties.kind === "hosted",
    sent.map((body) => body.payload.properties.kind),
  );
  check(
    "the event goes under the owner's account ID, on its own day, with the counts and no server ID",
    sent.every(
      (body) =>
        body.payload.name === "server_usage_day" &&
        body.payload.properties.day === "2026-11-24" &&
        body.payload.properties.__timestamp === "2026-11-24T12:00:00.000Z" &&
        body.payload.properties.time_zone === "Europe/Warsaw" &&
        body.payload.properties.ai_tasks === 7 &&
        body.payload.properties.active_members === 2 &&
        body.payload.properties.event_schema_version === ACCOUNT_ANALYTICS_SCHEMA_VERSION &&
        !JSON.stringify(body).includes("-host"),
    ) &&
      sent[0]?.payload.profileId === "owner" &&
      sent[1]?.payload.profileId === "hosted-owner",
    sent,
  );

  const reportIds = sent.map((body) => body.payload.properties.report_id);
  const again = await record("owner", "self-host");
  const nextDay = await recordDay("owner", "self-host", "2026-11-23");
  check(
    "a report ID names one server and day: the same report gets the same ID, another server or day another ID",
    again.recorded &&
      nextDay.recorded &&
      reportIds.every((id) => typeof id === "string" && /^[A-Za-z0-9_-]{16}$/u.test(id)) &&
      reportIds[0] !== reportIds[1] &&
      sent[2]?.payload.properties.report_id === reportIds[0] &&
      sent[3]?.payload.properties.report_id !== reportIds[0],
    { reportIds, again: sent[2]?.payload.properties.report_id, nextDay: sent[3]?.payload.properties.report_id },
  );
  sent.splice(2);

  const appCounts = sent.map((body) => {
    const properties = body.payload.properties;
    return [
      properties.phone_members,
      properties.phone_messages,
      properties.web_members,
      properties.web_messages,
      properties.desktop_members,
      properties.desktop_messages,
      properties.watch_members,
      properties.watch_messages,
      properties.extension_members,
      properties.extension_messages,
      properties.other_members,
      properties.other_messages,
    ];
  });
  check(
    "the event has the members and messages of each app, and zero for an app with no use",
    appCounts.every((counts) => JSON.stringify(counts) === JSON.stringify([2, 5, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0])),
    appCounts,
  );

  sent.length = 0;
  const notOwner = await record("member", "self-host");
  const unknownServer = await record("owner", "missing-host");
  const optedOut = await record("opted-out", "off-host");
  check(
    "a caller that does not own the server, an unknown server and an owner with analytics off send nothing",
    !notOwner.recorded && !unknownServer.recorded && !optedOut.recorded && sent.length === 0,
    { notOwner, unknownServer, optedOut, sent: sent.length },
  );

  const valid = { serverId: "self-host", day: "2026-11-24", aiTasks: 3, activeMembers: 1 };
  const phone = { activeMembers: 1, messages: 4 };
  check(
    "the report is validated",
    readServerUsageReport(valid, NOON_25TH) !== null &&
      readServerUsageReport({ ...valid, day: "2026-11-25" }, NOON_25TH) !== null &&
      readServerUsageReport({ ...valid, day: "2026-11-10" }, NOON_25TH) !== null &&
      readServerUsageReport({ ...valid, day: "2026-11-26" }, NOON_25TH) === null &&
      readServerUsageReport({ ...valid, day: "2026-11-09" }, NOON_25TH) === null &&
      readServerUsageReport({ ...valid, day: "24-11-2026" }, NOON_25TH) === null &&
      readServerUsageReport({ ...valid, serverId: "bad id" }, NOON_25TH) === null &&
      readServerUsageReport({ ...valid, aiTasks: -1 }, NOON_25TH) === null &&
      readServerUsageReport({ ...valid, aiTasks: 1.5 }, NOON_25TH) === null &&
      readServerUsageReport({ ...valid, activeMembers: "2" }, NOON_25TH) === null,
  );
  const dstBoundaries = [
    { now: "2026-11-01T22:30:00Z", oldest: "2026-10-17", expired: "2026-10-16" },
    { now: "2026-03-31T22:30:00Z", oldest: "2026-03-17", expired: "2026-03-16" },
  ];
  for (const { now, oldest, expired } of dstBoundaries) {
    const at = Date.parse(now);
    const retained = readServerUsageReport({ ...valid, day: oldest }, at);
    const tooOld = readServerUsageReport({ ...valid, day: expired }, at);
    check(
      `the 15-day report window follows Warsaw dates across the clock change at ${now}`,
      retained !== null && tooOld === null,
      { retained, tooOld },
    );
  }
  check(
    "the app counts are optional, an unknown app is ignored, and a bad count refuses the report",
    JSON.stringify(readServerUsageReport(valid, NOON_25TH)?.clients) === "{}" &&
      JSON.stringify(readServerUsageReport({ ...valid, clients: { phone, tv: phone } }, NOON_25TH)?.clients) ===
        JSON.stringify({ phone }) &&
      readServerUsageReport({ ...valid, clients: [] }, NOON_25TH) === null &&
      readServerUsageReport({ ...valid, clients: { phone: { activeMembers: 1 } } }, NOON_25TH) === null &&
      readServerUsageReport({ ...valid, clients: { web: { activeMembers: -1, messages: 0 } } }, NOON_25TH) === null,
  );

  await mkdir(OUT, { recursive: true });
  const passed = checks.every((entry) => entry.passed);
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
  for (const entry of checks) process.stdout.write(`${entry.passed ? "ok" : "FAIL"} ${entry.name}\n`);
  if (!passed) process.exit(1);
}

await main();
