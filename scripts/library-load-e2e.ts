import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { type AttachmentSummary, parseGetStorageUsageInput, STORAGE_LIMITS } from "@openbot/contracts/ipc";
import type { MailboxStoredFile } from "../src/backend/mailbox-store";
import { readScriptArguments } from "./script-arguments";

const OUT = resolve(import.meta.dirname, "../.openbot-build/library-load-e2e");
const FIXTURE = join(OUT, "fixture");
const READY = join(FIXTURE, "ready.json");

const SHAPE = {
  agents: 150,
  workspaceFolders: 40,
  filesPerFolder: 50,
  runtimeFiles: 40_000,
  messagesPerThread: 100,
  libraryFiles: STORAGE_LIMITS.files,
  runs: 5,
};

const LIBRARY_REQUEST = { scope: "host", filesOnly: true };
const STORAGE_PAGE_REQUEST = { scope: "host" };

const args = readScriptArguments({
  usage: "bun scripts/library-load-e2e.ts [--label <name>]",
  options: { label: { type: "string" } },
});
if (!args) process.exit(0);
const label = args.values.label ?? "current";

const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { StorageUsageScanner, StorageUsageService } = await import("../src/backend/storage-usage");
const { runCauseEffect } = await import("../src/backend/effect-boundary");

function agentId(index: number): string {
  return `bench-agent-${String(index).padStart(3, "0")}`;
}

async function writeTree(root: string, folders: number, filesPerFolder: number, size: number): Promise<void> {
  const body = Buffer.alloc(size, 97);
  for (let folder = 0; folder < folders; folder += 1) {
    const directory = join(root, `folder-${folder}`, "nested");
    await mkdir(directory, { recursive: true });
    await Promise.all(
      Array.from({ length: filesPerFolder }, (_, file) =>
        writeFile(join(directory, `file-${file}.txt`), file === 0 ? body : ""),
      ),
    );
  }
}

function libraryFile(index: number): { attachment: AttachmentSummary; agent: string; thread: string; message: string } {
  const agent = agentId(index % SHAPE.agents);
  const isPicture = index % 3 === 0;
  return {
    attachment: {
      id: `library-file-${index}`,
      name: isPicture ? `photo-${index}.png` : `report-${index}.pdf`,
      mimeType: isPicture ? "image/png" : "application/pdf",
      size: 1024 + index,
      kind: isPicture ? "image" : "file",
      previewKind: isPicture ? "image" : "none",
      previewUrl: null,
    },
    agent,
    thread: `thread-${agent}`,
    message: `message-${index}`,
  };
}

async function buildFixture(): Promise<void> {
  if (existsSync(READY)) return;
  await rm(FIXTURE, { recursive: true, force: true });
  await mkdir(FIXTURE, { recursive: true });
  for (let index = 0; index < SHAPE.agents; index += 1)
    await writeTree(join(FIXTURE, "workspaces", agentId(index)), SHAPE.workspaceFolders, SHAPE.filesPerFolder, 2048);
  await writeTree(join(FIXTURE, "runtimes"), SHAPE.runtimeFiles / 500, 500, 4096);
  await mkdir(join(FIXTURE, "files"), { recursive: true });
  for (let index = 0; index < SHAPE.libraryFiles; index += 1)
    await writeFile(join(FIXTURE, "files", `library-file-${index}`), Buffer.alloc(1024 + index, 98));
  const database = new OpenBotDatabase(join(FIXTURE, "data"));
  await runCauseEffect(database.initialize());
  const db = database.connection;
  db.exec("PRAGMA foreign_keys = OFF");
  const createdAt = "2026-12-01T10:00:00.000Z";
  const thread = db.prepare(
    "INSERT INTO projection_threads (thread_id, agent_id, title, created_at, updated_at, last_event_sequence) VALUES (?, ?, ?, ?, ?, 0)",
  );
  const message = db.prepare(
    `INSERT INTO projection_thread_messages (thread_id, message_id, turn_id, author, status, item_type, created_at,
      ordinal, message_json, last_event_sequence) VALUES (?, ?, NULL, 'agent', 'completed', 'agentMessage', ?, ?, ?, 0)`,
  );
  const placement = db.prepare(
    "INSERT INTO projection_attachments (attachment_id, owner_kind, owner_id, name, path, metadata_json, created_at, last_event_sequence) VALUES (?, 'thread-message', ?, ?, '', '{}', ?, 0)",
  );
  const text = "x".repeat(2000);
  db.exec("BEGIN");
  for (let index = 0; index < SHAPE.agents; index += 1) {
    const threadId = `thread-${agentId(index)}`;
    thread.run(threadId, agentId(index), `Chat ${index}`, createdAt, createdAt);
    for (let ordinal = 0; ordinal < SHAPE.messagesPerThread; ordinal += 1)
      message.run(threadId, `chat-${ordinal}`, createdAt, ordinal, JSON.stringify({ id: `chat-${ordinal}`, text }));
  }
  for (let index = 0; index < SHAPE.libraryFiles; index += 1) {
    const file = libraryFile(index);
    const owner = `${file.thread}:${file.message}`;
    placement.run(`${owner}:${file.attachment.id}`, owner, file.attachment.name, createdAt);
  }
  db.exec("COMMIT");
  database.close();
  await writeFile(READY, JSON.stringify(SHAPE));
}

