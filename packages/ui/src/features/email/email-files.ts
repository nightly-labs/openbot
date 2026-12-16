import { type DraftAttachment, EMAIL_LIMITS } from "@openbot/contracts/ipc";
import { createSignal, onCleanup, untrack } from "solid-js";
import { useText } from "../../text";
import { toast } from "../../toast";
import type { ComposerUploadFile } from "../conversation/ComposerAttachmentRow";
import { composerFilePreview } from "../conversation/composer-file-preview";

export interface EmailFileHost {
  addFiles(files: readonly File[]): Promise<DraftAttachment[] | null>;
  discardFiles(ids: readonly string[]): void;
}

export function isFileDrag(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes("Files") === true;
}

export function createEmailFiles(options: {
  host: () => EmailFileHost | undefined;
  initial: readonly DraftAttachment[];
  onChange?: ((files: DraftAttachment[]) => void) | undefined;
}) {
  const { t } = useText();
  const [attached, setAttachedSignal] = createSignal<DraftAttachment[]>([...options.initial]);
  const [uploads, setUploads] = createSignal<ComposerUploadFile[]>([]);
  let queue = Promise.resolve();
  let disposed = false;
  const setAttached = (next: DraftAttachment[]) => {
    setAttachedSignal(next);
    options.onChange?.(next);
  };
  const fits = (files: readonly File[]) => {
    const held = [...untrack(attached), ...untrack(uploads)];
    const bytes = [...held, ...files].reduce((total, file) => total + file.size, 0);
    return held.length + files.length <= EMAIL_LIMITS.sendFiles && bytes <= EMAIL_LIMITS.sendBytes;
  };
  const upload = async (host: EmailFileHost, uploadId: string, files: readonly File[]) => {
    const live = () => untrack(uploads).some((entry) => entry.uploadId === uploadId);
    if (!live()) return;
    const added = await host.addFiles(files);
    const kept = live() && !disposed;
    setUploads((list) => list.filter((entry) => entry.uploadId !== uploadId));
    if (!added) return;
    if (kept) setAttached([...untrack(attached), ...added]);
    else host.discardFiles(added.map((file) => file.id));
  };
  const add = (files: readonly File[]) => {
    const host = options.host();
    if (!host || files.length === 0) return;
    if (!fits(files)) {
      toast.error(t("error.email.tooLarge"));
      return;
    }
    const uploadId = crypto.randomUUID();
    setUploads((list) => [
      ...list,
      ...files.map((file, index) => ({
        key: `${uploadId}:${index}`,
        uploadId,
        name: file.name,
        preview: composerFilePreview(file),
        size: file.size,
        sent: null,
        error: null,
      })),
    ]);
    queue = queue.then(() => upload(host, uploadId, files));
  };
  const remove = (file: DraftAttachment) => {
    setAttached(untrack(attached).filter((entry) => entry.id !== file.id));
    options.host()?.discardFiles([file.id]);
  };
  const cancelUpload = (uploadId: string) => setUploads((list) => list.filter((entry) => entry.uploadId !== uploadId));
  const take = () => {
    const files = untrack(attached);
    setAttached([]);
    return files;
  };
  onCleanup(() => {
    disposed = true;
    if (options.onChange) return;
    const ids = untrack(attached).map((file) => file.id);
    if (ids.length > 0) options.host()?.discardFiles(ids);
  });
  return {
    attached,
    uploads,
    busy: () => uploads().length > 0,
    add,
    remove,
    cancelUpload,
    take,
    restore: setAttached,
  };
}
