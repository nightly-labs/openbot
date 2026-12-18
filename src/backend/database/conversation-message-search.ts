import type { DatabaseSync } from "node:sqlite";
import { CUSTOM_WIDGET_EVENT_ITEM_TYPE_PREFIX } from "@openbot/contracts/custom-widgets";
import { GOOGLE_APPS_STOP_ITEM_TYPE_PREFIX } from "@openbot/contracts/google-apps-stop-events";
import type { ConversationSearchPage } from "@openbot/contracts/ipc";
import {
  AGENT_WELCOME_ITEM_TYPE,
  CHANNEL_RESUME_ITEM_TYPE,
  DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX,
  HOSTED_SITE_EVENT_ITEM_TYPE_PREFIX,
  MARKETPLACE_SUGGESTION_ITEM_TYPE_PREFIX,
  PLAN_CONTINUATION_ITEM_TYPE,
  ROUTINE_EVENT_ITEM_TYPE_PREFIX,
  ROUTINE_QUIET_ANSWER_ITEM_TYPE,
  ROUTINE_RUN_EVENT_ITEM_TYPE_PREFIX,
  SETTING_LINK_ITEM_TYPE_PREFIX,
  SKILL_EVENT_ITEM_TYPE_PREFIX,
} from "@openbot/contracts/ipc";
import { isDynamicRecord, isNumber } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source-english";
import {
  databaseRows,
  decodeConversationMessageJson,
  optionalStringColumn,
  requiredNumberColumn,
  requiredStringColumn,
} from "./database-rows";
import { COLLAPSE_WHITESPACE_FUNCTION } from "./text-functions";

export interface MessageSearchPlan {
  readonly normalized: string;
  readonly agentId: string | null;
  readonly limit: number;
  readonly offset: number;
  readonly includeSideThreads: boolean;
  readonly excludedAgentIds: readonly string[];
  readonly useIndex: boolean;
}

export function emptySearchPage(): ConversationSearchPage {
  return { results: [], total: 0, nextCursor: null };
}

export const SEARCH_LIVE_FUNCTION = "openbot_search_live";

const SEARCH_LIVE_CHECK_EVERY_ROWS = 256;

const INDEXED_OR_PENDING_CANDIDATES = `
  SELECT indexed_message.rowid FROM thread_message_search
  JOIN thread_message_search_map fts_map ON fts_map.search_rowid = thread_message_search.rowid
  JOIN projection_thread_messages indexed_message
    ON indexed_message.thread_id = fts_map.thread_id AND indexed_message.message_id = fts_map.message_id
  WHERE thread_message_search.text MATCH ?
  UNION
  SELECT queued_message.rowid FROM thread_message_search_pending pending
  JOIN projection_thread_messages queued_message
    ON queued_message.thread_id = pending.thread_id AND queued_message.message_id = pending.message_id
  WHERE queued_message.status IS NOT 'streaming'`;

const NEXT_STEP_NOTICE = sourceText("status.agent.nextStepContinues", { current: "*", limit: "*" });

const CHANNEL_THREAD_EXCLUSION = "AND message.thread_id NOT IN (SELECT thread_id FROM projection_channel_contexts)";
export const SIDE_THREAD_EXCLUSION = `${CHANNEL_THREAD_EXCLUSION}
             AND message.thread_id NOT IN (SELECT thread_id FROM projection_agent_threads)`;
const ARCHIVED_SIDE_THREAD_EXCLUSION = `${CHANNEL_THREAD_EXCLUSION}
             AND message.thread_id NOT IN (SELECT thread_id FROM projection_agent_threads WHERE archived_at IS NOT NULL)`;

