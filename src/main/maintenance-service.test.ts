// @vitest-environment node

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { translateFor } from "@openbot/i18n";
import { Effect } from "effect";
import { strFromU8, unzipSync } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenBotDatabase } from "../backend/openbot-database";

const showSaveDialog = vi.hoisted(() => vi.fn());

vi.mock("electron", () => ({
  app: { getVersion: () => "1.0.0", isPackaged: false, getPath: () => tmpdir() },
  dialog: { showSaveDialog },
}));

import { exportOpenBotData, writeDirectoryZip } from "./maintenance-service";

describe("maintenance portable zip and sync database checkpoint", () => {
  const dirs: string[] = [];

  afterEach(() => {
    showSaveDialog.mockReset();
    while (dirs.length > 0) {
      const dir = dirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  it("creates a valid portable zip archive preserving parent folder and nested files", async () => {
    const dir = mkdtempSync(join(tmpdir(), "openbot-maintenance-zip-"));
    dirs.push(dir);
    const source = join(dir, "OpenBot Backup");
    const nested = join(source, "attachments", "msg-1");
    mkdirSync(nested, { recursive: true });
    writeFileSync(join(source, "openbot-data.json"), '{"schemaVersion":4}\n', "utf8");
    writeFileSync(join(nested, "note.txt"), "hello backup", "utf8");

    const archivePath = join(dir, "backup.zip");
    await writeDirectoryZip(source, archivePath, "OpenBot Backup");

    const entries = unzipSync(new Uint8Array(readFileSync(archivePath)));
    expect(Object.keys(entries).sort()).toEqual([
      "OpenBot Backup/attachments/msg-1/note.txt",
      "OpenBot Backup/openbot-data.json",
    ]);
    expect(strFromU8(entries["OpenBot Backup/openbot-data.json"] ?? new Uint8Array())).toBe('{"schemaVersion":4}\n');
    expect(strFromU8(entries["OpenBot Backup/attachments/msg-1/note.txt"] ?? new Uint8Array())).toBe("hello backup");
    if (process.platform !== "win32") {
      expect(execFileSync("unzip", ["-t", archivePath], { encoding: "utf8" })).toContain("No errors detected");
    }
  });

  it("rejects archives that exceed ZIP32 entry or byte limits without leaving a corrupt file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "openbot-maintenance-zip-limits-"));
    dirs.push(dir);
    const source = join(dir, "OpenBot Backup");
    mkdirSync(source, { recursive: true });
    writeFileSync(join(source, "a.txt"), "0123456789", "utf8");
    writeFileSync(join(source, "b.txt"), "abcdefghij", "utf8");

    const tooManyEntriesPath = join(dir, "too-many.zip");
    await expect(writeDirectoryZip(source, tooManyEntriesPath, "OpenBot Backup", { maxEntries: 1 })).rejects.toThrow(
      /ZIP32 entry limit/,
    );
    expect(existsSync(tooManyEntriesPath)).toBe(false);

    const tooLargeFilePath = join(dir, "too-large-file.zip");
    await expect(writeDirectoryZip(source, tooLargeFilePath, "OpenBot Backup", { maxBytes: 5 })).rejects.toThrow(
      /ZIP32 size limit/,
    );
    expect(existsSync(tooLargeFilePath)).toBe(false);

    const tooLargeArchivePath = join(dir, "too-large-archive.zip");
    await expect(writeDirectoryZip(source, tooLargeArchivePath, "OpenBot Backup", { maxBytes: 80 })).rejects.toThrow(
      /ZIP32 size limit/,
    );
    expect(existsSync(tooLargeArchivePath)).toBe(false);
  });

  it("exports OpenBot data without platform zip tools when running on Linux", async () => {
    const dir = mkdtempSync(join(tmpdir(), "openbot-maintenance-linux-"));
    dirs.push(dir);
    const attachmentSource = join(dir, "hello.txt");
    writeFileSync(attachmentSource, "linux-export-attachment", "utf8");
    const destination = join(dir, "OpenBot-backup-linux.zip");
    showSaveDialog.mockResolvedValue({ canceled: false, filePath: destination });

    const originalPlatform = Object.getOwnPropertyDescriptor(process, "platform");
    Object.defineProperty(process, "platform", { value: "linux", configurable: true });
    try {
      const result = await Effect.runPromise(
        exportOpenBotData({
          service: {
            listAgents: () => [],
            readConversation: () =>
              Effect.succeed({ agentId: "a", threadId: "t", activeTurnId: null, revision: 0, messages: [] }),
            listQueue: (agentId) => ({ agentId, deliveries: [] }),
            listMemories: () => [],
          },
          mailbox: {
            listExportAttachments: () =>
              Effect.succeed([{ relativePath: "attachments/hello.txt", sourcePath: attachmentSource }]),
          },
          parentWindow: null,
          translate: translateFor("en"),
        }),
      );
      expect(result).toEqual({ saved: true });
    } finally {
      if (originalPlatform) Object.defineProperty(process, "platform", originalPlatform);
    }

    const entries = unzipSync(new Uint8Array(readFileSync(destination)));
    expect(Object.keys(entries).sort()).toEqual([
      "OpenBot Backup/attachments/hello.txt",
      "OpenBot Backup/openbot-data.json",
    ]);
    expect(strFromU8(entries["OpenBot Backup/attachments/hello.txt"] ?? new Uint8Array())).toBe(
      "linux-export-attachment",
    );
    if (process.platform !== "win32") {
      expect(execFileSync("unzip", ["-t", destination], { encoding: "utf8" })).toContain("No errors detected");
    }
  });

  it("synchronously checkpoints WAL and closes OpenBotDatabase idempotently", async () => {
    const dir = mkdtempSync(join(tmpdir(), "openbot-db-checkpoint-"));
    dirs.push(dir);
    const database = new OpenBotDatabase(dir);
    await Effect.runPromise(database.initialize());
    database.replaceAgents("checkpoint-test", [], "agents.imported");

    database.checkpointAndClose();
    database.checkpointAndClose();

    expect(existsSync(database.path)).toBe(true);
    expect(existsSync(`${database.path}-wal`)).toBe(false);
    expect(() => database.connection).toThrow();
    const reopened = new DatabaseSync(database.path, { readOnly: true });
    expect(reopened.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
    expect(reopened.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    reopened.close();
  });
});
