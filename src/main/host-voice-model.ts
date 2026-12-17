import {
  AUTOMATIC_VOICE_LANGUAGE,
  DEFAULT_VOICE_MODEL_ID,
  type HostVoiceModel,
  type HostVoiceModelChange,
  isLocalVoiceModelId,
  isMeetModelId,
  isVoiceModelId,
  type LocalVoiceModelId,
  type MeetModelId,
  VOICE_AUDIO_LIMITS,
  VOICE_MODELS,
  type VoiceModelStatus,
  type VoiceSettings,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { encodeVoiceServerWav } from "@openbot/contracts/voice-server";
import { Deferred, Effect } from "effect";
import { PreferenceStore } from "./preference-file";
import type { VoiceServerService } from "./voice-server-service";
import type { VoiceTranscriptionService } from "./voice-transcription-service";

type VoiceModelOperation<A> = Effect.Effect<A, { readonly cause: unknown }>;
type VoiceModelListener = (status: VoiceModelStatus) => void;

export interface VoiceModels {
  getModelStatuses(): VoiceModelOperation<VoiceModelStatus[]>;
  getSettings(): VoiceSettings;
  setSettings(settings: VoiceSettings): VoiceModelOperation<VoiceSettings>;
  downloadModel(modelId: LocalVoiceModelId): VoiceModelOperation<VoiceModelStatus>;
  cancelModelDownload(modelId: LocalVoiceModelId): VoiceModelOperation<VoiceModelStatus>;
  removeModel(modelId: LocalVoiceModelId): VoiceModelOperation<VoiceModelStatus>;
  on(event: "modelStatus", listener: VoiceModelListener): void;
  off(event: "modelStatus", listener: VoiceModelListener): void;
}

export function createMeetModels(
  path: string,
  voice: () => Pick<VoiceModels, "getModelStatuses">,
  server?: () => Pick<VoiceServerService, "meetModel">,
) {
  const preference = new PreferenceStore<{ modelId: MeetModelId }>({
    path,
    defaultValue: { modelId: DEFAULT_VOICE_MODEL_ID },
    decode: (value) =>
      isDynamicRecord(value) && value.version === 1 && isMeetModelId(value.modelId) ? { modelId: value.modelId } : null,
  });
  return {
    load: () => preference.load(),
    defaultModel: () => preference.get().modelId,
    save: (modelId: MeetModelId) => preference.set({ modelId }),
    available: () =>
      voice()
        .getModelStatuses()
        .pipe(
          Effect.map((statuses) => {
            const available: MeetModelId[] = VOICE_MODELS.filter((model) => {
              if (model.kind === "local" && model.retired) return false;
              const phase = statuses.find((status) => status.modelId === model.id)?.phase;
              return phase === "ready" || (model.id === DEFAULT_VOICE_MODEL_ID && phase === "missing");
            }).map((model) => model.id);
            const custom = server?.().meetModel();
            if (custom?.name) available.push(custom.id);
            return { available, serverModelName: custom?.name || null };
          }),
        ),
  };
}

export function transcribeMeet(
  voice: VoiceTranscriptionService,
  server: VoiceServerService,
  pcm: Uint8Array,
  modelId: MeetModelId,
) {
  const work = isVoiceModelId(modelId)
    ? voice.transcribe(pcm, modelId)
    : server.transcribe(encodeVoiceServerWav(pcm, VOICE_AUDIO_LIMITS.sampleRate), AUTOMATIC_VOICE_LANGUAGE, modelId);
  const transcript = work.pipe(Effect.map((result) => result.text));
  return isLocalVoiceModelId(modelId) ? transcript : transcript.pipe(Effect.timeout(15_000));
}

export class HostVoiceModelService {
  readonly #voice: VoiceModels;

  constructor(voice: VoiceModels) {
    this.#voice = voice;
  }

  readonly snapshot = Effect.fn("HostVoiceModel.snapshot")(function* (this: HostVoiceModelService) {
    const statuses = yield* this.#voice.getModelStatuses();
    return {
      modelId: this.#voice.getSettings().modelId,
      models: statuses.filter((status) => isLocalVoiceModelId(status.modelId)),
    } satisfies HostVoiceModel;
  }).bind(this);

  readonly change = Effect.fn("HostVoiceModel.change")(function* (
    this: HostVoiceModelService,
    { action, modelId }: HostVoiceModelChange,
  ) {
    if (action === "select") yield* this.#voice.setSettings({ ...this.#voice.getSettings(), modelId });
    else if (action === "download") yield* this.#download(modelId);
    else if (action === "cancel") yield* this.#voice.cancelModelDownload(modelId);
    else yield* this.#voice.removeModel(modelId);
    return yield* this.snapshot();
  }).bind(this);

  #download(modelId: LocalVoiceModelId): VoiceModelOperation<void> {
    return Effect.suspend(() => {
      const started = Deferred.makeUnsafe<void>();
      const listener: VoiceModelListener = (status) => {
        if (status.modelId === modelId && status.phase !== "missing") Deferred.doneUnsafe(started, Effect.void);
      };
      this.#voice.on("modelStatus", listener);
      return Effect.raceFirst(this.#voice.downloadModel(modelId).pipe(Effect.asVoid), Deferred.await(started)).pipe(
        Effect.ensuring(Effect.sync(() => this.#voice.off("modelStatus", listener))),
      );
    });
  }
}
