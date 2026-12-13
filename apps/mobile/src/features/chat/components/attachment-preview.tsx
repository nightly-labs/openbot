import { attachmentFileExtension } from "@openbot/contracts/attachment-files";
import { IMAGE_SIZE_HEADER_BYTES, imageSizeFromBytes, knownImageSize } from "@openbot/contracts/image-size";
import type { AttachmentSummary } from "@openbot/contracts/ipc";
import type { MobileTranslate } from "@openbot/i18n/mobile";
import { MOBILE_ATTACHMENT_BYTES, type RemoteFileUpload } from "@openbot/team-client/remote-peer";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { randomUUID } from "expo-crypto";
import { Directory, File, FileMode, Paths } from "expo-file-system";
import { Image } from "expo-image";
import * as Sharing from "expo-sharing";
import { useThemeColor } from "heroui-native/hooks";
import FileText from "lucide-react-native/icons/file-text";
import { useEffect, useMemo, useState } from "react";
import { Platform, View } from "react-native";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { isConnectionStop, stoppedInBackground } from "@/features/workspace/model/connection-waits";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { showPermissionSheet } from "@/shared/lib/state-feedback";
import { currentText, type MobileText, useText } from "@/shared/lib/text";
import { untilActive } from "@/shared/lib/until-foreground";
import { noteChatMediaWritten } from "../model/chat-media-folder";
import { createImageDimensionCache } from "../model/image-dimension-cache";
import { type ImageDimensions, imageDimensions } from "../model/image-dimensions";
import {
  fileLimitText,
  largeDownloadOf,
  MOBILE_LARGE_FILE_BYTES,
  requestLargeFile,
  savedDownloadOf,
  useAttachmentDownload,
} from "../model/large-files";
import { shareTypeOptions } from "../model/share-file-type";
import { shareFilesNative } from "../model/share-files-native";
import { fileWantedOrDropped, holdFile, mediaCopyFile, mediaFile, requestFile, writeMediaFile } from "./use-media-file";

const dimensionCache = createImageDimensionCache({
  read: () => {
    const file = new File(Paths.cache, "chat-image-dimensions-v1.json");
    return file.exists ? file.textSync() : null;
  },
  write: (text) => new File(Paths.cache, "chat-image-dimensions-v1.json").writeSync(text),
});

export function rememberImageDimensions(id: string, dimensions: ImageDimensions) {
  dimensionCache.remember(id, dimensions);
}

export function knownImageDimensions(id: string): ImageDimensions | null {
  return dimensionCache.get(id);
}

function knownDimensions(attachment: AttachmentSummary): ImageDimensions | null {
  return dimensionCache.get(attachment.id) ?? knownImageSize(attachment);
}

export function thumbhashPlaceholder(attachment: Pick<AttachmentSummary, "thumbhash">) {
  return attachment.thumbhash ? { thumbhash: attachment.thumbhash } : undefined;
}

export function showsAsImage(attachment: Pick<AttachmentSummary, "kind" | "previewKind">): boolean {
  return attachment.kind === "image" || attachment.previewKind === "image";
}

export function savesToPhotos(attachment: Pick<AttachmentSummary, "kind">): boolean {
  return attachment.kind === "image";
}

export function attachmentTypeLabel(name: string, mimeType: string, t: MobileTranslate): string {
  const extension = attachmentFileExtension(name);
  if (extension && extension.length <= 5) return extension.toUpperCase();
  if (mimeType.startsWith("text/")) return t("mobile.chat.attachment.typeText");
  return t("mobile.chat.attachment.typeFile");
}

export function AttachmentThumbnail({ name, uri, size = 40 }: { name: string; uri: string | null; size?: number }) {
  const fileColor = useThemeColor("success");
  return (
    <View
      className="items-center justify-center overflow-hidden rounded-xl bg-success/15"
      style={{ width: size, height: size }}
    >
      {uri ? (
        <Image
          source={uri}
          contentFit="cover"
          transition={120}
          accessibilityLabel={name}
          style={{ width: size, height: size }}
        />
      ) : (
        <FileText size={Math.round(size / 2)} color={String(fileColor)} />
      )}
    </View>
  );
}

