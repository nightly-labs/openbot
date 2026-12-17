import type { AgentEvent, ConversationSnapshot } from "@openbot/contracts/ipc";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import type { OpenBotDatabase, StreamingMessageWrite } from "../openbot-database";
import { perfCount } from "../perf-probe-hooks";
import type { ConversationRuntime } from "./conversation-runtime";
import { copyReplyFragment } from "./reply-mask";

const logger = createOpenBotLogger("delta-buffer");

const STORAGE_FAILURE_CODES = new Set([5, 6, 10, 13, 14]);
const SEND_INTERVAL_MS = 100;
const SAVE_INTERVAL_MS = 1000;
const SEND_AT_ONCE_BYTES = 8 * 1024;

function isStorageFailure(error: unknown): boolean {
  if (!(error instanceof Error) || !("code" in error) || error.code !== "ERR_SQLITE_ERROR") return false;
  return "errcode" in error && typeof error.errcode === "number" && STORAGE_FAILURE_CODES.has(error.errcode & 0xff);
}

export interface PendingDeltaInput {
  agentId: string;
  externalThreadId: string;
  publicThreadId: string;
  turnId: string;
  messageId: string;
  text: string;
  createdAt: string;
  itemType?: string;
}

interface StreamingMessage extends PendingDeltaInput {
  bytes: number;
  unsavedBytes: number;
  unsent: boolean;
}

interface SavingMessage {
  key: string;
  message: StreamingMessage;
  snapshot: ConversationSnapshot;
}

export interface DeltaBufferHooks {
  emit(event: AgentEvent): void;
}

export interface DeltaBufferOptions {
  conversation: ConversationRuntime;
  database: OpenBotDatabase;
  hooks: DeltaBufferHooks;
}

export class DeltaBuffer {
  readonly #conversation: ConversationRuntime;
  readonly #database: OpenBotDatabase;
  readonly #hooks: DeltaBufferHooks;
  readonly #messages = new Map<string, StreamingMessage>();
  #sendTick: NodeJS.Timeout | null = null;
  #saveTick: NodeJS.Timeout | null = null;
  #saveFailing = false;

  constructor(options: DeltaBufferOptions) {
    this.#conversation = options.conversation;
    this.#database = options.database;
    this.#hooks = options.hooks;
    options.conversation.onBeforePublish((snapshot) => this.#saveBeforePublish(snapshot));
  }

  #saveBeforePublish(snapshot: ConversationSnapshot): void {
    if (this.#saveFailing || this.#messages.size === 0) return;
    const shownIds = new Set(snapshot.messages.map((message) => message.id));
    let saved = false;
    for (const [key, message] of [...this.#messages]) {
      if (!message.unsent || message.agentId !== snapshot.agentId || !shownIds.has(message.messageId)) continue;
      this.#flush(key, true);
      if (this.#saveFailing) return;
      saved = true;
    }
    if (!saved) return;
    try {
      snapshot.revision = this.#database.reserveConversationRevision();
    } catch (error) {
      if (!isStorageFailure(error)) throw error;
      this.#saveFailed(error);
    }
  }

  buffer(delta: PendingDeltaInput): void {
    perfCount("delta.buffered");
    const key = `${delta.externalThreadId}:${delta.turnId}:${delta.messageId}`;
    const bytes = Buffer.byteLength(delta.text, "utf8");
    const message = this.#messages.get(key) ?? { ...delta, text: "", bytes: 0, unsavedBytes: 0, unsent: true };
    message.text += copyReplyFragment(delta.text);
    message.bytes += bytes;
    message.unsavedBytes += bytes;
    message.unsent = true;
    if (delta.itemType !== undefined) message.itemType = delta.itemType;
    this.#messages.set(key, message);
    if (!this.#saveFailing && message.bytes >= SEND_AT_ONCE_BYTES) this.#sendLive(message);
    this.#scheduleSend();
    this.#scheduleSave();
  }

  flush(key: string): void {
    this.#flush(key, false);
  }

  #flush(key: string, keepOnFailure: boolean): void {
    const message = this.#messages.get(key);
    if (!message) return;
    this.#messages.delete(key);
    perfCount("delta.flush");
    perfCount("delta.flushBytes", message.unsavedBytes);
    const snapshot = this.#conversation.ensureSnapshot(message.agentId, message.publicThreadId);
    let revision: number;
    try {
      revision = this.#database.persistStreamingMessage(streamingWrite(snapshot, message));
    } catch (error) {
      if (!isStorageFailure(error)) throw error;
      this.#saveFailed(error);
      if (keepOnFailure) this.#keep(key, message);
      return;
    }
    this.#saved();
    if (message.unsent) this.#send(snapshot, message, revision);
  }

  flushTurn(turnId: string): void {
    for (const [key, message] of this.#messages) {
      if (message.turnId === turnId) this.flush(key);
    }
  }

  saveAgent(agentId: string): void {
    for (const [key, message] of [...this.#messages]) {
      if (message.agentId === agentId) this.#flush(key, true);
    }
  }

  #scheduleSend(): void {
    if (this.#sendTick) return;
    this.#sendTick = setTimeout(() => this.#sendWaiting(), SEND_INTERVAL_MS);
  }

  #scheduleSave(): void {
    if (this.#saveTick) return;
    this.#saveTick = setTimeout(() => this.#saveWaiting(), SAVE_INTERVAL_MS);
  }

  #sendWaiting(): void {
    this.#sendTick = null;
    if (this.#saveFailing) return;
    for (const message of this.#messages.values()) {
      if (message.unsent && !this.#sendLive(message)) return;
    }
  }

  #sendLive(message: StreamingMessage): boolean {
    let revision: number;
    try {
      revision = this.#database.reserveConversationRevision();
    } catch (error) {
      if (!isStorageFailure(error)) throw error;
      this.#saveFailed(error);
      return false;
    }
    perfCount("delta.sent");
    const snapshot = this.#conversation.ensureSnapshot(message.agentId, message.publicThreadId);
    this.#send(snapshot, message, revision);
    message.text = "";
    message.bytes = 0;
    return true;
  }

  #saveWaiting(): void {
    this.#saveTick = null;
    if (this.#messages.size === 0) return;
    const saving = this.#takeAll();
    perfCount("delta.flush");
    let results: ReturnType<OpenBotDatabase["persistStreamingMessages"]>;
    try {
      results = this.#database.persistStreamingMessages(
        saving.map(({ snapshot, message }) => streamingWrite(snapshot, message)),
      );
    } catch (error) {
      if (!isStorageFailure(error)) throw error;
      this.#saveFailed(error);
      for (const { key, message } of saving) this.#keep(key, message);
      return;
    }
    let unexpected: { error: unknown } | undefined;
    let failed = false;
    for (const [index, { key, message, snapshot }] of saving.entries()) {
      const result = results[index];
      if (!result) continue;
      if ("error" in result) {
        if (!isStorageFailure(result.error)) {
          unexpected ??= result;
          continue;
        }
        if (!failed) this.#saveFailed(result.error);
        failed = true;
        this.#keep(key, message);
        continue;
      }
      perfCount("delta.flushBytes", message.unsavedBytes);
      if (message.unsent) this.#send(snapshot, message, result.revision);
    }
    if (!failed) this.#saved();
    if (unexpected) throw unexpected.error;
  }

  #takeAll(): SavingMessage[] {
    const saving = [...this.#messages].map(([key, message]) => ({
      key,
      message,
      snapshot: this.#conversation.ensureSnapshot(message.agentId, message.publicThreadId),
    }));
    this.#messages.clear();
    return saving;
  }

