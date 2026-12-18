import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { type AgentMemoryOrigin, MEMORY_SITE_MAX_LENGTH, type MemoryEntry } from "@openbot/contracts/ipc";
import { type DynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { databaseRow, databaseRows, requiredStringColumn } from "./database/database-rows";
import { cachedStatement } from "./database/statement-cache";
import type { OpenBotDatabase } from "./openbot-database";

export interface MemoryTables {
  table: string;
  ownerColumn: "agent_id" | "channel_id" | "connection_id";
  ownerKey: "agentId" | "channelId" | "connectionId";
  aggregateType: "agent-memory" | "channel-memory" | "messaging-memory";
  limit: () => number;
  limitMessage: (limit: number) => string;
  siteColumn?: boolean;
  archiveColumn?: boolean;
}

export interface SaveAutomaticMemory {
  memoryId?: string;
  text: string;
  sourceTurnId: string;
  expectedUpdatedAt?: string | null;
  commandId?: string;
  site?: string;
}

export interface SaveMemoryInput {
  memoryId?: string | undefined;
  text: string;
  origin: AgentMemoryOrigin;
  sourceTurnId: string | null;
  commandId?: string | undefined;
  uncapped?: boolean;
  site?: string | null | undefined;
}

export class MemoryStore {
  readonly #columns: string;
  readonly #active: string;

  constructor(
    readonly database: OpenBotDatabase,
    protected readonly tables: MemoryTables,
  ) {
    this.#columns = `memory_id, text, origin, source_turn_id, created_at, updated_at${tables.siteColumn ? ", site" : ""}`;
    this.#active = tables.archiveColumn ? " AND archived_at IS NULL" : "";
  }

  list(ownerId: string): MemoryEntry[] {
    return this.#listWhere(ownerId, this.#active);
  }

  protected listAll(ownerId: string): MemoryEntry[] {
    return this.#listWhere(ownerId, "");
  }

  #listWhere(ownerId: string, filter: string): MemoryEntry[] {
    return databaseRows(
      cachedStatement(
        this.database.connection,
        `SELECT ${this.#columns}
           FROM ${this.tables.table}
           WHERE ${this.tables.ownerColumn} = ?${filter}
           ORDER BY updated_at DESC, memory_id`,
      ).all(ownerId),
    ).map(memoryFromRow);
  }

  get(ownerId: string, memoryId: string): MemoryEntry | null {
    const row = databaseRow(
      cachedStatement(
        this.database.connection,
        `SELECT ${this.#columns}
           FROM ${this.tables.table}
           WHERE ${this.tables.ownerColumn} = ? AND memory_id = ?`,
      ).get(ownerId, memoryId),
    );
    return row ? memoryFromRow(row) : null;
  }

  count(ownerId: string): number {
    const row = databaseRow(
      cachedStatement(
        this.database.connection,
        `SELECT COUNT(*) AS count FROM ${this.tables.table} WHERE ${this.tables.ownerColumn} = ?${this.#active}`,
      ).get(ownerId),
    );
    return Number(row?.count ?? 0);
  }

  limit(): number {
    return this.tables.limit();
  }

  createManual(ownerId: string, text: string): MemoryEntry {
    return this.save(ownerId, { text, origin: "manual", sourceTurnId: null });
  }

  duplicate(sourceOwnerId: string, targetOwnerId: string): MemoryEntry[] {
    return this.list(sourceOwnerId).map((memory) =>
      this.save(targetOwnerId, {
        text: memory.text,
        origin: memory.origin,
        sourceTurnId: null,
        uncapped: true,
        site: memory.site ?? null,
      }),
    );
  }

  updateManual(ownerId: string, memoryId: string, text: string): MemoryEntry {
    return this.save(ownerId, { memoryId, text, origin: "manual", sourceTurnId: null });
  }

  protected saveAutomaticEntry(ownerId: string, input: SaveAutomaticMemory): MemoryEntry | null {
    if (input.memoryId && input.expectedUpdatedAt !== undefined) {
      const current = this.get(ownerId, input.memoryId);
      if (!current || current.updatedAt !== input.expectedUpdatedAt) return null;
    }
    return this.save(ownerId, {
      ...(input.memoryId === undefined ? {} : { memoryId: input.memoryId }),
      text: input.text,
      origin: "automatic",
      sourceTurnId: input.sourceTurnId,
      ...(input.commandId === undefined ? {} : { commandId: input.commandId }),
      ...(input.site === undefined ? {} : { site: input.site }),
    });
  }

  delete(ownerId: string, memoryId: string, expectedUpdatedAt?: string | null): boolean {
    const current = this.get(ownerId, memoryId);
    if (!current) return false;
    if (expectedUpdatedAt !== undefined && current.updatedAt !== expectedUpdatedAt) return false;
    const { aggregateType, table, ownerColumn } = this.tables;
    this.database.dispatch(
      `${aggregateType}:delete:${randomUUID()}`,
      [
        {
          aggregateType,
          aggregateId: memoryId,
          eventType: `${aggregateType}.deleted`,
          payload: { [this.tables.ownerKey]: ownerId, memoryId },
        },
      ],
      (db, sequences) => {
        forgetEventsBefore(db, aggregateType, memoryId, sequences[0] ?? 0);
        db.prepare(`DELETE FROM ${table} WHERE ${ownerColumn} = ? AND memory_id = ?`).run(ownerId, memoryId);
        return true;
      },
    );
    return true;
  }

  clear(ownerId: string): number {
    const memories = this.listAll(ownerId);
    if (memories.length === 0) return 0;
    const { aggregateType, table, ownerColumn, ownerKey } = this.tables;
    return this.database.dispatch(
      `${aggregateType}:clear:${randomUUID()}`,
      memories.map((memory) => ({
        aggregateType,
        aggregateId: memory.id,
        eventType: `${aggregateType}.deleted`,
        payload: { [ownerKey]: ownerId, memoryId: memory.id },
      })),
      (db, sequences) => {
        for (const [index, memory] of memories.entries())
          forgetEventsBefore(db, aggregateType, memory.id, sequences[index] ?? 0);
        db.prepare(`DELETE FROM ${table} WHERE ${ownerColumn} = ?`).run(ownerId);
        return memories.length;
      },
    );
  }

  protected save(ownerId: string, input: SaveMemoryInput): MemoryEntry {
    const text = validateMemoryText(input.text);
    const normalizedText = normalizeMemoryText(text);
    const duplicate = this.findByNormalizedText(ownerId, normalizedText);
    if (duplicate && duplicate.id !== input.memoryId) {
      if (input.memoryId) this.delete(ownerId, input.memoryId);
      if (this.tables.siteColumn && input.site !== undefined && (input.site ?? undefined) !== duplicate.site)
        return this.save(ownerId, {
          memoryId: duplicate.id,
          text: duplicate.text,
          origin: duplicate.origin,
          sourceTurnId: duplicate.sourceTurnId,
          site: input.site,
        });
      return duplicate;
    }

    const previous = input.memoryId ? this.get(ownerId, input.memoryId) : null;
    if (input.memoryId && !previous) throw new Error(sourceText("error.backend.memoryGone"));
    if (!previous && !input.uncapped) {
      const limit = this.tables.limit();
      if (this.count(ownerId) >= limit) throw new Error(this.tables.limitMessage(limit));
    }

    const now = new Date().toISOString();
    const updatedAt =
      previous && now <= previous.updatedAt ? new Date(Date.parse(previous.updatedAt) + 1).toISOString() : now;
    const site = this.tables.siteColumn ? (input.site === undefined ? previous?.site : input.site) : undefined;
    const memory: MemoryEntry = {
      id: previous?.id ?? randomUUID(),
      text,
      origin: input.origin,
      sourceTurnId: input.sourceTurnId,
      createdAt: previous?.createdAt ?? now,
      updatedAt,
      ...(site ? { site } : {}),
    };
    const { aggregateType, table, ownerColumn, siteColumn } = this.tables;
    const eventType = `${aggregateType}.${previous ? "updated" : "created"}`;
    this.database.dispatch(
      input.commandId ?? `${aggregateType}:${eventType}:${randomUUID()}`,
      [
        {
          aggregateType,
          aggregateId: memory.id,
          eventType,
          payload: { memory: { ...memory, [this.tables.ownerKey]: ownerId } },
        },
      ],
      (db, sequences) => {
        cachedStatement(
          db,
          `INSERT INTO ${table} (
             memory_id, ${ownerColumn}, text, normalized_text, origin, source_turn_id,
             created_at, updated_at, last_event_sequence${siteColumn ? ", site" : ""}
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?${siteColumn ? ", ?" : ""})
           ON CONFLICT(memory_id) DO UPDATE SET
             text = excluded.text,
             normalized_text = excluded.normalized_text,
             origin = excluded.origin,
             source_turn_id = excluded.source_turn_id,
             updated_at = excluded.updated_at,
             last_event_sequence = excluded.last_event_sequence${siteColumn ? ", site = excluded.site" : ""}`,
        ).run(
          memory.id,
          ownerId,
          memory.text,
          normalizedText,
          memory.origin,
          memory.sourceTurnId,
          memory.createdAt,
          memory.updatedAt,
          sequences[0] ?? 0,
          ...(siteColumn ? [memory.site ?? null] : []),
        );
        return memory;
      },
    );
    return memory;
  }

  protected findByNormalizedText(ownerId: string, normalizedText: string): MemoryEntry | null {
    const row = databaseRow(
      cachedStatement(
        this.database.connection,
        `SELECT ${this.#columns}
           FROM ${this.tables.table}
           WHERE ${this.tables.ownerColumn} = ? AND normalized_text = ?`,
      ).get(ownerId, normalizedText),
    );
    return row ? memoryFromRow(row) : null;
  }
}

