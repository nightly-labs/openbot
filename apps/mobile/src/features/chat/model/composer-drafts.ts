import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Directory, File, Paths } from "expo-file-system";
import { type SetStateAction, useCallback } from "react";
import { AppState } from "react-native";
import { create } from "zustand";
import { outboxChatKey } from "./outbox";

export type ChatDraftTarget = Parameters<typeof outboxChatKey>[0];

interface Draft {
  serverId: string;
  text: string;
}

type Drafts = Readonly<Record<string, Draft>>;

const SAVE_DELAY_MS = 300;
const DRAFTS_FOLDER = "composer-drafts";

const useComposerDrafts = create<{ drafts: Drafts }>(() => ({ drafts: {} }));

let savedDrafts: File | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function draftsFolder(): Directory {
  return new Directory(Paths.document, DRAFTS_FOLDER);
}

function decodeSavedDraft(draft: unknown): Draft | null {
  if (!isDynamicRecord(draft) || !isString(draft.serverId) || !isString(draft.text) || !draft.text) return null;
  return { serverId: draft.serverId, text: draft.text };
}

function decodeSavedDrafts(text: string): Drafts {
  const document = JSON.parse(text);
  if (!isDynamicRecord(document) || !isDynamicRecord(document.drafts)) return {};
  return Object.fromEntries(
    Object.entries(document.drafts).flatMap(([key, value]) => {
      const draft = decodeSavedDraft(value);
      return draft ? [[key, draft]] : [];
    }),
  );
}

function readSavedDrafts(file: File): Drafts | null {
  let text: string;
  try {
    if (!file.exists) return {};
    text = file.textSync();
  } catch {
    return null;
  }
  try {
    return decodeSavedDrafts(text);
  } catch {
    return {};
  }
}

function saveDrafts(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  const file = savedDrafts;
  if (!file) return;
  const { drafts } = useComposerDrafts.getState();
  try {
    if (Object.keys(drafts).length === 0) {
      if (file.exists) file.delete();
      return;
    }
    draftsFolder().create({ intermediates: true, idempotent: true });
    file.writeSync(JSON.stringify({ version: 1, drafts }));
  } catch {}
}

useComposerDrafts.subscribe(() => {
  if (!savedDrafts) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDrafts, SAVE_DELAY_MS);
});

AppState.addEventListener("change", (state) => {
  if (state !== "active" && saveTimer) saveDrafts();
});

export function openAccountComposerDrafts(account: string | null): void {
  if (saveTimer) saveDrafts();
  const file = account ? new File(draftsFolder(), `${encodeURIComponent(account)}.json`) : null;
  const previous = savedDrafts;
  savedDrafts = null;
  if (previous && previous.uri !== file?.uri) deleteQuietly(previous);
  const saved = file ? readSavedDrafts(file) : {};
  useComposerDrafts.setState({ drafts: saved ?? {} });
  savedDrafts = saved ? file : null;
}

function deleteQuietly(entry: File | Directory): void {
  try {
    if (entry.exists) entry.delete();
  } catch {}
}

export function deleteSavedComposerDrafts(): void {
  deleteQuietly(draftsFolder());
}

function writeDraft({ serverId }: ChatDraftTarget, key: string, value: SetStateAction<string>): void {
  useComposerDrafts.setState(({ drafts }) => {
    const current = drafts[key]?.text ?? "";
    const text = typeof value === "function" ? value(current) : value;
    if (text === current) return {};
    const { [key]: _previous, ...rest } = drafts;
    return { drafts: text ? { ...rest, [key]: { serverId, text } } : rest };
  });
}

export function useComposerDraftSetter(chat: ChatDraftTarget): (value: SetStateAction<string>) => void {
  const key = outboxChatKey(chat);
  const { kind, serverId, id } = chat;
  return useCallback(
    (value: SetStateAction<string>) => writeDraft({ kind, serverId, id }, key, value),
    [key, kind, serverId, id],
  );
}

export function useComposerDraftText(chat: ChatDraftTarget): string {
  const key = outboxChatKey(chat);
  return useComposerDrafts((state) => state.drafts[key]?.text ?? "");
}

export function appendComposerDraft(chat: ChatDraftTarget, text: string): void {
  writeDraft(chat, outboxChatKey(chat), (current) => (current.trim() ? `${current.trimEnd()}\n${text}` : text));
}

export function getComposerDraft(chat: ChatDraftTarget): string {
  return useComposerDrafts.getState().drafts[outboxChatKey(chat)]?.text ?? "";
}

export function deleteServerDrafts(serverIds: ReadonlySet<string>): void {
  useComposerDrafts.setState(({ drafts }) => {
    const kept = Object.entries(drafts).filter(([, draft]) => !serverIds.has(draft.serverId));
    return kept.length === Object.keys(drafts).length ? {} : { drafts: Object.fromEntries(kept) };
  });
}
