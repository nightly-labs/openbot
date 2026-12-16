import { File } from "expo-file-system";
import { create } from "zustand";

type ComposerTarget = { serverId: string; agentId: string } | { serverId: string; channelId: string };

export type ComposerRequest = ComposerTarget & {
  text: string;
  files?: readonly ComposerFile[];
};

export interface ComposerFile {
  uri: string;
  name: string;
}

interface ComposerChat {
  kind: "agent" | "channel";
  serverId: string;
  id: string;
}

function isFor(target: ComposerTarget, chat: ComposerChat): boolean {
  if (target.serverId !== chat.serverId) return false;
  return chat.kind === "agent"
    ? "agentId" in target && target.agentId === chat.id
    : "channelId" in target && target.channelId === chat.id;
}

export type ComposerAction = "camera" | "photos" | "dictate";

type ComposerActionRequest = ComposerTarget & { action: ComposerAction; at: number };

const COMPOSER_ACTION_LIMIT_MS = 30_000;

export const useComposerRequest = create<{
  request: ComposerRequest | null;
  focus: ComposerTarget | null;
  action: ComposerActionRequest | null;
}>(() => ({
  request: null,
  focus: null,
  action: null,
}));

export function requestComposerText(request: ComposerRequest): void {
  useComposerRequest.setState({ request });
}

export function deleteComposerFiles(files: readonly ComposerFile[]): void {
  for (const { uri } of files) {
    try {
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch {}
  }
}

export function takeComposerRequest(chat: ComposerChat): ComposerRequest | null {
  const { request } = useComposerRequest.getState();
  if (!request || !isFor(request, chat)) return null;
  useComposerRequest.setState({ request: null });
  return request;
}

export function requestComposerFocus(target: ComposerTarget): void {
  useComposerRequest.setState({ focus: target });
}

export function takeComposerFocus(chat: ComposerChat): boolean {
  const { focus } = useComposerRequest.getState();
  if (!focus || !isFor(focus, chat)) return false;
  useComposerRequest.setState({ focus: null });
  return true;
}

export function requestComposerAction(target: ComposerTarget, action: ComposerAction): void {
  useComposerRequest.setState({ action: { ...target, action, at: Date.now() } });
}

export function takeComposerAction(chat: ComposerChat): ComposerAction | null {
  const { action } = useComposerRequest.getState();
  if (!action || !isFor(action, chat)) return null;
  useComposerRequest.setState({ action: null });
  return Date.now() - action.at <= COMPOSER_ACTION_LIMIT_MS ? action.action : null;
}
