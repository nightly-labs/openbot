import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { Effect } from "effect";
import { getPlatformProxy } from "wrangler";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "outbox-cuts-e2e");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const SIGNAL_EVENTS_URL = "https://signal.test/internal/auth-events";
const SECRET = "webhook-secret";
const DELIVERED = Number.MAX_SAFE_INTEGER;

type PlaneModule = typeof import("../src/server/remote-control-plane");
type SideName = "before" | "after";

interface Statement {
  sql: string;
  rowsRead: number;
  rowsWritten: number;
}

interface OutboxSummary {
  queries: number;
  rowsWritten: number;
  outboxQueries: number;
  outboxRowsWritten: number;
  replicaPolls: number;
  claims: number;
  deliveredMarks: number;
  retries: number;
  sent: number;
  pending: number;
}

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const steps: Record<string, Partial<Record<SideName, OutboxSummary>>> = {};

function shortSql(sql: string): string {
  return sql.replace(/\s+/gu, " ").trim();
}

class Recorder {
  readonly #statements: Statement[] = [];
  readonly #sources = new WeakMap<D1PreparedStatement, { source: D1PreparedStatement; sql: string }>();

  take(): Statement[] {
    return this.#statements.splice(0);
  }

  #note(sql: string, meta: D1Meta) {
    this.#statements.push({ sql: shortSql(sql), rowsRead: meta.rows_read ?? 0, rowsWritten: meta.rows_written ?? 0 });
  }

  #statement(source: D1PreparedStatement, sql: string): D1PreparedStatement {
    const note = (meta: D1Meta) => this.#note(sql, meta);
    const prepared: D1PreparedStatement = {
      bind: (...values: unknown[]) => this.#statement(source.bind(...values), sql),
      async first<T>(column?: string): Promise<T | null> {
        if (column === undefined) {
          const result = await source.all<T>();
          note(result.meta);
          return result.results[0] ?? null;
        }
        const result = await source.all<Record<string, T>>();
        note(result.meta);
        return result.results[0]?.[column] ?? null;
      },
      async all<T>() {
        const result = await source.all<T>();
        note(result.meta);
        return result;
      },
      async run<T>() {
        const result = await source.run<T>();
        note(result.meta);
        return result;
      },
      raw: () => {
        throw new Error("Unused raw");
      },
    };
    this.#sources.set(prepared, { source, sql });
    return prepared;
  }

  #batch(target: D1Database | D1DatabaseSession) {
    return async <T>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> => {
      const known = statements.map((statement) => this.#sources.get(statement));
      const results = await target.batch<T>(statements.map((statement, index) => known[index]?.source ?? statement));
      for (const [index, result] of results.entries()) this.#note(known[index]?.sql ?? "?", result.meta);
      return results;
    };
  }

  wrap(database: D1Database): D1Database {
    return {
      prepare: (sql) => this.#statement(database.prepare(sql), sql),
      batch: this.#batch(database),
      exec: (sql) => database.exec(sql),
      withSession: (constraint) => {
        const session = database.withSession(constraint);
        return {
          prepare: (sql: string) => this.#statement(session.prepare(sql), sql),
          batch: this.#batch(session),
          getBookmark: () => session.getBookmark(),
        };
      },
      dump: () => database.dump(),
    };
  }
}

function summarize(statements: Statement[], sent: number, pending: number): OutboxSummary {
  const outbox = statements.filter((statement) => /\bremote_auth_events\b/u.test(statement.sql));
  const matching = (pattern: RegExp) => outbox.filter((statement) => pattern.test(statement.sql)).length;
  return {
    queries: statements.length,
    rowsWritten: statements.reduce((total, statement) => total + statement.rowsWritten, 0),
    outboxQueries: outbox.length,
    outboxRowsWritten: outbox.reduce((total, statement) => total + statement.rowsWritten, 0),
    replicaPolls: matching(/^SELECT 1 FROM remote_auth_events/u),
    claims: matching(/RETURNING event_id, payload, attempts, pending_targets, created_at/u),
    deliveredMarks: matching(/pending_targets = NULL/u),
    retries: matching(/SET attempts = attempts \+ 1, next_attempt_at = \?, attempted_at = \?/u),
    sent,
    pending,
  };
}

async function resetDirectory(path: string) {
  await rm(path, { recursive: true, force: true });
  await mkdir(path, { recursive: true });
}

const base = process.argv.find((argument) => argument.startsWith("--before="))?.slice("--before=".length) ?? null;
const head = (await run("git", ["rev-parse", "HEAD"], { cwd: ROOT })).stdout.trim();
const beforeRoot = join(OUT, "before");
await resetDirectory(OUT);

