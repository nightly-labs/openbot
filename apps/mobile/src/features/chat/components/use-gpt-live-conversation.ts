import type { CodexLiveVoice } from "@openbot/contracts/ipc";
import {
  isLiveVoiceName,
  type LiveVoiceEvent,
  type LiveVoiceSessionResponse,
  type LiveVoiceStartRequest,
} from "@openbot/contracts/team-protocol/live-voice-v1";
import { matchingSourceKeys } from "@openbot/i18n/source";
import { useEffect, useRef, useState } from "react";
import { type SharedValue, useSharedValue, withTiming } from "react-native-reanimated";
import type { MediaStream, MediaStreamTrack, RTCPeerConnection } from "react-native-webrtc";
import { scheduleOnRN } from "react-native-worklets";
import { showFailureAlert, showWarningAlert } from "@/features/analytics/failure-reports";
import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import { liveVoiceWebRtc } from "@/features/voice/model/live-voice-webrtc";
import { speechNative } from "@/features/voice/model/speech-native";
import { stoppedBeforeSend } from "@/features/workspace/model/connection-waits";
import { subscribeLiveVoiceEvents } from "@/features/workspace/model/live-voice-events";
import { haptics } from "@/shared/lib/haptics";
import { showPermissionSheet } from "@/shared/lib/state-feedback";
import { currentText } from "@/shared/lib/text";
import { gptLiveCaption, gptLiveLevel, gptLiveTurn } from "../model/gpt-live-conversation";
import type { LiveConversationPhase } from "../model/live-conversation";
import { type LiveConversation, PRESENCE_CLOSE, PRESENCE_OPEN, useLiveCallSession } from "./use-live-conversation";

const METER_MS = 160;
const EVENTS_CHANNEL = "oai-events";
const NOT_SENT_START_RETRY_DELAYS_MS = [500, 1_000, 2_000, 4_000, 8_000];

interface GptLiveConversationInput {
  active: boolean;
  enabled: boolean;
  online: boolean;
  focused: boolean;
  foreground: boolean;
  endsOnBack: boolean;
  agentId: string;
  voice: CodexLiveVoice | null;
  startSession: (input: LiveVoiceStartRequest) => Promise<LiveVoiceSessionResponse>;
  stopSession: (sessionId: string) => Promise<void>;
  serverId: string;
  onPhoneVoice: () => void;
}

interface GptLiveState {
  open: boolean;
  phase: LiveConversationPhase;
  muted: boolean;
  caption: string;
  error: string | null;
  exit: "cancel" | null;
  connected: boolean;
}

const CLOSED: GptLiveState = {
  open: false,
  phase: "starting",
  muted: false,
  caption: "",
  error: null,
  exit: null,
  connected: false,
};

export function useGptLiveConversation(input: GptLiveConversationInput): LiveConversation {
  const [state, setState] = useState(CLOSED);
  const inputRef = useRef(input);
  inputRef.current = input;
  const presence = useSharedValue(0);
  const level = useSharedValue(0);
  const [codexMissingServer, setCodexMissingServer] = useState<string | null>(null);
  const [controller] = useState(() =>
    createController({ input: () => inputRef.current, setState, presence, level, codexMissing: setCodexMissingServer }),
  );

  useEffect(() => subscribeLiveVoiceEvents(controller.hostEvent), [controller]);

  useEffect(() => {
    if (!input.focused) setCodexMissingServer(null);
  }, [input.focused]);

  useEffect(() => {
    controller.connection(input.online);
  }, [controller, input.online]);

  const starting = state.phase === "starting";
  useEffect(() => {
    if (state.open && (!input.focused || (!input.foreground && !starting))) controller.end();
  }, [controller, state.open, input.focused, input.foreground, starting]);

  useLiveCallSession(controller, state.open, input.endsOnBack);

  return {
    open: state.open,
    phase: state.phase,
    muted: state.muted,
    caption: state.caption,
    error: state.error,
    exit: state.exit,
    speakerId: null,
    spoke: false,
    available: input.active && liveVoiceWebRtc !== null && codexMissingServer !== input.serverId,
    micOpen: state.connected && state.phase === "listening",
    level,
    presence,
    start: controller.start,
    toggleMute: controller.toggleMute,
    interrupt: controller.interrupt,
    end: controller.end,
  };
}

