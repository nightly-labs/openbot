import { lstat, readdir, realpath, rm, statfs } from "node:fs/promises";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AgentStorageRow,
  CLEARABLE_STORAGE_CATEGORIES,
  type ClearableStorageCategory,
  type ConversationStorageRow,
  type GetStorageUsageInput,
  isWorkflowBuilderAgentId,
  STORAGE_LIMITS,
  type StorageBreakdown,
  type StorageCategory,
  type StorageDisk,
  type StorageUsage,
  type StoredFileRow,
  withoutWorkflowBuilder,
} from "@openbot/contracts/ipc";
import { isOneOf } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Exit, Fiber, Result, Scope, Semaphore } from "effect";
import {
  type StoragePlacement,
  type StorageThread,
  storagePlacementPage,
  storageThreadSize,
  storageThreads,
} from "./database/storage-usage-queries";
import type { MailboxStore, MailboxStoredFile } from "./mailbox-store";
import { StoredStateFailure, storedIO, storedSync } from "./stored-state-effects";
import type { UserFilesBytes } from "./user-files-bytes";
import type { WorkflowFileOwner } from "./workflows/workflow-file-owners";

interface StorageRoots {
  database: string;
  downloads: string;
  caches: readonly string[];
  logs: readonly string[];
  runtimes: string | null;
  data: string;
}

export interface StorageAgent {
  id: string;
  workspacePath: string;
}

export interface StorageUsageSources {
  roots: StorageRoots;
  database: () => DatabaseSync;
  mailbox: {
    listStoredFiles: MailboxStore["listStoredFiles"];
    deleteStoredFile: OmitThisParameter<MailboxStore["deleteStoredFile"]>;
  };
  agents: () => readonly StorageAgent[];
  channelFiles?: (channelId: string) => readonly StorageChannelFile[] | null;
  userFiles?: Pick<UserFilesBytes, "read" | "forget" | "dispose">;
  workflowFiles?: () => ReadonlyMap<string, WorkflowFileOwner>;
  libraryFiles?: () => ReadonlySet<string>;
}

export interface StorageChannelFile {
  attachmentId: string;
  messageId: string;
}

export class StorageNotFoundError extends Error {}

export interface HostStoredFiles {
  scannedAt: string;
  files: readonly StoredFileRow[];
}

interface StorageScan {
  usage: StorageUsage;
  files: readonly StoredFileRow[];
}

const STORAGE_WALK_ENTRY_LIMIT = 100_000;
const STAT_BATCH = 64;
const LOG_FILE = /\.log(\.\d+)?$/;
const CACHE_TTL_MS = 60_000;

const yieldToEventLoop = Effect.callback<void>((resume) => {
  const pending = setImmediate(() => resume(Effect.void));
  return Effect.sync(() => clearImmediate(pending));
});

interface TreeSize {
  bytes: number;
  complete: boolean;
}

export const measureTree = Effect.fn("StorageUsage.measureTree")(function* (
  root: string,
  entryLimit = STORAGE_WALK_ENTRY_LIMIT,
): Effect.fn.Return<TreeSize, StoredStateFailure> {
  const resolved = yield* Effect.result(
    Effect.gen(function* () {
      const path = yield* storedIO(() => realpath(root));
      const stats = yield* storedIO(() => lstat(path));
      return stats.isDirectory() ? path : null;
    }),
  );
  if (Result.isFailure(resolved) || resolved.success === null) return { bytes: 0, complete: true };
  const start = resolved.success;
  const pending = [start];
  const countedLinks = new Set<string>();
  let bytes = 0;
  let entries = 0;
  while (pending.length) {
    const directory = pending.pop() ?? start;
    const children = yield* Effect.result(storedIO(() => readdir(directory, { withFileTypes: true })));
    if (Result.isFailure(children)) continue;
    const files: string[] = [];
    for (const child of children.success) {
      if (++entries > entryLimit) return { bytes, complete: false };
      const path = join(directory, child.name);
      if (child.isDirectory()) pending.push(path);
      else if (child.isFile()) files.push(path);
    }
    for (let index = 0; index < files.length; index += STAT_BATCH)
      for (const file of yield* Effect.forEach(files.slice(index, index + STAT_BATCH), treeFile, {
        concurrency: STAT_BATCH,
      })) {
        if (file.linkId !== null) {
          if (countedLinks.has(file.linkId)) continue;
          countedLinks.add(file.linkId);
        }
        bytes += file.bytes;
      }
  }
  return { bytes, complete: true };
});

