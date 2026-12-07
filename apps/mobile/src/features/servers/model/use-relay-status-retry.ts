import { useRef } from "react";
import { useAppForeground } from "@/shared/lib/use-app-foreground";

const RELAY_STATUS_RETRY_MS = 60_000;

export interface RelayStatusRetry {
  reset(): void;
  failedTooLong(): boolean;
}

interface RetryState {
  foreground: boolean;
  failingSince: number | null;
}

export function useRelayStatusRetry(): RelayStatusRetry {
  const foreground = useAppForeground();
  const state = useRef<RetryState>({ foreground, failingSince: null });
  if (state.current.foreground !== foreground) {
    state.current.foreground = foreground;
    state.current.failingSince = null;
  }
  const retry = useRef<RelayStatusRetry>({
    reset: () => {
      state.current.failingSince = null;
    },
    failedTooLong: () => {
      if (!state.current.foreground) return false;
      state.current.failingSince ??= Date.now();
      return Date.now() - state.current.failingSince >= RELAY_STATUS_RETRY_MS;
    },
  });
  return retry.current;
}
