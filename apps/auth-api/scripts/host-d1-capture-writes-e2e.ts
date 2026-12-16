import { spawn } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Effect, Exit } from "effect";
import { CompanySignInService } from "../src/server/company-sign-in";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const SCRIPTS = join(ROOT, "apps", "auth-api", "scripts");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const OUT = join(ROOT, ".openbot-build", "host-d1-capture-writes");

const HOST_TABLE_SCRIPTS = [
  "hosted-pool-assignment",
  "hosted-pool-refill",
  "hosted-pool-restore",
  "hosted-operator-host",
  "hosted-operator-pool",
  "hosted-held-resume",
  "hosted-failed-stop",
  "hosted-failing-stop",
  "hosted-retention-wake",
  "hosted-start-time",
  "hosted-start-wait",
  "invite-acceptance",
  "host-key-handover",
  "owner-transfer-host-list",
  "remote-auth-events",
  "remote-signal-homes",
  "remote-resume-batch",
  "telegram-chat-takeover",
  "signal-host-home-ingress",
  "auth-retention",
  "revocation-latency",
  "cloud-authorization",
  "host-list-batch",
  "watch-sessions",
  "session-start-ticket",
  "slack-workspace-release",
  "account-activity",
  "auth-event-push",
  "session-idle-expiry",
] as const;

const NODE_HOST_TABLE_SCRIPTS = ["host-list-copy"] as const;

interface Check {
  readonly name: string;
  readonly passed: boolean;
  readonly detail?: unknown;
}

const checks: Check[] = [];

async function migratedDatabase() {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  const files = (await readdir(MIGRATIONS)).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) database.exec(await readFile(join(MIGRATIONS, file), "utf8"));
  return { database, d1: sqliteD1(database) };
}

async function captureSwitchCounts() {
  const { database, d1 } = await migratedDatabase();
  await d1
    .prepare(
      "INSERT INTO users (id, identity_key, email, created_at, updated_at) VALUES ('u', 'u', 'u@example.test', 1, 1)",
    )
    .run();
  await d1
    .prepare(
      "INSERT INTO remote_hosts (host_id, owner_user_id, name, created_at, updated_at) VALUES ('h', 'u', 'H', 1, 1)",
    )
    .run();
  const updated = await d1.prepare("UPDATE remote_hosts SET name = 'Renamed' WHERE host_id = 'h'").run();
  const captured = database.prepare("SELECT count(*) AS rows FROM host_d1_changes").get()?.rows;
  checks.push({
    name: "with HOST_D1_CAPTURE=on, the test D1 records host changes and a one-row host update reports meta.changes 2",
    passed: updated.meta.changes === 2 && Number(captured) === 2,
    detail: { changes: updated.meta.changes, captured },
  });
}

async function companySignInWrites() {
  const { database, d1 } = await migratedDatabase();
  database.exec(`
    INSERT INTO users (id, identity_key, email, created_at, updated_at) VALUES ('owner', 'owner', 'owner@example.test', 1, 1);
    INSERT INTO remote_hosts (host_id, owner_user_id, name, created_at, updated_at) VALUES ('tested', 'owner', 'Tested', 1, 1);
    INSERT INTO remote_hosts (host_id, owner_user_id, name, created_at, updated_at) VALUES ('untested', 'owner', 'Untested', 1, 1);
    INSERT INTO company_sign_in_connections (host_id, issuer, client_id, client_secret_ciphertext, updated_by_user_id,
      tested_at, created_at, updated_at) VALUES ('tested', 'https://issuer.example.test', 'client', 'sealed', 'owner', 1, 1, 1);
  `);
  const service = new CompanySignInService({ DB: d1, COMPANY_SIGN_IN_SECRET: "s".repeat(32) }, { now: () => 1_000 });
  const owner = {
    id: "owner",
    email: "owner@example.test",
    name: null,
    avatarUrl: null,
    analyticsEnabled: null,
    chatColor: null,
  };
  const enabled = await Effect.runPromiseExit(service.setEnabled(owner, "tested", true));
  const token = await Effect.runPromiseExit(service.createScimToken(owner, "tested"));
  const untested = await Effect.runPromiseExit(service.setEnabled(owner, "untested", true));
  const stored = database
    .prepare("SELECT enabled, scim_token_hash FROM company_sign_in_connections WHERE host_id = 'tested'")
    .get();
  checks.push({
    name: "with capture on, company sign-in turns on and makes a SCIM token for a tested server, and refuses an untested one",
    passed:
      Exit.isSuccess(enabled) &&
      Exit.isSuccess(token) &&
      Exit.isFailure(untested) &&
      stored?.enabled === 1 &&
      typeof stored.scim_token_hash === "string",
    detail: {
      enabled: Exit.isSuccess(enabled),
      token: Exit.isSuccess(token),
      untested: Exit.isFailure(untested),
      stored,
    },
  });
}

function runScript(name: string, runtime: string): Promise<{ code: number | null; output: string }> {
  return new Promise((resolveRun) => {
    const child = spawn(runtime, [join(SCRIPTS, `${name}-e2e.ts`)], {
      cwd: ROOT,
      env: { ...process.env, HOST_D1_CAPTURE: "on" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      output += chunk;
    });
    child.on("close", (code) => resolveRun({ code, output }));
  });
}

process.env.HOST_D1_CAPTURE = "on";
await captureSwitchCounts();
await companySignInWrites();
const selected = new Set(process.argv.slice(2));
const scripts = [
  ...HOST_TABLE_SCRIPTS.map((name) => ({ name, runtime: process.execPath })),
  ...NODE_HOST_TABLE_SCRIPTS.map((name) => ({ name, runtime: "node" })),
].filter(({ name }) => selected.size === 0 || selected.has(name));
const SHARED_RUNNERS = 3;
const ALONE_IN_ORDER = [
  "host-list-copy",
  "auth-event-push",
  "session-idle-expiry",
  "signal-host-home-ingress",
  "revocation-latency",
];
const entries = [...scripts.entries()];
const aloneQueue = ALONE_IN_ORDER.flatMap((alone) => entries.filter(([, { name }]) => name === alone)).values();
const sharedQueue = entries.filter(([, { name }]) => !ALONE_IN_ORDER.includes(name)).values();
const finished: { index: number; name: string; code: number | null; output: string }[] = [];
async function runQueued(queue: Iterable<[number, { name: string; runtime: string }]>): Promise<void> {
  for (const [index, { name, runtime }] of queue) finished.push({ index, name, ...(await runScript(name, runtime)) });
}
await Promise.all([runQueued(aloneQueue), ...Array.from({ length: SHARED_RUNNERS }, () => runQueued(sharedQueue))]);
for (const { name, code, output } of finished.sort((left, right) => left.index - right.index)) {
  checks.push({
    name: `${name}-e2e passes with host D1 capture on`,
    passed: code === 0,
    ...(code === 0 ? {} : { detail: { code, tail: output.split("\n").slice(-40).join("\n") } }),
  });
}

await mkdir(OUT, { recursive: true });
const report = { checkedAt: new Date().toISOString(), passed: checks.every((item) => item.passed), checks };
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const item of checks) process.stdout.write(`${item.passed ? "pass" : "FAIL"}  ${item.name}\n`);
process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
if (!report.passed) process.exitCode = 1;
