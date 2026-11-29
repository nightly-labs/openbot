// @vitest-environment node

import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConversationReadStore } from "./conversation-read-store";
import { buildDatabaseAtVersion, HARNESS_APPLIED_AT, openHarnessDatabase, query } from "./migration-harness";
import { OpenBotDatabase } from "./openbot-database";
import { migrateOpenBotDatabase } from "./openbot-database-schema";
import { endProcessGroupOnExit, isProcessGroupLeader, PROVIDER_PROCESS_GROUP } from "./provider-process-group";
import { endProcessTree } from "./windows-process-tree";

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

describe("SQLite indexes, FTS5 search, retention pruning, chunked deletes, and process groups", () => {
  const dirs: string[] = [];

  afterEach(() => {
    while (dirs.length > 0) {
      const dir = dirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  it("creates missing indexes and FTS5 search index in migration 73 and searches existing and new messages", async () => {
    const db = openHarnessDatabase();
    try {
      buildDatabaseAtVersion(db, 72);
      db.prepare(
        `INSERT INTO projection_threads (thread_id, agent_id, title, active_turn_id, created_at, updated_at, last_event_sequence)
         VALUES ('thread-1', 'agent-1', 'Main', NULL, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', 1)`,
      ).run();
      db.prepare(
        `INSERT INTO projection_thread_messages
           (thread_id, message_id, turn_id, author, status, item_type, created_at, ordinal, message_json, last_event_sequence)
         VALUES ('thread-1', 'msg-1', 'turn-1', 'assistant', 'completed', NULL, '2026-01-01T00:00:01.000Z', 1, ?, 1)`,
      ).run(
        JSON.stringify({
          id: "msg-1",
          turnId: "turn-1",
          author: "assistant",
          text: "Quantum entanglement explained clearly",
          createdAt: "2026-01-01T00:00:01.000Z",
          status: "completed",
        }),
      );

      migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT });

      const indexNames = query(db, "SELECT name FROM sqlite_master WHERE type = 'index'").map((row) => row.name);
      expect(indexNames).toEqual(
        expect.arrayContaining([
          "projection_turns_thread",
          "projection_turns_provider_session",
          "projection_turns_running",
          "projection_deliveries_message",
          "projection_deliveries_recipient",
          "projection_thread_summaries_thread",
        ]),
      );

      const ftsBeforeBackfill = query(db, "SELECT rowid FROM thread_message_search WHERE text MATCH ?", '"entangle"');
      expect(ftsBeforeBackfill).toHaveLength(0);
    } finally {
      db.close();
    }

    const dir = mkdtempSync(join(tmpdir(), "openbot-fts-search-"));
    dirs.push(dir);
    const database = new OpenBotDatabase(dir);
    try {
      await Effect.runPromise(database.initialize());
      database.replaceAgents(
        "save-agents-1",
        [
          {
            id: "agent-1",
            name: "Alpha",
            title: "",
            description: "",
            notifications: true,
            provider: "codex",
            model: "gpt-5.5",
            reasoningEffort: "medium",
            threadId: "thread-1",
            workspacePath: dir,
            preview: "",
            updatedAt: "2026-01-01T00:00:00.000Z",
            avatarSeed: "seed",
            avatarHue: 100,
            avatarUrl: null,
          },
        ],
        "agents.updated",
      );
      database.persistConversationChanges({
        agentId: "agent-1",
        threadId: "thread-1",
        activeTurnId: null,
        changedMessages: [
          {
            id: "m1",
            author: "assistant",
            text: "Deploying PostgreSQL cluster safely",
            createdAt: "2026-01-01T00:00:02.000Z",
            status: "completed",
          },
          {
            id: "m2",
            author: "user",
            text: "ok",
            createdAt: "2026-01-01T00:00:03.000Z",
            status: "completed",
          },
        ],
        removedMessageIds: [],
        eventType: "conversation.snapshot-updated",
      });

      database.connection.exec("DELETE FROM thread_message_search; DELETE FROM thread_message_search_map;");
      expect(database.searchConversationMessages("postgresql cluster").total).toBe(1);
      expect(database.backfillMessageSearchBatch(1)).toBe(1);
      expect(database.backfillMessageSearchBatch(1)).toBe(1);
      expect(database.backfillMessageSearchBatch(10)).toBe(0);
      expect(
        query(database.connection, "SELECT rowid FROM thread_message_search WHERE text MATCH ?", '"postgresql"'),
      ).toHaveLength(1);

      const found = database.searchConversationMessages("postgresql cluster");
      expect(found.total).toBe(1);
      expect(found.results[0]?.message.id).toBe("m1");

      database.connection.exec("VACUUM");
      const foundAfterVacuum = database.searchConversationMessages("postgresql cluster");
      expect(foundAfterVacuum.total).toBe(1);
      expect(foundAfterVacuum.results[0]?.message.id).toBe("m1");

      database.connection
        .prepare(
          `INSERT OR REPLACE INTO projection_thread_messages
             (thread_id, message_id, turn_id, author, status, item_type, created_at, ordinal, message_json, last_event_sequence)
           VALUES ('thread-1', 'm1', NULL, 'assistant', 'completed', NULL, '2026-01-01T00:00:02.000Z', 0, ?, 2)`,
        )
        .run(
          JSON.stringify({
            id: "m1",
            author: "assistant",
            text: "Replaced with Redis sentinel cluster",
            createdAt: "2026-01-01T00:00:02.000Z",
            status: "completed",
          }),
        );
      expect(database.searchConversationMessages("postgresql cluster").total).toBe(0);
      expect(database.searchConversationMessages("redis sentinel").total).toBe(1);

      const shortFound = database.searchConversationMessages("ok");
      expect(shortFound.total).toBe(1);
      expect(shortFound.results[0]?.message.id).toBe("m2");
    } finally {
      database.close();
    }
  });

  it("supersedes repeated read-cursor and usage orchestration events, chunks hardDeleteAgent, and prunes old retention rows", async () => {
    const dir = mkdtempSync(join(tmpdir(), "openbot-retention-"));
    dirs.push(dir);
    const database = new OpenBotDatabase(join(dir, "openbot.db"));
    try {
      await Effect.runPromise(database.initialize());
      const keepAgent = {
        id: "agent-keep",
        name: "KeepMe",
        title: "",
        description: "",
        notifications: true,
        provider: "codex" as const,
        model: "gpt-5.5",
        reasoningEffort: "medium" as const,
        threadId: "thread-keep",
        workspacePath: dir,
        preview: "",
        updatedAt: "2026-01-01T00:00:00.000Z",
        avatarSeed: "s2",
        avatarHue: 150 as const,
        avatarUrl: null,
      };
      database.replaceAgents(
        "agents-init",
        [
          {
            id: "agent-del",
            name: "DeleteMe",
            title: "",
            description: "",
            notifications: true,
            provider: "codex",
            model: "gpt-5.5",
            reasoningEffort: "medium",
            threadId: "thread-del",
            workspacePath: dir,
            preview: "",
            updatedAt: "2026-01-01T00:00:00.000Z",
            avatarSeed: "s1",
            avatarHue: 100,
            avatarUrl: null,
          },
          keepAgent,
        ],
        "agents.updated",
      );

      const keepMessages = [
        {
          id: "k1",
          author: "assistant" as const,
          text: "one",
          createdAt: "2026-01-01T00:00:01.000Z",
          status: "completed" as const,
        },
        {
          id: "k2",
          author: "assistant" as const,
          text: "two",
          createdAt: "2026-01-01T00:00:02.000Z",
          status: "completed" as const,
        },
        {
          id: "k3",
          author: "assistant" as const,
          text: "three",
          createdAt: "2026-01-01T00:00:03.000Z",
          status: "completed" as const,
        },
      ];
      database.persistConversationChanges({
        agentId: "agent-keep",
        threadId: "thread-keep",
        activeTurnId: null,
        changedMessages: keepMessages,
        removedMessageIds: [],
        eventType: "conversation.snapshot-updated",
      });
      const reads = new ConversationReadStore(database);
      reads.markRead(
        "member-1",
        {
          agentId: "agent-keep",
          threadId: "thread-keep",
          activeTurnId: null,
          messages: keepMessages,
          revision: 1,
        },
        "k1",
      );
      reads.markRead(
        "member-1",
        {
          agentId: "agent-keep",
          threadId: "thread-keep",
          activeTurnId: null,
          messages: keepMessages,
          revision: 2,
        },
        "k3",
      );
      expect(
        query(
          database.connection,
          "SELECT COUNT(*) AS n FROM orchestration_events WHERE aggregate_type = 'thread-read'",
        ),
      ).toEqual([{ n: 1 }]);

      for (let i = 1; i <= 5; i += 1) {
        database.usage.record({
          agentId: "agent-keep",
          sessionId: "sess-1",
          turnId: `turn-${i}`,
          provider: "codex",
          model: "gpt-5.5",
          counterId: "c1",
          tokens: { uncachedInput: i * 100, cachedInput: 0, cacheCreation: 0, output: i * 50 },
          baseline: false,
        });
      }
      database.usage.record({
        agentId: "agent-keep",
        sessionId: "sess-1",
        turnId: "turn-1",
        provider: "codex",
        model: "gpt-5.5",
        counterId: "c1",
        tokens: { uncachedInput: 100, cachedInput: 0, cacheCreation: 0, output: 50 },
        baseline: false,
      });
      expect(
        query(
          database.connection,
          "SELECT COUNT(*) AS n FROM orchestration_events WHERE aggregate_type = 'agent-usage'",
        ),
      ).toEqual([{ n: 1 }]);

      const insertMem = database.connection.prepare(
        `INSERT INTO projection_agent_memories (memory_id, agent_id, origin, text, normalized_text, created_at, updated_at, last_event_sequence)
         VALUES (?, 'agent-del', 'manual', ?, ?, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', 1)`,
      );
      for (let i = 0; i < 1_100; i += 1) insertMem.run(`mem-${i}`, `m-${i}`, `m-${i}`);
      database.dispatch(
        "agent-threads-order-del",
        [{ aggregateType: "agent-threads", aggregateId: "agent-del", eventType: "agent-threads.ordered", payload: {} }],
        () => null,
      );
      database.dispatch(
        "legacy-bot-del",
        [{ aggregateType: "legacy-bot", aggregateId: "agent-del", eventType: "legacy.event", payload: {} }],
        () => null,
      );
      database.hardDeleteAgent("hard-delete-1", "agent-del", "thread-del", [keepAgent]);
      expect(query(database.connection, "SELECT agent_id FROM projection_agents")).toEqual([
        { agent_id: "agent-keep" },
      ]);
      expect(
        query(database.connection, "SELECT COUNT(*) AS n FROM orchestration_events WHERE aggregate_id = 'agent-del'"),
      ).toEqual([{ n: 0 }]);

      const oldIso = "2020-01-01T00:00:00.000Z";
      const freshIso = "2026-11-28T00:00:00.000Z";
      database.connection
        .prepare(
          `INSERT INTO projection_thread_activities (activity_id, thread_id, turn_id, activity_type, payload_json, created_at, last_event_sequence)
           VALUES ('act-old', 'thread-keep', NULL, 'test', '{}', ?, 1),
                  ('act-new', 'thread-keep', NULL, 'test', '{}', ?, 2)`,
        )
        .run(oldIso, freshIso);
      const insertTombstone = database.connection.prepare(
        `INSERT INTO sync_message_changes (scope, owner_id, message_id, deleted)
         VALUES ('thread', 'thread-keep', ?, 1)`,
      );
      for (let i = 1; i <= 1_005; i += 1) insertTombstone.run(`del-${i}`);

      const pruned = database.pruneRetention({
        nowMs: Date.parse("2026-11-29T00:00:00.000Z"),
        retentionMs: 30 * 24 * 60 * 60_000,
        maxActivitiesPerThread: 1,
        maxSyncTombstonesPerOwner: 1,
      });
      expect(pruned.threadActivitiesRemoved).toBe(1);
      expect(pruned.syncTombstonesRemoved).toBe(4);
    } finally {
      database.close();
    }
  });

  it("terminates process group grandchildren via endProcessTree on POSIX", async () => {
    if (!PROVIDER_PROCESS_GROUP) return;
    const dir = mkdtempSync(join(tmpdir(), "openbot-proc-group-"));
    dirs.push(dir);
    const pidFile = join(dir, "grandchild.pid");
    const child = spawn(
      process.execPath,
      [
        "-e",
        `const { spawn } = require("node:child_process");
         const fs = require("node:fs");
         const gc = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
         fs.writeFileSync(${JSON.stringify(pidFile)}, String(gc.pid));
         setInterval(() => {}, 1000);`,
      ],
      { detached: true, stdio: "ignore" },
    );
    endProcessGroupOnExit(child);
    expect(isProcessGroupLeader(child)).toBe(true);

    let grandchildPid = 0;
    await vi.waitFor(
      () => {
        const raw = readFileSync(pidFile, "utf8").trim();
        grandchildPid = Number(raw);
        expect(grandchildPid).toBeGreaterThan(0);
      },
      { timeout: 5_000, interval: 20 },
    );
    expect(isPidAlive(grandchildPid)).toBe(true);

    await Effect.runPromise(endProcessTree(child));

    await vi.waitFor(
      () => {
        expect(isPidAlive(grandchildPid)).toBe(false);
      },
      { timeout: 3_000, interval: 20 },
    );
  });
});