async function extractBefore(commit: string) {
  await mkdir(beforeRoot, { recursive: true });
  const archive = join(OUT, "before.tar");
  await run(
    "git",
    ["archive", "--format=tar", "-o", archive, commit, "apps/auth-api/src", "apps/auth-api/migrations"],
    { cwd: ROOT },
  );
  await run("tar", ["-xf", archive, "-C", beforeRoot]);
  await rm(archive);
}

const ticketKeyPair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const ticketKeys = {
  REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({
    ...(await crypto.subtle.exportKey("jwk", ticketKeyPair.privateKey)),
    kid: "ticket-1",
  }),
  REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({
    keys: [{ ...(await crypto.subtle.exportKey("jwk", ticketKeyPair.publicKey)), kid: "ticket-1" }],
  }),
  REMOTE_TICKET_KEY_ID: "ticket-1",
};

async function localDatabase(side: SideName, migrations: string) {
  const work = join(OUT, `${side}-d1`);
  await resetDirectory(work);
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: `outbox-cuts-${side}`,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      d1_databases: [
        {
          binding: "DB",
          database_name: "openbot-auth",
          database_id: `outbox-cuts-${side}`,
          migrations_dir: migrations,
        },
      ],
    }),
  );
  await run(WRANGLER, ["d1", "migrations", "apply", "openbot-auth", "--local", "--persist-to", state, "-c", config], {
    cwd: work,
    env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
    maxBuffer: 64 * 1024 * 1024,
  });
  return getPlatformProxy<{ DB: D1Database }>({
    configPath: config,
    persist: { path: join(state, "v3") },
    envFiles: [],
  });
}

async function runSide(side: SideName, authRoot: string) {
  const proxy = await localDatabase(side, join(authRoot, "migrations"));
  const d1 = proxy.env.DB;
  const planeModule: PlaneModule = await import(join(authRoot, "src/server/remote-control-plane.ts"));
  const recorder = new Recorder();
  const database = recorder.wrap(d1);
  let clock = Date.UTC(2026, 11, 3, 12);
  const bodies: string[] = [];
  const signal = { up: true, bodies };
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url !== SIGNAL_EVENTS_URL) throw new Error(`Unexpected request: ${url}`);
    if (!signal.up) return new Response(null, { status: 503 });
    signal.bodies.push(String(init?.body));
    return new Response(null, { status: 204 });
  };
  const plane = new planeModule.RemoteControlPlane(
    { DB: database, ...ticketKeys, REMOTE_AUTH_WEBHOOK_URL: SIGNAL_EVENTS_URL, REMOTE_AUTH_WEBHOOK_SECRET: SECRET },
    { now: () => clock, fetch },
  );
  const pending = async () =>
    Number(
      await d1
        .prepare("SELECT COUNT(*) AS count FROM remote_auth_events WHERE next_attempt_at < ?")
        .bind(DELIVERED)
        .first<number>("count"),
    );
  const step = async (name: string, advance: number, operation: () => Promise<unknown>) => {
    recorder.take();
    clock += advance;
    const sentBefore = signal.bodies.length;
    await operation();
    const summary = summarize(recorder.take(), signal.bodies.length - sentBefore, await pending());
    steps[name] = { ...steps[name], [side]: summary };
    return summary;
  };

  await d1
    .prepare(
      "INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES ('owner', 'email:owner', 'owner@example.test', 'Owner', 1, 1)",
    )
    .run();
  const user = {
    id: "owner",
    email: "owner@example.test",
    name: "Owner",
    avatarUrl: null,
    analyticsEnabled: null,
    chatColor: null,
  };
  const register = (hostId: string, rotateCredential: boolean) =>
    Effect.runPromise(
      plane.registerHost(user, {
        hostId,
        name: "Office",
        ownerMembershipId: `${hostId}:owner`,
        devicePublicKey: "device-key",
        rotateCredential,
      }),
    );

  const first = await step("1 register host: 2 leased events", 1_000, () => register("host-1", true));
  check(`${side}: a leased flush sends its 2 events and leaves none pending`, first.sent === 2 && first.pending === 0, {
    first,
  });
  if (side === "after") {
    check("after: a leased flush does not poll the replica", first.replicaPolls === 0, { first });
    check("after: a leased flush marks each sent event as delivered", first.deliveredMarks === 2, { first });
  }

  const rotated = await step("2 rotate credential: 1 leased event", 1_000, () => register("host-1", true));
  check(`${side}: a credential rotation sends its event`, rotated.sent === 1 && rotated.pending === 0, { rotated });

  signal.up = false;
  const down = await step("3 rotate while Signal is down", 1_000, () => register("host-1", true));
  check(`${side}: a failed send keeps the event pending for a retry`, down.retries === 1 && down.pending === 1, {
    down,
  });

  signal.up = true;
  const back = await step("4 rotate after the retry is due", 61_000, () => register("host-1", true));
  check(
    `${side}: the next leased flush after the backoff sends the retried event too`,
    back.sent === 2 && back.pending === 0 && back.claims === 1,
    { back },
  );
  if (side === "after")
    check("after: the due retry hint makes the flush poll the replica once", back.replicaPolls === 1);

  await register("host-2", true);
  const deleted = await step("5 delete host: leased and unleased events", 1_000, () =>
    Effect.runPromise(plane.deleteHost("owner", "host-2")),
  );
  check(`${side}: a delete sends its unleased and leased events at once`, deleted.sent === 2 && deleted.pending === 0, {
    deleted,
  });
  if (side === "after") {
    check("after: a flush with unleased events claims them without a replica poll", deleted.replicaPolls === 0, {
      deleted,
    });
  }

  const quiet = await step("6 leased flush with no due retry", 1_000, () => register("host-1", true));
  if (side === "after") check("after: a later leased flush does not poll the replica", quiet.replicaPolls === 0);

  const events = await d1
    .prepare("SELECT event_id FROM remote_auth_events WHERE next_attempt_at = ?")
    .bind(DELIVERED)
    .all<{ event_id: string }>();
  const caughtUp: string[] = [];
  let cursor = { attemptedAt: 0, eventId: "" };
  for (let page = 0; page < 20; page += 1) {
    const result = await Effect.runPromise(plane.authEventsAfter(cursor, 5));
    caughtUp.push(...result.events.map((event) => event.eventId));
    const last = result.events.at(-1);
    if (last) cursor = { attemptedAt: last.attemptedAt, eventId: last.eventId };
    if (!result.more) break;
  }
  const delivered = events.results.map((row) => row.event_id);
  check(
    `${side}: the Signal catch-up returns each delivered event once`,
    delivered.length > 0 &&
      delivered.every((eventId) => caughtUp.includes(eventId)) &&
      new Set(caughtUp).size === caughtUp.length,
    { delivered: delivered.length, caughtUp: caughtUp.length },
  );
  await proxy.dispose();
}

