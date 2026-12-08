import { create } from "zustand";

export type SessionNotice = "expired" | "tooManyPins";

export const useSessionNotice = create<{ notice: SessionNotice | null }>(() => ({ notice: null }));

export function showSessionNotice(notice: SessionNotice): void {
  useSessionNotice.setState({ notice });
}

export function dismissSessionNotice(): void {
  if (useSessionNotice.getState().notice !== null) useSessionNotice.setState({ notice: null });
}
