import * as SecureStore from "expo-secure-store";
import { useEffect } from "react";
import { create } from "zustand";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { useCheckedMobileFeature } from "@/shared/lib/mobile-features";

const SAVED_KEY = "openbot.mobile.team-transport-web-view.v1";

function readSaved(): boolean {
  try {
    return SecureStore.getItem(SAVED_KEY) === "1";
  } catch {
    return false;
  }
}

function save(webView: boolean): void {
  try {
    SecureStore.setItem(SAVED_KEY, webView ? "1" : "0");
  } catch {}
}

const savedAtStart = readSaved();

const useTeamTransportMode = create<{ webView: boolean; nativeFailed: ReadonlySet<string> }>(() => ({
  webView: savedAtStart,
  nativeFailed: new Set(),
}));

export function nativeTransportFailed(hostId: string): void {
  const { nativeFailed } = useTeamTransportMode.getState();
  if (nativeFailed.has(hostId)) return;
  useTeamTransportMode.setState({ nativeFailed: new Set([...nativeFailed, hostId]) });
}

export function useWebViewTeamTransport(hostId: string): boolean {
  const apiUrl = useMobileSession().session?.apiUrl ?? "";
  const checked = useCheckedMobileFeature(apiUrl, "webViewTeamTransport");
  useEffect(() => {
    if (checked === null) return;
    save(checked);
    if (checked) useTeamTransportMode.setState({ webView: true });
  }, [checked]);
  return useTeamTransportMode((state) => state.webView || state.nativeFailed.has(hostId));
}
