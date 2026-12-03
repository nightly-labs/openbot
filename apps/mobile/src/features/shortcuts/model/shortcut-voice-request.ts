import { create } from "zustand";
import type { ShortcutVoiceAnswer } from "../shortcuts-native";

export interface ShortcutVoiceCallRequest {
  agentId: string;
  serverId: string;
  sequence: number;
  background: boolean;
  readyLimitMs: number;
  answer: (answer: ShortcutVoiceAnswer) => void;
}

export const useShortcutVoiceCall = create<{ request: ShortcutVoiceCallRequest | null }>(() => ({ request: null }));

export function useShortcutVoiceServerId(): string | null {
  return useShortcutVoiceCall((state) => (state.request?.background ? state.request.serverId : null));
}
