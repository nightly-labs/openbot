import { sourceText } from "@openbot/i18n/source";
import { base64ToBytes } from "@openbot/team-client/base64";
import { referenceFrom } from "@openbot/user-errors";
import { CodedError } from "expo";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSharedValue, withTiming } from "react-native-reanimated";
import { reportMobileNotification, showFailureAlert } from "@/features/analytics/failure-reports";
import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import { AUTOMATIC_DICTATION_LANGUAGE, useDictationLanguage } from "@/features/settings/model/dictation-language";
import { ElevenLabsError, scribeToken } from "@/features/voice/model/elevenlabs";
import { GroqError, transcribeWithGroq } from "@/features/voice/model/groq";
import { type LocalRecognition, loadLocalRecognizer } from "@/features/voice/model/recognition-models";
import { type ScribeFailure, ScribeRealtimeSession } from "@/features/voice/model/scribe-realtime";
import { speechNative } from "@/features/voice/model/speech-native";
import { transcribeWithVoiceServer, useVoiceServer, VoiceServerError } from "@/features/voice/model/voice-server";
import { readElevenLabsKey, useVoiceSettings } from "@/features/voice/model/voice-settings";
import { haptics } from "@/shared/lib/haptics";
import { speechRecognition } from "@/shared/lib/speech-recognition";
import { showPermissionSheet } from "@/shared/lib/state-feedback";
import { currentText } from "@/shared/lib/text";
import { useAppForeground } from "@/shared/lib/use-app-foreground";
import {
  applyDictationResult,
  type DictationEnd,
  type DictationNotice,
  type DictationPhase,
  type DictationTranscript,
  dictationDraft,
  dictationFailedNotice,
  dictationNotice,
  emptyDictationTranscript,
  microphoneOffNotice,
  spokenText,
} from "../model/voice-dictation";
import type { VoiceDictation } from "./use-voice-dictation";

export type ModelRecognition = LocalRecognition | "elevenlabs" | "voice-server" | "groq" | "speech";

const LOCAL_MODEL_THREADS = 4;
const STOP_TIMEOUT_MS = {
  parakeet: 8_000,
  "parakeet-unified": 8_000,
  "qwen3-asr": 20_000,
  "whisper-turbo": 30_000,
  "parakeet-ultra": 8_000,
  "zipformer-thai": 8_000,
  "lomasub-open": 15_000,
  "sense-voice": 8_000,
  elevenlabs: 12_000,
  "voice-server": 125_000,
  groq: 65_000,
  speech: 8_000,
} as const;
const MODEL_LOAD_TIMEOUT_MS = 30_000;
const groqKeyNotice: DictationNotice = {
  title: "mobile.chat.dictation.stopped",
  message: "mobile.settings.voice.groq.keyRefused",
};

const SCRIBE_NOTICES: Record<ScribeFailure | ElevenLabsError["code"], DictationNotice> = {
  network: { title: "mobile.chat.dictation.stopped", message: "mobile.chat.liveVoice.networkNeeded" },
  "invalid-key": { title: "mobile.chat.dictation.stopped", message: "mobile.chat.liveVoice.elevenLabsKeyInvalid" },
  "missing-transcription-permission": {
    title: "mobile.chat.dictation.stopped",
    message: "mobile.chat.dictation.elevenLabsPermission",
  },
  "missing-voices-permission": {
    title: "mobile.chat.dictation.stopped",
    message: "mobile.chat.liveVoice.elevenLabsPermission",
  },
  "missing-speech-permission": {
    title: "mobile.chat.dictation.stopped",
    message: "mobile.chat.liveVoice.elevenLabsPermission",
  },
  quota: { title: "mobile.chat.dictation.stopped", message: "mobile.chat.dictation.elevenLabsQuota" },
  "rate-limited": { title: "mobile.chat.dictation.stopped", message: "mobile.chat.dictation.elevenLabsBusy" },
  terms: { title: "mobile.chat.dictation.stopped", message: "mobile.chat.dictation.elevenLabsTerms" },
  failed: dictationFailedNotice,
};