export function localAttachmentPreview(file: { mimeType: string; base64: string; uri?: string }): string | null {
  if (!file.mimeType.startsWith("image/")) return null;
  return file.uri ?? (file.base64 ? `data:${file.mimeType};base64,${file.base64}` : null);
}

async function keepFile(
  serverId: string,
  attachment: AttachmentSummary,
  data: RemoteFileUpload,
): Promise<string | undefined> {
  try {
    const file = mediaFile(serverId, attachment);
    if (!file.exists || file.size !== attachment.size) {
      file.parentDirectory.create({ intermediates: true, idempotent: true });
      await writeMediaFile(file, data.base64);
    }
    return file.uri;
  } catch {
    return undefined;
  }
}

function mediaTarget(serverId: string, attachment: AttachmentSummary): string | undefined {
  try {
    const file = mediaFile(serverId, attachment);
    file.parentDirectory.create({ intermediates: true, idempotent: true });
    return file.uri;
  } catch {
    return undefined;
  }
}

async function keptFile(
  serverId: string,
  attachment: AttachmentSummary,
): Promise<(RemoteFileUpload & { fileUri: string }) | null> {
  let file: File;
  try {
    file = mediaFile(serverId, attachment);
    if (!file.exists || file.size !== attachment.size) return null;
  } catch {
    return null;
  }
  await rememberKeptImageDimensions(attachment, file);
  return { name: attachment.name, mimeType: attachment.mimeType, base64: "", fileUri: file.uri };
}

async function rememberKeptImageDimensions(attachment: AttachmentSummary, file: File) {
  if (!attachment.mimeType.startsWith("image/") || knownDimensions(attachment)) return;
  try {
    const handle = file.open(FileMode.ReadOnly);
    try {
      const size = imageSizeFromBytes(await handle.readBytes(IMAGE_SIZE_HEADER_BYTES));
      if (size) rememberImageDimensions(attachment.id, size);
    } finally {
      handle.close();
    }
  } catch {}
}

async function writeFileData(file: File, data: RemoteFileUpload & { fileUri?: string }) {
  if (data.base64 || !data.fileUri) await file.write(data.base64, { encoding: "base64" });
  else await new File(data.fileUri).copy(file);
}

const COPY_TEXT_BYTES = 1024 * 1024;

export function copiesToClipboard(attachment: Pick<AttachmentSummary, "kind" | "previewKind" | "size">): boolean {
  if (savesToPhotos(attachment)) return attachment.size <= MOBILE_ATTACHMENT_BYTES;
  return attachment.previewKind === "text" && attachment.size <= COPY_TEXT_BYTES;
}

function safeFileName(name: string) {
  return name.replace(/[/\\\p{Cc}]/gu, "_");
}

function newShareFolder() {
  const folder = new Directory(Paths.cache, `share-${randomUUID()}`);
  folder.create({ intermediates: true });
  return folder;
}

function shareCopy(folder: Directory, name: string) {
  const safe = safeFileName(name);
  return new File(folder, /^\.{0,2}$/u.test(safe) ? "file" : safe);
}

async function fileText(data: RemoteFileUpload & { fileUri?: string }) {
  if (!data.base64 && data.fileUri) return new File(data.fileUri).text();
  if (!data.base64) throw new Error(currentText().t("mobile.chat.attachment.unavailable"));
  const file = new File(Paths.cache, `${Date.now()}-copy.txt`);
  try {
    await file.write(data.base64, { encoding: "base64" });
    return await file.text();
  } finally {
    if (file.exists) file.delete();
  }
}

