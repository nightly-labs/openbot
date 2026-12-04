import { rewriteAttachmentReferences } from "@openbot/contracts/attachment-references";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { type DraftAttachment, isAttachmentSummary } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { createEffect, onCleanup } from "solid-js";
import { EMPTY_DRAFT } from "./composer-draft";
import { composerDraftKey } from "./conversation-keys";
import type { ComposerDraft } from "./conversation-types";

const COMPOSER_DRAFTS_STORAGE_KEY = "openbot:composer-drafts";
const WRITE_DELAY_MS = 300;

type Drafts = Record<string, ComposerDraft>;

export interface StoredComposerDrafts {
  agents: Drafts;
  channels: Drafts;
  threads: Drafts;
}

interface ComposerDraftOwner {
  drafts: () => Drafts;
  channelDrafts: () => Drafts;
  threadDrafts: () => Drafts;
  editingAgentId: () => string | null;
  editingServerId: () => string | null;
  editingDraftBackup: () => ComposerDraft | null;
  threadQueueEdit: () => { draftKey: string; backup: ComposerDraft } | null;
  unsentDrafts: () => Record<string, Pick<ComposerDraft, "text" | "attachments">[]>;
}

export function readStoredComposerDrafts(): StoredComposerDrafts {
  try {
    return decodeStoredDrafts(JSON.parse(window.localStorage.getItem(COMPOSER_DRAFTS_STORAGE_KEY) ?? "null"));
  } catch {
    return { agents: {}, channels: {}, threads: {} };
  }
}

function decodeStoredDrafts(value: unknown): StoredComposerDrafts {
  return isDynamicRecord(value)
    ? {
        agents: decodeDrafts(value.agents),
        channels: decodeDrafts(value.channels),
        threads: decodeThreadDrafts(value.threads),
      }
    : { agents: {}, channels: {}, threads: {} };
}

export function clearStoredComposerDrafts(): void {
  try {
    window.localStorage.removeItem(COMPOSER_DRAFTS_STORAGE_KEY);
  } catch {}
}

export function writeComposerDraftsOnChange(owner: ComposerDraftOwner): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const write = () => {
    clearTimeout(timer);
    timer = undefined;
    const agents = { ...owner.drafts() };
    const editAgentId = owner.editingAgentId();
    const editServerId = owner.editingServerId();
    if (editAgentId && editServerId)
      agents[composerDraftKey({ agentId: editAgentId, serverId: editServerId })] =
        owner.editingDraftBackup() ?? EMPTY_DRAFT;
    const threads = { ...owner.threadDrafts() };
    const threadEdit = owner.threadQueueEdit();
    if (threadEdit) threads[threadEdit.draftKey] = threadEdit.backup;
    for (const [key, unsent] of Object.entries(owner.unsentDrafts())) {
      const draft = agents[key] ?? EMPTY_DRAFT;
      agents[key] = {
        ...draft,
        text: [...unsent.map((item) => item.text), draft.text].filter((text) => text.trim()).join("\n\n"),
        attachments: uniqueAttachments([...unsent.flatMap((item) => item.attachments), ...draft.attachments]),
      };
    }
    try {
      window.localStorage.setItem(
        COMPOSER_DRAFTS_STORAGE_KEY,
        JSON.stringify({
          agents: storableDrafts(agents, true),
          channels: storableDrafts(owner.channelDrafts()),
          threads: storableThreadDrafts(threads),
        }),
      );
    } catch {}
  };
  createEffect(
    () =>
      [
        owner.drafts(),
        owner.channelDrafts(),
        owner.threadDrafts(),
        owner.editingAgentId(),
        owner.editingDraftBackup(),
        owner.threadQueueEdit(),
        owner.unsentDrafts(),
      ] as const,
    () => {
      timer ??= setTimeout(write, WRITE_DELAY_MS);
    },
    { defer: true },
  );
  const flush = () => {
    if (timer !== undefined) write();
  };
  window.addEventListener("pagehide", flush);
  onCleanup(() => {
    window.removeEventListener("pagehide", flush);
    flush();
  });
}

function storableDrafts(
  drafts: Drafts,
  keepAttachments = false,
): Record<string, { text: string; attachments?: DraftAttachment[] }> {
  return Object.fromEntries(
    Object.entries(drafts).flatMap(([key, draft]) => {
      const attachments = keepAttachments ? draft.attachments : [];
      const text = rewriteAttachmentReferences(draft.text, (reference) =>
        attachments.some((attachment) => attachment.id === reference.attachmentId) ? reference : null,
      );
      if (attachments.length > 0) return [[key, { text, attachments }]];
      return text.trim() ? [[key, { text }]] : [];
    }),
  );
}

function uniqueAttachments(attachments: DraftAttachment[]): DraftAttachment[] {
  return [...new Map(attachments.map((attachment) => [attachment.id, attachment])).values()].slice(
    0,
    INPUT_LIMITS.attachments,
  );
}

function storableThreadDrafts(drafts: Drafts): Record<string, string> {
  return Object.fromEntries(Object.entries(storableDrafts(drafts)).map(([key, draft]) => [key, draft.text]));
}

function decodeDrafts(value: unknown): Drafts {
  if (!isDynamicRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, draft]) =>
      isDynamicRecord(draft) && isString(draft.text)
        ? [[key, { text: draft.text, attachments: storedAttachments(draft.attachments), replyToMessageId: null }]]
        : [],
    ),
  );
}

function decodeThreadDrafts(value: unknown): Drafts {
  if (!isDynamicRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, text]) =>
      isString(text) ? [[key, { text, attachments: [], replyToMessageId: null }]] : [],
    ),
  );
}

function storedAttachments(value: unknown): DraftAttachment[] {
  return Array.isArray(value) ? value.filter(isAttachmentSummary).slice(0, INPUT_LIMITS.attachments) : [];
}
