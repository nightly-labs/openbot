import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ConversationMessage } from "@openbot/contracts/ipc";
import { isNumber } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { AgentStore } from "../src/backend/agent-store";
import { FIRST_RETENTION_PRUNE_CURSOR, type RetentionPruneCursor } from "../src/backend/database/retention-pruner";
import { drainCommitDurations } from "../src/backend/database/sqlite-transaction";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase, type ThreadEventCompactionBatch } from "../src/backend/openbot-database";
import { compactThreadEvents } from "../src/backend/thread-event-compaction-run";

const OUT = resolve(import.meta.dirname, "../.openbot-build/database-batch-latency");
const MAX_AGENTS = 100;
const KEPT_ACTIVITIES_PER_THREAD = 500;
const MESSAGES_PER_THREAD = 50;
const SEED_ACTIVITY_SEQUENCE = 10_000_000;
const OLD = Date.UTC(2026, 8, 1);
const PRUNE_PAUSE_MS = 5;
const PRUNE_REST_PER_WORK = 9;
const REFOLD_EVENTS = 1000;

function flag(name: string, fallback: number): number {
  const raw = process.argv.find((argument) => argument.startsWith(`--${name}=`))?.slice(name.length + 3);
  const value = raw === undefined ? fallback : Number(raw);
  if (!Number.isInteger(value) || value <= 0) throw new Error(`--${name} must be a positive whole number.`);
  return value;
}

function stats(values: readonly number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const at = (share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    count: values.length,
    p50: round(at(0.5)),
    p99: round(at(0.99)),
    max: round(sorted.at(-1) ?? 0),
    total: round(values.reduce((sum, value) => sum + value, 0)),
    over30ms: values.filter((value) => value > 30).length,
  };
}

function message(id: string, minute: number, text: string): ConversationMessage {
  return {
    id,
    author: "agent",
    text,
    createdAt: new Date(OLD + minute * 60_000).toISOString(),
    status: "completed",
    reactions: [],
    reaction: null,
  };
}

function count(database: OpenBotDatabase, sql: string): number {
  const value = database.connection.prepare(sql).get()?.n;
  return isNumber(value) ? value : 0;
}

async function seed(
  root: string,
  threads: number,
  updates: number,
  activities: number,
  recentActivities: number,
): Promise<void> {
  const database = new OpenBotDatabase(root);
  const store = new AgentStore(root, join(OUT, "home"), database);
  await runCauseEffect(store.initialize());
  const db = database.connection;
  const addActivity = db.prepare(
    `INSERT INTO projection_thread_activities
       (activity_id, thread_id, turn_id, activity_type, payload_json, created_at, last_event_sequence)
     VALUES (?, ?, NULL, 'seed', '{}', ?, ?)`,
  );
  const addThread = db.prepare(
    `INSERT INTO projection_threads (thread_id, agent_id, title, active_turn_id, created_at, updated_at, last_event_sequence)
     VALUES (?, ?, 'Seed', NULL, ?, ?, 0)`,
  );
  const addRecentActivity = db.prepare(
    `INSERT INTO projection_thread_activities
       (activity_id, thread_id, turn_id, activity_type, payload_json, created_at, last_event_sequence)
     VALUES (?, ?, NULL, 'seed-recent', ?, ?, ?)`,
  );
  const oldIso = new Date(OLD).toISOString();
  const recentIso = new Date().toISOString();
  const fill = "lorem ipsum dolor sit amet ".repeat(60);
  const recentPayload = JSON.stringify({ text: fill.repeat(3) });
  const agents: string[] = [];
  for (let index = 0; index < threads; index += 1) {
    if (index < MAX_AGENTS) {
      const agent = await runCauseEffect(
        store.createAgent({ name: `Seed ${index}`, description: "Seed", avatarSeed: `seed-${index}`, avatarHue: null }),
      );
      agents.push(agent.id);
    }
    const agentId = agents[index % MAX_AGENTS];
    if (!agentId) throw new Error("The seed has no agent.");
    const threadId = index < MAX_AGENTS ? store.ensureThreadIdNow(agentId) : `seed-thread-${index}`;
    if (index >= MAX_AGENTS) addThread.run(threadId, agentId, oldIso, oldIso);
    for (let update = 0; update < updates; update += 1) {
      const slot = update % MESSAGES_PER_THREAD;
      database.persistConversationChanges({
        agentId,
        threadId,
        activeTurnId: null,
        changedMessages: [message(`message-${slot}`, slot, `${update} ${fill}`)],
        eventType: "conversation.snapshot-updated",
      });
    }
    db.exec("BEGIN");
    for (let activity = 0; activity < activities; activity += 1)
      addActivity.run(`${threadId}-activity-${activity}`, threadId, oldIso, activity - activities);
    for (let activity = 0; activity < recentActivities; activity += 1)
      addRecentActivity.run(
        `${threadId}-recent-${activity}`,
        threadId,
        recentPayload,
        recentIso,
        SEED_ACTIVITY_SEQUENCE + activity,
      );
    db.exec("COMMIT");
  }
  database.close();
}

async function prune(database: OpenBotDatabase): Promise<number[]> {
  const batchMs: number[] = [];
  let cursor: RetentionPruneCursor | null = FIRST_RETENTION_PRUNE_CURSOR;
  while (cursor) {
    const started = performance.now();
    cursor = database.pruneRetentionBatch(cursor).next;
    const worked = performance.now() - started;
    batchMs.push(worked);
    if (cursor) await new Promise((done) => setTimeout(done, Math.max(PRUNE_PAUSE_MS, worked * PRUNE_REST_PER_WORK)));
  }
  return batchMs;
}

