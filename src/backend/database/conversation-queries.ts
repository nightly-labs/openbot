import { CHAT_VISUAL_ITEM_TYPE_PREFIX } from "@openbot/contracts/chat-visual";
import { sortConversationMessages } from "@openbot/contracts/conversation-order";
import { CUSTOM_WIDGET_EVENT_ITEM_TYPE_PREFIX } from "@openbot/contracts/custom-widgets";
import type {
  ConversationFileSearchPage,
  ConversationFileSearchResult,
  ConversationMessage,
  ConversationPage,
  ConversationPageAnchor,
  ConversationPageInfo,
  ConversationSearchPage,
  ConversationSnapshot,
  SentMessageStats,
} from "@openbot/contracts/ipc";
import {
  AGENT_WELCOME_ITEM_TYPE,
  CHANNEL_RESUME_ITEM_TYPE,
  CONTEXT_RESET_ITEM_TYPE,
  DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX,
  HOSTED_SITE_EVENT_ITEM_TYPE_PREFIX,
  isAttachmentSummary,
  MARKETPLACE_SUGGESTION_ITEM_TYPE_PREFIX,
  ROUTINE_EVENT_ITEM_TYPE_PREFIX,
  ROUTINE_QUIET_ANSWER_ITEM_TYPE,
  ROUTINE_RUN_EVENT_ITEM_TYPE_PREFIX,
  SETTING_LINK_ITEM_TYPE_PREFIX,
  SKILL_EVENT_ITEM_TYPE_PREFIX,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import {
  agentExclusion,
  decodeSearchCursor,
  emptySearchPage,
  encodeSearchCursor,
  escapeLike,
  type MessageSearchPlan,
  normalizeSearchQuery,
  runMessageSearch,
  SIDE_THREAD_EXCLUSION,
  searchTermCanUseIndex,
} from "./conversation-message-search";
import type { DatabaseCore } from "./database-core";
import {
  databaseRow,
  databaseRows,
  decodeConversationMessageJson,
  decodeConversationThreadRow,
  optionalNumberColumn,
  optionalStringColumn,
  requiredNumberColumn,
  requiredStringColumn,
} from "./database-rows";
import { withTransaction } from "./sqlite-transaction";
import { COLLAPSE_WHITESPACE_FUNCTION, LOWERCASE_FUNCTION } from "./text-functions";

export interface ConversationQueriesOptions {
  core: DatabaseCore;
}

export interface ConversationMarkerExclusions {
  excludeRoutineEvents?: boolean;
  excludeRoutineRunEvents?: boolean;
  excludeHostedSiteEvents?: boolean;
  excludeRoutineQuietAnswers?: boolean;
  excludeSettingLinks?: boolean;
  excludeDashboardPageEvents?: boolean;
  excludeCustomWidgetEvents?: boolean;
}

export interface ConversationPageOptions extends ConversationMarkerExclusions {
  history?: "exact" | "cursor";
}

interface ThreadExtent {
  readonly sequence: number;
  readonly keyedCount: number;
  readonly oldestAt: string | null;
}

const THREAD_EXTENT_CACHE_LIMIT = 256;

export class ConversationQueries {
  readonly #core: DatabaseCore;
  readonly #threadExtents = new Map<string, ThreadExtent>();
  #searchStateLoaded = false;
  #messageSearchBackfilled = false;
  #backfillAfterRowid = 0;
  readonly #latestReplies = new Map<
    string,
    { agentId: string; revision: number; message: ConversationMessage | null }
  >();

  constructor(options: ConversationQueriesOptions) {
    this.#core = options.core;
  }

  #ensureSearchStateLoaded(): void {
    if (this.#searchStateLoaded) return;
    const row = databaseRow(
      this.#core.connection
        .prepare("SELECT backfilled, after_rowid FROM thread_message_search_state WHERE id = 1")
        .get(),
    );
    if (row) {
      this.#messageSearchBackfilled = requiredNumberColumn(row, "backfilled") === 1;
      this.#backfillAfterRowid = requiredNumberColumn(row, "after_rowid");
    }
    this.#searchStateLoaded = true;
  }

  #saveSearchState(backfilled: boolean, afterRowid: number): void {
    this.#core.connection
      .prepare(
        `INSERT INTO thread_message_search_state (id, backfilled, after_rowid)
         VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET backfilled = excluded.backfilled, after_rowid = excluded.after_rowid`,
      )
      .run(backfilled ? 1 : 0, afterRowid);
    this.#messageSearchBackfilled = backfilled;
    this.#backfillAfterRowid = afterRowid;
    this.#searchStateLoaded = true;
  }

  isMessageSearchReady(): boolean {
    this.#ensureSearchStateLoaded();
    if (this.#messageSearchBackfilled) return true;
    const missing = this.#core.connection
      .prepare(
        `SELECT 1 FROM projection_thread_messages message
         WHERE message.rowid > ?
           AND NOT EXISTS (
             SELECT 1 FROM thread_message_search_map fts_map
             WHERE fts_map.thread_id = message.thread_id AND fts_map.message_id = message.message_id
           )
           AND NOT EXISTS (
             SELECT 1 FROM thread_message_search_pending pending
             WHERE pending.thread_id = message.thread_id AND pending.message_id = message.message_id
           )
         LIMIT 1`,
      )
      .get(this.#backfillAfterRowid);
    if (!missing) {
      this.#saveSearchState(true, this.#backfillAfterRowid);
      return true;
    }
    return false;
  }

  backfillMessageSearchBatch(batchSize = 500): number {
    this.#ensureSearchStateLoaded();
    if (this.#messageSearchBackfilled) return 0;
    const limit = Math.max(1, Math.floor(batchSize));
    return withTransaction(this.#core.connection, () => {
      const db = this.#core.connection;
      const batch = databaseRows(
        db
          .prepare(
            `SELECT message.rowid AS message_rowid, message.thread_id, message.message_id
             FROM projection_thread_messages message
             WHERE message.rowid > ?
               AND NOT EXISTS (
                 SELECT 1 FROM thread_message_search_map fts_map
                 WHERE fts_map.thread_id = message.thread_id AND fts_map.message_id = message.message_id
               )
               AND NOT EXISTS (
                 SELECT 1 FROM thread_message_search_pending pending
                 WHERE pending.thread_id = message.thread_id AND pending.message_id = message.message_id
               )
             ORDER BY message.rowid ASC
             LIMIT ?`,
          )
          .all(this.#backfillAfterRowid, limit),
      );
      if (batch.length === 0) {
        this.#saveSearchState(true, this.#backfillAfterRowid);
        return 0;
      }
      const beforeRow = databaseRow(
        db.prepare("SELECT COALESCE(MAX(search_rowid), 0) AS max_rowid FROM thread_message_search_map").get(),
      );
      const beforeMax = beforeRow ? requiredNumberColumn(beforeRow, "max_rowid") : 0;
      const insertMap = db.prepare(
        "INSERT OR IGNORE INTO thread_message_search_map(thread_id, message_id) VALUES (?, ?)",
      );
      let inserted = 0;
      let lastRowid = this.#backfillAfterRowid;
      for (const row of batch) {
        lastRowid = requiredNumberColumn(row, "message_rowid");
        inserted += Number(
          insertMap.run(requiredStringColumn(row, "thread_id"), requiredStringColumn(row, "message_id")).changes,
        );
      }
      if (inserted > 0) {
        db.prepare(
          `INSERT INTO thread_message_search(rowid, text)
           SELECT fts_map.search_rowid, COALESCE(json_extract(message.message_json, '$.text'), '')
           FROM thread_message_search_map fts_map
           JOIN projection_thread_messages message
             ON message.thread_id = fts_map.thread_id AND message.message_id = fts_map.message_id
           WHERE fts_map.search_rowid > ?`,
        ).run(beforeMax);
      }
      this.#saveSearchState(batch.length < limit, lastRowid);
      return inserted;
    });
  }

  readConversation(agentId: string, threadId: string | null): ConversationSnapshot {
    if (!threadId) return { agentId, threadId: null, activeTurnId: null, revision: 0, messages: [] };
    return this.#snapshot(agentId, threadId, () =>
      databaseRows(
        this.#core.connection
          .prepare(
            `SELECT message_json FROM projection_thread_messages
               WHERE thread_id = ? ORDER BY created_at, ordinal, message_id`,
          )
          .all(threadId),
      ),
    );
  }

  readTurnConversation(agentId: string, threadId: string, turnId: string): ConversationSnapshot {
    return this.#snapshot(agentId, threadId, () =>
      databaseRows(
        this.#core.connection
          .prepare(
            `SELECT message_json FROM projection_thread_messages
               WHERE thread_id = ? AND turn_id = ? ORDER BY created_at, ordinal, message_id`,
          )
          .all(threadId, turnId),
      ),
    );
  }

  readLatestTurnId(turnIds: string[]): string | null {
    if (turnIds.length === 0) return null;
    const row = databaseRow(
      this.#core.connection
        .prepare(
          `SELECT turn_id FROM projection_turns
           WHERE turn_id IN (SELECT value FROM json_each(?))
           ORDER BY started_at DESC, last_event_sequence DESC LIMIT 1`,
        )
        .get(JSON.stringify(turnIds)),
    );
    return row ? requiredStringColumn(row, "turn_id") : null;
  }

  #thread(agentId: string, threadId: string) {
    return decodeConversationThreadRow(
      this.#core
        .statement(
          `SELECT active_turn_id, last_event_sequence
           FROM projection_threads WHERE thread_id = ? AND agent_id = ?`,
        )
        .get(threadId, agentId),
    );
  }

  #snapshot(agentId: string, threadId: string, readRows: () => DynamicRecord[]): ConversationSnapshot {
    const thread = this.#thread(agentId, threadId);
    return {
      agentId,
      threadId,
      activeTurnId: thread?.active_turn_id ?? null,
      revision: thread?.last_event_sequence ?? 0,
      messages: thread
        ? sortConversationMessages(readRows().map((row) => JSON.parse(requiredStringColumn(row, "message_json"))))
        : [],
    };
  }

  readTurnAssistantMessages(agentId: string, turnId: string): ConversationMessage[] {
    const rows = databaseRows(
      this.#core.connection
        .prepare(
          `SELECT message.message_json FROM projection_turns AS turn
           JOIN projection_threads AS thread ON thread.thread_id = turn.thread_id
           JOIN projection_thread_messages AS message INDEXED BY thread_messages_turn
             ON message.thread_id = turn.thread_id AND message.turn_id = turn.turn_id
           WHERE turn.turn_id = ? AND thread.agent_id = ? AND message.author = 'assistant'
           ORDER BY message.created_at, message.ordinal, message.message_id`,
        )
        .all(turnId, agentId),
    );
    return rows.map((row) => JSON.parse(requiredStringColumn(row, "message_json")));
  }

  readActiveTurnId(agentId: string, threadId: string | null): string | null {
    if (!threadId) return null;
    const row = databaseRow(
      this.#core.connection
        .prepare("SELECT active_turn_id FROM projection_threads WHERE thread_id = ? AND agent_id = ?")
        .get(threadId, agentId),
    );
    return row ? optionalStringColumn(row, "active_turn_id") : null;
  }

  readLatestMessageTimes(notAfter: string): Map<string, number> {
    const times = new Map<string, number>();
    for (const row of databaseRows(
      this.#core.connection
        .prepare(
          `SELECT thread.agent_id AS agent_id, MAX((
             SELECT message.created_at FROM projection_thread_messages AS message
             WHERE message.thread_id = thread.thread_id AND message.author IN ('user', 'assistant')
               AND message.created_at <= ?
             ORDER BY message.created_at DESC LIMIT 1
           )) AS latest_at
           FROM projection_threads AS thread GROUP BY thread.agent_id`,
        )
        .all(notAfter),
    )) {
      const latest = Date.parse(optionalStringColumn(row, "latest_at") ?? "");
      if (latest > 0) times.set(requiredStringColumn(row, "agent_id"), latest);
    }
    return times;
  }

  readRunningTurnIds(): Map<string, string[]> {
    const turns = new Map<string, string[]>();
    for (const row of databaseRows(
      this.#core.connection.prepare("SELECT thread_id, turn_id FROM projection_turns WHERE status = 'running'").all(),
    )) {
      const threadId = requiredStringColumn(row, "thread_id");
      turns.set(threadId, [...(turns.get(threadId) ?? []), requiredStringColumn(row, "turn_id")]);
    }
    return turns;
  }

  readSentMessageStats(): SentMessageStats {
    const row = databaseRow(
      this.#core.connection
        .prepare(
          "SELECT MIN(created_at) AS first_sent_at, COUNT(*) AS sent_count FROM projection_thread_messages WHERE author = 'user' AND item_type IS NOT 'routine'",
        )
        .get(),
    );
    if (!row) return { firstSentAt: null, sentCount: 0 };
    return {
      firstSentAt: optionalStringColumn(row, "first_sent_at"),
      sentCount: requiredNumberColumn(row, "sent_count"),
    };
  }

  readConversationRevision(agentId: string, threadId: string | null): number {
    if (!threadId) return 0;
    const row = databaseRow(
      this.#core
        .statement("SELECT last_event_sequence FROM projection_threads WHERE thread_id = ? AND agent_id = ?")
        .get(threadId, agentId),
    );
    return row ? requiredNumberColumn(row, "last_event_sequence") : 0;
  }

  threadMessageChangeSequence(threadId: string): number | null {
    const row = databaseRow(
      this.#core
        .statement(
          `SELECT MAX(sequence) AS sequence FROM sync_message_changes
           WHERE scope = 'thread' AND owner_id = ?`,
        )
        .get(threadId),
    );
    return row ? optionalNumberColumn(row, "sequence") : null;
  }

  readConversationRuntime(
    agentId: string,
    threadId: string | null,
  ): { activeTurnId: string | null; latestMessage: ConversationMessage | null } {
    if (!threadId) return { activeTurnId: null, latestMessage: null };
    const thread = databaseRow(
      this.#core
        .statement(
          "SELECT active_turn_id, last_event_sequence FROM projection_threads WHERE thread_id = ? AND agent_id = ?",
        )
        .get(threadId, agentId),
    );
    if (!thread) {
      this.#latestReplies.delete(threadId);
      return { activeTurnId: null, latestMessage: null };
    }
    const activeTurnId = optionalStringColumn(thread, "active_turn_id");
    const revision = requiredNumberColumn(thread, "last_event_sequence");
    const cached = !this.#core.connection.isTransaction;
    const known = cached ? this.#latestReplies.get(threadId) : undefined;
    if (known?.agentId === agentId && known.revision === revision) {
      return { activeTurnId, latestMessage: known.message };
    }
    const row = databaseRow(
      this.#core.connection
        .prepare(
          `SELECT message.message_json AS latest_message_json
                   FROM projection_thread_messages message
                   WHERE message.thread_id = ?
                     AND json_extract(message.message_json, '$.author') IN ('assistant', 'agent')
                     AND COALESCE(json_extract(message.message_json, '$.itemType'), '') != 'commentary'
                     AND COALESCE(json_extract(message.message_json, '$.itemType'), '') != 'question_prompt'
                     AND COALESCE(json_extract(message.message_json, '$.itemType'), '') != 'agent_attachment'
                     AND COALESCE(json_extract(message.message_json, '$.itemType'), '') NOT LIKE '${CHAT_VISUAL_ITEM_TYPE_PREFIX}%'
                     AND COALESCE(json_extract(message.message_json, '$.itemType'), '') != 'plan'
                     AND COALESCE(json_extract(message.message_json, '$.itemType'), '') != 'subagents'
                     AND COALESCE(json_extract(message.message_json, '$.itemType'), '') != '${ROUTINE_QUIET_ANSWER_ITEM_TYPE}'
                     AND json_extract(message.message_json, '$.senderAgentId') IS NULL
                   ORDER BY message.created_at DESC, message.ordinal DESC, message.message_id DESC
                   LIMIT 1`,
        )
        .get(threadId),
    );
    const latestJson = row ? optionalStringColumn(row, "latest_message_json") : null;
    const latestMessage = latestJson ? decodeConversationMessageJson(latestJson) : null;
    if (cached) this.#latestReplies.set(threadId, { agentId, revision, message: latestMessage });
    return { activeTurnId, latestMessage };
  }

  findLastConversationMessage(
    agentId: string,
    threadId: string | null,
    matches: (message: ConversationMessage) => boolean,
  ): ConversationMessage | undefined {
    if (!threadId) return;
    const rows = this.#core.statement(
      `SELECT message_json FROM projection_thread_messages
       WHERE thread_id = (SELECT thread_id FROM projection_threads WHERE thread_id = ? AND agent_id = ?)
       ORDER BY ${ORDER_KEY_DESC}`,
    );
    for (const row of rows.iterate(threadId, agentId)) {
      const message = decodeConversationMessageJson(requiredStringColumn(row, "message_json"));
      if (matches(message)) return message;
    }
  }

  readConversationMessages(
    agentId: string,
    threadId: string | null,
    messageIds: readonly string[],
  ): ConversationMessage[] {
    if (!threadId || messageIds.length === 0) return [];
    const placeholders = messageIds.map(() => "?").join(", ");
    return databaseRows(
      this.#core.connection
        .prepare(
          `SELECT message_json FROM projection_thread_messages
           WHERE thread_id = ? AND message_id IN (${placeholders})
           AND EXISTS (SELECT 1 FROM projection_threads AS owner WHERE owner.thread_id = projection_thread_messages.thread_id AND owner.agent_id = ?)
           ORDER BY created_at, ordinal, message_id`,
        )
        .all(threadId, ...messageIds, agentId),
    ).map((row) => decodeConversationMessageJson(requiredStringColumn(row, "message_json")));
  }

  meetingMessages(agentId: string, mainThreadId: string, threadId: string, marker: string): ConversationMessage[] {
    const owned = this.#core
      .statement(
        `SELECT 1 FROM projection_agent_threads AS side
       JOIN projection_threads AS main ON main.agent_id = side.agent_id
       WHERE side.thread_id = ? AND side.agent_id = ? AND side.origin = 'agent'
         AND side.routine_id IS NULL AND side.workflow_id IS NULL AND main.thread_id = ?`,
      )
      .get(threadId, agentId, mainThreadId);
    if (!owned) return [];
    return databaseRows(
      this.#core
        .statement(
          `WITH calls AS MATERIALIZED (
           SELECT json_extract(message_json, '$.replyToMessageId') AS call_id FROM projection_thread_messages
           WHERE thread_id = ? AND author = 'system' AND item_type = 'call-status'
             AND json_extract(message_json, '$.text') = ?
         ), boundary AS (
           SELECT created_at, ordinal, message_id FROM projection_thread_messages
           WHERE thread_id = ? AND author = 'system' AND item_type = ?
           ORDER BY created_at DESC, ordinal DESC, message_id DESC LIMIT 1
         )
         SELECT message_json FROM projection_thread_messages AS m
         WHERE EXISTS (SELECT 1 FROM calls) AND m.thread_id = ? AND m.author = 'system'
           AND m.item_type IN ('call-transcript','call-transcript-speaker','call-status')
           AND json_extract(m.message_json, '$.replyToMessageId') IN (SELECT call_id FROM calls)
           AND NOT EXISTS (SELECT 1 FROM boundary AS b
             WHERE (m.created_at, m.ordinal, m.message_id) <= (b.created_at, b.ordinal, b.message_id))
         ORDER BY m.created_at, m.ordinal, m.message_id`,
        )
        .all(mainThreadId, marker, mainThreadId, CONTEXT_RESET_ITEM_TYPE, mainThreadId),
    ).map((row) => decodeConversationMessageJson(requiredStringColumn(row, "message_json")));
  }

  readConversationMessagesOfItemType(agentId: string, threadId: string, itemType: string): ConversationMessage[] {
    return databaseRows(
      this.#core.connection
        .prepare(
          `SELECT message_json FROM projection_thread_messages INDEXED BY thread_messages_shown_order
           WHERE thread_id = ? AND item_type = ?
           AND EXISTS (SELECT 1 FROM projection_threads AS owner WHERE owner.thread_id = projection_thread_messages.thread_id AND owner.agent_id = ?)
           ORDER BY created_at, ordinal, message_id`,
        )
        .all(threadId, itemType, agentId),
    ).map((row) => decodeConversationMessageJson(requiredStringColumn(row, "message_json")));
  }

  readTurnMessagesOfItemType(
    agentId: string,
    threadId: string,
    turnId: string,
    itemType: string,
    limit: number,
  ): ConversationMessage[] {
    return databaseRows(
      this.#core
        .statement(
          `SELECT message_json FROM projection_thread_messages
           WHERE thread_id = ? AND turn_id = ? AND item_type = ?
           AND EXISTS (SELECT 1 FROM projection_threads AS owner WHERE owner.thread_id = projection_thread_messages.thread_id AND owner.agent_id = ?)
           ORDER BY created_at DESC, ordinal DESC, message_id DESC
           LIMIT ?`,
        )
        .all(threadId, turnId, itemType, agentId, limit),
    ).map((row) => decodeConversationMessageJson(requiredStringColumn(row, "message_json")));
  }

  readConversationRecoveryMessages(
    agentId: string,
    threadId: string | null,
    activeTurnId: string | null,
  ): ConversationMessage[] {
    if (!threadId) return [];
    const rows = databaseRows(
      this.#core
        .statement(
          `SELECT message_json FROM projection_thread_messages
           WHERE thread_id = ?
             AND EXISTS (SELECT 1 FROM projection_threads AS owner WHERE owner.thread_id = projection_thread_messages.thread_id AND owner.agent_id = ?)
             AND (
               (? IS NOT NULL AND turn_id = ? AND status = 'streaming')
               OR message_json GLOB '*"questionPrompt"*'
                  AND json_type(message_json, '$.questionPrompt.resolution') = 'null'
                  AND json_type(message_json, '$.questionPrompt') = 'object'
               OR message_json GLOB '*"nearPayment"*'
                  AND json_extract(message_json, '$.nearPayment.state') = 'sending'
               OR message_json GLOB '*"subagents"*'
                  AND json_extract(message_json, '$.itemType') = 'subagents'
                  AND EXISTS (
                    SELECT 1 FROM json_each(message_json, '$.subagents')
                    WHERE json_extract(value, '$.status') = 'running'
                  )
             )
           ORDER BY created_at, ordinal, message_id`,
        )
        .all(threadId, agentId, activeTurnId, activeTurnId),
    );
    return rows.map((row) => decodeConversationMessageJson(requiredStringColumn(row, "message_json")));
  }

  readConversationMetadata(agentId: string, threadId: string | null, options: ConversationMarkerExclusions) {
    const thread = threadId ? this.#thread(agentId, threadId) : null;
    const extent = thread && threadId ? this.#threadExtent(threadId, options) : null;
    return {
      agentId,
      threadId,
      activeTurnId: thread?.active_turn_id ?? null,
      revision: thread?.last_event_sequence ?? 0,
      messageCount: extent?.keyedCount ?? 0,
      oldestAt: extent?.oldestAt ?? null,
    };
  }

  #readWindow(
    agentId: string,
    threadId: string | null,
    anchor: ConversationPageAnchor,
    requestedLimit: number,
    options: ConversationMarkerExclusions,
  ): { snapshot: ConversationSnapshot; rows: DynamicRecord[] } {
    const limit = threadId ? pageLimit(requestedLimit) : 0;
    const thread = threadId ? this.#thread(agentId, threadId) : null;
    const rows = thread && threadId ? this.#conversationPageRows(threadId, anchor, limit, options) : [];
    return {
      snapshot: {
        agentId,
        threadId,
        activeTurnId: thread?.active_turn_id ?? null,
        revision: thread?.last_event_sequence ?? 0,
        messages: rows.map((row) => decodeConversationMessageJson(requiredStringColumn(row, "message_json"))),
      },
      rows,
    };
  }

  readLatestConversation(agentId: string, threadId: string | null, limit = PAGE_MESSAGE_LIMIT): ConversationSnapshot {
    return this.#readWindow(agentId, threadId, { type: "latest" }, limit, {}).snapshot;
  }

  readConversationPage(
    agentId: string,
    threadId: string | null,
    anchor: ConversationPageAnchor = { type: "latest" },
    requestedLimit = 50,
    options: ConversationPageOptions = {},
  ): ConversationPage {
    const { snapshot, rows } = this.#readWindow(agentId, threadId, anchor, requestedLimit, options);
    if (!threadId) return { ...snapshot, references: {}, pageInfo: { hasOlder: false, olderCursor: null } };
    const { messages } = snapshot;
    const messageIds = new Set(messages.map((message) => message.id));
    const referenceIdSet = new Set<string>();
    for (const message of messages) {
      const referenceId = message.replyToMessageId;
      if (referenceId && !messageIds.has(referenceId)) referenceIdSet.add(referenceId);
    }
    const referenceIds = [...referenceIdSet];
    const references: Record<string, ConversationMessage> = {};
    if (referenceIds.length > 0) {
      const referenceRows = databaseRows(
        this.#core
          .statement(
            `SELECT message_id, message_json FROM projection_thread_messages
             WHERE thread_id = ? AND message_id IN (SELECT value FROM json_each(?))
             ${conversationMarkerSqlFilter(options)}`,
          )
          .all(threadId, JSON.stringify(referenceIds)),
      );
      for (const row of referenceRows) {
        references[requiredStringColumn(row, "message_id")] = decodeConversationMessageJson(
          requiredStringColumn(row, "message_json"),
        );
      }
    }
    return {
      ...snapshot,
      references,
      pageInfo: this.#pageInfo(threadId, rows, anchor, options),
    };
  }

  #pageInfo(
    threadId: string,
    rows: readonly DynamicRecord[],
    anchor: ConversationPageAnchor,
    options: ConversationPageOptions,
  ): ConversationPageInfo {
    const first = rows[0];
    if (!first) return { hasOlder: false, olderCursor: null };
    if (options.history === "cursor") {
      const cursor = conversationRowCursor(first);
      const hasOlder = this.#hasMessage(threadId, cursor, "<", options);
      return { hasOlder, olderCursor: hasOlder ? encodePageCursor(cursor) : null };
    }
    const older =
      anchor.type === "latest"
        ? this.#latestRowsBefore(threadId, rows, options)
        : this.#conversationRowsBefore(threadId, conversationRowCursor(first), options);
    const hasOlder = older.count > 0;
    return {
      hasOlder,
      olderCursor: hasOlder ? encodePageCursor(conversationRowCursor(first)) : null,
      ...(hasOlder ? { olderCount: older.count } : {}),
      ...(older.oldestAt ? { oldestAt: older.oldestAt } : {}),
    };
  }

  conversationCursorAt(threadId: string, messageId: string): string | null {
    const row = this.#messageOrderRow(threadId, messageId);
    return row ? encodePageCursor(conversationRowCursor(row)) : null;
  }

  conversationHasBefore(threadId: string, messageId: string, options: ConversationMarkerExclusions = {}): boolean {
    const row = this.#messageOrderRow(threadId, messageId);
    return row !== null && this.#hasMessage(threadId, conversationRowCursor(row), "<", options);
  }

  conversationHasAfter(threadId: string, messageId: string, options: ConversationMarkerExclusions = {}): boolean {
    const row = this.#messageOrderRow(threadId, messageId);
    return row !== null && this.#hasMessage(threadId, conversationRowCursor(row), ">", options);
  }

  #hasMessage(
    threadId: string,
    cursor: ConversationPageCursor,
    comparison: "<" | ">",
    options: ConversationMarkerExclusions,
  ): boolean {
    const next = databaseRow(
      this.#core
        .statement(
          `${ORDERED_THREAD_MESSAGES}
           SELECT 1 AS found FROM ordered
           WHERE (${ORDER_KEY_COLUMNS}) ${comparison} (?, ?, ?, ?, ?, ?, ?)
           ${conversationMarkerSqlFilter(options)}
           ORDER BY ${comparison === "<" ? ORDER_KEY_DESC : ORDER_KEY_COLUMNS}
           LIMIT 1`,
        )
        .get(threadId, ...pageKeyValues(cursor)),
    );
    return next !== null;
  }

  #messageOrderRow(threadId: string, messageId: string): DynamicRecord | null {
    return databaseRow(
      this.#core
        .statement(
          `${ORDERED_THREAD_MESSAGES}
           SELECT ${ORDER_KEY_COLUMNS} FROM ordered WHERE message_id = ?`,
        )
        .get(threadId, messageId),
    );
  }

  supportedConversationCursor(
    threadId: string,
    throughMessageId: string | null,
    options: ConversationMarkerExclusions = {},
  ): string | null {
    if (!throughMessageId) return null;
    const boundary = databaseRow(
      this.#core
        .statement(
          `${ORDERED_THREAD_MESSAGES}
           SELECT ${ORDER_KEY_COLUMNS} FROM ordered WHERE message_id = ?`,
        )
        .get(threadId, throughMessageId),
    );
    if (!boundary) return null;
    const row = databaseRow(
      this.#core
        .statement(
          `${ORDERED_THREAD_MESSAGES}
           SELECT message_id FROM ordered
           WHERE (${ORDER_KEY_COLUMNS}) <= (?, ?, ?, ?, ?, ?, ?)
             ${conversationMarkerSqlFilter(options)}
           ORDER BY ${ORDER_KEY_DESC}
           LIMIT 1`,
        )
        .get(threadId, ...pageKeyValues(conversationRowCursor(boundary))),
    );
    return row ? requiredStringColumn(row, "message_id") : null;
  }

  prepareMessageSearch(
    query: string,
    agentId?: string,
    cursor?: string,
    requestedLimit = 100,
    includeSideThreads = false,
    excludedAgentIds: ReadonlySet<string> = new Set(),
  ): MessageSearchPlan | null {
    const normalized = normalizeSearchQuery(query);
    if (!normalized) return null;
    const limit = pageLimit(requestedLimit);
    const offset = cursor ? decodeSearchCursor(cursor) : 0;
    return {
      normalized,
      agentId: agentId || null,
      limit,
      offset,
      includeSideThreads,
      excludedAgentIds: [...excludedAgentIds],
      useIndex: searchTermCanUseIndex(normalized) && this.isMessageSearchReady(),
    };
  }

  searchConversationMessages(
    query: string,
    agentId?: string,
    cursor?: string,
    requestedLimit = 100,
    includeSideThreads = false,
    excludedAgentIds: ReadonlySet<string> = new Set(),
  ): ConversationSearchPage {
    const plan = this.prepareMessageSearch(
      query,
      agentId,
      cursor,
      requestedLimit,
      includeSideThreads,
      excludedAgentIds,
    );
    return plan ? runMessageSearch(this.#core.connection, plan) : emptySearchPage();
  }

  searchConversationFiles(
    query: string,
    cursor?: string,
    requestedLimit = 50,
    excludedAgentIds: ReadonlySet<string> = new Set(),
  ): ConversationFileSearchPage {
    const normalized = query.trim().replace(/\s+/g, " ").toLocaleLowerCase();
    const limit = pageLimit(requestedLimit);
    const offset = cursor ? decodeSearchCursor(cursor) : 0;
    const threadId = "substr(attachment.owner_id, 1, instr(attachment.owner_id, ':') - 1)";
    const messageId = "substr(attachment.owner_id, instr(attachment.owner_id, ':') + 1)";
    const nameFilter = normalized
      ? `AND ${LOWERCASE_FUNCTION}(${COLLAPSE_WHITESPACE_FUNCTION}(attachment.name)) LIKE ? ESCAPE '\\'`
      : "";
    const exclusion = agentExclusion(excludedAgentIds);
    const parameters = [...(normalized ? [`%${escapeLike(normalized)}%`] : []), ...exclusion.parameters];
    const rows = databaseRows(
      this.#core.connection
        .prepare(
          `SELECT thread.agent_id, message.message_id, attachment.created_at, attachment.metadata_json
           FROM projection_attachments attachment
           JOIN projection_threads thread ON thread.thread_id = ${threadId}
           JOIN projection_thread_messages message
             ON message.thread_id = thread.thread_id AND message.message_id = ${messageId}
           WHERE attachment.owner_kind = 'thread-message'
             AND instr(attachment.owner_id, ':') > 1
             AND COALESCE(json_extract(message.message_json, '$.delivery.status'), '') NOT IN ('queued', 'cancelled')
             ${nameFilter}
             ${exclusion.sql}
             ${SIDE_THREAD_EXCLUSION}
           ORDER BY attachment.created_at DESC, attachment.attachment_id DESC
           LIMIT ? OFFSET ?`,
        )
        .all(...parameters, limit + 1, offset),
    );
    const hasMore = rows.length > limit;
    const results = rows.slice(0, limit).flatMap((row): ConversationFileSearchResult[] => {
      const attachment = JSON.parse(requiredStringColumn(row, "metadata_json"));
      if (!isAttachmentSummary(attachment)) return [];
      return [
        {
          agentId: requiredStringColumn(row, "agent_id"),
          messageId: requiredStringColumn(row, "message_id"),
          createdAt: requiredStringColumn(row, "created_at"),
          attachment,
        },
      ];
    });
    return { results, nextCursor: hasMore ? encodeSearchCursor(offset + limit) : null };
  }

  #conversationPageRows(
    threadId: string,
    anchor: ConversationPageAnchor,
    limit: number,
    exclusions: ConversationMarkerExclusions,
  ): DynamicRecord[] {
    const rows = this.#conversationPageKeys(threadId, anchor, limit, exclusions);
    if (rows.length === 0) return [];
    const json = new Map(
      databaseRows(
        this.#core
          .statement(
            `SELECT message_id, message_json FROM projection_thread_messages
             WHERE thread_id = ? AND message_id IN (SELECT value FROM json_each(?))`,
          )
          .all(threadId, JSON.stringify(rows.map((row) => requiredStringColumn(row, "message_id")))),
      ).map((row) => [requiredStringColumn(row, "message_id"), requiredStringColumn(row, "message_json")]),
    );
    return rows.map((row) => ({ ...row, message_json: json.get(requiredStringColumn(row, "message_id")) }));
  }

  #conversationPageKeys(
    threadId: string,
    anchor: ConversationPageAnchor,
    limit: number,
    exclusions: ConversationMarkerExclusions,
  ): DynamicRecord[] {
    const routineFilter = conversationMarkerSqlFilter(exclusions);
    if (anchor.type === "latest") {
      const rows = databaseRows(
        this.#core
          .statement(
            `${ORDERED_THREAD_MESSAGES}
             SELECT ${ORDER_KEY_COLUMNS} FROM ordered
             WHERE 1 = 1 ${routineFilter}
             ORDER BY ${ORDER_KEY_DESC} LIMIT ?`,
          )
          .all(threadId, PAGE_MESSAGE_LIMIT + 1),
      );
      return wholeGroups(rows, limit, PAGE_MESSAGE_LIMIT).reverse();
    }
    if (anchor.type === "before") {
      const cursor = this.#pageCursor(threadId, anchor.cursor);
      const rows = databaseRows(
        this.#core
          .statement(
            `${ORDERED_THREAD_MESSAGES}
             SELECT ${ORDER_KEY_COLUMNS} FROM ordered
             WHERE (${ORDER_KEY_COLUMNS}) < (?, ?, ?, ?, ?, ?, ?)
             ${routineFilter}
             ORDER BY ${ORDER_KEY_DESC} LIMIT ?`,
          )
          .all(threadId, ...pageKeyValues(cursor), PAGE_MESSAGE_LIMIT + 1),
      );
      return wholeGroups(rows, limit, PAGE_MESSAGE_LIMIT).reverse();
    }
    const anchorRow = databaseRow(
      this.#core
        .statement(
          `${ORDERED_THREAD_MESSAGES}
           SELECT ${ORDER_KEY_COLUMNS} FROM ordered
           WHERE message_id = ? ${routineFilter}`,
        )
        .get(threadId, anchor.messageId),
    );
    if (!anchorRow) return [];
    const anchorKey = pageKeyValues(conversationRowCursor(anchorRow));
    const newerRows = databaseRows(
      this.#core
        .statement(
          `${ORDERED_THREAD_MESSAGES}
           SELECT ${ORDER_KEY_COLUMNS} FROM ordered
           WHERE (${ORDER_KEY_COLUMNS}) > (?, ?, ?, ?, ?, ?, ?)
           ${routineFilter}
           ORDER BY ${ORDER_KEY_COLUMNS} LIMIT ?`,
        )
        .all(threadId, ...anchorKey, PAGE_MESSAGE_LIMIT + 1),
    );
    const anchorGroupId = requiredStringColumn(anchorRow, "group_id");
    const rowsAfterInTurn = newerRows.findIndex((row) => requiredStringColumn(row, "group_id") !== anchorGroupId);
    const reserved = Math.max(
      Math.min(rowsAfterInTurn < 0 ? newerRows.length : rowsAfterInTurn, PAGE_MESSAGE_LIMIT - 1),
      Math.ceil(limit / 2),
    );
    const olderCap = PAGE_MESSAGE_LIMIT - reserved;
    const olderRows = databaseRows(
      this.#core
        .statement(
          `${ORDERED_THREAD_MESSAGES}
           SELECT ${ORDER_KEY_COLUMNS} FROM ordered
           WHERE (${ORDER_KEY_COLUMNS}) <= (?, ?, ?, ?, ?, ?, ?)
           ${routineFilter}
           ORDER BY ${ORDER_KEY_DESC} LIMIT ?`,
        )
        .all(threadId, ...anchorKey, olderCap + 1),
    );
    const older = wholeGroups(olderRows, Math.floor(limit / 2) + 1, olderCap).reverse();
    return [...older, ...wholeGroups(newerRows, Math.max(limit - older.length, 1), PAGE_MESSAGE_LIMIT - older.length)];
  }

  #pageCursor(threadId: string, value: string): ConversationPageCursor {
    const cursor = decodeConversationCursor(value);
    if (cursor.version === 2) return cursor;
    const row = databaseRow(
      this.#core
        .statement(
          `${ORDERED_THREAD_MESSAGES}
           SELECT group_start, group_first, group_id, turn_rank FROM ordered WHERE message_id = ?`,
        )
        .get(threadId, cursor.messageId),
    );
    return {
      ...cursor,
      version: 2,
      groupStart: row ? requiredStringColumn(row, "group_start") : cursor.createdAt,
      groupFirst: row ? requiredNumberColumn(row, "group_first") : cursor.ordinal,
      groupId: row ? requiredStringColumn(row, "group_id") : `message:${cursor.messageId}`,
      turnRank: row ? requiredNumberColumn(row, "turn_rank") : 0,
    };
  }

  #latestRowsBefore(
    threadId: string,
    rows: readonly DynamicRecord[],
    exclusions: ConversationMarkerExclusions,
  ): { count: number; oldestAt: string | null } {
    const extent = this.#threadExtent(threadId, exclusions);
    const keyedRows = rows.filter((row) => optionalStringColumn(row, "group_start") !== null).length;
    return { count: Math.max(extent.keyedCount - keyedRows, 0), oldestAt: extent.oldestAt };
  }

  #threadExtent(threadId: string, exclusions: ConversationMarkerExclusions): Omit<ThreadExtent, "sequence"> {
    const routineFilter = conversationMarkerSqlFilter(exclusions);
    const key = `${threadId}\n${routineFilter}`;
    const sequence = this.#core.connection.isTransaction ? null : this.threadMessageChangeSequence(threadId);
    const known = sequence === null ? undefined : this.#threadExtents.get(key);
    if (known && known.sequence === sequence) return known;
    const row = databaseRow(
      this.#core
        .statement(
          `SELECT COUNT(group_start) AS keyed_count,
             (SELECT created_at FROM projection_thread_messages WHERE thread_id = ? ${routineFilter}
              ORDER BY created_at, ordinal, message_id LIMIT 1) AS oldest_at
           FROM projection_thread_messages
           WHERE thread_id = ? ${routineFilter}`,
        )
        .get(threadId, threadId),
    );
    const extent = {
      keyedCount: row ? requiredNumberColumn(row, "keyed_count") : 0,
      oldestAt: row ? optionalStringColumn(row, "oldest_at") : null,
    };
    if (sequence === null) return extent;
    if (this.#threadExtents.size >= THREAD_EXTENT_CACHE_LIMIT) this.#threadExtents.clear();
    this.#threadExtents.set(key, { sequence, ...extent });
    return extent;
  }

  #conversationRowsBefore(
    threadId: string,
    cursor: ConversationPageCursor,
    exclusions: ConversationMarkerExclusions,
  ): { count: number; oldestAt: string | null } {
    if (this.#nearerNewest(threadId, cursor.ordinal)) return this.#rowsBeforeFromNewest(threadId, cursor, exclusions);
    const routineFilter = conversationMarkerSqlFilter(exclusions);
    const row = databaseRow(
      this.#core
        .statement(
          `${ORDERED_THREAD_MESSAGES}
           SELECT COUNT(*) AS older_count,
             (SELECT created_at FROM projection_thread_messages WHERE thread_id = ? ${routineFilter}
              ORDER BY created_at, ordinal, message_id LIMIT 1) AS oldest_at
           FROM ordered
           WHERE (${ORDER_KEY_COLUMNS}) < (?, ?, ?, ?, ?, ?, ?)
           ${routineFilter}`,
        )
        .get(threadId, threadId, ...pageKeyValues(cursor)),
    );
    return {
      count: row ? requiredNumberColumn(row, "older_count") : 0,
      oldestAt: row ? optionalStringColumn(row, "oldest_at") : null,
    };
  }

  #nearerNewest(threadId: string, ordinal: number): boolean {
    const row = databaseRow(
      this.#core
        .statement(
          `SELECT (SELECT MIN(ordinal) FROM projection_thread_messages WHERE thread_id = ?) AS first_ordinal,
             (SELECT MAX(ordinal) FROM projection_thread_messages WHERE thread_id = ?) AS last_ordinal`,
        )
        .get(threadId, threadId),
    );
    const first = row ? optionalNumberColumn(row, "first_ordinal") : null;
    const last = row ? optionalNumberColumn(row, "last_ordinal") : null;
    return first !== null && last !== null && last - ordinal < ordinal - first;
  }

  #rowsBeforeFromNewest(
    threadId: string,
    cursor: ConversationPageCursor,
    exclusions: ConversationMarkerExclusions,
  ): { count: number; oldestAt: string | null } {
    const extent = this.#threadExtent(threadId, exclusions);
    const row = databaseRow(
      this.#core
        .statement(
          `${ORDERED_THREAD_MESSAGES}
           SELECT COUNT(*) AS newer_count FROM ordered
           WHERE (${ORDER_KEY_COLUMNS}) >= (?, ?, ?, ?, ?, ?, ?)
           ${conversationMarkerSqlFilter(exclusions)}`,
        )
        .get(threadId, ...pageKeyValues(cursor)),
    );
    const newer = row ? requiredNumberColumn(row, "newer_count") : 0;
    return { count: Math.max(extent.keyedCount - newer, 0), oldestAt: extent.oldestAt };
  }
}

