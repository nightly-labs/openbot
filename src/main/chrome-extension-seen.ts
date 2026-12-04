import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import type { TeamClientUseKind } from "@openbot/contracts/team-protocol/client-kind-v1";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect } from "effect";
import { PreferenceStore } from "./preference-file";

const logger = createOpenBotLogger("chrome-extension");

interface ChromeExtensionSeenPreference {
  seen: boolean;
}

export class ChromeExtensionSeen {
  readonly #store: PreferenceStore<ChromeExtensionSeenPreference>;
  readonly #ownerMemberId: () => string | null;
  readonly #listeners = new Set<(seen: boolean) => void>();
  #saving = false;

  constructor(options: { path: string; ownerMemberId: () => string | null }) {
    this.#ownerMemberId = options.ownerMemberId;
    this.#store = new PreferenceStore<ChromeExtensionSeenPreference>({
      path: options.path,
      defaultValue: { seen: false },
      decode: (parsed) =>
        isDynamicRecord(parsed) && parsed.version === 1 && parsed.seen === true ? { seen: true } : null,
    });
  }

  load() {
    return this.#store.load();
  }

  seen(): boolean {
    return this.#store.get().seen;
  }

  subscribe(listener: (seen: boolean) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  readonly noteRequest = Effect.fn("ChromeExtensionSeen.noteRequest")(function* (
    this: ChromeExtensionSeen,
    memberId: string,
    client: TeamClientUseKind,
  ) {
    if (client !== "extension" || this.#saving || this.seen() || memberId !== this.#ownerMemberId()) return;
    this.#saving = true;
    yield* this.#store.set({ seen: true }).pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          for (const listener of this.#listeners) listener(true);
        }),
      ),
      Effect.catch((failure) =>
        Effect.sync(() => logger.warn("The Chrome extension state was not saved.", toLogValue(failure.cause))),
      ),
      Effect.ensuring(
        Effect.sync(() => {
          this.#saving = false;
        }),
      ),
    );
  });
}