async function compact(database: OpenBotDatabase) {
  const batchMs: number[] = [];
  const timed = {
    compactThreadEvents(): ThreadEventCompactionBatch {
      const started = performance.now();
      const batch = database.compactThreadEvents();
      batchMs.push(performance.now() - started);
      return batch;
    },
  };
  const result = await Effect.runPromise(compactThreadEvents(timed));
  return { batchMs, result };
}

const threads = flag("threads", 200);
const updates = flag("updates", 400);
const activities = flag("activities", 2000);
const recentActivities = flag("recent", 1500);
const root = join(OUT, "state");
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const seedStarted = performance.now();
await seed(root, threads, updates, activities, recentActivities);
const seedSeconds = (performance.now() - seedStarted) / 1000;
const databaseBytes = statSync(join(root, "openbot.db")).size;

const database = new OpenBotDatabase(root);
await runCauseEffect(database.initialize());
const eventsBefore = count(database, "SELECT COUNT(*) AS n FROM orchestration_events");
const expectedActivities = count(
  database,
  `SELECT COUNT(*) AS n FROM (
     SELECT activity_type,
       row_number() OVER (PARTITION BY thread_id ORDER BY last_event_sequence DESC) AS newest
     FROM projection_thread_activities
   ) WHERE activity_type = 'seed' AND newest <= ${KEPT_ACTIVITIES_PER_THREAD}`,
);
drainCommitDurations();

const pruneBatchMs = await prune(database);
const pruneCommitMs = drainCommitDurations();
const compaction = await compact(database);
const compactionCommitMs = drainCommitDurations();
const secondPruneBatchMs = await prune(database);

const oldIso = new Date(OLD).toISOString();
database.connection.prepare("UPDATE thread_event_compaction SET compacted_at = ?").run(oldIso);
const idleRecheck = await compact(database);
const busyThread = database.connection.prepare("SELECT agent_id, thread_id FROM projection_threads LIMIT 1").get();
const busyAgentId = busyThread?.agent_id;
const busyThreadId = busyThread?.thread_id;
if (typeof busyAgentId !== "string" || typeof busyThreadId !== "string") throw new Error("The seed has no thread.");
for (let update = 0; update < REFOLD_EVENTS + MESSAGES_PER_THREAD; update += 1)
  database.persistConversationChanges({
    agentId: busyAgentId,
    threadId: busyThreadId,
    activeTurnId: null,
    changedMessages: [
      message(`message-${update % MESSAGES_PER_THREAD}`, update % MESSAGES_PER_THREAD, `busy ${update}`),
    ],
    eventType: "conversation.snapshot-updated",
  });
database.connection.prepare("UPDATE thread_event_compaction SET compacted_at = ?").run(oldIso);
const busyRecheck = await compact(database);

const activitiesAfter = count(
  database,
  "SELECT COUNT(*) AS n FROM projection_thread_activities WHERE activity_type = 'seed'",
);
const recentActivitiesAfter = count(
  database,
  "SELECT COUNT(*) AS n FROM projection_thread_activities WHERE activity_type = 'seed-recent'",
);
const eventsAfter = count(database, "SELECT COUNT(*) AS n FROM orchestration_events");
const integrity = database.connection.prepare("PRAGMA quick_check").get()?.quick_check;
database.close();

const failures: string[] = [];
if (activitiesAfter !== expectedActivities)
  failures.push(`Expected ${expectedActivities} old activities after the prune, found ${activitiesAfter}.`);
if (recentActivitiesAfter !== threads * recentActivities)
  failures.push(`Expected ${threads * recentActivities} recent activities to stay, found ${recentActivitiesAfter}.`);
if (idleRecheck.result.threads !== 0)
  failures.push(`The recheck compacted ${idleRecheck.result.threads} threads with no new events.`);
if (busyRecheck.result.threads !== 1)
  failures.push(`The recheck compacted ${busyRecheck.result.threads} threads, not the one with new events.`);
if (compaction.result.deleted === 0) failures.push("The compaction deleted no superseded updates.");
const eventsRemoved = eventsBefore + REFOLD_EVENTS + MESSAGES_PER_THREAD - eventsAfter;
const updatesDeleted = compaction.result.deleted + busyRecheck.result.deleted;
if (eventsRemoved !== updatesDeleted)
  failures.push(`The event count fell by ${eventsRemoved}, not by ${updatesDeleted}.`);
if (Object.keys(compaction.result.failedThreads).length > 0) failures.push("The compaction failed a thread.");
if (integrity !== "ok") failures.push(`The integrity check returned ${String(integrity)}.`);

const report = {
  runtime: process.versions.bun ? `bun ${process.versions.bun}` : `node ${process.versions.node}`,
  seed: {
    threads,
    updates,
    activities,
    recentActivities,
    seconds: Math.round(seedSeconds),
    databaseMb: Math.round(databaseBytes / 1e6),
  },
  prune: { batchMs: stats(pruneBatchMs), commitMs: stats(pruneCommitMs), secondPassBatchMs: stats(secondPruneBatchMs) },
  compaction: {
    batchMs: stats(compaction.batchMs),
    commitMs: stats(compactionCommitMs),
    events: compaction.result.events,
    deleted: compaction.result.deleted,
    idleRecheckBatchMs: stats(idleRecheck.batchMs),
    busyRecheckBatchMs: stats(busyRecheck.batchMs),
  },
  eventsBefore,
  eventsAfter,
  expectedActivities,
  activitiesAfter,
  recentActivitiesAfter,
  failures,
};
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(failures.length === 0 ? 0 : 1);
