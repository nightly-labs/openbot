import {
  AGENT_TASK_LIMIT_DEFAULT,
  type HostTurnLimit,
  type HostTurnLimits,
  type HostTurnLimitsInput,
  isHostAgentTaskLimit,
  isHostTurnLimit,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { type PreferenceFileFailure, PreferenceStore } from "./preference-file";

const logger = createOpenBotLogger("host-turn-limits");

export const DESKTOP_AUTOMATIC_TURN_LIMIT = 16;

function savedLimit<T>(name: string, value: unknown, isValid: (value: unknown) => value is T): T | null {
  if (isValid(value)) return value;
  if (value !== null && value !== undefined)
    logger.warn(`The saved ${name} is not valid. OpenBot uses the default.`, { value });
  return null;
}

export class HostTurnLimitsPreferenceStore {
  readonly #store: PreferenceStore<HostTurnLimitsInput>;
  readonly #automaticTurnLimit: () => number | null;
  readonly #listeners = new Set<(limits: HostTurnLimits) => void>();

  constructor(path: string, automaticTurnLimit: () => number | null) {
    this.#store = new PreferenceStore<HostTurnLimitsInput>({
      path,
      defaultValue: { turnLimit: null, agentTaskLimit: null },
      decode: (parsed) =>
        isDynamicRecord(parsed) && parsed.version === 1
          ? {
              turnLimit: savedLimit("turn limit", parsed.turnLimit, isHostTurnLimit),
              agentTaskLimit: savedLimit("agent task limit", parsed.agentTaskLimit, isHostAgentTaskLimit),
            }
          : null,
    });
    this.#automaticTurnLimit = automaticTurnLimit;
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return this.#store.load();
  }

  get(): HostTurnLimits {
    const { turnLimit, agentTaskLimit } = this.#store.get();
    return {
      turnLimit,
      agentTaskLimit,
      automaticTurnLimit: this.automaticTurnLimit(),
      defaultAgentTaskLimit: AGENT_TASK_LIMIT_DEFAULT,
    };
  }

  turnLimit(): HostTurnLimit | null {
    return this.#store.get().turnLimit;
  }

  automaticTurnLimit(): number | null {
    return this.#automaticTurnLimit();
  }

  agentTaskLimit(): number {
    return this.#store.get().agentTaskLimit ?? AGENT_TASK_LIMIT_DEFAULT;
  }

  readonly set = Effect.fn("HostTurnLimitsPreference.set")(({ turnLimit, agentTaskLimit }: HostTurnLimitsInput) =>
    this.#store.set({ turnLimit, agentTaskLimit }).pipe(
      Effect.map(() => {
        const saved = this.get();
        for (const listener of this.#listeners) listener(saved);
        return saved;
      }),
    ),
  );

  onChange(listener: (limits: HostTurnLimits) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
}