export const ORDERED_THREAD_MESSAGES = `WITH ordered AS (
  SELECT created_at, ordinal, message_id, author, item_type, group_start, group_first, group_id, turn_rank
  FROM projection_thread_messages WHERE thread_id = ?
)`;
export const ORDER_KEY_COLUMNS = "group_start, group_first, group_id, turn_rank, created_at, ordinal, message_id";
export const ORDER_KEY_DESC =
  "group_start DESC, group_first DESC, group_id DESC, turn_rank DESC, created_at DESC, ordinal DESC, message_id DESC";

const PAGE_MESSAGE_LIMIT = 100;

function wholeGroups(rows: readonly DynamicRecord[], target: number, cap: number): DynamicRecord[] {
  const taken: DynamicRecord[] = [];
  let start = 0;
  while (start < rows.length && taken.length < target) {
    const groupId = requiredStringColumn(rows[start] ?? {}, "group_id");
    let end = start + 1;
    while (end < rows.length && requiredStringColumn(rows[end] ?? {}, "group_id") === groupId) end += 1;
    if (end > cap) {
      if (taken.length === 0) taken.push(...rows.slice(0, cap));
      break;
    }
    taken.push(...rows.slice(start, end));
    start = end;
  }
  return taken;
}

interface ConversationPageCursor {
  version: 2;
  groupStart: string;
  groupFirst: number;
  groupId: string;
  turnRank: number;
  createdAt: string;
  ordinal: number;
  messageId: string;
}

