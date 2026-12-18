import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const root = resolve(import.meta.dirname, "../..");
const out = join(root, ".openbot-build", "pool-move-assignment-e2e");
const migrations = join(root, "apps/auth-api/migrations");
mkdirSync(out, { recursive: true });

const wrangler = `import { DatabaseSync } from "node:sqlite";
const sql = process.argv.find(arg => arg.startsWith("--command=")).slice("--command=".length);
const db = new DatabaseSync(process.env.DB_FILE, { readOnly: true });
process.stdout.write(JSON.stringify([{ results: db.prepare(sql).all() }]));
`;

const provider = `import { DatabaseSync } from "node:sqlite";
globalThis.fetch = async (url) => {
  const { pathname, search } = new URL(url);
  if (pathname === "/publicCloud/v1/vps" && search) return Response.json({ _metadata: { totalCount: 0 }, vps: [] });
  if (pathname !== "/publicCloud/v1/vps/101") throw new Error("Unexpected provider request");
  const db = new DatabaseSync(process.env.DB_FILE);
  db.prepare("UPDATE hosted_servers SET operator_host = ?, move_started_at = COALESCE(?, move_started_at) WHERE server_id = 'moving'")
    .run(process.env.ASSIGNMENT, process.env.CLAIM === "during" ? Date.now() : null);
  db.close();
  return Response.json({ id: "101", datacenter: "AMS-01", pack: "Leaseweb VPS 1", reference: "pool-test-01",
    state: "RUNNING", ips: [{ ip: "192.0.2.1", version: 4, mainIp: true }] });
};
`;

type Claim = "before" | "during" | "expired" | "archived" | "none";

function run(command: "sync" | "moves", assignment: string, claim: Claim) {
  const dir = mkdtempSync(join(out, "case-"));
  const file = join(dir, "pool.db");
  const db = new DatabaseSync(file);
  try {
    for (const name of readdirSync(migrations).sort()) db.exec(readFileSync(join(migrations, name), "utf8"));
    db.exec(`
      INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES ('owner', 'owner', 'owner@example.test', 1, 1);
      INSERT INTO operator_hosts(host_id, location, product, added_at, assign_token_hash, seen_at) VALUES
        ('leaseweb:101', 'AMS-01', 'VPS01', 1, NULL, NULL),
        ('leaseweb:102', 'AMS-01', 'VPS01', 1, NULL, NULL),
        ('leaseweb:103', 'AMS-01', 'VPS02', 1, 'ready', unixepoch() * 1000);
      INSERT INTO hosted_servers(server_id, owner_user_id, name, operator_host, size, plan, billing_interval, currency,
        desired_state, observed_state, idempotency_key, move_requested_at, created_at, updated_at)
      VALUES ('moving', 'owner', 'Moving', 'leaseweb:101', 'default', 'standard', 'month', 'eur',
        'running', 'running', 'moving', 1, 1, 1);
    `);
    if (claim === "before" || claim === "expired" || claim === "archived") {
      const started = Date.now() - (claim === "expired" ? 7 * 60 * 60_000 : 0);
      db.prepare("UPDATE hosted_servers SET move_started_at = ?, move_requested_at = NULL").run(started);
      if (claim === "archived") {
        db.prepare(`INSERT INTO hosted_server_archives(object_key, server_id, region, bucket, version_id, size_bytes,
          sha256, wrapped_key, plan_ended_at, delete_after, created_at)
          VALUES (?, 'moving', 'eu', 'test', 'version', 1, ?, 'test', ?, ?, ?)`).run(
          `eu/moving/${started}.tar.age`,
          "0".repeat(64),
          started,
          started + 86_400_000,
          started,
        );
      }
    }
    writeFileSync(join(dir, "provider.js"), provider);
    writeFileSync(join(dir, "wrangler.js"), wrangler);
    writeFileSync(join(dir, "bunx"), '#!/bin/sh\nexec "$BUN" --no-env-file "$HOME/wrangler.js" "$@"\n', {
      mode: 0o700,
    });
    writeFileSync(join(dir, "ssh"), '#!/bin/sh\n: >"$HOME/ssh-called"\nexit 255\n', { mode: 0o700 });
    const result = spawnSync(
      process.execPath,
      [
        "--no-env-file",
        "--preload",
        join(dir, "provider.js"),
        join(import.meta.dirname, "leaseweb-pool.ts"),
        command,
        "--env=test",
        "--apply",
      ],
      {
        env: {
          HOME: dir,
          PATH: `${dir}:/usr/bin:/bin`,
          BUN: process.execPath,
          DB_FILE: file,
          LEASEWEB_API_KEY_NL: "test",
          ASSIGNMENT: assignment,
          CLAIM: claim,
        },
        encoding: "utf8",
      },
    );
    if (result.error) throw result.error;
    const row = db.prepare("SELECT operator_host FROM hosted_servers WHERE server_id = 'moving'").get();
    assert.equal(row?.operator_host, assignment, result.stderr);
    return { ssh: existsSync(join(dir, "ssh-called")), exit: result.status };
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

const cases = [
  { command: "sync", assignment: "leaseweb:103", claim: "none", expectSsh: false },
  { command: "moves", assignment: "leaseweb:102", claim: "none", expectSsh: false },
  { command: "moves", assignment: "leaseweb:101", claim: "during", expectSsh: false },
  { command: "moves", assignment: "leaseweb:101", claim: "before", expectSsh: false },
  { command: "moves", assignment: "leaseweb:101", claim: "expired", expectSsh: true },
  { command: "moves", assignment: "leaseweb:101", claim: "archived", expectSsh: true },
  { command: "moves", assignment: "leaseweb:101", claim: "none", expectSsh: true },
] as const;
const results = cases.map((entry) => ({ ...entry, ...run(entry.command, entry.assignment, entry.claim) }));
writeFileSync(join(out, "report.json"), `${JSON.stringify(results, null, 2)}\n`);
for (const result of results) {
  assert.equal(result.ssh, result.expectSsh, JSON.stringify(result));
  assert.equal(result.exit, result.expectSsh ? 1 : 0, JSON.stringify(result));
}
