import { readFile, realpath } from "node:fs/promises";
import { dirname } from "node:path";
import { attachmentMimeTypeForName } from "@openbot/contracts/attachment-files";
import { CHAT_VISUAL_PAGE_LIMIT, isChatVisualMimeType } from "@openbot/contracts/chat-visual";
import { ATTACHMENT_LIMITS } from "@openbot/contracts/input-limits";
import { type FilePreview, filePreviewKindForFile } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { attachmentCall } from "../backend/attachment-effects";
import { filePreviewPages } from "./file-preview-pages";

export function mimeTypeForName(name: string) {
  return attachmentMimeTypeForName(name);
}

function previewKindForSize(name: string, mimeType: string, size: number): FilePreview["previewKind"] {
  if (isChatVisualMimeType(mimeType) && size > CHAT_VISUAL_PAGE_LIMIT) return "none";
  return filePreviewKindForFile(name, mimeType);
}

function previewWithPage(
  name: string,
  size: number,
  mimeType: string,
  previewKind: FilePreview["previewKind"],
  bytes: Uint8Array,
  pageUrl: string | undefined,
): FilePreview {
  if (!pageUrl && isChatVisualMimeType(mimeType)) return { name, size, mimeType, previewKind: "none", bytes: null };
  return { name, size, mimeType, previewKind, bytes, ...(pageUrl ? { pageUrl } : {}) };
}

export function filePreviewFromBytes(name: string, bytes: Uint8Array, generation: number): FilePreview {
  if (bytes.byteLength > ATTACHMENT_LIMITS.fileBytes) throw new Error(sourceText("error.attachment.previewTooLarge"));
  const mimeType = mimeTypeForName(name);
  const kind = previewKindForSize(name, mimeType, bytes.byteLength);
  if (kind === "none") return { name, size: bytes.byteLength, mimeType, previewKind: kind, bytes: null };
  const pageUrl = filePreviewPages.add(mimeType, bytes, generation, undefined, name);
  return previewWithPage(name, bytes.byteLength, mimeType, kind, bytes, pageUrl);
}

export const localFilePreview = Effect.fn("FilePreview.local")(function* (
  path: string,
  name: string,
  size: number,
  generation: number,
  maxBytes: number = ATTACHMENT_LIMITS.fileBytes,
) {
  const mimeType = mimeTypeForName(name);
  const kind =
    size > Math.min(maxBytes, ATTACHMENT_LIMITS.fileBytes) ? "none" : previewKindForSize(name, mimeType, size);
  if (kind === "none") return { name, size, mimeType, previewKind: kind, bytes: null } satisfies FilePreview;
  const bytes = new Uint8Array(yield* attachmentCall(() => readFile(path)));
  const folder = isChatVisualMimeType(mimeType)
    ? yield* attachmentCall(() => realpath(dirname(path))).pipe(Effect.orElseSucceed(() => undefined))
    : undefined;
  const pageUrl = filePreviewPages.add(mimeType, bytes, generation, folder, name);
  return previewWithPage(name, size, mimeType, kind, bytes, pageUrl);
});
