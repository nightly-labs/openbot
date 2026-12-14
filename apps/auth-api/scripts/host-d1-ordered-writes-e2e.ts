import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Effect, Exit, Schema } from "effect";
import { CompanySignInService } from "../src/server/company-sign-in";
import { sha256 } from "../src/server/crypto";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-ordered-writes");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const NOW = 1_800_000_000_000;
const LATER = NOW + 86_400_000;
const DEVICE_KEY = "device-public-key";
const DESKTOP_TOKEN = "desktop-token";
const COMPANY_EMAIL = "person@company.test";

const decodeLinks = Schema.decodeUnknownSync(
  Schema.Array(
    Schema.Struct({
      link_hash: Schema.String,
      desktop_session_id: Schema.String,
      revoked_at: Schema.NullOr(Schema.Number),
    }),
  ),
);
const decodeIds = Schema.decodeUnknownSync(Schema.Array(Schema.Struct({ id: Schema.String })));
const decodeCompanyUsers = Schema.decodeUnknownSync(
  Schema.Array(
    Schema.Struct({
      host_id: Schema.String,
      user_id: Schema.String,
      external_id: Schema.NullOr(Schema.String),
      active: Schema.Number,
    }),
  ),
);

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function migrated(directory: string): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
  return database;
}

function hash(value: string): Promise<string> {
  return Effect.runPromise(sha256(value));
}

function rows(database: DatabaseSync, sql: string): unknown[] {
  return JSON.parse(JSON.stringify(database.prepare(sql).all()));
}

