// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HARNESS_APPLIED_AT, releasedDatabaseCases } from "./migration-harness";
import { migration as mailboxIdempotencyMigration } from "./migrations/0072-mailbox-idempotency";
import type * as Registry from "./migrations/registry";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase, NewerDatabaseError } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
  vi.doUnmock("./migrations/registry");
  vi.resetModules();
});

const PREVIOUS = mailboxIdempotencyMigration.version - 1;
const SOURCES = [8, 17, 18, 39, 40, 41, 66, 67, 70, PREVIOUS];
const IDEMPOTENCY_OBJECTS = [
  "index projection_mailbox_idempotency_created_at",
  "index projection_mailbox_idempotency_message",
  "table projection_mailbox_idempotency",
];

function databaseAt(version: number): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  databases.push(db);
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
  migrateUpTo(db, version);
  return db;
}

function migrateUpTo(db: DatabaseSync, version: number): void {
  db.exec(`CREATE TEMP TRIGGER stop_at_version BEFORE INSERT ON schema_migrations WHEN new.version > ${version}
    BEGIN SELECT RAISE(ABORT, 'fixture stop'); END;`);
  expect(() => migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT })).toThrow(
    `migration to version ${version + 1} failed`,
  );
  db.exec("DROP TRIGGER stop_at_version");
}

function migrateToMailboxIdempotency(db: DatabaseSync): void {
  if (LATEST_SCHEMA_VERSION > mailboxIdempotencyMigration.version) {
    migrateUpTo(db, mailboxIdempotencyMigration.version);
  } else {
    migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT });
  }
}

