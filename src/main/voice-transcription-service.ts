import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  AUTOMATIC_VOICE_LANGUAGE,
  type CloudVoiceModelId,
  type CloudVoiceModelInfo,
  DEFAULT_VOICE_MODEL_ID,
  type DictationKeyProvider,
  ELEVENLABS_VOICE_MODEL_ID,
  type GroqVoiceModelId,
  isGroqVoiceModelId,
  isLocalVoiceModelId,
  LOCAL_VOICE_MODEL_IDS,
  type LocalVoiceModelId,
  modelLanguage,
  VOICE_AUDIO_LIMITS,
  VOICE_KEY_PROVIDER_NAMES,
  VOICE_MODEL_IDS,
  VOICE_MODELS,
  type VoiceModelId,
  type VoiceModelStatus,
  type VoiceSettings,
  type VoiceSettingsState,
  type VoiceStream,
  type VoiceStreamAudio,
  type VoiceStreamTranscript,
  type VoiceTranscriptionResult,
} from "@openbot/contracts/ipc";
import { encodeVoiceServerWav } from "@openbot/contracts/voice-server";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Exit, Fiber, Scope, Semaphore } from "effect";
import { savedKeyError, type VoiceApiKeyStore } from "./voice-api-key-store";
import {
  type OpenVoiceStreamSocket,
  ScribeRealtimeSession,
  scribeRealtimeUrl,
  VoiceStreamFailure,
} from "./voice-cloud-stream";
import {
  TRANSCRIPTION_SESSION_CONFIGS,
  transcriptionHostThreads,
  VOICE_RUNTIME_ADDON,
  VOICE_SPEECH_DETECTOR,
  VoiceModelService,
  VoiceOperationError,
} from "./voice-model-service";
import type { VoicePreferenceStore } from "./voice-preference-store";
import { transcribeRecording } from "./voice-server-service";
import type {
  VoiceSpeechCheckRequest,
  VoiceTranscriptionEngine,
  VoiceTranscriptionFailure,
  VoiceTranscriptionHostProcess,
  VoiceTranscriptionRequest,
  VoiceTranscriptionResponse,
} from "./voice-transcription-protocol";

const logger = createOpenBotLogger("voice-transcription-service");

const TRANSCRIPTION_TIMEOUT_MS = 180_000;
const TRANSCRIPTION_TIMEOUT_PER_AUDIO_SECOND_MS = 1_500;
const SPEECH_CHECK_TIMEOUT_MS = 30_000;
const SPEECH_CHECK_TIMEOUT_PER_AUDIO_SECOND_MS = 100;
const GROQ_API_ADDRESS = "https://api.groq.com/openai/v1";
const GROQ_MODELS: Record<GroqVoiceModelId, string> = {
  "groq-whisper-large-v3-turbo": "whisper-large-v3-turbo",
  "groq-whisper-large-v3": "whisper-large-v3",
};
const CLOUD_MODELS = VOICE_MODELS.filter((model): model is CloudVoiceModelInfo => model.kind === "cloud");
export const MODEL_ENGINES: Record<LocalVoiceModelId, VoiceTranscriptionEngine> = {
  "parakeet-tdt-0.6b-v3": "nemo-transducer",
  "parakeet-unified-en-0.6b": "nemo-transducer",
  "bark-3.0-plus": "nemo-transducer",
  "whisper-turbo": "whisper",
  "cohere-transcribe-03-2026": "cohere-transcribe",
  "parakeet-ultra": "nemo-transducer",
  "qwen3-asr-0.6b": "qwen3-asr",
  "sense-voice-small": "sense-voice",
  "zipformer-thai": "zipformer-transducer",
  "lomasub-open": "whisper",
};
const LANGUAGE_ENGINES: readonly VoiceTranscriptionEngine[] = ["whisper", "cohere-transcribe"];
const LEADING_SILENCE_SAMPLES: Record<LocalVoiceModelId, number> = {
  "parakeet-tdt-0.6b-v3": 0,
  "parakeet-unified-en-0.6b": 0,
  "bark-3.0-plus": 4_000,
  "whisper-turbo": 0,
  "cohere-transcribe-03-2026": 0,
  "parakeet-ultra": 0,
  "qwen3-asr-0.6b": 0,
  "sense-voice-small": 0,
  "zipformer-thai": 0,
  "lomasub-open": 0,
};