interface TreeFile {
  bytes: number;
  linkId: string | null;
}

const NO_TREE_FILE: TreeFile = { bytes: 0, linkId: null };

const treeFile = Effect.fn("StorageUsage.treeFile")((path: string) =>
  storedIO(() => lstat(path, { bigint: true })).pipe(
    Effect.map(
      (info): TreeFile =>
        info.isFile()
          ? { bytes: Number(info.blocks * 512n), linkId: info.nlink > 1n ? `${info.dev}:${info.ino}` : null }
          : NO_TREE_FILE,
    ),
    Effect.catch(() => Effect.succeed(NO_TREE_FILE)),
  ),
);

const fileSize = Effect.fn("StorageUsage.fileSize")((path: string) =>
  storedIO(() => lstat(path)).pipe(
    Effect.map((info) => (info.isFile() ? info.size : 0)),
    Effect.catch(() => Effect.succeed(0)),
  ),
);
const logFiles = Effect.fn("StorageUsage.logFiles")((directory: string) =>
  storedIO(() => readdir(directory, { withFileTypes: true })).pipe(
    Effect.map((children) =>
      children
        .filter((child) => child.isFile() && LOG_FILE.test(child.name))
        .map((child) => join(directory, child.name)),
    ),
    Effect.catch(() => Effect.succeed([])),
  ),
);