async function writeToFolder(
  folder: Directory,
  attachment: AttachmentSummary,
  data: RemoteFileUpload & { fileUri?: string },
) {
  const name = safeFileName(attachment.name) || "file";
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";
  let candidate = name;
  for (let copy = 2; fileExists(folder, candidate); copy += 1) candidate = `${stem} ${copy}${extension}`;
  const kept = data.base64 ? undefined : data.fileUri;
  if (!data.base64 && !kept && attachment.size > 0)
    throw new Error(currentText().t("mobile.chat.attachment.unavailable"));
  if (kept) {
    try {
      await new File(kept).copy(new File(folder, candidate));
      return;
    } catch {}
  }
  const file = folder.createFile(candidate, data.mimeType);
  if (kept) await copyInChunks(new File(kept), file);
  else await file.write(data.base64, { encoding: "base64" });
}

const COPY_CHUNK_BYTES = 1024 * 1024;

async function copyInChunks(source: File, target: File) {
  const input = source.open(FileMode.ReadOnly);
  try {
    const output = target.open(FileMode.Truncate);
    try {
      for (;;) {
        const chunk = await input.readBytes(COPY_CHUNK_BYTES);
        if (chunk.length === 0) break;
        await output.writeBytes(chunk);
      }
    } finally {
      output.close();
    }
  } finally {
    input.close();
  }
}

function fileExists(folder: Directory, name: string) {
  try {
    return new File(folder, name).exists;
  } catch {
    return false;
  }
}

function pickerCancelled(error: unknown) {
  return error instanceof Error && /cancel/i.test(error.message);
}

async function copyImageData(data: RemoteFileUpload & { fileUri?: string }) {
  const base64 = data.base64 || (data.fileUri ? await new File(data.fileUri).base64() : "");
  if (!base64) throw new Error(currentText().t("mobile.chat.attachment.imageUnavailable"));
  await Clipboard.setImageAsync(base64);
}

type DownloadAttachment = ReturnType<typeof useMobileWorkspaceActions>["downloadAttachment"];
type DownloadAttachmentCopy = ReturnType<typeof useMobileWorkspaceActions>["downloadAttachmentCopy"];

async function loadAfterBackgroundStop<T>(
  load: () => Promise<T>,
  serverBack: (stop: Error) => Promise<void>,
): Promise<T> {
  let stop: Error;
  try {
    return await load();
  } catch (error) {
    if (!stoppedInBackground(error)) throw error;
    stop = error;
  }
  for (;;) {
    await serverBack(stop);
    try {
      return await load();
    } catch (error) {
      if (!(error instanceof Error) || !isConnectionStop(error)) throw error;
      stop = error;
    }
  }
}

let shareSheetTurn: Promise<void> = Promise.resolve();

function inShareSheetTurn(open: () => Promise<void>): Promise<void> {
  const turn = shareSheetTurn.then(open);
  shareSheetTurn = turn.catch(() => undefined);
  return turn;
}

type AttachmentFileData = RemoteFileUpload & { localUri?: string; fileUri?: string };

async function loadAttachmentFile(
  serverId: string,
  attachment: AttachmentSummary,
  downloadAttachment: DownloadAttachment,
  tooLarge: string,
  tapped: boolean,
  wanted: () => boolean,
): Promise<AttachmentFileData> {
  if (attachment.size > MOBILE_LARGE_FILE_BYTES) throw new Error(tooLarge);
  const kept = await keptFile(serverId, attachment);
  if (kept) return kept;
  const target = mediaTarget(serverId, attachment);
  const data = await downloadAttachment(
    serverId,
    attachment.id,
    target ? savedDownloadOf(attachment, target) : largeDownloadOf(attachment),
    undefined,
    tapped,
    wanted,
  );
  if (data.file) {
    noteChatMediaWritten(attachment.size);
    await rememberKeptImageDimensions(attachment, new File(data.file.ref));
    return { ...data, base64: "", fileUri: data.file.ref };
  }
  if (data.mimeType.startsWith("image/") && !knownDimensions(attachment)) {
    const size = imageDimensions(data.base64);
    if (size) rememberImageDimensions(attachment.id, size);
  }
  const fileUri = await keepFile(serverId, attachment, data);
  return fileUri ? { ...data, base64: "", fileUri } : data;
}

