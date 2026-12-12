import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import {
  type AttachmentSummary,
  CHANNEL_ROUTING_EVENT_ITEM_TYPE_PREFIX,
  type Channel,
  type ChannelMessage,
  type ChannelTask,
  type ConversationMessage,
  channelRoutingConversationEventItemType,
  fitAgentTaskTitle,
  isChannelMessage,
  isConversationMessage,
  parseChannelRoutingConversationEventItemType,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Result } from "effect";
import type {
  AgentHistoryTransferFailed,
  HistoryFile,
  HistoryThread,
  ImportHistoryThreadInput,
} from "../backend/agent-history-transfer";
import { messageFiles, withRoutineCopies } from "../backend/agent-history-transfer";
import {
  CHANNEL_REPLY_ID_PREFIX,
  channelReplyTurnRequestId,
  channelReplyTurnRequests,
} from "../backend/channel-replies";
import { channelHandoffAuthorId, channelHandoffSenderAgentId } from "../backend/channel-service";
import type { ChannelAssignment } from "../backend/channel-store";
import type { MailboxStore } from "../backend/mailbox-store";
import { type ArchiveFile, extractEntryEffect, readEntriesEffect, withArchive } from "./agent-archive";
import { type ArchiveOperationError, archiveCall, archiveFailure } from "./archive-effects";

const PART_MESSAGES = 200;
const PART_MAX_BYTES = 64 * 1024 * 1024;
const TITLE_SOURCES = ["auto", "agent", "user"] as const;
const ORIGINS = ["user", "agent"] as const;
const NO_AGENT_KEYS: ReadonlyMap<string, string> = new Map();

export interface TransferHistoryAgents {
  readTransferHistory(agentId: string): HistoryThread[];
  resolveTransferFile(
    attachmentId: string,
  ): Effect.Effect<{ path: string; mimeType: string; name: string } | null, AgentHistoryTransferFailed>;
  importTransferHistory(
    input: ImportHistoryThreadInput,
    readerId: string,
  ): Effect.Effect<void, AgentHistoryTransferFailed>;
}

export interface HistoryEntry {
  name: string;
  read: () => Promise<Uint8Array>;
}

interface IndexThread {
  main: boolean;
  title: string;
  titleSource: HistoryThread["titleSource"];
  origin: HistoryThread["origin"];
  archived: boolean;
  routineKey: string | null;
  parts: string[];
  preview?: string;
}

interface IndexFile {
  id: string;
  path: string;
  name: string;
  mimeType: string;
}

export const exportHistory = Effect.fn("InstanceTransfer.exportHistory")(function* (
  agents: TransferHistoryAgents,
  agentId: string,
  prefix: string,
  agentKeys: ReadonlyMap<string, string>,
  entries: HistoryEntry[],
): Effect.fn.Return<{ index: string | null; bytes: number }, ArchiveOperationError> {
  const threads = agents.readTransferHistory(agentId);
  if (threads.length === 0) return { index: null, bytes: 0 };
  const folder = `${prefix}history`;
  const files: IndexFile[] = [];
  const fileIds = new Set<string>();
  const indexThreads: IndexThread[] = [];
  let bytes = 0;
  for (const [threadIndex, thread] of threads.entries()) {
    const messages = thread.messages.map((message) => exportedMessage(message, agentKeys));
    bytes += yield* addMessageFiles(
      (id) => agents.resolveTransferFile(id),
      messages,
      `${folder}/files/`,
      files,
      fileIds,
      entries,
    );
    const parts: string[] = [];
    for (let start = 0; start < messages.length; start += PART_MESSAGES) {
      const name = `${folder}/chat-${threadIndex + 1}-${parts.length + 1}.json`;
      const part = jsonPart(messages.slice(start, start + PART_MESSAGES));
      bytes += part.bytes;
      parts.push(name);
      entries.push({ name, read: part.read });
    }
    indexThreads.push({
      main: thread.main,
      title: thread.title,
      titleSource: thread.titleSource,
      origin: thread.origin,
      archived: thread.archived,
      routineKey: thread.routineId,
      parts,
      ...(thread.preview ? { preview: thread.preview } : {}),
    });
  }
  const index = `${folder}/index.json`;
  const data = new TextEncoder().encode(JSON.stringify({ threads: indexThreads, files }));
  entries.push({ name: index, read: () => Promise.resolve(data) });
  return { index, bytes: bytes + data.byteLength };
});