function same(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function failWrites(database: DatabaseSync, table: string): () => void {
  const trigger = `fail_${table}`;
  database.exec(
    `CREATE TRIGGER ${trigger} BEFORE INSERT ON ${table} BEGIN SELECT RAISE(ABORT, 'host write failed'); END`,
  );
  return () => database.exec(`DROP TRIGGER ${trigger}`);
}

interface Pair {
  readonly main: DatabaseSync;
  readonly host: DatabaseSync;
  readonly ordered: boolean;
}

async function mobilePair(ordered: boolean): Promise<Pair> {
  const main = migrated(MAIN_MIGRATIONS);
  const host = ordered ? migrated(HOST_MIGRATIONS) : main;
  const fingerprint = await hash(DEVICE_KEY);
  main.exec(`
    INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES ('user', 'email:user', 'user@example.test', 1, 1);
    INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES ('other', 'email:other', 'other@example.test', 1, 1);
  `);
  main
    .prepare(
      `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
       VALUES ('desktop', 'user', ?, ?, ?, ?)`,
    )
    .run(await hash(DESKTOP_TOKEN), LATER, NOW - 1_000, NOW - 1_000);
  host
    .prepare(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, device_public_key, created_at, updated_at)
       VALUES ('host', 'user', 'Host', ?, 1, 1)`,
    )
    .run(DEVICE_KEY);
  if (ordered) {
    main
      .prepare(
        `INSERT INTO remote_hosts(host_id, owner_user_id, name, device_public_key, created_at, updated_at)
         VALUES ('host', 'other', 'Old copy', 'old-key', 1, 1)`,
      )
      .run();
  }
  main
    .prepare(
      `INSERT INTO team_auth_tickets(ticket_hash, user_id, server_id, created_at, expires_at, mobile_host_id, mobile_host_fingerprint)
       VALUES ('ticket', 'user', 'server', ?, ?, 'host', ?)`,
    )
    .run(NOW - 1_000, LATER, fingerprint);
  return { main, host, ordered };
}

function repository(pair: Pair): D1AuthRepository {
  const main = sqliteD1(pair.main);
  return pair.ordered ? new D1AuthRepository(main, { hostTruth: sqliteD1(pair.host) }) : new D1AuthRepository(main);
}

function replaceLink(pair: Pair, linkHash: string, fingerprint: string) {
  return Effect.runPromiseExit(
    repository(pair).replaceMobileConnectLink({
      linkHash,
      desktopSessionToken: DESKTOP_TOKEN,
      userId: "user",
      host: { hostId: "host", fingerprint },
      createdAt: NOW,
    }),
  );
}

function redeemTicket(pair: Pair) {
  return Effect.runPromiseExit(
    repository(pair).redeemMobileAuthTicket({
      ticketHash: "ticket",
      serverId: "server",
      now: NOW,
      session: { id: "mobile", token: "mobile-token", expiresAt: LATER },
      device: { id: "phone", name: "Phone", platform: "ios" },
    }),
  );
}

function mobileRows(pair: Pair) {
  return {
    sessions: rows(pair.main, "SELECT id, user_id, token_hash, expires_at, revoked_at FROM auth_sessions ORDER BY id"),
    mobile: rows(
      pair.main,
      "SELECT session_id, user_id, device_id, platform, connect_link_host_id FROM mobile_auth_sessions ORDER BY session_id",
    ),
    tickets: rows(pair.main, "SELECT ticket_hash, consumed_at FROM team_auth_tickets ORDER BY ticket_hash"),
    links: rows(
      pair.host,
      `SELECT link_hash, user_id, desktop_session_id, host_id, host_fingerprint, created_at, revoked_at, use_count
       FROM mobile_connect_links ORDER BY link_hash`,
    ),
  };
}

async function mobileRun(ordered: boolean) {
  const fingerprint = await hash(DEVICE_KEY);
  const pair = await mobilePair(ordered);
  const first = await replaceLink(pair, "link-1", fingerprint);
  const second = await replaceLink(pair, "link-2", fingerprint);
  const ticket = await redeemTicket(pair);
  return {
    replaced: Exit.isSuccess(first) && first.value && Exit.isSuccess(second) && second.value,
    redeemed: Exit.isSuccess(ticket) && ticket.value !== null,
    rows: mobileRows(pair),
    mainLinks: ordered ? rows(pair.main, "SELECT link_hash FROM mobile_connect_links") : [],
  };
}

async function mobileHappyPath() {
  const batch = await mobileRun(false);
  const ordered = await mobileRun(true);
  check(
    "with the host truth on HOST_DB, replaceMobileConnectLink and redeemMobileAuthTicket give the same rows as the batch path",
    batch.replaced && batch.redeemed && ordered.replaced && ordered.redeemed && same(batch.rows, ordered.rows),
    { batch, ordered },
  );
  check(
    "the ordered path reads the host from HOST_DB, not the old main copy, and writes the links only on HOST_DB",
    ordered.mainLinks.length === 0,
    { mainLinks: ordered.mainLinks },
  );
}

async function linkHostWriteFails() {
  const fingerprint = await hash(DEVICE_KEY);
  const pair = await mobilePair(true);
  const first = await replaceLink(pair, "link-1", fingerprint);
  const before = mobileRows(pair);
  const restore = failWrites(pair.host, "mobile_connect_links");
  const failed = await replaceLink(pair, "link-2", fingerprint);
  const after = mobileRows(pair);
  restore();
  const retried = await replaceLink(pair, "link-2", fingerprint);
  const links = decodeLinks(
    rows(pair.host, "SELECT link_hash, desktop_session_id, revoked_at FROM mobile_connect_links ORDER BY link_hash"),
  );
  const sessions = new Set(
    decodeIds(rows(pair.main, "SELECT id FROM auth_sessions WHERE revoked_at IS NULL")).map((row) => row.id),
  );
  check(
    "when the host write of replaceMobileConnectLink fails, no row changes on either database",
    Exit.isSuccess(first) && Exit.isFailure(failed) && same(before, after),
    { first: Exit.isSuccess(first), failed: Exit.isFailure(failed), before, after },
  );
  check(
    "a retry after the failed host write adds the new link and revokes the old one, and each link points to a live session",
    Exit.isSuccess(retried) &&
      retried.value &&
      same(
        links.map((link) => [link.link_hash, link.revoked_at === null]),
        [
          ["link-1", false],
          ["link-2", true],
        ],
      ) &&
      links.every((link) => sessions.has(link.desktop_session_id)),
    { links, sessions: [...sessions] },
  );
}

async function ticketReadsHostTruth() {
  const pair = await mobilePair(true);
  pair.host.prepare("UPDATE remote_hosts SET device_public_key = 'new-key' WHERE host_id = 'host'").run();
  const refused = await redeemTicket(pair);
  const after = mobileRows(pair);
  check(
    "redeemMobileAuthTicket checks the host on HOST_DB: a changed device key there refuses the ticket and writes no session",
    Exit.isSuccess(refused) &&
      refused.value === null &&
      after.sessions.length === 1 &&
      after.mobile.length === 0 &&
      same(after.tickets, [{ ticket_hash: "ticket", consumed_at: null }]),
    after,
  );
}

interface CompanyPair {
  readonly main: DatabaseSync;
  readonly host: DatabaseSync;
  readonly service: CompanySignInService;
}

function companyPair(ordered: boolean): CompanyPair {
  const main = migrated(MAIN_MIGRATIONS);
  const host = ordered ? migrated(HOST_MIGRATIONS) : main;
  main.exec(
    "INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES ('owner', 'email:owner', 'owner@company.test', 1, 1)",
  );
  host.exec(`
    INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at) VALUES ('company', 'owner', 'Company', 1, 1);
    INSERT INTO company_sign_in_connections(host_id, issuer, client_id, client_secret_ciphertext, enabled, updated_by_user_id,
      tested_at, created_at, updated_at) VALUES ('company', 'https://issuer.company.test', 'client', 'sealed', 1, 'owner', 1, 1, 1);
    INSERT INTO company_sign_in_domains(domain, host_id) VALUES ('company.test', 'company');
  `);
  const bindings = { DB: sqliteD1(main), COMPANY_SIGN_IN_SECRET: "s".repeat(32) };
  const service = new CompanySignInService(bindings, {
    now: () => NOW,
    ...(ordered ? { hostTruth: sqliteD1(host) } : {}),
  });
  return { main, host, service };
}

function scimCreate(pair: CompanyPair, active = true) {
  return Effect.runPromiseExit(
    pair.service.scimCreate(
      { hostId: "company", actorUserId: "owner" },
      { email: COMPANY_EMAIL, externalId: "external-1", active },
    ),
  );
}

function companyUserId(pair: CompanyPair): string | undefined {
  return decodeIds(rows(pair.main, `SELECT id FROM users WHERE email = '${COMPANY_EMAIL}'`))[0]?.id;
}

function companyRows(pair: CompanyPair) {
  const user = companyUserId(pair);
  return {
    users: rows(pair.main, `SELECT identity_key, email FROM users WHERE email = '${COMPANY_EMAIL}'`),
    companyUsers: decodeCompanyUsers(
      rows(pair.host, "SELECT host_id, user_id, external_id, active FROM company_sign_in_users"),
    ).map((row) => ({
      host_id: row.host_id,
      external_id: row.external_id,
      active: row.active,
      same_user: row.user_id === user ? 1 : 0,
    })),
  };
}

async function scimCreateRetry() {
  const batchPair = companyPair(false);
  const batch = await scimCreate(batchPair);
  const batchRows = companyRows(batchPair);
  const pair = companyPair(true);
  const restore = failWrites(pair.host, "company_sign_in_users");
  const failed = await scimCreate(pair);
  const afterFailure = companyRows(pair);
  restore();
  const retried = await scimCreate(pair);
  const afterRetry = companyRows(pair);
  const user = companyUserId(pair);
  check(
    "when the company user write on HOST_DB fails, scimCreate fails and the user stays on the main D1 without a company user",
    Exit.isSuccess(batch) &&
      Exit.isFailure(failed) &&
      afterFailure.users.length === 1 &&
      afterFailure.companyUsers.length === 0,
    { batch: Exit.isSuccess(batch), failed: Exit.isFailure(failed), afterFailure },
  );
  check(
    "a scimCreate retry completes the company user with the same user, no second user, and the same rows as the batch path",
    Exit.isSuccess(retried) && retried.value.id === user && same(afterRetry, batchRows),
    { retried: Exit.isSuccess(retried) ? retried.value : null, afterRetry, batchRows },
  );
}

async function scimCreateInactive() {
  const batchPair = companyPair(false);
  const batch = await scimCreate(batchPair, false);
  const batchRows = companyRows(batchPair);
  const pair = companyPair(true);
  const ordered = await scimCreate(pair, false);
  const orderedRows = companyRows(pair);
  const onMain = rows(pair.main, "SELECT host_id FROM company_sign_in_users");
  check(
    "scimCreate with active false writes the inactive company user on HOST_DB only, with the same rows as the batch path",
    Exit.isSuccess(batch) &&
      Exit.isSuccess(ordered) &&
      ordered.value.active === false &&
      orderedRows.companyUsers.length === 1 &&
      orderedRows.companyUsers[0]?.active === 0 &&
      onMain.length === 0 &&
      same(orderedRows, batchRows),
    { batch: Exit.isSuccess(batch), ordered: Exit.isSuccess(ordered), orderedRows, batchRows, onMain },
  );
}

await mobileHappyPath();
await linkHostWriteFails();
await ticketReadsHostTruth();
await scimCreateRetry();
await scimCreateInactive();

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
const failed = checks.filter((entry) => !entry.passed);
if (failed.length > 0) {
  console.error(JSON.stringify(failed, null, 2));
  process.exit(1);
}
