import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { create } from "zustand";
import { useVoiceDictationAvailable } from "@/features/chat/components/use-voice-dictation";
import { outboxChatKey } from "@/features/chat/model/outbox";
import { useAgentViewOnly } from "@/features/servers/model/use-server-roles";
import { liveVoiceWebRtc } from "@/features/voice/model/live-voice-webrtc";
import { replyVoiceReady } from "@/features/voice/model/reply-voice";
import { speechNative } from "@/features/voice/model/speech-native";
import { useSupertonicModel } from "@/features/voice/model/supertonic-model";
import { beginVoiceCall, useGptLiveMissing, useVoiceCall, type VoiceCallMode } from "@/features/voice/model/voice-call";
import { useVoiceSettings } from "@/features/voice/model/voice-settings";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { showsOnline } from "@/features/workspace/model/server-status";

const START_LIMIT_MS = 20_000;

interface ShortcutVoiceCallRequest {
  agentId: string;
  serverId: string;
  sequence: number;
}

const useShortcutVoiceCall = create<{ request: ShortcutVoiceCallRequest | null }>(() => ({ request: null }));

let sequence = 0;

export function requestShortcutVoiceCall(agentId: string, serverId: string): void {
  sequence += 1;
  useShortcutVoiceCall.setState({ request: { agentId, serverId, sequence } });
}

function finishRequest(request: ShortcutVoiceCallRequest): void {
  if (useShortcutVoiceCall.getState().request?.sequence === request.sequence)
    useShortcutVoiceCall.setState({ request: null });
}

export function ShortcutVoiceCallStarter({ openChat }: { openChat: (agentId: string, serverId: string) => void }) {
  const request = useShortcutVoiceCall((state) => state.request);
  return request ? <PendingVoiceCall key={request.sequence} request={request} openChat={openChat} /> : null;
}

function callRunsWith(target: { kind: "agent"; serverId: string; id: string }): boolean {
  const { request, live } = useVoiceCall.getState();
  return request?.key === outboxChatKey(target) && live?.open === true && !live.exit;
}

function PendingVoiceCall({
  request,
  openChat,
}: {
  request: ShortcutVoiceCallRequest;
  openChat: (agentId: string, serverId: string) => void;
}) {
  const { agentId, serverId } = request;
  const openChatRef = useRef(openChat);
  openChatRef.current = openChat;
  const agentLoaded = useMobileWorkspaceSelector((current) =>
    current.agents.some((agent) => agent.id === agentId && agent.serverId === serverId),
  );
  const online = useMobileWorkspaceSelector((current) =>
    showsOnline(current.servers.find((server) => server.id === serverId)),
  );
  const serverLiveVoice = useMobileWorkspaceSelector((current) => current.canUseLiveVoice(serverId));
  const viewOnly = useAgentViewOnly(serverId, agentId);
  const settingsReady = useVoiceSettings((state) => state.ready);
  const gptLiveChosen = useVoiceSettings((state) => state.gptLive);
  const gptLiveMissing = useGptLiveMissing(serverId);
  const replyModelKnown = useSupertonicModel((state) => state.phase !== "unknown");
  const dictationAvailable = useVoiceDictationAvailable();
  const ready = agentLoaded && online && settingsReady && replyModelKnown;

  useEffect(() => {
    const timer = setTimeout(() => {
      finishRequest(request);
      openChatRef.current(request.agentId, request.serverId);
    }, START_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [request]);

  useEffect(() => {
    if (!ready) return;
    finishRequest(request);
    const target = { kind: "agent", serverId, id: agentId } as const;
    if (viewOnly) {
      openChatRef.current(agentId, serverId);
      return;
    }
    if (callRunsWith(target)) return;
    const gptLive = gptLiveChosen && serverLiveVoice && liveVoiceWebRtc !== null && !gptLiveMissing;
    const mode: VoiceCallMode | null = gptLive
      ? "gpt"
      : speechNative && dictationAvailable && replyVoiceReady()
        ? "phone"
        : null;
    if (mode) beginVoiceCall(target, mode);
    else router.push("/settings/voice");
  }, [ready, request, agentId, serverId, viewOnly, gptLiveChosen, serverLiveVoice, gptLiveMissing, dictationAvailable]);

  return null;
}
