import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Worker } from "node:worker_threads";
import type { ConversationMessage } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { AgentMemoryStore } from "../src/backend/agent-memory-store";
import { AgentRoutineStore } from "../src/backend/agent-routine-store";
import { AgentStore } from "../src/backend/agent-store";
import { checkDatabaseIntegrityInWorker } from "../src/backend/database/database-check-worker";
import { withTransaction } from "../src/backend/database/sqlite-transaction";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { openHarnessDatabase, seedEveryTable } from "../src/backend/migration-harness";
import { BASELINE_V8_SCHEMA_SQL } from "../src/backend/migrations/0008-baseline";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { migrateOpenBotDatabase } from "../src/backend/openbot-database-schema";
import { automation } from "./sqlite-automation";
import { communications } from "./sqlite-communications";
import { conversations, message } from "./sqlite-conversations";
import { distribution, installSqliteProfile } from "./sqlite-profile";
import { settings } from "./sqlite-settings";

const out = resolve(".openbot-build/sqlite");
mkdirSync(out, { recursive: true });
const run = mkdtempSync(join(out, "run-"));
const benchmark = process.argv.includes("--benchmark");
const profile = benchmark ? null : installSqliteProfile();
if (profile) process.env.OPENBOT_SQLITE_PROFILE_ROOT = run;
const actions = new Map<string, ReturnType<typeof distribution>>();

function measure(name: string, operation: (index: number) => void) {
  profile?.phase(name);
  const values: number[] = [];
  for (let i = 0; i < (benchmark ? 36 : 2); i++) {
    const start = performance.now();
    operation(i);
    if (i >= (benchmark ? 5 : 1)) values.push(performance.now() - start);
  }
  actions.set(name, distribution(values));
}

