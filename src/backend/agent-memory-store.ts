import { randomUUID } from "node:crypto";
import { AGENT_MEMORY_CONTEXT_BUDGET_BYTES, essentialMemoryBytes } from "@openbot/contracts/agent-memory-context";
import {
  type AgentMemory,
  type AgentMemorySelection,
  type AgentMemorySelectionChange,
  type AgentMemorySelectionState,
  DEFAULT_AGENT_MEMORY_LIMIT,
  type MemoryEntry,
} from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Schema } from "effect";
import { initializeAgentMemorySelection } from "./agent-memory-selection";
import { databaseRow, databaseRows, requiredNumberColumn, requiredStringColumn } from "./database/database-rows";
import { cachedStatement } from "./database/statement-cache";
import {
  MemoryStore,
  type MemoryTables,
  memoryFromRow,
  memorySitesForHost,
  normalizeMemoryText,
  type SaveMemoryInput,
} from "./memory-store";
import type { OpenBotDatabase } from "./openbot-database";

const UNSPACED_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

function unindexedTermMatcher(term: string): { term: string; pattern: RegExp } {
  const unspaced = UNSPACED_SCRIPT.source;
  const edge = `${unspaced}|[^\\p{L}\\p{N}\\p{M}]`;
  const touchingUnspacedText = `(?<=${unspaced})${term}(?=${edge}|$)|(?<=${edge}|^)${term}(?=${unspaced})`;
  return { term, pattern: new RegExp(UNSPACED_SCRIPT.test(term) ? term : touchingUnspacedText, "iu") };
}

export class AgentMemorySelectionError extends Schema.TaggedError<AgentMemorySelectionError>()(
  "AgentMemorySelectionError",
  {
    code: Schema.Literals(["budget", "conflict", "user-controlled", "query", "missing"]),
    message: Schema.String,
  },
) {}

export interface SaveAutomaticMemoryInput {
  agentId: string;
  memoryId?: string;
  text: string;
  sourceTurnId: string;
  expectedUpdatedAt?: string | null;
  expectedSelectionRevision?: number;
  site?: string;
}

export interface RetrievedAgentMemory extends AgentMemory {
  inclusion: AgentMemorySelection["inclusion"];
  userControlled: boolean;
  revision: number;
}

export interface AgentMemorySearchResult {
  memories: RetrievedAgentMemory[];
  hasMore: boolean;
}

export interface AgentMemoryListPage extends AgentMemorySearchResult {
  nextCursor: string | null;
}

function selectionFromRow(row: DynamicRecord): AgentMemorySelection {
  const inclusion = requiredStringColumn(row, "inclusion");
  if (inclusion !== "essential" && inclusion !== "searchable") throw new Error("Invalid memory inclusion.");
  return {
    memoryId: requiredStringColumn(row, "memory_id"),
    inclusion,
    userControlled: requiredNumberColumn(row, "user_controlled") === 1,
    revision: requiredNumberColumn(row, "revision"),
  };
}

const RETRIEVED_MEMORY_SQL = `SELECT m.memory_id, m.text, m.origin, m.source_turn_id, m.created_at, m.updated_at, m.site,
  s.inclusion, s.user_controlled, s.revision
  FROM projection_agent_memories m LEFT JOIN agent_memory_selections s USING(memory_id)
  WHERE m.agent_id = ?`;

function retrievedMemory(agentId: string, row: DynamicRecord | null): RetrievedAgentMemory {
  if (!row || row.inclusion === null)
    throw new AgentMemorySelectionError({ code: "missing", message: sourceText("error.backend.memoryGone") });
  const { inclusion, userControlled, revision } = selectionFromRow(row);
  return { ...memoryFromRow(row), agentId, inclusion, userControlled, revision };
}

const SITE_MEMORY_LIMIT = 5;

function agentMemoryTables(limit: () => number): MemoryTables {
  return {
    table: "projection_agent_memories",
    ownerColumn: "agent_id",
    ownerKey: "agentId",
    aggregateType: "agent-memory",
    limit,
    limitMessage: (current) => sourceText("error.backend.agentMemoryLimit", { limit: current }),
    siteColumn: true,
  };
}

export class AgentMemoryStore extends MemoryStore {
  constructor(database: OpenBotDatabase, limit: () => number = () => DEFAULT_AGENT_MEMORY_LIMIT) {
    super(database, agentMemoryTables(limit));
  }

  override list(agentId: string): AgentMemory[] {
    return super.list(agentId).map((memory) => ({ ...memory, agentId }));
  }

