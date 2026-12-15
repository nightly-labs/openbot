import type { FilePreview } from "@openbot/contracts/ipc";
import type { AgentProfile } from "@openbot/ui/data";
import type { FileTransferProgress } from "@openbot/ui/features/conversation/FilePreviewPanel";
import { Loading, lazy, onCleanup } from "solid-js";
import { usePlatform } from "../../platform";
import { escapeClosesViewer } from "./viewer-escape";

const FilePreviewPanel = lazy(() => import("../conversation/FilePreviewPanel"));

const VIEWER_WIDTH = 4000;

type FileViewerAction = () => void | Promise<void>;

export function FileViewer(props: {
  class: string;
  name: string;
  preview: FilePreview;
  agents: AgentProfile[];
  remoteContent: boolean;
  sourceUrl?: string | null | undefined;
  allowExternalOpen: boolean;
  transfer?: FileTransferProgress | undefined;
  onOpenLink: (url: string) => void;
  onOpenSharedFile: (path: string) => void;
  onOpenExternally: FileViewerAction;
  onDownload: FileViewerAction;
  onReveal: FileViewerAction | undefined;
  onClose: () => void;
}) {
  const platform = usePlatform();
  const onKeyDown = (event: KeyboardEvent) => {
    if (!escapeClosesViewer(event)) return;
    event.preventDefault();
    props.onClose();
  };
  document.addEventListener("keydown", onKeyDown);
  onCleanup(() => document.removeEventListener("keydown", onKeyDown));
  return (
    <section
      class={`file-viewer ${props.class}`}
      aria-label={props.name}
      tabindex="-1"
      ref={(element) => requestAnimationFrame(() => element.focus({ preventScroll: true }))}
    >
      <Loading>
        <FilePreviewPanel
          macWindowControls={platform.appInfo()?.platform === "darwin"}
          remoteContent={props.remoteContent}
          preview={props.preview}
          agents={props.agents}
          sourceUrl={props.sourceUrl ?? null}
          maxWidth={() => VIEWER_WIDTH}
          onWidthChange={() => undefined}
          onOpenLink={props.onOpenLink}
          onOpenSharedFile={props.onOpenSharedFile}
          allowExternalOpen={props.allowExternalOpen}
          onOpenExternally={props.onOpenExternally}
          onDownload={props.onDownload}
          onReveal={props.onReveal}
          transfer={props.transfer}
          onClose={props.onClose}
        />
      </Loading>
    </section>
  );
}
