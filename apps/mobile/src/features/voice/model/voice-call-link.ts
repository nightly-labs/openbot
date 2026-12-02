import { router } from "expo-router";
import { whenUnlocked } from "@/features/app-lock/model/app-lock";
import { useVoiceCall } from "./voice-call";

export const VOICE_CALL_LINK = "openbot://voice-call";

export function isVoiceCallLink(path: string): boolean {
  try {
    const url = new URL(path);
    return url.protocol === "openbot:" && url.host === "voice-call";
  } catch {
    return false;
  }
}

export function voiceCallRoute(initial: boolean): "/" | null {
  if (initial) return "/";
  setTimeout(openVoiceCallChat, 0);
  return null;
}

export function openVoiceCallChat(): void {
  const { request, shown } = useVoiceCall.getState();
  if (!request || shown.includes(request.key)) return;
  const { kind, id, serverId } = request.target;
  whenUnlocked(() => {
    if (useVoiceCall.getState().request?.id !== request.id) return;
    if (kind === "agent") router.push({ pathname: "/chat/[agentId]", params: { agentId: id, serverId } });
    else router.push({ pathname: "/channel/[channelId]", params: { channelId: id, serverId } });
  });
}
