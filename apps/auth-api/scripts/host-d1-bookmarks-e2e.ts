import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { ACCOUNT_BOOKMARK_HEADER, ACCOUNT_HOST_BOOKMARK_HEADER } from "@openbot/contracts/account-bookmark";
import {
  accountBookmark,
  accountBookmarkHeaders,
  adoptAccountBookmark,
  rememberAccountBookmark,
} from "@openbot/team-client/account-bookmark";
import { Effect, Schema } from "effect";
import { CentralAuthTransport } from "../../../src/main/central-auth-effects";
import { observedD1 } from "../src/server/observed-d1";
import { createWorkerHandler } from "../src/server/worker-handler";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "host-d1-bookmarks");
const MAIN_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const HOST_MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations-hosts");
const API = "https://account.openbot.test";
const CLIENT_API = "https://client.openbot.test";
const WRITE_SQL = /^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/iu;
const MAIN_VERSION_BASE = 0x00000001;
const HOST_VERSION_BASE = 0x40000001;
const auth = { Authorization: "Bearer session-token" };

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

type Instance = "primary" | "replica";

interface Route {
  readonly request: string;
  readonly instance: Instance;
  readonly write: boolean;
}

interface SessionStart {
  readonly request: string;
  readonly start: string;
}

function bookmarkAt(version: number): string {
  return `${version.toString(16).padStart(8, "0")}-00000000-00000000-${"0".repeat(32)}`;
}

function versionOf(bookmark: string): number {
  return Number.parseInt(bookmark.slice(0, 8), 16);
}

function sqlValue(value: unknown): SQLInputValue {
  if (value === null || typeof value === "string" || typeof value === "number") return value;
  throw new Error("Invalid binding");
}

function migrated(directory: string, seed: (database: DatabaseSync) => void): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON");
  for (const name of readdirSync(directory).sort()) database.exec(readFileSync(join(directory, name), "utf8"));
  seed(database);
  return database;
}

function seedMain(database: DatabaseSync): void {
  database
    .prepare("INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)")
    .run("user", "email:user", "user@example.test", "Old user");
}

function seedHost(database: DatabaseSync): void {
  database
    .prepare("INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at) VALUES (?, ?, ?, 1, 1)")
    .run("host", "user", "Old host");
}

class ReplicatedD1 {
  readonly routes: Route[] = [];
  readonly sessions: SessionStart[] = [];
  readonly issued = new Set<string>();
  readonly #pending: { sql: string; values: SQLInputValue[] }[] = [];
  readonly #primary: DatabaseSync;
  readonly #replica: DatabaseSync;
  #primaryVersion: number;
  #replicaVersion: number;
  #request = "outside";

  constructor(directory: string, seed: (database: DatabaseSync) => void, versionBase: number) {
    this.#primary = migrated(directory, seed);
    this.#replica = migrated(directory, seed);
    this.#primaryVersion = versionBase;
    this.#replicaVersion = versionBase;
  }

