import {
  CHANNEL_CHATS_CAPABILITY,
  type ChannelMessage,
  type ChannelPage,
  type ConversationMessage,
  type ConversationPage,
} from "@openbot/contracts/ipc";
import { SYNC_SNAPSHOT_KEY } from "@openbot/contracts/team-protocol/sync-collections";
import { SYNC_LOG_META_CAPABILITY } from "@openbot/contracts/team-protocol/sync-log-meta-v1";
import {
  AGENT_MESSAGES_SYNC_LOG,
  CHANNEL_MESSAGES_SYNC_LOG,
  CHANNEL_PAGE_META_SYNC_COLLECTION,
  type ChannelPageMeta,
  CONVERSATION_PAGE_META_SYNC_COLLECTION,
  type ConversationPageMeta,
} from "@openbot/contracts/team-protocol/sync-logs";
import type { SyncCollection, SyncLog } from "@openbot/team-client/sync-client";
import { channelPageFromSync, conversationPageFromSync } from "@openbot/team-client/sync-pages";
import type { MobileServerSync, SyncBinding } from "./server-sync";
import type { SyncWriteScope } from "./write-scopes";

const CONVERSATION_SYNC_LOG_LIMIT = 50;
const CHANNEL_SYNC_LOG_LIMIT = 100;
const CONVERSATION_SYNC_LOG_ROWS = 100;
const CHANNEL_SYNC_LOG_ROWS = 200;

type LogBinding<Entity, Meta> = SyncBinding<SyncLog<Entity, Meta>>;

interface RetainedLog<Entity, Meta, Page> {
  readonly log: LogBinding<Entity, Meta>;
  readonly meta: SyncBinding<SyncCollection<Meta>>;
  count: number;
  notified: Page | null;
  readonly stopLog: () => void;
  readonly stopMeta: () => void;
}

interface MessageLogOptions<Entity, Meta, Page> {
  scope: SyncWriteScope;
  openLog(sync: MobileServerSync, serverId: string, id: string): LogBinding<Entity, Meta>;
  openMeta(sync: MobileServerSync, serverId: string, id: string): SyncBinding<SyncCollection<Meta>>;
  build(log: SyncLog<Entity, Meta>, meta: Meta): Page | null;
  changed(serverId: string, id: string, page: Page): void;
}

function retainedId(serverId: string, id: string): string {
  return JSON.stringify([serverId, id]);
}

class SyncedMessageLogs<Entity, Meta, Page> {
  readonly #sync: MobileServerSync;
  readonly #options: MessageLogOptions<Entity, Meta, Page>;
  readonly #retained = new Map<string, RetainedLog<Entity, Meta, Page>>();

  constructor(sync: MobileServerSync, options: MessageLogOptions<Entity, Meta, Page>) {
    this.#sync = sync;
    this.#options = options;
  }

  retain(serverId: string, id: string): () => void {
    const key = retainedId(serverId, id);
    let entry = this.#retained.get(key);
    if (!entry) {
      const notify = () => this.#notify(serverId, id);
      const log = this.#options.openLog(this.#sync, serverId, id);
      const meta = this.#options.openMeta(this.#sync, serverId, id);
      entry = {
        log,
        meta,
        count: 0,
        notified: null,
        stopLog: log.subscribe(notify),
        stopMeta: meta.subscribe(notify),
      };
      this.#retained.set(key, entry);
    }
    const retained = entry;
    retained.count += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      retained.count -= 1;
      if (retained.count > 0 || this.#retained.get(key) !== retained) return;
      this.#retained.delete(key);
      retained.stopLog();
      retained.stopMeta();
      retained.notified = null;
      retained.log.release();
      retained.meta.release();
    };
  }

