import { EMPTY_HOST_SYSTEM_PROMPTS, type HostSystemPrompts, isHostSystemPrompts } from "@openbot/contracts/ipc";
import { Effect, Result, Semaphore } from "effect";
import { isMissingFileError } from "../backend/file-errors";
import { type PreferenceFileFailure, readPreferenceFile, writePreferenceFile } from "./preference-file";

function storedSystemPrompts(parsed: unknown): HostSystemPrompts {
  return isHostSystemPrompts(parsed) ? parsed : EMPTY_HOST_SYSTEM_PROMPTS;
}

function promptText(prompts: HostSystemPrompts): string {
  return prompts.enabled ? JSON.stringify(prompts.providers) : "";
}

export class ServerSystemPromptsPreferenceStore {
  readonly #path: string;
  #prompts: HostSystemPrompts = EMPTY_HOST_SYSTEM_PROMPTS;
  #writes = Semaphore.makeUnsafe(1);
  readonly #listeners = new Set<(prompts: HostSystemPrompts) => void>();

  constructor(path: string) {
    this.#path = path;
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return Effect.gen({ self: this }, function* () {
      const loaded = yield* Effect.result(readPreferenceFile(this.#path, storedSystemPrompts));
      if (Result.isSuccess(loaded)) this.#prompts = loaded.success;
      else if (!isMissingFileError(loaded.failure.cause) && !(loaded.failure.cause instanceof SyntaxError))
        return yield* loaded.failure;
    });
  }

  get(): HostSystemPrompts {
    return { version: 1, enabled: this.#prompts.enabled, providers: { ...this.#prompts.providers } };
  }

  onChange(listener: (prompts: HostSystemPrompts) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  readonly set = Effect.fn("ServerSystemPromptsPreference.set")((prompts: HostSystemPrompts) =>
    this.#writes.withPermit(
      Effect.uninterruptible(
        writePreferenceFile(this.#path, {
          version: 1,
          enabled: prompts.enabled,
          providers: prompts.providers,
        }).pipe(
          Effect.map(() => {
            const changed = promptText(this.#prompts) !== promptText(prompts);
            this.#prompts = { version: 1, enabled: prompts.enabled, providers: { ...prompts.providers } };
            const current = this.get();
            if (changed) for (const listener of this.#listeners) listener(current);
            return current;
          }),
        ),
      ),
    ),
  );
}

export function parseServerSystemPrompts(value: unknown): HostSystemPrompts {
  if (!isHostSystemPrompts(value)) throw new Error("The system prompts are invalid.");
  return { version: 1, enabled: value.enabled, providers: { ...value.providers } };
}
