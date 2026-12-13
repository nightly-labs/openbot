import {
  decodeHostDecisionSettings,
  EMPTY_HOST_DECISION_SETTINGS,
  type HostDecisionSettings,
  isHostDecisionSettings,
} from "@openbot/contracts/ipc";
import { Effect, Result, Semaphore } from "effect";
import { isMissingFileError } from "../backend/file-errors";
import { type PreferenceFileFailure, readPreferenceFile, writePreferenceFile } from "./preference-file";

export class ServerDecisionPreferenceStore {
  readonly #path: string;
  #settings: HostDecisionSettings = EMPTY_HOST_DECISION_SETTINGS;
  #writes = Semaphore.makeUnsafe(1);
  readonly #listeners = new Set<(settings: HostDecisionSettings) => void>();

  constructor(path: string) {
    this.#path = path;
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return Effect.gen({ self: this }, function* () {
      const loaded = yield* Effect.result(
        readPreferenceFile(
          this.#path,
          (parsed): HostDecisionSettings => (isHostDecisionSettings(parsed) ? parsed : EMPTY_HOST_DECISION_SETTINGS),
        ),
      );
      if (Result.isSuccess(loaded)) this.#settings = loaded.success;
      else if (!isMissingFileError(loaded.failure.cause) && !(loaded.failure.cause instanceof SyntaxError))
        return yield* loaded.failure;
    });
  }

  get(): HostDecisionSettings {
    return { ...this.#settings };
  }

  onChange(listener: (settings: HostDecisionSettings) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  readonly set = Effect.fn("ServerDecisionPreference.set")((settings: HostDecisionSettings) =>
    Effect.gen({ self: this }, function* () {
      const next: HostDecisionSettings = { ...settings, version: 1 };
      if (sameDecisionSettings(this.#settings, next)) return this.get();
      return yield* this.#writes.withPermit(
        Effect.uninterruptible(
          writePreferenceFile(this.#path, next).pipe(
            Effect.map(() => {
              this.#settings = next;
              const current = this.get();
              for (const listener of this.#listeners) listener(current);
              return current;
            }),
          ),
        ),
      );
    }),
  );
}

function sameDecisionSettings(a: HostDecisionSettings, b: HostDecisionSettings): boolean {
  return (
    a.enabled === b.enabled &&
    a.provider === b.provider &&
    a.model === b.model &&
    a.threshold === b.threshold &&
    a.timeoutMs === b.timeoutMs &&
    a.fallback === b.fallback
  );
}

export function parseServerDecisionSettings(value: unknown): HostDecisionSettings {
  return decodeHostDecisionSettings(value);
}