function exportedMessage(message: ConversationMessage, agentKeys: ReadonlyMap<string, string>): ConversationMessage {
  const { delivery: _delivery, reaction: _reaction, reactions: _reactions, senderAgentId, ...rest } = message;
  const sender = senderAgentId ? agentKeys.get(senderAgentId) : undefined;
  return { ...rest, ...(sender ? { senderAgentId: sender } : {}) };
}

export const importHistory = Effect.fn("InstanceTransfer.importHistory")(function* (
  archive: ArchiveFile,
  agents: TransferHistoryAgents,
  input: {
    index: string;
    agentId: string;
    agentName: string;
    prefix: string;
    agentIds: ReadonlyMap<string, string>;
    routineIds: ReadonlyMap<string, string>;
    runIds: ReadonlyMap<string, string>;
    scratch: string;
    readerId: string;
  },
  warnings: string[],
) {
  const folder = `${input.prefix}history/`;
  const index = decodeIndex((yield* readEntriesEffect(archive, [input.index], PART_MAX_BYTES))[input.index], folder);
  if (!index) {
    warnings.push(sourceText("error.import.transferHistorySkipped", { name: input.agentName }));
    return;
  }
  const directory = join(input.scratch, randomUUID());
  yield* Effect.acquireUseRelease(
    archiveCall(() => mkdir(directory, { recursive: true, mode: 0o700 })),
    () =>
      Effect.gen(function* () {
        const files = yield* extractMessageFiles(archive, index.files, directory);
        let failed = 0;
        for (const thread of index.threads) {
          const result = yield* Effect.result(
            Effect.gen(function* () {
              const messages: ConversationMessage[] = [];
              for (const part of thread.parts) {
                const bytes = (yield* readEntriesEffect(archive, [part], PART_MAX_BYTES))[part];
                messages.push(...decodePart(bytes));
              }
              if (messages.length === 0) return;
              yield* agents
                .importTransferHistory(
                  {
                    agentId: input.agentId,
                    thread: { ...thread, routineId: thread.routineKey, messages },
                    files,
                    agentIds: input.agentIds,
                    routineIds: input.routineIds,
                    runIds: input.runIds,
                  },
                  input.readerId,
                )
                .pipe(Effect.mapError((failure) => archiveFailure(failure.cause)));
            }),
          );
          if (Result.isFailure(result)) failed += 1;
        }
        if (failed > 0)
          warnings.push(sourceText("error.import.transferChatsSkipped", { name: input.agentName, count: failed }));
      }),
    () => archiveCall(() => rm(directory, { recursive: true, force: true })).pipe(Effect.ignore),
  );
});

const addMessageFiles = Effect.fn("InstanceTransfer.addMessageFiles")(function* (
  resolveFile: TransferHistoryAgents["resolveTransferFile"],
  messages: readonly ConversationMessage[],
  folder: string,
  files: IndexFile[],
  fileIds: Set<string>,
  entries: HistoryEntry[],
): Effect.fn.Return<number> {
  let bytes = 0;
  for (const attachment of messages.flatMap(messageFiles)) {
    if (fileIds.has(attachment.id)) continue;
    fileIds.add(attachment.id);
    const file = yield* resolveFile(attachment.id).pipe(Effect.orElseSucceed(() => null));
    if (!file) continue;
    const path = `${folder}${files.length + 1}`;
    files.push({ id: attachment.id, path, name: file.name, mimeType: file.mimeType });
    bytes += attachment.size;
    entries.push({ name: path, read: () => readFile(file.path) });
  }
  return bytes;
});