const SPEECH_CAPTURE_ERRORS = ["service-not-allowed", "audio-capture", "busy", "network", "not-allowed"] as const;

function speechCaptureNotice(error: string): DictationNotice | null {
  const code = SPEECH_CAPTURE_ERRORS.find((item) => item === error);
  return code ? dictationNotice(code) : dictationFailedNotice;
}

const modelLoadNotice: DictationNotice = {
  title: "mobile.chat.dictation.unavailable",
  message: "mobile.chat.dictation.modelLoadFailed",
};

interface CaptureSession {
  engine: ModelRecognition;
  base: string;
  transcript: DictationTranscript;
  spoken: string;
  scribe: ScribeRealtimeSession | null;
  recording: string[] | null;
  spokeAt: number | null;
  abort: AbortController;
  ready: Promise<{ error: unknown } | null>;
  loading: boolean;
  native: boolean;
  heard: boolean;
  listeningAt: number | null;
  stoppingAt: number | null;
  ending: "cancelled" | "permission_denied" | "operation_failed" | null;
  cutShort: boolean;
}

function showVoiceServerNotice(error: VoiceServerError): void {
  const text = currentText();
  showFailureAlert(
    error,
    "voice",
    text.t("mobile.chat.dictation.stopped"),
    text.errorMessage(error, text.t("mobile.chat.dictation.tryAgain")),
  );
}

function joinRecording(chunks: readonly string[]): Uint8Array {
  const parts = chunks.map(base64ToBytes);
  const pcm = new Uint8Array(parts.reduce((total, part) => total + part.byteLength, 0));
  let offset = 0;
  for (const part of parts) {
    pcm.set(part, offset);
    offset += part.byteLength;
  }
  return pcm;
}

const LEGACY_LANGUAGE_CODES: Readonly<Record<string, string>> = { iw: "he", nb: "no", cmn: "zh" };

function voiceServerLanguage(): string | null {
  const chosen = useDictationLanguage.getState().value;
  if (chosen === AUTOMATIC_DICTATION_LANGUAGE) return null;
  const language = chosen.split(/[-_]/)[0]?.toLowerCase();
  return language ? (LEGACY_LANGUAGE_CODES[language] ?? language) : null;
}

const SCRIBE_LANGUAGE_CODES: Readonly<Record<string, string>> = { jw: "jv" };

function scribeLanguage(): string | null {
  const language = voiceServerLanguage();
  return language ? (SCRIBE_LANGUAGE_CODES[language] ?? language) : null;
}

export function showNotice(notice: DictationNotice, error?: unknown): void {
  const { t } = currentText();
  if (notice.openSettings) {
    reportMobileNotification(error, "voice", "alert");
    showPermissionSheet("microphone", t(notice.message));
    return;
  }
  showFailureAlert(error, "voice", t(notice.title), t(notice.message));
}

export function trackTurn(
  current: Pick<CaptureSession, "heard" | "listeningAt" | "stoppingAt" | "ending">,
  transcription: "cloud" | "local" | undefined,
): void {
  const now = performance.now();
  const failed = current.ending === "permission_denied" || current.ending === "operation_failed";
  mobileAnalytics.track("voice_turn", {
    server_kind: "remote",
    transcription,
    result: failed ? "failed" : current.ending === "cancelled" || !current.heard ? "cancelled" : "succeeded",
    failure_code: !failed
      ? undefined
      : current.ending === "permission_denied"
        ? "permission_denied"
        : "operation_failed",
    audio_duration_seconds:
      current.listeningAt === null ? 0 : ((current.stoppingAt ?? now) - current.listeningAt) / 1_000,
    duration_ms: current.stoppingAt === null ? undefined : now - current.stoppingAt,
  });
}

export const modelCaptureAvailable = (): boolean =>
  typeof speechNative?.startCapture === "function" && speechRecognition !== null;

export const speechCaptureAvailable = (): boolean =>
  modelCaptureAvailable() && typeof speechNative?.keepMicrophone === "function";

