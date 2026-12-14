import { attachmentMimeTypeForName, playableMediaKind } from "@openbot/contracts/attachment-files";
import type { AttachmentSummary } from "@openbot/contracts/ipc";
import {
  ATTACHMENT_PREVIEW_SOURCE_BYTES,
  ATTACHMENT_PREVIEW_SOURCE_PIXELS,
  ATTACHMENT_PREVIEW_SOURCE_TYPES,
} from "@openbot/contracts/team-protocol/attachment-preview-v1";
import { base64ToBytes, bytesToBase64 } from "@openbot/team-client/base64";
import { MOBILE_ATTACHMENT_BYTES } from "@openbot/team-client/remote-peer";
import type { AttachmentMediaSource } from "@openbot/ui/features/conversation/AttachmentCards";
import { createEffect, createRoot, createStore } from "solid-js";
import { createDownloadLimit } from "./web-download-limit";
import type { WebFile, WebWorkspaceRuntime } from "./web-runtime";

const WEB_THUMBNAIL_BYTES = 2 * 1024 * 1024;
const WEB_COPY_BYTES = 4 * 1024 * 1024;
const WEB_GENERATED_IMAGE_BYTES = 20 * 1024 * 1024;
const WEB_MEDIA_BYTES = MOBILE_ATTACHMENT_BYTES;
const CACHE_BYTES = 64 * 1024 * 1024;
const CONCURRENT_DOWNLOADS = 2;
const CONCURRENT_COPY_DOWNLOADS = 6;

const MEDIA_TYPES: ReadonlySet<string> = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/aac",
  "audio/ogg",
  "audio/flac",
  "video/quicktime",
  "video/mp4",
]);
const SVG_TYPE = "image/svg+xml";

interface WebMediaFile {
  name: string;
  blob: Blob;
}

export interface WebAttachmentMedia extends AttachmentMediaSource {
  file(attachmentId: string): Promise<WebMediaFile | null>;
  keep(attachment: AttachmentSummary, bytes: Uint8Array<ArrayBuffer>): void;
  copyUrl(attachmentId: string): string | undefined;
  readonly withCopies: AttachmentMediaSource;
  dispose(): void;
}

interface Entry {
  url: string;
  name: string;
  blob: Blob;
  bytes: number;
  object: boolean;
}

