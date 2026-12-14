import type { AgentModelOption, SetVoiceAudioInput, VoiceAudioSetting } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { PreferenceStore } from "./preference-file";

interface VoiceAudioPreference {
  providers: string[];
}

type VoiceAudioPreferenceStore = PreferenceStore<VoiceAudioPreference>;

export function createVoiceAudioPreferenceStore(path: string): VoiceAudioPreferenceStore {
  return new PreferenceStore<VoiceAudioPreference>({
    path,
    defaultValue: { providers: [] },
    decode: (parsed) =>
      isDynamicRecord(parsed) &&
      parsed.version === 1 &&
      Array.isArray(parsed.providers) &&
      parsed.providers.every(isString)
        ? { providers: [...new Set(parsed.providers)] }
        : null,
  });
}

export type VoiceAudioControl = ReturnType<typeof voiceAudioControl>;

export function voiceAudioControl(
  store: VoiceAudioPreferenceStore,
  listModels: () => readonly Pick<AgentModelOption, "provider" | "hearsAudio">[],
  changed: () => void,
) {
  const available = () => [
    ...new Set(listModels().flatMap(({ provider, hearsAudio }) => (hearsAudio ? [provider] : []))),
  ];
  const read = (): VoiceAudioSetting => ({ available: available(), enabled: store.get().providers });
  const enabled = (provider: string) => store.get().providers.includes(provider);
  return {
    read,
    enabled,
    gate: <Model extends { provider: string; hearsAudio?: boolean }>(models: Model[]): Model[] =>
      models.map((model) => (!model.hearsAudio || enabled(model.provider) ? model : { ...model, hearsAudio: false })),
    set: Effect.fn("VoiceAudio.set")(function* ({ provider, enabled: on }: SetVoiceAudioInput) {
      yield* store.update(({ providers }) => ({
        providers: on
          ? [...new Set([...providers, provider])]
          : providers.filter((candidate) => candidate !== provider),
      }));
      changed();
      return read();
    }),
  };
}