function seedMailbox(db: DatabaseSync, metadataJson: string): void {
  db.prepare(
    `INSERT INTO projection_mailbox_messages
       (message_id, sender_kind, sender_agent_id, text, reply_to_message_id, created_at, message_json, last_event_sequence)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    "msg-1",
    "user",
    null,
    "hello 界",
    null,
    "2026-01-15T10:00:00.000Z",
    JSON.stringify({
      id: "msg-1",
      sender: { kind: "user" },
      text: "hello 界",
      replyToMessageId: null,
      createdAt: "2026-01-15T10:00:00.000Z",
      attachments: [],
    }),
    1,
  );
  db.prepare(
    `INSERT INTO projection_queue_state (agent_id, paused, metadata_json, last_event_sequence)
     VALUES ('__mailbox__', 0, ?, 1)`,
  ).run(metadataJson);
  db.prepare(
    `INSERT INTO projection_queue_state (agent_id, paused, metadata_json, last_event_sequence)
     VALUES ('agent-paused', 1, '{}', 1)`,
  ).run();
}

type Contents = Record<string, Record<string, SQLOutputValue>[]>;

function contents(db: DatabaseSync, excluded: readonly string[] = []): Contents {
  const skip = new Set(["schema_migrations", ...excluded]);
  const tables = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
       AND name NOT LIKE 'agent_memory_search%' AND name NOT LIKE 'thread_message_search%'
       ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name))
    .filter((name) => !skip.has(name));
  return Object.fromEntries(tables.map((table) => [table, db.prepare(`SELECT * FROM "${table}"`).all()]));
}

function idempotencyObjects(db: DatabaseSync): string[] {
  return db
    .prepare(
      "SELECT type || ' ' || name AS object FROM sqlite_master WHERE name LIKE 'projection_mailbox_idempotency%' ORDER BY 1",
    )
    .all()
    .map((row) => String(row.object));
}

function idempotencyRows(db: DatabaseSync) {
  return db
    .prepare(
      "SELECT idempotency_key, message_id, created_at FROM projection_mailbox_idempotency ORDER BY idempotency_key",
    )
    .all();
}

function expectHealthy(db: DatabaseSync, version = mailboxIdempotencyMigration.version): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({ version });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

describe("mailbox idempotency migration", () => {
  it.each(SOURCES)(
    "migrates __mailbox__ idempotency keys from released schema %i and keeps all other rows",
    (version) => {
      const db = databaseAt(version);
      seedMailbox(
        db,
        JSON.stringify({
          idempotency: { "key-1": "msg-1", "key-orphan": "msg-missing", "key-ignored": 123 },
          extra: "kept",
        }),
      );
      if (version < PREVIOUS) migrateUpTo(db, PREVIOUS);
      const before = contents(db, ["projection_queue_state"]);

      migrateToMailboxIdempotency(db);

      expect(contents(db, ["projection_queue_state", "projection_mailbox_idempotency"])).toEqual(before);
      expect(idempotencyObjects(db)).toEqual(IDEMPOTENCY_OBJECTS);
      expect(idempotencyRows(db)).toEqual([
        { idempotency_key: "key-1", message_id: "msg-1", created_at: "2026-01-15T10:00:00.000Z" },
        { idempotency_key: "key-orphan", message_id: "msg-missing", created_at: HARNESS_APPLIED_AT },
      ]);
      expect(
        db.prepare("SELECT agent_id, paused, metadata_json FROM projection_queue_state ORDER BY agent_id").all(),
      ).toEqual([
        { agent_id: "__mailbox__", paused: 0, metadata_json: '{"extra":"kept"}' },
        { agent_id: "agent-paused", paused: 1, metadata_json: "{}" },
      ]);
      expectHealthy(db);
    },
  );

  it.each([
    ["malformed JSON string", "{not-json", false],
    ["JSON array", "[]", true],
    ["JSON primitive", "42", true],
    ["non-object idempotency field", JSON.stringify({ idempotency: "bad", extra: 1 }), true],
    ["missing idempotency field", JSON.stringify({ extra: "only" }), true],
  ])("handles %s in __mailbox__ metadata_json without failing", (_label, metadataJson, validJson) => {
    const db = databaseAt(PREVIOUS);
    if (!validJson) db.exec("PRAGMA ignore_check_constraints = ON");
    seedMailbox(db, metadataJson);
    if (!validJson) db.exec("PRAGMA ignore_check_constraints = OFF");

    migrateToMailboxIdempotency(db);

    expect(idempotencyObjects(db)).toEqual(IDEMPOTENCY_OBJECTS);
    expect(idempotencyRows(db)).toEqual([]);
    expect(db.prepare("SELECT metadata_json FROM projection_queue_state WHERE agent_id = '__mailbox__'").get()).toEqual(
      { metadata_json: metadataJson },
    );
    expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({
      version: mailboxIdempotencyMigration.version,
    });
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    if (validJson) expectHealthy(db);
  });

  it("rolls back the table, indexes, metadata rewrite, and marker after a late failure, then retries", () => {
    const db = databaseAt(PREVIOUS);
    seedMailbox(db, JSON.stringify({ idempotency: { "key-1": "msg-1" } }));
    const before = contents(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=${mailboxIdempotencyMigration.version}
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);

    expect(() => migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT })).toThrow(
      `migration to version ${mailboxIdempotencyMigration.version} failed`,
    );
    expect(contents(db)).toEqual(before);
    expect(idempotencyObjects(db)).toEqual([]);
    expect(
      db.prepare("SELECT version FROM schema_migrations WHERE version = ?").all(mailboxIdempotencyMigration.version),
    ).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });

    db.exec("DROP TRIGGER fail_marker");
    migrateToMailboxIdempotency(db);
    expect(idempotencyRows(db)).toEqual([
      { idempotency_key: "key-1", message_id: "msg-1", created_at: "2026-01-15T10:00:00.000Z" },
    ]);
    expect(db.prepare("SELECT metadata_json FROM projection_queue_state WHERE agent_id = '__mailbox__'").get()).toEqual(
      { metadata_json: "{}" },
    );
    expectHealthy(db);
  });

  it("rolls back when an index name is taken, then retries", () => {
    const db = databaseAt(PREVIOUS);
    seedMailbox(db, JSON.stringify({ idempotency: { "key-1": "msg-1" } }));
    const before = contents(db);
    db.exec("CREATE TABLE projection_mailbox_idempotency_message (conflict TEXT)");

    expect(() => migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT })).toThrow(
      `migration to version ${mailboxIdempotencyMigration.version} failed`,
    );
    expect(
      db.prepare("SELECT version FROM schema_migrations WHERE version = ?").all(mailboxIdempotencyMigration.version),
    ).toEqual([]);
    expect(idempotencyObjects(db)).toEqual(["table projection_mailbox_idempotency_message"]);

    db.exec("DROP TABLE projection_mailbox_idempotency_message");
    expect(contents(db)).toEqual(before);
    migrateToMailboxIdempotency(db);
    expect(idempotencyRows(db)).toEqual([
      { idempotency_key: "key-1", message_id: "msg-1", created_at: "2026-01-15T10:00:00.000Z" },
    ]);
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before modifying the database", () => {
    const db = databaseAt(PREVIOUS);
    seedMailbox(db, JSON.stringify({ idempotency: { "key-1": "msg-1" } }));
    const before = contents(db);

    db.prepare("INSERT INTO schema_migrations VALUES(?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow(NewerDatabaseError);
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);

    db.exec("DELETE FROM schema_migrations WHERE version = 20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(contents(db)).toEqual(before);
    expect(idempotencyObjects(db)).toEqual([]);
  });

  it("makes a release before version 72 refuse the upgraded database and keep its rows", async () => {
    const olderNewest = Math.max(
      ...releasedDatabaseCases()
        .filter((release) => !release.migrations.includes(mailboxIdempotencyMigration.version))
        .flatMap((release) => release.migrations),
    );
    expect(mailboxIdempotencyMigration.version).toBeGreaterThan(olderNewest);

    const db = databaseAt(PREVIOUS);
    seedMailbox(db, JSON.stringify({ idempotency: { "key-1": "msg-1" } }));
    migrateOpenBotDatabase(db, { appliedAt: HARNESS_APPLIED_AT });
    const after = contents(db);
    const rows = idempotencyRows(db);

    vi.resetModules();
    vi.doMock("./migrations/registry", async (importOriginal) => {
      const registry = await importOriginal<typeof Registry>();
      return { ...registry, MIGRATIONS: registry.MIGRATIONS.filter((entry) => entry.version <= olderNewest) };
    });
    const older = await import("./openbot-database-schema");
    expect(older.LATEST_SCHEMA_VERSION).toBe(olderNewest);
    expect(() => older.migrateOpenBotDatabase(db)).toThrow(older.NewerDatabaseError);
    expect(contents(db)).toEqual(after);
    expect(idempotencyRows(db)).toEqual(rows);
  });
});
