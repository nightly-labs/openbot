import { rewriteAttachmentReferences } from "@openbot/contracts/attachment-references";
import { type DraftAttachment, LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import { currentText } from "@openbot/ui/text";
import { untrack } from "solid-js";
import { composerDraftKey } from "./conversation-keys";
import type { ComposerDraft, ConversationTarget } from "./conversation-types";
import type { AttachmentUploadStore } from "./stores/attachment-upload-store";

const MISSING_ATTACHMENT_PREFIX = "missing-attachment:";

export function isMissingAttachmentUpload(requestId: string): boolean {
  return requestId.startsWith(MISSING_ATTACHMENT_PREFIX);
}

export function restoredAttachmentKeys(drafts: Record<string, ComposerDraft> | undefined): Set<string> {
  return new Set(
    Object.entries(drafts ?? {})
      .filter(([, draft]) => draft.attachments.length > 0)
      .map(([key]) => key),
  );
}

export async function checkRestoredAttachments(input: {
  target: ConversationTarget;
  pendingKeys: Set<string>;
  drafts: () => Record<string, ComposerDraft>;
  setDrafts: (update: (current: Record<string, ComposerDraft>) => Record<string, ComposerDraft>) => void;
  uploads: AttachmentUploadStore;
}): Promise<void> {
  const key = composerDraftKey(input.target);
  if (!input.pendingKeys.delete(key)) return;
  const attachments = untrack(() => input.drafts()[key]?.attachments ?? []);
  const found = await Promise.all(attachments.map((attachment) => hostHasAttachment(attachment, input.target)));
  const stillAttached = new Set(
    untrack(() => input.drafts()[key]?.attachments ?? []).map((attachment) => attachment.id),
  );
  const missing = attachments.filter((attachment, index) => !found[index] && stillAttached.has(attachment.id));
  if (missing.length === 0) return;
  const missingIds = new Set(missing.map((attachment) => attachment.id));
  input.setDrafts((current) => {
    const draft = current[key];
    if (!draft) return current;
    const text = rewriteAttachmentReferences(draft.text, (reference) =>
      missingIds.has(reference.attachmentId) ? null : reference,
    );
    const kept = draft.attachments.filter((attachment) => !missingIds.has(attachment.id));
    return { ...current, [key]: { ...draft, text, attachments: kept } };
  });
  const error = currentText().t("composer.attachment.missing");
  for (const attachment of missing) {
    const requestId = `${MISSING_ATTACHMENT_PREFIX}${key}:${attachment.id}`;
    input.uploads.start(requestId, input.target, [{ name: attachment.name, size: attachment.size }]);
    input.uploads.fail(requestId, error);
  }
}

async function hostHasAttachment(attachment: DraftAttachment, target: ConversationTarget): Promise<boolean> {
  const id = encodeURIComponent(attachment.id);
  const url =
    target.serverId === LOCAL_SERVER_ID
      ? `openbot-attachment://file/${id}?check=1`
      : `openbot-remote-attachment://${encodeURIComponent(target.serverId)}/${id}?check=1`;
  const response = await fetch(url).catch(() => null);
  void response?.body?.cancel();
  return response?.status !== 404;
}
