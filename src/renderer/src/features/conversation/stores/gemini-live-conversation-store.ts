import type { GeminiLiveEvent, GeminiLiveLine, OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { toast } from "@openbot/ui";
import type { VoicePhase, VoiceTalkMode } from "@openbot/ui/features/conversation/VoicePill";
import { currentText } from "@openbot/ui/text";
import { Option, Schema } from "effect";
import { createStore, onCleanup } from "solid-js";
import { SPEECH_LEVEL_COUNT } from "../../speech/speech-playback";
import { voiceCaptureError } from "../voice-status";

const GEMINI_LIVE_URL =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
const INPUT_RATE = 16_000;
const OUTPUT_RATE = 24_000;
const CAPTURE_FRAMES = 4_096;
const LEVEL_INTERVAL_MS = 80;
const LEVEL_FLOOR_DB = -60;
const LEVEL_RANGE_DB = 50;
const ASK_TOOL = "ask_agent";
const HEARD_LIMIT = 40;
const HEARD_LINE_LIMIT = 4_000;
const REQUEST_LIMIT = 20_000;
const RECONNECT_LIMIT = 3;
const TRANSCRIPT_QUIET_MS = 700;
const TRANSCRIPT_WAIT_MS = 2_000;
const REFUSED_CLOSE_CODES: ReadonlySet<number> = new Set([1007, 1008]);

export type GeminiLivePort = Pick<
  OpenBotDesktopApi["voice"],
  "startGeminiLive" | "askGeminiLive" | "stopGeminiLive" | "onGeminiLiveEvent"
>;

function geminiLivePort(): GeminiLivePort {
  return window.openbot.voice;
}

type LiveStep = "starting" | "listening" | "thinking" | "speaking";

interface SettlingAsk {
  readonly callId: string;
  readonly request: string;
  readonly calledAt: number;
  timer: ReturnType<typeof setTimeout> | undefined;
}

interface LiveState {
  step: LiveStep;
  muted: boolean;
  talking: boolean;
  error: string | null;
  levels: number[];
}

function quietLevels(): number[] {
  return new Array(SPEECH_LEVEL_COUNT).fill(0);
}

function loudness(analyser: AnalyserNode, samples: Float32Array<ArrayBuffer>): number {
  analyser.getFloatTimeDomainData(samples);
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  const rms = Math.sqrt(sum / samples.length);
  const db = rms > 0 ? 20 * Math.log10(rms) : Number.NEGATIVE_INFINITY;
  return Math.min(1, Math.max(0, (db - LEVEL_FLOOR_DB) / LEVEL_RANGE_DB));
}

function downsampled(input: Float32Array, rate: number): Int16Array<ArrayBuffer> {
  const ratio = rate / INPUT_RATE;
  const output = new Int16Array(Math.floor(input.length / ratio));
  for (let index = 0; index < output.length; index += 1) {
    const start = Math.floor(index * ratio);
    const end = Math.min(input.length, Math.floor((index + 1) * ratio));
    let sum = 0;
    for (let at = start; at < end; at += 1) sum += input[at] ?? 0;
    const sample = end > start ? sum / (end - start) : (input[start] ?? 0);
    output[index] = Math.round(Math.max(-1, Math.min(1, sample)) * 0x7fff);
  }
  return output;
}

function base64(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
}

function pcmSamples(data: string): Float32Array<ArrayBuffer> {
  const binary = atob(data);
  const samples = new Float32Array(Math.floor(binary.length / 2));
  for (let index = 0; index < samples.length; index += 1) {
    const value = binary.charCodeAt(index * 2) | (binary.charCodeAt(index * 2 + 1) << 8);
    samples[index] = (value >= 0x8000 ? value - 0x10000 : value) / 0x8000;
  }
  return samples;
}

const Transcription = Schema.Struct({ text: Schema.optionalKey(Schema.String) });
const ServerContent = Schema.Struct({
  modelTurn: Schema.optionalKey(
    Schema.Struct({
      parts: Schema.optionalKey(
        Schema.Array(
          Schema.Struct({ inlineData: Schema.optionalKey(Schema.Struct({ data: Schema.optionalKey(Schema.String) })) }),
        ),
      ),
    }),
  ),
  inputTranscription: Schema.optionalKey(Transcription),
  outputTranscription: Schema.optionalKey(Transcription),
  interrupted: Schema.optionalKey(Schema.Boolean),
  turnComplete: Schema.optionalKey(Schema.Boolean),
});
const FunctionCall = Schema.Struct({
  id: Schema.optionalKey(Schema.String),
  name: Schema.optionalKey(Schema.String),
  args: Schema.optionalKey(Schema.Struct({ request: Schema.optionalKey(Schema.Unknown) })),
});
const ServerMessage = Schema.Struct({
  setupComplete: Schema.optionalKey(Schema.Unknown),
  sessionResumptionUpdate: Schema.optionalKey(
    Schema.Struct({
      newHandle: Schema.optionalKey(Schema.NullOr(Schema.String)),
      resumable: Schema.optionalKey(Schema.Boolean),
    }),
  ),
  toolCall: Schema.optionalKey(Schema.Struct({ functionCalls: Schema.optionalKey(Schema.Array(FunctionCall)) })),
  serverContent: Schema.optionalKey(ServerContent),
});
const decodeServerMessage = Schema.decodeUnknownOption(Schema.fromJsonString(ServerMessage));

type GeminiServerContent = typeof ServerContent.Type;
type GeminiFunctionCall = typeof FunctionCall.Type;

function withResumption(setup: string, handle: string | null): string {
  if (!handle) return setup;
  return JSON.stringify(
    JSON.parse(setup, (key: string, value: unknown) => (key === "sessionResumption" ? { handle } : value)),
  );
}

export function createGeminiLiveConversation(deps: { agentId: string; serverId: string; port?: GeminiLivePort }) {
  const port = deps.port ?? geminiLivePort();
  const [state, setState] = createStore<LiveState>({
    step: "starting",
    muted: false,
    talking: false,
    error: null,
    levels: quietLevels(),
  });
  let disposed = false;
  let failed = false;
  let starting = false;
  let sessionId: string | null = null;
  let token = "";
  let setup = "";
  let resumeHandle: string | null = null;
  let reconnects = 0;
  let socket: WebSocket | null = null;
  let ready = false;
  const endedEarly = new Map<string, string | null>();
  let microphone: MediaStream | undefined;
  let context: AudioContext | undefined;
  let capture: ScriptProcessorNode | undefined;
  let captureSource: MediaStreamAudioSourceNode | undefined;
  let captureSink: GainNode | undefined;
  let output: GainNode | undefined;
  let microphoneMeter: AnalyserNode | undefined;
  let replyMeter: AnalyserNode | undefined;
  let meterTimer: ReturnType<typeof setInterval> | undefined;
  const playing = new Set<AudioBufferSourceNode>();
  let playAt = 0;
  let turnDone = true;
  let silenced = false;
  const asking = new Set<string>();
  const heldResponses: unknown[] = [];
  let heard: GeminiLiveLine[] = [];
  let userLine = "";
  let assistantLine = "";
  let heardAt = 0;
  let settling: SettlingAsk | null = null;
  let step: LiveStep = "starting";
  let muted = false;
  let pushToTalk = false;
  let talking = false;

  function setStep(next: LiveStep): void {
    step = next;
    setState((draft) => {
      draft.step = next;
    });
  }

  function settledStep(): LiveStep {
    return asking.size > 0 ? "thinking" : "listening";
  }

  const endedToastId = `gemini-live-ended-${deps.serverId}-${deps.agentId}`;

  function fail(message: string | null): void {
    failed = true;
    release();
    setStep("listening");
    muted = true;
    setState((draft) => {
      draft.muted = true;
      draft.error = message;
      draft.levels = quietLevels();
    });
  }

  function failEnded(error: string | null): void {
    const { t, errorMessage } = currentText();
    fail(null);
    toast.error(
      error ? errorMessage(new Error(error), t("error.voice.live.disconnected")) : t("error.voice.live.disconnected"),
      { id: endedToastId },
    );
  }

  const stopEvents = port.onGeminiLiveEvent((event: GeminiLiveEvent) => {
    if (disposed) return;
    if (event.sessionId !== sessionId) {
      if (event.type === "ended" && starting) endedEarly.set(event.sessionId, event.error);
      return;
    }
    if (event.type === "ended") {
      sessionId = null;
      failEnded(event.error);
      return;
    }
    if (!asking.delete(event.callId)) return;
    respond({ id: event.callId, name: ASK_TOOL, response: { result: event.text, scheduling: "WHEN_IDLE" } });
    if (asking.size === 0 && step === "thinking") setStep("listening");
  });

  function send(message: unknown): void {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }

  function respond(response: unknown): void {
    if (ready && socket?.readyState === WebSocket.OPEN) send({ toolResponse: { functionResponses: [response] } });
    else heldResponses.push(response);
  }

  function sendHeldResponses(): void {
    const responses = heldResponses.splice(0);
    if (responses.length > 0) send({ toolResponse: { functionResponses: responses } });
  }

  function flushLines(): void {
    for (const [role, line] of [
      ["user", userLine],
      ["assistant", assistantLine],
    ] as const) {
      const trimmed = line.trim();
      if (trimmed) heard.push({ role, text: trimmed.slice(0, HEARD_LINE_LIMIT) });
    }
    userLine = "";
    assistantLine = "";
    if (heard.length > HEARD_LIMIT) heard = heard.slice(-HEARD_LIMIT);
  }

  function settleTranscript(pending: SettlingAsk): void {
    clearTimeout(pending.timer);
    const quietFrom = Math.max(heardAt, pending.calledAt);
    const sendAt = Math.min(quietFrom + TRANSCRIPT_QUIET_MS, pending.calledAt + TRANSCRIPT_WAIT_MS);
    const wait = sendAt - performance.now();
    if (wait <= 0) {
      sendSettled();
      return;
    }
    pending.timer = setTimeout(sendSettled, wait);
  }

  function sendSettled(): void {
    const pending = settling;
    if (!pending) return;
    clearTimeout(pending.timer);
    settling = null;
    ask(pending.callId, pending.request);
  }

  function dropSettling(): void {
    clearTimeout(settling?.timer);
    settling = null;
  }

  function hold(callId: string, request: string): void {
    sendSettled();
    asking.add(callId);
    if (step !== "speaking") setStep("thinking");
    settling = { callId, request, calledAt: performance.now(), timer: undefined };
    settleTranscript(settling);
  }

  function ask(callId: string, request: string): void {
    if (!asking.has(callId)) return;
    flushLines();
    const lines = heard;
    heard = [];
    const current = sessionId;
    if (!current) return;
    port
      .askGeminiLive({ sessionId: current, callId, request: request.slice(0, REQUEST_LIMIT), heard: lines })
      .catch((error: unknown) => {
        if (!asking.delete(callId)) return;
        const { t, errorMessage } = currentText();
        respond({
          id: callId,
          name: ASK_TOOL,
          response: { error: errorMessage(error, t("error.voice.live.disconnected")) },
        });
      });
  }

  function onToolCall(calls: readonly GeminiFunctionCall[]): void {
    for (const call of calls) {
      if (!call.id) continue;
      const request = call.args?.request;
      if (call.name !== ASK_TOOL || typeof request !== "string") {
        respond({ id: call.id, name: call.name ?? ASK_TOOL, response: { error: "Only ask_agent is available." } });
        continue;
      }
      hold(call.id, request);
    }
  }

  function play(data: string): void {
    if (!context || !output) return;
    const samples = pcmSamples(data);
    if (samples.length === 0) return;
    const buffer = context.createBuffer(1, samples.length, OUTPUT_RATE);
    buffer.copyToChannel(samples, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(output);
    const at = Math.max(context.currentTime, playAt);
    source.start(at);
    playAt = at + buffer.duration;
    playing.add(source);
    source.onended = () => {
      playing.delete(source);
      if (playing.size === 0 && turnDone && step === "speaking") setStep(settledStep());
    };
    if (step !== "speaking") setStep("speaking");
  }

  function stopPlayback(): void {
    for (const source of playing) {
      source.onended = null;
      try {
        source.stop();
      } catch {}
    }
    playing.clear();
    playAt = 0;
  }

  function onContent(content: GeminiServerContent): void {
    if (content.interrupted === true) {
      sendSettled();
      stopPlayback();
      silenced = false;
      if (step === "speaking") setStep(settledStep());
    }
    const heardText = content.inputTranscription?.text;
    if (heardText) {
      if (assistantLine.trim()) flushLines();
      userLine += heardText;
      heardAt = performance.now();
      if (settling) settleTranscript(settling);
    }
    const spoken = content.outputTranscription?.text;
    if (spoken && !silenced) assistantLine += spoken;
    for (const part of content.modelTurn?.parts ?? []) {
      const audio = part.inlineData?.data;
      if (audio && !silenced) {
        turnDone = false;
        play(audio);
      }
    }
    if (content.turnComplete === true) {
      sendSettled();
      flushLines();
      silenced = false;
      turnDone = true;
      if (playing.size === 0 && step === "speaking") setStep(settledStep());
    }
  }

  function onMessage(data: unknown): void {
    const raw = typeof data === "string" ? data : data instanceof ArrayBuffer ? new TextDecoder().decode(data) : null;
    if (raw === null) return;
    const decoded = decodeServerMessage(raw);
    if (Option.isNone(decoded)) return;
    const message = decoded.value;
    if (message.setupComplete !== undefined) {
      ready = true;
      reconnects = 0;
      startCapture();
      sendHeldResponses();
      if (step === "starting") setStep("listening");
    }
    const update = message.sessionResumptionUpdate;
    if (update?.newHandle && update.resumable !== false) resumeHandle = update.newHandle;
    if (message.toolCall?.functionCalls) onToolCall(message.toolCall.functionCalls);
    if (message.serverContent) onContent(message.serverContent);
  }

  function connect(): void {
    const next = new WebSocket(`${GEMINI_LIVE_URL}?access_token=${encodeURIComponent(token)}`);
    next.binaryType = "arraybuffer";
    socket = next;
    ready = false;
    next.addEventListener("open", () => {
      try {
        next.send(withResumption(setup, resumeHandle));
      } catch {
        next.close();
      }
    });
    next.addEventListener("message", (event) => {
      if (socket === next) onMessage(event.data);
    });
    next.addEventListener("close", (event) => {
      if (socket !== next) return;
      socket = null;
      ready = false;
      if (disposed || failed) return;
      if (resumeHandle && reconnects < RECONNECT_LIMIT && !REFUSED_CLOSE_CODES.has(event.code)) {
        reconnects += 1;
        connect();
        return;
      }
      const { t } = currentText();
      failEnded(
        event.reason
          ? t("error.voice.live.failed", { reason: event.reason })
          : t("error.voice.geminiLive.connectionLost"),
      );
    });
  }

  function startCapture(): void {
    if (capture || !context || !microphone) return;
    const audio = context;
    captureSource = audio.createMediaStreamSource(microphone);
    capture = audio.createScriptProcessor(CAPTURE_FRAMES, 1, 1);
    captureSink = audio.createGain();
    captureSink.gain.value = 0;
    capture.addEventListener("audioprocess", (event) => {
      if (muted || !ready) return;
      const pcm = downsampled(event.inputBuffer.getChannelData(0), audio.sampleRate);
      send({
        realtimeInput: {
          audio: { data: base64(new Uint8Array(pcm.buffer)), mimeType: `audio/pcm;rate=${INPUT_RATE}` },
        },
      });
    });
    captureSource.connect(capture);
    capture.connect(captureSink);
    captureSink.connect(audio.destination);
  }

  function startMeter(): void {
    const samples = new Float32Array(512);
    meterTimer = setInterval(() => {
      const analyser = step === "speaking" ? replyMeter : microphoneMeter;
      const level = analyser && !(step !== "speaking" && muted) ? loudness(analyser, samples) : 0;
      setState((draft) => {
        draft.levels = [...draft.levels.slice(1), level];
      });
    }, LEVEL_INTERVAL_MS);
  }

  async function start(): Promise<void> {
    failed = false;
    silenced = false;
    turnDone = true;
    resumeHandle = null;
    reconnects = 0;
    heard = [];
    userLine = "";
    assistantLine = "";
    heardAt = 0;
    dropSettling();
    asking.clear();
    try {
      microphone = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
    } catch (error) {
      if (!disposed) fail(voiceCaptureError(error));
      return;
    }
    if (disposed) {
      release();
      return;
    }
    for (const track of microphone.getAudioTracks()) track.enabled = !muted;
    try {
      context = new AudioContext();
      microphoneMeter = context.createAnalyser();
      microphoneMeter.fftSize = 512;
      context.createMediaStreamSource(microphone).connect(microphoneMeter);
      output = context.createGain();
      replyMeter = context.createAnalyser();
      replyMeter.fftSize = 512;
      output.connect(replyMeter);
      output.connect(context.destination);
      starting = true;
      endedEarly.clear();
      const session = await port.startGeminiLive({ agentId: deps.agentId }, deps.serverId).finally(() => {
        starting = false;
      });
      if (disposed) {
        void port.stopGeminiLive({ sessionId: session.sessionId }).catch(() => undefined);
        return;
      }
      if (endedEarly.has(session.sessionId)) {
        failEnded(endedEarly.get(session.sessionId) ?? null);
        endedEarly.clear();
        return;
      }
      endedEarly.clear();
      sessionId = session.sessionId;
      token = session.token;
      setup = session.setup;
      connect();
      startMeter();
    } catch (error) {
      if (disposed) return;
      const { t, errorMessage } = currentText();
      fail(errorMessage(error, t("conversation.voice.error")));
    }
  }

  function release(): void {
    if (meterTimer) clearInterval(meterTimer);
    meterTimer = undefined;
    if (sessionId) void port.stopGeminiLive({ sessionId }).catch(() => undefined);
    sessionId = null;
    const closing = socket;
    socket = null;
    ready = false;
    closing?.close();
    stopPlayback();
    capture?.disconnect();
    captureSource?.disconnect();
    captureSink?.disconnect();
    capture = undefined;
    captureSource = undefined;
    captureSink = undefined;
    for (const track of microphone?.getTracks() ?? []) track.stop();
    microphone = undefined;
    microphoneMeter = undefined;
    replyMeter = undefined;
    output = undefined;
    void context?.close().catch(() => undefined);
    context = undefined;
    dropSettling();
    asking.clear();
    heldResponses.length = 0;
  }

  function applyMute(next: boolean): void {
    muted = next;
    for (const track of microphone?.getAudioTracks() ?? []) track.enabled = !muted;
    setState((draft) => {
      draft.muted = muted;
    });
    if (muted && ready) send({ realtimeInput: { audioStreamEnd: true } });
    if (!muted && failed && !disposed) {
      failed = false;
      toast.dismiss(endedToastId);
      setState((draft) => {
        draft.error = null;
      });
      setStep("starting");
      void start();
    }
  }

  function toggleMute(): void {
    applyMute(!muted);
  }

  function setTalking(next: boolean): void {
    talking = next;
    setState((draft) => {
      draft.talking = next;
    });
  }

  function setTalkMode(mode: VoiceTalkMode): void {
    const push = mode === "push";
    if (push === pushToTalk) return;
    pushToTalk = push;
    setTalking(false);
    if (push !== muted) applyMute(push);
  }

  function startTalking(): void {
    if (!pushToTalk || talking) return;
    setTalking(true);
    interrupt();
    if (muted) applyMute(false);
  }

  function stopTalking(): void {
    if (!pushToTalk || !talking) return;
    setTalking(false);
    if (!muted) applyMute(true);
  }

  function cancelTalking(): void {
    stopTalking();
  }

  function interrupt(): void {
    if (step !== "speaking") return;
    stopPlayback();
    silenced = !turnDone;
    assistantLine = "";
    setStep(settledStep());
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    toast.dismiss(endedToastId);
    stopEvents();
    release();
  }
  onCleanup(dispose);

  void start();

  const phase = (): VoicePhase => state.step;
  return {
    phase,
    muted: () => state.muted,
    talking: () => state.talking,
    error: () => state.error,
    downloadProgress: () => null,
    levels: () => state.levels,
    toggleMute,
    setTalkMode,
    startTalking,
    stopTalking,
    cancelTalking,
    interrupt,
  };
}
