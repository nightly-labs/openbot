import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  cloudSpeechModel,
  type ElevenLabsSpeechVoice,
  isLocalSpeechModelId,
  KOKORO_SPEECH_MODEL_ID,
  LOCAL_SPEECH_MODEL_IDS,
  type LocalSpeechModelId,
  localSpeechModel,
  localSpeechModelReads,
  SPEECH_MODEL_ID,
  SPEECH_VOICES,
  type SpeechAudio,
  type SpeechInput,
  type SpeechLanguage,
  type SpeechModelId,
  type SpeechModelStatus,
  type SpeechSettings,
  type SpeechSpeed,
  type SpeechVoice,
  speechVoiceGender,
  VOICE_KEY_PROVIDER_NAMES,
  type VoiceGender,
  type XaiSpeechVoice,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Exit, Scope, Semaphore } from "effect";
import type { SpeechPreferenceStore } from "./speech-preference-store";
import { savedKeyError, type VoiceApiKeyStore } from "./voice-api-key-store";
import { type SpeechFetch, speakInCloud } from "./voice-cloud-speech";
import {
  SPEECH_HOST_THREADS,
  SPEECH_SESSION_CONFIG,
  VOICE_RUNTIME_ADDON,
  VoiceModelService,
  VoiceOperationError,
} from "./voice-model-service";
import type {
  VoiceSpeechEngine,
  VoiceSpeechFailure,
  VoiceSpeechHostProcess,
  VoiceSpeechResponse,
} from "./voice-speech-protocol";

const logger = createOpenBotLogger("voice-speech-service");

const SPEECH_TIMEOUT_MS = 120_000;
const HOST_IDLE_MS = 60_000;

const ELEVENLABS_VOICES_BY_GENDER = {
  female: ["alice", "jessica", "sarah"],
  male: ["chris", "eric", "george"],
} as const satisfies Record<VoiceGender, readonly ElevenLabsSpeechVoice[]>;

const XAI_VOICES_BY_GENDER = {
  female: ["eve", "ara"],
  male: ["leo", "rex"],
} as const satisfies Record<VoiceGender, readonly XaiSpeechVoice[]>;

const SPEECH_ENGINES: Record<LocalSpeechModelId, VoiceSpeechEngine> = {
  [SPEECH_MODEL_ID]: "supertonic",
  [KOKORO_SPEECH_MODEL_ID]: "kokoro",
};

const KOKORO_SPEAKERS: Record<SpeechVoice, number> = {
  F1: 3,
  F2: 4,
  F3: 5,
  F4: 6,
  F5: 7,
  M1: 58,
  M2: 59,
  M3: 60,
  M4: 61,
  M5: 62,
};

function speakerFor(modelId: LocalSpeechModelId, voice: SpeechVoice): number {
  return modelId === KOKORO_SPEECH_MODEL_ID ? KOKORO_SPEAKERS[voice] : SPEECH_VOICES.indexOf(voice);
}

function voiceForGender<Voice>(voices: Record<VoiceGender, readonly Voice[]>, voice: SpeechVoice): Voice {
  const choices = voices[speechVoiceGender(voice)];
  const chosen = choices[(Number(voice.slice(1)) - 1) % choices.length];
  if (chosen === undefined) throw new Error("Empty voice list.");
  return chosen;
}

interface VoiceSpeechEvents {
  modelStatus: [status: SpeechModelStatus];
}

interface VoiceSpeechServiceOptions {
  resourcesRoot: string;
  modelDirectories: Record<LocalSpeechModelId, string>;
  preferences: SpeechPreferenceStore;
  spawnHost: () => VoiceSpeechHostProcess;
  apiKeys: { elevenlabs: VoiceApiKeyStore; xai: VoiceApiKeyStore };
  fetch?: SpeechFetch;
  modelFetch?: SpeechFetch;
}

class HostFailure extends Error {
  constructor(readonly category: VoiceSpeechFailure | "host-exited") {
    super(category);
  }
}

