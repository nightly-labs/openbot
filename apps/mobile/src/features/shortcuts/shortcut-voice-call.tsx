import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useVoiceDictationAvailable } from "@/features/chat/components/use-voice-dictation";
import { outboxChatKey } from "@/features/chat/model/outbox";
import { voiceCallActivity } from "@/features/live-activity/voice-call-activity";
import { useAgentAccessLevels } from "@/features/servers/model/use-server-roles";
import { liveVoiceWebRtc } from "@/features/voice/model/live-voice-webrtc";
import { replyVoiceReady } from "@/features/voice/model/reply-voice";
import { speechNative } from "@/features/voice/model/speech-native";
import { useSupertonicModel } from "@/features/voice/model/supertonic-model";
import {
  beginVoiceCall,
  closeVoiceCall,
  useGptLiveMissing,
  useVoiceCall,
  type VoiceCallMode,
  voiceCallRunsInBackground,
} from "@/features/voice/model/voice-call";
import { useVoiceSettings } from "@/features/voice/model/voice-settings";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { showsOnline } from "@/features/workspace/model/server-status";
import { type ShortcutVoiceCallRequest, useShortcutVoiceCall } from "./model/shortcut-voice-request";
import {
  logShortcutVoice,
  releaseShortcutMicrophoneHold,
  type ShortcutVoiceAnswer,
  type ShortcutVoiceRequest,
  setShortcutVoiceHandler,
} from "./shortcuts-native";

const START_LIMIT_MS = 20_000;
const BACKGROUND_READY_LIMIT_MS = 5_000;
const LAUNCH_READY_LIMIT_MS = 30_000;
const BACKGROUND_LISTEN_LIMIT_MS = 7_000;

type VoiceTarget = { kind: "agent"; serverId: string; id: string };

let sequence = 0;

function placeRequest(
  agentId: string,
  serverId: string,
  background: boolean,
  readyLimitMs: number,
): Promise<ShortcutVoiceAnswer> {
  sequence += 1;
  const previous = useShortcutVoiceCall.getState().request;
  return new Promise((resolve) => {
    let answered = false;
    const answer = (value: ShortcutVoiceAnswer) => {
      if (answered) return;
      answered = true;
      logShortcutVoice(`Shortcut voice answer: ${value}`, value === "started" ? "info" : "warn");
      resolve(value);
    };
    logShortcutVoice(`Shortcut voice request: ${background ? "background" : "foreground"}`);
    useShortcutVoiceCall.setState({ request: { agentId, serverId, sequence, background, readyLimitMs, answer } });
    previous?.answer("declined");
  });
}

function startFromIntent({ agentId, serverId }: ShortcutVoiceRequest): Promise<ShortcutVoiceAnswer> {
  const background = AppState.currentState !== "active";
  if (background && !voiceCallRunsInBackground) return Promise.resolve("declined");
  return placeRequest(agentId, serverId, background, BACKGROUND_READY_LIMIT_MS);
}

export function startShortcutVoiceCall(agentId: string, serverId: string): void {
  const background = AppState.currentState !== "active" && voiceCallRunsInBackground;
  const placed = placeRequest(agentId, serverId, background, LAUNCH_READY_LIMIT_MS);
  const own = sequence;
  void placed.then((answer) => {
    if (answer === "started" || sequence !== own) return;
    releaseShortcutMicrophoneHold();
    voiceCallActivity()?.endAll();
  });
}

function finishRequest(request: ShortcutVoiceCallRequest): void {
  if (useShortcutVoiceCall.getState().request?.sequence === request.sequence)
    useShortcutVoiceCall.setState({ request: null });
}

export function ShortcutVoiceCallStarter({ openChat }: { openChat: (agentId: string, serverId: string) => void }) {
  const request = useShortcutVoiceCall((state) => state.request);
  useEffect(() => setShortcutVoiceHandler(startFromIntent), []);
  if (!request) return null;
  return request.background ? (
    <BackgroundVoiceCall key={request.sequence} request={request} />
  ) : (
    <PendingVoiceCall key={request.sequence} request={request} openChat={openChat} />
  );
}

function callRunsWith(target: VoiceTarget): boolean {
  const { request, live } = useVoiceCall.getState();
  return request?.key === outboxChatKey(target) && live?.open === true && !live.exit;
}

function whenCallListens(callId: string): Promise<boolean> {
  return new Promise((resolve) => {
    const settle = (listening: boolean) => {
      clearTimeout(timer);
      unsubscribe();
      resolve(listening);
    };
    const check = () => {
      const { request, live, display } = useVoiceCall.getState();
      if (request?.id !== callId || live?.exit || (live?.open && live.muted)) settle(false);
      else if (live?.open && live.micOpen && display) settle(true);
    };
    const timer = setTimeout(() => settle(false), BACKGROUND_LISTEN_LIMIT_MS);
    const unsubscribe = useVoiceCall.subscribe(check);
    check();
  });
}