  get primaryBookmark(): string {
    return bookmarkAt(this.#primaryVersion);
  }

  forRequest(name: string): void {
    this.#request = name;
  }

  routesOf(name: string): Route[] {
    return this.routes.filter((route) => route.request === name);
  }

  sessionsOf(name: string): string[] {
    return this.sessions.filter((session) => session.request === name).map((session) => session.start);
  }

  syncReplica(): void {
    for (const write of this.#pending.splice(0)) this.#replica.prepare(write.sql).run(...write.values);
    this.#replicaVersion = this.#primaryVersion;
  }

  database(): D1Database {
    return {
      prepare: (sql) => this.#statement(sql, [], () => "primary"),
      batch: <T>(statements: D1PreparedStatement[]) => Promise.all(statements.map((statement) => statement.all<T>())),
      exec: () => Promise.reject(new Error("Unused")),
      withSession: (constraint) => this.#session(constraint ?? "first-unconstrained"),
      dump: () => Promise.reject(new Error("Unused")),
    };
  }

  #issue(version: number): string {
    const bookmark = bookmarkAt(version);
    this.issued.add(bookmark);
    return bookmark;
  }

  #session(start: string): D1DatabaseSession {
    this.sessions.push({ request: this.#request, start });
    let bookmark: string | null = start.startsWith("first-") ? null : start;
    let first = true;
    const pick = (write: boolean): Instance => {
      const firstQuery = first;
      first = false;
      if (write) return "primary";
      if (firstQuery && start === "first-primary") return "primary";
      if (bookmark === null) return "replica";
      return this.#replicaVersion >= versionOf(bookmark) ? "replica" : "primary";
    };
    const advance = (instance: Instance) => {
      const reached = this.#issue(instance === "primary" ? this.#primaryVersion : this.#replicaVersion);
      if (bookmark === null || reached > bookmark) bookmark = reached;
    };
    return {
      prepare: (sql) => this.#statement(sql, [], pick, advance),
      batch: <T>(statements: D1PreparedStatement[]) => Promise.all(statements.map((statement) => statement.all<T>())),
      getBookmark: () => bookmark,
    };
  }

  #statement(
    sql: string,
    values: SQLInputValue[],
    pick: (write: boolean) => Instance,
    advance: (instance: Instance) => void = () => undefined,
  ): D1PreparedStatement {
    const execute = async <T>(call: (statement: D1PreparedStatement) => Promise<T>): Promise<T> => {
      const write = WRITE_SQL.test(sql);
      const instance = pick(write);
      this.routes.push({ request: this.#request, instance, write });
      const target = sqliteD1(instance === "primary" ? this.#primary : this.#replica);
      const result = await call(target.prepare(sql).bind(...values));
      if (write) {
        this.#primaryVersion += 1;
        this.#pending.push({ sql, values });
      }
      advance(instance);
      return result;
    };
    return {
      bind: (...input: unknown[]) => this.#statement(sql, input.map(sqlValue), pick, advance),
      first<T>(column?: string): Promise<T | null> {
        return execute((statement) => (column === undefined ? statement.first<T>() : statement.first<T>(column)));
      },
      all: <T>() => execute((statement) => statement.all<T>()),
      run: <T>() => execute((statement) => statement.run<T>()),
      raw: () => {
        throw new Error("Unused raw");
      },
    };
  }
}

const mainD1 = new ReplicatedD1(MAIN_MIGRATIONS, seedMain, MAIN_VERSION_BASE);
const hostD1 = new ReplicatedD1(HOST_MIGRATIONS, seedHost, HOST_VERSION_BASE);
const DB = mainD1.database();
const HOST_DB = hostD1.database();

const userName = () =>
  observedD1(DB).prepare("SELECT name FROM users WHERE id = ?").bind("user").first<{ name: string }>();
const hostName = (id: string) =>
  observedD1(HOST_DB).prepare("SELECT name FROM remote_hosts WHERE host_id = ?").bind(id).first<{ name: string }>();

async function app(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const name = url.searchParams.get("name") ?? "";
  const id = url.searchParams.get("id") ?? "host";
  if (request.method === "POST" && url.pathname === "/v1/test/user") {
    await observedD1(DB).prepare("UPDATE users SET name = ? WHERE id = ?").bind(name, "user").run();
    return Response.json({ ok: true });
  }
  if (request.method === "POST" && url.pathname === "/v1/test/host") {
    await observedD1(HOST_DB).prepare("UPDATE remote_hosts SET name = ? WHERE host_id = ?").bind(name, id).run();
    return Response.json({ ok: true });
  }
  if (url.pathname === "/v1/test/user") return Response.json({ user: (await userName())?.name ?? null });
  if (url.pathname === "/v1/test/host") {
    const row = await hostName(id);
    return row ? Response.json({ host: row.name }) : Response.json({ error: "not_found" }, { status: 404 });
  }
  if (url.pathname === "/v1/test/both") {
    return Response.json({ user: (await userName())?.name ?? null, host: (await hostName(id))?.name ?? null });
  }
  return Response.json({ ok: true });
}

const handler = createWorkerHandler(app);
const bindings: Parameters<typeof handler.fetch>[1] = {
  DB,
  HOST_DB,
  MARKETPLACE_INGRESS_RATE_LIMITER: { limit: async () => ({ success: true }) },
};

function forRequest(name: string): void {
  mainD1.forRequest(name);
  hostD1.forRequest(name);
}

async function send(name: string, path: string, init: RequestInit = {}, origin = API): Promise<Response> {
  forRequest(name);
  return handler.fetch(new Request(new URL(path, origin), init), bindings);
}

const Body = Schema.Struct({
  user: Schema.optional(Schema.NullOr(Schema.String)),
  host: Schema.optional(Schema.NullOr(Schema.String)),
});

async function bodyOf(response: Response): Promise<typeof Body.Type> {
  return Schema.decodeUnknownSync(Schema.fromJsonString(Body))(await response.text());
}

function headersOf(response: Response) {
  return {
    main: response.headers.get(ACCOUNT_BOOKMARK_HEADER),
    host: response.headers.get(ACCOUNT_HOST_BOOKMARK_HEADER),
  };
}

async function run() {
  const userWrite = await send("user-write", "/v1/test/user?name=New%20user", { method: "POST", headers: auth });
  const userWriteHeaders = headersOf(userWrite);
  check(
    "a write on the main D1 returns the main bookmark of its write and no host bookmark",
    userWrite.status === 200 &&
      userWriteHeaders.main === mainD1.primaryBookmark &&
      userWriteHeaders.host === null &&
      hostD1.sessionsOf("user-write").length === 0 &&
      hostD1.routesOf("user-write").length === 0,
    { headers: userWriteHeaders, hostSessions: hostD1.sessionsOf("user-write") },
  );

  const oldClient = await send("old-client-read", "/v1/test/user", {
    headers: { ...auth, [ACCOUNT_BOOKMARK_HEADER]: userWriteHeaders.main ?? "" },
  });
  const oldClientBody = await bodyOf(oldClient);
  check(
    "a client that sends only the main bookmark reads its main write while the main replica lags",
    oldClientBody.user === "New user" &&
      mainD1.sessionsOf("old-client-read").join() === userWriteHeaders.main &&
      mainD1.routesOf("old-client-read").every((route) => route.instance === "primary") &&
      headersOf(oldClient).host === null &&
      hostD1.sessionsOf("old-client-read").length === 0,
    { body: oldClientBody, mainSessions: mainD1.sessionsOf("old-client-read"), headers: headersOf(oldClient) },
  );

  const hostWrite = await send("host-write", "/v1/test/host?name=New%20host", { method: "POST", headers: auth });
  const hostWriteHeaders = headersOf(hostWrite);
  check(
    "a write on HOST_DB returns the HOST_DB bookmark of its write in the host header only",
    hostWrite.status === 200 &&
      hostWriteHeaders.host === hostD1.primaryBookmark &&
      hostWriteHeaders.main === null &&
      hostD1.routesOf("host-write").every((route) => route.instance === "primary") &&
      mainD1.sessionsOf("host-write").length === 0,
    { headers: hostWriteHeaders, mainSessions: mainD1.sessionsOf("host-write") },
  );

  const hostRead = await send("host-read", "/v1/test/host", {
    headers: {
      ...auth,
      [ACCOUNT_BOOKMARK_HEADER]: userWriteHeaders.main ?? "",
      [ACCOUNT_HOST_BOOKMARK_HEADER]: hostWriteHeaders.host ?? "",
    },
  });
  const hostReadBody = await bodyOf(hostRead);
  check(
    "a read with the returned HOST_DB bookmark sees the HOST_DB write while the HOST_DB replica lags",
    hostReadBody.host === "New host" &&
      hostD1.sessionsOf("host-read").join() === hostWriteHeaders.host &&
      hostD1.routesOf("host-read").every((route) => route.instance === "primary") &&
      headersOf(hostRead).host === hostD1.primaryBookmark,
    { body: hostReadBody, hostSessions: hostD1.sessionsOf("host-read"), routes: hostD1.routesOf("host-read") },
  );

  const both = await send("both-read", "/v1/test/both", {
    headers: {
      ...auth,
      [ACCOUNT_BOOKMARK_HEADER]: userWriteHeaders.main ?? "",
      [ACCOUNT_HOST_BOOKMARK_HEADER]: hostWriteHeaders.host ?? "",
    },
  });
  const bothBody = await bodyOf(both);
  const bothHeaders = headersOf(both);
  check(
    "one request that reads both databases opens each session with its own bookmark and returns each bookmark in its own header",
    bothBody.user === "New user" &&
      bothBody.host === "New host" &&
      mainD1.sessionsOf("both-read").join() === userWriteHeaders.main &&
      hostD1.sessionsOf("both-read").join() === hostWriteHeaders.host &&
      bothHeaders.main !== null &&
      mainD1.issued.has(bothHeaders.main) &&
      bothHeaders.host !== null &&
      hostD1.issued.has(bothHeaders.host),
    { body: bothBody, headers: bothHeaders },
  );

  const swapped = await send("swapped-read", "/v1/test/both", {
    headers: {
      ...auth,
      [ACCOUNT_BOOKMARK_HEADER]: hostWriteHeaders.host ?? "",
      [ACCOUNT_HOST_BOOKMARK_HEADER]: userWriteHeaders.main ?? "",
    },
  });
  check(
    "each database takes the bookmark only from its own header",
    mainD1.sessionsOf("swapped-read").join() === hostWriteHeaders.host &&
      hostD1.sessionsOf("swapped-read").join() === userWriteHeaders.main,
    { main: mainD1.sessionsOf("swapped-read"), host: hostD1.sessionsOf("swapped-read"), status: swapped.status },
  );

  const oldClientHost = await send("old-client-host-read", "/v1/test/host?id=host", {
    headers: { ...auth, [ACCOUNT_BOOKMARK_HEADER]: userWriteHeaders.main ?? "" },
  });
  const oldClientHostBody = await bodyOf(oldClientHost);
  check(
    "a client that sends only the main bookmark reads HOST_DB from its primary, so it sees its own HOST_DB writes",
    oldClientHostBody.host === "New host" &&
      hostD1.sessionsOf("old-client-host-read").join() === "first-primary" &&
      hostD1.routesOf("old-client-host-read").every((route) => route.instance === "primary"),
    { body: oldClientHostBody, hostSessions: hostD1.sessionsOf("old-client-host-read") },
  );

  const noBookmark = await send("no-bookmark-host-read", "/v1/test/host", { headers: auth });
  const noBookmarkBody = await bodyOf(noBookmark);
  check(
    "a read with no bookmark opens the HOST_DB session on a replica",
    noBookmark.status === 200 &&
      noBookmarkBody.host === "Old host" &&
      hostD1.sessionsOf("no-bookmark-host-read").join() === "first-unconstrained" &&
      hostD1.routesOf("no-bookmark-host-read").every((route) => route.instance === "replica"),
    { body: noBookmarkBody, hostSessions: hostD1.sessionsOf("no-bookmark-host-read") },
  );

  hostD1.syncReplica();
  forRequest("new-host-row");
  await HOST_DB.prepare(
    "INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at) VALUES ('fresh', 'user', 'Fresh host', 1, 1)",
  ).run();
  const recheck = await send("host-recheck", "/v1/test/host?id=fresh", { headers: auth });
  const recheckBody = await bodyOf(recheck);
  check(
    "a HOST_DB row that the replica does not have yet is confirmed on the HOST_DB primary before a 404",
    recheck.status === 200 &&
      recheckBody.host === "Fresh host" &&
      hostD1.sessionsOf("host-recheck").join() === "first-unconstrained,first-primary" &&
      headersOf(recheck).host === hostD1.primaryBookmark &&
      headersOf(recheck).main === null,
    { status: recheck.status, hostSessions: hostD1.sessionsOf("host-recheck"), headers: headersOf(recheck) },
  );

  const noHost = await send("main-only-request", "/v1/test/user?name=Plain%20user", {
    method: "POST",
    headers: { ...auth, [ACCOUNT_HOST_BOOKMARK_HEADER]: hostD1.primaryBookmark },
  });
  check(
    "a request that does not read HOST_DB makes no HOST_DB call and returns no host bookmark",
    noHost.status === 200 &&
      hostD1.sessionsOf("main-only-request").length === 0 &&
      hostD1.routesOf("main-only-request").length === 0 &&
      headersOf(noHost).host === null,
    { headers: headersOf(noHost) },
  );

  const sentHeaders: { main: string | null; host: string | null }[] = [];
  const transport = CentralAuthTransport.layer((input, init) => {
    const request = new Request(input, init);
    sentHeaders.push(headersOf(new Response(null, { headers: request.headers })));
    forRequest(`client-${sentHeaders.length}`);
    return handler.fetch(request, bindings);
  });
  const clientFetch = (path: string, init: RequestInit = {}) =>
    Effect.runPromise(
      CentralAuthTransport.use((client) =>
        client.fetch(new URL(path, CLIENT_API), { ...init, headers: { ...auth, ...init.headers } }),
      ).pipe(Effect.provide(transport)),
    );
  const clientUserWrite = await clientFetch("/v1/test/user?name=Client%20user", { method: "POST" });
  const clientHostWrite = await clientFetch("/v1/test/host?name=Client%20host", { method: "POST" });
  const clientRead = await clientFetch("/v1/test/both");
  const clientReadBody = await bodyOf(clientRead);
  check(
    "the desktop transport keeps one bookmark for each database and sends each back in its own header",
    sentHeaders[0]?.main === null &&
      sentHeaders[0]?.host === null &&
      sentHeaders[2]?.main === headersOf(clientUserWrite).main &&
      sentHeaders[2]?.host === headersOf(clientHostWrite).host &&
      clientReadBody.user === "Client user" &&
      clientReadBody.host === "Client host",
    { sentHeaders, body: clientReadBody },
  );

  const before = accountBookmarkHeaders(CLIENT_API);
  adoptAccountBookmark(CLIENT_API, bookmarkAt(MAIN_VERSION_BASE + 1000));
  const adopted = accountBookmarkHeaders(CLIENT_API);
  rememberAccountBookmark(CLIENT_API, new Response(null, { status: 503 }));
  const afterFailure = accountBookmarkHeaders(CLIENT_API);
  check(
    "a live bookmark changes only the main bookmark, and a server failure drops both bookmarks",
    adopted[ACCOUNT_BOOKMARK_HEADER] === bookmarkAt(MAIN_VERSION_BASE + 1000) &&
      adopted[ACCOUNT_HOST_BOOKMARK_HEADER] === before[ACCOUNT_HOST_BOOKMARK_HEADER] &&
      before[ACCOUNT_HOST_BOOKMARK_HEADER] !== undefined &&
      Object.keys(afterFailure).length === 0 &&
      accountBookmark(CLIENT_API) === null,
    { before, adopted, afterFailure },
  );

  const foreignStarts = (database: ReplicatedD1) =>
    database.sessions.filter(
      (session) =>
        session.request !== "swapped-read" &&
        !session.start.startsWith("first-") &&
        !database.issued.has(session.start),
    );
  const mainForeign = foreignStarts(mainD1);
  const hostForeign = foreignStarts(hostD1);
  check(
    "outside the swapped request, each database opens sessions only with bookmarks that it issued",
    mainForeign.length === 0 && hostForeign.length === 0 && mainD1.sessions.length > 0 && hostD1.sessions.length > 0,
    { mainForeign, hostForeign },
  );

  const passed = checks.every((entry) => entry.passed);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
  for (const entry of checks) console.log(`${entry.passed ? "ok" : "FAIL"} ${entry.name}`);
  if (!passed) {
    for (const entry of checks.filter((item) => !item.passed)) console.log(JSON.stringify(entry.detail, null, 2));
    process.exit(1);
  }
}

await run();
