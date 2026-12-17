import { ChevronLeft, ChevronRight, Download, Link2, Monitor, Plus, Reload, X } from "../../icons";
import { interfaceIcon } from "../../interface-icon";

export {
  Check as CheckIcon,
  Copy as CopyIcon,
  Ellipsis as MoreIcon,
  Pencil as EditIcon,
  Reply as ReplyIcon,
  Smile as ReactionIcon,
  Trash2 as TrashIcon,
} from "../../icons";

export function CloseIcon() {
  return <X class="size-[14px]" />;
}

export function DownloadIcon() {
  return <Download class="image-generation-download-icon" />;
}

const FilledStop = interfaceIcon("stop", () => (
  <rect x="4" y="4" width="12" height="12" rx="2.75" fill="currentColor" stroke="none" />
));

export function StopIcon() {
  return <FilledStop class="size-[14px]" />;
}

export function PlusIcon() {
  return <Plus class="size-[14px]" />;
}

export function LinkIcon() {
  return <Link2 class="message-link-fallback" />;
}

export const BranchIcon = interfaceIcon("branch", () => (
  <path data-icon-motion="up" d="M2.5 7V2.5H7m6 0h4.5V7M10 17.5v-6a4 4 0 0 0-1.17-2.83L2.5 2.5M12.5 7.5l5-5" />
));

export const QueueIcon = interfaceIcon("queue", () => (
  <path data-icon-motion="right" d="M3.5 3.5V11a3 3 0 0 0 3 3h10M13 10.5l3.5 3.5-3.5 3.5" />
));

export const SteerIcon = interfaceIcon("steer", () => (
  <path data-icon-motion="right" d="M2.5 4H5a2 2 0 0 1 2 2v5a3 3 0 0 0 3 3h6.5M13 10.5l3.5 3.5-3.5 3.5" />
));

export function ComputerIcon() {
  return <Monitor class="size-[14px]" />;
}

const RemoteDesktop = interfaceIcon("remote-desktop", () => (
  <>
    <rect x="2" y="2.75" width="16" height="11.5" rx="2.75" />
    <path d="M10 14.25v3.25M6.5 17.5h7" />
    <path data-icon-motion="indicator" d="M12 9h.1" />
    <path data-icon-motion="indicator" d="M12 6q2.5.5 3 3" />
  </>
));

export function RemoteDesktopIcon() {
  return <RemoteDesktop class="size-[14px]" />;
}

const BrowserControl = interfaceIcon("browser-control", () => (
  <g fill="currentColor" stroke="none">
    <path data-icon-motion="launch" d="M2.5 2 15 11l-5.5 1.75L7 18Z" />
    <circle data-icon-motion="beat" cx="15.5" cy="4.5" r="2" />
  </g>
));

export function BrowserControlIcon() {
  return <BrowserControl class="browser-tab-control-icon" />;
}

export function BrowserBackIcon() {
  return <ChevronLeft class="browser-toolbar-icon ui-rtl-mirror" />;
}

export function BrowserForwardIcon() {
  return <ChevronRight class="browser-toolbar-icon ui-rtl-mirror" />;
}

export function BrowserStopIcon() {
  return <X class="browser-toolbar-icon openbot-icon-stop" />;
}

export function BrowserReloadIcon() {
  return <Reload class="browser-toolbar-icon" />;
}
