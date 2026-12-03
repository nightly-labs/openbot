import type { RemoteFileUpload } from "@openbot/team-client/remote-peer";
import { isConnectionStop, stoppedBeforeSend } from "@/features/workspace/model/connection-waits";
import type { ChatMessage } from "./chat-messages";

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
    progress?: (completed: number) => void;
    fileProgress?: (fraction: number) => void;
    kept?: {
      ids: readonly (string | undefined)[];
      keep: (index: number, id: string) => void;
      forget: () => void;
      resend: boolean;
    };
  },
): Promise<R> {
  const ids: string[] = [];
  let sending = false;
  try {
    actions.progress?.(0);
    for (const [index, file] of files.entries()) {
      if (actions.cancelled?.()) throw new ChatUploadCancelledError();
      const keptId = actions.kept?.ids[index];
      if (!keptId) {
        actions.fileProgress?.(0);
        const { id } = await actions.upload(file, (fraction) => actions.fileProgress?.(fraction));
        actions.kept?.keep(index, id);
        ids.push(id);
      } else ids.push(keptId);
      actions.progress?.(ids.length);
    }
    if (actions.cancelled?.()) throw new ChatUploadCancelledError();
    sending = true;
    return await actions.send(ids);
  } catch (error) {
    const { kept } = actions;
    const connectionStopped = error instanceof Error && isConnectionStop(error);
    const sendFailed = sending && !stoppedBeforeSend(error) && !(kept?.resend && connectionStopped);
    if (!kept || sendFailed || actions.cancelled?.()) {
      await Promise.allSettled(ids.map(actions.discard));
      kept?.forget();
    }
    if (actions.cancelled?.()) throw new ChatUploadCancelledError();
    if (sendFailed && kept?.resend && kept.ids.some(Boolean))
      return uploadChatAttachments(files, { ...actions, kept: { ...kept, ids: [] } });
    throw error;
  }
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