export function createWebAttachmentMedia(
  remote: Pick<WebWorkspaceRuntime, "download"> & Partial<Pick<WebWorkspaceRuntime, "downloadPreview">>,
  hostId: () => string,
  urls: { create(blob: Blob): string; revoke(url: string): void } = {
    create: (blob) => URL.createObjectURL(blob),
    revoke: (url) => URL.revokeObjectURL(url),
  },
  copies?: () => boolean | undefined,
): WebAttachmentMedia {
  const entries = new Map<string, Entry>();
  const [shown, setShown] = createStore<Record<string, string>>({});
  const loading = new Map<string, Promise<boolean>>();
  let cachedHost = "";
  let total = 0;
  let generation = 0;
  let disposed = false;

  const clear = () => {
    for (const entry of entries.values()) if (entry.object) urls.revoke(entry.url);
    setShown(() => ({}));
    entries.clear();
    loading.clear();
    total = 0;
    generation += 1;
  };
  const currentHost = () => {
    const host = hostId();
    if (host !== cachedHost) {
      clear();
      cachedHost = host;
    }
    return host;
  };
  const store = (key: string, entry: Entry) => {
    entries.set(key, entry);
    total += entry.bytes;
    setShown((urlsByKey) => {
      urlsByKey[key] = entry.url;
      for (const [oldKey, old] of entries) {
        if (total <= CACHE_BYTES || oldKey === key) break;
        entries.delete(oldKey);
        delete urlsByKey[oldKey];
        total -= old.bytes;
        if (old.object) urls.revoke(old.url);
      }
    });
  };
  const limited = createDownloadLimit(CONCURRENT_DOWNLOADS);
  const copyLimited = createDownloadLimit(CONCURRENT_COPY_DOWNLOADS, true);

  const entryFor = (attachment: AttachmentSummary, type: string, bytes: Uint8Array<ArrayBuffer>): Entry => {
    const blob = new Blob([bytes], { type });
    const base = { name: attachment.name, blob, bytes: bytes.byteLength };
    return type === SVG_TYPE
      ? { ...base, url: `data:${SVG_TYPE};base64,${bytesToBase64(bytes)}`, object: false }
      : { ...base, url: urls.create(blob), object: true };
  };
  const limitFor = (type: string, size: "thumbnail" | "generated") =>
    playableMediaKind(type) ? WEB_MEDIA_BYTES : size === "generated" ? WEB_GENERATED_IMAGE_BYTES : WEB_THUMBNAIL_BYTES;

  async function download(attachment: AttachmentSummary, type: string, limit: number, key: string, copy = false) {
    const started = generation;
    return (copy ? copyLimited : limited)(async () => {
      try {
        if (generation !== started) return false;
        const file: WebFile =
          copy && remote.downloadPreview
            ? await remote.downloadPreview(attachment.id)
            : await remote.download(attachment.id);
        const bytes = base64ToBytes(file.base64);
        if (bytes.byteLength > limit || generation !== started) return false;
        store(key, entryFor(attachment, copy && MEDIA_TYPES.has(file.mimeType) ? file.mimeType : type, bytes));
        return true;
      } catch {
        return false;
      }
    });
  }

  const loadOnce = (key: string, start: () => Promise<boolean>) => {
    const entry = entries.get(key);
    if (entry) {
      entries.delete(key);
      entries.set(key, entry);
      return Promise.resolve(true);
    }
    const running = loading.get(key);
    if (running) return running;
    const job = start().finally(() => {
      if (loading.get(key) === job) loading.delete(key);
    });
    loading.set(key, job);
    return job;
  };
  const copyKey = (host: string, attachmentId: string) => `${host}:copy:${attachmentId}`;
  const shownUrl = (key: string) => (disposed ? undefined : shown[key]);

  let copiesKnown: Promise<void> | null = null;
  let stopWaiting: (() => void) | null = null;
  const whenCopiesKnown = () => {
    copiesKnown ??= new Promise<void>((resolve) => {
      createRoot((dispose) => {
        stopWaiting = () => {
          copiesKnown = null;
          stopWaiting = null;
          dispose();
          resolve();
        };
        createEffect(
          () => copies?.() !== undefined,
          (known) => {
            if (known) stopWaiting?.();
          },
        );
      });
    });
    return copiesKnown;
  };
  const fullUrl = (id: string) => shownUrl(`${hostId()}:${id}`);
  const load = (
    attachment: AttachmentSummary,
    size: "thumbnail" | "generated" = "thumbnail",
    copied = false,
  ): Promise<boolean> => {
    const host = currentHost();
    const key = `${host}:${attachment.id}`;
    const type = mediaType(attachment);
    if (!type) return Promise.resolve(false);
    const limit = limitFor(type, size);
    const whole = () =>
      attachment.size > limit ? Promise.resolve(false) : loadOnce(key, () => download(attachment, type, limit, key));
    if (!copied || size !== "thumbnail" || !remote.downloadPreview || !copies) return whole();
    const supported = copies();
    if (supported === undefined)
      return whenCopiesKnown().then(() => (disposed ? false : load(attachment, size, copied)));
    if (!supported) return whole();
    if (entries.has(key) || playableMediaKind(type) || type === SVG_TYPE) return whole();
    if (attachment.size > limit && !hasCopy(attachment, type)) return Promise.resolve(false);
    const copy = copyKey(host, attachment.id);
    const started = generation;
    return loadOnce(copy, () => download(attachment, type, WEB_COPY_BYTES, copy, true)).then(
      (shown) => shown || (generation === started && !disposed && whole()),
    );
  };
  const limits = {
    thumbnailLimit: WEB_THUMBNAIL_BYTES,
    generatedImageLimit: WEB_GENERATED_IMAGE_BYTES,
    mediaLimit: WEB_MEDIA_BYTES,
  };

  return {
    ...limits,
    url: fullUrl,
    copyUrl: (id) => shownUrl(copyKey(hostId(), id)),
    withCopies: {
      ...limits,
      thumbnailLimitFor: (attachment) =>
        remote.downloadPreview && copies && copies() !== false && hasCopy(attachment, mediaType(attachment))
          ? ATTACHMENT_PREVIEW_SOURCE_BYTES
          : WEB_THUMBNAIL_BYTES,
      url: (id) => fullUrl(id) ?? shownUrl(copyKey(hostId(), id)),
      load: (attachment, size) => load(attachment, size, true),
    },
    load: (attachment, size) => load(attachment, size),
    async file(attachmentId) {
      if (disposed) return null;
      const key = `${currentHost()}:${attachmentId}`;
      const running = loading.get(key);
      if (running && !(await running)) return null;
      const entry = entries.get(key);
      return entry ? { name: entry.name, blob: entry.blob } : null;
    },
    keep(attachment, bytes) {
      if (disposed) return;
      const key = `${currentHost()}:${attachment.id}`;
      const type = mediaType(attachment);
      if (!type || entries.has(key) || loading.has(key) || bytes.byteLength > limitFor(type, "generated")) return;
      store(key, entryFor(attachment, type, bytes));
    },
    dispose() {
      disposed = true;
      stopWaiting?.();
      clear();
    },
  };
}

function hasCopy(attachment: AttachmentSummary, type: string | null): boolean {
  return (
    type !== null &&
    ATTACHMENT_PREVIEW_SOURCE_TYPES.has(type) &&
    attachment.size <= ATTACHMENT_PREVIEW_SOURCE_BYTES &&
    (attachment.width ?? 0) * (attachment.height ?? 0) <= ATTACHMENT_PREVIEW_SOURCE_PIXELS
  );
}

function mediaType(attachment: AttachmentSummary): string | null {
  const declared =
    attachment.mimeType.split(";")[0]?.trim().toLowerCase() || attachmentMimeTypeForName(attachment.name);
  return MEDIA_TYPES.has(declared) || declared === SVG_TYPE ? declared : null;
}