function captureTranscription(engine: ModelRecognition): "cloud" | "local" | undefined {
  if (engine === "speech") return undefined;
  return engine === "elevenlabs" || engine === "voice-server" || engine === "groq" ? "cloud" : "local";
}

function recordsUntilEnd(engine: ModelRecognition | null): boolean {
  return engine === "voice-server" || engine === "groq";
}

function captureMode(engine: ModelRecognition): "transcribe" | "stream" | "speech" {
  if (engine === "speech") return "speech";
  return engine === "elevenlabs" || engine === "voice-server" || engine === "groq" ? "stream" : "transcribe";
}

let owner: symbol | null = null;

export function modelDictationRunning(): boolean {
  return owner !== null;
}

export function useModelDictation({
  engine,
  enabled,
  onDraft,
  endsOnPause = false,
  background = false,
  speechLocale,
}: {
  engine: ModelRecognition | null;
  enabled: boolean;
  onDraft: (text: string) => void;
  endsOnPause?: boolean;
  background?: boolean;
  speechLocale: () => Promise<string>;
}): VoiceDictation {
  const [id] = useState(() => Symbol("model-dictation"));
  const available = engine !== null && modelCaptureAvailable();
  const [phase, setPhase] = useState<DictationPhase>("idle");
  const phaseRef = useRef<DictationPhase>("idle");
  const level = useSharedValue(0);
  const session = useRef<CaptureSession | null>(null);
  const finished = useRef<((end: DictationEnd) => void)[]>([]);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDraftRef = useRef(onDraft);
  const endsOnPauseRef = useRef(endsOnPause);
  const finishRef = useRef<() => Promise<DictationEnd>>(() => Promise.resolve("complete"));
  useEffect(() => {
    onDraftRef.current = onDraft;
    endsOnPauseRef.current = endsOnPause;
  });

  const update = useCallback((next: DictationPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const settle = useCallback(
    (delivered = true) => {
      const current = session.current;
      const complete = delivered && !current?.ending && !current?.cutShort;
      const empty = complete && current !== null && current.listeningAt !== null && !current.spoken.trim();
      const end: DictationEnd = !complete ? "incomplete" : empty ? "empty" : "complete";
      if (current) trackTurn(current, captureTranscription(current.engine));
      if (owner === id) owner = null;
      session.current = null;
      if (stopTimer.current) clearTimeout(stopTimer.current);
      stopTimer.current = null;
      level.set(0);
      update("idle");
      for (const resolve of finished.current.splice(0)) resolve(end);
    },
    [id, level, update],
  );

  const fail = useCallback(
    (current: CaptureSession, notice: DictationNotice, error?: unknown) => {
      if (owner !== id || session.current !== current) return;
      current.ending = "operation_failed";
      speechNative?.cancelCapture?.();
      current.scribe?.cancel();
      settle();
      showNotice(notice, error);
    },
    [id, settle],
  );

  const showText = useCallback((current: CaptureSession, spoken: string) => {
    current.heard ||= spoken.length > 0;
    current.spoken = spoken;
    onDraftRef.current(dictationDraft(current.base, spoken));
  }, []);

  useEffect(() => {
    const module = speechNative;
    if (!module || typeof module.startCapture !== "function") return;
    const subscriptions = [
      module.addListener("onCaptureLevel", ({ level: value, speaking }) => {
        const current = session.current;
        if (owner !== id || !current?.native) return;
        level.set(withTiming(Math.min(1, Math.max(0, value)), { duration: 100 }));
        if (!current.recording || !endsOnPauseRef.current || phaseRef.current !== "listening") return;
        const now = performance.now();
        if (speaking) current.spokeAt = now;
        else if (current.spokeAt !== null && now - current.spokeAt >= useVoiceSettings.getState().turnPauseMs)
          void finishRef.current();
      }),
      module.addListener("onCaptureAudio", ({ pcm }) => {
        if (owner !== id || !session.current?.native) return;
        session.current.scribe?.append(pcm);
        session.current.recording?.push(pcm);
      }),
      module.addListener("onCaptureText", ({ text, final }) => {
        const current = session.current;
        if (
          owner !== id ||
          !current?.native ||
          current.engine === "elevenlabs" ||
          current.engine === "voice-server" ||
          current.engine === "groq"
        )
          return;
        current.transcript = applyDictationResult(current.transcript, { isFinal: final, text });
        showText(current, spokenText(current.transcript));
      }),
      module.addListener("onCaptureEnd", ({ error }) => {
        const current = session.current;
        if (owner !== id || !current?.native) return;
        current.native = false;
        if (error === "interrupted") {
          current.scribe?.cancel();
          settle(false);
          return;
        }
        if (error && phaseRef.current !== "stopping") {
          const notice =
            current.engine === "speech"
              ? speechCaptureNotice(error)
              : error === "permission"
                ? microphoneOffNotice
                : dictationFailedNotice;
          if (notice) fail(current, notice, { reference: referenceFrom("speech", error) });
          else settle(false);
          return;
        }
        if (error) current.cutShort = true;
        if (current.scribe) void current.scribe.finish().then(() => session.current === current && settle());
        else if (current.recording) {
          const pcm = joinRecording(current.recording);
          current.recording = [];
          if (pcm.byteLength === 0) {
            settle();
            return;
          }
          const transcribe = current.engine === "groq" ? transcribeWithGroq : transcribeWithVoiceServer;
          void transcribe(pcm, voiceServerLanguage(), current.abort.signal).then(
            (text) => {
              if (session.current !== current) return;
              showText(current, text);
              settle();
            },
            (failure: unknown) => {
              if (session.current !== current || current.abort.signal.aborted) return;
              current.ending = "operation_failed";
              settle();
              if (failure instanceof VoiceServerError) showVoiceServerNotice(failure);
              else if (failure instanceof GroqError && failure.code === "invalid-key") showNotice(groqKeyNotice);
              else showNotice(dictationFailedNotice, failure);
            },
          );
        } else
          void current.ready.then((failure) => {
            if (failure) fail(current, modelLoadNotice, failure.error);
            else if (session.current === current) settle();
          });
      }),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.remove();
    };
  }, [fail, id, level, settle, showText]);

  const start = useCallback(
    (base: string): boolean => {
      const module = speechNative;
      const recognizer = speechRecognition;
      if (!module?.startCapture || !recognizer || !engine || owner || phaseRef.current !== "idle") return false;
      owner = id;
      const current: CaptureSession = {
        engine,
        base,
        transcript: emptyDictationTranscript,
        spoken: "",
        scribe: null,
        recording: recordsUntilEnd(engine) ? [] : null,
        spokeAt: null,
        abort: new AbortController(),
        ready: Promise.resolve(null),
        loading: false,
        native: false,
        heard: false,
        listeningAt: null,
        stoppingAt: null,
        ending: null,
        cutShort: false,
      };
      session.current = current;
      update("starting");
      const stillCurrent = () => owner === id && session.current === current && phaseRef.current === "starting";
      void (async () => {
        try {
          const permission = await (engine === "speech"
            ? recognizer.requestPermissionsAsync()
            : recognizer.requestMicrophonePermissionsAsync());
          if (!stillCurrent()) return;
          if (!permission.granted) {
            current.ending = "permission_denied";
            settle();
            showNotice(microphoneOffNotice);
            return;
          }
          let locale: string | undefined;
          if (engine === "speech") locale = await speechLocale();
          else if (engine === "voice-server") {
            if (!useVoiceServer.getState().server?.routes.dictation)
              throw new VoiceServerError("address", sourceText("error.voice.server.routeOff"));
          } else if (engine === "groq") {
            if (!useVoiceSettings.getState().hasGroqKey) throw new GroqError("invalid-key");
          } else if (engine !== "elevenlabs") {
            current.loading = true;
            current.ready = loadLocalRecognizer(engine, LOCAL_MODEL_THREADS)
              .then(
                () => null,
                (error: unknown) => ({ error }),
              )
              .finally(() => {
                current.loading = false;
              });
          } else {
            const key = await readElevenLabsKey();
            if (!key) throw new ElevenLabsError("invalid-key");
            const token = await scribeToken(key, current.abort.signal);
            if (!stillCurrent()) return;
            current.scribe = new ScribeRealtimeSession({
              token,
              language: scribeLanguage(),
              onText: (text) => {
                if (session.current === current) showText(current, text);
              },
              onFailure: (failure) =>
                fail(current, SCRIBE_NOTICES[failure], { reference: referenceFrom("speech", failure) }),
            });
          }
          if (!stillCurrent()) {
            current.scribe?.cancel();
            return;
          }
          current.native = true;
          const mode = captureMode(engine);
          await (locale === undefined ? module.startCapture?.(mode) : module.startCapture?.(mode, locale));
          if (!stillCurrent()) return;
          current.listeningAt = performance.now();
          update("listening");
          void haptics.impact("light");
          void current.ready.then((failure) => failure && fail(current, modelLoadNotice, failure.error));
        } catch (error) {
          if (session.current !== current) return;
          current.native = false;
          current.scribe?.cancel();
          current.ending = "operation_failed";
          settle();
          if (error instanceof ElevenLabsError)
            showNotice(SCRIBE_NOTICES[error.code], { reference: referenceFrom("speech", error.code) });
          else if (error instanceof VoiceServerError) showVoiceServerNotice(error);
          else if (error instanceof GroqError && error.code === "invalid-key") showNotice(groqKeyNotice);
          else if (error instanceof CodedError && error.code === "ERR_CAPTURE_PERMISSION")
            showNotice(microphoneOffNotice);
          else showNotice(dictationFailedNotice, error);
        }
      })();
      return true;
    },
    [engine, fail, id, settle, showText, update, speechLocale],
  );

  const cancelNative = useCallback((current: CaptureSession) => {
    current.abort.abort();
    if (current.native) speechNative?.cancelCapture?.();
    current.native = false;
    current.scribe?.cancel();
  }, []);

  const finish = useCallback((): Promise<DictationEnd> => {
    const current = session.current;
    if (owner !== id || !current) return Promise.resolve("complete");
    if (phaseRef.current === "starting") {
      cancelNative(current);
      settle();
      return Promise.resolve("incomplete");
    }
    return new Promise((resolve) => {
      finished.current.push(resolve);
      if (phaseRef.current === "stopping") return;
      current.stoppingAt = performance.now();
      update("stopping");
      void haptics.selection();
      speechNative?.finishCapture?.();
      stopTimer.current = setTimeout(
        () => {
          if (owner !== id || session.current !== current) return;
          cancelNative(current);
          settle(false);
        },
        STOP_TIMEOUT_MS[current.engine] + (current.loading ? MODEL_LOAD_TIMEOUT_MS : 0),
      );
    });
  }, [cancelNative, id, settle, update]);

  finishRef.current = finish;

  const cancel = useCallback(() => {
    const current = session.current;
    if (owner !== id || !current) return;
    current.ending = "cancelled";
    cancelNative(current);
    onDraftRef.current(current.base);
    void haptics.selection();
    settle();
  }, [cancelNative, id, settle]);

  const foreground = useAppForeground() || background;
  useEffect(() => {
    if (owner !== id) return;
    if (!enabled || (!foreground && phaseRef.current !== "starting")) void finish();
  }, [enabled, foreground, finish, id]);

  useEffect(
    () => () => {
      for (const resolve of finished.current.splice(0)) resolve("incomplete");
      if (owner !== id) return;
      if (session.current) cancelNative(session.current);
      owner = null;
      if (stopTimer.current) clearTimeout(stopTimer.current);
    },
    [cancelNative, id],
  );

  return { available, capture: true, liveText: !recordsUntilEnd(engine), phase, level, start, finish, cancel };
}