function endCall(callId: string): void {
  const { request, live } = useVoiceCall.getState();
  if (request?.id !== callId) return;
  if (live?.open && !live.exit) live.end();
  else closeVoiceCall(callId);
}

function useAgentAccess(serverId: string, agentId: string) {
  const access = useAgentAccessLevels(serverId);
  const level = access.level(agentId);
  return { known: !access.limited || level !== null, viewOnly: level === "view" };
}

function useVoiceChoice(serverId: string) {
  const serverLiveVoice = useMobileWorkspaceSelector((current) => current.canUseLiveVoice(serverId));
  const gptLiveChosen = useVoiceSettings((state) => state.gptLive);
  const gptLiveMissing = useGptLiveMissing(serverId);
  const dictationAvailable = useVoiceDictationAvailable();
  const settingsReady = useVoiceSettings((state) => state.ready);
  const replyModelKnown = useSupertonicModel((state) => state.phase !== "unknown");
  return {
    ready: settingsReady && replyModelKnown,
    gptLive: gptLiveChosen && serverLiveVoice && liveVoiceWebRtc !== null && !gptLiveMissing,
    phoneVoice: Boolean(speechNative) && dictationAvailable,
  };
}

function BackgroundVoiceCall({ request }: { request: ShortcutVoiceCallRequest }) {
  const { agentId, serverId } = request;
  const agentLoaded = useMobileWorkspaceSelector((current) =>
    current.agents.some((agent) => agent.id === agentId && agent.serverId === serverId),
  );
  const { known: accessKnown, viewOnly } = useAgentAccess(serverId, agentId);
  const { ready: voiceReady, phoneVoice } = useVoiceChoice(serverId);
  const ready = agentLoaded && accessKnown && voiceReady;
  const decided = useRef(false);

  useEffect(() => {
    logShortcutVoice(
      `Shortcut voice state: agent ${agentLoaded}, voice ${voiceReady}, phone voice ${phoneVoice}, view only ${viewOnly}`,
    );
  }, [agentLoaded, voiceReady, phoneVoice, viewOnly]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (decided.current) return;
      decided.current = true;
      finishRequest(request);
      request.answer("not-ready");
    }, request.readyLimitMs);
    return () => clearTimeout(timer);
  }, [request]);

  useEffect(() => {
    if (decided.current) return;
    const target: VoiceTarget = { kind: "agent", serverId: request.serverId, id: request.agentId };
    const running = callRunsWith(target);
    if (!running && !ready) return;
    decided.current = true;
    finishRequest(request);
    if (running) {
      request.answer("started");
      return;
    }
    if (viewOnly) {
      request.answer("view-only");
      return;
    }
    if (!phoneVoice || !replyVoiceReady()) {
      request.answer("no-voice");
      return;
    }
    beginVoiceCall(target, "phone");
    const callId = useVoiceCall.getState().request?.id;
    if (!callId) {
      request.answer("declined");
      return;
    }
    void whenCallListens(callId).then((listening) => {
      if (!listening) endCall(callId);
      request.answer(listening ? "started" : "not-listening");
    });
  }, [request, ready, viewOnly, phoneVoice]);

  return null;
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
  const { known: accessKnown, viewOnly } = useAgentAccess(serverId, agentId);
  const { ready: voiceReady, gptLive, phoneVoice } = useVoiceChoice(serverId);
  const ready = agentLoaded && online && accessKnown && voiceReady;

  useEffect(() => {
    request.answer("started");
    const timer = setTimeout(() => {
      finishRequest(request);
      releaseShortcutMicrophoneHold();
      openChatRef.current(request.agentId, request.serverId);
    }, START_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [request]);

  useEffect(() => {
    if (!ready) return;
    finishRequest(request);
    const target: VoiceTarget = { kind: "agent", serverId, id: agentId };
    const mode: VoiceCallMode | null =
      viewOnly || callRunsWith(target) ? null : gptLive ? "gpt" : phoneVoice && replyVoiceReady() ? "phone" : null;
    if (mode !== "phone") releaseShortcutMicrophoneHold();
    if (viewOnly) {
      openChatRef.current(agentId, serverId);
      return;
    }
    if (callRunsWith(target)) return;
    if (mode) beginVoiceCall(target, mode);
    else router.push("/settings/voice");
  }, [ready, request, agentId, serverId, viewOnly, gptLive, phoneVoice]);

  return null;
}
