import { attachmentMimeTypeForName, playableMediaKind } from "@openbot/contracts/attachment-files";
import type { AttachmentSummary } from "@openbot/contracts/ipc";
import { matchingSourceKeys } from "@openbot/i18n/source";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { showWarningAlert } from "@/features/analytics/failure-reports";
import { useRemoteChatContent } from "@/features/servers/model/use-remote-chat-content";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { Share } from "@/shared/ui/icons";
import { attachmentPreviewKind } from "../model/attachment-file-preview";
import { noteChatMediaWritten } from "../model/chat-media-folder";
import { savedDownloadOf } from "../model/large-files";
import type { MessageFileTarget } from "../model/message-file-target";
import { attachmentTypeLabel, shareLocalAttachment, showFileFailure } from "./attachment-preview";
import { AttachmentPreviewSheet } from "./attachment-preview-sheet";
import { chatVideo } from "./chat-attachment";
import { openFilePreview } from "./use-attachment-preview";
import { mediaFile, messageFileCopy, writeMediaFile } from "./use-media-file";

export interface OpenMessageFile {
  code: (text: string) => (() => void) | null;
  link: (href: string) => (() => void) | null;
}

export const ChatFileActionsContext = createContext<OpenMessageFile | undefined>(undefined);

export function useOpenMessageFile(): OpenMessageFile | undefined {
  return useContext(ChatFileActionsContext);
}

interface LocalFile {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
}

type WorkspaceActions = ReturnType<typeof useMobileWorkspaceActions>;

const FOLDER_REFUSALS = new Set<string>([
  "error.backend.pathIsFolder",
  "error.backend.sharedPathIsFolder",
  "error.backend.workspacePathNotFile",
]);

const MISSING_FILE_REFUSALS = new Set<string>([
  "error.backend.workspacePathMissing",
  "error.backend.workspacePathMissingForMember",
]);

function refusedFor(error: unknown, refusals: ReadonlySet<string>): boolean {
  return error instanceof Error && matchingSourceKeys(error.message).some((key) => refusals.has(key));
}

function isFolderRefusal(error: unknown): boolean {
  return refusedFor(error, FOLDER_REFUSALS);
}

async function localMessageFile(
  serverId: string,
  target: MessageFileTarget,
  written: MessageFileTarget | null,
  downloadMessageFile: WorkspaceActions["downloadMessageFile"],
): Promise<LocalFile> {
  const [source, data] = await downloadMessageFile(serverId, target).then(
    (found) => [target, found] as const,
    async (error: unknown) => {
      if (!written) throw error;
      return [written, await downloadMessageFile(serverId, written)] as const;
    },
  );
  const mimeType = attachmentMimeTypeForName(data.name);
  const copy = messageFileCopy(serverId, JSON.stringify(source), data.name);
  copy.parentDirectory.create({ intermediates: true, idempotent: true });
  copy.writeSync(data.base64, { encoding: "base64" });
  noteChatMediaWritten(copy.size);
  return { uri: copy.uri, name: data.name, mimeType, size: copy.size };
}

async function localAttachment(
  serverId: string,
  attachment: AttachmentSummary,
  downloadAttachment: WorkspaceActions["downloadAttachment"],
): Promise<LocalFile> {
  const copy = mediaFile(serverId, attachment);
  if (!copy.exists || copy.size !== attachment.size) {
    copy.parentDirectory.create({ intermediates: true, idempotent: true });
    const data = await downloadAttachment(
      serverId,
      attachment.id,
      savedDownloadOf(attachment, copy.uri),
      undefined,
      true,
    );
    if (data.file) noteChatMediaWritten(attachment.size);
    else await writeMediaFile(copy, data.base64);
  }
  const mimeType = attachment.mimeType || attachmentMimeTypeForName(attachment.name);
  return { uri: copy.uri, name: attachment.name, mimeType, size: attachment.size };
}

export function useMessageFileOpener(serverId: string) {
  const { downloadMessageFile, downloadAttachment } = useMobileWorkspaceActions();
  const remoteContent = useRemoteChatContent(serverId);
  const { t, format, sourceText } = useText();
  const [image, setImage] = useState<LocalFile | null>(null);
  const [video, setVideo] = useState<LocalFile | null>(null);
  const opening = useRef(false);

  const open = useCallback(
    async (
      target: MessageFileTarget,
      written: MessageFileTarget | null,
      attachment?: AttachmentSummary,
      missingFileAttachment?: AttachmentSummary,
    ) => {
      if (opening.current) return;
      opening.current = true;
      void haptics.selection();
      try {
        const file = attachment
          ? await localAttachment(serverId, attachment, downloadAttachment)
          : await localMessageFile(serverId, target, written, downloadMessageFile).catch((error: unknown) => {
              if (!missingFileAttachment || !refusedFor(error, MISSING_FILE_REFUSALS)) throw error;
              return localAttachment(serverId, missingFileAttachment, downloadAttachment);
            });
        const kind = attachmentPreviewKind(file);
        if (file.mimeType.startsWith("image/")) setImage(file);
        else if (chatVideo && playableMediaKind(file.mimeType) === "video") setVideo(file);
        else if (kind) await openFilePreview(kind, file, remoteContent);
        else await shareLocalAttachment(file);
      } catch (error) {
        if (isFolderRefusal(error)) {
          showWarningAlert("turn", t("mobile.chat.markdown.openFileFailed"), t("mobile.chat.markdown.folderLink"));
        } else {
          showFileFailure(error, t("mobile.chat.markdown.openFileFailed"), { t, sourceText });
        }
      } finally {
        opening.current = false;
      }
    },
    [downloadMessageFile, downloadAttachment, serverId, sourceText, t, remoteContent],
  );

  const sheet = (
    <>
      <AttachmentPreviewSheet
        index={image ? 0 : null}
        previews={
          image
            ? [
                {
                  key: image.name,
                  name: image.name,
                  uri: image.uri,
                  type: attachmentTypeLabel(image.name, image.mimeType, t),
                  size: format.fileSize(image.size),
                },
              ]
            : []
        }
        actions={
          image
            ? [{ label: t("mobile.chat.preview.share"), icon: Share, onPress: () => void shareLocalAttachment(image) }]
            : []
        }
        onClose={() => setImage(null)}
      />
      {chatVideo && video ? <chatVideo.ChatVideoFileViewer file={video} onDismissed={() => setVideo(null)} /> : null}
    </>
  );

  return { open, sheet };
}
