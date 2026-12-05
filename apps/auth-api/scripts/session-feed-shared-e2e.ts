import { type ChildProcess, execFile, spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { Schema } from "effect";
import type { CachedSession, SessionCacheKey } from "../src/server/session-cache";
import type { ProbeRequest } from "./session-feed-shared-worker";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const SERVER = join(APP, "src", "server");
const OUT = join(ROOT, ".openbot-build", "session-feed-shared");
const MIGRATIONS = join(APP, "migrations");
const ENTRY = join(APP, "scripts", "session-feed-shared-worker.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const BASELINE_REF = process.env.SESSION_FEED_SHARED_BASELINE ?? "origin/main";
const SECOND = 1000;
const FAR_FUTURE = Date.UTC(2099, 0, 1);
const HERD = 8;

type Mode = "baseline" | "off" | "on";
type Isolate = "a" | "b";

const LookupAnswerSchema = Schema.Struct({ cached: Schema.Boolean, mark: Schema.NullOr(Schema.Number) });
type LookupAnswer = typeof LookupAnswerSchema.Type;
const ProbeAnswerSchema = Schema.Struct({
  value: Schema.Union([Schema.Array(LookupAnswerSchema), Schema.Boolean, Schema.Null]),
  calls: Schema.Array(Schema.Struct({ session: Schema.String, sql: Schema.String, failed: Schema.Boolean })),
});
type ProbeAnswer = typeof ProbeAnswerSchema.Type;
const decodeProbeAnswer = Schema.decodeUnknownSync(Schema.fromJsonString(ProbeAnswerSchema));

interface StepRecord {
  name: string;
  isolate: Isolate;
  at: number;
  feedCalls: number;
  primaryCalls: number;
  failedCalls: number;
  answers: readonly LookupAnswer[] | null;
  value?: unknown;
}

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
  console.log(`${passed ? "ok" : "FAIL"} ${name}${passed ? "" : ` ${JSON.stringify(detail ?? null)}`}`);
}

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address === "object") resolvePort(address.port);
        else reject(new Error("No free port."));
      });
    });
  });
}

