import { readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { Effect, Exit, Schema } from "effect";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { CompanySignInError, CompanySignInService } from "../src/server/company-sign-in";
import { sha256 } from "../src/server/crypto";
import { HOST_D1_TABLES } from "../src/server/host-d1-tables";
import { RemoteControlPlane } from "../src/server/remote-control-plane";
import type { AuthUser } from "../src/server/types";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-write-company-sign-in");
const BASELINE = join(ROOT, "apps", "auth-api", "scripts", "host-d1-write-company-sign-in.unset.json");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const WRITE_BASELINE = process.argv.includes("--write-baseline");
const MODES = ["unset", "on"] as const;
type Mode = (typeof MODES)[number];
const MODE_VARIABLE = "HOST_D1_WRITE_COMPANY_SIGN_IN_MODE";
const HOST = "host-1";
const ISSUER = "http://127.0.0.1:8788";
const CLIENT_ID = "company-client";
const RETURN_TO = "http://127.0.0.1:43123/company-sign-in";
const REQUEST_URL = "https://account.openbot.test/v1/auth/company/callback";
const DOMAIN = "company.test";
const PERSON = `person@${DOMAIN}`;
const SCIM_PERSON = `scim@${DOMAIN}`;
const RETRY_PERSON = `retry@${DOMAIN}`;
const HOST_TABLES = HOST_D1_TABLES.map((table) => table.name).concat("host_auth_events");
const HOST_TABLE_PATTERN = new RegExp(`\\b(${HOST_TABLES.join("|")})\\b`, "u");
const COMPANY_TABLE_PATTERN =
  /\b(company_sign_in_connections|company_sign_in_domains|company_sign_in_users|remote_hosts)\b/u;

const Part = Schema.Struct({
  checks: Schema.Array(
    Schema.Struct({ name: Schema.String, passed: Schema.Boolean, detail: Schema.optional(Schema.Unknown) }),
  ),
  results: Schema.Record(Schema.String, Schema.String),
});
const decodePart = Schema.decodeUnknownSync(Schema.fromJsonString(Part));
const decodeBaseline = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Record(Schema.String, Schema.Array(Schema.String))),
);
const decodeCell = Schema.decodeUnknownSync(Schema.Union([Schema.Null, Schema.String, Schema.Number]));

