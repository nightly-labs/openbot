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
  log: LogBinding<Entity, Meta>;
  meta: SyncBinding<SyncCollection<Meta>>;
  count: number;
  lastPage: Page | null;
  notified: Page | null;
  reopening: boolean;
  resetVersion: number;
  stopLog(): void;
  stopMeta(): void;
}

interface MessageLogOptions<Entity, Meta, Page> {
  scope: SyncWriteScope;
  maxRows: number;
  openLog(sync: MobileServerSync, serverId: string, id: string, fresh: boolean): LogBinding<Entity, Meta>;
  openMeta(sync: MobileServerSync, serverId: string, id: string): SyncBinding<SyncCollection<Meta>>;
  build(log: SyncLog<Entity, Meta>, meta: Meta): Page | null;
  changed(serverId: string, id: string, page: Page): void;
  reset?(serverId: string, id: string, version: number): void;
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
      const log = this.#options.openLog(this.#sync, serverId, id, false);
      const meta = this.#options.openMeta(this.#sync, serverId, id);
      entry = {
        log,
        meta,
        count: 0,
        lastPage: null,
        notified: null,
        reopening: false,
        resetVersion: 0,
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
      retained.lastPage = null;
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
    if (meta?.status() === "unavailable" || log?.status() === "unavailable" || (!log && !entry.reopening)) {
      entry.lastPage = null;
      entry.reopening = false;
      return undefined;
    }
    if (!log) return entry.lastPage ?? undefined;
    if (log.status() !== "synced") return entry.reopening ? (entry.lastPage ?? undefined) : undefined;
    const inline = log.meta();
    let snapshot: Meta | undefined;
    if (inline !== undefined) {
      snapshot = inline;
    } else {
      if (meta?.status() !== "synced") return entry.reopening ? (entry.lastPage ?? undefined) : undefined;
      snapshot = meta.get(SYNC_SNAPSHOT_KEY);
    }
    if (snapshot === undefined) return undefined;
    const page = this.#options.build(log, snapshot);
    if (!page) return entry.reopening ? entry.lastPage : null;
    entry.lastPage = page;
    entry.reopening = false;
    return page;
  }

  async read(serverId: string, id: string): Promise<Page | null> {
    if (this.page(serverId, id) === undefined) return null;
    await this.#sync.settle(serverId, this.#options.scope);
    return this.page(serverId, id) ?? null;
  }

  #notify(serverId: string, id: string): void {
    const entry = this.#retained.get(retainedId(serverId, id));
    if (!entry) return;
    const log = entry.log.current();
    const resetVersion = log?.resetVersion() ?? 0;
    const reset = this.#options.reset;
    const invalidated = reset && resetVersion > 0 && resetVersion !== entry.resetVersion;
    entry.resetVersion = resetVersion;
    if (invalidated) {
      entry.lastPage = null;
      entry.notified = null;
      entry.reopening = false;
      reset(serverId, id, resetVersion);
    }
    if (log?.status() === "synced" && log.rows().length > this.#options.maxRows) {
      this.#reopen(serverId, id, entry);
      return;
    }
    const page = this.page(serverId, id);
    if (!page || page === entry.notified) return;
    entry.notified = page;
    if (!invalidated) this.#options.changed(serverId, id, page);
  }

  #reopen(serverId: string, id: string, entry: RetainedLog<Entity, Meta, Page>): void {
    entry.reopening = true;
    entry.stopLog();
    entry.log.release();
    entry.log = this.#options.openLog(this.#sync, serverId, id, true);
    entry.stopLog = entry.log.subscribe(() => this.#notify(serverId, id));
  }

  resetVersion(serverId: string, id: string): number | undefined {
    return this.#retained.get(retainedId(serverId, id))?.log.current()?.resetVersion() || undefined;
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
    maxRows: CONVERSATION_SYNC_LOG_ROWS,
    openLog: (server, serverId, agentId, fresh) =>
      server.bindLog(serverId, AGENT_MESSAGES_SYNC_LOG, agentId, {
        limit: CONVERSATION_SYNC_LOG_LIMIT,
        fresh,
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
  changed: (serverId: string, channelId: string, resetVersion?: number) => void,
): ChannelLogs {
  return new SyncedMessageLogs(sync, {
    scope: "channels",
    maxRows: CHANNEL_SYNC_LOG_ROWS,
    openLog: (server, serverId, channelId, fresh) =>
      server.bindLog(serverId, CHANNEL_MESSAGES_SYNC_LOG, channelId, {
        limit: CHANNEL_SYNC_LOG_LIMIT,
        requires: [CHANNEL_CHATS_CAPABILITY],
        fresh,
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
        { olderCursor: log.olderCursor(), syncResetVersion: log.resetVersion() },
      ),
    changed: (serverId, channelId) => changed(serverId, channelId),
    reset: changed,
  });
}
