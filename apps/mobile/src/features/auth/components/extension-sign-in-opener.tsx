import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { whenUnlocked } from "@/features/app-lock/model/app-lock";
import { useExtensionSignInRequests, useExtensionSignInSheet } from "@/features/auth/model/extension-sign-in";

export function ExtensionSignInOpener() {
  const { data } = useExtensionSignInRequests();
  const openRequestId = useExtensionSignInSheet((state) => state.requestId);
  const shown = useRef(new Set<string>());

  useEffect(() => {
    if (!data || openRequestId !== null) return;
    const now = Date.now();
    const next = data.requests.find((request) => request.expiresAt > now && !shown.current.has(request.id));
    if (!next) return;
    shown.current.add(next.id);
    whenUnlocked(() => {
      useExtensionSignInSheet.setState({ requestId: next.id });
      router.push({ pathname: "/extension-sign-in", params: { requestId: next.id } });
    });
  }, [data, openRequestId]);

  return null;
}