async function baselineEntry(work: string): Promise<string> {
  const { stdout } = await run(
    "git",
    ["-C", ROOT, "show", `${BASELINE_REF}:apps/auth-api/src/server/session-cache.ts`],
    {
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  const module = join(work, "baseline-session-cache.ts");
  await writeFile(module, stdout.replaceAll('from "./', `from "${SERVER}/`));
  const probe = await readFile(ENTRY, "utf8");
  const entry = join(work, "baseline-worker.ts");
  await writeFile(
    entry,
    probe
      .replace('from "../src/server/session-cache"', `from "${module}"`)
      .replaceAll('from "./', `from "${join(APP, "scripts")}/`),
  );
  return entry;
}

function workerConfig(name: string, main: string, mode: Mode, peer: string | null) {
  return {
    name,
    main,
    compatibility_date: "2026-08-18",
    compatibility_flags: ["nodejs_compat"],
    d1_databases: [
      { binding: "DB", database_name: "openbot-auth", database_id: "session-feed-shared", migrations_dir: MIGRATIONS },
    ],
    vars: { SESSION_FEED_SHARED: mode === "on" ? "on" : "off" },
    ...(peer ? { services: [{ binding: "PEER", service: peer }] } : {}),
  };
}

interface Stack {
  origin: string;
  stop(): Promise<void>;
}

function stopChild(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null) return Promise.resolve();
  return new Promise((stopped) => {
    child.once("exit", () => stopped());
    child.kill("SIGTERM");
  });
}

async function startStack(mode: Mode): Promise<Stack> {
  const work = join(OUT, "work", mode);
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const main = mode === "baseline" ? await baselineEntry(work) : ENTRY;
  const first = join(work, "a.jsonc");
  const second = join(work, "b.jsonc");
  const secondName = `session-feed-shared-${mode}-b`;
  await writeFile(first, JSON.stringify(workerConfig(`session-feed-shared-${mode}-a`, main, mode, secondName)));
  await writeFile(second, JSON.stringify(workerConfig(secondName, main, mode, null)));
  const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false", NO_D1_WARNING: "true" };
  await run(WRANGLER, ["d1", "migrations", "apply", "openbot-auth", "--local", "--persist-to", state, "-c", first], {
    cwd: work,
    env,
    maxBuffer: 64 * 1024 * 1024,
  });
  const port = await freePort();
  const inspector = await freePort();
  const child = spawn(
    WRANGLER,
    [
      "dev",
      "-c",
      first,
      "-c",
      second,
      "--persist-to",
      state,
      "--ip",
      "127.0.0.1",
      "--port",
      String(port),
      "--inspector-port",
      String(inspector),
      "--show-interactive-dev-session=false",
    ],
    { cwd: work, env, stdio: ["ignore", "pipe", "pipe"] },
  );
  const log: string[] = [];
  const started = new Promise<void>((ready, failed) => {
    const deadline = setTimeout(() => failed(new Error("wrangler dev did not start in 120 s.")), 120 * SECOND);
    const listen = (chunk: Buffer) => {
      const text = chunk.toString();
      log.push(text);
      if (/Ready on/u.test(text)) {
        clearTimeout(deadline);
        ready();
      }
      if (/\[ERROR\]/u.test(text)) {
        clearTimeout(deadline);
        failed(new Error(`wrangler dev failed: ${text.slice(0, 4000)}`));
      }
    };
    child.stdout?.on("data", listen);
    child.stderr?.on("data", listen);
    child.once("exit", (code) => {
      clearTimeout(deadline);
      failed(new Error(`wrangler dev stopped with ${code}: ${log.join("").slice(-4000)}`));
    });
  });
  try {
    await started;
  } catch (error) {
    await writeFile(join(work, "wrangler-dev.log"), log.join(""));
    await stopChild(child);
    throw error;
  }
  return {
    origin: `http://127.0.0.1:${port}`,
    stop: async () => {
      await writeFile(join(work, "wrangler-dev.log"), log.join(""));
      await stopChild(child);
    },
  };
}

class Probe {
  readonly steps: StepRecord[] = [];
  readonly origin: string;

  constructor(origin: string) {
    this.origin = origin;
  }

  async send(isolate: Isolate, request: ProbeRequest): Promise<ProbeAnswer> {
    const response = await fetch(`${this.origin}/${isolate === "b" ? "peer" : ""}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request }),
    });
    if (!response.ok) throw new Error(`The probe failed with status ${response.status}: ${await response.text()}`);
    return decodeProbeAnswer(await response.text());
  }

  async step(
    name: string,
    isolate: Isolate,
    request: Extract<ProbeRequest, { op: "lookup" | "store" | "forget" }>,
  ): Promise<StepRecord> {
    const answer = await this.send(isolate, request);
    const record: StepRecord = {
      name,
      isolate,
      at: request.now,
      feedCalls: answer.calls.length,
      primaryCalls: answer.calls.filter((call) => call.session === "first-primary").length,
      failedCalls: answer.calls.filter((call) => call.failed).length,
      answers: Array.isArray(answer.value) ? answer.value : null,
    };
    this.steps.push(record);
    return record;
  }

  async sql(sql: string, params: (string | number)[] = []) {
    await this.send("a", { op: "sql", sql, params });
  }

  async peek(name: string): Promise<boolean> {
    const present = (await this.send("a", { op: "peek" })).value === true;
    this.steps.push({
      name,
      isolate: "a",
      at: 0,
      feedCalls: 0,
      primaryCalls: 0,
      failedCalls: 0,
      answers: null,
      value: present,
    });
    return present;
  }
}

const tokenKey = (name: string): SessionCacheKey => `token:${name}`;

function cachedSession(sessionId: string, userId: string): CachedSession {
  return {
    sessionId,
    user: {
      id: userId,
      email: `${userId}@example.test`,
      name: userId,
      avatarUrl: null,
      analyticsEnabled: null,
      chatColor: null,
    },
    expiresAt: FAR_FUTURE,
    mobile: false,
  };
}

async function seed(probe: Probe, userId: string, sessionId: string, now: number) {
  await probe.sql(
    "INSERT INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    [userId, `email:${userId}@example.test`, `${userId}@example.test`, userId, now, now],
  );
  await probe.sql(
    "INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)",
    [sessionId, userId, `hash-${sessionId}`, FAR_FUTURE, now, now],
  );
}

const cached = (step: StepRecord) => step.answers?.every((answer) => answer.cached) === true;
const refused = (step: StepRecord) => step.answers?.every((answer) => !answer.cached) === true;

async function scenario(mode: Mode) {
  const stack = await startStack(mode);
  try {
    const probe = new Probe(stack.origin);
    const start = Math.floor(Date.now() / SECOND) * SECOND;
    const at = (seconds: number) => start + seconds * SECOND;
    await seed(probe, "u1", "s1", start);
    await seed(probe, "u2", "s2", start);
    await seed(probe, "u3", "s3", start);
    const k1 = tokenKey("one");
    const k2 = tokenKey("two");
    const k3 = tokenKey("three");

    const cold = await probe.step("cold load", "a", { op: "lookup", key: k1, now: at(0) });
    const mark1 = cold.answers?.[0]?.mark ?? 0;
    await probe.step("store one", "a", {
      op: "store",
      key: k1,
      session: cachedSession("s1", "u1"),
      mark: mark1,
      now: at(0),
    });
    await probe.step("second isolate reads shared list", "b", { op: "lookup", key: k1, now: at(1) });
    await probe.step("herd after poll age", "a", { op: "lookup", key: k1, now: at(31), parallel: HERD });
    await probe.step("second isolate after herd", "b", { op: "lookup", key: k1, now: at(32) });
    await probe.step("claimant feed read fails", "a", { op: "lookup", key: k1, now: at(52), failFeed: true });
    await probe.step("claim seen in second isolate", "b", { op: "lookup", key: k1, now: at(53) });
    await probe.step("claim expired", "b", { op: "lookup", key: k1, now: at(56) });
    await probe.step("feed down with no usable list", "b", { op: "lookup", key: k1, now: at(116), failFeed: true });
    await probe.step("unusable list despite claim", "a", { op: "lookup", key: k1, now: at(117) });
    await probe.step("cache api failure", "b", { op: "lookup", key: k1, now: at(118), failCache: true });
    await probe.step("second isolate before revoke", "b", { op: "lookup", key: k1, now: at(151) });
    await probe.peek("shared list before purge");
    await probe.sql("UPDATE auth_sessions SET revoked_at = ? WHERE id = ?", [Date.now(), "s1"]);
    await probe.step("purge after revoke", "a", { op: "forget", keys: [k1], subjects: ["session:s1"], now: at(152) });
    await probe.peek("shared list after purge");
    await probe.step("revoking isolate after purge", "a", { op: "lookup", key: k1, now: at(153) });
    await probe.step("other isolate after purge", "b", { op: "lookup", key: k1, now: at(153) });
    await probe.step("other isolate at revoke bound", "b", { op: "lookup", key: k1, now: at(212) });

    const load2 = await probe.step("load for two", "a", { op: "lookup", key: k2, now: at(220) });
    await probe.step("store two", "a", {
      op: "store",
      key: k2,
      session: cachedSession("s2", "u2"),
      mark: load2.answers?.[0]?.mark ?? 0,
      now: at(220),
    });
    await probe.step("second isolate caches two", "b", { op: "lookup", key: k2, now: at(221) });
    await probe.sql("UPDATE auth_sessions SET revoked_at = ? WHERE id = ?", [Date.now(), "s2"]);
    await probe.step("remote revoke inside bound", "b", { op: "lookup", key: k2, now: at(223) });
    await probe.step("remote revoke at bound in second isolate", "b", { op: "lookup", key: k2, now: at(282) });
    await probe.step("remote revoke at bound in first isolate", "a", { op: "lookup", key: k2, now: at(282) });

    const load3 = await probe.step("load for three", "a", { op: "lookup", key: k3, now: at(290) });
    await probe.step("store three", "a", {
      op: "store",
      key: k3,
      session: cachedSession("s3", "u3"),
      mark: load3.answers?.[0]?.mark ?? 0,
      now: at(290),
    });
    await probe.step("second isolate caches three", "b", { op: "lookup", key: k3, now: at(291) });
    await probe.sql("UPDATE users SET email = ? WHERE id = ?", ["moved@example.test", "u3"]);
    await probe.step("user change at bound in second isolate", "b", { op: "lookup", key: k3, now: at(352) });
    return probe.steps;
  } finally {
    await stack.stop();
  }
}

function byName(steps: StepRecord[]): Map<string, StepRecord> {
  return new Map(steps.map((step) => [step.name, step]));
}

function total(steps: StepRecord[]): number {
  return steps.reduce((sum, step) => sum + step.feedCalls, 0);
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const runs: Record<Mode, StepRecord[]> = { baseline: [], off: [], on: [] };
for (const mode of ["baseline", "off", "on"] as const) runs[mode] = await scenario(mode);

const baseline = byName(runs.baseline);
const off = byName(runs.off);
const on = byName(runs.on);
const get = (steps: Map<string, StepRecord>, name: string): StepRecord => {
  const step = steps.get(name);
  if (!step) throw new Error(`Step "${name}" is missing.`);
  return step;
};

check(
  "mode off makes the same feed reads as the baseline in each step",
  runs.off.every((step) => step.feedCalls === get(baseline, step.name).feedCalls),
  runs.off.map((step) => [step.name, step.feedCalls, get(baseline, step.name).feedCalls]),
);
check(
  "mode off gives the same answers as the baseline",
  runs.off.every((step) => JSON.stringify(step.answers) === JSON.stringify(get(baseline, step.name).answers)),
);
check(
  "mode off reads the feed once for each concurrent lookup",
  get(off, "herd after poll age").feedCalls > 1,
  get(off, "herd after poll age"),
);
check(
  "mode on reads the feed once for a herd of concurrent lookups",
  get(on, "herd after poll age").feedCalls === 1,
  get(on, "herd after poll age"),
);
check("mode on: the second isolate reads no feed after the herd", get(on, "second isolate after herd").feedCalls === 0);
check(
  "mode on: a claimant whose feed read fails keeps the usable list",
  get(on, "claimant feed read fails").failedCalls > 0 && cached(get(on, "claimant feed read fails")),
  get(on, "claimant feed read fails"),
);
check(
  "mode on: the second isolate sees the claim and reads no feed",
  get(on, "claim seen in second isolate").feedCalls === 0 && cached(get(on, "claim seen in second isolate")),
  get(on, "claim seen in second isolate"),
);
check(
  "mode on: an expired claim lets the second isolate read the primary",
  get(on, "claim expired").primaryCalls > 0,
  get(on, "claim expired"),
);
check(
  "mode on: a list that is 60 s old is not used, also with a fresh claim",
  get(on, "unusable list despite claim").feedCalls > 0 && cached(get(on, "unusable list despite claim")),
  get(on, "unusable list despite claim"),
);
check("mode on makes fewer feed reads than mode off", total(runs.on) < total(runs.off), {
  on: total(runs.on),
  off: total(runs.off),
  baseline: total(runs.baseline),
});
for (const mode of ["off", "on"] as const) {
  const steps = byName(runs[mode]);
  check(
    `mode ${mode}: the second isolate uses the shared list`,
    get(steps, "second isolate reads shared list").feedCalls === 0 &&
      cached(get(steps, "second isolate reads shared list")),
  );
  check(
    `mode ${mode}: a feed failure with no usable list refuses the cached session`,
    refused(get(steps, "feed down with no usable list")),
    get(steps, "feed down with no usable list"),
  );
  check(
    `mode ${mode}: a Cache API failure reads D1 while the shared list is current, and answers`,
    get(steps, "cache api failure").feedCalls > 0 && cached(get(steps, "cache api failure")),
    get(steps, "cache api failure"),
  );
  check(
    `mode ${mode}: the purge deletes the shared list`,
    get(steps, "shared list before purge").value === true && get(steps, "shared list after purge").value === false,
  );
  check(`mode ${mode}: the revoking isolate refuses at once`, refused(get(steps, "revoking isolate after purge")));
  check(
    `mode ${mode}: the other isolate refuses a purged revoke in 60 s`,
    refused(get(steps, "other isolate at revoke bound")),
  );
  check(`mode ${mode}: the second isolate caches session two`, cached(get(steps, "second isolate caches two")));
  check(
    `mode ${mode}: a revoke with no purge is refused in 60 s in both isolates`,
    refused(get(steps, "remote revoke at bound in second isolate")) &&
      refused(get(steps, "remote revoke at bound in first isolate")),
  );
  check(`mode ${mode}: the second isolate caches session three`, cached(get(steps, "second isolate caches three")));
  check(
    `mode ${mode}: a user change is refused in 60 s`,
    refused(get(steps, "user change at bound in second isolate")),
  );
}

const passed = checks.every((item) => item.passed);
await writeFile(
  join(OUT, "report.json"),
  `${JSON.stringify(
    {
      passed,
      baselineRef: BASELINE_REF,
      feedReads: { baseline: total(runs.baseline), off: total(runs.off), on: total(runs.on) },
      checks,
      runs,
    },
    null,
    2,
  )}\n`,
);
console.log(`report: ${join(OUT, "report.json")}`);
if (!passed) process.exit(1);
