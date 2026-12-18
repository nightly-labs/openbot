import { createHash, randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { defaultFollowUpPreferences, isFollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { plugin } from "bun";
import { createFileRoute, shimRouteHandler } from "./file-route-shim";
import { sqliteD1 } from "./sqlite-d1";

const app = resolve(import.meta.dirname, "..");
const out = resolve(app, "../../.openbot-build/follow-up-preferences");
const migrations = join(app, "migrations");
const migration = "0112_follow_up_preferences.sql";
const origin = "https://account.openbot.test";
const webhook = "https://signal.test/internal/auth-events";
const database = new DatabaseSync(":memory:");
const now = Date.now();
const checks: { name: string; passed: boolean }[] = [];
const check = (name: string, passed: boolean) => checks.push({ name, passed });
const pending: Promise<unknown>[] = [];
const notifications: string[] = [];
const originalFetch = globalThis.fetch;
const deliver = async (input: string | URL | Request, init?: RequestInit) => {
  if (String(input) !== webhook) throw new Error("Unexpected request.");
  notifications.push(String(init?.body));
  return new Response(null, { status: 204 });
};

function addUser(id: string) {
  database
    .prepare("INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, `email:${id}`, `${id}@example.test`, id, now, now);
}

function addSession(id: string, user: string) {
  const token = randomBytes(32).toString("base64url");
  database
    .prepare(
      "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(id, user, createHash("sha256").update(token).digest("base64url"), now + 86_400_000, now, now);
  return token;
}

const keys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const bucket = { get: async () => null, put: async () => null, delete: async () => undefined };
const limiter = { limit: async () => ({ success: true }) };
const env = {
  DB: sqliteD1(database),
  AVATARS: bucket,
  SKILLS: bucket,
  SITES: bucket,
  MARKETPLACE_INGRESS_RATE_LIMITER: limiter,
  MARKETPLACE_MUTATION_RATE_LIMITER: limiter,
  MARKETPLACE_UPLOAD_RATE_LIMITER: limiter,
  SITE_REPORT_RATE_LIMITER: limiter,
  GITHUB_TOKEN_RATE_LIMITER: limiter,
  AUTH_EXPOSE_DEVELOPMENT_CODE: "true",
  REMOTE_AUTH_WEBHOOK_URL: webhook,
  REMOTE_AUTH_WEBHOOK_SECRET: randomBytes(32).toString("base64url"),
  REMOTE_TICKET_KEY_ID: "ticket",
  REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({
    ...(await crypto.subtle.exportKey("jwk", keys.privateKey)),
    kid: "ticket",
  }),
  REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({
    keys: [{ ...(await crypto.subtle.exportKey("jwk", keys.publicKey)), kid: "ticket" }],
  }),
};
plugin({
  name: "follow-up-preferences-worker",
  setup(build) {
    build.module("cloudflare:workers", () => ({
      exports: { env, waitUntil: (promise: Promise<unknown>) => pending.push(promise) },
      loader: "object",
    }));
    build.module("@tanstack/solid-router", () => ({ exports: { createFileRoute }, loader: "object" }));
  },
});

const src = join(app, "src");
for (const path of ["v1/me", "v1/me/follow-ups", "api/browser/$"]) await import(join(src, `routes/${path}.ts`));
const { createWorkerHandler } = await import(join(src, "server/worker-handler.ts"));
const { CLOSE_ACCOUNT_USER_SQL } = await import(join(src, "server/d1-auth-repository.ts"));
const worker = createWorkerHandler((request: Request) => {
  const path = new URL(request.url).pathname;
  const handler = path.startsWith("/api/browser/")
    ? shimRouteHandler("ANY", "/api/browser/$")
    : shimRouteHandler(request.method, path);
  if (!handler) throw new Error("Missing test route.");
  return handler({ request, params: {} });
});

async function request(path: string, token: string, body?: unknown, requestOrigin = origin) {
  const headers = new Headers({ "content-type": "application/json", origin: requestOrigin });
  if (path.startsWith("/api/browser/")) {
    headers.set("Cookie", `__Host-openbot-web=${token}`);
    headers.set("X-OpenBot-Browser", "1");
  } else if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await worker.fetch(
    new Request(new URL(path, origin), {
      headers,
      ...(body ? { method: "PUT", body: JSON.stringify(body) } : {}),
    }),
    env,
  );
  while (pending.length) await Promise.all(pending.splice(0));
  const result = await response.json();
  if (!isDynamicRecord(result)) throw new Error("Invalid account response.");
  const profile = isDynamicRecord(result.user) ? result.user : result;
  return { status: response.status, result, preferences: profile.followUpPreferences };
}

globalThis.fetch = Object.assign(deliver, { preconnect: originalFetch.preconnect });
try {
  const names = readdirSync(migrations).sort();
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of names.filter((file) => file < migration))
    database.exec(readFileSync(join(migrations, name), "utf8"));
  addUser("owner");
  const desktop = addSession("desktop", "owner");
  for (const name of names.filter((file) => file >= migration))
    database.exec(readFileSync(join(migrations, name), "utf8"));
  addUser("member");
  database.prepare("UPDATE users SET name = ? WHERE id = ?").run("Saved name", "owner");
  const phone = addSession("phone", "owner");
  const member = addSession("other-device", "member");
  database.exec(`
    INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at) VALUES ('test-host', 'owner', 'Host', 1, 1);
    INSERT INTO remote_memberships(membership_id, host_id, user_id, role, created_at, updated_at)
    VALUES ('member-1', 'test-host', 'owner', 'owner', 1, 1), ('member-2', 'test-host', 'member', 'member', 1, 1);
  `);
  const get = "/v1/me";
  const put = "/v1/me/follow-ups";
  const browser = "/api/browser/v1/me/follow-ups";
  const first = await request(get, desktop);
  check(
    "An existing account, its session and old writes survive the migration",
    first.status === 200 && first.result.name === "Saved name" && first.preferences === null,
  );
  const preferences = { ...defaultFollowUpPreferences("Europe/Warsaw"), enabled: false, alerts: false };
  check("A missing session is refused", (await request(put, "", { preferences })).status === 401);
  check(
    "A write from a different origin is refused",
    (await request(browser, desktop, { preferences }, "https://other.test")).status === 403,
  );
  for (const extra of [
    { focus: "private" },
    { mailboxId: "private" },
    { timezone: "Bad/Zone" },
    { endHour: 4 },
    { topics: ["unknown"] },
  ]) {
    check(
      `Refuse invalid or private settings for ${Object.keys(extra)[0]}`,
      (await request(put, phone, { preferences: { ...preferences, ...extra } })).status === 400,
    );
  }
  check(
    "A device cannot select an account to change",
    (await request(put, phone, { userId: "member", preferences })).status === 400,
  );
  const saved = await request(put, desktop, { preferences });
  check(
    "A desktop saves its own first revision",
    saved.status === 200 &&
      isFollowUpPreferences(saved.preferences) &&
      saved.preferences.revision === 1 &&
      !saved.preferences.enabled,
  );
  const second = await request("/api/browser/session", phone);
  if (!isFollowUpPreferences(second.preferences)) throw new Error("The new settings did not reach the other device.");
  check(
    "Another session reads the new settings",
    second.status === 200 &&
      second.preferences.revision === 1 &&
      !second.preferences.enabled &&
      !second.preferences.alerts,
  );
  const stale = await request(browser, phone, { preferences: { ...preferences, enabled: true } });
  check(
    "A stale device cannot overwrite a pause",
    stale.status === 409 && isDynamicRecord(stale.result.error) && stale.result.error.code === "follow_ups_stale",
  );
  const resumed = await request(browser, phone, {
    preferences: { ...second.preferences, enabled: true, startHour: 8 },
  });
  const latest = await request(get, desktop);
  check(
    "A browser can resume checks on the desktop",
    resumed.status === 200 &&
      isFollowUpPreferences(latest.preferences) &&
      latest.preferences.enabled &&
      latest.preferences.revision === 2 &&
      latest.preferences.startHour === 8,
  );
  const other = await request(get, member);
  check("A second account keeps its own defaults", other.status === 200 && other.preferences === null);
  const directory = await request("/api/browser/v2/remote/hosts/test-host/members", member);
  check(
    "The host directory omits personal settings",
    directory.status === 200 &&
      Array.isArray(directory.result.members) &&
      directory.result.members.length === 2 &&
      !JSON.stringify(directory.result).includes("followUpPreferences"),
  );
  check(
    "Only the two successful writes send profile change events without preferences",
    notifications.length === 2 &&
      notifications.every((text) => {
        const event = JSON.parse(text);
        return (
          isDynamicRecord(event) &&
          event.type === "account-profile-changed" &&
          event.userId === "owner" &&
          Object.keys(event).length === 2
        );
      }),
  );
  const rows = database
    .prepare("SELECT id FROM auth_session_changes WHERE kind = 'user' AND subject_id = 'owner'")
    .all();
  check("The old profile write and the two preference writes invalidate cached sessions", rows.length === 3);
  database.prepare("UPDATE users SET deletion_scheduled_at = ? WHERE id = ?").run(now, "owner");
  database.prepare(CLOSE_ACCOUNT_USER_SQL).run("owner", now, "removed@example.test", "removed:owner");
  const closed = database.prepare("SELECT follow_up_preferences, deleted_at FROM users WHERE id = 'owner'").get();
  check(
    "Closing the account removes the settings",
    closed?.follow_up_preferences === null && closed.deleted_at === now,
  );
} finally {
  globalThis.fetch = originalFetch;
  database.close();
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
}
const failed = checks.filter((entry) => !entry.passed);
if (failed.length) throw new Error(failed.map((entry) => entry.name).join("\n"));
process.stdout.write(`PASS ${checks.length} personal follow-up preference checks\n`);
