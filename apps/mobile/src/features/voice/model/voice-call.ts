import type { AvatarColor, AvatarHue } from "@openbot/contracts/ipc";
import { isString } from "@openbot/contracts/runtime-values";
import { create } from "zustand";
import type { LiveConversation } from "@/features/chat/components/use-live-conversation";
import { outboxChatKey } from "@/features/chat/model/outbox";
import { storedFields } from "@/features/settings/model/stored-fields";
import { isIOS } from "@/shared/lib/platform";
import { speechNative } from "./speech-native";

export type VoiceCallMode = "gpt" | "phone";

export interface VoiceCallTarget {
  kind: "agent" | "channel";
  serverId: string;
  id: string;
}

export interface VoiceCallRequest {
  id: string;
  key: string;
  target: VoiceCallTarget;
  mode: VoiceCallMode;
  startedAt: number;
}

export interface VoiceCallSpeaker {
  id: string;
  serverId: string;
  seed: string;
  hue: AvatarHue | null;
  color: AvatarColor | null;
  avatarUrl: string | null;
}

export interface VoiceCallDisplay {
  name: string;
  speaker: VoiceCallSpeaker | null;
  agentIds: readonly string[];
  threadIds: readonly string[];
}

interface VoiceCallState {
  request: VoiceCallRequest | null;
  live: LiveConversation | null;
  display: VoiceCallDisplay | null;
  shown: readonly string[];
}

export const voiceCallRunsInBackground = isIOS && typeof speechNative?.holdAudio === "function";

export const useVoiceCall = create<VoiceCallState>(() => ({ request: null, live: null, display: null, shown: [] }));

let sequence = 0;

export function beginVoiceCall(target: VoiceCallTarget, mode: VoiceCallMode): void {
  const running = useVoiceCall.getState().live;
  if (running?.open && !running.exit) running.end();
  sequence += 1;
  const startedAt = Date.now();
  useVoiceCall.setState({
    request: {
      id: `${startedAt.toString(36)}-${sequence}`,
      key: outboxChatKey(target),
      target: { kind: target.kind, serverId: target.serverId, id: target.id },
      mode,
      startedAt,
    },
    live: null,
    display: null,
  });
}

export function publishVoiceCall(id: string, live: LiveConversation): void {
  const current = useVoiceCall.getState();
  if (current.request?.id !== id || (current.live && sameLive(current.live, live))) return;
  useVoiceCall.setState({ live });
}

export function publishVoiceCallDisplay(id: string, display: VoiceCallDisplay): void {
  const current = useVoiceCall.getState();
  if (current.request?.id !== id) return;
  if (
    current.display?.name === display.name &&
    sameSpeaker(current.display.speaker, display.speaker) &&
    sameIds(current.display.agentIds, display.agentIds) &&
    sameIds(current.display.threadIds, display.threadIds)
  )
    return;
  useVoiceCall.setState({ display });
}

export function closeVoiceCall(id?: string): void {
  const current = useVoiceCall.getState().request;
  if (!current || (id !== undefined && current.id !== id)) return;
  useVoiceCall.setState({ request: null, live: null, display: null });
}

export function showVoiceCallChat(key: string): () => void {
  useVoiceCall.setState((state) => ({ shown: [...state.shown, key] }));
  return () =>
    useVoiceCall.setState((state) => {
      const index = state.shown.indexOf(key);
      return index < 0 ? state : { shown: state.shown.filter((_, position) => position !== index) };
    });
}

const useGptLiveMissingServers = create<{ servers: readonly string[] }>(() => ({ servers: [] }));

export function markGptLiveMissing(serverId: string): void {
  useGptLiveMissingServers.setState((state) =>
    state.servers.includes(serverId) ? state : { servers: [...state.servers, serverId] },
  );
}

export function clearGptLiveMissing(serverId: string): void {
  useGptLiveMissingServers.setState((state) =>
    state.servers.includes(serverId) ? { servers: state.servers.filter((id) => id !== serverId) } : state,
  );
}

export function gptLiveMissing(serverId: string): boolean {
  return useGptLiveMissingServers.getState().servers.includes(serverId);
}

export function useGptLiveMissing(serverId: string): boolean {
  return useGptLiveMissingServers((state) => state.servers.includes(serverId));
}

export function useVoiceCallFor(key: string): LiveConversation | null {
  return useVoiceCall((state) => (state.request?.key === key ? state.live : null));
}

export function useVoiceCallModeFor(key: string): VoiceCallMode | null {
  return useVoiceCall((state) => (state.request?.key === key ? state.request.mode : null));
}

function sameLive(previous: LiveConversation, next: LiveConversation): boolean {
  return (
    previous.open === next.open &&
    previous.phase === next.phase &&
    previous.muted === next.muted &&
    previous.caption === next.caption &&
    previous.error === next.error &&
    previous.exit === next.exit &&
    previous.speakerId === next.speakerId &&
    previous.available === next.available &&
    previous.micOpen === next.micOpen &&
    previous.level === next.level &&
    previous.presence === next.presence &&
    previous.start === next.start &&
    previous.toggleMute === next.toggleMute &&
    previous.interrupt === next.interrupt &&
    previous.end === next.end
  );
}

interface VoiceCallQuiet {
  serverId: string;
  agentIds: readonly string[];
  threadIds: readonly string[];
}

export function useVoiceCallQuiet(): string | null {
  return useVoiceCall((state) =>
    state.request && state.live?.open && !state.live.exit && state.display?.agentIds.length
      ? JSON.stringify({
          serverId: state.request.target.serverId,
          agentIds: state.display.agentIds,
          threadIds: state.display.threadIds,
        })
      : null,
  );
}

export function voiceCallQuietOf(value: string): VoiceCallQuiet | null {
  const fields = storedFields(value);
  const serverId = fields?.get("serverId");
  const agentIds = fields?.get("agentIds");
  const threadIds = fields?.get("threadIds");
  if (!isString(serverId) || !Array.isArray(agentIds) || !Array.isArray(threadIds)) return null;
  return {
    serverId,
    agentIds: agentIds.filter(isString),
    threadIds: threadIds.filter(isString),
  };
}

function sameIds(previous: readonly string[], next: readonly string[]): boolean {
  return previous.length === next.length && previous.every((id, index) => id === next[index]);
}

function sameSpeaker(previous: VoiceCallSpeaker | null, next: VoiceCallSpeaker | null): boolean {
  if (previous === null || next === null) return previous === next;
  return (
    previous.id === next.id &&
    previous.serverId === next.serverId &&
    previous.seed === next.seed &&
    previous.hue === next.hue &&
    previous.color === next.color &&
    previous.avatarUrl === next.avatarUrl
  );
}
