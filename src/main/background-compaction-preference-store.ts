import { type BackgroundCompactionSetting, DEFAULT_BACKGROUND_COMPACTION } from "@openbot/contracts/ipc";
import { isBoolean, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { PreferenceStore } from "./preference-file";

type BackgroundCompactionPreferenceStore = PreferenceStore<BackgroundCompactionSetting>;

export function createBackgroundCompactionPreferenceStore(path: string): BackgroundCompactionPreferenceStore {
  return new PreferenceStore({
    path,
    defaultValue: DEFAULT_BACKGROUND_COMPACTION,
    decode: (parsed) =>
      isDynamicRecord(parsed) && parsed.version === 1 && isBoolean(parsed.enabled) ? { enabled: parsed.enabled } : null,
  });
}

export type BackgroundCompactionControl = ReturnType<typeof backgroundCompactionControl>;

export function backgroundCompactionControl(store: BackgroundCompactionPreferenceStore) {
  return {
    get: () => store.get(),
    set: Effect.fn("BackgroundCompaction.set")(function* (enabled: boolean) {
      return yield* store.set({ enabled });
    }),
  };
}