const MODEL_LANGUAGES: Partial<Record<LocalVoiceModelId, string>> = { "lomasub-open": "th" };

function hostLanguage(modelId: LocalVoiceModelId, language: VoiceSettings["language"]): string {
  const fixed = MODEL_LANGUAGES[modelId];
  if (fixed) return fixed;
  if (!LANGUAGE_ENGINES.includes(MODEL_ENGINES[modelId])) return "";
  const model = VOICE_MODELS.find((candidate) => candidate.id === modelId);
  const used = model ? modelLanguage(model, language) : language;
  return used === AUTOMATIC_VOICE_LANGUAGE ? "" : used;
}

const RECOGNIZER_IDLE_MS = 300_000;
const SPEECH_CHECK_IDLE_MS = 60_000;
const HOST_THREADS = transcriptionHostThreads();
const WAV_HEADER_BYTES = 44;
const BYTES_PER_SECOND = 32_000;
const MAXIMUM_STREAM_BYTES = VOICE_AUDIO_LIMITS.maximumSeconds * BYTES_PER_SECOND;

interface VoiceTranscriptionEvents {
  modelStatus: [status: VoiceModelStatus];
  streamTranscript: [transcript: VoiceStreamTranscript];
}

interface ActiveStream {
  id: string;
  session: ScribeRealtimeSession;
  bytes: number;
}

const RUNTIME_UNAVAILABLE_MESSAGE = sourceText("error.voice.runtimeUnavailable");

interface VoiceTranscriptionServiceOptions {
  resourcesRoot: string;
  modelDirectories: Record<LocalVoiceModelId, string>;
  preferences: VoicePreferenceStore;
  apiKeys: Record<DictationKeyProvider, VoiceApiKeyStore>;
  spawnHost: () => VoiceTranscriptionHostProcess;
  openStreamSocket: OpenVoiceStreamSocket;
  fetch?: typeof fetch;
  modelFetch?: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
}

class HostFailure extends Error {
  constructor(readonly category: VoiceTranscriptionFailure | "host-exited") {
    super(category);
  }
}

type HostAnswer = Exclude<VoiceTranscriptionResponse, { error: VoiceTranscriptionFailure }>;

type HostQuestion = Omit<VoiceTranscriptionRequest, "id"> | Omit<VoiceSpeechCheckRequest, "id">;

interface PendingRequest {
  id: number;
  settle: (result: Effect.Effect<HostAnswer, VoiceOperationError>) => void;
}

export class VoiceTranscriptionService extends EventEmitter<VoiceTranscriptionEvents> {
  readonly #scope = Scope.makeUnsafe();
  readonly #addonPath: string;
  readonly #speechDetector: string;
  readonly #models: Record<LocalVoiceModelId, VoiceModelService<LocalVoiceModelId>>;
  readonly #preferences: VoicePreferenceStore;
  readonly #apiKeys: Record<DictationKeyProvider, VoiceApiKeyStore>;
  readonly #fetch: typeof fetch;
  readonly #spawnHost: () => VoiceTranscriptionHostProcess;
  readonly #openStreamSocket: OpenVoiceStreamSocket;
  #host: VoiceTranscriptionHostProcess | null = null;
  #hostModelId: LocalVoiceModelId | null = null;
  #stream: ActiveStream | null = null;
  #pending: PendingRequest | null = null;
  #nextRequestId = 1;
  #idleTimer: NodeJS.Timeout | null = null;
  #busy = false;
  readonly #queue = Semaphore.makeUnsafe(1);