  override get(agentId: string, memoryId: string): AgentMemory | null {
    const memory = super.get(agentId, memoryId);
    return memory && { ...memory, agentId };
  }

  override createManual(agentId: string, text: string): AgentMemory {
    return { ...super.createManual(agentId, text), agentId };
  }

  override duplicate(sourceAgentId: string, targetAgentId: string): AgentMemory[] {
    return this.withMemoryTransaction(() => {
      const source = this.listSelections(sourceAgentId);
      const originals = this.list(sourceAgentId);
      const copied = super.duplicate(sourceAgentId, targetAgentId);
      for (const [index, memory] of copied.entries()) {
        const selection = source.find((entry) => entry.memoryId === originals[index]?.id);
        if (selection)
          this.database.connection
            .prepare("UPDATE agent_memory_selections SET inclusion = ?, user_controlled = ? WHERE memory_id = ?")
            .run(selection.inclusion, Number(selection.userControlled), memory.id);
      }
      this.#assertBudget(targetAgentId);
      return copied.map((memory) => ({ ...memory, agentId: targetAgentId }));
    });
  }

  override updateManual(agentId: string, memoryId: string, text: string): AgentMemory {
    return { ...super.updateManual(agentId, memoryId, text), agentId };
  }

  saveAutomatic(input: SaveAutomaticMemoryInput): AgentMemory | null {
    if (
      input.memoryId &&
      input.expectedSelectionRevision !== undefined &&
      this.getSelection(input.agentId, input.memoryId)?.revision !== input.expectedSelectionRevision
    )
      return null;
    const memory = this.saveAutomaticEntry(input.agentId, input);
    return memory && { ...memory, agentId: input.agentId };
  }

  listForSites(agentId: string, sites: readonly string[], limit: number): AgentMemory[] {
    if (sites.length === 0) return [];
    const ids = databaseRows(
      this.database.connection
        .prepare(
          `SELECT m.memory_id FROM projection_agent_memories m
       LEFT JOIN agent_memory_selections s ON s.memory_id = m.memory_id
       WHERE m.agent_id = ? AND m.site IN (${sites.map(() => "?").join(", ")})
         AND COALESCE(s.inclusion, 'searchable') <> 'essential'
       ORDER BY m.updated_at DESC, m.memory_id LIMIT ?`,
        )
        .all(agentId, ...sites, limit),
    ).map((row) => requiredStringColumn(row, "memory_id"));
    return ids.flatMap((id) => this.get(agentId, id) ?? []);
  }

  forHost(agentId: string, hostname: string, limit = SITE_MEMORY_LIMIT): AgentMemory[] {
    return this.listForSites(agentId, memorySitesForHost(hostname), limit);
  }

  withMemoryTransaction<T>(operation: () => T): T {
    const output: { value?: { result: T } } = {};
    this.database.dispatch(`agent-memory:batch:${randomUUID()}`, [], () => {
      output.value = { result: operation() };
      return null;
    });
    if (!output.value) throw new Error("Memory transaction did not run.");
    return output.value.result;
  }

  listSelections(agentId: string): AgentMemorySelection[] {
    return databaseRows(
      this.database.connection
        .prepare(
          `SELECT s.memory_id, s.inclusion, s.user_controlled, s.revision FROM agent_memory_selections s
       JOIN projection_agent_memories m ON m.memory_id = s.memory_id WHERE m.agent_id = ? ORDER BY s.memory_id`,
        )
        .all(agentId),
    ).map(selectionFromRow);
  }

  getSelection(agentId: string, memoryId: string): AgentMemorySelection | null {
    const row = databaseRow(
      cachedStatement(
        this.database.connection,
        `SELECT s.memory_id, s.inclusion, s.user_controlled, s.revision FROM agent_memory_selections s
       JOIN projection_agent_memories m USING(memory_id) WHERE s.memory_id = ? AND m.agent_id = ?`,
      ).get(memoryId, agentId),
    );
    return row ? selectionFromRow(row) : null;
  }

  selectionState(agentId: string): AgentMemorySelectionState {
    const selections = this.listSelections(agentId);
    const essentialIds = new Set(
      selections.filter((selection) => selection.inclusion === "essential").map((selection) => selection.memoryId),
    );
    return {
      selections,
      usedBytes: essentialMemoryBytes(this.list(agentId).filter((memory) => essentialIds.has(memory.id))),
      budgetBytes: AGENT_MEMORY_CONTEXT_BUDGET_BYTES,
    };
  }

