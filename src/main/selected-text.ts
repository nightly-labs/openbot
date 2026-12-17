import { SELECTION_SPEECH_LIMIT } from "@openbot/contracts/ipc";
import { createOpenBotLogger, redactSecrets } from "@openbot/logging";
import { Effect, Schema } from "effect";
import type { Rectangle, Screen } from "electron";
import { watchLinuxSelection } from "./linux-selected-text";
import { macSelection, watchMacSelection } from "./mac-selected-text";
import { watchWindowsSelection, windowsSelectedText } from "./windows-selected-text";

export class SelectionFailure extends Schema.TaggedError<SelectionFailure>()("SelectionFailure", {
  reason: Schema.Literals(["permission", "empty", "too-long", "failed"]),
}) {}

export interface SelectionAnchor {
  key: string;
  bounds: Rectangle | null;
  current?: () => boolean;
}

interface SelectionSource {
  platform: NodeJS.Platform;
  hasAccessibility: () => boolean;
  linuxSelection: () => Promise<string>;
}

export const selectedText = Effect.fn("SelectionSpeech.selectedText")(function* (
  source: SelectionSource,
  expected?: SelectionAnchor,
) {
  if (source.platform === "darwin" && !source.hasAccessibility())
    return yield* new SelectionFailure({ reason: "permission" });
  if (expected?.current && !expected.current()) return yield* new SelectionFailure({ reason: "empty" });
  const selected = yield* Effect.tryPromise({
    try: (signal) => {
      if (source.platform === "darwin") return macSelection().text(signal, expected?.key);
      if (source.platform === "win32") return windowsSelectedText(signal, expected?.key);
      return source.linuxSelection();
    },
    catch: (cause) => new SelectionFailure({ reason: cause instanceof RangeError ? "too-long" : "failed" }),
  }).pipe(
    Effect.timeoutOrElse({
      duration: "4 seconds",
      orElse: () => Effect.fail(new SelectionFailure({ reason: "failed" })),
    }),
  );
  if (expected?.current && !expected.current()) return yield* new SelectionFailure({ reason: "empty" });
  if (selected.length > SELECTION_SPEECH_LIMIT) return yield* new SelectionFailure({ reason: "too-long" });
  const text = redactSecrets(selected.trim());
  if (!text) return yield* new SelectionFailure({ reason: "empty" });
  if (text.length > SELECTION_SPEECH_LIMIT) return yield* new SelectionFailure({ reason: "too-long" });
  return text;
});

interface SelectionWatchOptions {
  hasAccessibility: (prompt: boolean) => boolean;
  hasPrimaryText: () => Promise<boolean>;
  screen: Pick<Screen, "screenToDipRect">;
}

export function watchSelectedText(
  options: SelectionWatchOptions,
  changed: (anchor: SelectionAnchor | null) => void,
): () => void {
  try {
    if (process.platform === "darwin") return watchMacSelection(options.hasAccessibility, changed);
    if (process.platform === "win32") return watchWindowsSelection(options.screen, changed);
    if (process.platform === "linux") return watchLinuxSelection(options.hasPrimaryText, changed);
  } catch {
    createOpenBotLogger("selection-speech").warn("The system selection pop-up is unavailable.");
    changed(null);
  }
  return () => undefined;
}
