import {
  DEFAULT_VOICE_SETTINGS,
  isPreferredVoiceLanguages,
  isVoiceLanguage,
  isVoiceModelId,
  type VoiceSettings,
  type VoiceSettingsState,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Result, Semaphore } from "effect";
import { isMissingFileError } from "../backend/file-errors";
import { type PreferenceFileFailure, readPreferenceFile, writePreferenceFile } from "./preference-file";

export class VoicePreferenceStore {
  readonly #path: string;
  readonly #defaults: () => VoiceSettings;
  #settings: VoiceSettings | null = null;
  #writes = Semaphore.makeUnsafe(1);

  constructor(path: string, defaults: () => VoiceSettings = () => DEFAULT_VOICE_SETTINGS) {
    this.#path = path;
    this.#defaults = defaults;
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return Effect.gen({ self: this }, function* () {
      const loaded = yield* Effect.result(
        readPreferenceFile(this.#path, (parsed): VoiceSettings | null =>
          isDynamicRecord(parsed) &&
          parsed.version === 1 &&
          isVoiceModelId(parsed.modelId) &&
          isVoiceLanguage(parsed.language)
            ? {
                modelId: parsed.modelId,
                language: parsed.language,
                preferredLanguages: isPreferredVoiceLanguages(parsed.preferredLanguages)
                  ? [...parsed.preferredLanguages]
                  : null,
              }
            : null,
        ),
      );
      if (Result.isSuccess(loaded)) {
        if (loaded.success) this.#settings = loaded.success;
      } else if (!isMissingFileError(loaded.failure.cause) && !(loaded.failure.cause instanceof SyntaxError))
        return yield* loaded.failure;
    });
  }

  get(): VoiceSettingsState {
    return { ...(this.#settings ?? this.#defaults()), saved: this.#settings !== null };
  }

  readonly set = Effect.fn("VoicePreference.set")(function* (
    this: VoicePreferenceStore,
    { modelId, language, preferredLanguages }: VoiceSettings,
  ) {
    const saved = { modelId, language, preferredLanguages: preferredLanguages ? [...preferredLanguages] : null };
    yield* this.#writes.withPermit(
      Effect.uninterruptible(
        writePreferenceFile(this.#path, {
          version: 1,
          modelId,
          language,
          ...(saved.preferredLanguages ? { preferredLanguages: saved.preferredLanguages } : {}),
        }).pipe(
          Effect.tap(() =>
            Effect.sync(() => {
              this.#settings = saved;
            }),
          ),
        ),
      ),
    );
    return this.get();
  });
}