const extractMessageFiles = Effect.fn("InstanceTransfer.extractMessageFiles")(function* (
  archive: ArchiveFile,
  files: readonly IndexFile[],
  directory: string,
): Effect.fn.Return<Map<string, HistoryFile>, ArchiveOperationError> {
  const extracted = new Map<string, HistoryFile>();
  yield* withArchive(archive.path, (handle) =>
    Effect.gen(function* () {
      for (const [number, file] of files.entries()) {
        const entry = archive.entries.get(file.path);
        if (!entry) continue;
        const target = join(directory, String(number + 1));
        const written = yield* Effect.result(extractEntryEffect(handle, entry, target, 0o600));
        if (Result.isSuccess(written))
          extracted.set(file.id, { path: target, name: file.name, mimeType: file.mimeType });
      }
    }),
  );
  return extracted;
});

function decodeIndex(
  bytes: Uint8Array | undefined,
  folder: string,
): { threads: IndexThread[]; files: IndexFile[] } | null {
  return parsed(bytes, (value) => decodeIndexValue(value, folder), null);
}

function decodeIndexValue(value: unknown, folder: string): { threads: IndexThread[]; files: IndexFile[] } | null {
  if (!isDynamicRecord(value) || !Array.isArray(value.threads) || !Array.isArray(value.files)) return null;
  const inFolder = (path: unknown): path is string =>
    typeof path === "string" && path.startsWith(folder) && !path.includes("..");
  const threads = value.threads.flatMap((item): IndexThread[] => {
    if (!isDynamicRecord(item) || !Array.isArray(item.parts) || !item.parts.every(inFolder)) return [];
    const titleSource = TITLE_SOURCES.find((known) => known === item.titleSource) ?? "agent";
    const origin = ORIGINS.find((known) => known === item.origin) ?? "user";
    return [
      {
        main: item.main === true,
        title:
          typeof item.title === "string" && item.title.trim()
            ? fitAgentTaskTitle(item.title)
            : sourceText("status.agent.importedChatTitle"),
        titleSource,
        origin,
        archived: item.archived === true,
        routineKey: typeof item.routineKey === "string" ? item.routineKey : null,
        parts: item.parts,
        ...(item.main === true && typeof item.preview === "string" ? { preview: item.preview } : {}),
      },
    ];
  });
  const files = value.files.flatMap((item): IndexFile[] =>
    isDynamicRecord(item) &&
    typeof item.id === "string" &&
    inFolder(item.path) &&
    typeof item.name === "string" &&
    typeof item.mimeType === "string"
      ? [{ id: item.id, path: item.path, name: item.name.slice(0, 255), mimeType: item.mimeType.slice(0, 255) }]
      : [],
  );
  const main = threads.findIndex((thread) => thread.main);
  return { threads: threads.filter((thread, number) => !thread.main || number === main), files };
}

function decodePart(bytes: Uint8Array | undefined): ConversationMessage[] {
  return parsed(bytes, (value) => (Array.isArray(value) ? value.filter(isConversationMessage) : []), []);
}