function createController({
  input,
  setState,
  presence,
  level,
  codexMissing,
}: {
  input: () => GptLiveConversationInput;
  setState: (change: (current: GptLiveState) => GptLiveState) => void;
  presence: SharedValue<number>;
  level: SharedValue<number>;
  codexMissing: (serverId: string) => void;
}) {
  let open = false;
  let exiting = false;
  let phase: LiveConversationPhase = "starting";
  let muted = false;
  let failed = false;
  let heard = "";
  let said = "";
  let generation = 0;
  let sessionId: string | null = null;
  let starting = false;
  const endedEarly = new Map<string, string | null>();
  let peer: RTCPeerConnection | null = null;
  let channel: ReturnType<RTCPeerConnection["createDataChannel"]> | null = null;
  let microphone: MediaStream | null = null;
  let reply: MediaStreamTrack | null = null;
  let meterTimer: ReturnType<typeof setInterval> | null = null;
  let callAudio = false;
  let currentReply: string | null = null;
  let silencedTurn: string | null = null;
  let silenceNextReply = false;
  let startedAt = 0;
  let turns = 0;

  const update = (change: Partial<GptLiveState>) => setState((current) => ({ ...current, ...change }));
  const setPhase = (next: LiveConversationPhase) => {
    phase = next;
    update({ phase: next });
  };
  const showCaption = () => update({ caption: gptLiveCaption(phase === "speaking" ? said : heard) });

  function setReplyAudible(audible: boolean): void {
    if (reply) reply.enabled = audible;
  }

  function routeCall(): void {
    callAudio = true;
    speechNative?.setCallAudio?.(true);
  }

  function startMeter(): void {
    stopMeter();
    meterTimer = setInterval(() => {
      const current = peer;
      if (!current) return;
      const speaking = phase === "speaking";
      if (!speaking && (muted || phase !== "listening")) {
        level.set(withTiming(0, { duration: METER_MS }));
        return;
      }
      current.getStats().then(
        (reports: Map<string, unknown>) => {
          if (peer === current) level.set(withTiming(gptLiveLevel(reports.values(), speaking), { duration: METER_MS }));
        },
        () => undefined,
      );
    }, METER_MS);
  }

  function stopMeter(): void {
    if (meterTimer) clearInterval(meterTimer);
    meterTimer = null;
    level.set(0);
  }

  function release(): void {
    generation += 1;
    stopMeter();
    if (sessionId)
      void input()
        .stopSession(sessionId)
        .catch(() => undefined);
    sessionId = null;
    channel?.close();
    channel = null;
    peer?.close();
    peer = null;
    for (const track of microphone?.getTracks() ?? []) track.stop();
    microphone?.release();
    microphone = null;
    reply = null;
    if (callAudio) speechNative?.setCallAudio?.(false);
    callAudio = false;
    update({ connected: false });
  }

  function fail(message: string): void {
    failed = true;
    release();
    setPhase("listening");
    muted = true;
    update({ muted: true, error: message, caption: "" });
  }

  function failWithAlert(title: string, caption: string, detail: string, error: unknown): void {
    fail(caption);
    if (detail === caption) return;
    showFailureAlert(error, "voice", title, detail);
  }

  function switchToPhoneVoice(): void {
    release();
    open = false;
    exiting = false;
    presence.set(0);
    setState(() => CLOSED);
    codexMissing(input().serverId);
    const text = currentText();
    showWarningAlert(
      "voice",
      text.t("mobile.chat.liveVoice.gptCodexMissingTitle"),
      text.t("mobile.chat.liveVoice.gptCodexMissing"),
      [{ text: text.t("common.continue"), style: "cancel", onPress: () => input().onPhoneVoice() }],
    );
  }

  function failEnded(error: string | null): void {
    const text = currentText();
    const caption = text.t("mobile.chat.liveVoice.gptEnded");
    if (!error) {
      fail(caption);
      return;
    }
    failWithAlert(text.t("mobile.chat.liveVoice.gptEndedTitle"), caption, text.sourceText(error), error);
  }

  function modelEvent(data: unknown): void {
    const turn = gptLiveTurn(data);
    if (!turn || !open || exiting) return;
    if (turn.step === "user-started") {
      silenceNextReply = false;
      if (silencedTurn === null) setReplyAudible(true);
      heard = "";
      setPhase("listening");
      showCaption();
    } else if (turn.step === "user-done") {
      turns += 1;
      if (phase !== "speaking" && !silenceNextReply) setPhase("thinking");
    } else if (turn.step === "request-started") {
      if (phase !== "speaking" && !silenceNextReply) setPhase("thinking");
    } else if (turn.step === "reply-started") {
      currentReply = turn.id;
      routeCall();
      if (silenceNextReply) {
        silenceNextReply = false;
        silencedTurn = turn.id;
        return;
      }
      said = "";
      setPhase("speaking");
      showCaption();
    } else if (turn.step === "reply-done") {
      if (silencedTurn === turn.id) {
        silencedTurn = null;
        setReplyAudible(true);
        return;
      }
      if (phase === "speaking") {
        setPhase("listening");
        showCaption();
      }
    }
  }

  async function startWhenSendable(request: LiveVoiceStartRequest, own: number): Promise<LiveVoiceSessionResponse> {
    for (const delay of NOT_SENT_START_RETRY_DELAYS_MS) {
      try {
        return await input().startSession(request);
      } catch (error) {
        if (!stoppedBeforeSend(error) || !input().foreground) throw error;
        await new Promise((resolve) => setTimeout(resolve, delay));
        if (own !== generation || !input().foreground) throw error;
      }
    }
    return input().startSession(request);
  }

  async function connect(): Promise<void> {
    const webRtc = liveVoiceWebRtc;
    if (!webRtc) return;
    release();
    const own = generation;
    failed = false;
    currentReply = null;
    silencedTurn = null;
    silenceNextReply = false;
    heard = "";
    said = "";
    setPhase("starting");
    update({ error: null, caption: "" });
    speechNative?.stop();
    let stream: MediaStream;
    try {
      stream = await webRtc.mediaDevices.getUserMedia({ audio: true, video: false });
    } catch (error) {
      if (own !== generation) return;
      const denied =
        typeof error === "object" &&
        error !== null &&
        "name" in error &&
        (error.name === "SecurityError" || error.name === "NotAllowedError");
      mobileAnalytics.track("voice_conversation_action", {
        action: "start",
        server_kind: "remote",
        transcription: "cloud",
        result: "failed",
        failure_code: denied ? "permission_denied" : "operation_failed",
      });
      fail(currentText().t(denied ? "mobile.chat.liveVoice.gptMicrophoneOff" : "mobile.chat.liveVoice.gptFailed"));
      if (denied) showPermissionSheet("microphone");
      return;
    }
    if (own !== generation) {
      for (const track of stream.getTracks()) track.stop();
      stream.release();
      return;
    }
    microphone = stream;
    for (const track of stream.getAudioTracks()) track.enabled = !muted;
    try {
      const connection = new webRtc.RTCPeerConnection();
      peer = connection;
      for (const track of stream.getAudioTracks()) connection.addTrack(track, stream);
      connection.addEventListener("track", (event) => {
        if (peer !== connection || event.track?.kind !== "audio") return;
        reply = event.track;
        setReplyAudible(silencedTurn === null);
        routeCall();
      });
      connection.addEventListener("connectionstatechange", () => {
        if (peer !== connection || !open || exiting) return;
        if (connection.connectionState === "connected") routeCall();
        else if (connection.connectionState === "failed") failEnded(null);
      });
      const events = connection.createDataChannel(EVENTS_CHANNEL);
      channel = events;
      events.addEventListener("message", (event) => {
        if (peer === connection) modelEvent(event.data);
      });
      const offer = await connection.createOffer({});
      await connection.setLocalDescription(offer);
      const sdp = connection.localDescription?.sdp ?? offer.sdp;
      if (!sdp) throw new Error("No offer.");
      const { agentId, voice } = input();
      starting = true;
      endedEarly.clear();
      const session = await startWhenSendable(
        { agentId, sdp, ...(isLiveVoiceName(voice) ? { voice } : {}) },
        own,
      ).finally(() => {
        starting = false;
      });
      if (own !== generation) {
        void input()
          .stopSession(session.sessionId)
          .catch(() => undefined);
        return;
      }
      if (endedEarly.has(session.sessionId)) {
        const error = endedEarly.get(session.sessionId) ?? null;
        endedEarly.clear();
        failEnded(error);
        return;
      }
      endedEarly.clear();
      sessionId = session.sessionId;
      await connection.setRemoteDescription({ type: "answer", sdp: session.sdp });
      if (own !== generation) return;
      startMeter();
      routeCall();
      setPhase("listening");
      update({ connected: true });
      mobileAnalytics.track("voice_conversation_action", {
        action: "start",
        server_kind: "remote",
        transcription: "cloud",
        result: "succeeded",
      });
    } catch (error) {
      if (own !== generation) return;
      const missingCodex = isCodexMissing(error);
      mobileAnalytics.track("voice_conversation_action", {
        action: "start",
        server_kind: "remote",
        transcription: "cloud",
        result: "failed",
        failure_code: missingCodex ? "operation_failed" : "connection_failed",
      });
      if (missingCodex) {
        switchToPhoneVoice();
        return;
      }
      const text = currentText();
      const caption = text.t("mobile.chat.liveVoice.gptFailed");
      failWithAlert(text.t("mobile.chat.liveVoice.gptFailedTitle"), caption, text.errorMessage(error, caption), error);
    }
  }

  function closed(): void {
    open = false;
    exiting = false;
    setState(() => CLOSED);
  }

  return {
    hostEvent(serverId: string, event: LiveVoiceEvent): void {
      if (!open || serverId !== input().serverId) return;
      if (event.sessionId !== sessionId) {
        if (event.kind === "ended" && starting) endedEarly.set(event.sessionId, event.error);
        return;
      }
      if (event.kind === "ended") {
        sessionId = null;
        if (!exiting) failEnded(event.error);
        return;
      }
      if (event.role === "user") heard = event.final ? event.text : heard + event.text;
      else said = event.final ? event.text : said + event.text;
      if ((event.role === "user") === (phase !== "speaking")) showCaption();
    },
    connection(online: boolean): void {
      if (!open || exiting) return;
      if (!online && phase !== "offline") {
        release();
        setPhase("offline");
        update({ caption: "", error: currentText().t("mobile.chat.liveVoice.offline") });
      } else if (online && phase === "offline") {
        update({ error: null });
        if (muted) {
          failed = true;
          setPhase("listening");
        } else void connect();
      }
    },
    start(): void {
      const { active, enabled, online } = input();
      if (open || !active || !enabled || !liveVoiceWebRtc) return;
      open = true;
      exiting = false;
      muted = false;
      startedAt = performance.now();
      turns = 0;
      setState(() => ({ ...CLOSED, open: true }));
      void haptics.impact("light");
      presence.set(withTiming(1, PRESENCE_OPEN));
      if (online) void connect();
      else {
        setPhase("offline");
        update({ error: currentText().t("mobile.chat.liveVoice.offline") });
      }
    },
    toggleMute(): void {
      if (!open || exiting || phase === "offline") return;
      muted = !muted;
      for (const track of microphone?.getAudioTracks() ?? []) track.enabled = !muted;
      update({ muted });
      void haptics.selection();
      if (!muted && failed) void connect();
    },
    interrupt(): void {
      if (!open || exiting || (phase !== "thinking" && phase !== "speaking")) return;
      void haptics.impact("light");
      if (phase === "speaking") silencedTurn = currentReply;
      else silenceNextReply = true;
      setReplyAudible(false);
      setPhase("listening");
      showCaption();
    },
    end(): void {
      if (!open || exiting) return;
      exiting = true;
      release();
      update({ exit: "cancel" });
      void haptics.selection();
      mobileAnalytics.track("voice_conversation_action", {
        action: "end",
        server_kind: "remote",
        transcription: "cloud",
        result: "succeeded",
        duration_ms: performance.now() - startedAt,
        turn_count: turns,
      });
      presence.set(
        withTiming(0, PRESENCE_CLOSE, (finished) => {
          if (finished) scheduleOnRN(closed);
        }),
      );
    },
    dispose(): void {
      release();
      open = false;
    },
  };
}

function isCodexMissing(error: unknown): boolean {
  return error instanceof Error && matchingSourceKeys(error.message).includes("error.provider.codexMissing");
}