function safeBytes(value: number): number | null {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export const diskSpace = Effect.fn("StorageUsage.diskSpace")((path: string) =>
  storedIO(() => statfs(path)).pipe(
    Effect.map(
      (filesystem): StorageDisk => ({
        freeBytes: safeBytes(filesystem.bavail * filesystem.bsize),
        totalBytes: safeBytes(filesystem.blocks * filesystem.bsize),
      }),
    ),
    Effect.catch(() => Effect.succeed<StorageDisk>({ freeBytes: null, totalBytes: null })),
  ),
);

const freeBytes = (path: string) => diskSpace(path).pipe(Effect.map((disk) => disk.freeBytes));

function wireId(value: string | null | undefined): string | null {
  return value && value.length <= INPUT_LIMITS.identifier ? value : null;
}

interface MeasuredFile {
  stored: MailboxStoredFile;
  placement: StoragePlacement | null;
  threadIds: ReadonlySet<string>;
  channelMessageId: string | null;
  agentId: string | null;
  bytes: number;
  status: "available" | "missing";
  modifiedAt: string | null;
}

function breakdownRow(category: StorageCategory, bytes: number): StorageBreakdown {
  return { category, bytes, removable: isOneOf(CLEARABLE_STORAGE_CATEGORIES, category) };
}

function libraryFilesFirst(
  largestFirstRows: readonly StoredFileRow[],
  libraryFiles: ReadonlySet<string>,
): StoredFileRow[] {
  const inLibrary = (row: StoredFileRow) => libraryFiles.has(row.id);
  const kept = new Set(largestFirstRows.filter(inLibrary).slice(0, STORAGE_LIMITS.files));
  let room = STORAGE_LIMITS.files - kept.size;
  return largestFirstRows.filter((row) => kept.has(row) || (!inLibrary(row) && room-- > 0));
}

function largestFirst<T extends { bytes: number }>(rows: T[], limit: number): { rows: T[]; cut: boolean } {
  rows.sort((left, right) => right.bytes - left.bytes);
  return { rows: rows.slice(0, limit), cut: rows.length > limit };
}

export class StorageUsageScanner {
  readonly #sources: StorageUsageSources;

  constructor(sources: StorageUsageSources) {
    this.#sources = sources;
  }

  scan = Effect.fn("StorageUsage.scan")(function* (
    this: StorageUsageScanner,
    input: GetStorageUsageInput,
  ): Effect.fn.Return<StorageScan, StoredStateFailure> {
    const scannedAt = new Date().toISOString();
    const agents = this.#sources.agents();
    const scopeAgent = input.agentId === undefined ? null : agents.find((agent) => agent.id === input.agentId);
    if (input.scope === "agent" && !scopeAgent)
      return yield* new StoredStateFailure({
        cause: new StorageNotFoundError(sourceText("error.storage.agentMissing")),
      });

    const channelFiles =
      input.scope === "channel" && input.channelId !== undefined
        ? (this.#sources.channelFiles?.(input.channelId) ?? null)
        : undefined;
    if (channelFiles === null)
      return yield* new StoredStateFailure({
        cause: new StorageNotFoundError(sourceText("error.backend.channelNotFound")),
      });

    const db = this.#sources.database();
    const threadId = input.scope === "conversation" ? input.conversationId : undefined;
    const threads =
      channelFiles || (input.scope === "conversation" && threadId === undefined)
        ? []
        : yield* storedSync(() => storageThreads(db, input.agentId, threadId));
    const threadById = new Map(threads.map((thread) => [thread.threadId, thread]));
    const placements = yield* this.#placements(db, threadById);
    const files = yield* this.#measureFiles(input, placements, threadById, channelFiles);
    const threadSizes = new Map<string, { messageCount: number; bytes: number }>();
    const filesOnly = input.filesOnly === true;
    for (const thread of filesOnly ? [] : threads) {
      threadSizes.set(thread.threadId, yield* storedSync(() => storageThreadSize(db, thread.threadId)));
      yield* yieldToEventLoop;
    }

    const filesByThread = new Map<string, MeasuredFile[]>();
    for (const file of files)
      for (const threadId of file.threadIds) {
        const shown = filesByThread.get(threadId);
        if (shown) shown.push(file);
        else filesByThread.set(threadId, [file]);
      }
    let truncated = false;
    const listedThreads =
      input.scope === "host" ? threads.filter((thread) => !isWorkflowBuilderAgentId(thread.agentId)) : threads;
    const conversations = largestFirst(
      (filesOnly ? [] : listedThreads).flatMap(
        (thread) => this.#conversationRow(thread, threadSizes, filesByThread.get(thread.threadId) ?? []) ?? [],
      ),
      STORAGE_LIMITS.conversations,
    );
    const workflowFiles =
      input.scope === "host" && this.#sources.workflowFiles
        ? yield* storedSync(this.#sources.workflowFiles)
        : new Map<string, WorkflowFileOwner>();
    const allFileRows = files
      .map((file) => ({ bytes: file.bytes, row: this.#fileRow(file, threadById, workflowFiles, scannedAt) }))
      .sort((left, right) => right.bytes - left.bytes);
    const fileRows = largestFirst(allFileRows, STORAGE_LIMITS.files);
    truncated ||= conversations.cut || fileRows.cut;

    const sum = (source: MailboxStoredFile["source"]) =>
      uniqueBytes(files.filter((file) => file.stored.source === source));
    const chatBytes = [...threadSizes.values()].reduce((total, size) => total + size.bytes, 0);
    let breakdown: StorageBreakdown[];
    let agentRows: AgentStorageRow[] = [];
    if (filesOnly) {
      breakdown = [];
    } else if (input.scope === "host") {
      const measured = yield* this.#hostFolders(agents);
      truncated ||= !measured.complete;
      breakdown = [
        breakdownRow("workspaces", measured.workspaces),
        breakdownRow("attachments", sum("attachment")),
        breakdownRow("generated", sum("generated")),
        breakdownRow("chats", yield* this.#databaseBytes()),
        breakdownRow("downloads", measured.downloads),
        breakdownRow("caches", measured.caches),
        breakdownRow("runtimes", measured.runtimes),
        breakdownRow("logs", measured.logs),
      ];
      const agentList = largestFirst(
        withoutWorkflowBuilder(agents).flatMap((agent) => {
          const id = wireId(agent.id);
          if (!id) return [];
          return [this.#agentRow(id, measured.byWorkspace.get(agent.workspacePath) ?? 0, files, threads, threadSizes)];
        }),
        STORAGE_LIMITS.agents,
      );
      agentRows = agentList.rows;
      truncated ||= agentList.cut;
    } else if (input.scope === "agent" && scopeAgent) {
      const workspace = yield* measureTree(scopeAgent.workspacePath);
      truncated ||= !workspace.complete;
      breakdown = [
        breakdownRow("workspaces", workspace.bytes),
        breakdownRow("attachments", sum("attachment")),
        breakdownRow("generated", sum("generated")),
        breakdownRow("chats", chatBytes),
      ];
      agentRows = [this.#agentRow(scopeAgent.id, workspace.bytes, files, threads, threadSizes)];
    } else {
      breakdown = [
        breakdownRow("attachments", sum("attachment")),
        breakdownRow("generated", sum("generated")),
        breakdownRow("chats", chatBytes),
      ];
    }

    const usage: StorageUsage = {
      scope: input.scope,
      agentId: input.agentId ?? null,
      conversationId: input.conversationId ?? null,
      ...(input.channelId === undefined ? {} : { channelId: input.channelId }),
      scannedAt,
      freeBytes: filesOnly ? null : yield* freeBytes(this.#sources.roots.data),
      breakdown,
      agents: agentRows,
      conversations: conversations.rows,
      files: fileRows.rows.map((entry) => entry.row),
      truncated,
    };
    return { usage, files: input.scope === "host" ? allFileRows.map((entry) => entry.row) : usage.files };
  }).bind(this);

  #placements = Effect.fn("StorageUsage.placements")(function* (
    this: StorageUsageScanner,
    db: DatabaseSync,
    threadById: ReadonlyMap<string, StorageThread>,
  ): Effect.fn.Return<Map<string, StoragePlacement[]>, StoredStateFailure> {
    const byAttachment = new Map<string, StoragePlacement[]>();
    if (threadById.size === 0) return byAttachment;
    const threadId = threadById.size === 1 ? threadById.keys().next().value : undefined;
    let afterId: string | null = threadId === undefined ? "" : `${threadId}:`;
    while (afterId !== null) {
      const cursor: string = afterId;
      const page: ReturnType<typeof storagePlacementPage> = yield* storedSync(() =>
        storagePlacementPage(db, cursor, threadId),
      );
      for (const placement of page.placements) {
        if (!threadById.has(placement.threadId)) continue;
        const list = byAttachment.get(placement.attachmentId);
        if (list) list.push(placement);
        else byAttachment.set(placement.attachmentId, [placement]);
      }
      afterId = page.nextId;
      yield* yieldToEventLoop;
    }
    return byAttachment;
  });

  #measureFiles = Effect.fn("StorageUsage.measureFiles")(function* (
    this: StorageUsageScanner,
    input: GetStorageUsageInput,
    placements: ReadonlyMap<string, StoragePlacement[]>,
    threadById: ReadonlyMap<string, StorageThread>,
    channelFiles: readonly StorageChannelFile[] | undefined,
  ): Effect.fn.Return<MeasuredFile[], StoredStateFailure> {
    const channelMessage = new Map(channelFiles?.map((entry) => [entry.attachmentId, entry.messageId]));
    const seen = new Set<string>();
    const selected: Omit<MeasuredFile, "bytes" | "status" | "modifiedAt">[] = [];
    const ids = channelFiles ? channelMessage.keys() : input.scope === "conversation" ? placements.keys() : undefined;
    for (const stored of this.#sources.mailbox.listStoredFiles(ids)) {
      if (seen.has(stored.attachment.id)) continue;
      const shown = [...(placements.get(stored.attachment.id) ?? [])].sort((left, right) =>
        left.createdAt.localeCompare(right.createdAt),
      );
      const inScope =
        input.scope === "host" ||
        shown.length > 0 ||
        (input.scope === "agent" && stored.agentId === input.agentId) ||
        channelMessage.has(stored.attachment.id);
      if (!inScope) continue;
      seen.add(stored.attachment.id);
      const placement = shown[0] ?? null;
      const placementAgent = placement ? (threadById.get(placement.threadId)?.agentId ?? null) : null;
      selected.push({
        stored,
        placement,
        threadIds: new Set(shown.map((entry) => entry.threadId)),
        channelMessageId: channelMessage.get(stored.attachment.id) ?? null,
        agentId: input.scope === "agent" ? (input.agentId ?? null) : (placementAgent ?? stored.agentId),
      });
    }
    const measured: MeasuredFile[] = [];
    for (let index = 0; index < selected.length; index += STAT_BATCH) {
      const batch = selected.slice(index, index + STAT_BATCH);
      const infos = yield* Effect.forEach(
        batch,
        (file) => storedIO(() => lstat(file.stored.path)).pipe(Effect.catch(() => Effect.succeed(null))),
        { concurrency: STAT_BATCH },
      );
      batch.forEach((file, offset) => {
        const info = infos[offset];
        const available = info?.isFile() === true;
        measured.push({
          ...file,
          bytes: available ? info.size : 0,
          status: available ? "available" : "missing",
          modifiedAt: available ? info.mtime.toISOString() : null,
        });
      });
    }
    return measured;
  });

  #fileRow(
    file: MeasuredFile,
    threadById: ReadonlyMap<string, StorageThread>,
    workflowFiles: ReadonlyMap<string, WorkflowFileOwner>,
    scannedAt: string,
  ): StoredFileRow {
    const thread = file.placement ? threadById.get(file.placement.threadId) : undefined;
    const conversationId = wireId(thread?.threadId);
    const messageId = conversationId ? wireId(file.placement?.messageId) : wireId(file.channelMessageId);
    const owner = file.stored.source === "generated" ? workflowFiles.get(file.stored.attachment.id) : undefined;
    return {
      ...file.stored.attachment,
      source: file.stored.source,
      agentId: wireId(file.agentId),
      conversation:
        thread && conversationId ? { id: conversationId, title: thread.title.slice(0, STORAGE_LIMITS.title) } : null,
      messageId,
      createdAt: file.stored.createdAt ?? file.placement?.createdAt ?? owner?.createdAt ?? file.modifiedAt ?? scannedAt,
      status: file.status,
      deletable: true,
      ...(owner ? { workflow: owner.workflow } : {}),
    };
  }

  #conversationRow(
    thread: StorageThread,
    threadSizes: ReadonlyMap<string, { messageCount: number; bytes: number }>,
    shown: readonly MeasuredFile[],
  ): ConversationStorageRow | null {
    const id = wireId(thread.threadId);
    const agentId = wireId(thread.agentId);
    if (!id || !agentId) return null;
    const size = threadSizes.get(thread.threadId) ?? { messageCount: 0, bytes: 0 };
    return {
      id,
      title: thread.title.slice(0, STORAGE_LIMITS.title),
      agentId,
      bytes: size.bytes + uniqueBytes(shown),
      fileCount: shown.length,
      messageCount: size.messageCount,
    };
  }

  #agentRow(
    agentId: string,
    workspaceBytes: number,
    files: readonly MeasuredFile[],
    threads: readonly StorageThread[],
    threadSizes: ReadonlyMap<string, { bytes: number }>,
  ): AgentStorageRow {
    const chats = threads.filter((thread) => thread.agentId === agentId);
    const chatIds = new Set(chats.map((thread) => thread.threadId));
    const owned = files.filter((file) => {
      if (file.threadIds.size === 0) return file.agentId === agentId;
      for (const id of file.threadIds) if (chatIds.has(id)) return true;
      return false;
    });
    const chatBytes = chats.reduce((total, thread) => total + (threadSizes.get(thread.threadId)?.bytes ?? 0), 0);
    return {
      agentId,
      bytes: workspaceBytes + uniqueBytes(owned) + chatBytes,
      fileCount: owned.length,
      conversationCount: chats.length,
    };
  }

  #databaseBytes = Effect.fn("StorageUsage.databaseBytes")(function* (
    this: StorageUsageScanner,
  ): Effect.fn.Return<number, StoredStateFailure> {
    const path = this.#sources.roots.database;
    const sizes = yield* Effect.forEach([path, `${path}-wal`, `${path}-shm`], fileSize, { concurrency: "unbounded" });
    return sizes.reduce((total, size) => total + size, 0);
  });

  #hostFolders = Effect.fn("StorageUsage.hostFolders")(function* (
    this: StorageUsageScanner,
    agents: readonly StorageAgent[],
  ) {
    const roots = this.#sources.roots;
    let complete = true;
    const measure = (path: string) =>
      Effect.gen(function* () {
        const size = yield* measureTree(path);
        complete &&= size.complete;
        return size.bytes;
      });
    const byWorkspace = new Map<string, number>();
    for (const path of new Set(agents.map((agent) => agent.workspacePath))) byWorkspace.set(path, yield* measure(path));
    let caches = 0;
    for (const path of roots.caches) caches += yield* measure(path);
    let logs = 0;
    for (const directory of roots.logs)
      for (const size of yield* Effect.forEach(yield* logFiles(directory), fileSize, { concurrency: "unbounded" }))
        logs += size;
    return {
      byWorkspace,
      workspaces: [...byWorkspace.values()].reduce((total, bytes) => total + bytes, 0),
      downloads: yield* measure(roots.downloads),
      caches,
      runtimes: roots.runtimes ? yield* measure(roots.runtimes) : 0,
      logs,
      complete,
    };
  });
}