function parsed<T>(bytes: Uint8Array | undefined, decode: (value: unknown) => T, fallback: T): T {
  if (!bytes) return fallback;
  try {
    return decode(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
  } catch {
    return fallback;
  }
}

export interface TransferChannelHistory {
  store: {
    get(channelId: string): Channel;
    messages(channelId: string, before?: number, limit?: number): ChannelMessage[];
    tasks(channelId: string): ChannelTask[];
    assignments(channelId: string): ChannelAssignment[];
    update(channel: Channel, changes: { messages: ChannelMessage[] }, operationId?: string): Channel;
    context(channelId: string, agentId: string): { threadId: string };
  };
  mailbox: Pick<
    MailboxStore,
    "stageGeneratedCopy" | "persistGeneratedAttachmentsWith" | "discardStagedGeneratedAttachments"
  >;
}

export type ChannelFile = IndexFile;

interface ImportChannelInput {
  channelId: string;
  parts: readonly string[];
  files: readonly ChannelFile[];
  prefix: string;
  agentIds: ReadonlyMap<string, string>;
  routineIds: ReadonlyMap<string, string>;
  runIds: ReadonlyMap<string, string>;
  exporter: string | null;
  actor: { id: string; name: string };
  fileOwner: string | null;
  scratch: string;
}

export const exportChannelMessages = Effect.fn("InstanceTransfer.exportChannelMessages")(function* (
  channels: TransferChannelHistory,
  resolveFile: TransferHistoryAgents["resolveTransferFile"],
  channelId: string,
  prefix: string,
  agentKeys: ReadonlyMap<string, string>,
  entries: HistoryEntry[],
): Effect.fn.Return<{ parts: string[]; files: ChannelFile[]; bytes: number }> {
  const tasks = new Map(channels.store.tasks(channelId).map((task) => [task.id, task]));
  const turnRequests = channelReplyTurnRequests(channels.store.assignments(channelId));
  const messages = channels.store.messages(channelId).flatMap((entry): ChannelMessage[] => {
    const relatedAgentKeys = entry.taskId !== null || entry.importedAgentReferencesResolved ? agentKeys : NO_AGENT_KEYS;
    const author = remapChannelAuthor(entry, entry.author.kind === "agent" ? agentKeys : relatedAgentKeys);
    if (!author) return [];
    const { importedAgentReferencesResolved: _resolved, ...message } = entry;
    const replyToMessageId =
      !entry.id.startsWith(CHANNEL_REPLY_ID_PREFIX) &&
      !entry.message.replyToMessageId?.startsWith(CHANNEL_REPLY_ID_PREFIX) &&
      entry.taskId
        ? (turnRequests(entry) ?? channelReplyTurnRequestId(entry, tasks.get(entry.taskId) ?? null))
        : undefined;
    const exported = exportedMessage(entry.message, agentKeys);
    return [
      {
        ...message,
        author,
        taskId: null,
        ...remapChannelRecipients(entry, agentKeys),
        message: remapChannelRouting(replyToMessageId ? { ...exported, replyToMessageId } : exported, relatedAgentKeys),
      },
    ];
  });
  const files: ChannelFile[] = [];
  const fileIds = new Set<string>();
  let bytes = 0;
  bytes += yield* addMessageFiles(
    resolveFile,
    messages.map((entry) => entry.message),
    `${prefix}files/`,
    files,
    fileIds,
    entries,
  );
  const parts: string[] = [];
  for (let start = 0; start < messages.length; start += PART_MESSAGES) {
    const name = `${prefix}messages-${parts.length + 1}.json`;
    const part = jsonPart(messages.slice(start, start + PART_MESSAGES));
    bytes += part.bytes;
    parts.push(name);
    entries.push({ name, read: part.read });
  }
  return { parts, files, bytes };
});

function remapChannelAuthor(
  entry: ChannelMessage,
  agentIds: ReadonlyMap<string, string>,
): ChannelMessage["author"] | null {
  if (entry.author.kind === "agent") {
    const id = agentIds.get(entry.author.id);
    return id ? { ...entry.author, id } : null;
  }
  const sender = channelHandoffSenderAgentId(entry);
  return sender ? { ...entry.author, id: channelHandoffAuthorId(agentIds.get(sender) ?? "") } : entry.author;
}

function remapChannelRecipients(
  entry: ChannelMessage,
  agentIds: ReadonlyMap<string, string>,
): Pick<ChannelMessage, "handoffRecipientAgentId" | "handoffRecipientAgentIds"> {
  const { handoffRecipientAgentId: recipient, handoffRecipientAgentIds: recipients } = entry;
  return {
    ...(recipient === undefined
      ? {}
      : { handoffRecipientAgentId: recipient === null ? null : (agentIds.get(recipient) ?? null) }),
    ...(recipients === undefined
      ? {}
      : { handoffRecipientAgentIds: recipients === null ? null : remapChannelRecipientList(recipients, agentIds) }),
  };
}

function remapChannelRecipientList(
  recipients: readonly string[],
  agentIds: ReadonlyMap<string, string>,
): string[] | null {
  const mapped: string[] = [];
  for (const recipient of recipients) {
    const id = agentIds.get(recipient);
    if (!id) return null;
    mapped.push(id);
  }
  return mapped;
}

function remapChannelRouting(message: ConversationMessage, agentIds: ReadonlyMap<string, string>): ConversationMessage {
  const routing = parseChannelRoutingConversationEventItemType(message.itemType);
  if (!routing) return message;
  const target = agentIds.get(routing.agentId);
  return {
    ...message,
    itemType: target
      ? channelRoutingConversationEventItemType(routing.action, target)
      : `${CHANNEL_ROUTING_EVENT_ITEM_TYPE_PREFIX}${routing.action}:`,
  };
}

function jsonPart(value: readonly unknown[]): { bytes: number; read: HistoryEntry["read"] } {
  return {
    bytes: Buffer.byteLength(JSON.stringify(value)),
    read: () => Promise.resolve(new TextEncoder().encode(JSON.stringify(value))),
  };
}

export const importChannelMessages = Effect.fn("InstanceTransfer.importChannelMessages")(function* (
  archive: ArchiveFile,
  channels: TransferChannelHistory,
  input: ImportChannelInput,
): Effect.fn.Return<void, ArchiveOperationError> {
  const directory = join(input.scratch, randomUUID());
  yield* Effect.acquireUseRelease(
    archiveCall(() => mkdir(directory, { recursive: true, mode: 0o700 })),
    () => importChannelParts(archive, channels, input, directory),
    () => archiveCall(() => rm(directory, { recursive: true, force: true })).pipe(Effect.ignore),
  );
});

const readChannelPart = Effect.fn("InstanceTransfer.readChannelPart")(function* (archive: ArchiveFile, part: string) {
  const bytes = (yield* readEntriesEffect(archive, [part], PART_MAX_BYTES))[part];
  return parsed(bytes, (value) => (Array.isArray(value) ? value.filter(isChannelMessage) : []), []);
});

const archiveReplyScope = Effect.fn("InstanceTransfer.archiveReplyScope")(function* (
  archive: ArchiveFile,
  parts: readonly string[],
) {
  const rows = new Map<
    string,
    {
      author: string;
      channelId: string;
      id: string;
      order: number;
      replyTo: string | null | undefined;
      turnId: string | undefined;
      answer: boolean;
    }
  >();
  const duplicate = new Set<string>();
  const duplicateTurns = new Set<string>();
  const directedTurns = new Set<string>();
  const directedAuthors = new Set<string>();
  const unboundDirectedAuthors = new Set<string>();
  const scopes = new Map<string, { requestId: string; verified: boolean } | null>();
  const key = (...values: string[]) => JSON.stringify(values);
  let order = 0;
  for (const part of parts) {
    for (const entry of yield* readChannelPart(archive, part)) {
      if (entry.author.kind !== "agent") continue;
      const {
        channelId,
        id,
        author: { id: author },
        message: { author: role, turnId, replyToMessageId, itemType },
      } = entry;
      const rowKey = key(channelId, id);
      const earlier = rows.get(rowKey);
      if (earlier) {
        duplicate.add(rowKey);
        if (earlier.turnId) duplicateTurns.add(key(channelId, earlier.turnId, earlier.author));
        if (turnId) duplicateTurns.add(key(channelId, turnId, author));
      } else {
        rows.set(rowKey, {
          author,
          channelId,
          id,
          order: order++,
          replyTo: replyToMessageId,
          turnId,
          answer: role === "assistant" && itemType !== "commentary",
        });
      }
      const sendsReply = id.startsWith(CHANNEL_REPLY_ID_PREFIX);
      if (!sendsReply && !replyToMessageId?.startsWith(CHANNEL_REPLY_ID_PREFIX)) continue;
      const authorKey = key(channelId, author);
      directedAuthors.add(authorKey);
      if (!turnId) {
        unboundDirectedAuthors.add(authorKey);
        continue;
      }
      directedTurns.add(key(channelId, turnId));
      const turnKey = key(channelId, turnId, author);
      const scope = scopes.get(turnKey);
      if (sendsReply || !replyToMessageId || (scope !== undefined && scope?.requestId !== replyToMessageId))
        scopes.set(turnKey, null);
      else if (scope === undefined) scopes.set(turnKey, { requestId: replyToMessageId, verified: false });
    }
  }
  for (const [rowKey, row] of rows) {
    const requested = row.replyTo;
    if (row.id.startsWith(CHANNEL_REPLY_ID_PREFIX) || !requested || !row.turnId || !row.answer) continue;
    const turnKey = key(row.channelId, row.turnId, row.author);
    const scope = scopes.get(turnKey);
    if (scope?.requestId !== requested || duplicateTurns.has(turnKey)) continue;
    const requestKey = key(row.channelId, requested);
    const request = rows.get(requestKey);
    const targetKey = request?.replyTo ? key(row.channelId, request.replyTo) : null;
    const target = targetKey ? rows.get(targetKey) : undefined;
    if (
      request &&
      target &&
      targetKey &&
      request.answer &&
      request.order < row.order &&
      target.order < request.order &&
      target.author === row.author &&
      request.author !== row.author &&
      !duplicate.has(rowKey) &&
      !duplicate.has(requestKey) &&
      !duplicate.has(targetKey)
    )
      scope.verified = true;
  }
  return (entry: ChannelMessage): string | null | undefined => {
    if (
      entry.author.kind !== "agent" ||
      entry.message.itemType !== "commentary" ||
      entry.message.replyToMessageId?.startsWith(CHANNEL_REPLY_ID_PREFIX)
    )
      return undefined;
    const { turnId } = entry.message;
    const authorKey = key(entry.channelId, entry.author.id);
    if (!turnId) return directedAuthors.has(authorKey) ? null : undefined;
    if (!directedTurns.has(key(entry.channelId, turnId)))
      return unboundDirectedAuthors.has(authorKey) ? null : undefined;
    const scope = scopes.get(key(entry.channelId, turnId, entry.author.id));
    return scope?.verified ? scope.requestId : null;
  };
});

const importChannelParts = Effect.fn("InstanceTransfer.importChannelParts")(function* (
  archive: ArchiveFile,
  channels: TransferChannelHistory,
  input: ImportChannelInput,
  directory: string,
): Effect.fn.Return<void, ArchiveOperationError> {
  const files = yield* extractMessageFiles(
    archive,
    input.files.filter((file) => file.path.startsWith(input.prefix)),
    directory,
  );
  const threads = new Map<string, string>();
  const threadOf = (agentId: string) => {
    let threadId = threads.get(agentId);
    if (!threadId) {
      threadId = channels.store.context(input.channelId, agentId).threadId;
      threads.set(agentId, threadId);
    }
    return threadId;
  };
  const ids = new Map<string, string>();
  const copyId = (sourceId: string): string => {
    const saved = ids.get(sourceId);
    if (saved) return saved;
    const id = sourceId.startsWith(CHANNEL_REPLY_ID_PREFIX)
      ? `${CHANNEL_REPLY_ID_PREFIX}${randomUUID()}`
      : randomUUID();
    ids.set(sourceId, id);
    return id;
  };
  const parts = input.parts.filter((part) => part.startsWith(input.prefix) && !part.includes(".."));
  const replyScope = yield* archiveReplyScope(archive, parts);
  const unresolvedReplyId = `${CHANNEL_REPLY_ID_PREFIX}${randomUUID()}`;
  for (const part of parts) {
    const batch = (yield* readChannelPart(archive, part)).flatMap((entry): ChannelMessage[] => {
      let author = remapChannelAuthor(entry, input.agentIds);
      if (!author) return [];
      if (
        author.kind === "member" &&
        entry.author.id === input.exporter &&
        !entry.author.id.startsWith(channelHandoffAuthorId(""))
      )
        author = { kind: "member", ...input.actor };
      const id = copyId(entry.id);
      const {
        delivery: _delivery,
        reaction: _reaction,
        reactions: _reactions,
        exchange: _exchange,
        ...message
      } = entry.message;
      const senderAgentId = message.senderAgentId ? input.agentIds.get(message.senderAgentId) : undefined;
      const scope = replyScope(entry);
      const sourceReply = scope === null ? unresolvedReplyId : (scope ?? message.replyToMessageId);
      const replyTo = sourceReply
        ? (ids.get(sourceReply) ?? (sourceReply.startsWith(CHANNEL_REPLY_ID_PREFIX) ? copyId(sourceReply) : undefined))
        : undefined;
      const recipients = remapChannelRecipients(entry, input.agentIds);
      const {
        senderAgentId: _sender,
        replyToMessageId: _reply,
        ...rest
      } = remapChannelRouting(withRoutineCopies(message, input.routineIds, input.runIds), input.agentIds);
      const handoff = channelHandoffSenderAgentId({ ...entry, author });
      const routing = parseChannelRoutingConversationEventItemType(rest.itemType);
      return [
        {
          id,
          channelId: input.channelId,
          sequence: 0,
          author,
          taskId: null,
          superseded: entry.superseded,
          ...((handoff || routing) &&
          recipients.handoffRecipientAgentId !== null &&
          recipients.handoffRecipientAgentIds !== null
            ? { importedAgentReferencesResolved: true }
            : {}),
          ...recipients,
          message: {
            ...rest,
            id,
            status: rest.status === "streaming" ? "interrupted" : rest.status,
            ...(senderAgentId ? { senderAgentId } : {}),
            ...(replyTo ? { replyToMessageId: replyTo } : {}),
          },
        },
      ];
    });
    if (batch.length === 0) continue;
    const staged: string[] = [];
    yield* Effect.gen(function* () {
      const copies = new Map<string, AttachmentSummary>();
      for (const entry of batch) {
        const owner = entry.author.kind === "agent" ? entry.author.id : input.fileOwner;
        if (!owner) continue;
        for (const attachment of messageFiles(entry.message)) {
          const file = files.get(attachment.id);
          if (!file || copies.has(attachment.id)) continue;
          const copy = yield* channels.mailbox
            .stageGeneratedCopy({ ...file, sourcePath: file.path, ownerAgentId: owner, ownerThreadId: threadOf(owner) })
            .pipe(Effect.mapError((failure) => archiveFailure(failure.cause)));
          staged.push(copy.id);
          copies.set(attachment.id, copy);
        }
      }
      const written = batch.map((entry) => ({ ...entry, message: withMessageFiles(entry.message, copies) }));
      yield* archiveCall(async () => {
        channels.mailbox.persistGeneratedAttachmentsWith(staged, "attachment.history-imported", () =>
          channels.store.update(channels.store.get(input.channelId), { messages: written }),
        );
      });
    }).pipe(Effect.onError(() => channels.mailbox.discardStagedGeneratedAttachments(staged).pipe(Effect.ignore)));
  }
});

function withMessageFiles(
  message: ConversationMessage,
  copies: ReadonlyMap<string, AttachmentSummary>,
): ConversationMessage {
  if (copies.size === 0) return message;
  const file = (attachment: AttachmentSummary) => copies.get(attachment.id) ?? attachment;
  return {
    ...message,
    ...(message.attachments ? { attachments: message.attachments.map(file) } : {}),
    ...(message.voiceRecording ? { voiceRecording: file(message.voiceRecording) } : {}),
  };
}

export function decodeChannelFiles(value: unknown, prefix: string): ChannelFile[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): ChannelFile[] =>
    isDynamicRecord(item) &&
    typeof item.id === "string" &&
    typeof item.path === "string" &&
    item.path.startsWith(`${prefix}files/`) &&
    !item.path.includes("..") &&
    typeof item.name === "string" &&
    typeof item.mimeType === "string"
      ? [{ id: item.id, path: item.path, name: item.name.slice(0, 255), mimeType: item.mimeType.slice(0, 255) }]
      : [],
  );
}