function forgetEventsBefore(db: DatabaseSync, aggregateType: string, memoryId: string, deletionSequence: number): void {
  db.prepare(
    `DELETE FROM orchestration_command_receipts WHERE command_id IN (
       SELECT DISTINCT command_id
       FROM orchestration_events
       WHERE aggregate_type = ? AND aggregate_id = ? AND sequence < ?
     )`,
  ).run(aggregateType, memoryId, deletionSequence);
  db.prepare(
    `DELETE FROM orchestration_events
     WHERE aggregate_type = ? AND aggregate_id = ? AND sequence < ?`,
  ).run(aggregateType, memoryId, deletionSequence);
}

function validateMemoryText(value: string): string {
  const text = value.trim();
  if (!text) throw new Error(sourceText("error.backend.memoryTextRequired"));
  if (text.length > INPUT_LIMITS.agentMemoryText) throw new Error(sourceText("error.backend.memoryTextTooLong"));
  return text;
}

export function normalizeMemorySite(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  let host: string;
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:\/\//iu.test(trimmed) ? trimmed : `https://${trimmed}`).hostname;
  } catch {
    return null;
  }
  const site = host
    .toLowerCase()
    .replace(/\.$/u, "")
    .replace(/^www\./u, "");
  return site && site.length <= MEMORY_SITE_MAX_LENGTH ? site : null;
}