function uniqueBytes(files: readonly MeasuredFile[]): number {
  const byPath = new Map<string, number>();
  for (const file of files) byPath.set(file.stored.path, file.bytes);
  return [...byPath.values()].reduce((total, bytes) => total + bytes, 0);
}

const clearStorageCategory = Effect.fn("StorageUsage.clearCategory")(function* (
  roots: StorageRoots,
  category: ClearableStorageCategory,
) {
  if (category === "logs") {
    for (const directory of roots.logs)
      yield* Effect.forEach(yield* logFiles(directory), (path) => storedIO(() => rm(path, { force: true })), {
        concurrency: "unbounded",
        discard: true,
      });
    return;
  }
  for (const directory of roots.caches) {
    const children = yield* Effect.result(storedIO(() => readdir(directory, { withFileTypes: true })));
    if (Result.isFailure(children)) continue;
    yield* Effect.forEach(
      children.success,
      (child) => storedIO(() => rm(join(directory, child.name), { recursive: true, force: true })),
      { concurrency: "unbounded", discard: true },
    );
  }
});

function scopeKey(input: GetStorageUsageInput): string {
  return JSON.stringify([
    input.scope,
    input.agentId ?? null,
    input.conversationId ?? null,
    input.channelId ?? null,
    input.filesOnly === true,
  ]);
}