if (base) {
  await extractBefore(base);
  await runSide("before", join(beforeRoot, "apps", "auth-api"));
}
await runSide("after", join(ROOT, "apps", "auth-api"));

if (base) {
  const totals = (side: SideName) =>
    Object.values(steps).reduce(
      (sum, sides) => ({
        outboxQueries: sum.outboxQueries + (sides[side]?.outboxQueries ?? 0),
        outboxRowsWritten: sum.outboxRowsWritten + (sides[side]?.outboxRowsWritten ?? 0),
      }),
      { outboxQueries: 0, outboxRowsWritten: 0 },
    );
  const before = totals("before");
  const after = totals("after");
  check(
    "the outbox uses fewer queries and writes fewer rows than before",
    after.outboxQueries < before.outboxQueries && after.outboxRowsWritten < before.outboxRowsWritten,
    { before, after },
  );
  const worse = Object.entries(steps).filter(
    ([, sides]) =>
      (sides.after?.outboxQueries ?? 0) > (sides.before?.outboxQueries ?? 0) ||
      (sides.after?.outboxRowsWritten ?? 0) > (sides.before?.outboxRowsWritten ?? 0),
  );
  check("no step uses more outbox queries or writes more outbox rows than before", worse.length === 0, {
    worse: worse.map(([name]) => name),
  });
}

const failed = checks.filter((entry) => !entry.passed);
const report = { base, head, passed: failed.length === 0, checks, steps };
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
const cell = (summary?: OutboxSummary) =>
  summary
    ? `${summary.outboxQueries}q ${summary.outboxRowsWritten}rw poll=${summary.replicaPolls} mark=${summary.deliveredMarks} sent=${summary.sent}`
    : "-";
for (const [name, sides] of Object.entries(steps)) {
  console.log(`${name} | before ${cell(sides.before)} | after ${cell(sides.after)}`);
}
for (const entry of checks) console.log(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}`);
console.log(`Report: ${join(OUT, "report.json")}`);
if (failed.length > 0) process.exit(1);
