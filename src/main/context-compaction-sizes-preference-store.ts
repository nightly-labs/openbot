import {
  CONTEXT_COMPACTION_SIZE_PROVIDERS,
  type ContextCompactionSize,
  type ContextCompactionSizeProvider,
  type ContextCompactionSizes,
  DEFAULT_CLAUDE_COMPACT_WINDOW,
  DEFAULT_CONTEXT_COMPACTION_SIZE,
  isClaudeCompactWindowTokens,
  isContextCompactionSizeProvider,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Semaphore } from "effect";
import type { ClaudeCompactWindowControl } from "./claude-compact-window-preference-store";
import { PreferenceStore } from "./preference-file";

type SavedSizes = Partial<Record<ContextCompactionSizeProvider, number | null>>;

interface ContextCompactionSizesPreference {
  sizes: SavedSizes;
}

export type ContextCompactionSizesPreferenceStore = PreferenceStore<ContextCompactionSizesPreference>;

function decodeSavedSizes(value: unknown): SavedSizes | null {
  if (!isDynamicRecord(value)) return null;
  const sizes: SavedSizes = {};
  for (const [provider, tokens] of Object.entries(value))
    if (isContextCompactionSizeProvider(provider) && provider !== "claude" && isClaudeCompactWindowTokens(tokens))
      sizes[provider] = tokens;
  return sizes;
}

export function createContextCompactionSizesPreferenceStore(path: string): ContextCompactionSizesPreferenceStore {
  return new PreferenceStore({
    path,
    defaultValue: { sizes: {} },
    decode: (parsed) => {
      if (!isDynamicRecord(parsed) || parsed.version !== 1) return null;
      const sizes = decodeSavedSizes(parsed.sizes);
      return sizes ? { sizes } : null;
    },
  });
}

export function openBotContextCompactionSize(
  store: ContextCompactionSizesPreferenceStore,
  provider: string,
): number | null {
  if (provider === "claude" || !isContextCompactionSizeProvider(provider)) return null;
  const saved = store.get().sizes[provider];
  return saved === undefined ? DEFAULT_CONTEXT_COMPACTION_SIZE : saved;
}

export type ContextCompactionSizesControl = ReturnType<typeof contextCompactionSizesControl>;

export function contextCompactionSizesControl(
  store: ContextCompactionSizesPreferenceStore,
  claude: ClaudeCompactWindowControl,
  changed: () => void,
) {
  const changes = Semaphore.makeUnsafe(1);
  const size = (provider: ContextCompactionSizeProvider): number | null => {
    return provider === "claude" ? claude.get().tokens : openBotContextCompactionSize(store, provider);
  };
  const get = (): ContextCompactionSizes => ({
    sizes: CONTEXT_COMPACTION_SIZE_PROVIDERS.map((provider) => ({ provider, tokens: size(provider) })),
  });
  return {
    get,
    size,
    set: Effect.fn("ContextCompactionSizes.set")(function* (
      provider: ContextCompactionSizeProvider,
      tokens: number | null,
    ) {
      if (provider === "claude") {
        yield* claude.set(tokens);
        return get();
      }
      yield* changes.withPermit(
        Effect.gen(function* () {
          const before = size(provider);
          yield* store.update((current) => ({ sizes: { ...current.sizes, [provider]: tokens } }));
          if (before !== tokens) changed();
        }),
      );
      return get();
    }),
  };
}

export function transferredContextCompactionSizes(
  saved: SavedSizes,
  claudeTokens: number | null,
): ContextCompactionSize[] {
  const sizes = CONTEXT_COMPACTION_SIZE_PROVIDERS.flatMap((provider): ContextCompactionSize[] => {
    const tokens = saved[provider];
    return provider === "claude" || tokens === undefined ? [] : [{ provider, tokens }];
  });
  return claudeTokens === DEFAULT_CLAUDE_COMPACT_WINDOW.tokens
    ? sizes
    : [...sizes, { provider: "claude", tokens: claudeTokens }];
}
