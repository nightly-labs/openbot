import { Directory, type File, Paths } from "expo-file-system";

const ROOT = "chat-media";
const RETIRED_FOLDERS = ["chat-videos"];
const MAX_BYTES = 512 * 1024 * 1024;
const TRIM_AFTER_WRITTEN_BYTES = 64 * 1024 * 1024;

export const chatMediaSegment = (value: string) => value.replace(/[^\w.-]/gu, "_").replace(/^\.+/u, "_");

let opened = false;
let writtenSinceTrim = 0;
let trimScheduled = false;
const usedFolders = new Set<string>();

const root = () => new Directory(Paths.cache, ROOT);
const folderKey = (folder: Directory) => folder.uri.replace(/\/+$/u, "");

export function chatMediaFolder(): Directory {
  if (!opened) {
    opened = true;
    for (const name of RETIRED_FOLDERS) deleteQuietly(new Directory(Paths.cache, name));
    scheduleTrim();
  }
  return root();
}

export function chatMediaAttachmentFolder(serverId: string, key: string): Directory {
  const folder = new Directory(chatMediaFolder(), chatMediaSegment(serverId), chatMediaSegment(key));
  usedFolders.add(folderKey(folder));
  return folder;
}

export function noteChatMediaWritten(bytes: number): void {
  writtenSinceTrim += Math.max(0, bytes);
  if (writtenSinceTrim >= TRIM_AFTER_WRITTEN_BYTES) scheduleTrim();
}

export function deleteServerChatMedia(serverId: string): void {
  deleteQuietly(new Directory(root(), chatMediaSegment(serverId)));
}

export function retainChatMediaServers(serverIds: readonly string[]): void {
  const kept = new Set(serverIds.map(chatMediaSegment));
  try {
    const folder = root();
    if (!folder.exists) return;
    for (const entry of folder.list()) if (!kept.has(entry.name)) deleteQuietly(entry);
  } catch {}
}

export function deleteChatMedia(): void {
  deleteQuietly(root());
}

function scheduleTrim(): void {
  if (trimScheduled) return;
  trimScheduled = true;
  const trim = () => {
    trimScheduled = false;
    writtenSinceTrim = 0;
    trimChatMedia();
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(trim);
  else setTimeout(trim, 0);
}

interface SavedAttachment {
  folder: Directory;
  bytes: number;
  usedAt: number;
}

function filesIn(folder: Directory): File[] {
  return folder.list().flatMap((entry) => (entry instanceof Directory ? filesIn(entry) : [entry]));
}

function savedAttachments(): SavedAttachment[] {
  const folder = root();
  if (!folder.exists) return [];
  return folder.list().flatMap((server) =>
    server instanceof Directory
      ? server.list().flatMap((attachment) => {
          if (!(attachment instanceof Directory)) return [];
          const files = filesIn(attachment);
          return [
            {
              folder: attachment,
              bytes: files.reduce((sum, file) => sum + file.size, 0),
              usedAt: Math.max(0, ...files.map((file) => file.modificationTime ?? 0)),
            },
          ];
        })
      : [],
  );
}

function trimChatMedia(): void {
  try {
    const saved = savedAttachments().sort((left, right) => left.usedAt - right.usedAt);
    let total = saved.reduce((sum, attachment) => sum + attachment.bytes, 0);
    for (const attachment of saved) {
      if (total <= MAX_BYTES) return;
      if (usedFolders.has(folderKey(attachment.folder))) continue;
      deleteQuietly(attachment.folder);
      total -= attachment.bytes;
    }
  } catch {}
}

function deleteQuietly(entry: File | Directory): void {
  try {
    if (entry.exists) entry.delete();
  } catch {}
}
