import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Effect, Schema } from "effect";
import { RemoteControlPlane } from "../src/server/remote-control-plane";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "slack-workspace-release-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const NOW = Date.parse("2026-11-30T12:00:00Z");
const APP_ID = "A0RELEASE";
const OWNER = "user-holder";
const decodeAuthEvent = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      type: Schema.String,
      appId: Schema.optional(Schema.String),
      teamId: Schema.optional(Schema.String),
      through: Schema.optional(Schema.Number),
    }),
  ),
);

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

async function migratedDatabase() {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of (await readdir(MIGRATIONS)).sort()) database.exec(await readFile(join(MIGRATIONS, name), "utf8"));
  return database;
}

function addRoute(database: DatabaseSync, teamId: string, hostId: string, connectedAt: number, appId = APP_ID) {
  database
    .prepare("INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
    .run(hostId, OWNER, hostId, NOW, NOW);
  database
    .prepare(
      `INSERT INTO slack_workspace_routes(team_id, host_id, account_id, app_id, bot_user_id, connected_at)
       VALUES (?, ?, ?, ?, 'U0RELEASE', ?)`,
    )
    .run(teamId, hostId, OWNER, appId, connectedAt);
}

async function main() {
  const database = await migratedDatabase();
  database
    .prepare("INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(OWNER, `email:${OWNER}`, `${OWNER}@example.test`, OWNER, NOW, NOW);
  addRoute(database, "T0STALE", "host-offline", NOW - 60_000);
  addRoute(database, "T0NEWER", "host-reinstalled", NOW + 5_000);
  addRoute(database, "T0OTHERAPP", "host-other-app", NOW - 60_000, "A0OTHER");
  const ticketKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const publicJwk = await crypto.subtle.exportKey("jwk", ticketKeys.publicKey);
  const privateJwk = await crypto.subtle.exportKey("jwk", ticketKeys.privateKey);
  const plane = new RemoteControlPlane(
    {
      DB: sqliteD1(database),
      REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: "ticket-1" }),
      REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: "ticket-1" }] }),
      REMOTE_TICKET_KEY_ID: "ticket-1",
    },
    { now: () => NOW, schedule: () => undefined },
  );
  const routes = () =>
    database
      .prepare("SELECT team_id, host_id FROM slack_workspace_routes ORDER BY team_id")
      .all()
      .map((row) => `${row.team_id}:${row.host_id}`);
  const events = () =>
    database
      .prepare("SELECT payload FROM remote_auth_events ORDER BY created_at, event_id")
      .all()
      .map((row) => decodeAuthEvent(String(row.payload)))
      .filter((event) => event.type === "slack-route-revoked");

  await Effect.runPromise(plane.removeSlackWorkspace({ appId: APP_ID, teamId: "T0STALE", removedAt: NOW }));
  check("an uninstall releases the claim of a server that is offline", !routes().includes("T0STALE:host-offline"), {
    routes: routes(),
  });
  const stale = events().find((event) => event.teamId === "T0STALE");
  check(
    "the release tells Signal to drop routes linked before the uninstall",
    stale?.appId === APP_ID && stale.through === NOW - 1,
    { events: events() },
  );

  await Effect.runPromise(plane.removeSlackWorkspace({ appId: APP_ID, teamId: "T0NEWER", removedAt: NOW }));
  check("a late uninstall keeps a claim made after it", routes().includes("T0NEWER:host-reinstalled"), {
    routes: routes(),
  });
  check(
    "a late uninstall queues no revocation",
    events().every((event) => event.teamId !== "T0NEWER"),
    { events: events() },
  );

  await Effect.runPromise(plane.removeSlackWorkspace({ appId: APP_ID, teamId: "T0OTHERAPP", removedAt: NOW }));
  check("an uninstall of one app keeps the claim of another app", routes().includes("T0OTHERAPP:host-other-app"), {
    routes: routes(),
  });

  await Effect.runPromise(plane.removeSlackWorkspace({ appId: APP_ID, teamId: "T0STALE", removedAt: NOW }));
  check("a repeated uninstall changes nothing", events().filter((event) => event.teamId === "T0STALE").length === 1, {
    events: events(),
  });

  await mkdir(OUT, { recursive: true });
  const passed = checks.every((entry) => entry.passed);
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
  for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
  if (!passed) process.exit(1);
}

await main();
