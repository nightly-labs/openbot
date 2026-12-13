import {
  type AgentEvent,
  type ConversationMessage,
  type ConversationPage,
  keepsEarlierMessages,
  openExchangesOutside,
} from "@openbot/contracts/ipc";

import { replaceEqualDeep } from "@tanstack/react-query";
import { perfMarks } from "../../screen-metrics/perf-marks";

type Delta = Extract<AgentEvent, { type: "conversation-delta" }>;
export interface MobileConversation extends ConversationPage {
  olderLoading: boolean;
  olderError: boolean;
  detached: boolean;
}
export interface PushConversationPreview {
  agentId: string;
  threadId: string | null;
  messageId: string;
  text: string;
  createdAt: string;
  truncated?: boolean;
}

interface StoredPushPreview {
  threadId: string | null;
  message: ConversationMessage;
}

type ReadPage = (cursor?: string) => Promise<ConversationPage>;
const KEPT_MESSAGES = 50;
const PUSH_PREVIEW_LIMIT = 10;

export class MobileConversationStore {
  #entries = new Map<string, MobileConversation>();
  #pushPreviews = new Map<string, StoredPushPreview[]>();
  #views = new Map<string, MobileConversation>();
  #listeners = new Map<string, Set<() => void>>();
  #liveListeners = new Set<(agentIds: string[]) => void>();
  #liveKey = "";
  #indices = new Map<string, Map<string, number>>();
  #deltas = new Map<string, Delta[]>();
  #cancelFrame: (() => void) | null = null;
  #olderLoads = new Map<string, symbol>();
  #loads = new Map<string, { promise: Promise<ConversationPage>; dirty: boolean; stale: boolean; attach: boolean }>();
  #latestPages = new Map<string, { firstId: string; pageInfo: ConversationPage["pageInfo"] }>();
  #upToDate = new Set<string>();
  #missedLatest = new Set<string>();
  #latestReads = new Map<string, number>();
  #latestLoads = 0;
  #cached = new Set<string>();
  #warmed = new Set<string>();
  #journals = new Map<string, { base: number; deltas: Delta[] }>();
  #beforeDetach = new Map<string, ConversationPage>();

  constructor(private schedule: (flush: () => void) => () => void) {}

  get(agentId: string) {
    return this.#views.get(agentId) ?? this.#entries.get(agentId);
  }

  has(agentId: string) {
    return this.#entries.has(agentId);
  }

  hasObserved() {
    return this.#listeners.size > 0;
  }