type ConversationPageCursorV1 = Omit<
  ConversationPageCursor,
  "version" | "groupStart" | "groupFirst" | "groupId" | "turnRank"
> & {
  version: 1;
};

function pageLimit(value: number): number {
  if (!Number.isInteger(value) || value < 1) throw new Error("The conversation page limit is invalid.");
  return Math.min(value, PAGE_MESSAGE_LIMIT);
}

function conversationRowCursor(row: DynamicRecord): ConversationPageCursor {
  return {
    version: 2,
    groupStart: requiredStringColumn(row, "group_start"),
    groupFirst: requiredNumberColumn(row, "group_first"),
    groupId: requiredStringColumn(row, "group_id"),
    turnRank: requiredNumberColumn(row, "turn_rank"),
    createdAt: requiredStringColumn(row, "created_at"),
    ordinal: requiredNumberColumn(row, "ordinal"),
    messageId: requiredStringColumn(row, "message_id"),
  };
}

function pageKeyValues(cursor: ConversationPageCursor): [string, number, string, number, string, number, string] {
  return [
    cursor.groupStart,
    cursor.groupFirst,
    cursor.groupId,
    cursor.turnRank,
    cursor.createdAt,
    cursor.ordinal,
    cursor.messageId,
  ];
}

export function conversationMarkerSqlFilter(exclusions: ConversationMarkerExclusions): string {
  return [
    `AND COALESCE(item_type, '') NOT IN ('${AGENT_WELCOME_ITEM_TYPE}', '${CHANNEL_RESUME_ITEM_TYPE}')`,
    exclusions.excludeRoutineEvents
      ? `AND COALESCE(item_type, '') NOT LIKE '${SKILL_EVENT_ITEM_TYPE_PREFIX}%' AND COALESCE(item_type, '') NOT LIKE '${ROUTINE_EVENT_ITEM_TYPE_PREFIX}%' AND COALESCE(item_type, '') NOT LIKE '${MARKETPLACE_SUGGESTION_ITEM_TYPE_PREFIX}%'`
      : "",
    exclusions.excludeRoutineRunEvents
      ? `AND COALESCE(item_type, '') NOT LIKE '${ROUTINE_RUN_EVENT_ITEM_TYPE_PREFIX}%'`
      : "",
    exclusions.excludeHostedSiteEvents
      ? `AND COALESCE(item_type, '') NOT LIKE '${HOSTED_SITE_EVENT_ITEM_TYPE_PREFIX}%'`
      : "",
    exclusions.excludeRoutineQuietAnswers ? `AND COALESCE(item_type, '') != '${ROUTINE_QUIET_ANSWER_ITEM_TYPE}'` : "",
    exclusions.excludeSettingLinks ? `AND COALESCE(item_type, '') NOT LIKE '${SETTING_LINK_ITEM_TYPE_PREFIX}%'` : "",
    exclusions.excludeDashboardPageEvents
      ? `AND COALESCE(item_type, '') NOT LIKE '${DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX}%'`
      : "",
    exclusions.excludeCustomWidgetEvents
      ? `AND COALESCE(item_type, '') NOT LIKE '${CUSTOM_WIDGET_EVENT_ITEM_TYPE_PREFIX}%'`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function encodePageCursor(cursor: ConversationPageCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

function decodeConversationCursor(value: string): ConversationPageCursor | ConversationPageCursorV1 {
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (
      !isDynamicRecord(parsed) ||
      (parsed.version !== 1 && parsed.version !== 2) ||
      !isString(parsed.createdAt) ||
      !isNumber(parsed.ordinal) ||
      !Number.isInteger(parsed.ordinal) ||
      !isString(parsed.messageId)
    ) {
      throw new Error("invalid cursor");
    }
    const row = { createdAt: parsed.createdAt, ordinal: parsed.ordinal, messageId: parsed.messageId };
    if (parsed.version === 1) return { version: 1, ...row };
    if (
      !isString(parsed.groupStart) ||
      !isNumber(parsed.groupFirst) ||
      !Number.isInteger(parsed.groupFirst) ||
      !isString(parsed.groupId) ||
      !isNumber(parsed.turnRank) ||
      !Number.isInteger(parsed.turnRank)
    ) {
      throw new Error("invalid cursor");
    }
    return {
      version: 2,
      groupStart: parsed.groupStart,
      groupFirst: parsed.groupFirst,
      groupId: parsed.groupId,
      turnRank: parsed.turnRank,
      ...row,
    };
  } catch {
    throw new Error("The conversation page cursor is invalid.");
  }
}