  setInclusions(
    agentId: string,
    changes: readonly AgentMemorySelectionChange[],
    actor: "user" | "agent",
  ): AgentMemorySelectionState {
    return this.withMemoryTransaction(() => {
      const ids = new Set<string>();
      if (changes.length > 25)
        throw new AgentMemorySelectionError({
          code: "conflict",
          message: sourceText("error.backend.memorySelectionConflict"),
        });
      const updates: AgentMemorySelection[] = [];
      for (const change of changes) {
        const current = this.getSelection(agentId, change.memoryId);
        if (!current || current.revision !== change.expectedRevision || ids.has(change.memoryId)) {
          throw new AgentMemorySelectionError({
            code: "conflict",
            message: sourceText("error.backend.memorySelectionConflict"),
          });
        }
        ids.add(change.memoryId);
        if (actor === "agent" && (current.userControlled || change.inclusion === "automatic")) {
          throw new AgentMemorySelectionError({
            code: "user-controlled",
            message: sourceText("error.backend.memorySelectionUserControlled"),
          });
        }
        updates.push({
          memoryId: change.memoryId,
          inclusion: change.inclusion === "automatic" ? current.inclusion : change.inclusion,
          userControlled: actor === "user" && change.inclusion !== "automatic",
          revision: current.revision + 1,
        });
      }
      const updated = new Map(updates.map((entry) => [entry.memoryId, entry]));
      const essentialIds = new Set(
        this.listSelections(agentId)
          .map((entry) => updated.get(entry.memoryId) ?? entry)
          .filter((entry) => entry.inclusion === "essential")
          .map((entry) => entry.memoryId),
      );
      if (
        essentialMemoryBytes(this.list(agentId).filter((memory) => essentialIds.has(memory.id))) >
        AGENT_MEMORY_CONTEXT_BUDGET_BYTES
      ) {
        throw new AgentMemorySelectionError({
          code: "budget",
          message: sourceText("error.backend.memoryEssentialBudget"),
        });
      }
      for (const selection of updates) {
        this.database.connection
          .prepare(
            "UPDATE agent_memory_selections SET inclusion = ?, user_controlled = ?, revision = ? WHERE memory_id = ?",
          )
          .run(selection.inclusion, Number(selection.userControlled), selection.revision, selection.memoryId);
      }
      return this.selectionState(agentId);
    });
  }

  initializeSelection(agentId: string): void {
    this.withMemoryTransaction(() => {
      initializeAgentMemorySelection(this.database.connection, agentId);
      this.#assertBudget(agentId);
    });
  }

  search(agentId: string, query: string, limit = 5): AgentMemorySearchResult {
    const terms = query.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
    if (query.length > 256 || terms.length === 0 || !Number.isInteger(limit) || limit < 1 || limit > 10) {
      throw new AgentMemorySelectionError({ code: "query", message: sourceText("error.backend.memorySearchQuery") });
    }
    const expression = [
      ...new Set(
        terms.flatMap((term) => {
          const letters = [...term];
          return letters.length < 6
            ? [`"${term}"`]
            : [`"${term}"`, `"${letters.slice(0, Math.max(4, letters.length - 3)).join("")}"*`];
        }),
      ),
    ].join(" OR ");
    const indexed = databaseRows(
      this.database.connection
        .prepare(
          `SELECT m.memory_id FROM agent_memory_search JOIN projection_agent_memories m ON m.rowid = agent_memory_search.rowid
       WHERE agent_memory_search MATCH ? AND m.agent_id = ?
       ORDER BY bm25(agent_memory_search), m.updated_at DESC, m.memory_id LIMIT ?`,
        )
        .all(expression, agentId, limit + 1),
    ).map((row) => requiredStringColumn(row, "memory_id"));
    const unindexed = [...new Set(terms)].map(unindexedTermMatcher);
    const ids =
      indexed.length > limit
        ? indexed
        : [
            ...new Set([
              ...indexed,
              ...databaseRows(
                this.database.connection
                  .prepare(
                    `SELECT memory_id, text FROM projection_agent_memories
       WHERE agent_id = ? AND (${unindexed.map(() => "text LIKE ?").join(" OR ")})
       ORDER BY updated_at DESC, memory_id`,
                  )
                  .all(agentId, ...unindexed.map(({ term }) => `%${term}%`)),
              )
                .filter((row) => unindexed.some(({ pattern }) => pattern.test(requiredStringColumn(row, "text"))))
                .map((row) => requiredStringColumn(row, "memory_id")),
            ]),
          ].slice(0, limit + 1);
    const result: AgentMemorySearchResult = { memories: [], hasMore: ids.length > limit };
    const read = cachedStatement(this.database.connection, `${RETRIEVED_MEMORY_SQL} AND m.memory_id = ?`);
    for (const id of ids.slice(0, limit)) {
      const memory = retrievedMemory(agentId, databaseRow(read.get(agentId, id)));
      if (
        Buffer.byteLength(JSON.stringify({ memories: [...result.memories, memory], hasMore: false }), "utf8") >
        AGENT_MEMORY_CONTEXT_BUDGET_BYTES
      ) {
        result.hasMore = true;
        break;
      }
      result.memories.push(memory);
    }
    return result;
  }

