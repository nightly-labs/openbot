import { type ChildProcess, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { DatabaseSync } from "node:sqlite";
import type { AccountSession } from "@openbot/contracts/mobile-connect";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { CentralAuthManager } from "../src/main/central-auth-manager";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "hosted-server-session-revoke-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const SERVER = join(ROOT, "apps", "auth-api", "scripts", "mobile-connected-devices-server.ts");
const START_LIMIT_MS = 20_000;
const YEAR_MS = 365 * 86_400_000;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function errorCodeOf(body: unknown): string | null {
  return isDynamicRecord(body) && isDynamicRecord(body.error) && isString(body.error.code) ? body.error.code : null;
}

function startAccountServer(databasePath: string): Promise<{ child: ChildProcess; port: number }> {
  const child = spawn(process.execPath, [SERVER, databasePath], { stdio: ["ignore", "pipe", "inherit"] });
  return new Promise((resolvePort, reject) => {
    const timer = setTimeout(() => reject(new Error("The account server did not start.")), START_LIMIT_MS);
    child.once("exit", (code) => reject(new Error(`The account server stopped with code ${code}.`)));
    if (!child.stdout) return reject(new Error("The account server has no output."));
    createInterface({ input: child.stdout }).once("line", (line) => {
      clearTimeout(timer);
      const port = Number(JSON.parse(line).port);
      if (!Number.isInteger(port)) return reject(new Error("The account server has no port."));
      resolvePort({ child, port });
    });
  });
}

function addHostedServer(
  database: DatabaseSync,
  input: { userId: string; name: string; operatorHost: string | null },
): string {
  const now = Date.now();
  const sessionId = randomUUID();
  database
    .prepare(
      "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(sessionId, input.userId, `hash-${sessionId}`, now + YEAR_MS, now, now);
  database
    .prepare(
      `INSERT INTO hosted_servers(
         server_id, owner_user_id, name, provider_template, operator_host, size, plan, billing_interval, currency,
         desired_state, observed_state, auth_session_id, idempotency_key, last_active_at, created_at, updated_at
       ) VALUES (?, ?, ?, 'tpl_1', ?, 'small', 'starter', 'month', 'eur', 'running', 'running', ?, ?, ?, ?, ?)`,
    )
    .run(randomUUID(), input.userId, input.name, input.operatorHost, sessionId, randomUUID(), now, now, now);
  return sessionId;
}

function revokedAt(database: DatabaseSync, sessionId: string): number | null {
  const row = database.prepare("SELECT revoked_at FROM auth_sessions WHERE id = ?").get(sessionId);
  return row && typeof row.revoked_at === "number" ? row.revoked_at : null;
}

const root = await mkdtemp(join(tmpdir(), "openbot-hosted-server-session-revoke-"));
const databasePath = join(root, "auth.db");
const database = new DatabaseSync(databasePath);
database.exec("PRAGMA foreign_keys = ON");
for (const name of (await readdir(MIGRATIONS)).sort()) database.exec(await readFile(join(MIGRATIONS, name), "utf8"));

let server: ChildProcess | undefined;
let error: string | undefined;
try {
  const started = await startAccountServer(databasePath);
  server = started.child;
  const apiUrl = `http://127.0.0.1:${started.port}`;
  const desktop = new CentralAuthManager({
    apiUrl,
    storagePath: join(root, "session.bin"),
    encrypt: (value) => Buffer.from(value),
    decrypt: (value) => value.toString(),
  });
  try {
    await runCauseEffect(desktop.initialize());
    const sent = await runCauseEffect(desktop.requestEmailCode("owner@example.com"));
    if (sent.status !== "code_sent" || !sent.developmentCode) throw new Error("The desktop got no sign-in code.");
    const signedIn = await runCauseEffect(desktop.verifyEmailCode(sent.challengeId, sent.developmentCode));
    if (signedIn.status !== "signed_in") throw new Error("The desktop did not sign in.");
    const userId = signedIn.user.id;

    const pool = addHostedServer(database, { userId, name: "Pool server", operatorHost: "leaseweb:12728110" });
    const boat = addHostedServer(database, { userId, name: "Boat server", operatorHost: null });

    const sessions = await runCauseEffect(desktop.listAccountSessions());
    const listed = (sessionId: string): AccountSession | undefined =>
      sessions.find((session) => session.sessionId === sessionId);
    check(
      "the session list marks the pool server session as not revocable",
      listed(pool)?.hostedServer === true && listed(pool)?.revocable === false,
      listed(pool),
    );
    check(
      "the session list keeps the boat server session revocable",
      listed(boat)?.hostedServer === true && listed(boat)?.revocable === undefined,
      listed(boat),
    );
    check(
      "the session list keeps ordinary sessions revocable",
      sessions.filter((session) => !session.hostedServer).every((session) => session.revocable === undefined),
      sessions,
    );

    const refusedByDesktop = await runCauseEffect(desktop.revokeAccountSession(pool)).then(
      () => null,
      (cause: unknown) => (cause instanceof Error ? cause.message : String(cause)),
    );
    check("the desktop cannot disconnect the pool server session", refusedByDesktop !== null, {
      message: refusedByDesktop,
    });

    const stored = JSON.parse(Buffer.from(await readFile(join(root, "session.bin"), "utf8"), "base64").toString());
    const token = isDynamicRecord(stored) && isString(stored.sessionToken) ? stored.sessionToken : "";
    const direct = await fetch(`${apiUrl}/v1/mobile-auth/devices/${encodeURIComponent(pool)}?includeDesktop=true`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const directBody = await direct.json().catch(() => null);
    check(
      "the account service refuses a direct revoke of the pool server session with 409",
      direct.status === 409 && errorCodeOf(directBody) === "hosted_server_session_protected",
      { status: direct.status, code: errorCodeOf(directBody) },
    );
    check("the pool server session stays signed in", revokedAt(database, pool) === null);

    await runCauseEffect(desktop.revokeAccountSession(boat));
    check("the desktop can still disconnect the boat server session", revokedAt(database, boat) !== null);
  } finally {
    await runCauseEffect(desktop.dispose());
  }
} catch (cause) {
  error = cause instanceof Error ? cause.message : String(cause);
} finally {
  if (server && server.exitCode === null) {
    const stopped = new Promise((done) => server?.once("exit", done));
    server.kill("SIGTERM");
    await stopped;
  }
  database.close();
  await rm(root, { recursive: true, force: true });
}

const passed = !error && checks.length > 0 && checks.every((item) => item.passed);
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks, error }, null, 2)}\n`);
for (const item of checks) process.stdout.write(`${item.passed ? "PASS" : "FAIL"} ${item.name}\n`);
process.stdout.write(
  `${passed ? "PASS" : "FAIL"}${error ? `: ${error}` : ""}: report in ${join(OUT, "report.json")}\n`,
);
if (!passed) process.exitCode = 1;
