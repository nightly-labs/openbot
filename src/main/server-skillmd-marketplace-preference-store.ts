import {
  EMPTY_HOST_SKILLMD_MARKETPLACE,
  type HostSkillmdMarketplace,
  isHostSkillmdMarketplace,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Result, Semaphore } from "effect";
import { isMissingFileError } from "../backend/file-errors";
import { type PreferenceFileFailure, readPreferenceFile, writePreferenceFile } from "./preference-file";

function storedSkillmdMarketplace(parsed: unknown): HostSkillmdMarketplace {
  return isHostSkillmdMarketplace(parsed) ? parsed : EMPTY_HOST_SKILLMD_MARKETPLACE;
}

export class ServerSkillmdMarketplacePreferenceStore {
  readonly #path: string;
  #setting: HostSkillmdMarketplace = EMPTY_HOST_SKILLMD_MARKETPLACE;
  #writes = Semaphore.makeUnsafe(1);
  readonly #listeners = new Set<(setting: HostSkillmdMarketplace) => void>();

  constructor(path: string) {
    this.#path = path;
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return Effect.gen({ self: this }, function* () {
      const loaded = yield* Effect.result(readPreferenceFile(this.#path, storedSkillmdMarketplace));
      if (Result.isSuccess(loaded)) this.#setting = loaded.success;
      else if (!isMissingFileError(loaded.failure.cause) && !(loaded.failure.cause instanceof SyntaxError))
        return yield* loaded.failure;
    });
  }

  get(): HostSkillmdMarketplace {
    return { version: 1, enabled: this.#setting.enabled };
  }

  onChange(listener: (setting: HostSkillmdMarketplace) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  readonly set = Effect.fn("ServerSkillmdMarketplacePreference.set")((setting: HostSkillmdMarketplace) =>
    this.#writes.withPermit(
      Effect.uninterruptible(
        writePreferenceFile(this.#path, { version: 1, enabled: setting.enabled }).pipe(
          Effect.map(() => {
            const changed = this.#setting.enabled !== setting.enabled;
            this.#setting = { version: 1, enabled: setting.enabled };
            const current = this.get();
            if (changed) for (const listener of this.#listeners) listener(current);
            return current;
          }),
        ),
      ),
    ),
  );
}

export function parseServerSkillmdMarketplace(value: unknown): HostSkillmdMarketplace {
  if (!isDynamicRecord(value) || typeof value.enabled !== "boolean")
    throw new Error("The SkillMD marketplace setting is invalid.");
  return { version: 1, enabled: value.enabled };
}
