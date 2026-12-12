import { lstat, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { ApplyInstanceTransferInput } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { isPathInside } from "../backend/path-containment";
import { diskSpace } from "../backend/storage-usage";
import { type ArchiveFile, isUnsafeEntry } from "./agent-archive";
import { type ArchiveOperationError, archiveCall, archiveFailure } from "./archive-effects";
import { FREE_SPACE_MARGIN_BYTES } from "./instance-transfer-chunks";
import {
  INSTANCE_TRANSFER_MANIFEST,
  LIBRARY_FOLDER,
  SERVER_FOLDER,
  SHARED_FOLDER,
  type TransferManifest,
} from "./instance-transfer-manifest";

export interface TransferStorage {
  sharedRoot: string;
  userDataPath: string;
  importDisk?: typeof importDisk;
}

export function isSharedData(name: string): boolean {
  const lower = name.toLowerCase();
  return ["data", "transfers"].some((folder) => lower === folder || lower.startsWith(`${folder}/`));
}

export function sharedFileTarget(root: string, inner: string): string | undefined {
  const target = resolve(root, inner);
  if (isUnsafeEntry(inner) || isSharedData(inner) || !isPathInside(root, target)) return;
  return target;
}

function importSizes(archive: ArchiveFile, manifest: TransferManifest, input: ApplyInstanceTransferInput) {
  const agents = new Set(input.keys);
  const channels = new Set(
    manifest.channels.filter((channel) => channel.members.some((key) => agents.has(key))).map((channel) => channel.key),
  );
  const attachments = new Map<string, number>();
  let data = archive.entries.get(INSTANCE_TRANSFER_MANIFEST)?.size ?? 0;
  let workspace = 0;
  let temporary = 0;
  for (const { name, size } of archive.entries.values()) {
    const [folder, key, section, part] = name.split("/", 4);
    if (folder === "agents" && key && agents.has(key)) {
      if (section === "history" && part !== "files") data += part?.startsWith("chat-") ? 2 * size : size;
      else if (section?.startsWith("avatar.")) data += size;
      else workspace += size;
      if (section !== "history" || part !== "files") continue;
    } else if (folder === "channels" && key && channels.has(key)) {
      if (section === "files") workspace += size;
      else data += section?.startsWith("messages-") ? 2 * size : size;
      if (section !== "files") continue;
    } else {
      if (folder === SHARED_FOLDER && manifest.shared) workspace += size;
      if (
        (folder === LIBRARY_FOLDER && input.includeSettings) ||
        (folder === SERVER_FOLDER && input.includeServerPreferences)
      )
        data += size;
      continue;
    }
    const group = `${folder}/${key}`;
    const bytes = (attachments.get(group) ?? 0) + size;
    attachments.set(group, bytes);
    temporary = Math.max(temporary, bytes);
  }
  return { data, workspace, temporary };
}

const importDisk = Effect.fn("InstanceTransfer.importDisk")(function* (path: string) {
  const device = yield* archiveCall(async () => (await stat(path)).dev).pipe(Effect.orElseSucceed(() => -1));
  const { freeBytes } = yield* diskSpace(path);
  return { device, freeBytes };
});

export const checkImportSpace = Effect.fn("InstanceTransfer.checkImportSpace")(function* (
  archive: ArchiveFile,
  manifest: TransferManifest,
  input: ApplyInstanceTransferInput,
  storage: TransferStorage,
  scratch: string,
): Effect.fn.Return<void, ArchiveOperationError> {
  const { workspace, data, temporary } = importSizes(archive, manifest, input);
  const readDisk = storage.importDisk ?? importDisk;
  const root = dirname(storage.sharedRoot);
  const paths: [string, number][] = [
    [root, workspace],
    [storage.userDataPath, data],
  ];
  if (temporary) paths.push([scratch, temporary]);
  const disks = new Map<number, { free: number; required: number; shared: boolean }>();
  for (const [path, bytes] of paths) {
    const { device, freeBytes } = yield* readDisk(path);
    const disk = disks.get(device) ?? { free: Infinity, required: FREE_SPACE_MARGIN_BYTES, shared: false };
    if (freeBytes !== null) disk.free = Math.min(disk.free, freeBytes);
    disk.required += bytes;
    if (path === root && manifest.shared) disk.shared = true;
    disks.set(device, disk);
  }
  for (const disk of disks.values()) {
    if (disk.free < disk.required && disk.shared) {
      for (const { name, size } of archive.entries.values()) {
        if (!name.startsWith(`${SHARED_FOLDER}/`)) continue;
        const target = sharedFileTarget(storage.sharedRoot, name.slice(SHARED_FOLDER.length + 1));
        if (!target || (yield* archiveCall(() => lstat(target)).pipe(Effect.isSuccess))) disk.required -= size;
        if (disk.free >= disk.required) break;
      }
    }
    if (disk.free < disk.required) return yield* archiveFailure(new Error(sourceText("error.import.transferNoSpace")));
  }
});