function attachmentFileQuery(
  serverId: string,
  attachment: AttachmentSummary,
  downloadAttachment: DownloadAttachment,
  tooLarge: string,
  tapped: boolean,
) {
  return queryOptions({
    queryKey: queryKeys.chatAttachment(serverId, attachment.id),
    queryFn: ({ client, queryKey }) =>
      loadAttachmentFile(
        serverId,
        attachment,
        downloadAttachment,
        tooLarge,
        tapped,
        fileWantedOrDropped(client, queryKey),
      ),
    retry: false,
    staleTime: Infinity,
    gcTime: 5 * 60 * 1000,
  });
}

const COPY_MIN_BYTES = 256 * 1024;
const COPY_TYPES = new Set(["image/jpeg", "image/png"]);

function hasCopy(attachment: AttachmentSummary) {
  return COPY_TYPES.has(attachment.mimeType) && attachment.size > COPY_MIN_BYTES;
}

async function loadAttachmentCopy(
  serverId: string,
  attachment: AttachmentSummary,
  downloadAttachmentCopy: DownloadAttachmentCopy,
  wanted: () => boolean,
): Promise<AttachmentFileData | null> {
  const file = mediaCopyFile(serverId, attachment);
  if (file.exists && file.size > 0)
    return { name: attachment.name, mimeType: attachment.mimeType, base64: "", fileUri: file.uri };
  const copy = await downloadAttachmentCopy(serverId, attachment.id, wanted);
  if (!copy) return null;
  try {
    file.parentDirectory.create({ intermediates: true, idempotent: true });
    await writeMediaFile(file, copy.base64);
    return { ...copy, fileUri: file.uri };
  } catch {
    try {
      if (file.exists) file.delete();
    } catch {}
    return copy;
  }
}

function attachmentCopyQuery(
  serverId: string,
  attachment: AttachmentSummary,
  downloadAttachment: DownloadAttachment,
  downloadAttachmentCopy: DownloadAttachmentCopy,
  tooLarge: string,
) {
  const full = attachmentFileQuery(serverId, attachment, downloadAttachment, tooLarge, false);
  return queryOptions({
    queryKey: queryKeys.chatAttachmentCopy(serverId, attachment.id),
    queryFn: async ({ client, queryKey }): Promise<AttachmentFileData> => {
      const loaded = client.getQueryData(full.queryKey) ?? (await keptFile(serverId, attachment));
      if (loaded) return loaded;
      const wanted = fileWantedOrDropped(client, queryKey);
      const copy = await loadAttachmentCopy(serverId, attachment, downloadAttachmentCopy, wanted);
      if (copy) return copy;
      const data = await loadAttachmentFile(serverId, attachment, downloadAttachment, tooLarge, false, wanted);
      client.setQueryData(full.queryKey, data);
      return data;
    },
    retry: false,
    staleTime: Infinity,
    gcTime: 5 * 60 * 1000,
  });
}

async function writeCopy(folder: Directory, name: string, data: RemoteFileUpload & { fileUri?: string }) {
  const file = new File(folder, name);
  await writeFileData(file, data);
  return file;
}

function imageExtension(attachment: AttachmentSummary, mimeType: string) {
  return attachmentFileExtension(attachment.name) ?? mimeType.split("/")[1] ?? "png";
}

const PHOTO_NAME_STEM_CHARACTERS = 60;