interface Check {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const childMode = MODES.find((mode) => mode === process.env[MODE_VARIABLE]);

if (!childMode) {
  await mkdir(OUT, { recursive: true });
  const checks: Check[] = [];
  const results: Partial<Record<Mode, Record<string, string>>> = {};
  for (const mode of WRITE_BASELINE ? (["unset"] as const) : MODES) {
    const child = Bun.spawn([process.execPath, import.meta.path, ...process.argv.slice(2)], {
      env: { ...process.env, [MODE_VARIABLE]: mode },
      stdout: "inherit",
      stderr: "inherit",
    });
    const exitCode = await child.exited;
    if (WRITE_BASELINE) process.exit(exitCode);
    const part = decodePart(
      await readFile(join(OUT, `${mode}.json`), "utf8").catch(() => JSON.stringify({ checks: [], results: {} })),
    );
    checks.push(...part.checks, { name: `${mode}: the scenario process ends with code 0`, passed: exitCode === 0 });
    results[mode] = part.results;
  }
  const unset = results.unset ?? {};
  const on = results.on ?? {};
  checks.push({ name: "the gate off run keeps results", passed: Object.keys(unset).length > 0 });
  for (const name of Object.keys(unset)) {
    checks.push({
      name: `the option set gives the same ${name} result as the option not set`,
      passed: unset[name] === on[name],
      detail: { unset: unset[name], on: on[name] },
    });
  }
  const passed = checks.length > 0 && checks.every((entry) => entry.passed);
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks, results }, null, 2)}\n`);
  for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
  if (!passed)
    console.error(
      JSON.stringify(
        checks.filter((entry) => !entry.passed),
        null,
        2,
      ),
    );
  console.log(`Report: ${join(OUT, "report.json")}`);
  process.exit(passed ? 0 : 1);
}

const MODE: Mode = childMode;
const OPTION_SET = MODE === "on";
const NOW = 1_797_000_000_000;
const checks: Check[] = [];
const results: Record<string, string> = {};
function keepResult(name: string, value: unknown) {
  results[name] = String(JSON.stringify(value));
}
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name: `${MODE}: ${name}`, passed, ...(detail === undefined ? {} : { detail }) });
}

function migrate(database: DatabaseSync, directory: string) {
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
}

function hash(value: string): Promise<string> {
  return Effect.runPromise(sha256(value));
}

const main = new DatabaseSync(":memory:");
main.exec("PRAGMA foreign_keys = ON");
migrate(main, MAIN_MIGRATIONS);
const host = new DatabaseSync(":memory:");
migrate(host, HOST_MIGRATIONS);
const hostRows = OPTION_SET ? host : main;

const OWNER: AuthUser = {
  id: "owner",
  email: "owner@owner.test",
  name: "Owner",
  avatarUrl: null,
  analyticsEnabled: null,
  chatColor: null,
};
main
  .prepare("INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)")
  .run(OWNER.id, `email:${OWNER.email}`, OWNER.email, OWNER.name);
hostRows
  .prepare(
    "INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, created_at, updated_at) VALUES (?, ?, 'Studio', 'machine-hash', 1, 1)",
  )
  .run(HOST, OWNER.id);
hostRows
  .prepare(
    "INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at) VALUES ('membership-owner', ?, ?, 'owner', 'active', 1, 1)",
  )
  .run(HOST, OWNER.id);

const log: string[] = [];
function recordedD1(database: DatabaseSync, label: string): D1Database {
  const base = sqliteD1(database);
  const sources = new WeakMap<D1PreparedStatement, { readonly query: string; readonly source: D1PreparedStatement }>();
  const record = (route: string, query: string) => {
    log.push(`${label} ${route}: ${query.replace(/\s+/gu, " ").trim()}`);
  };
  const wrap = (route: string, query: string, source: D1PreparedStatement): D1PreparedStatement => {
    const wrapped: D1PreparedStatement = {
      bind: (...values: unknown[]) => wrap(route, query, source.bind(...values)),
      async first<T>(column?: string): Promise<T | null> {
        record(route, query);
        return column === undefined ? source.first<T>() : source.first<T>(column);
      },
      async all<T>(): Promise<D1Result<T>> {
        record(route, query);
        return source.all<T>();
      },
      async run<T>(): Promise<D1Result<T>> {
        record(route, query);
        return source.run<T>();
      },
      raw: () => {
        throw new Error("Unused raw");
      },
    };
    sources.set(wrapped, { query, source });
    return wrapped;
  };
  const batch = <T>(route: string, statements: D1PreparedStatement[]) =>
    base.batch<T>(
      statements.map((statement) => {
        const entry = sources.get(statement);
        if (!entry) throw new Error("A batch statement is not from this database.");
        record(`${route} batch`, entry.query);
        return entry.source;
      }),
    );
  const routed = (route: string) => ({
    prepare: (query: string) => wrap(route, query, base.prepare(query)),
    batch: <T>(statements: D1PreparedStatement[]) => batch<T>(route, statements),
  });
  const primary = routed("primary");
  return {
    prepare: primary.prepare,
    batch: primary.batch,
    exec: (query) => base.exec(query),
    dump: () => base.dump(),
    withSession: (constraint) => ({ ...routed(`session ${String(constraint)}`), getBookmark: () => null }),
  };
}

const DB = recordedD1(main, "main");
const HOST_DB = recordedD1(host, "host");

const providerKeys = await generateKeyPair("ES256");
const providerJwk = { ...(await exportJWK(providerKeys.publicKey)), kid: "provider-1", alg: "ES256" };
const provider = { nonce: "", email: "", subject: "" };

function requestUrl(input: string | URL | Request): string {
  if (input instanceof Request) return input.url;
  return String(input);
}

async function providerFetch(input: string | URL | Request): Promise<Response> {
  const url = new URL(requestUrl(input));
  if (url.pathname === "/.well-known/openid-configuration") {
    return Response.json({
      issuer: ISSUER,
      authorization_endpoint: `${ISSUER}/authorize`,
      token_endpoint: `${ISSUER}/token`,
      jwks_uri: `${ISSUER}/jwks`,
      token_endpoint_auth_methods_supported: ["client_secret_post"],
    });
  }
  if (url.pathname === "/jwks") return Response.json({ keys: [providerJwk] });
  if (url.pathname === "/token") {
    const idToken = await new SignJWT({ nonce: provider.nonce, email: provider.email, email_verified: true })
      .setProtectedHeader({ alg: "ES256", kid: "provider-1" })
      .setIssuer(ISSUER)
      .setAudience(CLIENT_ID)
      .setSubject(provider.subject)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(providerKeys.privateKey);
    return Response.json({ id_token: idToken });
  }
  return new Response(null, { status: 404 });
}

const ticketKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const plane = new RemoteControlPlane(
  {
    DB,
    REMOTE_AUTH_WEBHOOK_URL: "https://signal.test/internal/auth-events",
    REMOTE_AUTH_WEBHOOK_SECRET: "webhook-secret",
    REMOTE_SIGNAL_URL: "wss://signal.test/v1/signal",
    REMOTE_TICKET_KEY_ID: "ticket-1",
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({
      ...(await crypto.subtle.exportKey("jwk", ticketKeys.privateKey)),
      kid: "ticket-1",
    }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({
      keys: [{ ...(await crypto.subtle.exportKey("jwk", ticketKeys.publicKey)), kid: "ticket-1" }],
    }),
    TELEGRAM_BOT_ID: "7000000003",
    TELEGRAM_BOT_USERNAME: "openbot_company_sign_in_e2e_bot",
    APPS_DB: sqliteD1(new DatabaseSync(":memory:")),
    APPS_D1_MODE: "shadow",
  },
  {
    now: () => NOW,
    fetch: async () => new Response(null, { status: 204 }),
    ...(OPTION_SET ? { hostTruthDatabase: HOST_DB } : { hostTruthDatabase: null }),
  },
);

const service = new CompanySignInService(
  {
    DB,
    COMPANY_SIGN_IN_SECRET: "company-sign-in-e2e-secret-with-32-bytes",
    AUTH_EXPOSE_DEVELOPMENT_CODE: "true",
  },
  {
    now: () => NOW,
    fetch: providerFetch,
    hostTruth: OPTION_SET ? HOST_DB : null,
    revokeMembership: (actorUserId, hostId, membershipId) =>
      plane.changeMembership(actorUserId, { hostId, membershipId, revoke: true }).pipe(Effect.asVoid),
    joinServer: (hostId, userId, options) => plane.joinByCompanySignIn(hostId, userId, options),
  },
);

type Outcome = { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly error: string };

function failureOf(cause: unknown): string {
  if (cause instanceof CompanySignInError) return cause.code;
  const text = JSON.stringify(cause);
  const code = /"code":"([^"]+)"/u.exec(text);
  const tag = /"_tag":"([A-Za-z]+Error)"/u.exec(text);
  return code?.[1] ?? tag?.[1] ?? text.slice(0, 300);
}

const flowLogs: Record<string, string[]> = {};

async function flow<A>(name: string, operation: () => Effect.Effect<A, unknown>): Promise<Outcome> {
  const start = log.length;
  const exit = await Effect.runPromiseExit(operation());
  flowLogs[name] = log.slice(start);
  if (Exit.isSuccess(exit)) return { ok: true, value: exit.value };
  const failure = exit.cause.reasons.find((reason) => reason._tag === "Fail");
  return { ok: false, error: failureOf(failure?._tag === "Fail" ? failure.error : exit.cause) };
}

function value(database: DatabaseSync, sql: string, ...values: SQLInputValue[]) {
  const row = database.prepare(sql).get(...values);
  return row ? decodeCell(Object.values(row)[0]) : null;
}

function all(database: DatabaseSync, sql: string, ...values: SQLInputValue[]): unknown[] {
  return JSON.parse(JSON.stringify(database.prepare(sql).all(...values)));
}

function userId(email: string) {
  return value(main, "SELECT id FROM users WHERE email = ?", email);
}

function hostState() {
  const emails = new Map(
    all(main, "SELECT id, email FROM users").flatMap((row) =>
      typeof row === "object" && row !== null && "id" in row && "email" in row
        ? [[String(row.id), String(row.email)] as const]
        : [],
    ),
  );
  const named = (rows: unknown[]) =>
    rows.map((row) =>
      typeof row === "object" && row !== null && "user_id" in row
        ? { ...row, user_id: emails.get(String(row.user_id)) ?? String(row.user_id) }
        : row,
    );
  return {
    connection: all(
      hostRows,
      "SELECT issuer, client_id, enabled, tested_at, scim_token_hash IS NOT NULL AS scim FROM company_sign_in_connections",
    ),
    domains: all(hostRows, "SELECT domain, host_id FROM company_sign_in_domains ORDER BY domain"),
    users: named(
      all(hostRows, "SELECT user_id, external_id, active FROM company_sign_in_users ORDER BY external_id, active"),
    ),
    memberships: named(all(hostRows, "SELECT user_id, role, status FROM remote_memberships ORDER BY user_id")),
  };
}

function liveSessions(email: string) {
  return value(
    main,
    "SELECT COUNT(*) FROM auth_sessions WHERE user_id = (SELECT id FROM users WHERE email = ?) AND revoked_at IS NULL",
    email,
  );
}

function queryOf(url: unknown, name: string): string | null {
  return typeof url === "string" && URL.canParse(url) ? new URL(url).searchParams.get(name) : null;
}

function finishParams(authorizationUrl: string | null): URLSearchParams {
  provider.nonce = queryOf(authorizationUrl, "nonce") ?? "";
  return new URLSearchParams({ state: queryOf(authorizationUrl, "state") ?? "", code: "provider-code" });
}

function urlOf(outcome: Outcome): string | null {
  return outcome.ok &&
    typeof outcome.value === "object" &&
    outcome.value !== null &&
    "authorizationUrl" in outcome.value &&
    typeof outcome.value.authorizationUrl === "string"
    ? outcome.value.authorizationUrl
    : null;
}

function returnResult(outcome: Outcome) {
  if (!outcome.ok) return outcome;
  const url = typeof outcome.value === "string" ? new URL(outcome.value) : null;
  return {
    ok: true,
    status: url?.searchParams.get("status") ?? null,
    error: url?.searchParams.get("error") ?? null,
    code: url?.searchParams.has("code") ?? false,
  };
}

function plain(outcome: Outcome) {
  return outcome.ok ? { ok: true } : outcome;
}

async function testConnection(name: string) {
  provider.email = `owner@${DOMAIN}`;
  provider.subject = "owner-subject";
  const started = await flow(`${name} start`, () =>
    service.startTest(
      OWNER,
      HOST,
      {
        issuer: ISSUER,
        clientId: CLIENT_ID,
        clientSecret: "client-secret",
        domains: [DOMAIN, `eu.${DOMAIN}`],
        returnTo: RETURN_TO,
        clientState: "client-state-0001",
      },
      REQUEST_URL,
    ),
  );
  keepResult(`${name} start`, plain(started));
  const finished = await flow(`${name} finish`, () => service.finish(finishParams(urlOf(started)), REQUEST_URL));
  return returnResult(finished);
}

async function signIn(name: string, email: string, subject: string) {
  provider.email = email;
  provider.subject = subject;
  const started = await flow(`${name} start`, () =>
    service.startSignIn(
      {
        email,
        returnTo: RETURN_TO,
        clientState: "client-state-0002",
        clientChallenge: "challenge-placeholder",
        sourceIp: "203.0.113.1",
      },
      REQUEST_URL,
    ),
  );
  keepResult(`${name} start`, plain(started));
  const finished = await flow(`${name} finish`, () => service.finish(finishParams(urlOf(started)), REQUEST_URL));
  keepResult(`${name} finish`, returnResult(finished));
}

async function signInWithChallenge(name: string, email: string, subject: string) {
  provider.email = email;
  provider.subject = subject;
  const verifier = `verifier-${subject}-0000000000`;
  const challenge = await hash(verifier);
  const started = await flow(`${name} start`, () =>
    service.startSignIn(
      {
        email,
        returnTo: RETURN_TO,
        clientState: "client-state-0002",
        clientChallenge: challenge,
        sourceIp: "203.0.113.1",
      },
      REQUEST_URL,
    ),
  );
  keepResult(`${name} start`, plain(started));
  const finished = await flow(`${name} finish`, () => service.finish(finishParams(urlOf(started)), REQUEST_URL));
  keepResult(`${name} finish`, returnResult(finished));
  const code = finished.ok ? queryOf(finished.value, "code") : null;
  const exchanged = await flow(`${name} exchange`, () =>
    service.exchange({ code: code ?? "missing-code-000000", codeVerifier: verifier }),
  );
  keepResult(`${name} exchange`, plain(exchanged));
}

keepResult("connection test", await testConnection("connection test"));
keepResult(
  "settings",
  await flow("settings", () => service.settings(OWNER, HOST, REQUEST_URL)).then((outcome) =>
    outcome.ok && typeof outcome.value === "object" && outcome.value !== null && "connection" in outcome.value
      ? { ok: true, connection: outcome.value.connection }
      : outcome,
  ),
);
keepResult("enable", plain(await flow("enable", () => service.setEnabled(OWNER, HOST, true))));
keepResult("uses company sign-in", await flow("uses company sign-in", () => service.usesCompanySignIn(PERSON)));
const token = await flow("create SCIM token", () => service.createScimToken(OWNER, HOST));
keepResult("create SCIM token", plain(token));
const scimToken =
  token.ok && typeof token.value === "object" && token.value !== null && "token" in token.value
    ? String(token.value.token)
    : null;
const scimConnection = await flow("SCIM connection", () => service.scimConnection(scimToken));
keepResult("SCIM connection", scimConnection);
const connection = { hostId: HOST, actorUserId: OWNER.id };

await signInWithChallenge("sign-in", PERSON, "person-subject");
keepResult("sign-in live sessions", liveSessions(PERSON));
keepResult("state after sign-in", hostState());

keepResult(
  "SCIM create",
  plain(
    await flow("SCIM create", () =>
      service.scimCreate(connection, { email: SCIM_PERSON, externalId: "external-scim", active: true }),
    ),
  ),
);
const personId = userId(PERSON);
keepResult(
  "SCIM deactivate",
  plain(await flow("SCIM deactivate", () => service.scimSetActive(connection, String(personId), false))),
);
keepResult("SCIM deactivate live sessions", liveSessions(PERSON));
keepResult("state after SCIM deactivate", hostState());
await signIn("refused sign-in", PERSON, "person-subject");
keepResult(
  "SCIM reactivate",
  plain(await flow("SCIM reactivate", () => service.scimSetActive(connection, String(personId), true))),
);
keepResult("state after SCIM reactivate", hostState());
keepResult("revoke SCIM token", plain(await flow("revoke SCIM token", () => service.revokeScimToken(OWNER, HOST))));
keepResult("disable", plain(await flow("disable", () => service.setEnabled(OWNER, HOST, false))));
keepResult(
  "uses company sign-in when off",
  await flow("uses company sign-in when off", () => service.usesCompanySignIn(PERSON)),
);
keepResult("remove", plain(await flow("remove", () => service.remove(OWNER, HOST))));
keepResult("state after remove", hostState());

if (!OPTION_SET) {
  check("no flow sends a statement to HOST_DB", !log.some((entry) => entry.startsWith("host ")), {
    hostStatements: log.filter((entry) => entry.startsWith("host ")),
  });
  if (WRITE_BASELINE) {
    await writeFile(BASELINE, `${JSON.stringify(flowLogs, null, 2)}\n`);
    console.log(`Wrote ${Object.keys(flowLogs).length} flow statement logs to ${BASELINE}`);
    process.exit(0);
  }
  const expected = decodeBaseline(readFileSync(BASELINE, "utf8"));
  for (const [name, baseline] of Object.entries(expected)) {
    const actual = flowLogs[name] ?? [];
    const firstDifference = actual.findIndex((statement, index) => statement !== baseline[index]);
    check(
      `${name}: the main D1 gets the same SQL, in the same order, on the same route as the code before this change`,
      baseline.length > 0 && actual.length === baseline.length && firstDifference === -1,
      {
        statements: actual.length,
        baseline: baseline.length,
        ...(firstDifference === -1
          ? {}
          : { index: firstDifference, actual: actual[firstDifference], expected: baseline[firstDifference] }),
      },
    );
  }
  check(
    "the baseline has the same flows as this run",
    JSON.stringify(Object.keys(expected)) === JSON.stringify(Object.keys(flowLogs)),
    { baseline: Object.keys(expected), run: Object.keys(flowLogs) },
  );
} else {
  const onMain = log.filter((entry) => entry.startsWith("main ") && HOST_TABLE_PATTERN.test(entry));
  check("the main D1 gets no statement on a host table", onMain.length === 0, { onMain });
  const companyOffPrimary = log.filter(
    (entry) => entry.startsWith("host ") && COMPANY_TABLE_PATTERN.test(entry) && !entry.startsWith("host primary"),
  );
  check(
    "each company sign-in and host owner statement runs on the HOST_DB primary",
    companyOffPrimary.length === 0 &&
      log.some((entry) => entry.startsWith("host primary") && COMPANY_TABLE_PATTERN.test(entry)),
    { companyOffPrimary },
  );
  const deactivate = flowLogs["SCIM deactivate"] ?? [];
  const mainRevoke = deactivate.findIndex((entry) => entry.startsWith("main primary batch: UPDATE auth_sessions"));
  const hostInactive = deactivate.findIndex(
    (entry) => entry.startsWith("host primary") && entry.includes("INSERT INTO company_sign_in_users"),
  );
  check(
    "SCIM deactivate revokes on the main D1 before it writes the inactive company user on HOST_DB",
    mainRevoke !== -1 && hostInactive > mainRevoke,
    { mainRevoke, hostInactive },
  );
  const saved = flowLogs["connection test finish"] ?? [];
  check(
    "the tested connection and its domains are one batch on HOST_DB",
    saved.filter((entry) => entry.startsWith("host primary batch")).length === 4,
    { saved },
  );

  const restored = await testConnection("restore connection test");
  const enabled = await flow("restore enable", () => service.setEnabled(OWNER, HOST, true));
  check(
    "the connection test and the enable work again after the remove",
    "status" in restored && restored.status === "passed" && enabled.ok,
    {
      restored,
      enabled,
    },
  );
  const scimId = String(userId(SCIM_PERSON));
  main
    .prepare(
      "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES ('scim-session', ?, 'scim-token-hash', ?, ?, ?)",
    )
    .run(scimId, NOW + 86_400_000, NOW, NOW);
  await flow("SCIM activate before failure", () => service.scimSetActive(connection, scimId, true));
  host.exec(
    "CREATE TRIGGER fail_company_user_update BEFORE UPDATE ON company_sign_in_users BEGIN SELECT RAISE(ABORT, 'host write failed'); END",
  );
  const failedDeactivate = await flow("failed SCIM deactivate", () => service.scimSetActive(connection, scimId, false));
  const afterFailure = {
    result: failedDeactivate.ok,
    liveSessions: liveSessions(SCIM_PERSON),
    active: value(host, "SELECT active FROM company_sign_in_users WHERE user_id = ?", scimId),
  };
  check(
    "a failed HOST_DB write after the main revoke leaves the sessions revoked and the company user active",
    !failedDeactivate.ok && afterFailure.liveSessions === 0 && afterFailure.active === 1,
    afterFailure,
  );
  host.exec("DROP TRIGGER fail_company_user_update");
  const seen = await flow("SCIM read after failure", () => service.scimUser(HOST, { userId: scimId }));
  const stillActive =
    seen.ok && typeof seen.value === "object" && seen.value !== null && "active" in seen.value && seen.value.active;
  check(
    "the SCIM read after the failure shows the user as active, so the provider sends the change again",
    stillActive === true,
    seen,
  );
  const retried = await flow("retried SCIM deactivate", () => service.scimSetActive(connection, scimId, false));
  check(
    "the retry writes the inactive company user and keeps the sessions revoked",
    retried.ok &&
      value(host, "SELECT active FROM company_sign_in_users WHERE user_id = ?", scimId) === 0 &&
      liveSessions(SCIM_PERSON) === 0,
    { retried, active: value(host, "SELECT active FROM company_sign_in_users WHERE user_id = ?", scimId) },
  );

  await flow("SCIM activate before sign-in race", () => service.scimSetActive(connection, scimId, true));
  let raced = 0;
  host.function("sign_in_finished_in_window", () => {
    raced += 1;
    main
      .prepare(
        "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES ('race-session', ?, 'race-token-hash', ?, ?, ?)",
      )
      .run(scimId, NOW + 86_400_000, NOW, NOW);
    return 0;
  });
  host.exec(
    `CREATE TRIGGER sign_in_race BEFORE UPDATE ON company_sign_in_users WHEN NEW.active = 0 BEGIN
       SELECT sign_in_finished_in_window();
       UPDATE remote_memberships SET status = 'active', removed_at = NULL
         WHERE host_id = '${HOST}' AND user_id = '${scimId}' AND role <> 'owner';
     END`,
  );
  const racedDeactivate = await flow("SCIM deactivate with a sign-in in the window", () =>
    service.scimSetActive(connection, scimId, false),
  );
  host.exec("DROP TRIGGER sign_in_race");
  const racedMembership = {
    rows: value(host, "SELECT COUNT(*) FROM remote_memberships WHERE host_id = ? AND user_id = ?", HOST, scimId),
    active: value(
      host,
      "SELECT COUNT(*) FROM remote_memberships WHERE host_id = ? AND user_id = ? AND status = 'active'",
      HOST,
      scimId,
    ),
  };
  check(
    "a session that a sign-in makes before the HOST_DB inactive write is revoked by the same SCIM deactivate",
    racedDeactivate.ok && raced === 1 && liveSessions(SCIM_PERSON) === 0,
    { racedDeactivate, raced, liveSessions: liveSessions(SCIM_PERSON) },
  );
  check(
    "a membership that a sign-in joins before the HOST_DB inactive write is revoked by the same SCIM deactivate",
    racedDeactivate.ok && racedMembership.rows === 1 && racedMembership.active === 0,
    racedMembership,
  );

  await flow("SCIM activate before late code", () => service.scimSetActive(connection, scimId, true));
  let lateDeactivates = 0;
  main.function("deactivated_after_code", () => {
    lateDeactivates += 1;
    host.prepare("UPDATE company_sign_in_users SET active = 0 WHERE host_id = ? AND user_id = ?").run(HOST, scimId);
    return 0;
  });
  main.exec(
    `CREATE TRIGGER late_code AFTER INSERT ON company_sign_in_codes WHEN NEW.user_id = '${scimId}' BEGIN SELECT deactivated_after_code(); END`,
  );
  provider.email = SCIM_PERSON;
  provider.subject = "scim-subject";
  const lateVerifier = "verifier-scim-subject-0000000000";
  const lateChallenge = await hash(lateVerifier);
  const lateStarted = await flow("late code sign-in start", () =>
    service.startSignIn(
      {
        email: SCIM_PERSON,
        returnTo: RETURN_TO,
        clientState: "client-state-0003",
        clientChallenge: lateChallenge,
        sourceIp: "203.0.113.1",
      },
      REQUEST_URL,
    ),
  );
  const lateFinished = await flow("late code sign-in finish", () =>
    service.finish(finishParams(urlOf(lateStarted)), REQUEST_URL),
  );
  main.exec("DROP TRIGGER late_code");
  const lateCode = lateFinished.ok ? queryOf(lateFinished.value, "code") : null;
  const lateExchanged = await flow("late code exchange", () =>
    service.exchange({ code: lateCode ?? "missing-code-000000", codeVerifier: lateVerifier }),
  );
  const late = {
    finish: returnResult(lateFinished),
    exchanged: lateExchanged.ok,
    lateDeactivates,
    openCodes: value(
      main,
      "SELECT COUNT(*) FROM company_sign_in_codes WHERE user_id = ? AND redeemed_at IS NULL",
      scimId,
    ),
    liveSessions: liveSessions(SCIM_PERSON),
  };
  check(
    "a sign-in that issues its code after the inactive write and the revoke fails and leaves no live code or session",
    late.lateDeactivates === 1 &&
      "error" in late.finish &&
      late.finish.error === "company_account_disabled" &&
      !late.exchanged &&
      late.openCodes === 0 &&
      late.liveSessions === 0,
    late,
  );

  host.exec(
    "CREATE TRIGGER fail_company_user_insert BEFORE INSERT ON company_sign_in_users BEGIN SELECT RAISE(ABORT, 'host write failed'); END",
  );
  const failedCreate = await flow("failed SCIM create", () =>
    service.scimCreate(connection, { email: RETRY_PERSON, externalId: "external-retry", active: true }),
  );
  const retryId = userId(RETRY_PERSON);
  check(
    "a failed HOST_DB write after the main user write keeps the user without a company user",
    !failedCreate.ok &&
      retryId !== null &&
      value(host, "SELECT COUNT(*) FROM company_sign_in_users WHERE user_id = ?", retryId) === 0,
    { failedCreate, retryId },
  );
  host.exec("DROP TRIGGER fail_company_user_insert");
  const retriedCreate = await flow("retried SCIM create", () =>
    service.scimCreate(connection, { email: RETRY_PERSON, externalId: "external-retry", active: true }),
  );
  check(
    "the SCIM create retry completes the company user with the same user and no second user",
    retriedCreate.ok &&
      value(main, "SELECT COUNT(*) FROM users WHERE email = ?", RETRY_PERSON) === 1 &&
      userId(RETRY_PERSON) === retryId &&
      value(host, "SELECT external_id FROM company_sign_in_users WHERE user_id = ?", retryId) === "external-retry",
    { retriedCreate },
  );

  const domainsBefore = all(host, "SELECT domain FROM company_sign_in_domains ORDER BY domain");
  host.exec(
    "CREATE TRIGGER fail_domain_insert BEFORE INSERT ON company_sign_in_domains BEGIN SELECT RAISE(ABORT, 'host write failed'); END",
  );
  const failedSave = await testConnection("failed connection test");
  check(
    "a failed HOST_DB batch of the tested connection changes no connection or domain row",
    failedSave.ok &&
      failedSave.error === "company_sign_in_failed" &&
      JSON.stringify(all(host, "SELECT domain FROM company_sign_in_domains ORDER BY domain")) ===
        JSON.stringify(domainsBefore) &&
      value(host, "SELECT COUNT(*) FROM company_sign_in_connections") === 1,
    { failedSave, domainsBefore },
  );
  host.exec("DROP TRIGGER fail_domain_insert");
}

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, `${MODE}.json`), `${JSON.stringify({ checks, results, flowLogs }, null, 2)}\n`);
process.exit(0);
