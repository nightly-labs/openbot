import {
  type CodexLiveVoice,
  type DictationKeyProvider,
  ELEVENLABS_VOICE_MODEL_ID,
  type ElevenLabsSpeechVoice,
  isLocalSpeechModelId,
  isSpeechLanguage,
  LOCAL_SERVER_ID,
  localSpeechModel,
  localSpeechModelReads,
  type SpeechKeyProvider,
  type SpeechLanguage,
  type SpeechModelId,
  type SpeechModelStatus,
  type SpeechSettings,
  type SpeechVoice,
  type VoiceLanguage,
  type VoiceModelId,
  type VoiceModelStatus,
  type VoiceServerConnection,
  type VoiceServerInput,
  type VoiceServerSettings,
  type VoiceSettings,
  type VoiceTurnPause,
  type WhisperLanguage,
  type XaiSpeechVoice,
} from "@openbot/contracts/ipc";
import { writtenInChinese } from "@openbot/contracts/speech-language";
import { translateFor } from "@openbot/i18n";
import { toast } from "@openbot/ui";
import { currentText } from "@openbot/ui/text";
import { createEffect, createStore } from "solid-js";
import { desktopAnalytics } from "../../analytics";
import { readAloud, stopSpeech } from "../speech/speech-playback";
import { changeSpeechSpeed, speechSpeed, updateSpeechSettings } from "../speech/speech-speed";
import { voicePort } from "./voice-port";

interface SettingsVoiceState {
  statuses: Record<VoiceModelId, VoiceModelStatus | null>;
  settings: VoiceSettings | null;
  speech: { status: SpeechModelStatus | null; settings: SpeechSettings | null; listening: boolean };
  server: VoiceServerSettings | null;
  geminiLiveKey: boolean;
}

const EMPTY_STATUSES: SettingsVoiceState["statuses"] = {
  "parakeet-tdt-0.6b-v3": null,
  "parakeet-unified-en-0.6b": null,
  "bark-3.0-plus": null,
  "whisper-turbo": null,
  "cohere-transcribe-03-2026": null,
  "parakeet-ultra": null,
  "qwen3-asr-0.6b": null,
  "sense-voice-small": null,
  "zipformer-thai": null,
  "lomasub-open": null,
  [ELEVENLABS_VOICE_MODEL_ID]: null,
  "groq-whisper-large-v3-turbo": null,
  "groq-whisper-large-v3": null,
};

type FailureKey =
  | "settings.voice.loadFailed"
  | "settings.voice.saveFailed"
  | "settings.voice.downloadFailed"
  | "settings.voice.cancelFailed"
  | "settings.voice.removeFailed"
  | "settings.voice.apiKey.saveFailed"
  | "settings.voice.apiKey.removeFailed"
  | "settings.voice.speech.listenFailed"
  | "settings.voice.server.saveFailed"
  | "settings.voice.server.removeFailed";