function photoFileName(attachment: AttachmentSummary, mimeType: string) {
  const name = (attachment.name.split(/[\\/]/u).at(-1) ?? "").replace(/[:*?"<>|\p{Cc}]/gu, "_");
  const dot = name.lastIndexOf(".");
  const stem = Array.from(dot >= 0 ? name.slice(0, dot) : name)
    .slice(0, PHOTO_NAME_STEM_CHARACTERS)
    .join("")
    .trim();
  return `${stem || "image"}.${imageExtension(attachment, mimeType)}`;
}

export function useAttachmentFile(
  serverId: string,
  attachment: AttachmentSummary,
  preview: boolean,
  tapped = !preview,
  small = false,
) {
  const {
    downloadAttachment,
    downloadAttachmentCopy,
    hasAttachmentCopies,
    prioritizeAttachmentDownload,
    whenServerBack,
  } = useMobileWorkspaceActions();
  const queryClient = useQueryClient();
  const text = useText();
  const { t } = text;
  const { download } = useAttachmentDownload(serverId, attachment);
  const [sharing, setSharing] = useState(false);
  const pending = attachment.id.startsWith("mobile-draft-attachment-");
  const local =
    attachment.previewUrl?.startsWith("data:image/") || (pending && attachment.previewUrl?.startsWith("file://"))
      ? attachment.previewUrl
      : null;
  const tooLarge = t("mobile.chat.attachment.tooLargeForMobile", {
    limit: fileLimitText(text, MOBILE_LARGE_FILE_BYTES),
  });
  const fileQuery = (tappedDownload: boolean) =>
    attachmentFileQuery(serverId, attachment, downloadAttachment, tooLarge, tappedDownload);
  const hostCopies = useMobileWorkspaceSelector(() => small && hasAttachmentCopies(serverId));
  const copy = small && hasCopy(attachment) && hostCopies;
  const query = useQuery({
    ...(copy
      ? attachmentCopyQuery(serverId, attachment, downloadAttachment, downloadAttachmentCopy, tooLarge)
      : fileQuery(tapped)),
    enabled: preview && download === "download" && !local && !pending,
  });
  const waitingForTap = preview && tapped && !copy && query.fetchStatus === "fetching";
  useEffect(() => {
    if (waitingForTap) prioritizeAttachmentDownload(serverId, attachment.id);
  }, [waitingForTap, prioritizeAttachmentDownload, serverId, attachment.id]);
  const data = query.data;
  const { id, width, height } = attachment;
  const dimensions = useMemo(() => {
    const known = dimensionCache.get(id);
    if (known || !data?.mimeType.startsWith("image/")) return known ?? knownImageSize({ width, height });
    const read = imageDimensions(data.base64) ?? knownImageSize({ width, height });
    if (read) rememberImageDimensions(id, read);
    return read;
  }, [id, width, height, data]);
  const localUri = local ?? query.data?.localUri;
  const uri =
    localUri ?? query.data?.fileUri ?? (query.data ? `data:${query.data.mimeType};base64,${query.data.base64}` : null);
  const loadTapped = async () => {
    const loaded = queryClient.getQueryData(fileQuery(true).queryKey);
    if (loaded) return loaded;
    prioritizeAttachmentDownload(serverId, attachment.id);
    return requestFile(queryKeys.chatAttachment(serverId, attachment.id), () =>
      loadAfterBackgroundStop(
        () => queryClient.fetchQuery(fileQuery(true)),
        (stop) => whenServerBack(serverId, stop),
      ),
    );
  };
  const warmFullFile = () => {
    const queryKey = queryKeys.chatAttachment(serverId, attachment.id);
    if (!copy || queryClient.getQueryData(queryKey)) return () => {};
    const release = holdFile(queryKey);
    void queryClient.prefetchQuery(fileQuery(false)).finally(release);
    return release;
  };
  async function share() {
    requestLargeFile(serverId, attachment.id);
    setSharing(true);
    let folder: Directory | null = null;
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error(t("mobile.chat.attachment.sharingUnavailable"));
      const data = await loadTapped();
      folder = newShareFolder();
      const file = shareCopy(folder, attachment.name);
      await writeFileData(file, data);
      await inShareSheetTurn(async () => {
        await untilActive();
        await Sharing.shareAsync(file.uri, {
          ...shareTypeOptions(file.uri, data.mimeType),
          dialogTitle: attachment.name,
        });
      });
    } catch (error) {
      showFileFailure(error, t("mobile.chat.attachment.openFailed"), text);
    } finally {
      if (folder?.exists) folder.delete();
      setSharing(false);
    }
  }
  async function saveToPhotos(): Promise<boolean> {
    requestLargeFile(serverId, attachment.id);
    setSharing(true);
    let folder: Directory | null = null;
    try {
      const MediaLibrary = await import("expo-media-library").catch(() => null);
      if (!MediaLibrary) throw new Error(t("mobile.chat.attachment.photosNeedUpdate"));
      if (!(await MediaLibrary.requestPermissionsAsync(true, ["photo"])).granted) throw new PhotosAccessDenied();
      const data = await loadTapped();
      folder = newShareFolder();
      const file = await writeCopy(folder, photoFileName(attachment, data.mimeType), data);
      await MediaLibrary.Asset.create(file.uri);
      return true;
    } catch (error) {
      showFileFailure(error, t("mobile.chat.attachment.saveImageFailed"), text);
      return false;
    } finally {
      if (folder?.exists) folder.delete();
      setSharing(false);
    }
  }
  async function copyImage(): Promise<boolean> {
    requestLargeFile(serverId, attachment.id);
    setSharing(true);
    try {
      await copyImageData(await loadTapped());
      return true;
    } catch (error) {
      showFileFailure(error, t("mobile.chat.attachment.copyImageFailed"), text);
      return false;
    } finally {
      setSharing(false);
    }
  }
  return {
    pending,
    localUri,
    uri,
    dimensions,
    saveToPhotos,
    copyImage,
    query,
    sharing,
    warmFullFile,
    busy: sharing || query.isFetching,
    share: () => void share(),
  };
}

export function useAttachmentFiles(serverId: string, attachments: readonly AttachmentSummary[]) {
  const { downloadAttachment } = useMobileWorkspaceActions();
  const queryClient = useQueryClient();
  const text = useText();
  const { t } = text;
  const [busy, setBusy] = useState(false);
  const load = (attachment: AttachmentSummary) =>
    requestFile(queryKeys.chatAttachment(serverId, attachment.id), () =>
      queryClient.fetchQuery(
        attachmentFileQuery(
          serverId,
          attachment,
          downloadAttachment,
          t("mobile.chat.attachment.tooLargeForMobile", { limit: fileLimitText(text, MOBILE_LARGE_FILE_BYTES) }),
          true,
        ),
      ),
    );
  const fail = (error: unknown, title: string) => showFileFailure(error, title, text);

  async function saveAllToPhotos(only: readonly AttachmentSummary[] = attachments): Promise<boolean> {
    setBusy(true);
    const folder = new Directory(Paths.cache, `gallery-save-${Date.now()}`);
    try {
      const MediaLibrary = await import("expo-media-library").catch(() => null);
      if (!MediaLibrary) throw new Error(t("mobile.chat.attachment.photosNeedUpdate"));
      if (!(await MediaLibrary.requestPermissionsAsync(true, ["photo"])).granted) throw new PhotosAccessDenied();
      folder.create({ intermediates: true, idempotent: true });
      for (const [index, attachment] of only.filter(savesToPhotos).entries()) {
        const data = await load(attachment);
        const own = new Directory(folder, String(index));
        own.create({ intermediates: true, idempotent: true });
        const file = await writeCopy(own, photoFileName(attachment, data.mimeType), data);
        await MediaLibrary.Asset.create(file.uri);
      }
      return true;
    } catch (error) {
      fail(error, t("mobile.chat.imageGallery.saveFailed"));
      return false;
    } finally {
      if (folder.exists) folder.delete();
      setBusy(false);
    }
  }

  async function copyFile(attachment: AttachmentSummary): Promise<boolean> {
    setBusy(true);
    const image = savesToPhotos(attachment);
    try {
      const data = await load(attachment);
      if (image) await copyImageData(data);
      else await Clipboard.setStringAsync(await fileText(data));
      return true;
    } catch (error) {
      fail(error, image ? t("mobile.chat.attachment.copyImageFailed") : t("mobile.chat.attachment.copyTextFailed"));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveToFiles(only: readonly AttachmentSummary[] = attachments): Promise<boolean> {
    if (Platform.OS === "ios" && (only.length === 1 || shareFilesNative)) {
      await shareAll(only, t("mobile.chat.attachment.saveFilesFailed"));
      return false;
    }
    let folder: Directory;
    try {
      folder = await Directory.pickDirectoryAsync();
    } catch (error) {
      if (!pickerCancelled(error)) fail(error, t("mobile.chat.attachment.saveFilesFailed"));
      return false;
    }
    setBusy(true);
    try {
      for (const attachment of only) await writeToFolder(folder, attachment, await load(attachment));
      return true;
    } catch (error) {
      fail(error, t("mobile.chat.attachment.saveFilesFailed"));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function shareFile(attachment: AttachmentSummary, failTitle = t("mobile.chat.attachment.openFailed")) {
    setBusy(true);
    let folder: Directory | null = null;
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error(t("mobile.chat.attachment.sharingUnavailable"));
      const data = await load(attachment);
      folder = newShareFolder();
      const file = shareCopy(folder, attachment.name);
      await writeFileData(file, data);
      await Sharing.shareAsync(file.uri, {
        ...shareTypeOptions(file.uri, data.mimeType),
        dialogTitle: attachment.name,
      });
    } catch (error) {
      fail(error, failTitle);
    } finally {
      if (folder?.exists) folder.delete();
      setBusy(false);
    }
  }

  async function shareAll(only: readonly AttachmentSummary[] = attachments, failTitle?: string) {
    const single = only.length === 1 ? only[0] : undefined;
    if (single) return shareFile(single, failTitle);
    setBusy(true);
    const images = only.every(showsAsImage);
    try {
      if (!shareFilesNative)
        throw new Error(
          images ? t("mobile.chat.imageGallery.shareNeedsUpdate") : t("mobile.chat.attachment.shareFilesNeedsUpdate"),
        );
      const uris: string[] = [];
      const types = new Set<string>();
      for (const attachment of only) {
        const data = await load(attachment);
        const uri = data.fileUri ?? (await keepFile(serverId, attachment, data));
        if (!uri)
          throw new Error(
            images ? t("mobile.chat.attachment.imageUnavailable") : t("mobile.chat.attachment.unavailable"),
          );
        types.add(data.mimeType);
        uris.push(uri);
      }
      const imageTypes = [...types].every((type) => type.startsWith("image/"));
      await shareFilesNative.shareAsync(
        uris,
        types.size === 1 ? ([...types][0] ?? "*/*") : imageTypes ? "image/*" : "*/*",
      );
    } catch (error) {
      fail(
        error,
        failTitle ??
          (images ? t("mobile.chat.imageGallery.shareFailed") : t("mobile.chat.attachment.shareFilesFailed")),
      );
    } finally {
      setBusy(false);
    }
  }

  return {
    busy,
    copyFile,
    saveAllToPhotos,
    saveToFiles,
    shareFile: (attachment: AttachmentSummary) => void shareFile(attachment),
    shareAll: () => void shareAll(),
  };
}

export class PhotosAccessDenied extends Error {}

export function showFileFailure(error: unknown, title: string, text: Pick<MobileText, "t" | "sourceText">) {
  if (error instanceof PhotosAccessDenied) {
    showPermissionSheet("photos");
    return;
  }
  showFailureAlert(
    error,
    "turn",
    title,
    error instanceof Error ? text.sourceText(error.message) : text.t("mobile.chat.tryAgain"),
  );
}

export async function shareLocalAttachment(file: { name: string; mimeType: string; base64?: string; uri?: string }) {
  const text = currentText();
  const { t } = text;
  let folder: Directory | null = null;
  try {
    if (!(await Sharing.isAvailableAsync())) throw new Error(t("mobile.chat.attachment.sharingUnavailable"));
    let uri = file.uri;
    if (!uri) {
      if (!file.base64) throw new Error(t("mobile.chat.attachment.unavailable"));
      folder = newShareFolder();
      const temporary = shareCopy(folder, file.name);
      temporary.writeSync(file.base64, { encoding: "base64" });
      uri = temporary.uri;
    }
    await Sharing.shareAsync(uri, { ...shareTypeOptions(uri, file.mimeType), dialogTitle: file.name });
  } catch (error) {
    showFileFailure(error, t("mobile.chat.attachment.openFailed"), text);
  } finally {
    if (folder?.exists) folder.delete();
  }
}
