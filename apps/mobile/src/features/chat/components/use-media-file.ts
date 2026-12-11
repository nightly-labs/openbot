import { attachmentFileExtension } from "@openbot/contracts/attachment-files";
import type { AttachmentSummary } from "@openbot/contracts/ipc";
import { hashKey, type QueryClient, type QueryKey, useQuery } from "@tanstack/react-query";
import { File } from "expo-file-system";
import { useMemo } from "react";
import { create } from "zustand";
import { supportLog } from "@/features/support/model/support-log";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { isConnectionStop } from "@/features/workspace/model/connection-waits";
import { queryKeys } from "@/features/workspace/model/query-keys";
import type { MobileWorkspaceActions } from "@/features/workspace/model/workspace-types";
import type { MobileText } from "@/shared/lib/text";
import { chatMediaAttachmentFolder, noteChatMediaWritten } from "../model/chat-media-folder";
import { savedDownloadOf } from "../model/large-files";

const MIME_EXTENSIONS: Record<string, string> = {
  "video/quicktime": "mov",
  "video/mp4": "mp4",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "text/markdown": "md",
};

const fileName = (name: string) => name.replace(/[/\\\p{Cc}]/gu, "_").replace(/^\.+/u, "_") || "file";

export function mediaFile(serverId: string, attachment: AttachmentSummary) {
  let name = fileName(attachment.name);
  if (!attachmentFileExtension(name))
    name = `${name}.${MIME_EXTENSIONS[attachment.mimeType] ?? attachment.mimeType.split("/")[1] ?? "bin"}`;
  return new File(chatMediaAttachmentFolder(serverId, attachment.id), name);
}

export function mediaCopyFile(serverId: string, attachment: AttachmentSummary) {
  return new File(chatMediaAttachmentFolder(serverId, attachment.id), "copy", fileName(attachment.name));
}

export function messageFileCopy(serverId: string, key: string, name: string) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index += 1) hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193);
  const folder = `message-file-${(hash >>> 0).toString(36)}`;
  return new File(chatMediaAttachmentFolder(serverId, folder), fileName(name));
}

export function mediaFileErrorText(error: Error, text: MobileText): string {
  return isConnectionStop(error) ? text.t("mobile.chat.attachment.downloadStopped") : text.sourceText(error.message);
}

const mediaWrites = new Map<string, Promise<void>>();

export function writeMediaFile(file: File, base64: string): Promise<void> {
  const running = mediaWrites.get(file.uri);
  if (running) return running;
  const write = file
    .write(base64, { encoding: "base64" })
    .then(() => noteChatMediaWritten(Math.floor((base64.length * 3) / 4)))
    .finally(() => mediaWrites.delete(file.uri));
  mediaWrites.set(file.uri, write);
  return write;
}

const requestedFiles = new Map<string, number>();

export function holdFile(queryKey: QueryKey): () => void {
  const key = hashKey(queryKey);
  requestedFiles.set(key, (requestedFiles.get(key) ?? 0) + 1);
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    const left = (requestedFiles.get(key) ?? 1) - 1;
    if (left > 0) requestedFiles.set(key, left);
    else requestedFiles.delete(key);
  };
}

export async function requestFile<T>(queryKey: QueryKey, fetch: () => Promise<T>): Promise<T> {
  const release = holdFile(queryKey);
  try {
    return await fetch();
  } finally {
    release();
  }
}

export function fileWantedOrDropped(client: QueryClient, queryKey: QueryKey): () => boolean {
  const cache = client.getQueryCache();
  const query = cache.find({ queryKey, exact: true });
  return () => {
    if (!query || cache.find({ queryKey, exact: true }) !== query) return false;
    if (requestedFiles.has(hashKey(queryKey)) || query.getObserversCount() > 0) return true;
    cache.remove(query);
    return false;
  };
}

const useDownloadedBytes = create<{ bytes: ReadonlyMap<string, number> }>(() => ({ bytes: new Map() }));

const downloadKey = (serverId: string, attachmentId: string) => `${serverId}\n${attachmentId}`;

function setDownloadedBytes(key: string, received: number | null) {
  useDownloadedBytes.setState(({ bytes }) => {
    const next = new Map(bytes);
    if (received === null) next.delete(key);
    else next.set(key, received);
    return { bytes: next };
  });
}

export function useMediaDownloadedBytes(serverId: string, attachmentId: string) {
  return useDownloadedBytes((state) => state.bytes.get(downloadKey(serverId, attachmentId)) ?? null);
}

export function useMediaDownloads(serverId: string, attachments: readonly AttachmentSummary[]): ReadonlySet<string> {
  const ids = useDownloadedBytes((state) =>
    attachments
      .filter((attachment) => state.bytes.has(downloadKey(serverId, attachment.id)))
      .map((attachment) => attachment.id)
      .join("\n"),
  );
  return useMemo(() => new Set(ids ? ids.split("\n") : []), [ids]);
}

type DownloadAttachment = MobileWorkspaceActions["downloadAttachment"];

export async function downloadMediaFile(
  serverId: string,
  attachment: AttachmentSummary,
  downloadAttachment: DownloadAttachment,
  { tapped, wanted }: { tapped: boolean; wanted: () => boolean },
): Promise<string> {
  const file = mediaFile(serverId, attachment);
  if (file.exists && file.size === attachment.size) return file.uri;
  const key = downloadKey(serverId, attachment.id);
  const started = Date.now();
  let arrived: number | null = null;
  try {
    const progress =
      attachment.size > 0
        ? {
            size: attachment.size,
            onProgress: (received: number, total: number) => {
              if (received >= total) arrived ??= Date.now();
              setDownloadedBytes(key, received);
            },
          }
        : undefined;
    file.parentDirectory.create({ intermediates: true, idempotent: true });
    const data = await downloadAttachment(
      serverId,
      attachment.id,
      savedDownloadOf(attachment, file.uri),
      progress,
      tapped,
      wanted,
    );
    const handedOver = Date.now();
    if (data.file) noteChatMediaWritten(attachment.size);
    else await writeMediaFile(file, data.base64);
    const bytesMs = (arrived ?? handedOver) - started;
    supportLog.add(
      "info",
      "connection",
      `Attachment of ${attachment.size} bytes: bytes ${bytesMs} ms, hand-over ${handedOver - (arrived ?? handedOver)} ms, write ${Date.now() - handedOver} ms`,
    );
    return file.uri;
  } finally {
    setDownloadedBytes(key, null);
  }
}

export function useMediaFile(serverId: string, attachment: AttachmentSummary, enabled: boolean) {
  const { downloadAttachment } = useMobileWorkspaceActions();
  return useQuery({
    enabled,
    queryKey: queryKeys.chatMediaFile(serverId, attachment.id),
    queryFn: ({ client, queryKey }) =>
      downloadMediaFile(serverId, attachment, downloadAttachment, {
        tapped: !enabled,
        wanted: fileWantedOrDropped(client, queryKey),
      }),
    retry: false,
    staleTime: Infinity,
    gcTime: 5 * 60 * 1000,
  });
}
