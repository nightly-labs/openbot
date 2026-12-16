import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { storedFields } from "@/features/settings/model/stored-fields";
import { END_X } from "@/shared/lib/text-direction";
import { writesInOrder } from "@/shared/lib/writes-in-order";

export type VoiceCallTabSide = "left" | "right";

interface VoiceCallTabPlace {
  side: VoiceCallTabSide;
  y: number;
  ready: boolean;
}

const KEY = "openbot.mobile.voice-call-tab.v1";

export const useVoiceCallTabPlace = create<VoiceCallTabPlace>(() => ({
  side: END_X === 1 ? "right" : "left",
  y: 0.5,
  ready: false,
}));

let loading: Promise<void> | null = null;

export function loadVoiceCallTabPlace(): Promise<void> {
  loading ??= SecureStore.getItemAsync(KEY).then(
    (stored) => {
      const fields = storedFields(stored);
      const side = fields?.get("side");
      const y = fields?.get("y");
      useVoiceCallTabPlace.setState({
        ...(side === "left" || side === "right" ? { side } : {}),
        ...(typeof y === "number" && Number.isFinite(y) ? { y: Math.min(1, Math.max(0, y)) } : {}),
        ready: true,
      });
    },
    () => useVoiceCallTabPlace.setState({ ready: true }),
  );
  return loading;
}

const write = writesInOrder(KEY);

export function saveVoiceCallTabPlace(side: VoiceCallTabSide, y: number): void {
  useVoiceCallTabPlace.setState({ side, y, ready: true });
  void write(() => JSON.stringify({ side, y })).catch(() => undefined);
}
