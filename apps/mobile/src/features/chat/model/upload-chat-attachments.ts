import { sourceText } from "@openbot/i18n/source";
import type { RemoteFileUpload } from "@openbot/team-client/remote-peer";
import type { ChatMessage } from "./chat-messages";

const UNEXPLAINED_HOST_REFUSALS = new Set([
  sourceText("error.team.requestFailed"),
  sourceText("error.remote.serverRequestFailed"),
]);

function mayBeGoneDraft(error: unknown): boolean {
  return error instanceof Error && UNEXPLAINED_HOST_REFUSALS.has(error.message);
}

export class ChatUploadCancelledError extends Error {
  constructor() {
    super("Attachment upload cancelled.");
  }
}

export async function uploadChatAttachments<T extends RemoteFileUpload, R = string>(
  files: T[],
  actions: {
    upload: (file: T, onProgress: (fraction: number) => void) => Promise<{ id: string }>;
    discard: (id: string) => Promise<void>;
    send: (ids: string[]) => Promise<R>;
    cancelled?: () => boolean;
    signal?: AbortSignal;
    progress?: (completed: number) => void;
    fileProgress?: (fraction: number) => void;
    uploaded?: readonly string[];
    keepUploaded?: (ids: readonly string[]) => void;
  },
): Promise<R> {
  const reused = actions.uploaded?.slice(0, files.length) ?? [];
  const ids = [...reused];
  let sending = false;
  try {
    actions.progress?.(ids.length);
    for (const file of files.slice(ids.length)) {
      if (actions.cancelled?.()) throw new ChatUploadCancelledError();
      actions.fileProgress?.(0);
      const upload = actions.upload(file, (fraction) => actions.fileProgress?.(fraction));
      ids.push((await untilAborted(upload, actions)).id);
      actions.progress?.(ids.length);
    }
    if (actions.cancelled?.()) throw new ChatUploadCancelledError();
    sending = true;
    return await actions.send(ids);
  } catch (error) {
    const cancelled = error instanceof ChatUploadCancelledError || actions.cancelled?.() === true;
    if (!sending && !cancelled && actions.keepUploaded) {
      actions.keepUploaded(ids);
      throw error;
    }
    await Promise.allSettled(ids.map(actions.discard));
    if (actions.cancelled?.()) throw new ChatUploadCancelledError();
    if (sending && reused.length && mayBeGoneDraft(error))
      return uploadChatAttachments(files, { ...actions, uploaded: [] });
    throw error;
  }
}

function untilAborted(
  upload: Promise<{ id: string }>,
  actions: { signal?: AbortSignal; discard: (id: string) => Promise<void> },
): Promise<{ id: string }> {
  const signal = actions.signal;
  if (!signal) return upload;
  return new Promise((resolve, reject) => {
    const abort = () => reject(new ChatUploadCancelledError());
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
    upload.then(
      (uploaded) => {
        signal.removeEventListener("abort", abort);
        if (signal.aborted) void actions.discard(uploaded.id).catch(() => undefined);
        else resolve(uploaded);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", abort);
        reject(error);
      },
    );
  });
}

export function retainConfirmedAttachments(
  messages: ChatMessage[],
  receiptId: string,
  files: (RemoteFileUpload & { uri?: string })[],
  retain: (id: string, file: RemoteFileUpload & { localUri?: string }) => void,
): boolean {
  const message = messages.find((candidate) => candidate.id === receiptId);
  if (!message || message.kind !== "message") return false;
  for (const [index, attachment] of (message.attachments ?? []).entries()) {
    const file = files[index];
    if (file && !file.file)
      retain(attachment.id, { name: file.name, mimeType: file.mimeType, base64: file.base64, localUri: file.uri });
  }
  return true;
}