interface LocalSpeechInput extends SpeechInput {
  language: SpeechLanguage;
  selectionSpeed?: SpeechSpeed;
}

type ModelSpeechInput = Omit<LocalSpeechInput, "language"> & { language: string };

interface PendingRequest {
  id: number;
  settle: (result: Effect.Effect<SpeechAudio, VoiceOperationError>) => void;
}

export class VoiceSpeechService extends EventEmitter<VoiceSpeechEvents> {
  readonly #scope = Scope.makeUnsafe();
  readonly #addonPath: string;
  readonly #models: ReadonlyMap<LocalSpeechModelId, VoiceModelService<LocalSpeechModelId>>;
  readonly #preferences: SpeechPreferenceStore;
  readonly #spawnHost: () => VoiceSpeechHostProcess;
  readonly #apiKeys: VoiceSpeechServiceOptions["apiKeys"];
  readonly #fetch: SpeechFetch;
  readonly #requests = Semaphore.makeUnsafe(1);
  #host: VoiceSpeechHostProcess | null = null;
  #pending: PendingRequest | null = null;
  #localModelRequests = 0;
  #nextRequestId = 1;
  #idleTimer: NodeJS.Timeout | null = null;

  constructor(options: VoiceSpeechServiceOptions) {
    super();
    this.#addonPath = join(options.resourcesRoot, "runtime", VOICE_RUNTIME_ADDON);
    this.#preferences = options.preferences;
    this.#spawnHost = options.spawnHost;
    this.#apiKeys = options.apiKeys;
    this.#fetch = options.fetch ?? fetch;
    const modelFetch = options.modelFetch ?? options.fetch;
    this.#models = new Map(
      LOCAL_SPEECH_MODEL_IDS.map((modelId) => {
        const model = new VoiceModelService<LocalSpeechModelId>({
          modelId,
          directory: options.modelDirectories[modelId],
          ...(modelFetch === undefined ? {} : { fetch: modelFetch }),
        });
        model.on("status", (status) => {
          if (this.#preferences.get().modelId === modelId) this.emit("modelStatus", status);
        });
        return [modelId, model];
      }),
    );
  }

  getSettings(): SpeechSettings {
    return this.#preferences.get();
  }

  readonly setSettings = Effect.fn("VoiceSpeech.setSettings")(function* (
    this: VoiceSpeechService,
    settings: SpeechSettings,
  ) {
    const before = this.#preferences.get().modelId;
    const saved = yield* this.#preferences.set(settings);
    if (saved.modelId !== before) {
      const previous = this.#localModel(before);
      const neededBySelection = before === SPEECH_MODEL_ID && this.#localModelRequests > 0;
      if (previous && !neededBySelection) yield* previous.cancel();
      yield* this.announceStatus();
    }
    return saved;
  }).bind(this);

  readonly getModelStatus = Effect.fn("VoiceSpeech.getModelStatus")(function* (this: VoiceSpeechService) {
    return this.#cloudStatus() ?? this.#runtimeMissing() ?? (yield* this.#selectedModel().getStatus());
  }).bind(this);

  readonly announceStatus = Effect.fn("VoiceSpeech.announceStatus")(function* (this: VoiceSpeechService) {
    const status = yield* this.getModelStatus();
    this.emit("modelStatus", status);
    return status;
  }).bind(this);

  readonly setXaiApiKey = Effect.fn("VoiceSpeech.setXaiApiKey")(function* (
    this: VoiceSpeechService,
    key: string | null,
  ) {
    yield* this.#apiKeys.xai
      .set(key)
      .pipe(Effect.mapError(({ cause }) => new VoiceOperationError({ cause: savedKeyError(cause, "xai") })));
    return yield* this.announceStatus();
  }).bind(this);

