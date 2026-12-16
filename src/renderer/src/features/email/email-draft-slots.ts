import type { EmailDraftRef, EmailMessageRef } from "@openbot/contracts/ipc";
import type { EmailDraftContent, EmailDraftStatus } from "@openbot/ui/features/email/email-model";
import { createStore } from "solid-js";
import type { EmailHost } from "./email-port";

const DRAFT_DELAY_MS = 1_500;
const FORWARD_LIMIT = 64;

interface DraftSlot {
  saved: EmailDraftRef | null;
  pending: EmailDraftContent | null | undefined;
  timer: ReturnType<typeof setTimeout> | undefined;
  chain: Promise<void>;
}

export interface DraftSlots {
  status(id: string): EmailDraftStatus | null;
  saved(id: string): EmailDraftRef | null;
  save(id: string, content: EmailDraftContent | null): void;
  adopt(id: string, saved: EmailDraftRef): void;
  discard(id: string): void;
  close(id: string): void;
  detach(id: string): Promise<EmailDraftRef | null>;
  reattach(id: string, saved: Promise<EmailDraftRef | null>): void;
  remove(saved: EmailDraftRef): void;
  flushAll(): void;
}

function refKey(saved: EmailDraftRef): string {
  return `${saved.accountId}\n${saved.ref.folderPath}\n${saved.ref.uid}`;
}

function plainRef(ref: EmailMessageRef): EmailMessageRef {
  return { folderPath: ref.folderPath, uid: ref.uid };
}

export function createDraftSlots(host: EmailHost, onSaved: (id: string) => void): DraftSlots {
  const slots = new Map<string, DraftSlot>();
  const forwarded = new Map<string, EmailDraftRef | null>();
  const [statuses, setStatuses] = createStore<Record<string, EmailDraftStatus>>({});

  const mark = (id: string, status: EmailDraftStatus | null) =>
    setStatuses((draft) => {
      if (status === null) delete draft[id];
      else draft[id] = status;
    });

  function latest(saved: EmailDraftRef | null): EmailDraftRef | null {
    let current = saved;
    for (let hop = 0; current !== null && hop < FORWARD_LIMIT; hop += 1) {
      const next = forwarded.get(refKey(current));
      if (next === undefined) return current;
      current = next;
    }
    return current;
  }

  function slotOf(id: string): DraftSlot {
    const known = slots.get(id);
    if (known) return known;
    const created: DraftSlot = { saved: null, pending: undefined, timer: undefined, chain: Promise.resolve() };
    slots.set(id, created);
    return created;
  }

  async function erase(saved: EmailDraftRef): Promise<void> {
    forwarded.set(refKey(saved), null);
    await host.deleteDraft({ accountId: saved.accountId, ref: plainRef(saved.ref) }).catch(() => undefined);
  }

  async function write(id: string, slot: DraftSlot, content: EmailDraftContent | null): Promise<void> {
    const saved = latest(slot.saved);
    if (content === null) {
      slot.saved = null;
      if (slots.get(id) === slot) mark(id, null);
      if (saved) {
        await erase(saved);
        onSaved(id);
      }
      return;
    }
    const replaces = saved && saved.accountId === content.accountId ? saved : null;
    if (saved && !replaces) await erase(saved);
    if (slots.get(id) === slot) mark(id, "saving");
    try {
      const result = await host.saveDraft({
        accountId: content.accountId,
        from: content.from,
        to: [...content.to],
        cc: [...content.cc],
        ...(content.bcc?.length ? { bcc: [...content.bcc] } : {}),
        subject: content.subject,
        text: content.text,
        replyTo: content.replyTo && plainRef(content.replyTo),
        replaces: replaces && plainRef(replaces.ref),
      });
      if (result.ok) {
        const next = { accountId: content.accountId, ref: result.ref };
        if (replaces) forwarded.set(refKey(replaces), next);
        slot.saved = next;
        onSaved(id);
      } else slot.saved = result.error === "missing" ? null : replaces;
      if (slots.get(id) === slot) mark(id, result.ok ? "saved" : "failed");
    } catch {
      if (slots.get(id) === slot) mark(id, "failed");
    }
  }

  function run(id: string, slot: DraftSlot): void {
    clearTimeout(slot.timer);
    slot.timer = undefined;
    const content = slot.pending;
    if (content === undefined) return;
    slot.pending = undefined;
    slot.chain = slot.chain.then(() => write(id, slot, content));
  }

  return {
    status: (id) => statuses[id] ?? null,
    saved(id) {
      const slot = slots.get(id);
      return slot ? latest(slot.saved) : null;
    },
    save(id, content) {
      const slot = slotOf(id);
      slot.pending = content;
      clearTimeout(slot.timer);
      slot.timer = setTimeout(() => run(id, slot), DRAFT_DELAY_MS);
    },
    adopt(id, saved) {
      const slot = slotOf(id);
      slot.chain = slot.chain.then(() => {
        if (slot.saved === null && slot.pending === undefined) slot.saved = latest(saved);
      });
    },
    discard(id) {
      const slot = slotOf(id);
      slot.pending = null;
      run(id, slot);
    },
    close(id) {
      const slot = slots.get(id);
      if (slot) run(id, slot);
    },
    detach(id) {
      const slot = slots.get(id);
      if (!slot) return Promise.resolve(null);
      clearTimeout(slot.timer);
      slot.pending = undefined;
      slots.delete(id);
      mark(id, null);
      return slot.chain.then(() => latest(slot.saved));
    },
    reattach(id, saved) {
      const slot = slotOf(id);
      slot.chain = slot.chain
        .then(() => saved)
        .then((found) => {
          if (slot.saved === null) slot.saved = latest(found);
        });
    },
    remove(saved) {
      void erase(saved);
    },
    flushAll() {
      for (const [id, slot] of slots) run(id, slot);
    },
  };
}
