import {
  type AttachmentDownloadProgress,
  agentAccessRank,
  canPreviewAttachment,
  type FilePreview,
  type ServerSummary,
} from "@openbot/contracts/ipc";
import { AGENT_ACCESS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-access-v1";
import { LIBRARY_FOLDERS_CAPABILITY } from "@openbot/contracts/team-protocol/library-folders-v1";
import { classifyFailure } from "@openbot/telemetry";
import type { AgentProfile } from "@openbot/ui/data";
import type { AttachmentMediaSource } from "@openbot/ui/features/conversation/AttachmentCards";
import type { FileTransferProgress } from "@openbot/ui/features/conversation/FilePreviewPanel";
import type { StoredFileAction, StoredFileRow } from "@openbot/ui/features/files/files-view";
import { LibraryPage } from "@openbot/ui/features/files/LibraryPage";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, flush, Loading, lazy, onCleanup, Show, untrack } from "solid-js";
import { actionToast } from "../../action-toast";
import { usePlatform } from "../../platform";
import {
  attachmentFilePreview,
  openedAttachmentUrl,
  remoteAttachmentUrlWith,
} from "../conversation/attachment-preview";
import { type AgentLevelsSource, createAgentLevels } from "../conversation/message-delete-access";
import { useRemoteChatContent } from "../servers/remote-chat-content";
import { serverRoleCanAdminister, serverSupportsCapability } from "../servers/server-capabilities";
import type { FilesPort } from "./files-port";
import { createLibraryFolders } from "./library-folders";
import {
  readLibraryCollapsedRows,
  readLibraryFavorites,
  saveLibraryCollapsedRows,
  saveLibraryFavorites,
} from "./library-rows-storage";
import { canManageStorage, createServerAgents, createStorageUsage, LIBRARY_FILES_INPUT } from "./storage-usage";
import { escapeClosesViewer } from "./viewer-escape";

const FilePreviewPanel = lazy(() => import("../conversation/FilePreviewPanel"));

const VIEWER_WIDTH = 4000;

function thumbnailUrl(file: StoredFileRow): string | null {
  if (file.previewUrl === null || file.previewKind !== "image") return file.previewUrl;
  return remoteAttachmentUrlWith(file.previewUrl, "preview");
}

interface Viewing {
  file: StoredFileRow;
  preview: FilePreview;
  origin: HTMLElement | undefined;
}

export interface ServerLibraryProps {
  serverId: string;
  server: ServerSummary | undefined;
  calls: () => FilesPort;
  levels: Pick<AgentLevelsSource, "readLevels" | "onLevelsChanged">;
  onShowInChat: (agentId: string, messageId: string) => void;
  onOpenUrl: (url: string) => void;
  mediaSource?: AttachmentMediaSource | undefined;
  opensFiles?: boolean | undefined;
}