  readonly prepareLocalModel = Effect.fn("VoiceSpeech.prepareLocalModel")(function* (
    this: VoiceSpeechService,
    onDownload: () => void,
  ) {
    if (this.#runtimeMissing(SPEECH_MODEL_ID)) return "runtime" as const;
    const model = this.#localService(SPEECH_MODEL_ID);
    const local = yield* model.getStatus();
    if (local.phase === "ready") return "ready" as const;
    onDownload();
    const status = yield* Effect.acquireUseRelease(
      Effect.sync(() => {
        this.#localModelRequests++;
      }),
      () => model.prepare(),
      () =>
        Effect.sync(() => {
          this.#localModelRequests--;
        }),
    );
    return status.phase === "ready" ? ("ready" as const) : ("model" as const);
  }).bind(this);

  readonly downloadModel = Effect.fn("VoiceSpeech.downloadModel")(function* (this: VoiceSpeechService) {
    return this.#cloudStatus() ?? this.#runtimeMissing() ?? (yield* this.#selectedModel().prepare());
  }).bind(this);

  readonly cancelModelDownload = Effect.fn("VoiceSpeech.cancelModelDownload")(function* (this: VoiceSpeechService) {
    return this.#cloudStatus() ?? this.#runtimeMissing() ?? (yield* this.#selectedModel().cancel());
  }).bind(this);

  readonly removeModel = Effect.fn("VoiceSpeech.removeModel")(function* (this: VoiceSpeechService) {
    const model = this.#selectedModel();
    const removed = yield* this.#requests.withPermit(model.remove(Effect.suspend(() => this.#endHost())));
    return this.#cloudStatus() ?? removed;
  }).bind(this);

  readonly speak = Effect.fn("VoiceSpeech.speak")(function* (this: VoiceSpeechService, input: SpeechInput) {
    const settings = this.#preferences.get();
    if (input.localOnly && !isLocalSpeechModelId(settings.modelId))
      return yield* new VoiceOperationError({ cause: new Error(sourceText("error.voice.speech.failed")) });
    const cloud = cloudSpeechModel(settings.modelId);
    if (cloud) {
      const key = this.#apiKeys[cloud.provider].get();
      if (!key)
        return yield* new VoiceOperationError({
          cause: new Error(
            sourceText("error.voice.cloud.keyRequired", { provider: VOICE_KEY_PROVIDER_NAMES[cloud.provider] }),
          ),
        });
      const startedAt = Date.now();
      return yield* speakInCloud(this.#fetch, {
        model: cloud,
        key,
        text: input.text,
        language: input.language,
        elevenLabsVoice: input.voice
          ? voiceForGender(ELEVENLABS_VOICES_BY_GENDER, input.voice)
          : settings.elevenLabsVoice,
        xaiVoice: input.voice ? voiceForGender(XAI_VOICES_BY_GENDER, input.voice) : settings.xaiVoice,
      }).pipe(
        Effect.tapError(() =>
          Effect.sync(() =>
            logger.warn(
              `${cloud.provider} speech of ${input.text.length} characters failed after ${Date.now() - startedAt}ms.`,
            ),
          ),
        ),
      );
    }
    const model = this.#selectedModel();
    const info = localSpeechModel(model.modelId);
    if (!info || !localSpeechModelReads(info, input.language))
      return yield* new VoiceOperationError({ cause: new Error(sourceText("error.voice.speech.failed")) });
    return yield* this.#speakWith(model, { ...input, language: input.language ?? "" });
  }).bind(this);

  readonly speakLocal = Effect.fn("VoiceSpeech.speakLocal")(function* (
    this: VoiceSpeechService,
    input: LocalSpeechInput,
  ) {
    return yield* this.#speakWith(this.#localService(SPEECH_MODEL_ID), input);
  }).bind(this);

