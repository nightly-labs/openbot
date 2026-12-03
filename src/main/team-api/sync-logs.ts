import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  CHANNEL_CHATS_CAPABILITY,
  type ChannelPage,
  type ConversationMessage,
  type ConversationPage,
  type ConversationPageAnchor,
  canAdministerServer,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { TEAM_HISTORY_EXTENT_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import { SETTING_LINK_MARKERS_CAPABILITY } from "@openbot/contracts/team-protocol/setting-link-markers-v1";
import { SYNC_SNAPSHOT_KEY } from "@openbot/contracts/team-protocol/sync-collections";
import { SYNC_LOG_META_CAPABILITY } from "@openbot/contracts/team-protocol/sync-log-meta-v1";
import {
  AGENT_MESSAGES_SYNC_LOG,
  CHANNEL_MESSAGES_SYNC_LOG,
  CHANNEL_PAGE_META_SYNC_COLLECTION,
  CONVERSATION_PAGE_META_SYNC_COLLECTION,
  type ConversationPageMeta,
} from "@openbot/contracts/team-protocol/sync-logs";
import { SYNC_LIMITS, type SyncLogReference, type SyncLogRow } from "@openbot/contracts/team-protocol/sync-v1";
import { CHANNEL_REPLY_ID_PREFIX } from "../../backend/channel-replies";
import type { ChannelService } from "../../backend/channel-service";
import { conversationMarkerSqlFilter } from "../../backend/database/conversation-queries";
import {
  databaseRow,
  databaseRows,
  decodeConversationMessageJson,
  optionalStringColumn,
  requiredNumberColumn,
  requiredStringColumn,
} from "../../backend/database/database-rows";
import { cachedStatement } from "../../backend/database/statement-cache";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { OpenBotDatabase } from "../../backend/openbot-database";
import type { TeamApiAgents } from "./dependencies";
import { markerExclusionsForCapabilities, messageTextCut } from "./request-helpers";
import {
  channelAgentVisibility,
  channelMessageVisibility,
  channelReadPage,
  channelVisible,
  peerChannel,
  shownChannelMessage,
  teamChannelPageAtOffset,
  teamChannelPageOffset,
} from "./route-channels";
import { type TeamSyncViewer, teamSyncSharedKey, wireRowKey } from "./sync-collections";
import type { SyncEntries, SyncHostCollection, SyncHostLog, SyncLogDiff, SyncLogPage, SyncLogWindow } from "./sync-hub";

type TeamSyncChannels = Pick<ChannelService, "store" | "taskWaits" | "startingTaskIds">;

export interface TeamSyncLogSources {
  agents(): Pick<TeamApiAgents, "listAgents" | "listQueue" | "readConversationPageFor">;
  knownChannelAgentIds(): ReadonlySet<string>;
  channels(): TeamSyncChannels | undefined;
  database(): Pick<OpenBotDatabase, "connection"> | undefined;
  response(viewer: TeamSyncViewer, method: string, path: string, value: TeamSyncLogBody): unknown;
}

type ChangeScope = "thread" | "channel";

interface ChangeRange {
  readonly after: number;
  readonly through: number;
}

interface ThreadRowOrder {
  readonly order: string;
  readonly createdAt: string;
  readonly ordinal: number;
}

const MAX_SYNC_LOG_CHANGES = 1_000;
const CHANNEL_PAGE_LIMIT = 100;
const ORDER_NUMBER_BIAS = 2 ** 52;
const ORDER_NUMBER_WIDTH = 11;
const ORDER_TIME_WIDTH = 24;
const ORDER_GROUP_WIDTH = 40;
const QUEUE_MARK_WIDTH = 8;
const ROW_BODY_BUDGET = Math.floor(SYNC_LIMITS.rowBytes * 0.75);
const THREAD_ORDER_COLUMNS = "group_start, group_first, group_id, turn_rank, created_at, ordinal";

export type TeamSyncLogBody = ConversationPage | ChannelPage;

export function teamSyncLogs(sources: TeamSyncLogSources): SyncHostLog<TeamSyncViewer>[] {
  return [agentMessagesLog(sources), channelMessagesLog(sources)];
}

export function channelWaitsMark(sources: TeamSyncLogSources, channelId: string): string | null {
  const database = sources.database();
  if (!database) return null;
  const hash = createHash("sha256");
  const channel = databaseRow(
    cachedStatement(
      database.connection,
      "SELECT json_extract(channel_json, '$.name') AS name FROM projection_channels WHERE channel_id = ?",
    ).get(channelId),
  );
  hash.update((channel && optionalStringColumn(channel, "name")) ?? "").update("\0");
  for (const row of databaseRows(
    cachedStatement(
      database.connection,
      "SELECT task_json FROM projection_channel_tasks WHERE channel_id = ? ORDER BY rowid",
    ).all(channelId),
  ))
    hash.update(requiredStringColumn(row, "task_json")).update("\n");
  hash.update("\0");
  for (const row of databaseRows(
    cachedStatement(
      database.connection,
      "SELECT assignment_json FROM projection_channel_assignments WHERE channel_id = ? ORDER BY rowid",
    ).all(channelId),
  ))
    hash.update(requiredStringColumn(row, "assignment_json")).update("\n");
  return hash.digest("hex");
}

export function teamSyncPageMetas(sources: TeamSyncLogSources): SyncHostCollection<TeamSyncViewer>[] {
  return [conversationPageMeta(sources), channelPageMeta(sources)];
}

function readConversationPage(
  sources: TeamSyncLogSources,
  viewer: TeamSyncViewer,
  agentId: string,
  anchor: ConversationPageAnchor,
  limit: number,
): Promise<ConversationPage> {
  return runCauseEffect(
    sources
      .agents()
      .readConversationPageFor(
        agentId,
        viewer.member.id,
        anchor,
        limit,
        markerExclusionsForCapabilities(viewer.capabilities),
      ),
  );
}

function conversationPageMeta(sources: TeamSyncLogSources): SyncHostCollection<TeamSyncViewer> {
  return {
    name: CONVERSATION_PAGE_META_SYNC_COLLECTION.name,
    scoped: true,
    async read(viewer, agentId): Promise<SyncEntries | null> {
      if (agentId === null || !readableAgent(sources, viewer, agentId)) return null;
      const page = await readConversationPage(sources, viewer, agentId, { type: "latest" }, 1);
      return [[SYNC_SNAPSHOT_KEY, conversationMeta(sources, viewer, page)]];
    },
  };
}

function conversationMeta(
  sources: TeamSyncLogSources,
  viewer: TeamSyncViewer,
  page: ConversationPage,
): ConversationPageMeta {
  const body = sources.response(viewer, "GET", TEAM_API_ROUTES.agent.conversationPage(page.agentId), {
    ...page,
    messages: [],
    references: {},
  });
  if (!isDynamicRecord(body)) throw new Error("Team sync conversation page is not a record.");
  return CONVERSATION_PAGE_META_SYNC_COLLECTION.decode({
    agentId: page.agentId,
    threadId: body.threadId,
    activeTurnId: body.activeTurnId,
    revision: body.revision,
    messageCount: (page.pageInfo.olderCount ?? 0) + page.messages.length,
    oldestAt: page.pageInfo.oldestAt ?? null,
    historyExtent: viewer.capabilities.has(TEAM_HISTORY_EXTENT_CAPABILITY),
    ...(body.readState === undefined ? {} : { readState: body.readState }),
  });
}

function channelPageMeta(sources: TeamSyncLogSources): SyncHostCollection<TeamSyncViewer> {
  return {
    name: CHANNEL_PAGE_META_SYNC_COLLECTION.name,
    scoped: true,
    shared: true,
    read(viewer, channelId): SyncEntries | null {
      const channels = channelId === null ? null : readableChannels(sources, viewer, channelId);
      if (channelId === null || !channels) return null;
      return [[SYNC_SNAPSHOT_KEY, channelMeta(sources, viewer, channels, channelId)]];
    },
  };
}

function channelMeta(
  sources: TeamSyncLogSources,
  viewer: TeamSyncViewer,
  channels: TeamSyncChannels,
  channelId: string,
): DynamicRecord {
  const page = channelReadPage(channels, channelId, undefined, {
    capabilities: viewer.capabilities,
    hiddenAgentIds: viewer.hiddenAgentIds,
    channelHiddenAgentIds: channelHiddenAgentIds(viewer),
    messageVisible: syncChannelMessageVisibility(sources, viewer, channels),
    canSeeAgent: channelAgentVisibility(sources.knownChannelAgentIds, viewer.hiddenAgentIds, viewer.member.role),
    restricted: !canAdministerServer(viewer.member.role) || viewer.hiddenAgentIds.size > 0,
  });
  const body = sources.response(viewer, "POST", CHANNEL_ROUTES.read, { ...page, messages: [] });
  if (!isDynamicRecord(body)) throw new Error("Team sync channel page is not a record.");
  const { messages: _messages, ...meta } = body;
  CHANNEL_PAGE_META_SYNC_COLLECTION.decode(meta);
  return meta;
}

function sendsInlineMeta(viewer: TeamSyncViewer): boolean {
  return viewer.capabilities.has(SYNC_LOG_META_CAPABILITY);
}

function agentMessagesLog(sources: TeamSyncLogSources): SyncHostLog<TeamSyncViewer> {
  const readPage = (viewer: TeamSyncViewer, agentId: string, anchor: ConversationPageAnchor, limit: number) =>
    readConversationPage(sources, viewer, agentId, anchor, limit);
  const pageRows = (viewer: TeamSyncViewer, connection: DatabaseSync, page: ConversationPage): SyncLogPage => {
    const orders = threadRowOrders(
      connection,
      page.threadId,
      page.messages.map((message) => message.id),
    );
    const first = page.messages[0];
    const firstOrder = first ? orders.get(first.id) : undefined;
    const httpCursor = page.pageInfo.olderCursor;
    return {
      ...agentRows(sources, viewer, page, orders),
      olderCursor:
        httpCursor === null || !first || !firstOrder
          ? null
          : httpCursor.length <= SYNC_LIMITS.cursor
            ? httpCursor
            : olderConversationCursor(first.id, firstOrder),
    };
  };
  return {
    name: AGENT_MESSAGES_SYNC_LOG.name,
    shared: true,
    async latest(viewer, agentId, limit): Promise<SyncLogWindow | null> {
      const database = sources.database();
      if (!database || !readableAgent(sources, viewer, agentId)) return null;
      const through = lastChange(database.connection);
      const mark = queueMark(queuedPositions(sources, agentId));
      const page = await readPage(viewer, agentId, { type: "latest" }, limit);
      return {
        ...pageRows(viewer, database.connection, page),
        cursor: queueCursor(changeCursor(through, cursorTag(viewer, "thread", page.threadId)), mark),
      };
    },
    async older(viewer, agentId, before, limit): Promise<SyncLogPage | null> {
      const database = sources.database();
      if (!database || !readableAgent(sources, viewer, agentId)) return null;
      const page = await readPage(viewer, agentId, { type: "before", cursor: before }, limit);
      return pageRows(viewer, database.connection, page);
    },
    async meta(viewer, agentId): Promise<ConversationPageMeta | undefined> {
      if (!sendsInlineMeta(viewer) || !readableAgent(sources, viewer, agentId)) return undefined;
      return conversationMeta(sources, viewer, await readPage(viewer, agentId, { type: "latest" }, 1));
    },
    async since(viewer, agentId, cursor): Promise<SyncLogDiff | "reset" | null> {
      const database = sources.database();
      if (!database || !readableAgent(sources, viewer, agentId)) return null;
      const { readState: _readState, ...skeleton } = await readPage(viewer, agentId, { type: "latest" }, 1);
      const tag = cursorTag(viewer, "thread", skeleton.threadId);
      const threadId = skeleton.threadId ?? "";
      const sent = cursorQueueMark(cursor);
      const range = changeRange(database.connection, "thread", threadId, sent.cursor, tag);
      if (range === "reset") return "reset";
      const positions = queuedPositions(sources, agentId);
      const mark = queueMark(positions);
      const filter = conversationMarkerSqlFilter(markerExclusionsForCapabilities(viewer.capabilities));
      const changes = databaseRows(
        cachedStatement(
          database.connection,
          `SELECT c.message_id AS changed_id, m.message_json, ${prefixed("m", THREAD_ORDER_COLUMNS)}
           FROM sync_message_changes c
           LEFT JOIN projection_thread_messages m
             ON m.thread_id = c.owner_id AND m.message_id = c.message_id ${filter}
           WHERE c.scope = 'thread' AND c.owner_id = ? AND c.sequence > ? AND c.sequence <= ?
           ORDER BY c.sequence`,
        ).all(threadId, range.after, range.through),
      );
      const changedIds = new Set(changes.map((change) => requiredStringColumn(change, "changed_id")));
      const requeued =
        sent.mark === mark
          ? []
          : queuedRows(
              database.connection,
              threadId,
              [...positions.keys()].filter((id) => !changedIds.has(id)),
              filter,
            );
      const messages: ConversationMessage[] = [];
      const orders = new Map<string, ThreadRowOrder>();
      for (const change of [...changes, ...requeued]) {
        const json = optionalStringColumn(change, "message_json");
        if (json === null) continue;
        const message = withQueuePosition(decodeConversationMessageJson(json), positions);
        messages.push(message);
        orders.set(message.id, threadRowOrder(change));
      }
      const { rows, references } = agentRows(
        sources,
        viewer,
        {
          ...skeleton,
          messages,
          references: replyTargets(database.connection, threadId, messages, filter),
          pageInfo: { hasOlder: false, olderCursor: null },
        },
        orders,
      );
      return {
        rows,
        references,
        deletes: removedKeys(
          changes.map((change) => requiredStringColumn(change, "changed_id")),
          rows,
        ),
        cursor: queueCursor(changeCursor(range.through, tag), mark),
      };
    },
  };
}

function queuedPositions(sources: TeamSyncLogSources, agentId: string): ReadonlyMap<string, number> {
  const positions = new Map<string, number>();
  for (const delivery of sources.agents().listQueue(agentId).deliveries)
    if (delivery.status === "queued" && delivery.position !== null) positions.set(delivery.id, delivery.position);
  return positions;
}

function queueMark(positions: ReadonlyMap<string, number>): string {
  return createHash("sha256")
    .update([...positions].map(([id, position]) => `${id}:${position}`).join("\n"))
    .digest("hex")
    .slice(0, QUEUE_MARK_WIDTH);
}

function queueCursor(cursor: string, mark: string): string {
  return `${cursor}.${mark}`;
}

function cursorQueueMark(cursor: string): { cursor: string; mark: string | null } {
  const match = new RegExp(`^(.+)\\.([0-9a-f]{${QUEUE_MARK_WIDTH}})$`, "u").exec(cursor);
  return match?.[1] && match[2] ? { cursor: match[1], mark: match[2] } : { cursor, mark: null };
}

function withQueuePosition(message: ConversationMessage, positions: ReadonlyMap<string, number>): ConversationMessage {
  const delivery = message.delivery;
  const position = delivery?.status === "queued" ? positions.get(delivery.id) : undefined;
  return delivery && position !== undefined ? { ...message, delivery: { ...delivery, position } } : message;
}

function queuedRows(
  connection: DatabaseSync,
  threadId: string,
  messageIds: readonly string[],
  filter: string,
): DynamicRecord[] {
  if (messageIds.length === 0) return [];
  return databaseRows(
    cachedStatement(
      connection,
      `SELECT message_id AS changed_id, message_json, ${THREAD_ORDER_COLUMNS} FROM projection_thread_messages
       WHERE thread_id = ? AND message_id IN (SELECT value FROM json_each(?)) ${filter}`,
    ).all(threadId, JSON.stringify(messageIds)),
  );
}

function syncChannelMessageVisibility(
  sources: TeamSyncLogSources,
  viewer: TeamSyncViewer,
  channels: Pick<ChannelService, "store">,
) {
  return channelMessageVisibility(
    channels.store,
    sources.knownChannelAgentIds,
    viewer.hiddenAgentIds,
    viewer.member.role,
  );
}

function channelMessagesLog(sources: TeamSyncLogSources): SyncHostLog<TeamSyncViewer> {
  const rosterFingerprints = new WeakMap<ReadonlySet<string>, string>();
  const offsetFor = (viewer: TeamSyncViewer, channelId: string, channels: Pick<ChannelService, "store">): number =>
    teamChannelPageOffset(channels.store, channelId, viewer.capabilities);
  const tagFor = (viewer: TeamSyncViewer, channelId: string, offset: number): string => {
    if (canAdministerServer(viewer.member.role) && viewer.hiddenAgentIds.size === 0)
      return cursorTag(viewer, "channel", channelId, offset ? String(offset) : undefined);
    const roster = sources.knownChannelAgentIds();
    let fingerprint = rosterFingerprints.get(roster);
    if (fingerprint === undefined) {
      fingerprint = createHash("sha256")
        .update("directed-message-scope-v1\n")
        .update(JSON.stringify([...roster].sort()))
        .digest("hex");
      rosterFingerprints.set(roster, fingerprint);
    }
    return cursorTag(viewer, "channel", channelId, `${fingerprint}:${offset}`);
  };
  const pageRows = (
    viewer: TeamSyncViewer,
    channels: Pick<ChannelService, "store">,
    channelId: string,
    before: number | undefined,
    limit: number,
    offset: number,
  ): SyncLogPage => {
    const page = channels.store.pageWithoutExtent(
      channelId,
      before === undefined ? undefined : channels.store.legacyPageSequence(channelId, before, offset),
      Math.min(limit, CHANNEL_PAGE_LIMIT),
    );
    const visible = syncChannelMessageVisibility(sources, viewer, channels);
    const messages = page.messages.filter((item) => shownChannelMessage(item, visible, settingLinks(viewer)));
    const wirePage = teamChannelPageAtOffset({ ...page, channel: peerChannel(page.channel), messages }, offset);
    return {
      rows: channelRows(sources, viewer, wirePage),
      olderCursor: wirePage.olderCursor === null ? null : String(wirePage.olderCursor),
    };
  };
  return {
    name: CHANNEL_MESSAGES_SYNC_LOG.name,
    shared: true,
    sharedMeta: true,
    latest(viewer, channelId, limit): SyncLogWindow | null {
      const database = sources.database();
      const channels = readableChannels(sources, viewer, channelId);
      if (!database || !channels) return null;
      const through = lastChange(database.connection);
      const offset = offsetFor(viewer, channelId, channels);
      return {
        ...pageRows(viewer, channels, channelId, undefined, limit, offset),
        cursor: changeCursor(through, tagFor(viewer, channelId, offset)),
      };
    },
    older(viewer, channelId, before, limit): SyncLogPage | null {
      const channels = readableChannels(sources, viewer, channelId);
      const sequence = /^\d{1,16}$/u.test(before) ? Number(before) : NaN;
      if (!channels || !Number.isSafeInteger(sequence)) return null;
      return pageRows(viewer, channels, channelId, sequence, limit, offsetFor(viewer, channelId, channels));
    },
    meta(viewer, channelId): DynamicRecord | undefined {
      const channels = sendsInlineMeta(viewer) ? readableChannels(sources, viewer, channelId) : null;
      return channels ? channelMeta(sources, viewer, channels, channelId) : undefined;
    },
    since(viewer, channelId, cursor): SyncLogDiff | "reset" | null {
      const database = sources.database();
      const channels = readableChannels(sources, viewer, channelId);
      if (!database || !channels) return null;
      const offset = offsetFor(viewer, channelId, channels);
      const tag = tagFor(viewer, channelId, offset);
      const range = changeRange(database.connection, "channel", channelId, cursor, tag);
      if (range === "reset") return "reset";
      const changed = databaseRows(
        cachedStatement(
          database.connection,
          `SELECT message_id FROM sync_message_changes
           WHERE scope = 'channel' AND owner_id = ? AND sequence > ? AND sequence <= ?
           ORDER BY sequence`,
        ).all(channelId, range.after, range.through),
      ).map((row) => requiredStringColumn(row, "message_id"));
      const stored = new Map(channels.store.messagesById(channelId, changed).map((item) => [item.id, item] as const));
      if (!canAdministerServer(viewer.member.role) || viewer.hiddenAgentIds.size > 0) {
        const deleted = new Set(changed.filter((id) => !stored.has(id)));
        if (
          [...deleted].some((id) => id.startsWith(CHANNEL_REPLY_ID_PREFIX)) ||
          (deleted.size > 0 &&
            channels.store
              .messagesMentioning(channelId, 0, [...deleted])
              .some(
                ({ id, message }) =>
                  id.startsWith(CHANNEL_REPLY_ID_PREFIX) &&
                  typeof message.replyToMessageId === "string" &&
                  deleted.has(message.replyToMessageId),
              ))
        )
          return "reset";
      }
      const visible = syncChannelMessageVisibility(sources, viewer, channels);
      const withSettingLinks = settingLinks(viewer);
      const messages = changed.flatMap((messageId) => {
        const entry = stored.get(messageId);
        return entry && shownChannelMessage(entry, visible, withSettingLinks) ? [entry] : [];
      });
      const rows = channelRows(
        sources,
        viewer,
        teamChannelPageAtOffset(
          {
            channel: peerChannel(channels.store.get(channelId)),
            tasks: [],
            messages,
            olderCursor: null,
            throughSequence: 0,
          },
          offset,
        ),
      );
      return { rows, deletes: removedKeys(changed, rows), cursor: changeCursor(range.through, tag) };
    },
  };
}

function readableAgent(sources: TeamSyncLogSources, viewer: TeamSyncViewer, agentId: string): boolean {
  return (
    !viewer.hiddenAgentIds.has(agentId) &&
    sources
      .agents()
      .listAgents()
      .some((agent) => agent.id === agentId)
  );
}

function readableChannels(
  sources: TeamSyncLogSources,
  viewer: TeamSyncViewer,
  channelId: string,
): TeamSyncChannels | null {
  const channels = sources.channels();
  if (!channels || !viewer.capabilities.has(CHANNEL_CHATS_CAPABILITY) || !channels.store.exists(channelId)) return null;
  return channelVisible(channels, channelId, channelHiddenAgentIds(viewer)) ? channels : null;
}

function channelHiddenAgentIds(viewer: TeamSyncViewer): ReadonlySet<string> {
  return canAdministerServer(viewer.member.role) ? new Set() : viewer.hiddenAgentIds;
}

function replyTargets(
  connection: DatabaseSync,
  threadId: string,
  messages: readonly ConversationMessage[],
  filter: string,
): Record<string, ConversationMessage> {
  const shown = new Set(messages.map((message) => message.id));
  const targets = [
    ...new Set(
      messages.flatMap((message) =>
        message.replyToMessageId && !shown.has(message.replyToMessageId) ? [message.replyToMessageId] : [],
      ),
    ),
  ];
  if (targets.length === 0) return {};
  const rows = databaseRows(
    cachedStatement(
      connection,
      `SELECT message_id, message_json FROM projection_thread_messages
       WHERE thread_id = ? AND message_id IN (SELECT value FROM json_each(?))
       ${filter}`,
    ).all(threadId, JSON.stringify(targets)),
  );
  return Object.fromEntries(
    rows.map((row) => [
      requiredStringColumn(row, "message_id"),
      decodeConversationMessageJson(requiredStringColumn(row, "message_json")),
    ]),
  );
}

function settingLinks(viewer: TeamSyncViewer): boolean {
  return viewer.capabilities.has(SETTING_LINK_MARKERS_CAPABILITY);
}

function agentRows(
  sources: TeamSyncLogSources,
  viewer: TeamSyncViewer,
  page: ConversationPage,
  orders: ReadonlyMap<string, ThreadRowOrder>,
): { rows: SyncLogRow[]; references: SyncLogReference[] } {
  const body = sources.response(viewer, "GET", TEAM_API_ROUTES.agent.conversationPage(page.agentId), {
    ...page,
    messages: page.messages.map(fittedMessage),
    references: Object.fromEntries(Object.entries(page.references).map(([id, item]) => [id, fittedMessage(item)])),
  });
  const rows = encodedRows(body, (_message, key) => {
    const order = orders.get(key);
    if (!order) throw new Error("Team sync log message has no order.");
    return order.order;
  });
  return { rows, references: encodedReferences(body) };
}

function fittedMessage(message: ConversationMessage): ConversationMessage {
  const bytes = Buffer.byteLength(JSON.stringify(message));
  return bytes <= ROW_BODY_BUDGET ? message : messageTextCut([message], bytes - ROW_BODY_BUDGET)(message);
}

function encodedReferences(body: unknown): SyncLogReference[] {
  if (!isDynamicRecord(body) || !isDynamicRecord(body.references))
    throw new Error("Team sync log page has no references.");
  return Object.entries(body.references).map(([key, value]) => {
    if (wireRowKey(value, "id") !== key) throw new Error("Team sync log reference has a different key.");
    return { key, value };
  });
}

function channelRows(sources: TeamSyncLogSources, viewer: TeamSyncViewer, page: ChannelPage): SyncLogRow[] {
  const body = sources.response(viewer, "POST", CHANNEL_ROUTES.read, {
    ...page,
    messages: page.messages.map((item) => ({ ...item, message: fittedMessage(item.message) })),
  });
  return encodedRows(body, (message) => orderNumber(wireSequence(message)));
}

function wireSequence(message: DynamicRecord): number {
  const sequence = message.sequence;
  if (typeof sequence !== "number" || !Number.isInteger(sequence))
    throw new Error("Team sync log message has no valid sequence.");
  return sequence;
}

function encodedRows(body: unknown, order: (message: DynamicRecord, key: string) => string): SyncLogRow[] {
  if (!isDynamicRecord(body) || !Array.isArray(body.messages)) throw new Error("Team sync log page has no messages.");
  return body.messages.map((value: unknown) => {
    const key = wireRowKey(value, "id");
    if (!isDynamicRecord(value)) throw new Error("Team sync log message is not a record.");
    return { key, order: order(value, key), value };
  });
}

function removedKeys(changed: readonly string[], rows: readonly SyncLogRow[]): string[] {
  const shown = new Set(rows.map((row) => row.key));
  return [...new Set(changed.filter((key) => !shown.has(key)))];
}

function threadRowOrders(
  connection: DatabaseSync,
  threadId: string | null,
  messageIds: readonly string[],
): Map<string, ThreadRowOrder> {
  if (!threadId || messageIds.length === 0) return new Map();
  const rows = databaseRows(
    cachedStatement(
      connection,
      `SELECT message_id, ${THREAD_ORDER_COLUMNS} FROM projection_thread_messages
       WHERE thread_id = ? AND message_id IN (SELECT value FROM json_each(?))`,
    ).all(threadId, JSON.stringify(messageIds)),
  );
  return new Map(rows.map((row) => [requiredStringColumn(row, "message_id"), threadRowOrder(row)]));
}

function threadRowOrder(row: DynamicRecord): ThreadRowOrder {
  const createdAt = requiredStringColumn(row, "created_at");
  const ordinal = requiredNumberColumn(row, "ordinal");
  return {
    order: [
      orderText(requiredStringColumn(row, "group_start"), ORDER_TIME_WIDTH),
      orderNumber(requiredNumberColumn(row, "group_first")),
      orderText(requiredStringColumn(row, "group_id"), ORDER_GROUP_WIDTH),
      orderNumber(requiredNumberColumn(row, "turn_rank")),
      orderText(createdAt, ORDER_TIME_WIDTH),
      orderNumber(ordinal),
    ].join(""),
    createdAt,
    ordinal,
  };
}

function olderConversationCursor(messageId: string, order: ThreadRowOrder): string {
  return Buffer.from(
    JSON.stringify({ version: 1, createdAt: order.createdAt, ordinal: order.ordinal, messageId }),
    "utf8",
  ).toString("base64url");
}

function orderText(value: string, width: number): string {
  return value.slice(0, width).padEnd(width, " ");
}

function orderNumber(value: number): string {
  if (!Number.isSafeInteger(value) || Math.abs(value) >= ORDER_NUMBER_BIAS)
    throw new Error("Team sync log order number is out of range.");
  return (value + ORDER_NUMBER_BIAS).toString(36).padStart(ORDER_NUMBER_WIDTH, "0");
}

function prefixed(table: string, columns: string): string {
  return columns
    .split(", ")
    .map((column) => `${table}.${column}`)
    .join(", ");
}

function cursorTag(
  viewer: TeamSyncViewer,
  scope: ChangeScope,
  ownerId: string | null,
  rosterFingerprint?: string,
): string {
  const roster = rosterFingerprint === undefined ? "" : `\n${rosterFingerprint}`;
  return createHash("sha256")
    .update(`${teamSyncSharedKey(viewer)}\n${scope}\n${ownerId ?? ""}${roster}`)
    .digest("hex")
    .slice(0, 12);
}

function changeCursor(sequence: number, tag: string): string {
  return `${sequence}.${tag}`;
}

function lastChange(connection: DatabaseSync): number {
  const row = databaseRow(
    cachedStatement(connection, "SELECT seq FROM sqlite_sequence WHERE name = 'sync_message_changes'").get(),
  );
  return row ? requiredNumberColumn(row, "seq") : 0;
}

function changeRange(
  connection: DatabaseSync,
  scope: ChangeScope,
  ownerId: string,
  cursor: string,
  tag: string,
): ChangeRange | "reset" {
  const match = /^(\d{1,15})\.([0-9a-f]{12})$/u.exec(cursor);
  const through = lastChange(connection);
  const after = match?.[1] === undefined ? Number.NaN : Number(match[1]);
  if (match?.[2] !== tag || !Number.isSafeInteger(after) || after > through) return "reset";
  const counted = databaseRow(
    cachedStatement(
      connection,
      `SELECT COUNT(*) AS changed FROM sync_message_changes
       WHERE scope = ? AND owner_id = ? AND sequence > ? AND sequence <= ?`,
    ).get(scope, ownerId, after, through),
  );
  if (counted && requiredNumberColumn(counted, "changed") > MAX_SYNC_LOG_CHANGES) return "reset";
  return { after, through };
}