  isObserved(agentId: string) {
    return Boolean(this.#listeners.get(agentId)?.size);
  }

  liveAgentIds() {
    return [...new Set([...this.#listeners.keys(), ...this.#upToDate, ...this.#loads.keys()])].sort();
  }

  onLiveChange(listener: (agentIds: string[]) => void) {
    this.#liveListeners.add(listener);
    return () => {
      this.#liveListeners.delete(listener);
    };
  }

  #liveChanged() {
    const agentIds = this.liveAgentIds();
    const key = agentIds.join("\n");
    if (key === this.#liveKey) return;
    this.#liveKey = key;
    for (const listener of this.#liveListeners) listener(agentIds);
  }

  isUpToDate(agentId: string) {
    return this.#upToDate.has(agentId) && this.#entries.get(agentId)?.detached === false;
  }

  holdsRevision(agentId: string, revision: number, threadId?: string | null) {
    const entry = this.#entries.get(agentId);
    if (!entry || (threadId !== undefined && entry.threadId !== threadId)) return false;
    return entry.revision >= revision || this.#queuedRevision(agentId, entry.threadId) >= revision;
  }

  #queuedRevision(agentId: string, threadId: string | null) {
    let revision = 0;
    for (const delta of this.#deltas.get(agentId) ?? []) {
      if ((threadId === null || delta.threadId === threadId) && delta.revision > revision) revision = delta.revision;
    }
    return revision;
  }

  missedLatest(agentId: string) {
    return this.#missedLatest.has(agentId);
  }

  #markMissedLatest(agentId: string, load: number) {
    if ((this.#latestReads.get(agentId) ?? 0) > load) return;
    this.#upToDate.delete(agentId);
    this.#missedLatest.add(agentId);
    this.#liveChanged();
  }

  markStale() {
    this.#upToDate.clear();
    this.#liveChanged();
  }

  invalidate(agentId: string) {
    if (this.isObserved(agentId)) return true;
    this.#upToDate.delete(agentId);
    const pending = this.#loads.get(agentId);
    if (pending) pending.stale = true;
    this.#liveChanged();
    return false;
  }

  subscribe(agentId: string, listener: () => void) {
    this.#warmed.delete(agentId);
    let listeners = this.#listeners.get(agentId);
    if (!listeners) {
      listeners = new Set();
      this.#listeners.set(agentId, listeners);
    }
    listeners.add(listener);
    this.#liveChanged();
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        this.#listeners.delete(agentId);
        this.#liveChanged();
        const entry = this.#entries.get(agentId);
        if (entry?.detached) {
          const latest = this.#beforeDetach.get(agentId);
          this.remove(agentId);
          if (latest) this.restore(latest);
        } else if (entry) this.#publish(agentId, entry);
      }
    };
  }

  applyPushPreview(preview: PushConversationPreview) {
    const { agentId } = preview;
    if (this.isUpToDate(agentId)) return;
    const entry = this.#entries.get(agentId);
    if (entry?.detached) return;
    if (entry && entry.threadId !== null && preview.threadId !== null && entry.threadId !== preview.threadId) return;
    if (entry?.messages.some((message) => message.id === preview.messageId)) return;
    const current = this.#pushPreviews.get(agentId) ?? [];
    if (current.some((item) => item.message.id === preview.messageId)) return;
    const message: ConversationMessage = {
      id: preview.messageId,
      author: "assistant",
      source: "assistant",
      text: preview.text,
      createdAt: preview.createdAt,
      status: preview.truncated ? "streaming" : "completed",
    };
    const next = [...current, { threadId: preview.threadId, message }].slice(-PUSH_PREVIEW_LIMIT);
    this.#pushPreviews.set(agentId, next);
    this.#rebuildView(agentId);
    for (const listener of this.#listeners.get(agentId) ?? []) listener();
  }

  remove(agentId: string) {
    this.#entries.delete(agentId);
    this.#pushPreviews.delete(agentId);
    this.#views.delete(agentId);
    this.#latestPages.delete(agentId);
    this.#upToDate.delete(agentId);
    this.#missedLatest.delete(agentId);
    this.#latestReads.delete(agentId);
    this.#cached.delete(agentId);
    this.#warmed.delete(agentId);
    this.#indices.delete(agentId);
    this.#deltas.delete(agentId);
    this.#loads.delete(agentId);
    this.#journals.delete(agentId);
    this.#olderLoads.delete(agentId);
    this.#beforeDetach.delete(agentId);
    this.#liveChanged();
    for (const listener of this.#listeners.get(agentId) ?? []) listener();
  }

  removeMessage(agentId: string, messageId: string) {
    this.flush();
    const saved = this.#beforeDetach.get(agentId);
    if (saved) {
      const { [messageId]: _deleted, ...references } = saved.references;
      this.#beforeDetach.set(agentId, {
        ...saved,
        messages: saved.messages.filter((message) => message.id !== messageId),
        references,
      });
    }
    const previews = this.#pushPreviews.get(agentId);
    let previewRemoved = false;
    if (previews?.length) {
      const kept = previews.filter((item) => item.message.id !== messageId);
      if (kept.length !== previews.length) {
        previewRemoved = true;
        if (kept.length) this.#pushPreviews.set(agentId, kept);
        else this.#pushPreviews.delete(agentId);
      }
    }
    const current = this.#entries.get(agentId);
    if (!current) {
      if (previewRemoved) {
        this.#rebuildView(agentId);
        for (const listener of this.#listeners.get(agentId) ?? []) listener();
      }
      return;
    }
    const messages = current.messages.filter((message) => message.id !== messageId);
    if (messages.length === current.messages.length && !(messageId in current.references)) {
      if (previewRemoved) {
        this.#rebuildView(agentId);
        for (const listener of this.#listeners.get(agentId) ?? []) listener();
      }
      return;
    }
    const { [messageId]: _removed, ...references } = current.references;
    this.#publish(agentId, { ...current, messages, references });
  }

  cancelRequests() {
    this.markStale();
    for (const agentId of this.#loads.keys()) this.#missedLatest.add(agentId);
    this.#loads.clear();
    this.#journals.clear();
    this.#olderLoads.clear();
    this.#liveChanged();
    for (const [id, entry] of this.#entries) {
      if (entry.olderLoading) this.#publish(id, { ...entry, olderLoading: false }, false);
    }
  }

  dispose() {
    this.#cancelFrame?.();
    this.#cancelFrame = null;
    this.#deltas.clear();
    this.cancelRequests();
  }

  #rebuildView(agentId: string) {
    const previews = this.#pushPreviews.get(agentId);
    const entry = this.#entries.get(agentId);
    if (!previews?.length) {
      this.#views.delete(agentId);
      return;
    }
    if (!entry) {
      const threadId = previews[previews.length - 1]?.threadId ?? null;
      const matching = previews.filter(
        (item) => threadId === null || item.threadId === null || item.threadId === threadId,
      );
      this.#views.set(agentId, {
        agentId,
        threadId,
        revision: 0,
        activeTurnId: null,
        messages: matching.map((item) => item.message),
        references: {},
        pageInfo: { hasOlder: false, olderCursor: null },
        olderLoading: false,
        olderError: false,
        detached: false,
      });
      return;
    }
    if (entry.detached) {
      this.#views.delete(agentId);
      return;
    }
    const existingIds = this.#indices.get(agentId);
    const extra = previews
      .filter(
        (item) =>
          (entry.threadId === null || item.threadId === null || item.threadId === entry.threadId) &&
          !existingIds?.has(item.message.id),
      )
      .map((item) => item.message);
    if (!extra.length) {
      this.#views.delete(agentId);
      return;
    }
    this.#views.set(agentId, { ...entry, messages: [...entry.messages, ...extra] });
  }

  #publish(agentId: string, next: MobileConversation, reindex = true) {
    const entry = this.isObserved(agentId) ? next : this.#trim(agentId, next);
    if (!entry) {
      this.remove(agentId);
      return;
    }
    const current = this.#entries.get(agentId);
    const hadView = this.#views.has(agentId);
    if (entry === current && !hadView) return;
    this.#entries.set(agentId, entry);
    if (reindex || entry !== next)
      this.#indices.set(agentId, new Map(entry.messages.map((message, index) => [message.id, index])));
    this.#rebuildView(agentId);
    for (const listener of this.#listeners.get(agentId) ?? []) listener();
  }

  #trim(agentId: string, entry: MobileConversation): MobileConversation | undefined {
    if (entry.messages.length <= KEPT_MESSAGES) return entry;
    const latest = this.#latestPages.get(agentId);
    const first = latest ? entry.messages.findIndex((message) => message.id === latest.firstId) : -1;
    if (!latest || first < 0) return undefined;
    if (first === 0) return entry;
    return {
      ...entry,
      messages: entry.messages.slice(first),
      pageInfo: latest.pageInfo,
      olderLoading: false,
      olderError: false,
    };
  }

  markWarmed(agentId: string) {
    if (!this.isObserved(agentId) && this.#entries.get(agentId)) this.#warmed.add(agentId);
  }

  warmedAgentIds(): ReadonlySet<string> {
    return this.#warmed;
  }

  restore(page: ConversationPage, warmed = false) {
    if (this.#entries.get(page.agentId)) return;
    this.#applyPage(page, undefined, false, true);
    this.#cached.add(page.agentId);
    if (warmed && !this.isObserved(page.agentId)) this.#warmed.add(page.agentId);
  }

  cachedPage(agentId: string): ConversationPage | undefined {
    const current = this.#entries.get(agentId);
    if (current?.detached) return this.#beforeDetach.get(agentId);
    const entry = current ? this.#trim(agentId, current) : undefined;
    if (!entry) return undefined;
    const { olderLoading: _loading, olderError: _error, detached: _detached, ...page } = entry;
    return page;
  }

  applyPage(page: ConversationPage, cursor?: string, attach = false) {
    this.#applyPage(page, cursor, attach, false);
  }

  #applyPage(page: ConversationPage, cursor: string | undefined, attach: boolean, fromRestore: boolean) {
    if (cursor) this.flush();
    const current = this.#entries.get(page.agentId);
    if (cursor && (!current || current.threadId !== page.threadId || current.pageInfo.olderCursor !== cursor)) return;
    const journal = cursor ? undefined : this.#journals.get(page.agentId);
    const saved = current?.detached ? this.#beforeDetach.get(page.agentId) : undefined;
    const heldRevision = Math.max(journal?.base ?? current?.revision ?? 0, saved?.revision ?? 0);
    if (!cursor && current && page.revision < heldRevision && !this.#cached.has(page.agentId)) return;
    if (!cursor && !fromRestore) {
      this.#cached.delete(page.agentId);
      this.#pushPreviews.delete(page.agentId);
    }
    const sameThread = current?.threadId === page.threadId;
    const indices = sameThread ? this.#indices.get(page.agentId) : undefined;
    const overlap = page.messages.find((message) => indices?.has(message.id));
    if (!cursor && current?.detached && sameThread && !overlap && !attach && page.pageInfo.hasOlder) {
      this.#beforeDetach.set(page.agentId, replaceEqualDeep(saved, page));
      return;
    }
    if (!cursor) this.#beforeDetach.delete(page.agentId);
    const oldMessages = sameThread && current ? current.messages : [];
    const retain =
      sameThread &&
      (Boolean(cursor) || keepsEarlierMessages(oldMessages, current?.pageInfo, page.messages[0], page.pageInfo));
    const oldById = new Map(oldMessages.map((message) => [message.id, message]));
    const fetched = page.messages.map((message) => {
      const old = oldById.get(message.id);
      if (!old) return message;
      if (cursor) return old;
      return replaceEqualDeep(old, message);
    });
    const fetchedById = new Map(fetched.map((message) => [message.id, message]));
    const fetchedIds = new Set(fetchedById.keys());
    const first = retain && overlap ? (indices?.get(overlap.id) ?? 0) : 0;
    let messages: ConversationMessage[];
    if (cursor)
      messages = [
        ...fetched.filter((message) => !oldById.has(message.id)),
        ...oldMessages.map((message) =>
          fetchedIds.has(message.id) ? (fetchedById.get(message.id) ?? message) : message,
        ),
      ];
    else {
      messages = [...oldMessages.slice(0, first).filter((message) => !fetchedIds.has(message.id)), ...fetched];
    }
    const next = replaceEqualDeep(current, {
      ...page,
      ...(cursor && current ? { revision: current.revision, activeTurnId: current.activeTurnId } : {}),
      messages,
      references: { ...(retain ? current?.references : {}), ...page.references },
      pageInfo: !cursor && retain && current && first > 0 ? current.pageInfo : page.pageInfo,
      olderLoading: current?.olderLoading ?? false,
      olderError: false,
      detached: cursor ? (current?.detached ?? false) : false,
    });
    const firstId = page.messages[0]?.id;
    if (!cursor && firstId) this.#latestPages.set(page.agentId, { firstId, pageInfo: page.pageInfo });
    if (!journal) {
      this.#publish(page.agentId, next);
      return;
    }
    journal.deltas = journal.deltas.filter((delta) => delta.revision > page.revision);
    journal.base = page.revision;
    const replayed = streamDeltas(next, indexOf(next.messages), journal.deltas);
    this.#publish(page.agentId, replayed?.entry ?? next);
  }

  openExchangesBeforeLatest(agentId: string): string[] {
    const current = this.#entries.get(agentId);
    const firstId = this.#latestPages.get(agentId)?.firstId;
    const first = current && firstId ? current.messages.findIndex((message) => message.id === firstId) : -1;
    return current && first > 0 ? openExchangesOutside(current.messages.slice(0, first), []) : [];
  }

  replaceMessage(page: ConversationPage, messageId: string) {
    this.flush();
    const current = this.#entries.get(page.agentId);
    const message = page.messages.find((candidate) => candidate.id === messageId);
    if (!current || !message || current.threadId !== page.threadId || page.revision < current.revision) return;
    const index = current.messages.findIndex((candidate) => candidate.id === messageId);
    if (index < 0) return;
    const messages = [...current.messages];
    messages[index] = replaceEqualDeep(current.messages[index], message);
    if (messages[index] !== current.messages[index]) this.#publish(page.agentId, { ...current, messages });
  }

  applyAround(page: ConversationPage) {
    if (!this.isObserved(page.agentId)) return;
    this.flush();
    const current = this.#entries.get(page.agentId);
    const indices =
      current && !current.detached && current.threadId === page.threadId ? this.#indices.get(page.agentId) : undefined;
    const overlap = indices ? page.messages.findIndex((message) => indices.has(message.id)) : -1;
    if (current && overlap >= 0) {
      if (overlap === 0) return;
      this.#publish(page.agentId, {
        ...current,
        messages: [...page.messages.slice(0, overlap), ...current.messages],
        references: { ...current.references, ...page.references },
        pageInfo: page.pageInfo,
        olderError: false,
      });
      return;
    }
    const latest = current && !current.detached ? this.cachedPage(page.agentId) : undefined;
    if (latest) this.#beforeDetach.set(page.agentId, latest);
    this.#latestPages.delete(page.agentId);
    this.#upToDate.delete(page.agentId);
    this.#liveChanged();
    this.#publish(page.agentId, { ...page, olderLoading: false, olderError: false, detached: true });
  }

  loadLatest(
    agentId: string,
    read: ReadPage,
    isCurrent: () => boolean,
    refresh = false,
    attach = false,
  ): Promise<ConversationPage> {
    const pending = this.#loads.get(agentId);
    if (pending) {
      if (refresh) pending.dirty = true;
      if (attach) pending.attach = true;
      return pending.promise;
    }
    const serial = ++this.#latestLoads;
    const load: { promise: Promise<ConversationPage>; dirty: boolean; stale: boolean; attach: boolean } = {
      dirty: false,
      stale: false,
      attach,
      promise: Promise.resolve()
        .then(async () => {
          let page: ConversationPage;
          do {
            load.dirty = false;
            load.stale = false;
            page = await read();
            if (page.agentId !== agentId) throw new Error("The server returned a page for another conversation.");
            if (!isCurrent() || this.#loads.get(agentId) !== load) {
              this.#markMissedLatest(agentId, serial);
              return page;
            }
            this.applyPage(page, undefined, load.attach);
          } while (load.dirty || (load.stale && this.isObserved(agentId)));
          if (load.stale) return page;
          this.#upToDate.add(agentId);
          this.#liveChanged();
          this.#missedLatest.delete(agentId);
          this.#latestReads.set(agentId, serial);
          perfMarks.fresh("agent", agentId);
          return page;
        })
        .catch((error: unknown) => {
          this.#markMissedLatest(agentId, serial);
          throw error;
        })
        .finally(() => {
          if (this.#loads.get(agentId) === load) {
            this.#loads.delete(agentId);
            this.#journals.delete(agentId);
            this.#liveChanged();
            if (this.#deltas.has(agentId)) this.flush();
          }
        }),
    };
    this.#loads.set(agentId, load);
    this.#journals.set(agentId, { base: this.#entries.get(agentId)?.revision ?? 0, deltas: [] });
    this.#liveChanged();
    return load.promise;
  }

  async loadOlder(agentId: string, read: ReadPage, isCurrent: () => boolean) {
    const current = this.#entries.get(agentId);
    const cursor = current?.pageInfo.olderCursor;
    if (!current || current.olderLoading || !current.pageInfo.hasOlder || !cursor) return;
    const token = Symbol();
    this.#olderLoads.set(agentId, token);
    const valid = () => isCurrent() && this.#olderLoads.get(agentId) === token;
    this.#publish(agentId, { ...current, olderLoading: true, olderError: false }, false);
    try {
      const page = await read(cursor);
      if (page.agentId !== agentId) throw new Error("The server returned a page for another conversation.");
      if (valid()) this.applyPage(page, cursor);
    } catch {
      const latest = this.#entries.get(agentId);
      if (valid() && latest?.pageInfo.olderCursor === cursor)
        this.#publish(agentId, { ...latest, olderError: true }, false);
    } finally {
      const latest = this.#entries.get(agentId);
      if (this.#olderLoads.get(agentId) === token) {
        this.#olderLoads.delete(agentId);
        if (latest) this.#publish(agentId, { ...latest, olderLoading: false }, false);
      }
    }
  }

  enqueue(delta: Delta) {
    if (!this.#entries.get(delta.agentId)) return;
    if (!this.isObserved(delta.agentId) && !this.#upToDate.has(delta.agentId) && !this.#loads.has(delta.agentId))
      return;
    const pending = this.#deltas.get(delta.agentId) ?? [];
    pending.push(delta);
    this.#deltas.set(delta.agentId, pending);
    this.#cancelFrame ??= this.schedule(() => this.flush());
  }

  flush() {
    this.#cancelFrame?.();
    this.#cancelFrame = null;
    const pending = this.#deltas;
    this.#deltas = new Map();
    for (const [agentId, deltas] of pending) {
      this.#journals.get(agentId)?.deltas.push(...deltas);
      const current = this.#entries.get(agentId);
      const indices = this.#indices.get(agentId);
      if (!current || !indices) continue;
      const streamed = streamDeltas(current, indices, deltas);
      if (!streamed) continue;
      const previews = this.#pushPreviews.get(agentId);
      if (previews?.length) {
        const liveIds = new Set(streamed.entry.messages.map((message) => message.id));
        const kept = previews.filter((item) => !liveIds.has(item.message.id));
        if (kept.length) this.#pushPreviews.set(agentId, kept);
        else this.#pushPreviews.delete(agentId);
      }
      this.#publish(agentId, streamed.entry, streamed.added);
    }
  }
}

function indexOf(messages: ConversationMessage[]) {
  return new Map(messages.map((message, index) => [message.id, index]));
}

function streamDeltas(current: MobileConversation, indices: Map<string, number>, deltas: Delta[]) {
  let revision = current.revision;
  let threadId = current.threadId;
  let activeTurnId = current.activeTurnId;
  const updates = new Map<string, { event: Delta; parts: string[] }>();
  for (const event of deltas) {
    if (event.revision <= revision || (threadId !== null && event.threadId !== threadId)) continue;
    threadId = event.threadId;
    const update = updates.get(event.messageId);
    if (update) {
      update.parts.push(event.delta);
      if (event.itemType !== undefined && update.event.itemType === undefined) {
        update.event = { ...update.event, itemType: event.itemType };
      }
    } else updates.set(event.messageId, { event, parts: [event.delta] });
    revision = event.revision;
    activeTurnId = event.turnId;
  }
  if (!updates.size) return undefined;
  const messages = [...current.messages];
  let added = false;
  for (const [messageId, { event, parts }] of updates) {
    const text = parts.join("");
    const index = indices.get(messageId);
    if (index === undefined) {
      if (current.detached) continue;
      added = true;
      messages.push({
        id: messageId,
        turnId: event.turnId,
        author: "assistant",
        source: "assistant",
        text,
        createdAt: event.createdAt,
        status: "streaming",
        ...(event.itemType === undefined ? {} : { itemType: event.itemType }),
      });
    } else {
      const message = messages[index];
      if (!message) throw new Error("The streamed message is missing.");
      messages[index] = {
        ...message,
        text: message.text + text,
        status: "streaming",
        ...(event.itemType !== undefined && message.itemType === undefined ? { itemType: event.itemType } : {}),
      };
    }
  }
  return { entry: { ...current, messages, revision, activeTurnId, threadId }, added };
}