  readonly #speakWith = Effect.fn("VoiceSpeech.speakWith")(function* (
    this: VoiceSpeechService,
    model: VoiceModelService<LocalSpeechModelId>,
    input: ModelSpeechInput,
  ) {
    const speakerId = speakerFor(model.modelId, input.voice ?? this.#preferences.get().voice);
    const startedAt = Date.now();
    const speech = Effect.gen({ self: this }, function* () {
      const status = this.#runtimeMissing(model.modelId) ?? (yield* model.getStatus());
      if (status.phase !== "ready")
        return yield* new VoiceOperationError({
          cause: new Error(status.message ?? sourceText("error.voice.speech.modelRequired")),
        });
      return yield* this.#request(model, input, speakerId).pipe(
        Effect.mapError((error) => {
          logger.error(
            `Speech of ${input.text.length} characters failed after ${Date.now() - startedAt}ms.`,
            errorCategory(error.cause),
          );
          return new VoiceOperationError({ cause: userFacingError(error.cause) });
        }),
      );
    });
    return yield* this.#requests
      .withPermit(speech)
      .pipe(
        Effect.tap((audio) =>
          Effect.sync(() =>
            logger.info(
              `Speech of ${input.text.length} characters (${(audio.pcm.byteLength / 2 / audio.sampleRate).toFixed(1)}s) completed in ${Date.now() - startedAt}ms.`,
            ),
          ),
        ),
      );
  }).bind(this);

  readonly warm = Effect.fn("VoiceSpeech.warm")(function* (this: VoiceSpeechService) {
    const model = this.#localModel(this.#preferences.get().modelId);
    if (!model) return;
    const startedAt = Date.now();
    yield* this.#requests.withPermit(
      Effect.gen({ self: this }, function* () {
        if (this.#preferences.get().modelId !== model.modelId) return;
        const status = this.#runtimeMissing(model.modelId) ?? (yield* model.getStatus());
        if (status.phase !== "ready") return;
        yield* this.#request(model, { text: "", language: "en" }, 0, true).pipe(
          Effect.tap(() => Effect.sync(() => logger.info(`Speech model loaded in ${Date.now() - startedAt}ms.`))),
          Effect.catch((error) =>
            Effect.sync(() => logger.warn("Could not load the speech model in advance.", errorCategory(error.cause))),
          ),
        );
      }),
    );
  }).bind(this);

  readonly shutdown = Effect.fn("VoiceSpeech.shutdown")(function* (this: VoiceSpeechService) {
    this.#stopHost();
    for (const model of this.#models.values()) yield* model.shutdown();
    yield* Scope.close(this.#scope, Exit.void);
  }, Effect.uninterruptible).bind(this);

  #localModel(modelId: SpeechModelId): VoiceModelService<LocalSpeechModelId> | undefined {
    return isLocalSpeechModelId(modelId) ? this.#models.get(modelId) : undefined;
  }

  #localService(modelId: LocalSpeechModelId): VoiceModelService<LocalSpeechModelId> {
    const model = this.#models.get(modelId);
    if (!model) throw new Error("No local speech model.");
    return model;
  }

  #selectedModel(): VoiceModelService<LocalSpeechModelId> {
    const { modelId } = this.#preferences.get();
    return this.#localService(isLocalSpeechModelId(modelId) ? modelId : SPEECH_MODEL_ID);
  }

  #cloudStatus(): SpeechModelStatus | null {
    const { modelId } = this.#preferences.get();
    const cloud = cloudSpeechModel(modelId);
    if (!cloud) return null;
    return this.#apiKeys[cloud.provider].get()
      ? { modelId, phase: "ready", progress: 100, message: null }
      : {
          modelId,
          phase: "missing",
          progress: null,
          message: sourceText("error.voice.cloud.keyRequired", {
            provider: VOICE_KEY_PROVIDER_NAMES[cloud.provider],
          }),
        };
  }

  #runtimeMissing(modelId: LocalSpeechModelId = this.#selectedModel().modelId): SpeechModelStatus | null {
    if (existsSync(this.#addonPath)) return null;
    const status: SpeechModelStatus = {
      modelId,
      phase: "error",
      progress: null,
      message: sourceText("error.voice.speech.runtimeUnavailable"),
    };
    if (this.#preferences.get().modelId === modelId) this.emit("modelStatus", status);
    return status;
  }

  #request(
    model: VoiceModelService<LocalSpeechModelId>,
    input: ModelSpeechInput,
    speakerId: number,
    loadOnly = false,
  ): Effect.Effect<SpeechAudio, VoiceOperationError> {
    return Effect.callback<SpeechAudio, VoiceOperationError>((resume) => {
      this.#cancelIdleStop();
      const host = this.#ensureHost();
      const id = this.#nextRequestId++;
      let settled = false;
      this.#pending = {
        id,
        settle: (result) => {
          settled = true;
          resume(result);
        },
      };
      host.send({
        id,
        engine: SPEECH_ENGINES[model.modelId],
        addonPath: this.#addonPath,
        modelDirectory: model.directory,
        text: input.text,
        language: input.language,
        startOfVoiceReply: input.startOfVoiceReply === true,
        ...(input.selectionSpeed !== undefined ? { selectionSpeed: input.selectionSpeed } : {}),
        speakerId,
        loadOnly,
        numThreads: SPEECH_HOST_THREADS,
        sessionConfig: SPEECH_SESSION_CONFIG,
      });
      return Effect.sync(() => {
        if (this.#pending?.id === id) this.#pending = null;
        if (!settled) this.#stopHost();
      });
    }).pipe(
      Effect.timeoutOrElse({
        duration: SPEECH_TIMEOUT_MS,
        orElse: () =>
          Effect.fail(new VoiceOperationError({ cause: new Error(sourceText("error.voice.speech.timedOut")) })),
      }),
      Effect.ensuring(Effect.sync(() => this.#scheduleIdleStop())),
    );
  }

  #ensureHost(): VoiceSpeechHostProcess {
    if (this.#host) return this.#host;
    const host = this.#spawnHost();
    this.#host = host;
    host.onResponse((response) => {
      if (this.#host !== host) return;
      this.#settle(response.id, responseResult(response));
    });
    host.onExit(() => {
      if (this.#host !== host) return;
      this.#host = null;
      this.#cancelIdleStop();
      const pending = this.#pending;
      if (pending)
        this.#settle(pending.id, Effect.fail(new VoiceOperationError({ cause: new HostFailure("host-exited") })));
    });
    return host;
  }

  #settle(id: number, result: Effect.Effect<SpeechAudio, VoiceOperationError>): void {
    const pending = this.#pending;
    if (pending?.id !== id) return;
    this.#pending = null;
    pending.settle(result);
  }

  #scheduleIdleStop(): void {
    this.#cancelIdleStop();
    if (!this.#host) return;
    this.#idleTimer = setTimeout(() => this.#stopHost(), HOST_IDLE_MS);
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
    host?.kill();
  }
}

function responseResult(response: VoiceSpeechResponse): Effect.Effect<SpeechAudio, VoiceOperationError> {
  if ("error" in response) return Effect.fail(new VoiceOperationError({ cause: new HostFailure(response.error) }));
  return Effect.succeed({ pcm: response.pcm, sampleRate: response.sampleRate });
}

function errorCategory(error: unknown): VoiceSpeechFailure | "host-exited" | "timeout" | "unknown" {
  if (error instanceof HostFailure) return error.category;
  if (error instanceof Error && error.message === sourceText("error.voice.speech.timedOut")) return "timeout";
  return "unknown";
}

function userFacingError(error: unknown): Error {
  if (error instanceof Error && error.message === sourceText("error.voice.speech.timedOut")) return error;
  if (error instanceof HostFailure && error.category === "runtime-unavailable")
    return new Error(sourceText("error.voice.speech.runtimeUnavailable"));
  return new Error(sourceText("error.voice.speech.failed"));
}
