import {
  CHANNEL_ASSIGNMENT_LIMIT,
  CHANNEL_ASSIGNMENT_LIMIT_MAX,
  CHANNEL_PARALLEL_LIMIT,
  CHANNEL_PARALLEL_LIMIT_MAX,
  type ChannelAssignmentLimits,
  type HostChannelAssignmentLimits,
  type HostChannelAssignmentLimitsInput,
  isChannelAssignmentLimit,
  isChannelParallelLimit,
} from "@openbot/contracts/ipc";
import { isIdentifier } from "@openbot/contracts/ipc-bounded-values";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { type PreferenceFileFailure, PreferenceStore } from "./preference-file";

const logger = createOpenBotLogger("host-channel-assignment-limits");
const STORED_OVERRIDE_LIMIT = 100_000;

interface StoredOverride {
  channelId: string;
  running: number | null;
  perRequest: number | null;
}

interface StoredLimits {
  overrides: StoredOverride[];
}

function storedLimit<Limit>(value: unknown, valid: (value: unknown) => value is Limit): Limit | null | undefined {
  if (value === null) return null;
  return valid(value) ? value : undefined;
}

function decodeStored(value: unknown): StoredLimits | null {
  if (!isDynamicRecord(value) || value.version !== 1 || !Array.isArray(value.overrides)) return null;
  const overrides = new Map<string, StoredOverride>();
  for (const item of value.overrides) {
    if (!isDynamicRecord(item) || !isIdentifier(item.channelId)) {
      logger.warn("The saved channel assignment limits name an invalid channel. That entry is ignored.");
      continue;
    }
    const running = storedLimit(item.running, isChannelParallelLimit);
    const perRequest = storedLimit(item.perRequest, isChannelAssignmentLimit);
    if (running === undefined || perRequest === undefined) {
      logger.warn("The saved channel assignment limits hold an invalid value. That entry is ignored.", {
        channelId: item.channelId,
      });
      continue;
    }
    overrides.set(item.channelId, { channelId: item.channelId, running, perRequest });
    if (overrides.size >= STORED_OVERRIDE_LIMIT) break;
  }
  return { overrides: [...overrides.values()] };
}

export class HostChannelAssignmentLimitsPreferenceStore {
  readonly #store: PreferenceStore<StoredLimits>;
  readonly #listeners = new Set<() => void>();

  constructor(path: string) {
    this.#store = new PreferenceStore<StoredLimits>({
      path,
      defaultValue: { overrides: [] },
      decode: decodeStored,
    });
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return this.#store.load();
  }

  overrides(): readonly StoredOverride[] {
    return this.#store.get().overrides;
  }

  limits(channelId: string): ChannelAssignmentLimits {
    const override = this.#store.get().overrides.find((item) => item.channelId === channelId);
    return {
      running: override?.running ?? CHANNEL_PARALLEL_LIMIT,
      perRequest: override?.perRequest ?? CHANNEL_ASSIGNMENT_LIMIT,
    };
  }

  set(input: HostChannelAssignmentLimitsInput): Effect.Effect<void, PreferenceFileFailure> {
    return this.#store
      .update((current) => {
        const rest = current.overrides.filter((item) => item.channelId !== input.channelId);
        return {
          overrides:
            input.running === null && input.perRequest === null
              ? rest
              : [...rest, { channelId: input.channelId, running: input.running, perRequest: input.perRequest }],
        };
      })
      .pipe(
        Effect.tap(() =>
          Effect.sync(() => {
            for (const listener of this.#listeners) listener();
          }),
        ),
        Effect.asVoid,
      );
  }

  onChange(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
}

export interface ListedChannel {
  id: string;
  name: string;
  archived: boolean;
}

export interface HostChannelAssignmentLimitsSetting {
  get(): HostChannelAssignmentLimits;
  set(input: HostChannelAssignmentLimitsInput): Effect.Effect<HostChannelAssignmentLimits, PreferenceFileFailure>;
}

export function hostChannelAssignmentLimitsSetting(
  store: HostChannelAssignmentLimitsPreferenceStore,
  listChannels: () => readonly ListedChannel[],
): HostChannelAssignmentLimitsSetting {
  const snapshot = (): HostChannelAssignmentLimits => {
    const overrides = new Map(store.overrides().map((item) => [item.channelId, item] as const));
    return {
      defaultRunning: CHANNEL_PARALLEL_LIMIT,
      defaultPerRequest: CHANNEL_ASSIGNMENT_LIMIT,
      maxRunning: CHANNEL_PARALLEL_LIMIT_MAX,
      maxPerRequest: CHANNEL_ASSIGNMENT_LIMIT_MAX,
      channels: listChannels().map((channel) => {
        const override = overrides.get(channel.id);
        return {
          id: channel.id,
          name: channel.name,
          archived: channel.archived,
          running: override?.running ?? null,
          perRequest: override?.perRequest ?? null,
        };
      }),
    };
  };
  return {
    get: snapshot,
    set: (input) => store.set(input).pipe(Effect.map(snapshot)),
  };
}