  constructor(options: VoiceTranscriptionServiceOptions) {
    super();
    this.#addonPath = join(options.resourcesRoot, "runtime", VOICE_RUNTIME_ADDON);
    this.#speechDetector = join(options.resourcesRoot, "runtime", VOICE_SPEECH_DETECTOR);
    this.#spawnHost = options.spawnHost;
    this.#openStreamSocket = options.openStreamSocket;
    this.#preferences = options.preferences;
    this.#apiKeys = options.apiKeys;
    this.#fetch = options.fetch ?? fetch;
    const modelFetch = options.modelFetch ?? options.fetch;
    const model = (modelId: LocalVoiceModelId) => {
      const service = new VoiceModelService<LocalVoiceModelId>({
        modelId,
        directory: options.modelDirectories[modelId],
        ...(modelFetch === undefined ? {} : { fetch: modelFetch }),
      });
      service.on("status", (status) => this.emit("modelStatus", status));
      return service;
    };
    this.#models = {
      "parakeet-tdt-0.6b-v3": model("parakeet-tdt-0.6b-v3"),
      "parakeet-unified-en-0.6b": model("parakeet-unified-en-0.6b"),
      "bark-3.0-plus": model("bark-3.0-plus"),
      "whisper-turbo": model("whisper-turbo"),
      "cohere-transcribe-03-2026": model("cohere-transcribe-03-2026"),
      "parakeet-ultra": model("parakeet-ultra"),
      "qwen3-asr-0.6b": model("qwen3-asr-0.6b"),
      "sense-voice-small": model("sense-voice-small"),
      "zipformer-thai": model("zipformer-thai"),
      "lomasub-open": model("lomasub-open"),
    };
  }

  readonly getModelStatus = Effect.fn("VoiceTranscription.getModelStatus")(function* (this: VoiceTranscriptionService) {
    return yield* this.#status(this.#preferences.get().modelId);
  }).bind(this);

  readonly getModelStatuses = Effect.fn("VoiceTranscription.getModelStatuses")(function* (
    this: VoiceTranscriptionService,
  ) {
    const statuses: VoiceModelStatus[] = [];
    for (const modelId of VOICE_MODEL_IDS) statuses.push(yield* this.#status(modelId));
    return statuses;
  }).bind(this);

  readonly prepareModel = Effect.fn("VoiceTranscription.prepareModel")(function* (this: VoiceTranscriptionService) {
    const { modelId } = this.#preferences.get();
    const status = yield* this.downloadModel(modelId);
    if (status.phase === "ready" && isLocalVoiceModelId(modelId)) yield* this.#loadInAdvance(modelId);
    return status;
  }).bind(this);

  readonly downloadModel = Effect.fn("VoiceTranscription.downloadModel")(function* (
    this: VoiceTranscriptionService,
    modelId: VoiceModelId,
  ) {
    if (!isLocalVoiceModelId(modelId)) return this.#cloudStatus(modelId);
    return this.#runtimeMissing(modelId) ?? (yield* this.#models[modelId].prepare());
  }).bind(this);

  readonly cancelModelDownload = Effect.fn("VoiceTranscription.cancelModelDownload")(function* (
    this: VoiceTranscriptionService,
    modelId: VoiceModelId,
  ) {
    if (!isLocalVoiceModelId(modelId)) return this.#cloudStatus(modelId);
    return this.#runtimeMissing(modelId) ?? (yield* this.#models[modelId].cancel());
  }).bind(this);

  readonly removeModel = Effect.fn("VoiceTranscription.removeModel")(function* (
    this: VoiceTranscriptionService,
    modelId: VoiceModelId,
  ) {
    if (!isLocalVoiceModelId(modelId))
      return yield* new VoiceOperationError({ cause: new Error("A cloud model has no files to remove.") });
    if (this.#busy) return yield* new VoiceOperationError({ cause: new Error(sourceText("error.voice.removeBusy")) });
    return yield* this.#models[modelId].remove(
      Effect.suspend(() => (this.#hostModelId === modelId ? this.#endHost() : Effect.void)),
    );
  }).bind(this);

  getSettings(): VoiceSettingsState {
    return this.#preferences.get();
  }

  readonly setSettings = Effect.fn("VoiceTranscription.setSettings")(function* (
    this: VoiceTranscriptionService,
    settings: VoiceSettings,
  ) {
    return yield* this.#preferences.set(settings);
  }).bind(this);

  readonly transcribe = Effect.fn("VoiceTranscription.transcribe")(
    (audio: Uint8Array, meetModel?: VoiceModelId): Effect.Effect<VoiceTranscriptionResult, VoiceOperationError> =>
      Effect.gen({ self: this }, function* () {
        return yield* this.#queue.withPermit(
          Effect.acquireUseRelease(
            Effect.sync(() => {
              this.#busy = true;
            }),
            () =>
              Effect.gen({ self: this }, function* () {
                const settings = this.#preferences.get();
                const modelId = meetModel ?? settings.modelId;
                const language = meetModel ? AUTOMATIC_VOICE_LANGUAGE : settings.language;
                if (isGroqVoiceModelId(modelId)) {
                  const recording = meetModel ? encodeVoiceServerWav(audio, VOICE_AUDIO_LIMITS.sampleRate) : audio;
                  return yield* this.#transcribeAtGroq(recording, modelId, language);
                }
                if (meetModel === ELEVENLABS_VOICE_MODEL_ID) return yield* this.#transcribeMeetAtScribe(audio);
                if (!isLocalVoiceModelId(modelId))
                  return yield* new VoiceOperationError({
                    cause: new Error(sourceText("error.voice.transcriptionFailed")),
                  });
                const modelStatus = yield* meetModel && modelId !== DEFAULT_VOICE_MODEL_ID
                  ? this.#status(modelId)
                  : this.downloadModel(modelId);
                if (modelStatus.phase !== "ready")
                  return yield* new VoiceOperationError({
                    cause: new Error(modelStatus.message ?? sourceText("error.voice.modelUnavailable")),
                  });
                const startedAt = Date.now();
                const pcm = meetModel ? audio : audio.slice(WAV_HEADER_BYTES);
                const audioSeconds = (pcm.byteLength / BYTES_PER_SECOND).toFixed(1);
                return yield* Effect.gen({ self: this }, function* () {
                  const text = yield* this.#request(pcm, modelId, language);
                  if (text.length > INPUT_LIMITS.messageText)
                    return yield* new VoiceOperationError({ cause: new Error("The voice transcript is too long.") });
                  logger.info(`Voice transcription of ${audioSeconds}s completed in ${Date.now() - startedAt}ms.`);
                  return { text };
                }).pipe(
                  Effect.catch((error) => {
                    const category = errorCategory(error.cause);
                    if (category === "not-understood") {
                      logger.info(`Voice transcription of ${audioSeconds}s gave only a repeat loop.`);
                      if (meetModel) return Effect.succeed({ text: "" });
                    } else
                      logger.error(
                        `Voice transcription of ${audioSeconds}s failed after ${Date.now() - startedAt}ms.`,
                        category,
                      );
                    return Effect.fail(new VoiceOperationError({ cause: userFacingError(error.cause) }));
                  }),
                );
              }),
            () =>
              Effect.sync(() => {
                this.#busy = false;
              }),
          ),
        );
      }).pipe(
        Effect.forkIn(this.#scope, { startImmediately: true }),
        Effect.flatMap((fiber) =>
          meetModel ? Fiber.join(fiber).pipe(Effect.onInterrupt(() => Fiber.interrupt(fiber))) : Fiber.join(fiber),
        ),
      ),
  );

  readonly setApiKey = Effect.fn("VoiceTranscription.setApiKey")(function* (
    this: VoiceTranscriptionService,
    provider: DictationKeyProvider,
    key: string | null,
  ) {
    yield* this.#apiKeys[provider]
      .set(key)
      .pipe(Effect.mapError(({ cause }) => new VoiceOperationError({ cause: savedKeyError(cause, provider) })));
    if (key === null && provider === "elevenlabs") this.#endStream();
    const statuses = CLOUD_MODELS.filter((model) => model.provider === provider).map((model) =>
      this.#cloudStatus(model.id),
    );
    for (const status of statuses) this.emit("modelStatus", status);
    const inUse = this.#preferences.get().modelId;
    return (
      statuses.find((status) => status.modelId === inUse) ?? statuses[0] ?? this.#cloudStatus(ELEVENLABS_VOICE_MODEL_ID)
    );
  }).bind(this);

  readonly startStream = Effect.fn("VoiceTranscription.startStream")(function* (this: VoiceTranscriptionService) {
    this.#endStream();
    const { modelId, language } = this.#preferences.get();
    const apiKey = this.#apiKeys.elevenlabs.get();
    if (modelId !== ELEVENLABS_VOICE_MODEL_ID || !apiKey)
      return yield* new VoiceOperationError({
        cause: new Error(
          sourceText("error.voice.cloud.keyRequired", { provider: VOICE_KEY_PROVIDER_NAMES.elevenlabs }),
        ),
      });
    const id = randomUUID();
    const session = new ScribeRealtimeSession({
      url: scribeRealtimeUrl(language),
      apiKey,
      open: this.#openStreamSocket,
      onText: (text) => {
        if (this.#stream?.id === id) this.emit("streamTranscript", { streamId: id, text });
      },
    });
    this.#stream = { id, session, bytes: 0 };
    yield* Effect.tryPromise({ try: () => session.ready, catch: streamError }).pipe(
      Effect.tapError(() => Effect.sync(() => this.#endStream(id))),
      Effect.onInterrupt(() => Effect.sync(() => this.#endStream(id))),
    );
    return { streamId: id } satisfies VoiceStream;
  }).bind(this);

  readonly appendStream = Effect.fn("VoiceTranscription.appendStream")(function* (
    this: VoiceTranscriptionService,
    { streamId, pcm }: VoiceStreamAudio,
  ) {
    const stream = yield* this.#activeStream(streamId);
    stream.bytes += pcm.byteLength;
    if (stream.bytes > MAXIMUM_STREAM_BYTES) {
      this.#endStream(streamId);
      return yield* new VoiceOperationError({ cause: new Error(sourceText("error.voice.cloud.tooLong")) });
    }
    yield* Effect.try({ try: () => stream.session.append(pcm), catch: streamError });
  }).bind(this);

  readonly finishStream = Effect.fn("VoiceTranscription.finishStream")(function* (
    this: VoiceTranscriptionService,
    { streamId }: VoiceStream,
  ) {
    const stream = yield* this.#activeStream(streamId);
    const text = yield* Effect.tryPromise({ try: () => stream.session.finish(), catch: streamError }).pipe(
      Effect.ensuring(Effect.sync(() => this.#endStream(streamId))),
    );
    if (text.length > INPUT_LIMITS.messageText)
      return yield* new VoiceOperationError({ cause: new Error("The voice transcript is too long.") });
    return { text } satisfies VoiceTranscriptionResult;
  }).bind(this);

  cancelStream({ streamId }: VoiceStream): void {
    this.#endStream(streamId);
  }

  readonly removeRetiredModelFiles = Effect.fn("VoiceTranscription.removeRetiredModelFiles")(function* (
    this: VoiceTranscriptionService,
  ) {
    for (const modelId of LOCAL_VOICE_MODEL_IDS) yield* this.#models[modelId].removeRetiredFiles();
  }).bind(this);

  readonly shutdown = Effect.fn("VoiceTranscription.shutdown")(function* (this: VoiceTranscriptionService) {
    this.#endStream();
    this.#stopHost();
    for (const modelId of LOCAL_VOICE_MODEL_IDS) yield* this.#models[modelId].shutdown();
    yield* Scope.close(this.#scope, Exit.void);
  }, Effect.uninterruptible).bind(this);

  #status(modelId: VoiceModelId): Effect.Effect<VoiceModelStatus, VoiceOperationError> {
    if (!isLocalVoiceModelId(modelId)) return Effect.succeed(this.#cloudStatus(modelId));
    const missing = this.#runtimeMissing(modelId);
    return missing ? Effect.succeed(missing) : this.#models[modelId].getStatus();
  }

  #cloudStatus(modelId: CloudVoiceModelId): VoiceModelStatus {
    const provider = cloudProvider(modelId);
    return this.#apiKeys[provider].get()
      ? { modelId, phase: "ready", progress: null, message: null }
      : {
          modelId,
          phase: "missing",
          progress: null,
          message: sourceText("error.voice.cloud.keyRequired", { provider: VOICE_KEY_PROVIDER_NAMES[provider] }),
        };
  }

  readonly #transcribeMeetAtScribe = Effect.fn("VoiceTranscription.transcribeMeetAtScribe")(function* (
    this: VoiceTranscriptionService,
    pcm: Uint8Array,
  ) {
    const apiKey = this.#apiKeys.elevenlabs.get();
    if (!apiKey)
      return yield* new VoiceOperationError({
        cause: new Error(
          sourceText("error.voice.cloud.keyRequired", { provider: VOICE_KEY_PROVIDER_NAMES.elevenlabs }),
        ),
      });
    if (!(yield* this.#hasSpeech(pcm))) return { text: "" };
    if (this.#apiKeys.elevenlabs.get() !== apiKey) return yield* streamError(new Error("Speech provider changed."));
    const text = yield* Effect.acquireUseRelease(
      Effect.try({
        try: () =>
          new ScribeRealtimeSession({
            url: scribeRealtimeUrl(AUTOMATIC_VOICE_LANGUAGE),
            apiKey,
            open: this.#openStreamSocket,
            onText: () => undefined,
          }),
        catch: streamError,
      }),
      (session) =>
        Effect.tryPromise({
          try: async () => {
            await session.ready;
            for (let offset = 0; offset < pcm.byteLength; offset += BYTES_PER_SECOND)
              session.append(pcm.subarray(offset, offset + BYTES_PER_SECOND));
            return session.finish();
          },
          catch: streamError,
        }),
      (session) => Effect.sync(() => session.cancel()),
    );
    if (text.length > INPUT_LIMITS.messageText)
      return yield* new VoiceOperationError({ cause: new Error("The voice transcript is too long.") });
    return { text };
  });

  #transcribeAtGroq(
    audio: Uint8Array,
    modelId: GroqVoiceModelId,
    language: VoiceSettings["language"],
  ): Effect.Effect<VoiceTranscriptionResult, VoiceOperationError> {
    const apiKey = this.#apiKeys.groq.get();
    if (!apiKey)
      return Effect.fail(
        new VoiceOperationError({
          cause: new Error(sourceText("error.voice.cloud.keyRequired", { provider: VOICE_KEY_PROVIDER_NAMES.groq })),
        }),
      );
    const startedAt = Date.now();
    const audioSeconds = (Math.max(0, audio.byteLength - WAV_HEADER_BYTES) / BYTES_PER_SECOND).toFixed(1);
    const upload = transcribeRecording(
      this.#fetch,
      { address: GROQ_API_ADDRESS, apiKey },
      GROQ_MODELS[modelId],
      audio,
      language,
      { label: "Groq", refused: groqRefusal },
    ).pipe(
      Effect.flatMap((result) =>
        result.text.length > INPUT_LIMITS.messageText
          ? Effect.fail(new VoiceOperationError({ cause: new Error("The voice transcript is too long.") }))
          : Effect.succeed(result),
      ),
      Effect.tap(() =>
        Effect.sync(() =>
          logger.info(`Groq transcription of ${audioSeconds}s completed in ${Date.now() - startedAt}ms.`),
        ),
      ),
    );
    return this.#hasSpeech(audio.slice(WAV_HEADER_BYTES)).pipe(
      Effect.flatMap((speech) => {
        if (!speech) return Effect.succeed({ text: "" });
        if (this.#apiKeys.groq.get() !== apiKey)
          return Effect.fail(
            new VoiceOperationError({ cause: new Error(sourceText("error.voice.transcriptionFailed")) }),
          );
        return upload;
      }),
    );
  }

  #loadInAdvance(modelId: LocalVoiceModelId): Effect.Effect<void> {
    if (this.#isLoaded(modelId)) return Effect.void;
    const startedAt = Date.now();
    return this.#queue
      .withPermit(
        Effect.acquireUseRelease(
          Effect.sync(() => {
            this.#busy = true;
          }),
          () =>
            Effect.suspend(() => {
              const { modelId: selected, language } = this.#preferences.get();
              if (selected !== modelId || this.#isLoaded(modelId)) return Effect.void;
              return this.#request(new Uint8Array(0), modelId, language).pipe(
                Effect.tap(() =>
                  Effect.sync(() => logger.info(`Dictation model loaded in advance in ${Date.now() - startedAt}ms.`)),
                ),
                Effect.catch((error) =>
                  Effect.sync(() =>
                    logger.warn("Could not load the dictation model in advance.", errorCategory(error.cause)),
                  ),
                ),
              );
            }),
          () =>
            Effect.sync(() => {
              this.#busy = false;
            }),
        ),
      )
      .pipe(Effect.forkIn(this.#scope, { startImmediately: true }), Effect.asVoid);
  }

  #isLoaded(modelId: LocalVoiceModelId): boolean {
    return this.#host !== null && this.#hostModelId === modelId;
  }

  #activeStream(streamId: string): Effect.Effect<ActiveStream, VoiceOperationError> {
    const stream = this.#stream;
    if (stream?.id === streamId) return Effect.succeed(stream);
    return Effect.fail(new VoiceOperationError({ cause: new Error(sourceText("error.voice.cloud.streamEnded")) }));
  }

  #endStream(streamId?: string): void {
    const stream = this.#stream;
    if (!stream || (streamId !== undefined && stream.id !== streamId)) return;
    this.#stream = null;
    stream.session.cancel();
  }

  hasLocalRuntime(): boolean {
    return existsSync(this.#addonPath);
  }

  #runtimeMissing(modelId: LocalVoiceModelId): VoiceModelStatus | null {
    if (this.hasLocalRuntime()) return null;
    const status: VoiceModelStatus = { modelId, phase: "error", progress: null, message: RUNTIME_UNAVAILABLE_MESSAGE };
    this.emit("modelStatus", status);
    return status;
  }

  #request(
    pcm: Uint8Array,
    modelId: LocalVoiceModelId,
    language: VoiceSettings["language"],
  ): Effect.Effect<string, VoiceOperationError> {
    return this.#ask(
      {
        addonPath: this.#addonPath,
        modelDirectory: this.#models[modelId].directory,
        engine: MODEL_ENGINES[modelId],
        language: hostLanguage(modelId, language),
        leadingSilenceSamples: LEADING_SILENCE_SAMPLES[modelId],
        numThreads: HOST_THREADS,
        sessionConfig: TRANSCRIPTION_SESSION_CONFIGS[modelId],
        speechDetector: this.#speechDetector,
        pcm,
      },
      modelId,
      Math.max(
        TRANSCRIPTION_TIMEOUT_MS,
        (pcm.byteLength / BYTES_PER_SECOND) * TRANSCRIPTION_TIMEOUT_PER_AUDIO_SECOND_MS,
      ),
    ).pipe(
      Effect.flatMap((answer) =>
        "text" in answer
          ? Effect.succeed(answer.text)
          : Effect.fail(new VoiceOperationError({ cause: new HostFailure("inference-failed") })),
      ),
    );
  }

  #hasSpeech(pcm: Uint8Array): Effect.Effect<boolean> {
    if (!existsSync(this.#addonPath) || !existsSync(this.#speechDetector)) return Effect.succeed(true);
    return this.#ask(
      { addonPath: this.#addonPath, speechDetector: this.#speechDetector, pcm },
      null,
      Math.max(SPEECH_CHECK_TIMEOUT_MS, (pcm.byteLength / BYTES_PER_SECOND) * SPEECH_CHECK_TIMEOUT_PER_AUDIO_SECOND_MS),
    ).pipe(
      Effect.map((answer) => !("speech" in answer) || answer.speech),
      Effect.tapError((error) =>
        Effect.sync(() =>
          logger.warn("The speech check failed, so the recording is transcribed.", errorCategory(error.cause)),
        ),
      ),
      Effect.orElseSucceed(() => true),
    );
  }

  #ask(
    question: HostQuestion,
    modelId: LocalVoiceModelId | null,
    timeoutMs: number,
  ): Effect.Effect<HostAnswer, VoiceOperationError> {
    return Effect.callback<HostAnswer, VoiceOperationError>((resume) => {
      this.#cancelIdleStop();
      if (modelId !== null && this.#hostModelId !== modelId) this.#stopHost();
      const host = this.#ensureHost();
      if (modelId !== null) this.#hostModelId = modelId;
      const id = this.#nextRequestId++;
      let settled = false;
      this.#pending = {
        id,
        settle: (result) => {
          settled = true;
          resume(result);
        },
      };
      host.send({ ...question, id });
      return Effect.sync(() => {
        if (this.#pending?.id === id) this.#pending = null;
        if (!settled) this.#stopHost();
      });
    }).pipe(
      Effect.timeoutOrElse({
        duration: timeoutMs,
        orElse: () =>
          Effect.fail(new VoiceOperationError({ cause: new Error(sourceText("error.voice.transcriptionTimedOut")) })),
      }),
      Effect.ensuring(Effect.sync(() => this.#scheduleIdleStop())),
    );
  }

  #ensureHost(): VoiceTranscriptionHostProcess {
    if (this.#host) return this.#host;
    const host = this.#spawnHost();
    this.#host = host;
    host.onResponse((response) => {
      if (this.#host !== host) return;
      if ("detail" in response) logger.warn("The voice host could not load the voice runtime.", response.detail);
      this.#settle(response.id, responseResult(response));
    });
    host.onExit(() => {
      if (this.#host !== host) return;
      this.#host = null;
      this.#hostModelId = null;
      this.#cancelIdleStop();
      const pending = this.#pending;
      if (pending)
        this.#settle(pending.id, Effect.fail(new VoiceOperationError({ cause: new HostFailure("host-exited") })));
    });
    return host;
  }

  #settle(id: number, result: Effect.Effect<HostAnswer, VoiceOperationError>): void {
    const pending = this.#pending;
    if (pending?.id !== id) return;
    this.#pending = null;
    pending.settle(result);
  }

  #scheduleIdleStop(): void {
    this.#cancelIdleStop();
    if (!this.#host) return;
    this.#idleTimer = setTimeout(
      () => this.#stopHost(),
      this.#hostModelId === null ? SPEECH_CHECK_IDLE_MS : RECOGNIZER_IDLE_MS,
    );
    this.#idleTimer.unref();
  }

  #cancelIdleStop(): void {
    if (this.#idleTimer) clearTimeout(this.#idleTimer);
    this.#idleTimer = null;
  }

  #endHost(): Effect.Effect<void> {
    const host = this.#host;
    if (!host) return Effect.void;
    return Effect.callback<void>((resume) => {
      host.onExit(() => resume(Effect.void));
      this.#stopHost();
    });
  }

  #stopHost(): void {
    this.#cancelIdleStop();
    const host = this.#host;
    this.#host = null;
    this.#hostModelId = null;
    host?.kill();
  }
}

function groqRefusal(status: number): string | null {
  const provider = VOICE_KEY_PROVIDER_NAMES.groq;
  if (status === 401 || status === 403) return sourceText("error.voice.cloud.keyRejected", { provider });
  if (status === 429) return sourceText("error.voice.cloud.rateLimited", { provider });
  return null;
}

function cloudProvider(modelId: CloudVoiceModelId): DictationKeyProvider {
  return CLOUD_MODELS.find((model) => model.id === modelId)?.provider ?? "elevenlabs";
}

function responseResult(response: VoiceTranscriptionResponse): Effect.Effect<HostAnswer, VoiceOperationError> {
  if ("error" in response) return Effect.fail(new VoiceOperationError({ cause: new HostFailure(response.error) }));
  return Effect.succeed(response);
}

function streamError(cause: unknown): VoiceOperationError {
  return new VoiceOperationError({
    cause:
      cause instanceof VoiceStreamFailure
        ? new Error(cause.message)
        : new Error(sourceText("error.voice.transcriptionFailed")),
  });
}

function errorCategory(error: unknown): "unknown" | "timeout" | VoiceTranscriptionFailure | "host-exited" {
  if (error instanceof HostFailure) return error.category;
  if (!(error instanceof Error)) return "unknown";
  if (error.message === sourceText("error.voice.transcriptionTimedOut")) return "timeout";
  return "inference-failed";
}

function userFacingError(error: unknown): Error {
  if (error instanceof Error && error.message === sourceText("error.voice.transcriptionTimedOut")) return error;
  if (error instanceof HostFailure && error.category === "runtime-unavailable") {
    return new Error(sourceText("error.voice.runtimeLoadFailed"));
  }
  if (error instanceof HostFailure && error.category === "not-understood")
    return new Error(sourceText("error.voice.notUnderstood"));
  return new Error(sourceText("error.voice.transcriptionFailed"));
}