async function scale(_root: string, database: OpenBotDatabase, store: AgentStore) {
  const agent = await runCauseEffect(
    store.createAgent({ name: "Scale", description: "Scale", avatarSeed: "scale", avatarHue: null }),
  );
  const agentId = agent.id;
  const threadId = store.ensureThreadIdNow(agentId);
  const db = database.connection;
  const memories = new AgentMemoryStore(database);
  const routines = new AgentRoutineStore(database);
  const size = 4096;
  const messages = Array.from({ length: size }, (_, i) => message(i));
  database.persistConversation(
    { agentId, threadId, activeTurnId: null, revision: 0, messages },
    "conversation.snapshot-updated",
  );
  const rows = Array.from({ length: 256 }, (_, i) => memories.createManual(agentId, `Project number ${i}`));
  const memoryId = rows[120]?.id;
  assert(memoryId);
  const addRoutine = db.prepare(`INSERT INTO projection_agent_routines
 (routine_id,agent_id,name,instruction,active,timezone,created_at,updated_at,last_event_sequence)
 VALUES (?,?,'Schedule','Check',1,'UTC',?,?,0)`);
  const addTrigger = db.prepare(`INSERT INTO projection_routine_triggers
 (trigger_id,routine_id,schedule_json,next_run_at,created_at,updated_at,last_event_sequence)
 VALUES (?,?,'{}',?,?,?,0)`);
  const at = (i: number) => new Date(Date.UTC(2026, 11, 1) + i * 60000).toISOString();
  withTransaction(db, () => {
    for (let i = 0; i < 2048; i++) {
      const id = `routine${i}`;
      addRoutine.run(id, `owner${i % 64}`, at(0), at(0));
      addTrigger.run(`trigger${i}`, id, at(i), at(0), at(0));
    }
  });
  assert.equal(routines.nextDueAt(new Set(Array.from({ length: 64 }, (_, i) => `owner${i}`))), null);
  db.prepare("UPDATE projection_routine_triggers SET next_run_at=? WHERE trigger_id=?").run(at(0), "trigger1");
  assert.equal(routines.nextDueAt(new Set(["owner0"])), at(0));
  db.prepare("UPDATE projection_routine_triggers SET next_run_at=? WHERE trigger_id=?").run(at(1), "trigger1");
  const excluded = new Set(["owner0", "owner1"]);
  const firstDue = at(0);
  const thirdDue = at(2);
  measure("Next routine", () => assert.equal(routines.nextDueAt(), firstDue));
  measure("Next routine with exclusions", () => assert.equal(routines.nextDueAt(excluded), thirdDue));
  measure("Read one memory selection", () =>
    assert.equal(memories.getSelection(agentId, memoryId)?.memoryId, memoryId),
  );
  measure("Read memory page", () => assert.equal(memories.listPage(agentId).memories.length, 25));
  measure("Search memories", () => assert.equal(memories.search(agentId, "project", 10).memories.length, 10));
  measure("Read latest chat page", () =>
    assert.equal(database.readLatestConversation(agentId, threadId, 20).messages.length, 20),
  );
  measure("Read agent history", () =>
    assert.equal(database.readAgentHistory(agentId, threadId, { limit: 10 }).messages[0]?.message.id, "m4095"),
  );
  measure("Read one history message", () =>
    assert.equal(
      database.readAgentHistory(agentId, threadId, { messageId: "m100", limit: 1 }).messages[0]?.message.id,
      "m100",
    ),
  );
  measure("Read history before a message", () =>
    assert.equal(
      database.readAgentHistory(agentId, threadId, { before: "m102", limit: 10 }).messages[0]?.message.id,
      "m101",
    ),
  );
  measure("Read history after a write", (i) => {
    database.persistConversationChanges({
      agentId,
      threadId,
      activeTurnId: null,
      eventType: "conversation.snapshot-updated",
      changedMessages: [{ ...message(11), text: `Edited ${i}` }],
    });
    assert.equal(database.readAgentHistory(agentId, threadId, { limit: 10 }).messages[0]?.message.id, "m4095");
  });
  measure("Read sent count", () => assert.equal(database.readSentMessageStats().sentCount, size / 2));
  measure("Recover pending messages", () =>
    assert.equal(database.readConversationRecoveryMessages(agentId, threadId, null).length, 0),
  );
  const input = { agentId, threadId, activeTurnId: null, eventType: "conversation.snapshot-updated" };
  measure("Append chat message", (i) => {
    database.appendConversationMessage({ ...input, message: message(size + i) });
  });
  measure("Update chat message", (i) => {
    database.persistConversationChanges({ ...input, changedMessages: [{ ...message(12), text: `Change ${i}` }] });
  });
  measure("Stream reply", (i) => {
    database.persistStreamingMessage({
      snapshot: {
        agentId,
        threadId,
        activeTurnId: "turn6",
        revision: 0,
        messages: [{ ...message(13), text: `Reply ${i}`, status: "streaming" }],
      },
      messageId: "m13",
      eventType: "conversation.message-streamed",
    });
  });
  measure("Import provider message", (i) => {
    database.upsertProviderHistoryMessage({ agentId, threadId, message: message(5000 + i) });
  });
  measure("Edit memory", (i) => {
    memories.updateManual(agentId, memoryId, `New project ${i}`);
  });
  profile?.phase("cleared history");
  const addDeleted = db.prepare(
    "INSERT INTO projection_deleted_thread_messages(thread_id,message_id,deleted_at) VALUES (?,?,?)",
  );
  let previous = 0;
  for (const count of [4096, 50000]) {
    const deletedAt = at(0);
    withTransaction(db, () => {
      for (let index = previous; index < count; index++) addDeleted.run(threadId, `deleted-${index}`, deletedAt);
    });
    previous = count;
    measure(`Update after ${count} deletions`, (i) => {
      database.persistConversationChanges({ ...input, changedMessages: [{ ...message(14), text: `Edited ${i}` }] });
    });
    assert.equal(
      database.readConversationMessages(agentId, threadId, ["m14"])[0]?.text,
      benchmark ? "Edited 35" : "Edited 1",
    );
    const deleted = { ...message(16), id: "deleted-1" };
    database.persistConversationChanges({ ...input, changedMessages: [deleted] });
    database.persistConversationChanges({ ...input, changedMessages: [deleted, message(16)] });
    assert.deepEqual(database.readConversationMessages(agentId, threadId, [deleted.id]), []);
    profile?.phase("cleared history");
  }
  if (!benchmark) database.pruneRetention();
  assert.equal(
    database.readConversationMessages(agentId, threadId, ["m13"])[0]?.text,
    benchmark ? "Reply 35" : "Reply 1",
  );
}