export function ServerLibrary(props: ServerLibraryProps) {
  const { t, errorMessage } = useText();
  const platform = usePlatform();
  const storage = createStorageUsage(() => ({ serverId: props.serverId, input: LIBRARY_FILES_INPUT }), props.calls);
  const agents = createServerAgents(() => props.serverId, props.calls);
  const remoteChatContent = useRemoteChatContent();
  const [viewing, setViewing] = createSignal<Viewing | null>(null);
  const agentIds = createMemo(() => new Set((agents() ?? []).map((agent) => agent.id)));
  const fileAgents = createMemo(
    () => new Map((storage.state.usage?.files ?? []).map((file) => [file.id, file.agentId] as const)),
  );
  const levelsServerId = () => {
    const current = props.server;
    return current?.kind === "remote" &&
      !serverRoleCanAdminister(current) &&
      serverSupportsCapability(current, AGENT_ACCESS_CAPABILITY)
      ? current.id
      : null;
  };
  const level = createAgentLevels({ levelsServerId, ...props.levels });
  const canOrganize = (agentId: string) => {
    if (levelsServerId() === null) return true;
    const known = level(agentId);
    return known !== undefined && agentAccessRank(known) >= agentAccessRank("chat");
  };
  const folders = createLibraryFolders(
    () => props.serverId,
    () => ({ agentIds: agentIds(), fileAgent: (fileId) => fileAgents().get(fileId) }),
    props.calls,
  );
  createEffect(
    () => storage.state.loading,
    (loading, was) => {
      if (was === true && !loading) folders.reload();
    },
  );
  const foldersLoading = () => !folders.ready() && serverSupportsCapability(props.server, LIBRARY_FOLDERS_CAPABILITY);
  const hasFolders = () => (folders.snapshot() || foldersLoading() ? "" : undefined);
  const canDelete = () => {
    const current = props.server;
    return current ? canManageStorage(current) : false;
  };
  const macWindowControls = () => platform.appInfo()?.platform === "darwin";
  const filesFromServer = () => props.opensFiles === false || props.server?.kind === "remote";
  const [transfer, setTransfer] = createSignal<AttachmentDownloadProgress | null>(null);
  const stopTransfers = props.calls().onFileTransfer?.((progress) => {
    const viewed = untrack(() => ({ serverId: props.serverId, fileId: viewing()?.file.id }));
    if (progress.serverId === viewed.serverId && progress.attachmentId === viewed.fileId) setTransfer(progress);
  });
  onCleanup(() => stopTransfers?.());
  const viewedTransfer = (): FileTransferProgress | undefined => {
    const current = transfer();
    return current && current.attachmentId === viewing()?.file.id ? current : undefined;
  };

  function saveCollapsedRows(keys: readonly string[]): void {
    saveLibraryCollapsedRows(
      untrack(() => props.serverId),
      keys,
    );
  }

  function saveFavorites(keys: readonly string[]): void {
    saveLibraryFavorites(
      untrack(() => props.serverId),
      keys,
    );
  }

  function showInChat(file: StoredFileRow): void {
    if (file.agentId && file.messageId) props.onShowInChat(file.agentId, file.messageId);
  }

  function act(file: StoredFileRow, action: StoredFileAction): Promise<void> {
    if (transfer()?.attachmentId === file.id) setTransfer(null);
    return storage.fileAction(file, action, { onShowInChat: showInChat });
  }

  let openRequest = 0;
  const cancelOpen = () => {
    openRequest += 1;
  };
  createEffect(
    () => props.serverId,
    () => cancelOpen(),
  );
  onCleanup(cancelOpen);

  async function open(file: StoredFileRow, origin: HTMLElement | undefined): Promise<void> {
    if (!canPreviewAttachment(file) || !file.previewUrl) return act(file, "open");
    const request = ++openRequest;
    try {
      const preview = await attachmentFilePreview(file, () => t("attachment.previewUnavailable"));
      if (request !== openRequest) return;
      if (preview.previewKind === "none") return act(file, "open");
      const focused = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
      setViewing({ file, preview, origin: origin ?? focused });
    } catch (error) {
      if (request !== openRequest) return;
      actionToast.error(t("files.storage.openFailed", { name: file.name }), {
        description: errorMessage(error, t("files.storage.tryAgain")),
        report: { operation: "other", source: "action", cause_code: classifyFailure(error) },
      });
    }
  }

  function closeViewer(): void {
    cancelOpen();
    const origin = viewing()?.origin;
    setViewing(null);
    flush();
    if (origin?.isConnected) origin.focus({ preventScroll: true });
  }

  return (
    <div class="library-panel">
      <div class="library-panel-content" data-folders={hasFolders()} inert={viewing() !== null}>
        <Show when={props.serverId} keyed>
          {(serverId) => (
            <LibraryPage
              files={storage.state.usage?.files ?? []}
              agents={agents()}
              loading={storage.scanState() === "scanning" && !storage.state.usage}
              error={storage.error()}
              onRetry={() => void storage.refresh(true)}
              canDelete={canDelete()}
              macWindowControls={macWindowControls()}
              onOpen={(file, origin) => void open(file, origin)}
              onAction={act}
              onDeleteFiles={storage.deleteFiles}
              onSaveFiles={storage.saveFiles}
              folders={folders.snapshot()}
              foldersLoading={foldersLoading()}
              onFolderAction={folders.change}
              canOrganize={canOrganize}
              initialCollapsed={readLibraryCollapsedRows(serverId)}
              onCollapsedChange={saveCollapsedRows}
              initialFavorites={readLibraryFavorites(serverId)}
              onFavoritesChange={saveFavorites}
              mediaSource={props.mediaSource}
              pictureUrl={thumbnailUrl}
              opensFiles={props.opensFiles}
            />
          )}
        </Show>
      </div>
      <Show when={viewing()} keyed>
        {(shown) => (
          <LibraryViewer
            viewing={shown}
            agents={agents() ?? []}
            opensFiles={props.opensFiles !== false}
            fromServer={filesFromServer()}
            transfer={viewedTransfer()}
            remoteContent={remoteChatContent.enabled(props.serverId)}
            onAction={act}
            onOpenUrl={props.onOpenUrl}
            onClose={closeViewer}
          />
        )}
      </Show>
    </div>
  );
}

function LibraryViewer(props: {
  viewing: Viewing;
  agents: AgentProfile[];
  opensFiles: boolean;
  fromServer: boolean;
  transfer: FileTransferProgress | undefined;
  remoteContent: boolean;
  onAction: (file: StoredFileRow, action: StoredFileAction) => Promise<void>;
  onOpenUrl: (url: string) => void;
  onClose: () => void;
}) {
  const platform = usePlatform();
  const onKeyDown = (event: KeyboardEvent) => {
    if (escapeClosesViewer(event)) props.onClose();
  };
  document.addEventListener("keydown", onKeyDown);
  onCleanup(() => document.removeEventListener("keydown", onKeyDown));
  const file = () => props.viewing.file;
  const act = (action: StoredFileAction) => {
    const request = props.onAction(file(), action);
    return props.fromServer ? request : undefined;
  };
  const reveal = () => act("reveal");
  const onReveal = () => (props.opensFiles ? reveal : undefined);
  return (
    <section
      class="library-viewer"
      aria-label={file().name}
      tabindex="-1"
      ref={(element) => requestAnimationFrame(() => element.focus({ preventScroll: true }))}
    >
      <Loading>
        <FilePreviewPanel
          macWindowControls={platform.appInfo()?.platform === "darwin"}
          remoteContent={props.remoteContent}
          preview={props.viewing.preview}
          agents={props.agents}
          sourceUrl={openedAttachmentUrl(file().previewUrl)}
          maxWidth={() => VIEWER_WIDTH}
          onWidthChange={() => undefined}
          onOpenLink={props.onOpenUrl}
          onOpenSharedFile={() => undefined}
          allowExternalOpen={props.opensFiles}
          onOpenExternally={() => act("open")}
          onDownload={() => act("download")}
          onReveal={onReveal()}
          transfer={props.transfer}
          onClose={props.onClose}
        />
      </Loading>
    </section>
  );
}
