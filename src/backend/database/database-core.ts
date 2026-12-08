import { randomUUID } from "node:crypto";
import { appendFileSync, existsSync } from "node:fs";
import { chmod, copyFile, mkdir, readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import { Effect, Result } from "effect";
import {
  applyOpenBotMigrations,
  assertQuickCheck,
  assertQuickCheckResult,
  openBotDatabaseHasSchema,
  openBotDatabaseNeedsMigration,
} from "../openbot-database-schema";
import { storedIO, storedSync } from "../stored-state-effects";
import { databaseRow, databaseRows, errorCode, requiredNumberColumn, requiredStringColumn } from "./database-rows";
import { observeCommits, withTransaction } from "./sqlite-transaction";
import { cachedStatement, forgetStatements } from "./statement-cache";
import { registerTextFunctions } from "./text-functions";
import { MAIN_THREAD_CHECKPOINT_PAGES, WalCheckpointer } from "./wal-checkpointer";

export interface OrchestrationEventInput {
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: unknown;
  occurredAt?: string;
}

const SELECT_RECEIPT_SQL = "SELECT last_sequence, result_json FROM orchestration_command_receipts WHERE command_id = ?";
const RESERVED_SEQUENCE_BLOCK = 256;
const DEFAULT_RECLAIM_PAGES = 512;
const MAX_RECLAIM_PAGES = 4096;

export interface FreePagesReclaimResult {
  mode: number;
  freelistBefore: number;
  freelistAfter: number;
  reclaimedPages: number;
}

interface ReceiptRow {
  last_sequence: number;
  result_json: string;
}

export interface DatabaseCoreOptions {
  userDataPath: string;
  checkIntegrity?: ((databasePath: string) => Effect.Effect<readonly unknown[] | null>) | undefined;
}

export class DatabaseCore {
  readonly path: string;
  readonly #legacyBackupRoot: string;
  readonly #checkIntegrity: DatabaseCoreOptions["checkIntegrity"];
  #db: DatabaseSync | null = null;
  #checkpointer: WalCheckpointer | null = null;
  #sequenceReservedThrough = 0;
  #lastReservedSequence = 0;

  constructor(options: DatabaseCoreOptions) {
    this.path = join(options.userDataPath, "openbot.db");
    this.#legacyBackupRoot = join(options.userDataPath, "legacy-backup-v1");
    this.#checkIntegrity = options.checkIntegrity;
  }

  initialize = Effect.fn("DatabaseCore.initialize")(function* (this: DatabaseCore) {
    if (this.#db) return;
    yield* storedIO(() => mkdir(dirname(this.path), { recursive: true, mode: 0o700 }));
    const closedCleanly = yield* storedSync(() => !existsSync(`${this.path}-wal`));
    const db = yield* storedSync(() => new DatabaseSync(this.path));
    const configured = yield* Effect.result(
      Effect.gen({ self: this }, function* () {
        const hadSchema = yield* storedSync(() => openBotDatabaseHasSchema(db));
        yield* storedSync(() => {
          if (!hadSchema) db.exec("PRAGMA auto_vacuum = INCREMENTAL");
          db.exec("PRAGMA journal_mode = WAL");
          db.exec("PRAGMA foreign_keys = ON");
          db.exec("PRAGMA busy_timeout = 5000");
          db.exec("PRAGMA synchronous = NORMAL");
          db.exec("PRAGMA cache_size = -65536");
          db.exec(`PRAGMA wal_autocheckpoint = ${MAIN_THREAD_CHECKPOINT_PAGES}`);
          registerTextFunctions(db);
        });
        const needsMigration = yield* storedSync(() => openBotDatabaseNeedsMigration(db));
        if (!closedCleanly && !needsMigration) yield* this.#assertIntact(db);
        const checkAfterMigration = yield* storedSync(() => {
          this.#db = db;
          return applyOpenBotMigrations(db, { closedCleanly: closedCleanly || !needsMigration });
        });
        if (checkAfterMigration) yield* hadSchema ? this.#assertIntact(db) : storedSync(() => assertQuickCheck(db));
        yield* storedIO(() => chmod(this.path, 0o600));
        yield* storedSync(() => this.#checkpointOffMainThread(db));
      }),
    );
    if (Result.isFailure(configured)) {
      yield* storedSync(() => {
        db.close();
        this.#db = null;
      });
      yield* storedSync(() => appendFileSync(`${this.path}-wal`, "", { mode: 0o600 })).pipe(Effect.ignore);
      return yield* configured.failure;
    }
  }, Effect.uninterruptible);

  #assertIntact(db: DatabaseSync) {
    const checkIntegrity = this.#checkIntegrity;
    const path = this.path;
    return Effect.gen(function* () {
      const problems = checkIntegrity ? yield* checkIntegrity(path) : null;
      yield* storedSync(() => (problems ? assertQuickCheckResult(problems) : assertQuickCheck(db)));
    });
  }

  #checkpointOffMainThread(db: DatabaseSync): void {
    const checkpointer = new WalCheckpointer({ path: this.path, connection: db });
    this.#checkpointer = checkpointer;
    observeCommits(db, () => checkpointer.noteCommit());
  }

  close(): void {
    this.#checkpointer?.close();
    this.#checkpointer = null;
    if (this.#db) forgetStatements(this.#db);
    this.#db?.close();
    this.#db = null;
  }

  get connection(): DatabaseSync {
    if (!this.#db) throw new Error("OpenBot database is not initialized.");
    return this.#db;
  }

  statement(sql: string): StatementSync {
    return cachedStatement(this.connection, sql);
  }

  dispatch<T>(
    commandId: string,
    events: OrchestrationEventInput[],
    project: (db: DatabaseSync, sequences: number[]) => T,
  ): T {
    const db = this.connection;
    const receipt = decodeReceiptRow(this.statement(SELECT_RECEIPT_SQL).get(commandId));
    if (receipt) return JSON.parse(receipt.result_json);

    return withTransaction(db, () => {
      const sequences: number[] = [];
      const append = this.statement(`
        INSERT INTO orchestration_events (
          event_id, command_id, aggregate_type, aggregate_id, event_type, occurred_at, payload_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const event of events) {
        const result = append.run(
          randomUUID(),
          commandId,
          event.aggregateType,
          event.aggregateId,
          event.eventType,
          event.occurredAt ?? new Date().toISOString(),
          JSON.stringify(event.payload),
        );
        sequences.push(Number(result.lastInsertRowid));
      }
      const result = project(db, sequences);
      const keepsEvent = this.statement("SELECT 1 FROM orchestration_events WHERE command_id = ? LIMIT 1").get(
        commandId,
      );
      if (keepsEvent) {
        this.statement(
          `INSERT INTO orchestration_command_receipts
            (command_id, accepted_at, first_sequence, last_sequence, result_json)
           VALUES (?, ?, ?, ?, ?)`,
        ).run(
          commandId,
          new Date().toISOString(),
          sequences[0] ?? 0,
          sequences.at(-1) ?? 0,
          JSON.stringify(result ?? null),
        );
      }
      return result;
    });
  }

  reserveSequence(): number {
    const stored = this.#storedSequence();
    const next = (stored > this.#sequenceReservedThrough ? stored : this.#lastReservedSequence) + 1;
    if (next > this.#sequenceReservedThrough) {
      const through = next + RESERVED_SEQUENCE_BLOCK - 1;
      withTransaction(this.connection, () => {
        const moved = this.statement("UPDATE sqlite_sequence SET seq = ? WHERE name = 'orchestration_events'").run(
          through,
        );
        if (Number(moved.changes) === 0)
          this.statement("INSERT INTO sqlite_sequence (name, seq) VALUES ('orchestration_events', ?)").run(through);
      });
      this.#sequenceReservedThrough = through;
    }
    this.#lastReservedSequence = next;
    return next;
  }

  #storedSequence(): number {
    const row = databaseRow(
      this.statement("SELECT seq FROM sqlite_sequence WHERE name = 'orchestration_events'").get(),
    );
    return row ? requiredNumberColumn(row, "seq") : 0;
  }

  commandResult(commandId: string): unknown | undefined {
    const receipt = decodeReceiptRow(this.statement(SELECT_RECEIPT_SQL).get(commandId));
    return receipt ? JSON.parse(receipt.result_json) : undefined;
  }

  deleteEventsAndReceipt(commandId: string): void {
    const db = this.connection;
    withTransaction(db, () => {
      db.prepare("DELETE FROM orchestration_events WHERE command_id = ?").run(commandId);
      db.prepare("DELETE FROM orchestration_command_receipts WHERE command_id = ?").run(commandId);
    });
  }

  backupLegacyFile = Effect.fn("DatabaseCore.backupLegacyFile")(function* (this: DatabaseCore, path: string) {
    const found = yield* Effect.result(storedIO(() => readFile(path)));
    if (Result.isFailure(found)) {
      if (errorCode(found.failure.cause) === "ENOENT") return;
      return yield* found.failure;
    }
    yield* storedIO(() => mkdir(this.#legacyBackupRoot, { recursive: true, mode: 0o700 }));
    const target = join(this.#legacyBackupRoot, basename(path));
    yield* storedIO(() => copyFile(path, target, 1)).pipe(
      Effect.catch((failure) => (errorCode(failure.cause) === "EEXIST" ? Effect.void : Effect.fail(failure))),
    );
    yield* storedIO(() => chmod(target, 0o600));
  }, Effect.uninterruptible);

  hasAggregateEvents(aggregateType: string, aggregateId: string): boolean {
    return Boolean(
      this.connection
        .prepare("SELECT 1 FROM orchestration_events WHERE aggregate_type = ? AND aggregate_id = ? LIMIT 1")
        .get(aggregateType, aggregateId),
    );
  }

  reclaimFreePages(maxPages = DEFAULT_RECLAIM_PAGES): FreePagesReclaimResult {
    const db = this.connection;
    const mode = readPragmaCount(db, "auto_vacuum");
    const freelistBefore = readPragmaCount(db, "freelist_count");
    if (mode !== 2 || freelistBefore <= 0) {
      return { mode, freelistBefore, freelistAfter: freelistBefore, reclaimedPages: 0 };
    }
    const pages = Math.max(1, Math.min(MAX_RECLAIM_PAGES, Math.trunc(maxPages)));
    db.exec(`PRAGMA incremental_vacuum(${pages})`);
    const freelistAfter = readPragmaCount(db, "freelist_count");
    return {
      mode,
      freelistBefore,
      freelistAfter,
      reclaimedPages: Math.max(0, freelistBefore - freelistAfter),
    };
  }
}

function readPragmaCount(db: DatabaseSync, pragma: "auto_vacuum" | "freelist_count"): number {
  const row = databaseRow(db.prepare(`PRAGMA ${pragma}`).get());
  return row ? requiredNumberColumn(row, pragma) : 0;
}

function decodeReceiptRow(value: unknown): ReceiptRow | null {
  const row = databaseRow(value);
  if (!row) return null;
  return {
    last_sequence: requiredNumberColumn(row, "last_sequence"),
    result_json: requiredStringColumn(row, "result_json"),
  };
}

export function deleteReceiptsOf(db: DatabaseSync, commandIds: readonly string[]): void {
  if (commandIds.length === 0) return;
  const deleteReceipt = cachedStatement(
    db,
    `DELETE FROM orchestration_command_receipts
     WHERE command_id = ?
       AND NOT EXISTS (SELECT 1 FROM orchestration_events WHERE command_id = ?)`,
  );
  for (const commandId of commandIds) deleteReceipt.run(commandId, commandId);
}

const SQLITE_IN_CHUNK_SIZE = 500;

export function chunkValues<T>(values: readonly T[], size = SQLITE_IN_CHUNK_SIZE): T[][] {
  const chunks: T[][] = [];
  for (let offset = 0; offset < values.length; offset += size) {
    chunks.push(values.slice(offset, offset + size));
  }
  return chunks;
}

export function supersedeAggregateEvents(
  db: DatabaseSync,
  aggregateType: string,
  aggregateId: string,
  keepSequence: number,
): void {
  const olderCommandIds = databaseRows(
    cachedStatement(
      db,
      `DELETE FROM orchestration_events
       WHERE aggregate_type = ? AND aggregate_id = ? AND sequence < ?
       RETURNING command_id`,
    ).all(aggregateType, aggregateId, keepSequence),
  ).map((row) => requiredStringColumn(row, "command_id"));
  deleteReceiptsOf(db, olderCommandIds);
}

export function deleteAggregateHistory(db: DatabaseSync, aggregateType: string, aggregateIds: readonly string[]): void {
  if (!aggregateIds.length) return;
  for (const batch of chunkValues(aggregateIds)) {
    const placeholders = batch.map(() => "?").join(", ");
    db.prepare(
      `DELETE FROM orchestration_command_receipts WHERE command_id IN (
         SELECT DISTINCT command_id FROM orchestration_events
         WHERE aggregate_type = ? AND aggregate_id IN (${placeholders})
       )`,
    ).run(aggregateType, ...batch);
    db.prepare(`DELETE FROM orchestration_events WHERE aggregate_type = ? AND aggregate_id IN (${placeholders})`).run(
      aggregateType,
      ...batch,
    );
  }
}

export function deleteThreadAttachments(db: DatabaseSync, threadId: string): void {
  db.prepare(
    "DELETE FROM projection_attachments WHERE owner_kind = 'thread-message' AND owner_id >= ? AND owner_id < ?",
  ).run(`${threadId}:`, `${threadId};`);
}
