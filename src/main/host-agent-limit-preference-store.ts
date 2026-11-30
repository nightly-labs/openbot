import {
  HOST_AGENT_LIMIT_DEFAULT,
  type HostAgentLimit,
  type HostAgentLimitInput,
  isHostAgentLimit,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { type PreferenceFileFailure, PreferenceStore } from "./preference-file";

export class HostAgentLimitPreferenceStore {
  readonly #store: PreferenceStore<HostAgentLimitInput>;

  constructor(path: string) {
    this.#store = new PreferenceStore<HostAgentLimitInput>({
      path,
      defaultValue: { limit: null },
      decode: (parsed) =>
        isDynamicRecord(parsed) && parsed.version === 1
          ? { limit: isHostAgentLimit(parsed.limit) ? parsed.limit : null }
          : null,
    });
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return this.#store.load();
  }

  agentLimit(): number {
    return this.#store.get().limit ?? HOST_AGENT_LIMIT_DEFAULT;
  }

  snapshot(agentCount: number): HostAgentLimit {
    return { limit: this.#store.get().limit, defaultLimit: HOST_AGENT_LIMIT_DEFAULT, agentCount };
  }

  readonly set = Effect.fn("HostAgentLimitPreference.set")(({ limit }: HostAgentLimitInput) =>
    this.#store.set({ limit }).pipe(Effect.asVoid),
  );
}

export interface HostAgentLimitSetting {
  get(): HostAgentLimit;
  agentCount(): number;
  set(input: HostAgentLimitInput): Effect.Effect<HostAgentLimit, PreferenceFileFailure>;
}

export function hostAgentLimitSetting(
  store: HostAgentLimitPreferenceStore,
  agentCount: () => number,
): HostAgentLimitSetting {
  return {
    get: () => store.snapshot(agentCount()),
    agentCount,
    set: (input) => store.set(input).pipe(Effect.map(() => store.snapshot(agentCount()))),
  };
}