  page(serverId: string, id: string): Page | null | undefined {
    const entry = this.#retained.get(retainedId(serverId, id));
    if (!entry) return undefined;
    const log = entry.log.current();
    const meta = entry.meta.current();
    if (log?.status() !== "synced" || meta?.status() === "unavailable") return undefined;
    const inline = log.meta();
    let snapshot: Meta | undefined;
    if (inline !== undefined) snapshot = inline;
    else if (meta?.status() === "synced") snapshot = meta.get(SYNC_SNAPSHOT_KEY);
    if (snapshot === undefined) return undefined;
    return this.#options.build(log, snapshot);
  }

  async read(serverId: string, id: string): Promise<Page | null> {
    if (this.page(serverId, id) === undefined) return null;
    if (!(await this.#sync.settle(serverId, this.#options.scope))) return null;
    return this.page(serverId, id) ?? null;
  }

  #notify(serverId: string, id: string): void {
    const entry = this.#retained.get(retainedId(serverId, id));
    if (!entry) return;
    const page = this.page(serverId, id);
    if (!page || page === entry.notified) return;
    entry.notified = page;
    this.#options.changed(serverId, id, page);
  }
}

function mobileConversationPage(page: ConversationPage): ConversationPage {
  return {
    agentId: page.agentId,
    threadId: page.threadId,
    activeTurnId: page.activeTurnId,
    revision: page.revision,
    messages: page.messages,
    pageInfo: { hasOlder: page.pageInfo.hasOlder, olderCursor: page.pageInfo.olderCursor },
    references: page.references,
  };
}

export type ConversationLogs = SyncedMessageLogs<ConversationMessage, ConversationPageMeta, ConversationPage>;

export function createConversationLogs(
  sync: MobileServerSync,
  changed: (serverId: string, agentId: string, page: ConversationPage) => void,
): ConversationLogs {
  return new SyncedMessageLogs(sync, {
    scope: "messages",
    openLog: (server, serverId, agentId) =>
      server.bindLog(serverId, AGENT_MESSAGES_SYNC_LOG, agentId, {
        limit: CONVERSATION_SYNC_LOG_LIMIT,
        maxRows: CONVERSATION_SYNC_LOG_ROWS,
        decodeMeta: CONVERSATION_PAGE_META_SYNC_COLLECTION.decode,
      }),
    openMeta: (server, serverId, agentId) =>
      server.bindCollection(serverId, CONVERSATION_PAGE_META_SYNC_COLLECTION, {
        param: agentId,
        excludes: [SYNC_LOG_META_CAPABILITY],
      }),
    build: (log, meta) => {
      const page = conversationPageFromSync(
        log.rows().map((row) => row.entity),
        meta,
        log.references(),
        { olderCursor: log.olderCursor() },
      );
      return page ? mobileConversationPage(page) : null;
    },
    changed,
  });
}

export type ChannelLogs = SyncedMessageLogs<ChannelMessage, ChannelPageMeta, ChannelPage>;

export function createChannelLogs(
  sync: MobileServerSync,
  changed: (serverId: string, channelId: string, page: ChannelPage) => void,
): ChannelLogs {
  return new SyncedMessageLogs(sync, {
    scope: "channels",
    openLog: (server, serverId, channelId) =>
      server.bindLog(serverId, CHANNEL_MESSAGES_SYNC_LOG, channelId, {
        limit: CHANNEL_SYNC_LOG_LIMIT,
        maxRows: CHANNEL_SYNC_LOG_ROWS,
        requires: [CHANNEL_CHATS_CAPABILITY],
        decodeMeta: CHANNEL_PAGE_META_SYNC_COLLECTION.decode,
      }),
    openMeta: (server, serverId, channelId) =>
      server.bindCollection(serverId, CHANNEL_PAGE_META_SYNC_COLLECTION, {
        param: channelId,
        requires: [CHANNEL_CHATS_CAPABILITY],
        excludes: [SYNC_LOG_META_CAPABILITY],
      }),
    build: (log, meta) =>
      channelPageFromSync(
        log.rows().map((row) => row.entity),
        meta,
        { olderCursor: log.olderCursor() },
      ),
    changed,
  });
}
