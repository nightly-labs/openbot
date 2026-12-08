import {
  EMPTY_HOST_SHARED_INSTRUCTIONS,
  type HostSharedInstructions,
  isSharedInstructionsText,
} from "@openbot/contracts/ipc";
import { isBoolean, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Result, Semaphore } from "effect";
import { isMissingFileError } from "../backend/file-errors";
import { type PreferenceFileFailure, readPreferenceFile, writePreferenceFile } from "./preference-file";

function storedSharedInstructions(parsed: unknown): HostSharedInstructions {
  if (
    !isDynamicRecord(parsed) ||
    parsed.version !== 1 ||
    !isSharedInstructionsText(parsed.aboutUser) ||
    !isSharedInstructionsText(parsed.rules)
  )
    return EMPTY_HOST_SHARED_INSTRUCTIONS;
  return { enabled: parsed.enabled === true, aboutUser: parsed.aboutUser, rules: parsed.rules };
}

function promptText(instructions: HostSharedInstructions): string {
  return instructions.enabled ? `${instructions.aboutUser.trim()}\0${instructions.rules.trim()}` : "\0";
}

export class ServerSharedInstructionsPreferenceStore {
  readonly #path: string;
  #instructions: HostSharedInstructions = EMPTY_HOST_SHARED_INSTRUCTIONS;
  #writes = Semaphore.makeUnsafe(1);
  readonly #listeners = new Set<(instructions: HostSharedInstructions) => void>();

  constructor(path: string) {
    this.#path = path;
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return Effect.gen({ self: this }, function* () {
      const loaded = yield* Effect.result(readPreferenceFile(this.#path, storedSharedInstructions));
      if (Result.isSuccess(loaded)) this.#instructions = loaded.success;
      else if (!isMissingFileError(loaded.failure.cause) && !(loaded.failure.cause instanceof SyntaxError))
        return yield* loaded.failure;
    });
  }

  get(): HostSharedInstructions {
    return { ...this.#instructions };
  }

  onChange(listener: (instructions: HostSharedInstructions) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  readonly set = Effect.fn("ServerSharedInstructionsPreference.set")((instructions: HostSharedInstructions) =>
    this.#writes.withPermit(
      Effect.uninterruptible(
        writePreferenceFile(this.#path, {
          version: 1,
          enabled: instructions.enabled,
          aboutUser: instructions.aboutUser,
          rules: instructions.rules,
        }).pipe(
          Effect.map(() => {
            const changed = promptText(this.#instructions) !== promptText(instructions);
            this.#instructions = {
              enabled: instructions.enabled,
              aboutUser: instructions.aboutUser,
              rules: instructions.rules,
            };
            const current = this.get();
            if (changed) for (const listener of this.#listeners) listener(current);
            return current;
          }),
        ),
      ),
    ),
  );
}

export function parseServerSharedInstructions(value: unknown): HostSharedInstructions {
  if (
    !isDynamicRecord(value) ||
    !isBoolean(value.enabled) ||
    !isSharedInstructionsText(value.aboutUser) ||
    !isSharedInstructionsText(value.rules)
  )
    throw new Error(sourceText("error.host.sharedInstructionsInvalid"));
  return { enabled: value.enabled, aboutUser: value.aboutUser, rules: value.rules };
}