async function startHost() {
  const database = new OpenBotDatabase(join(FIXTURE, "data"));
  await runCauseEffect(database.initialize());
  const stored: MailboxStoredFile[] = Array.from({ length: SHAPE.libraryFiles }, (_, index) => {
    const file = libraryFile(index);
    return {
      attachment: file.attachment,
      path: join(FIXTURE, "files", file.attachment.id),
      source: "attachment",
      messageId: file.message,
      agentId: file.agent,
      createdAt: "2026-12-01T10:00:00.000Z",
    };
  });
  const sources = {
    roots: {
      database: database.path,
      downloads: join(FIXTURE, "downloads"),
      caches: [join(FIXTURE, "caches")],
      logs: [],
      runtimes: join(FIXTURE, "runtimes"),
      data: FIXTURE,
    },
    database: () => database.connection,
    mailbox: {
      listStoredFiles: (ids?: Iterable<string>) => {
        if (!ids) return stored;
        const wanted = new Set(ids);
        return stored.filter((file) => wanted.has(file.attachment.id));
      },
      deleteStoredFile: () => {
        throw new Error("The benchmark does not delete files.");
      },
    },
    agents: () =>
      Array.from({ length: SHAPE.agents }, (_, index) => ({
        id: agentId(index),
        workspacePath: join(FIXTURE, "workspaces", agentId(index)),
      })),
  };
  const storage = new StorageUsageService(new StorageUsageScanner(sources), sources);
  return { storage, close: () => database.close() };
}

async function timed<T>(run: () => Promise<T>): Promise<{ ms: number; value: T }> {
  const start = performance.now();
  const value = await run();
  return { ms: Math.round((performance.now() - start) * 10) / 10, value };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

await buildFixture();
const libraryInput = parseGetStorageUsageInput(LIBRARY_REQUEST);
const storageInput = parseGetStorageUsageInput(STORAGE_PAGE_REQUEST);
const firstOpen: number[] = [];
const reopen: number[] = [];
const storagePage: number[] = [];
let shownFiles = 0;
for (let run = 0; run < SHAPE.runs; run += 1) {
  const host = await startHost();
  const first = await timed(() => runCauseEffect(host.storage.usage(libraryInput)));
  firstOpen.push(first.ms);
  shownFiles = first.value.files.length;
  assert.equal(shownFiles, SHAPE.libraryFiles);
  assert.ok(first.value.files.every((file) => file.status === "available" && file.agentId !== null));
  reopen.push((await timed(() => runCauseEffect(host.storage.usage(libraryInput)))).ms);
  const page = await timed(() => runCauseEffect(host.storage.usage(storageInput)));
  storagePage.push(page.ms);
  assert.ok(page.value.breakdown.find((row) => row.category === "workspaces")?.bytes);
  assert.equal(page.value.agents.length, SHAPE.agents);
  host.close();
}

const report = {
  label,
  shape: SHAPE,
  shownFiles,
  libraryFirstOpenMs: { median: median(firstOpen), runs: firstOpen },
  libraryReopenMs: { median: median(reopen), runs: reopen },
  storagePageAfterLibraryMs: { median: median(storagePage), runs: storagePage },
};
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, `report-${label}.json`), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report)}\n`);
