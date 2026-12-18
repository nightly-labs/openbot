import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  type ConversationMessage,
  type ConversationSearchPage,
  PLAN_CONTINUATION_ITEM_TYPE,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Exit } from "effect";
import { build } from "esbuild";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build/conversation-search-worker-e2e");
const AGENTS = 8;
const MAIN_MESSAGES = 10_000;
const TASK_MESSAGES = 600;
const CONCURRENT_SEARCHES = 4;
const TICK_MS = 10;
const CANCEL_AFTER_MS = 20;
const QUEUED_SEARCHES = 12;
const BUSY_QUEUE_LIMIT_MS = 20;
const MAIN_START_AT = Date.parse("2026-11-01T00:00:00.000Z");
const TASK_START_AT = Date.parse("2026-12-01T00:00:00.000Z");
const WORDS = ["kalo", "miren", "tusa", "vebor", "lanit", "quorra", "sefi", "dalom", "pirex", "zuna", "hobri", "ex"];

const { AgentStore } = await import("../src/backend/agent-store");
const { AgentThreadStore } = await import("../src/backend/agent-threads/agent-thread-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { createConversationSearch, mainThreadConversationSearch } = await import("../src/backend/conversation-search");
const { runMessageSearch, SEARCH_LIVE_FUNCTION } = await import("../src/backend/database/conversation-message-search");
const { registerTextFunctions } = await import("../src/backend/database/text-functions");
type Search = Awaited<ReturnType<typeof runCreate>>;
type Input = Parameters<Search["messages"]>[0];
type SearchOptions = Parameters<typeof createConversationSearch>[0];
type MessageSearchPlan = NonNullable<ReturnType<InstanceType<typeof OpenBotDatabase>["prepareMessageSearch"]>>;

interface LagRun {
  name: string;
  searches: number;
  wallMs: number;
  longestMainGapMs: number;
}

const report: {
  messages: number;
  baselineSearchMs: number;
  lag: LagRun[];
  cancel: { firstTimedOut: boolean; cancelPlusNextMs: number };
  queue: { deadlineMs: number; searches: number; wallMs: number; busyTag: string };
  close: { closeMs: number; inFlightFailed: boolean; closedDuringStartWalLeft: boolean };
  retry: { firstStartFailed: boolean; laterStartRan: boolean };
  checks: string[];
  passed: boolean;
} = {
  messages: 0,
  baselineSearchMs: 0,
  lag: [],
  cancel: { firstTimedOut: false, cancelPlusNextMs: 0 },
  queue: { deadlineMs: 0, searches: QUEUED_SEARCHES, wallMs: 0, busyTag: "" },
  close: { closeMs: 0, inFlightFailed: false, closedDuringStartWalLeft: true },
  retry: { firstStartFailed: false, laterStartRan: false },
  checks: [],
  passed: false,
};

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function sentence(next: () => number): string {
  const count = 20 + Math.floor(next() * 80);
  return Array.from({ length: count }, () => WORDS[Math.floor(next() * WORDS.length)] ?? "kalo").join(" ");
}

function writeMessages(
  database: InstanceType<typeof OpenBotDatabase>,
  agentId: string,
  threadId: string,
  prefix: string,
  count: number,
  next: () => number,
  startAt = MAIN_START_AT,
): void {
  let batch: ConversationMessage[] = [];
  for (let index = 0; index < count; index += 1) {
    batch.push({
      id: `${prefix}-${index}`,
      author: index % 2 === 0 ? "user" : "assistant",
      text: index % 997 === 0 ? `100% under_score ${sentence(next)}` : sentence(next),
      createdAt: new Date(startAt + index * 1_000).toISOString(),
      status: "completed",
    });
    if (batch.length === 500 || index === count - 1) {
      database.persistConversationChanges({
        agentId,
        threadId,
        activeTurnId: null,
        changedMessages: batch,
        eventType: "thread.history-imported",
      });
      batch = [];
    }
  }
}

function runCreate(
  database: SearchOptions["database"],
  workerPath: string | null,
  options: Omit<SearchOptions, "database" | "workerPath"> = {},
) {
  return Effect.runPromise(createConversationSearch({ database, workerPath, ...options }));
}

function failingFirstWorker(workerPath: string, failFlag: string, startedFlag: string): string {
  const path = join(OUT, "failing-first-worker.cjs");
  writeFileSync(
    path,
    [
      'const fs = require("node:fs");',
      `if (fs.existsSync(${JSON.stringify(failFlag)})) {`,
      `  fs.rmSync(${JSON.stringify(failFlag)});`,
      '  throw new Error("The first start fails.");',
      "}",
      `fs.writeFileSync(${JSON.stringify(startedFlag)}, "1");`,
      `require(${JSON.stringify(workerPath)});`,
      "",
    ].join("\n"),
  );
  return path;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function run(search: Search, input: Input): Promise<ConversationSearchPage> {
  return runCauseEffect(search.messages(input));
}

async function longestGapWhile<T>(work: () => Promise<T>): Promise<{ value: T; ms: number; longestGapMs: number }> {
  let last = performance.now();
  let longestGapMs = 0;
  const ticker = setInterval(() => {
    const now = performance.now();
    longestGapMs = Math.max(longestGapMs, now - last);
    last = now;
  }, TICK_MS);
  const started = performance.now();
  try {
    const value = await work();
    const ms = performance.now() - started;
    await new Promise((done) => setTimeout(done, TICK_MS * 2));
    return { value, ms, longestGapMs };
  } finally {
    clearInterval(ticker);
  }
}

async function buildWorker(): Promise<string> {
  const outfile = join(OUT, "conversation-search-worker.cjs");
  await build({
    entryPoints: [join(ROOT, "src/backend/database/conversation-search-worker.ts")],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile,
    logLevel: "silent",
  });
  return outfile;
}

class SqlRecorder extends DatabaseSync {
  sql = "";

  override prepare(sql: string) {
    this.sql = sql;
    const parameters = Array.from(sql.matchAll(/\?/g), () => "?").join(", ");
    return super.prepare(`SELECT NULL AS count FROM (SELECT ${parameters}) WHERE 0`);
  }
}

function queryPlans(databasePath: string, plans: readonly MessageSearchPlan[]): { plain: string; live: string }[] {
  const recorder = new SqlRecorder(databasePath, { readOnly: true });
  registerTextFunctions(recorder);
  recorder.function(SEARCH_LIVE_FUNCTION, { deterministic: false, varargs: true }, () => 1);
  const explain = (plan: MessageSearchPlan, checkLive: boolean) => {
    runMessageSearch(recorder, plan, { checkLive });
    return DatabaseSync.prototype.prepare
      .call(recorder, `EXPLAIN QUERY PLAN ${recorder.sql}`)
      .all()
      .map((row) => String(row.detail))
      .join("\n");
  };
  try {
    return plans.map((plan) => ({ plain: explain(plan, false), live: explain(plan, true) }));
  } finally {
    recorder.close();
  }
}

function check(name: string): void {
  report.checks.push(name);
  process.stdout.write(`ok - ${name}\n`);
}

mkdirSync(OUT, { recursive: true });
const workerPath = await buildWorker();
const dir = await mkdtemp(join(tmpdir(), "openbot-search-worker-"));
try {
  const userData = join(dir, "u");
  const home = join(dir, "h");
  mkdirSync(userData, { recursive: true });
  mkdirSync(home, { recursive: true });
  const database = new OpenBotDatabase(userData);
  const store = new AgentStore(userData, home, database, undefined, undefined, () => 500);
  await runCauseEffect(store.initialize());
  const threads = new AgentThreadStore(database);
  const next = random(20_261_205);
  const agentIds: string[] = [];
  for (let index = 0; index < AGENTS; index += 1) {
    const agent = await runCauseEffect(
      store.createAgent({
        name: `Search agent ${index + 1}`,
        description: "Search E2E agent.",
        avatarSeed: `s-${index}`,
        avatarHue: null,
      }),
    );
    const threadId = await runCauseEffect(store.ensureThreadId(agent.id));
    writeMessages(database, agent.id, threadId, `m${index}`, MAIN_MESSAGES, next);
    report.messages += MAIN_MESSAGES;
    if (index % 2 === 0) {
      const open = threads.create({ agentId: agent.id, origin: "user", title: "Open task", titleSource: "auto" });
      writeMessages(database, agent.id, open.threadId, `o${index}`, TASK_MESSAGES, next, TASK_START_AT);
      const closed = threads.create({ agentId: agent.id, origin: "user", title: "Closed task", titleSource: "auto" });
      writeMessages(database, agent.id, closed.threadId, `c${index}`, TASK_MESSAGES, next, TASK_START_AT);
      threads.close(closed.taskId);
      report.messages += TASK_MESSAGES * 2;
    }
    agentIds.push(agent.id);
  }
  while (!database.isMessageSearchReady()) database.backfillMessageSearchBatch();
  await database.messageSearchIndexed();

  const main = mainThreadConversationSearch(database);
  const worker = await runCreate(database, workerPath);
  const inputs: Input[] = [
    { query: "quorra", limit: 20 },
    { query: "ex", limit: 20 },
    { query: "kalo  MIREN", limit: 15 },
    { query: "100% under_score", limit: 50 },
    { query: "tusa", agentId: agentIds[2], limit: 30 },
    { query: "vebor", excludedAgentIds: new Set([agentIds[0] ?? "", agentIds[1] ?? ""]), limit: 25 },
    { query: "lanit", includeSideThreads: true, limit: 40 },
    { query: "zu", includeSideThreads: true, excludedAgentIds: new Set([agentIds[3] ?? ""]), limit: 10 },
    { query: "no-such-word", limit: 10 },
    { query: "   ", limit: 10 },
  ];
  for (const input of inputs) {
    const expected = await runCauseEffect(main.messages(input));
    const actual = await run(worker, input);
    assert.deepEqual(actual, expected, `The worker page differs for ${JSON.stringify(input.query)}.`);
    if (expected.nextCursor) {
      const nextInput = { ...input, cursor: expected.nextCursor };
      assert.deepEqual(await run(worker, nextInput), await runCauseEffect(main.messages(nextInput)));
    }
  }
  const sidePage = await run(worker, { query: "lanit", includeSideThreads: true, limit: 200 });
  assert.ok(
    sidePage.results.some((result) => result.taskId),
    "A side thread result is missing.",
  );
  const mainOnly = await run(worker, { query: "lanit", limit: 200 });
  assert.ok(
    mainOnly.results.every((result) => !result.taskId),
    "A side thread result shows without includeSideThreads.",
  );
  check("worker pages, cursors and filters equal the main-thread pages");

  const planInputs: Parameters<InstanceType<typeof OpenBotDatabase>["prepareMessageSearch"]>[] = [
    ["quorra"],
    ["ex"],
    ["kalo miren", agentIds[1]],
    ["vebor", undefined, undefined, 20, true, new Set([agentIds[0] ?? ""])],
  ];
  const plans = planInputs.flatMap((args) => {
    const plan = database.prepareMessageSearch(...args);
    return plan ? [plan] : [];
  });
  assert.equal(plans.length, planInputs.length);
  for (const [index, explained] of queryPlans(database.path, plans).entries()) {
    assert.match(explained.plain, /SCAN|SEARCH/, `Query plan ${index} is empty.`);
    assert.equal(explained.live, explained.plain, `The live check changes query plan ${index}.`);
  }
  check("the live check does not change the query plans");

  await assert.rejects(run(worker, { query: "kalo", cursor: "not-a-cursor" }), /cursor is invalid/);
  check("an invalid cursor fails with the same message");

  const threadId = await runCauseEffect(store.ensureThreadId(agentIds[5] ?? ""));
  const continuation: ConversationMessage = {
    id: "automatic-next-step",
    author: "system",
    source: "system",
    status: "completed",
    itemType: PLAN_CONTINUATION_ITEM_TYPE,
    text: sourceText("status.agent.nextStepContinues", { current: 2, limit: 30 }),
    createdAt: new Date().toISOString(),
  };
  database.persistConversationChanges({
    agentId: agentIds[5] ?? "",
    threadId,
    activeTurnId: null,
    changedMessages: [
      {
        id: "quotation",
        author: "user",
        text: continuation.text,
        status: "completed",
        createdAt: continuation.createdAt,
      },
      { ...continuation, id: "final:plan-stopped", text: sourceText("status.agent.continuationLimitReached") },
      continuation,
      {
        id: "fresh-1",
        author: "user",
        text: "zephyrine fresh words",
        createdAt: new Date().toISOString(),
        status: "completed",
      },
    ],
    eventType: "thread.history-imported",
  });
  const fresh = await run(worker, { query: "zephyrine", limit: 5 });
  assert.equal(fresh.total, 1, "The worker does not see a committed write.");
  check("the worker sees a write committed after it started");

  await database.messageSearchIndexed();
  const stopped = await run(worker, { query: "stopped", limit: 1, includeSideThreads: true });
  assert.equal(stopped.total, 2);
  assert.equal(stopped.results[0]?.message.id, "final:plan-stopped");
  assert.ok(stopped.nextCursor);
  const last = await run(worker, { query: "stopped", limit: 1, includeSideThreads: true, cursor: stopped.nextCursor });
  assert.equal(last.results[0]?.message.id, "quotation");
  assert.equal(last.nextCursor, null);
  const quoted = await run(worker, { query: "next step", agentId: agentIds[5] });
  assert.deepEqual(
    quoted.results.map(({ message }) => message.id),
    ["quotation"],
  );
  check("search skips automatic next-step notices before pagination and keeps final stops and quotations");

  const holder = new DatabaseSync(database.path);
  holder.exec("PRAGMA busy_timeout = 100");
  holder.exec("BEGIN IMMEDIATE");
  holder.exec("CREATE TABLE e2e_open_write (value INTEGER)");
  const duringWrite = await run(worker, { query: "quorra", limit: 5 });
  holder.exec("ROLLBACK");
  holder.close();
  assert.ok(duringWrite.total > 0);
  check("the worker reads while another connection holds a write transaction");

  const lagQueries = ["ex", "zu", "ka", "mi"];
  const baseline = await longestGapWhile(() => run(worker, { query: "ex", limit: 20 }));
  report.baselineSearchMs = Math.round(baseline.ms);
  const onMain = await longestGapWhile(() =>
    Promise.all(lagQueries.map((query) => runCauseEffect(main.messages({ query, limit: 20 })))),
  );
  const inWorker = await longestGapWhile(() =>
    Promise.all(lagQueries.map((query) => run(worker, { query, limit: 20 }))),
  );
  report.lag.push(
    {
      name: "main thread",
      searches: CONCURRENT_SEARCHES,
      wallMs: Math.round(onMain.ms),
      longestMainGapMs: Math.round(onMain.longestGapMs),
    },
    {
      name: "worker",
      searches: CONCURRENT_SEARCHES,
      wallMs: Math.round(inWorker.ms),
      longestMainGapMs: Math.round(inWorker.longestGapMs),
    },
  );
  assert.deepEqual(inWorker.value, onMain.value);
  assert.ok(baseline.ms > CANCEL_AFTER_MS * 5, `The baseline search took only ${Math.round(baseline.ms)} ms.`);
  assert.ok(onMain.longestGapMs > 100, `The main-thread run blocked only ${Math.round(onMain.longestGapMs)} ms.`);
  assert.ok(
    inWorker.longestGapMs < Math.min(60, onMain.longestGapMs / 4),
    `The worker run blocked the main thread for ${Math.round(inWorker.longestGapMs)} ms.`,
  );
  check("searches in the worker do not block the main thread");

  const shortDeadline = await runCreate(database, workerPath, { deadlineMs: 1 });
  const deadlineError = await Effect.runPromise(Effect.flip(shortDeadline.messages({ query: "ex", limit: 20 })));
  await Effect.runPromise(shortDeadline.close());
  report.cancel.firstTimedOut = deadlineError._tag === "ConversationSearchTimedOut";
  assert.ok(report.cancel.firstTimedOut, "A search past its deadline did not fail with ConversationSearchTimedOut.");
  check("a search past its deadline fails with ConversationSearchTimedOut");

  const cancelStarted = performance.now();
  const cancelled = await Effect.runPromiseExit(
    worker.messages({ query: "ex", limit: 20 }).pipe(Effect.timeout(CANCEL_AFTER_MS)),
  );
  const afterCancel = await Effect.runPromiseExit(worker.messages({ query: "zephyrine", limit: 5 }));
  report.cancel.cancelPlusNextMs = Math.round(performance.now() - cancelStarted);
  assert.ok(Exit.isFailure(cancelled), "The interrupted search did not stop.");
  assert.ok(Exit.isSuccess(afterCancel), "The search after a cancel failed.");
  assert.deepEqual(afterCancel.value, await runCauseEffect(main.messages({ query: "zephyrine", limit: 5 })));
  assert.ok(
    report.cancel.cancelPlusNextMs < CANCEL_AFTER_MS + (baseline.ms - CANCEL_AFTER_MS) / 2,
    `The cancelled scan kept running: ${report.cancel.cancelPlusNextMs} ms after a ${Math.round(baseline.ms)} ms baseline.`,
  );
  assert.deepEqual(await run(worker, { query: "ex", limit: 20 }), inWorker.value[0]);
  check("a cancelled scan stops early and the worker gives the right next pages");

  const singleRuns: number[] = [];
  for (let index = 0; index < 3; index += 1) {
    const single = await longestGapWhile(() => run(worker, { query: "ex", limit: 20 }));
    singleRuns.push(single.ms);
  }
  report.queue.deadlineMs = Math.ceil(median(singleRuns) * 3);
  const queued = await runCreate(database, workerPath, { deadlineMs: report.queue.deadlineMs });
  await run(queued, { query: "kalo", limit: 1 });
  const queuedRun = await longestGapWhile(() =>
    Promise.all(Array.from({ length: QUEUED_SEARCHES }, () => run(queued, { query: "ex", limit: 20 }))),
  );
  await Effect.runPromise(queued.close());
  report.queue.wallMs = Math.round(queuedRun.ms);
  assert.ok(
    queuedRun.ms > report.queue.deadlineMs * 2,
    `The queue was too short to test: ${report.queue.wallMs} ms for a ${report.queue.deadlineMs} ms deadline.`,
  );
  for (const page of queuedRun.value) assert.deepEqual(page, inWorker.value[0]);
  check("the time in the queue does not count toward the search deadline");

  const crowded = await runCreate(database, workerPath, { queueLimitMs: BUSY_QUEUE_LIMIT_MS });
  await run(crowded, { query: "kalo", limit: 1 });
  const [admitted, turnedAway] = await Promise.all([
    Effect.runPromiseExit(crowded.messages({ query: "ex", limit: 20 })),
    Effect.runPromise(Effect.flip(crowded.messages({ query: "ex", limit: 20 }))),
  ]);
  await Effect.runPromise(crowded.close());
  report.queue.busyTag = turnedAway._tag;
  assert.ok(Exit.isSuccess(admitted), "The search that held the worker failed.");
  assert.equal(turnedAway._tag, "ConversationSearchBusy");
  assert.ok(turnedAway.cause instanceof Error);
  assert.equal(turnedAway.cause.message, sourceText("error.agent.searchBusy"));
  check("a search that waits past the queue limit fails with ConversationSearchBusy, not a timeout");

  const failFlag = join(OUT, "failing-first-worker.fail");
  const startedFlag = join(OUT, "failing-first-worker.started");
  rmSync(startedFlag, { force: true });
  writeFileSync(failFlag, "1");
  const retrying = await runCreate(database, failingFirstWorker(workerPath, failFlag, startedFlag), {
    startRetryDelaysMs: [0],
  });
  const expectedQuorra = await runCauseEffect(main.messages({ query: "quorra", limit: 20 }));
  assert.deepEqual(await run(retrying, { query: "quorra", limit: 20 }), expectedQuorra);
  report.retry.firstStartFailed = !existsSync(failFlag) && !existsSync(startedFlag);
  assert.deepEqual(await run(retrying, { query: "quorra", limit: 20 }), expectedQuorra);
  report.retry.laterStartRan = existsSync(startedFlag);
  await Effect.runPromise(retrying.close());
  assert.ok(report.retry.firstStartFailed, "The first worker start did not fail.");
  assert.ok(report.retry.laterStartRan, "The service did not start the worker again after a failed start.");
  check("a worker that fails to start once starts again on a later search");

  database.connection.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  const copyPath = join(dir, "close-during-start.db");
  copyFileSync(database.path, copyPath);
  const copyConnection = new DatabaseSync(copyPath);
  copyConnection.exec("CREATE TABLE e2e_close_during_start (value INTEGER)");
  assert.ok(existsSync(`${copyPath}-wal`), "The copy is not in WAL mode.");
  const starting = await runCreate(
    {
      path: copyPath,
      connection: copyConnection,
      prepareMessageSearch: (...args) => database.prepareMessageSearch(...args),
    },
    workerPath,
  );
  const searchDuringStart = Effect.runPromiseExit(starting.messages({ query: "kalo", limit: 1 }));
  await new Promise((done) => setImmediate(done));
  await Effect.runPromise(starting.close());
  const duringStartExit = await searchDuringStart;
  copyConnection.close();
  report.close.closedDuringStartWalLeft = existsSync(`${copyPath}-wal`);
  assert.ok(Exit.isFailure(duringStartExit), "A search that started the worker during close did not fail.");
  assert.ok(!report.close.closedDuringStartWalLeft, "A worker that was starting at close kept its connection open.");
  check("close waits for a worker that is starting and closes it");

  const fallback = await runCreate(database, join(OUT, "missing-worker.cjs"));
  assert.deepEqual(
    await run(fallback, { query: "quorra", limit: 20 }),
    await runCauseEffect(main.messages({ query: "quorra", limit: 20 })),
  );
  await Effect.runPromise(fallback.close());
  check("a worker that does not start falls back to the main thread");

  const closing = await runCreate(database, workerPath);
  await run(closing, { query: "kalo", limit: 1 });
  const inFlight = Effect.runPromiseExit(closing.messages({ query: "ex", limit: 20 }));
  await new Promise((done) => setTimeout(done, 5));
  const closeStarted = performance.now();
  await Effect.runPromise(closing.close());
  report.close.closeMs = Math.round(performance.now() - closeStarted);
  const inFlightExit = await inFlight;
  report.close.inFlightFailed = Exit.isFailure(inFlightExit);
  assert.ok(report.close.closeMs < 1_000, `Close took ${report.close.closeMs} ms.`);
  await assert.rejects(run(closing, { query: "kalo", limit: 1 }), {
    message: sourceText("error.team.requestFailed"),
  });
  check("close stops the worker quickly and later searches fail with localized text");

  await Effect.runPromise(worker.close());
  database.close();
  report.passed = true;
} finally {
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(dir, { recursive: true, force: true });
}
process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
process.exit(0);
