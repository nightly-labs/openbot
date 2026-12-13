import { chatBackdropPage, chatBackdropRequesters } from "@openbot/contracts/chat-visual";
import { toast } from "@openbot/ui";
import { type ChatBackdropChoice, customBackdropChoice } from "@openbot/ui/features/conversation/chat-backdrop";
import { currentText } from "@openbot/ui/text";
import { setChatBackdrop, useChatBackdrop } from "./chat-backdrop-preference";
import { addCustomBackdrop, readCustomBackdrop } from "./custom-backdrops";

const MARK_STORAGE_KEY = "openbot:agent-backdrop-mark";

let unsavedMark: number | undefined;

function readMark(): number {
  if (unsavedMark !== undefined) return unsavedMark;
  try {
    const value = Number(window.localStorage.getItem(MARK_STORAGE_KEY));
    if (Number.isFinite(value) && value > 0) return value;
  } catch {}
  return writeMark(Date.now());
}

function writeMark(time: number): number {
  try {
    window.localStorage.setItem(MARK_STORAGE_KEY, String(time));
    unsavedMark = undefined;
  } catch {
    unsavedMark = time;
  }
  return time;
}

if (typeof window !== "undefined") readMark();

function agentSlot(agentId: string): string {
  return `agent-${agentId}`;
}

const pending = new Set<string>();
const failed = new Set<string>();
const requesters = new Map<string, readonly string[]>();
let queue: Promise<void> = Promise.resolve();

interface BackdropMessage<Attachment extends { mimeType: string }> {
  id: string;
  createdAt?: string | undefined;
  itemType?: string | null | undefined;
  attachments?: readonly Attachment[] | null | undefined;
}

async function undoAction(slot: string, choice: ChatBackdropChoice): Promise<() => void> {
  const previous = useChatBackdrop()();
  if (previous !== choice) return () => setChatBackdrop(previous);
  const old = await readCustomBackdrop(slot);
  if (!old) return () => setChatBackdrop(null);
  const bytes = new Uint8Array(await old.blob.arrayBuffer());
  return () => {
    void addCustomBackdrop({ id: slot, name: old.name, mimeType: old.mimeType, bytes }).catch(() => {
      setChatBackdrop(null);
    });
  };
}

interface BackdropPage<Attachment, Message> {
  id: string;
  time: number;
  message: Message;
  attachment: Attachment;
}

export function agentBackdropPages<
  Attachment extends { mimeType: string },
  Message extends BackdropMessage<Attachment>,
>(messages: readonly Message[]) {
  const pages: BackdropPage<Attachment, Message>[] = [];
  for (const message of messages) {
    const attachment = chatBackdropPage<Attachment>(message);
    if (!attachment || !message.createdAt) continue;
    pages.push({ id: message.id, time: Date.parse(message.createdAt), message, attachment });
  }
  return pages;
}

export function showNewAgentBackdrop<Attachment extends { mimeType: string }, Message>(
  agentId: string,
  pages: readonly BackdropPage<Attachment, Message>[],
  page: {
    title: (message: Message) => string;
    bytes: (attachment: Attachment) => Promise<Uint8Array>;
    isReader: (senderId: string) => boolean;
  },
): void {
  const mark = readMark();
  let newest: BackdropPage<Attachment, Message> | undefined;
  for (const candidate of pages) {
    const { id, time } = candidate;
    if (!(time > mark) || (newest && newest.time >= time)) continue;
    if (pending.has(id) || failed.has(id)) continue;
    if (requesters.get(id)?.some(page.isReader) === false) continue;
    newest = candidate;
  }
  if (!newest) return;
  const { id, message, attachment, time } = newest;
  pending.add(id);
  queue = queue.then(async () => {
    const { t } = currentText();
    try {
      if (readMark() >= time) return;
      const title = page.title(message);
      const bytes = await page.bytes(attachment);
      const askedBy = chatBackdropRequesters(new TextDecoder().decode(bytes));
      requesters.set(id, askedBy);
      if (!askedBy.some(page.isReader)) return;
      const slot = agentSlot(agentId);
      const choice = customBackdropChoice(slot);
      const undo = await undoAction(slot, choice);
      if (readMark() >= time) return;
      await addCustomBackdrop({ id: slot, name: title, mimeType: attachment.mimeType, bytes });
      writeMark(time);
      setChatBackdrop(choice);
      toast(t("chat.backdrop.agentSet", { name: title }), {
        action: { label: t("chat.backdrop.undo"), onClick: undo },
      });
    } catch {
      failed.add(id);
    } finally {
      pending.delete(id);
    }
  });
}
