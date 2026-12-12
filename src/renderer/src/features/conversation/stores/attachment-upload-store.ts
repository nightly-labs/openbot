import type { AttachmentImportFile } from "@openbot/contracts/ipc";
import type { ComposerUploadFile } from "@openbot/ui/features/conversation/ComposerAttachmentRow";
import { createStore } from "solid-js";
import { composerDraftKey } from "../conversation-keys";
import type { ConversationTarget } from "../conversation-types";

export interface AttachmentUpload {
  requestId: string;
  target: ConversationTarget;
  draftKey: string;
  files: AttachmentImportFile[];
  sent: number | null;
  error: string | null;
}

export function composerUploadFiles(uploads: readonly AttachmentUpload[]): ComposerUploadFile[] {
  return uploads.flatMap((upload) =>
    upload.files.map((file, index) => ({
      key: `${upload.requestId}:${index}`,
      uploadId: upload.requestId,
      name: file.name,
      size: file.size,
      sent: upload.files.length === 1 ? upload.sent : null,
      error: upload.error,
    })),
  );
}

export function createAttachmentUploadStore() {
  const [state, setState] = createStore<{ uploads: AttachmentUpload[] }>({ uploads: [] });
  const find = (requestId: string) => state.uploads.find((upload) => upload.requestId === requestId);

  return {
    list: (key: string) => state.uploads.filter((upload) => upload.draftKey === key),
    get: find,
    hasFailed: (key: string) => state.uploads.some((upload) => upload.error !== null && upload.draftKey === key),
    start(
      requestId: string,
      target: ConversationTarget,
      files: AttachmentImportFile[],
      draftKey = composerDraftKey(target),
    ) {
      setState((draft) => {
        const upload = draft.uploads.find((candidate) => candidate.requestId === requestId);
        if (upload) {
          upload.sent = null;
          upload.error = null;
        } else draft.uploads.push({ requestId, target, draftKey, files, sent: null, error: null });
      });
    },
    progress(requestId: string, sent: number) {
      setState((draft) => {
        const upload = draft.uploads.find((candidate) => candidate.requestId === requestId);
        if (upload) upload.sent = sent;
      });
    },
    fail(requestId: string, error: string) {
      setState((draft) => {
        const upload = draft.uploads.find((candidate) => candidate.requestId === requestId);
        if (upload) upload.error = error;
      });
    },
    remove(requestId: string) {
      setState((draft) => {
        draft.uploads = draft.uploads.filter((upload) => upload.requestId !== requestId);
      });
    },
  };
}
