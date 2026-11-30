import { Effect, Schema } from "effect";
import type { AutoUpdater } from "electron";

export type SquirrelUpdater = Pick<AutoUpdater, "checkForUpdates" | "once" | "removeListener">;

export class SquirrelStageFailed extends Schema.TaggedError<SquirrelStageFailed>()("SquirrelStageFailed", {
  message: Schema.String,
}) {}

export const SQUIRREL_STAGE_TIMEOUT_MS = 120_000;

export function stageSquirrelUpdate(
  nativeUpdater: SquirrelUpdater,
  timeoutMs = SQUIRREL_STAGE_TIMEOUT_MS,
): Effect.Effect<void, SquirrelStageFailed> {
  return Effect.callback<void, SquirrelStageFailed>((resume) => {
    const removeListeners = () => {
      clearTimeout(deadline);
      nativeUpdater.removeListener("update-downloaded", staged);
      nativeUpdater.removeListener("update-not-available", notStaged);
      nativeUpdater.removeListener("error", failed);
    };
    const fail = (message: string) => {
      removeListeners();
      resume(Effect.fail(new SquirrelStageFailed({ message })));
    };
    const staged = () => {
      removeListeners();
      resume(Effect.void);
    };
    const notStaged = () => fail("Squirrel found no update to stage.");
    const failed = (error: Error) => fail(error.message);
    const deadline = setTimeout(() => fail(`Squirrel did not stage the update within ${timeoutMs} ms.`), timeoutMs);
    nativeUpdater.once("update-downloaded", staged);
    nativeUpdater.once("update-not-available", notStaged);
    nativeUpdater.once("error", failed);
    try {
      nativeUpdater.checkForUpdates();
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error));
    }
    return Effect.sync(removeListeners);
  });
}
