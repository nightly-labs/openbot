import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  cloudSpeechModel,
  type ElevenLabsSpeechVoice,
  SPEECH_MODEL_ID,
  SPEECH_VOICES,
  type SpeechAudio,
  type SpeechInput,
  type SpeechLanguage,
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
import type { VoiceSpeechFailure, VoiceSpeechHostProcess, VoiceSpeechResponse } from "./voice-speech-protocol";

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
  modelDirectory: string;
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

interface PendingRequest {
  id: number;
  settle: (result: Effect.Effect<SpeechAudio, VoiceOperationError>) => void;
}

export class VoiceSpeechService extends EventEmitter<VoiceSpeechEvents> {
  readonly #scope = Scope.makeUnsafe();
  readonly #addonPath: string;
  readonly #model: VoiceModelService<typeof SPEECH_MODEL_ID>;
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
    this.#model = new VoiceModelService({
      modelId: SPEECH_MODEL_ID,
      directory: options.modelDirectory,
      ...(modelFetch === undefined ? {} : { fetch: modelFetch }),
    });
    this.#model.on("status", (status) => {
      if (this.#preferences.get().modelId === SPEECH_MODEL_ID) this.emit("modelStatus", status);
    });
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
      if (before === SPEECH_MODEL_ID && !this.#localModelRequests) yield* this.#model.cancel();
      yield* this.announceStatus();
    }
    return saved;
  }).bind(this);

  readonly getModelStatus = Effect.fn("VoiceSpeech.getModelStatus")(function* (this: VoiceSpeechService) {
    return this.#cloudStatus() ?? this.#runtimeMissing() ?? (yield* this.#model.getStatus());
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
    if (this.#runtimeMissing()) return "runtime" as const;
    const local = yield* this.#model.getStatus();
    if (local.phase === "ready") return "ready" as const;
    onDownload();
    const status = yield* Effect.acquireUseRelease(
      Effect.sync(() => {
        this.#localModelRequests++;
      }),
      () => this.#model.prepare(),
      () =>
        Effect.sync(() => {
          this.#localModelRequests--;
        }),
    );
    return status.phase === "ready" ? ("ready" as const) : ("model" as const);
  }).bind(this);

  readonly downloadModel = Effect.fn("VoiceSpeech.downloadModel")(function* (this: VoiceSpeechService) {
    return this.#cloudStatus() ?? this.#runtimeMissing() ?? (yield* this.#model.prepare());
  }).bind(this);

  readonly cancelModelDownload = Effect.fn("VoiceSpeech.cancelModelDownload")(function* (this: VoiceSpeechService) {
    return this.#cloudStatus() ?? this.#runtimeMissing() ?? (yield* this.#model.cancel());
  }).bind(this);

  readonly removeModel = Effect.fn("VoiceSpeech.removeModel")(function* (this: VoiceSpeechService) {
    const removed = yield* this.#requests.withPermit(this.#model.remove(Effect.suspend(() => this.#endHost())));
    return this.#cloudStatus() ?? removed;
  }).bind(this);

  readonly speak = Effect.fn("VoiceSpeech.speak")(function* (this: VoiceSpeechService, input: SpeechInput) {
    const settings = this.#preferences.get();
    if (input.localOnly && settings.modelId !== SPEECH_MODEL_ID)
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
    const { language } = input;
    if (language === null)
      return yield* new VoiceOperationError({ cause: new Error(sourceText("error.voice.speech.failed")) });
    return yield* this.speakLocal({ ...input, language });
  }).bind(this);

  readonly speakLocal = Effect.fn("VoiceSpeech.speakLocal")(function* (
    this: VoiceSpeechService,
    input: LocalSpeechInput,
  ) {
    const speakerId = SPEECH_VOICES.indexOf(input.voice ?? this.#preferences.get().voice);
    const startedAt = Date.now();
    const speech = Effect.gen({ self: this }, function* () {
      const status = this.#runtimeMissing() ?? (yield* this.#model.getStatus());
      if (status.phase !== "ready")
        return yield* new VoiceOperationError({
          cause: new Error(status.message ?? sourceText("error.voice.speech.modelRequired")),
        });
      return yield* this.#request(input, speakerId).pipe(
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
    if (this.#preferences.get().modelId !== SPEECH_MODEL_ID) return;
    const startedAt = Date.now();
    yield* this.#requests.withPermit(
      Effect.gen({ self: this }, function* () {
        const status = yield* this.getModelStatus();
        if (status.phase !== "ready") return;
        yield* this.#request({ text: "", language: "en" }, 0, true).pipe(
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
    yield* this.#model.shutdown();
    yield* Scope.close(this.#scope, Exit.void);
  }, Effect.uninterruptible).bind(this);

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

  #runtimeMissing(): SpeechModelStatus | null {
    if (existsSync(this.#addonPath)) return null;
    const status: SpeechModelStatus = {
      modelId: SPEECH_MODEL_ID,
      phase: "error",
      progress: null,
      message: sourceText("error.voice.speech.runtimeUnavailable"),
    };
    if (this.#preferences.get().modelId === SPEECH_MODEL_ID) this.emit("modelStatus", status);
    return status;
  }

  #request(
    input: LocalSpeechInput,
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
        addonPath: this.#addonPath,
        modelDirectory: this.#model.directory,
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
