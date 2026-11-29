// @vitest-environment node

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import { afterEach, describe, expect, it } from "vitest";
import { MailboxStore } from "./mailbox-store";
import { buildDatabaseAtVersion, HARNESS_APPLIED_AT, openHarnessDatabase, query } from "./migration-harness";
import { OpenBotDatabase } from "./openbot-database";
import { migrateOpenBotDatabase } from "./openbot-database-schema";

describe("Mailbox idempotency table, retention, and rollback", () => {
  const dirs: string[] = [];

  afterEach(() => {
    while (dirs.length > 0) {
      const dir = dirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  it("migrates legacy projection_queue_state idempotency JSON into projection_mailbox_idempotency", () => {
    const db = openHarnessDatabase();
    try {
      buildDatabaseAtVersion(db, 71);
      db.prepare(
        `INSERT INTO projection_mailbox_messages
           (message_id, sender_kind, sender_agent_id, text, reply_to_message_id, created_at, message_json, last_event_sequence)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        "msg-1",
        "user",
        null,
        "hello",
        null,
        "2026-01-15T10:00:00.000Z",
        JSON.stringify({
          id: "msg-1",
          sender: { kind: "user" },
          text: "hello",
          replyToMessageId: null,
          createdAt: "2026-01-15T10:00:00.000Z",
          attachments: [],
        }),
        1,
      );
      db.prepare(
        `INSERT INTO projection_queue_state (agent_id, paused, metadata_json, last_event_sequence)
         VALUES ('__mailbox__', 0, ?, 1)`,
      ).run(JSON.stringify({ idempotency: { "key-1": "msg-1", "key-orphan": "msg-missing" } }));

      migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT });

      expect(
        query(
          db,
          "SELECT idempotency_key, message_id, created_at FROM projection_mailbox_idempotency ORDER BY idempotency_key",
        ),
      ).toEqual([
        { idempotency_key: "key-1", message_id: "msg-1", created_at: "2026-01-15T10:00:00.000Z" },
        { idempotency_key: "key-orphan", message_id: "msg-missing", created_at: HARNESS_APPLIED_AT },
      ]);
      expect(query(db, "SELECT metadata_json FROM projection_queue_state WHERE agent_id = '__mailbox__'")).toEqual([
        { metadata_json: "{}" },
      ]);
    } finally {
      db.close();
    }
  });

  it("writes incremental idempotency rows without rewriting projection_queue_state metadata, prunes old history, and rolls back failed writes", async () => {
    const dir = mkdtempSync(join(tmpdir(), "openbot-mailbox-idempotency-"));
    dirs.push(dir);
    const database = new OpenBotDatabase(join(dir, "openbot.db"));
    const mailbox = new MailboxStore(join(dir, "user-data"), join(dir, "shared"), database);

    try {
      await Effect.runPromise(mailbox.initialize());
      const receipt = await Effect.runPromise(
        mailbox.enqueue({
          sender: { kind: "user" },
          recipientAgentIds: ["agent-1"],
          text: "first message",
          idempotencyKey: "user-send:1",
        }),
      );
      const deliveryId = receipt.deliveries[0]?.id;
      expect(deliveryId).toBeTruthy();
      if (!deliveryId) throw new Error("Missing delivery id.");

      expect(database.lookupMailboxIdempotency("user-send:1")).toBe(receipt.messageId);
      expect(
        query(database.connection, "SELECT metadata_json FROM projection_queue_state WHERE agent_id = '__mailbox__'"),
      ).toEqual([{ metadata_json: "{}" }]);

      const originalApply = database.applyMailboxChanges.bind(database);
      database.applyMailboxChanges = () => {
        throw new Error("simulated sqlite write failure");
      };
      const failed = await Effect.runPromise(Effect.result(mailbox.markStarting(deliveryId)));
      expect(failed._tag).toBe("Failure");
      database.applyMailboxChanges = originalApply;

      const snapshotAfterFailure = mailbox.listQueue("agent-1");
      expect(snapshotAfterFailure.deliveries[0]?.status).toBe("queued");
      expect(snapshotAfterFailure.deliveries[0]?.turnId).toBeNull();

      await Effect.runPromise(mailbox.markStarting(deliveryId));
      await Effect.runPromise(mailbox.markRunning(deliveryId, "turn-1"));
      await Effect.runPromise(mailbox.markTerminal(deliveryId, "completed"));

      const oldTimestamp = "2020-01-01T00:00:00.000Z";
      database.connection
        .prepare("UPDATE projection_deliveries SET created_at = ? WHERE delivery_id = ?")
        .run(oldTimestamp, deliveryId);
      database.connection
        .prepare("UPDATE projection_mailbox_messages SET created_at = ? WHERE message_id = ?")
        .run(oldTimestamp, receipt.messageId);
      database.connection
        .prepare("UPDATE projection_mailbox_idempotency SET created_at = ? WHERE idempotency_key = ?")
        .run(oldTimestamp, "user-send:1");

      const activeReceipt = await Effect.runPromise(
        mailbox.enqueue({
          sender: { kind: "user" },
          recipientAgentIds: ["agent-1"],
          text: "active message",
          idempotencyKey: "user-send:2",
        }),
      );

      const pruned = mailbox.pruneRetainedHistory({
        nowMs: Date.parse("2026-11-29T00:00:00.000Z"),
        retentionMs: 30 * 24 * 60 * 60_000,
        maxTerminalPerAgent: 0,
      });
      expect(pruned.deliveriesRemoved).toBe(1);
      expect(pruned.messagesRemoved).toBe(1);
      expect(pruned.idempotencyRemoved).toBe(1);

      expect(database.lookupMailboxIdempotency("user-send:1")).toBeNull();
      expect(database.lookupMailboxIdempotency("user-send:2")).toBe(activeReceipt.messageId);
      expect(mailbox.listQueue("agent-1").deliveries.map((d) => d.messageId)).toEqual([activeReceipt.messageId]);
    } finally {
      database.close();
    }
  });
});