export function memorySitesForHost(hostname: string): string[] {
  const site = normalizeMemorySite(hostname);
  if (!site) return [];
  const labels = site.split(".");
  if (labels.length < 2 || /^[\d.]+$/u.test(site) || site.includes(":")) return [site];
  return labels.slice(0, -1).map((_, index) => labels.slice(index).join("."));
}

export function memoryPromptLine(text: string, block: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(new RegExp(`<\\s*/\\s*${block}`, "gi"), `< /${block}`)
    .trim();
}

export function normalizeMemoryText(value: string): string {
  return value;
}

export function memoryFromRow(row: DynamicRecord): MemoryEntry {
  const origin = requiredStringColumn(row, "origin");
  if (origin !== "automatic" && origin !== "manual") throw new Error("Invalid memory origin.");
  const sourceTurnId = row.source_turn_id;
  if (sourceTurnId !== null && !isString(sourceTurnId)) throw new Error("Invalid memory source turn.");
  const site = row.site;
  if (site !== undefined && site !== null && !isString(site)) throw new Error("Invalid memory site.");
  return {
    id: requiredStringColumn(row, "memory_id"),
    text: requiredStringColumn(row, "text"),
    origin,
    sourceTurnId,
    createdAt: requiredStringColumn(row, "created_at"),
    updatedAt: requiredStringColumn(row, "updated_at"),
    ...(site ? { site } : {}),
  };
}