export function normalizeSearchQuery(query: string): string {
  return query.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

function longestSearchTerm(normalized: string): string {
  return normalized.split(" ").reduce((longest, term) => (term.length > longest.length ? term : longest));
}

export function searchTermCanUseIndex(normalized: string): boolean {
  return [...longestSearchTerm(normalized)].length >= 3;
}

export function runMessageSearch(
  db: DatabaseSync,
  plan: MessageSearchPlan,
  options: { checkLive?: boolean } = {},
): ConversationSearchPage {
  const { normalized, limit, offset } = plan;
  const pattern = `%${escapeLike(normalized)}%`;
  const storedText = "json_extract(message.message_json, '$.text')";
  const textMatch = `LOWER(${storedText}) LIKE ? ESCAPE '\\'`;
  const terms = normalized.split(" ");
  const longestTerm = longestSearchTerm(normalized);
  const ftsPhrase = plan.useIndex ? `"${longestTerm.replaceAll('"', '""')}"` : null;
  const ftsFilter = plan.useIndex ? `message.rowid IN (${INDEXED_OR_PENDING_CANDIDATES}) AND ` : "";
  const textFilter =
    terms.length > 1
      ? `${ftsFilter}${textMatch} AND LOWER(${COLLAPSE_WHITESPACE_FUNCTION}(${storedText})) LIKE ? ESCAPE '\\'`
      : `${ftsFilter}${textMatch}`;
  const textParameters = [
    ...(ftsPhrase === null ? [] : [ftsPhrase]),
    ...(terms.length > 1 ? [`%${escapeLike(longestTerm)}%`, pattern] : [pattern]),
  ];
  const exclusion = agentExclusion(plan.excludedAgentIds);
  const filter = `${plan.agentId ? "AND thread.agent_id = ?" : ""} ${exclusion.sql}`;
  const liveCheck = options.checkLive
    ? `(message.rowid % ${SEARCH_LIVE_CHECK_EVERY_ROWS} != 0 OR ${SEARCH_LIVE_FUNCTION}(message.rowid)) AND `
    : "";
  const parameters = [
    ...textParameters,
    NEXT_STEP_NOTICE,
    ...(plan.agentId ? [plan.agentId] : []),
    ...exclusion.parameters,
  ];
  const rows = databaseRows(
    db
      .prepare(
        `WITH matches AS MATERIALIZED (
             SELECT message.rowid AS message_rowid, thread.agent_id, message.created_at, message.ordinal, message.message_id
             FROM projection_thread_messages message
             JOIN projection_threads thread ON thread.thread_id = message.thread_id
             WHERE ${liveCheck}${textFilter}
               AND message.status IS NOT 'streaming'
               AND COALESCE(json_extract(message.message_json, '$.delivery.status'), '') NOT IN ('queued', 'cancelled')
               AND NOT (message.item_type IS '${PLAN_CONTINUATION_ITEM_TYPE}'
                 AND message.author = 'system' AND message.status = 'completed'
                 AND json_extract(message.message_json, '$.source') IS 'system'
                 AND ${storedText} GLOB ?)
               AND COALESCE(message.item_type, '') NOT IN ('commentary', '${ROUTINE_QUIET_ANSWER_ITEM_TYPE}', '${AGENT_WELCOME_ITEM_TYPE}', '${CHANNEL_RESUME_ITEM_TYPE}')
               AND COALESCE(message.item_type, '') NOT LIKE '${SKILL_EVENT_ITEM_TYPE_PREFIX}%' AND COALESCE(message.item_type, '') NOT LIKE '${ROUTINE_EVENT_ITEM_TYPE_PREFIX}%'
               AND COALESCE(message.item_type, '') NOT LIKE '${ROUTINE_RUN_EVENT_ITEM_TYPE_PREFIX}%'
               AND COALESCE(message.item_type, '') NOT LIKE '${HOSTED_SITE_EVENT_ITEM_TYPE_PREFIX}%'
               AND COALESCE(message.item_type, '') NOT LIKE '${MARKETPLACE_SUGGESTION_ITEM_TYPE_PREFIX}%'
               AND COALESCE(message.item_type, '') NOT LIKE '${SETTING_LINK_ITEM_TYPE_PREFIX}%'
               AND COALESCE(message.item_type, '') NOT LIKE '${GOOGLE_APPS_STOP_ITEM_TYPE_PREFIX}%'
               AND COALESCE(message.item_type, '') NOT LIKE '${DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX}%'
               AND COALESCE(message.item_type, '') NOT LIKE '${CUSTOM_WIDGET_EVENT_ITEM_TYPE_PREFIX}%'
               AND json_extract(message.message_json, '$.routine') IS NULL
               ${plan.includeSideThreads ? ARCHIVED_SIDE_THREAD_EXCLUSION : SIDE_THREAD_EXCLUSION}
               ${filter}
           )
           SELECT counted.count, page.agent_id, message.message_json,
             COALESCE(side.legacy_task_id, side.thread_id) AS task_id
           FROM (SELECT COUNT(*) AS count FROM matches) counted
           LEFT JOIN (
             SELECT * FROM matches
             ORDER BY created_at DESC, ordinal DESC, message_id DESC
             LIMIT ? OFFSET ?
           ) page
           LEFT JOIN projection_thread_messages message ON message.rowid = page.message_rowid
           LEFT JOIN projection_agent_threads side ON side.thread_id = message.thread_id
           ORDER BY page.created_at DESC, page.ordinal DESC, page.message_id DESC`,
      )
      .all(...parameters, limit, offset),
  );
  const total = rows[0] ? requiredNumberColumn(rows[0], "count") : 0;
  const results = rows.flatMap((row) => {
    const messageJson = optionalStringColumn(row, "message_json");
    if (messageJson === null) return [];
    const taskId = optionalStringColumn(row, "task_id");
    return [
      {
        agentId: requiredStringColumn(row, "agent_id"),
        message: decodeConversationMessageJson(messageJson),
        ...(taskId === null ? {} : { taskId }),
      },
    ];
  });
  const nextOffset = offset + results.length;
  return {
    results,
    total,
    nextCursor: nextOffset < total ? encodeSearchCursor(nextOffset) : null,
  };
}

export function encodeSearchCursor(offset: number): string {
  return Buffer.from(JSON.stringify({ version: 1, offset }), "utf8").toString("base64url");
}

export function decodeSearchCursor(value: string): number {
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (
      !isDynamicRecord(parsed) ||
      parsed.version !== 1 ||
      !isNumber(parsed.offset) ||
      !Number.isSafeInteger(parsed.offset) ||
      parsed.offset < 0
    ) {
      throw new Error("invalid cursor");
    }
    return parsed.offset;
  } catch {
    throw new Error("The conversation search cursor is invalid.");
  }
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export function agentExclusion(excludedAgentIds: Iterable<string>): { sql: string; parameters: string[] } {
  const ids = [...excludedAgentIds];
  if (ids.length === 0) return { sql: "", parameters: [] };
  return {
    sql: "AND thread.agent_id NOT IN (SELECT value FROM json_each(?))",
    parameters: [JSON.stringify(ids)],
  };
}