  listPage(agentId: string, after: string | null = null): AgentMemoryListPage {
    const rows = databaseRows(
      cachedStatement(
        this.database.connection,
        `${RETRIEVED_MEMORY_SQL} AND (? IS NULL OR m.memory_id > ?)
       ORDER BY m.memory_id LIMIT 26`,
      ).all(agentId, after, after),
    );
    const result: AgentMemoryListPage = { memories: [], hasMore: rows.length > 25, nextCursor: null };
    let itemsBytes = 0;
    for (const row of rows.slice(0, 25)) {
      const memory = retrievedMemory(agentId, row);
      itemsBytes += Buffer.byteLength(JSON.stringify(memory)) + Number(result.memories.length > 0);
      const envelopeBytes = Buffer.byteLength(JSON.stringify({ memories: [], hasMore: true, nextCursor: memory.id }));
      if (itemsBytes + envelopeBytes > AGENT_MEMORY_CONTEXT_BUDGET_BYTES) {
        result.hasMore = true;
        break;
      }
      result.memories.push(memory);
    }
    result.nextCursor = result.hasMore ? (result.memories.at(-1)?.id ?? null) : null;
    return result;
  }

  protected override save(agentId: string, input: SaveMemoryInput): MemoryEntry {
    return this.withMemoryTransaction(() => {
      const existing = input.memoryId
        ? this.findByNormalizedText(agentId, normalizeMemoryText(input.text.trim()))
        : null;
      const duplicate =
        existing && existing.id !== input.memoryId && existing.text === input.text.trim() ? existing : null;
      const mergeSelection =
        input.memoryId && duplicate ? this.#mergedSelection(agentId, input.memoryId, duplicate.id) : null;
      if (!duplicate && input.memoryId && this.getSelection(agentId, input.memoryId)?.inclusion === "essential") {
        const selections = new Set(
          this.listSelections(agentId)
            .filter((entry) => entry.inclusion === "essential")
            .map((entry) => entry.memoryId),
        );
        const proposed = this.list(agentId)
          .filter((memory) => selections.has(memory.id))
          .map((memory) =>
            memory.id === input.memoryId ? { ...memory, text: input.text.trim(), origin: input.origin } : memory,
          );
        if (essentialMemoryBytes(proposed) > AGENT_MEMORY_CONTEXT_BUDGET_BYTES) {
          throw new AgentMemorySelectionError({
            code: "budget",
            message: sourceText("error.backend.memoryEssentialBudget"),
          });
        }
      }
      const memory = super.save(agentId, input);
      if (mergeSelection) {
        this.database.connection
          .prepare(
            `UPDATE agent_memory_selections SET inclusion = ?, user_controlled = ?, revision = revision + 1
           WHERE memory_id = ?`,
          )
          .run(mergeSelection.inclusion, Number(mergeSelection.userControlled), memory.id);
        this.#assertBudget(agentId);
      }
      return memory;
    });
  }

  #mergedSelection(agentId: string, sourceId: string, targetId: string): AgentMemorySelection {
    const source = this.getSelection(agentId, sourceId);
    const target = this.getSelection(agentId, targetId);
    if (!source || !target)
      throw new AgentMemorySelectionError({ code: "missing", message: sourceText("error.backend.memoryGone") });
    if (source.userControlled && target.userControlled && source.inclusion !== target.inclusion) {
      throw new AgentMemorySelectionError({
        code: "conflict",
        message: sourceText("error.backend.memorySelectionConflict"),
      });
    }
    if (target.userControlled) return target;
    if (source.userControlled) return { ...source, memoryId: targetId };
    return { ...target, inclusion: source.inclusion === "essential" ? "essential" : target.inclusion };
  }

  #assertBudget(agentId: string): void {
    if (this.selectionState(agentId).usedBytes > AGENT_MEMORY_CONTEXT_BUDGET_BYTES) {
      throw new AgentMemorySelectionError({
        code: "budget",
        message: sourceText("error.backend.memoryEssentialBudget"),
      });
    }
  }
}