export class StorageUsageService {
  readonly #scanner: { scan: OmitThisParameter<StorageUsageScanner["scan"]> };
  readonly #sources: Pick<StorageUsageSources, "roots" | "mailbox" | "userFiles" | "libraryFiles">;
  readonly #now: () => number;
  readonly #cache = new Map<string, { at: number; scan: StorageScan }>();
  readonly #running = new Map<string, { token: symbol; fiber: Fiber.Fiber<StorageScan, StoredStateFailure> }>();
  readonly #scope = Scope.makeUnsafe();
  readonly #scanGate = Semaphore.makeUnsafe(1);
  #generation = 0;

  constructor(
    scanner: { scan: OmitThisParameter<StorageUsageScanner["scan"]> },
    sources: Pick<StorageUsageSources, "roots" | "mailbox" | "userFiles" | "libraryFiles">,
    now: () => number = Date.now,
  ) {
    this.#scanner = scanner;
    this.#sources = sources;
    this.#now = now;
  }

  readonly usage = Effect.fn("StorageUsage.usage")(function* (
    this: StorageUsageService,
    input: GetStorageUsageInput,
    visibleFile?: (file: StoredFileRow) => boolean,
  ) {
    const scan = yield* this.#scan(input);
    const libraryFiles = this.#sources.libraryFiles?.() ?? new Set<string>();
    if (libraryFiles.size === 0 && !visibleFile) return scan.usage;
    const files = visibleFile ? scan.files.filter(visibleFile) : scan.files;
    return { ...scan.usage, files: libraryFilesFirst(files, libraryFiles) };
  }).bind(this);

