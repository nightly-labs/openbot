import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { Effect } from "effect";
import { getPlatformProxy } from "wrangler";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { SESSION_IDLE_TIMEOUT_MS } from "../src/server/session-policy";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const SOURCE = join(ROOT, "apps", "auth-api");
const OUT_DIR = join(ROOT, ".openbot-build", "session-idle-expiry");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const DAY_MS = 86_400_000;
const NOW = Date.now();
const USER_ID = "idle-expiry-user";

const SESSIONS = [
  { name: "used yesterday", token: "session-used-yesterday", lastUsedAt: NOW - DAY_MS, active: true },
  { name: "unused 179 days", token: "session-unused-179-days", lastUsedAt: NOW - 179 * DAY_MS, active: true },
  { name: "unused 181 days", token: "session-unused-181-days", lastUsedAt: NOW - 181 * DAY_MS, active: false },
] as const;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
const check = (name: string, passed: boolean, detail?: unknown) => {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
};
const hash = (value: string) => createHash("sha256").update(value).digest("base64url");

const work = await mkdtemp(join(tmpdir(), "session-idle-expiry-e2e-"));
const state = join(work, "state");
const config = join(work, "wrangler.jsonc");
await writeFile(
  config,
  JSON.stringify({
    name: "session-idle-expiry-e2e",
    compatibility_date: "2026-08-18",
    compatibility_flags: ["nodejs_compat"],
    d1_databases: [
      {
        binding: "DB",
        database_name: "openbot-auth-idle",
        database_id: "idle-e2e",
        migrations_dir: join(SOURCE, "migrations"),
      },
    ],
  }),
);
await run(
  WRANGLER,
  ["d1", "migrations", "apply", "openbot-auth-idle", "--local", "--persist-to", state, "-c", config],
  {
    cwd: work,
    env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
    maxBuffer: 64 * 1024 * 1024,
  },
);
const proxy = await getPlatformProxy<{ DB: D1Database }>({
  configPath: config,
  persist: { path: join(state, "v3") },
  envFiles: [],
});

try {
  const database = proxy.env.DB;
  await database
    .prepare("INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(USER_ID, `e2e:${USER_ID}`, "idle@example.test", "Idle", NOW - 200 * DAY_MS, NOW - 200 * DAY_MS)
    .run();
  for (const session of SESSIONS)
    await database
      .prepare(
        "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .bind(session.token, USER_ID, hash(session.token), 8_640_000_000_000_000, NOW - 200 * DAY_MS, session.lastUsedAt)
      .run();

  const repository = new D1AuthRepository(database);
  check("idle limit is 180 days", SESSION_IDLE_TIMEOUT_MS === 180 * DAY_MS, SESSION_IDLE_TIMEOUT_MS);
  for (const session of SESSIONS) {
    const user = await Effect.runPromise(repository.authenticate(session.token, NOW));
    check(
      `${session.name}: ${session.active ? "accepted" : "refused"}`,
      session.active ? user?.id === USER_ID : user === null,
      user?.id ?? null,
    );
  }

  const listed = await Effect.runPromise(repository.listAccountSessions(USER_ID, SESSIONS[0].token, NOW));
  const listedIds = listed.map((session) => session.sessionId).sort();
  const expectedIds = SESSIONS.filter((session) => session.active)
    .map((session) => session.token)
    .sort();
  check(
    "device list leaves out the idle session",
    JSON.stringify(listedIds) === JSON.stringify(expectedIds),
    listedIds,
  );

  const refreshed = await database
    .prepare("SELECT last_used_at FROM auth_sessions WHERE id = ?")
    .bind(SESSIONS[1].token)
    .first<{ last_used_at: number }>();
  check("use of a session restarts its idle period", refreshed?.last_used_at === NOW, refreshed?.last_used_at);

  const later = NOW + 179 * DAY_MS;
  const stillActive = await Effect.runPromise(repository.authenticate(SESSIONS[1].token, later));
  check("a used session stays active for 180 days after its last use", stillActive?.id === USER_ID);
  const expired = await Effect.runPromise(repository.authenticate(SESSIONS[0].token, NOW + 181 * DAY_MS));
  check("a session is refused 180 days after its last use", expired === null);
} finally {
  await proxy.dispose();
  await rm(work, { recursive: true, force: true });
}

await mkdir(OUT_DIR, { recursive: true });
const passed = checks.every((entry) => entry.passed);
await writeFile(
  join(OUT_DIR, "report.json"),
  `${JSON.stringify({ passed, idleTimeoutMs: SESSION_IDLE_TIMEOUT_MS, checks }, null, 2)}\n`,
);
for (const entry of checks) console.log(`${entry.passed ? "ok  " : "FAIL"} ${entry.name}`);
if (!passed) process.exit(1);
