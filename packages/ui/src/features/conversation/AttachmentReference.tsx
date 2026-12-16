import { fileReferenceBadge, fileReferenceTone } from "@openbot/brand/file-reference";
import { FileText } from "../../icons";
import { createStaticIcon } from "../../interface-icon";

export {
  type FileReferenceTone as AttachmentReferenceTone,
  fileReferenceBadge as attachmentReferenceBadge,
  fileReferenceTone as attachmentReferenceTone,
} from "@openbot/brand/file-reference";

export function AttachmentReferenceVisual(props: { name: string }) {
  const badge = () => fileReferenceBadge(props.name);
  return (
    <span class="attachment-reference-visual" data-badge-length={badge()?.length.toString()} aria-hidden="true">
      {badge() ? <span>{badge()}</span> : <FileText />}
    </span>
  );
}

export function appendAttachmentReferenceVisual(target: HTMLElement, name: string): void {
  target.dataset.fileTone = fileReferenceTone(name);
  const visual = document.createElement("span");
  visual.className = "attachment-reference-visual";
  visual.setAttribute("aria-hidden", "true");
  const badge = fileReferenceBadge(name);
  if (badge) {
    visual.dataset.badgeLength = badge.length.toString();
    const label = document.createElement("span");
    label.textContent = badge;
    visual.append(label);
  } else {
    visual.append(createStaticIcon("file-text"));
  }
  target.append(visual);
}