  readonly hostFiles = Effect.fn("StorageUsage.hostFiles")(function* (
    this: StorageUsageService,
  ): Effect.fn.Return<HostStoredFiles, StoredStateFailure> {
    const scan = yield* this.#scan({ scope: "host", filesOnly: true });
    return { scannedAt: scan.usage.scannedAt, files: scan.files };
  }).bind(this);

  readonly #scan = Effect.fn("StorageUsage.cachedScan")(function* (
    this: StorageUsageService,
    input: GetStorageUsageInput,
  ) {
    const work = yield* this.#scanGate.withPermit(
      Effect.gen({ self: this }, function* () {
        const key = scopeKey(input);
        const fresh = (entry: { at: number; scan: StorageScan } | undefined) =>
          !input.force && entry !== undefined && this.#now() - entry.at < CACHE_TTL_MS ? entry.scan : undefined;
        const cached =
          fresh(this.#cache.get(key)) ??
          (input.filesOnly ? fresh(this.#cache.get(scopeKey({ ...input, filesOnly: false }))) : undefined);
        if (cached) return Effect.succeed(cached);
        const running = this.#running.get(key);
        if (running) return Fiber.join(running.fiber);
        const generation = this.#generation;
        const token = Symbol();
        const fiber = yield* this.#scanner.scan(input).pipe(
          Effect.tap((scan) =>
            Effect.sync(() => {
              if (generation === this.#generation) this.#cache.set(key, { at: this.#now(), scan });
            }),
          ),
          Effect.ensuring(
            Effect.sync(() => {
              if (this.#running.get(key)?.token === token) this.#running.delete(key);
            }),
          ),
          Effect.forkIn(this.#scope),
        );
        this.#running.set(key, { token, fiber });
        return Fiber.join(fiber);
      }),
    );
    return yield* work;
  }).bind(this);

  readonly deleteFile = Effect.fn("StorageUsage.deleteFile")(function* (this: StorageUsageService, fileId: string) {
    if (this.#sources.mailbox.listStoredFiles([fileId]).length === 0)
      return yield* new StoredStateFailure({ cause: new StorageNotFoundError(sourceText("error.backend.fileGone")) });
    yield* this.#sources.mailbox.deleteStoredFile(fileId).pipe(Effect.ensuring(Effect.sync(() => this.#afterRemove())));
  }).bind(this);

  disk() {
    return diskSpace(this.#sources.roots.data);
  }

  readonly diskUse = Effect.fn("StorageUsage.diskUse")(function* (this: StorageUsageService) {
    const disk = yield* diskSpace(this.#sources.roots.data);
    const userBytes = this.#sources.userFiles ? yield* this.#sources.userFiles.read() : null;
    return { ...disk, userBytes };
  }).bind(this);

  clear(category: ClearableStorageCategory) {
    return clearStorageCategory(this.#sources.roots, category).pipe(
      Effect.ensuring(Effect.sync(() => this.#afterRemove())),
    );
  }

  dispose() {
    return Scope.close(this.#scope, Exit.void).pipe(
      Effect.andThen(this.#sources.userFiles ? this.#sources.userFiles.dispose() : Effect.void),
    );
  }

  #afterRemove(): void {
    this.invalidate();
    this.#sources.userFiles?.forget();
  }

  invalidate(): void {
    this.#generation += 1;
    this.#cache.clear();
    this.#running.clear();
  }
}