  #keep(key: string, message: StreamingMessage): void {
    this.#messages.set(key, message);
    this.#scheduleSave();
  }

  #saveFailed(error: unknown): void {
    if (!this.#saveFailing) logger.warn("Unable to save streamed text; a later save stores it", toLogValue(error));
    this.#saveFailing = true;
  }

  #saved(): void {
    if (this.#saveFailing) logger.info("Streamed text is saved again");
    this.#saveFailing = false;
  }

  #send(snapshot: ConversationSnapshot, message: StreamingMessage, revision: number): void {
    snapshot.revision = revision;
    message.unsent = false;
    const stored = snapshot.messages.find((item) => item.id === message.messageId);
    const itemType = stored?.itemType ?? message.itemType;
    this.#hooks.emit({
      type: "conversation-delta",
      agentId: message.agentId,
      threadId: message.publicThreadId,
      turnId: message.turnId,
      messageId: message.messageId,
      delta: message.text,
      createdAt: stored?.createdAt ?? message.createdAt,
      revision,
      ...(itemType === undefined ? {} : { itemType }),
    });
  }

  dispose(): void {
    if (this.#sendTick) clearTimeout(this.#sendTick);
    if (this.#saveTick) clearTimeout(this.#saveTick);
    this.#sendTick = null;
    this.#saveTick = null;
    if (this.#messages.size === 0) return;
    const saving = this.#takeAll();
    try {
      const results = this.#database.persistStreamingMessages(
        saving.map(({ snapshot, message }) => streamingWrite(snapshot, message)),
      );
      const failure = results.find((result) => "error" in result);
      if (failure && "error" in failure) logger.warn("Unable to save streamed text at stop", toLogValue(failure.error));
    } catch (error) {
      logger.warn("Unable to save streamed text at stop", toLogValue(error));
    }
  }
}

function streamingWrite(snapshot: ConversationSnapshot, message: StreamingMessage): StreamingMessageWrite {
  return {
    snapshot,
    messageId: message.messageId,
    eventType: "response.delta-flushed",
    detail: {
      turnId: message.turnId,
      messageId: message.messageId,
      bytes: message.unsavedBytes,
    },
  };
}
