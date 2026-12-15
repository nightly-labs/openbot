import type { FileAction, FilePreview } from "@openbot/contracts/ipc";
import { useText } from "@openbot/ui/text";
import { createSignal, flush, Loading, lazy, onCleanup } from "solid-js";
import { actionToast } from "../../action-toast";
import { usePlatform } from "../../platform";
import { releaseFilePreviewPage } from "../conversation/conversation-port";
import { filePreviewError } from "../conversation/stores/panels-store";
import { escapeClosesViewer } from "../files/viewer-escape";
import type { DashboardSharedFiles } from "./dashboard-port";

const FilePreviewPanel = lazy(() => import("../conversation/FilePreviewPanel"));

const VIEWER_WIDTH = 4000;

export interface DashboardSharedFile {
  path: string;
  preview: FilePreview;
  origin: HTMLElement | undefined;
}

export function createDashboardSharedFile(serverId: () => string, files: () => DashboardSharedFiles | undefined) {
  const [shown, setShown] = createSignal<DashboardSharedFile | null>(null);
  let generation = 0;

  const show = (next: DashboardSharedFile | null) => {
    releaseFilePreviewPage(shown()?.preview.pageUrl);
    setShown(next);
  };

  const close = () => {
    generation += 1;
    const origin = shown()?.origin;
    show(null);
    flush();
    if (origin?.isConnected) origin.focus({ preventScroll: true });
  };

  const open = (path: string) => {
    const shared = files();
    if (!shared) return;
    const server = serverId();
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    const current = ++generation;
    void shared.calls.previewSharedFile({ path }, server).then(
      (preview) => {
        if (current !== generation || server !== serverId()) {
          releaseFilePreviewPage(preview.pageUrl);
          return;
        }
        show({ path, preview, origin: shown()?.origin ?? focused });
      },
      (error: unknown) => {
        if (current !== generation) return;
        actionToast.error(filePreviewError(error, path));
      },
    );
  };

  onCleanup(close);

  return { shown, open, close, opener: () => (files() ? open : undefined) };
}

export function DashboardSharedFileViewer(props: {
  file: DashboardSharedFile;
  serverId: string;
  files: DashboardSharedFiles;
  remoteContent: boolean;
  onOpenLink: (url: string) => void;
  onOpenSharedFile: (path: string) => void;
  onClose: () => void;
}) {
  const { t, errorMessage } = useText();
  const platform = usePlatform();
  const onKeyDown = (event: KeyboardEvent) => {
    if (!escapeClosesViewer(event)) return;
    event.preventDefault();
    props.onClose();
  };
  document.addEventListener("keydown", onKeyDown);
  onCleanup(() => document.removeEventListener("keydown", onKeyDown));
  const act = (action: FileAction) => {
    const fallback = action === "download" ? t("attachment.error.download") : t("attachment.error.openFile");
    return props.files.calls
      .openSharedFile({ path: props.file.path, action }, props.serverId)
      .catch((error: unknown) => {
        actionToast.error(errorMessage(error, fallback));
      });
  };
  return (
    <section
      class="dashboard-file-viewer"
      aria-label={props.file.preview.name}
      tabindex="-1"
      ref={(element) => requestAnimationFrame(() => element.focus({ preventScroll: true }))}
    >
      <Loading>
        <FilePreviewPanel
          macWindowControls={platform.appInfo()?.platform === "darwin"}
          remoteContent={props.remoteContent}
          preview={props.file.preview}
          agents={[]}
          maxWidth={() => VIEWER_WIDTH}
          onWidthChange={() => undefined}
          onOpenLink={props.onOpenLink}
          onOpenSharedFile={props.onOpenSharedFile}
          allowExternalOpen={props.files.opensFiles}
          onOpenExternally={() => act("open")}
          onDownload={() => act("download")}
          onReveal={props.files.opensFiles ? () => act("reveal") : undefined}
          onClose={props.onClose}
        />
      </Loading>
    </section>
  );
}