export function createSettingsVoiceStore(active: () => boolean) {
  const [state, setState] = createStore<SettingsVoiceState>({
    statuses: { ...EMPTY_STATUSES },
    settings: null,
    speech: { status: null, settings: null, listening: false },
    server: null,
    geminiLiveKey: false,
  });
  let serverRevision = 0;
  const setServer = (server: VoiceServerSettings | null) => {
    serverRevision += 1;
    setState((draft) => {
      draft.server = server;
    });
  };
  const setStatus = (status: VoiceModelStatus) =>
    setState((draft) => {
      draft.statuses[status.modelId] = status;
    });

  const setSpeechStatus = (status: SpeechModelStatus) => {
    const chosen = state.speech.settings?.modelId;
    if (chosen && status.modelId !== chosen) return;
    setState((draft) => {
      draft.speech.status = status;
    });
  };

  createEffect(active, (isActive) => {
    if (!isActive) return;
    const voice = voicePort().voice;
    const revision = serverRevision;
    let closed = false;
    const stopModel = voice.onModelStatus(setStatus);
    const stopSpeechModel = voice.onSpeechModelStatus(setSpeechStatus);
    const stopServer = voice.onServerSettings(setServer);
    void Promise.all([
      voice.getModelStatuses(),
      voice.getSettings(),
      voice.getSpeechModelStatus(),
      voice.getSpeechSettings(),
      voice.getServer(),
      voice.getGeminiLiveStatus(LOCAL_SERVER_ID),
    ])
      .then(([statuses, settings, speechStatus, speechSettings, server, gemini]) => {
        if (closed) return;
        for (const status of statuses) setStatus(status);
        setState((draft) => {
          draft.settings = settings;
          draft.speech.status = speechStatus;
          draft.speech.settings = speechSettings;
          if (revision === serverRevision) draft.server = server;
          draft.geminiLiveKey = gemini.available;
        });
      })
      .catch((error: unknown) => {
        if (!closed) fail(error, "settings.voice.loadFailed");
      });
    return () => {
      closed = true;
      stopModel();
      stopSpeechModel();
      stopServer();
    };
  });

  function fail(error: unknown, fallback: FailureKey): void {
    const { t, errorMessage } = currentText();
    toast.error(errorMessage(error, t(fallback)), {
      report: { operation: "settings", source: "system", cause_code: "unknown" },
    });
  }

  function download(modelId: VoiceModelId): void {
    void voicePort()
      .voice.downloadModel({ modelId })
      .then(setStatus)
      .catch((error: unknown) => fail(error, "settings.voice.downloadFailed"));
  }

  function cancel(modelId: VoiceModelId): void {
    void voicePort()
      .voice.cancelModelDownload({ modelId })
      .then(setStatus)
      .catch((error: unknown) => fail(error, "settings.voice.cancelFailed"));
  }

  function remove(modelId: VoiceModelId): void {
    void voicePort()
      .voice.removeModel({ modelId })
      .then(setStatus)
      .catch((error: unknown) => fail(error, "settings.voice.removeFailed"));
  }

  let saveGeneration = 0;

  function save(patch: Partial<VoiceSettings>): void {
    const current = state.settings;
    if (!current) return;
    const merged = { ...current, ...patch };
    const next: VoiceSettings = {
      modelId: merged.modelId,
      language: merged.language,
      preferredLanguages: merged.preferredLanguages ? [...merged.preferredLanguages] : null,
    };
    const generation = ++saveGeneration;
    setState((draft) => {
      draft.settings = next;
    });
    void voicePort()
      .voice.setSettings(next)
      .then((saved) => {
        if (generation !== saveGeneration) return;
        setState((draft) => {
          draft.settings = saved;
        });
      })
      .catch((error: unknown) => {
        if (generation === saveGeneration)
          setState((draft) => {
            draft.settings = current;
          });
        fail(error, "settings.voice.saveFailed");
      });
  }

  function downloadSpeech(): void {
    const analytics = desktopAnalytics.scope();
    const startedAt = performance.now();
    const track = (phase: SpeechModelStatus["phase"]) =>
      analytics.track("speech_model_action", {
        action: "download",
        entry_point: "settings",
        result: phase === "ready" ? "succeeded" : "failed",
        duration_ms: Math.max(0, Math.round(performance.now() - startedAt)),
        ...(phase === "ready" ? {} : { failure_code: phase === "missing" ? "cancelled" : "download_failed" }),
      });
    void voicePort()
      .voice.downloadSpeechModel()
      .then((status) => {
        track(status.phase);
        setSpeechStatus(status);
      })
      .catch((error: unknown) => {
        track("error");
        fail(error, "settings.voice.downloadFailed");
      });
  }

  function cancelSpeech(): void {
    void voicePort()
      .voice.cancelSpeechModelDownload()
      .then(setSpeechStatus)
      .catch((error: unknown) => fail(error, "settings.voice.cancelFailed"));
  }

  function removeSpeech(): void {
    void voicePort()
      .voice.removeSpeechModel()
      .then(setSpeechStatus)
      .catch((error: unknown) => fail(error, "settings.voice.removeFailed"));
  }

  function saveSpeech(patch: Partial<SpeechSettings>): Promise<boolean> {
    const current = state.speech.settings;
    if (!current) return Promise.resolve(false);
    const next = { ...current, ...patch };
    setState((draft) => {
      draft.speech.settings = next;
    });
    return updateSpeechSettings(voicePort().voice, patch)
      .then((saved) => {
        setState((draft) => {
          draft.speech.settings = saved;
        });
        return true;
      })
      .catch((error: unknown) => {
        setState((draft) => {
          draft.speech.settings = current;
        });
        fail(error, "settings.voice.saveFailed");
        return false;
      });
  }

  function saveServer(input: VoiceServerInput | null): Promise<boolean> {
    const spoke = state.server?.routes.speech === true;
    return voicePort()
      .voice.setServer({ server: input })
      .then((server) => {
        setServer(server);
        if (!spoke && server?.routes.speech && state.speech.settings?.readReplies === false) setReadReplies(true);
        if (spoke && !server?.routes.speech && state.speech.settings?.readReplies && localSpeechModelMissing())
          downloadSpeech();
        return true;
      })
      .catch((error: unknown) => {
        fail(error, input ? "settings.voice.server.saveFailed" : "settings.voice.server.removeFailed");
        return false;
      });
  }

  function useModel(modelId: VoiceModelId): void {
    save({ modelId });
    const server = state.server;
    if (server?.routes.dictation)
      void saveServer({ address: server.address, apiKey: null, routes: { ...server.routes, dictation: false } });
  }

  function setCodexLive(codexLive: boolean): void {
    void saveSpeech(codexLive ? { codexLive, geminiLive: false } : { codexLive });
  }

  function setGeminiLive(geminiLive: boolean): void {
    void saveSpeech(geminiLive ? { geminiLive, codexLive: false } : { geminiLive });
  }

  function setGeminiLiveKey(key: string | null): Promise<boolean> {
    return voicePort()
      .voice.setGeminiLiveKey({ key }, LOCAL_SERVER_ID)
      .then((status) => {
        setState((draft) => {
          draft.geminiLiveKey = status.available;
        });
        return true;
      })
      .catch((error: unknown) => {
        fail(error, key === null ? "settings.voice.apiKey.removeFailed" : "settings.voice.apiKey.saveFailed");
        return false;
      });
  }

  function setCodexLiveVoice(codexLiveVoice: CodexLiveVoice | null): void {
    void saveSpeech({ codexLiveVoice });
  }

  function setTurnPause(turnPauseMs: VoiceTurnPause): void {
    void saveSpeech({ turnPauseMs });
  }

  function localSpeechModelMissing(): boolean {
    const status = state.speech.status;
    const modelId = state.speech.settings?.modelId;
    return (
      modelId !== undefined &&
      isLocalSpeechModelId(modelId) &&
      status?.modelId === modelId &&
      (status.phase === "missing" || status.phase === "error")
    );
  }

  function setSpeechModel(modelId: SpeechModelId): void {
    void saveSpeech({ modelId }).then((saved) => {
      if (!saved) return;
      void voicePort()
        .voice.getSpeechModelStatus()
        .then((status) => {
          if (state.speech.settings?.modelId !== modelId) return;
          setSpeechStatus(status);
          if (state.speech.settings?.readReplies && !state.server?.routes.speech && localSpeechModelMissing())
            downloadSpeech();
        })
        .catch((error: unknown) => fail(error, "settings.voice.loadFailed"));
    });
  }

  function setSpeechApiKey(provider: SpeechKeyProvider, key: string | null): Promise<boolean> {
    return voicePort()
      .voice.setSpeechApiKey({ provider, key })
      .then((status) => {
        setSpeechStatus(status);
        return true;
      })
      .catch((error: unknown) => {
        fail(error, key === null ? "settings.voice.apiKey.removeFailed" : "settings.voice.apiKey.saveFailed");
        return false;
      });
  }

  function setDictationApiKey(provider: DictationKeyProvider, key: string | null): Promise<boolean> {
    return voicePort()
      .voice.setApiKey({ provider, key })
      .then((status) => {
        setStatus(status);
        return true;
      })
      .catch((error: unknown) => {
        fail(error, key === null ? "settings.voice.apiKey.removeFailed" : "settings.voice.apiKey.saveFailed");
        return false;
      });
  }

  function setReadReplies(readReplies: boolean): void {
    void saveSpeech({ readReplies }).then((saved) => {
      desktopAnalytics.track("speech_settings_action", {
        action: readReplies ? "read_replies_on" : "read_replies_off",
        result: saved ? "succeeded" : "failed",
        ...(saved ? {} : { failure_code: "update_failed" }),
      });
      if (state.server?.routes.speech) return;
      if (saved && readReplies && localSpeechModelMissing()) downloadSpeech();
    });
  }

  function listenSample(): { text: string; language: SpeechLanguage | null } {
    const { t, locale } = currentText();
    const text = t("settings.voice.speech.sample");
    const current = locale();
    const own = isSpeechLanguage(current) ? current : null;
    const modelId = state.speech.settings?.modelId;
    const model = modelId === undefined || state.server?.routes.speech ? undefined : localSpeechModel(modelId);
    if (!model) return { text, language: own ?? "en" };
    if (own === null ? model.readsChinese && writtenInChinese(text) : localSpeechModelReads(model, own))
      return { text, language: own };
    return { text: translateFor("en")("settings.voice.speech.sample"), language: "en" };
  }

  async function listen(): Promise<void> {
    if (state.speech.listening) {
      stopSpeech();
      return;
    }
    const sample = listenSample();
    setState((draft) => {
      draft.speech.listening = true;
    });
    try {
      await readAloud(sample.text, sample.language);
    } catch (error) {
      fail(error, "settings.voice.speech.listenFailed");
    } finally {
      setState((draft) => {
        draft.speech.listening = false;
      });
    }
  }

  return {
    state,
    download,
    cancel,
    remove,
    useModel,
    setLanguage: (language: VoiceLanguage) => save({ language }),
    useModelForLanguage: (modelId: VoiceModelId, language: VoiceLanguage) => save({ modelId, language }),
    setPreferredLanguages: (preferredLanguages: WhisperLanguage[]) => save({ preferredLanguages }),
    downloadSpeech,
    cancelSpeech,
    removeSpeech,
    setSpeechModel,
    saveSpeechApiKey: (provider: SpeechKeyProvider, key: string) => setSpeechApiKey(provider, key),
    removeSpeechApiKey: (provider: SpeechKeyProvider) => setSpeechApiKey(provider, null),
    saveDictationApiKey: (provider: DictationKeyProvider, key: string) => setDictationApiKey(provider, key),
    removeDictationApiKey: (provider: DictationKeyProvider) => setDictationApiKey(provider, null),
    setElevenLabsVoice: (elevenLabsVoice: ElevenLabsSpeechVoice) => void saveSpeech({ elevenLabsVoice }),
    setXaiVoice: (xaiVoice: XaiSpeechVoice) => void saveSpeech({ xaiVoice }),
    setReadReplies,
    setCodexLive,
    setCodexLiveVoice,
    setGeminiLive,
    saveGeminiLiveKey: (key: string) => setGeminiLiveKey(key),
    removeGeminiLiveKey: () => setGeminiLiveKey(null),
    setTurnPause,
    setSpeechVoice: (voice: SpeechVoice) =>
      void saveSpeech({ voice }).then((saved) =>
        desktopAnalytics.track("speech_settings_action", {
          action: "voice_changed",
          result: saved ? "succeeded" : "failed",
          voice,
          ...(saved ? {} : { failure_code: "update_failed" }),
        }),
      ),
    speechSpeed,
    setSpeechSpeed: changeSpeechSpeed,
    listen,
    probeServer: (connection: VoiceServerConnection) => voicePort().voice.probeServer(connection),
    saveServer,
  };
}

export type SettingsVoiceStore = ReturnType<typeof createSettingsVoiceStore>;
