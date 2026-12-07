import { type SetStateAction, useCallback } from "react";
import { create } from "zustand";
import { outboxChatKey } from "./outbox";

export type ChatDraftTarget = Parameters<typeof outboxChatKey>[0];

interface Draft {
  serverId: string;
  text: string;
}

const useComposerDrafts = create<{ drafts: Readonly<Record<string, Draft>> }>(() => ({ drafts: {} }));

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

export function deleteComposerDrafts(): void {
  useComposerDrafts.setState({ drafts: {} });
}