async function readers(database: OpenBotDatabase) {
  const databasePath = database.path;
  const plan = database.prepareMessageSearch("report");
  assert(plan);
  const search = new Worker(new URL("../src/backend/database/conversation-search-worker.ts", import.meta.url), {
    workerData: { databasePath, cancelFlag: new SharedArrayBuffer(4) },
  });
  const exit = once(search, "exit");
  const [ready] = await once(search, "message");
  assert.equal(ready.kind, "ready");
  search.postMessage({ kind: "search", id: 1, plan });
  const [result] = await once(search, "message");
  search.postMessage({ kind: "close" });
  await exit;
  assert.equal(result.kind, "page");
  const usage = new Worker(new URL("../src/backend/database/usage-report-worker.ts", import.meta.url), {
    workerData: { databasePath, messages: true },
  });
  const done = once(usage, "exit");
  const [stats] = await once(usage, "message");
  await done;
  assert(stats);
  assert.deepEqual(await Effect.runPromise(checkDatabaseIntegrityInWorker(databasePath)), ["ok"]);
}

async function maintenance() {
  profile?.phase("upgrade");
  const root = join(run, "upgrade");
  mkdirSync(root);
  const previous = openHarnessDatabase(join(root, "openbot.db"));
  try {
    previous.exec(
      BASELINE_V8_SCHEMA_SQL.replace(", 'grok'", "")
        .replace(/ {4}actor_kind TEXT[^\n]+\n {4}actor_bot_id TEXT[^\n]+\n/u, "")
        .replace(", actor_kind, actor_bot_id", ""),
    );
    const event = previous.prepare(`INSERT INTO orchestration_events
    (event_id,command_id,aggregate_type,aggregate_id,event_type,occurred_at,payload_json)
    VALUES (?,?,?,?,?,?,?)`);
    const date = message(0).createdAt;
    for (const id of ["old", "new"]) {
      event.run(
        id,
        id,
        "thread",
        "legacy",
        "conversation.snapshot-updated",
        date,
        JSON.stringify({ snapshot: { messages: [message(0)] } }),
      );
      event.run(`mail-${id}`, `mail-${id}`, "mailbox", "mailbox", "mailbox.updated", date, "{}");
    }
    migrateOpenBotDatabase(previous, { throughVersion: 8 });
    seedEveryTable(previous);
    const id = "bot-11111111-2222-4333-8444-555555555555";
    previous
      .prepare("INSERT INTO projection_agents VALUES (?,NULL,'model',?,0,?,1)")
      .run(id, date, JSON.stringify({ id, workspacePath: `/test/OpenBot/Bots/${id}` }));
    migrateOpenBotDatabase(previous, { throughVersion: 20 });
    previous
      .prepare(`INSERT INTO projection_mcp_servers VALUES
    ('saved','computer_use','stdio',1,'fixture','[]','[]','[]','','','[]',0,?,?)`)
      .run(date, date);
  } finally {
    previous.close();
  }
  const upgraded = new OpenBotDatabase(root);
  await runCauseEffect(upgraded.initialize());
  try {
    assert.equal(
      upgraded.connection.prepare("SELECT name FROM projection_mcp_servers WHERE mcp_server_id='saved'").get()?.name,
      "computer_use_saved",
    );
    assert(
      upgraded.connection
        .prepare("SELECT 1 FROM projection_agents WHERE agent_id=?")
        .get("agent-11111111-2222-4333-8444-555555555555"),
    );
    assert.deepEqual(upgraded.connection.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    upgraded.close();
  }
  profile?.phase("reserve");
  const empty = new OpenBotDatabase(join(run, "empty"));
  await runCauseEffect(empty.initialize());
  try {
    assert.equal(empty.commandResult("missing"), undefined);
    assert(empty.reserveConversationRevision() > 0);
  } finally {
    empty.close();
  }
}

let sqliteVersion: unknown;
const sizes: Record<string, number> = {};
async function exercise(
  name: string,
  work: (root: string, database: OpenBotDatabase, store: AgentStore) => Promise<void>,
) {
  const root = join(run, name);
  const database = new OpenBotDatabase(root);
  const store = new AgentStore(root, join(root, "home"), database);
  profile?.phase("initialize");
  try {
    await runCauseEffect(store.initialize());
    profile?.phase(name);
    await work(root, database, store);
    if (name === "scale" && profile) await readers(database);
    profile?.phase("verify");
    sqliteVersion ??= database.connection.prepare("SELECT sqlite_version() AS version").get()?.version;
    assert.equal(database.connection.prepare("PRAGMA integrity_check").get()?.integrity_check, "ok");
    assert.deepEqual(database.connection.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    database.close();
  }
  sizes[name] = statSync(database.path).size;
}

await exercise("scale", scale);
if (!benchmark) await maintenance();
if (!benchmark)
  await exercise("first-stream", async (_root, database, store) => {
    const agent = await runCauseEffect(
      store.createAgent({ name: "First", description: "First", avatarHue: null, avatarSeed: "first" }),
    );
    const threadId = store.ensureThreadIdNow(agent.id);
    database.appendConversationMessage({
      agentId: agent.id,
      threadId,
      activeTurnId: null,
      message: message(0),
      eventType: "turn.started",
    });
    database.upsertProviderHistoryMessage({ agentId: agent.id, threadId, message: message(8) });
    const reply = { ...message(1), status: "streaming" as const };
    database.persistStreamingMessage({
      snapshot: { agentId: agent.id, threadId, activeTurnId: "turn0", revision: 0, messages: [reply] },
      messageId: reply.id,
      eventType: "conversation.message-streamed",
    });
    assert.equal(database.supportedConversationCursor(threadId, reply.id), reply.id);
    const pending: ConversationMessage[] = [
      { ...message(2), questionPrompt: { requestId: 1, questions: [], resolution: null } },
      {
        ...message(3),
        nearPayment: {
          domain: "example.invalid",
          amount: "1",
          symbol: "TEST",
          reason: "Fixture",
          state: "sending",
          automatic: false,
          transactionHash: null,
          detail: null,
        },
      },
      {
        ...message(4),
        itemType: "subagents",
        subagents: [
          {
            id: "task",
            title: "Task",
            agentType: null,
            prompt: null,
            status: "running",
            startedAt: reply.createdAt,
            endedAt: null,
            steps: [],
            error: null,
          },
        ],
      },
      { ...message(5), text: '"nearPayment"' },
    ];
    database.persistConversationChanges({
      agentId: agent.id,
      threadId,
      activeTurnId: "turn0",
      changedMessages: pending,
      eventType: "conversation.snapshot-updated",
    });
    assert.deepEqual(
      database.readConversationRecoveryMessages(agent.id, threadId, "turn0").map((row) => row.id),
      ["m1", "m2", "m3", "m4"],
    );
    assert.deepEqual(database.readConversationRecoveryMessages("other", threadId, "turn0"), []);
  });
if (!benchmark) await exercise("settings", settings);
if (!benchmark) await exercise("automation", automation);
if (!benchmark) await exercise("communications", communications);
if (!benchmark) await exercise("conversations", conversations);
const statements = profile?.report();
if (statements) {
  for (const path of readdirSync(run).filter((name) => name.startsWith("worker-")))
    statements.push(...JSON.parse(readFileSync(join(run, path), "utf8")));
}
const report = {
  runtime: process.version,
  sqlite: sqliteVersion,
  sizes,
  actions: Object.fromEntries(actions),
  statements,
};
writeFileSync(join(run, "report.json"), JSON.stringify(report, null, 2));
process.stdout.write(`${join(run, "report.json")}\n`);
if (statements) {
  const application = statements.filter(
    (entry) => entry.source !== "fixture" && !entry.source.includes("migration-harness"),
  );
  const executed = new Set(application.filter((entry) => entry.method !== "prepare").map((entry) => entry.id));
  const unused = application.filter((entry) => !executed.has(entry.id)).map((entry) => entry.source);
  assert.deepEqual(unused, [], "Some prepared SQL templates did not run");
}
