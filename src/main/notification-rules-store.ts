import {
  decodeNotificationDefaults,
  decodeNotificationException,
  NOTIFICATION_EXCEPTION_LIMIT,
  NOTIFICATION_SERVER_SCOPE_ID,
  type NotificationDefaults,
  type NotificationException,
  type NotificationRules,
  notificationScopeKey,
  type RemoveNotificationExceptionInput,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import {
  applyLegacyNotificationLevel,
  legacyLevelsFromNotificationRules,
  notificationRulesFromLegacy,
  putNotificationException,
  removeNotificationException,
} from "@openbot/team-client/notification-rules";
import { Effect, Result, Semaphore } from "effect";
import { isMissingFileError } from "../backend/file-errors";
import type { AgentNotificationLevelStore, LegacyNotificationLevelChange } from "./agent-notification-level-store";
import { type PreferenceFileFailure, readPreferenceFile, writePreferenceFile } from "./preference-file";

interface SavedRules {
  defaults: NotificationDefaults;
  exceptions: NotificationException[];
}

export class NotificationRulesStore {
  readonly #path: string;
  readonly #levels: AgentNotificationLevelStore;
  readonly #otherMembersAgentIds: (key: string) => readonly string[];
  #members: Readonly<Record<string, SavedRules>> = {};
  #writes = Semaphore.makeUnsafe(1);
  readonly #listeners = new Set<(key: string) => void>();

  constructor(
    path: string,
    levels: AgentNotificationLevelStore,
    otherMembersAgentIds: (key: string) => readonly string[] = () => [],
  ) {
    this.#path = path;
    this.#levels = levels;
    this.#otherMembersAgentIds = otherMembersAgentIds;
    levels.observeLegacyWrites((key, change) => this.#applyLegacy(key, change));
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return Effect.gen({ self: this }, function* () {
      const loaded = yield* Effect.result(readPreferenceFile(this.#path, decodeFile));
      if (Result.isSuccess(loaded)) {
        if (loaded.success) this.#members = loaded.success;
      } else if (!isMissingFileError(loaded.failure.cause) && !(loaded.failure.cause instanceof SyntaxError))
        return yield* loaded.failure;
    });
  }

  subscribe(listener: (key: string) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  savedRules(key: string): NotificationRules | null {
    const saved = this.#members[key];
    return saved
      ? this.#withOtherMembersAgents(key, { saved: true, defaults: saved.defaults, exceptions: saved.exceptions })
      : null;
  }

  rules(key: string): NotificationRules {
    return (
      this.savedRules(key) ?? this.#withOtherMembersAgents(key, notificationRulesFromLegacy(this.#levels.snapshot(key)))
    );
  }

  #withOtherMembersAgents(key: string, rules: NotificationRules): NotificationRules {
    const others = this.#otherMembersAgentIds(key);
    return others.length > 0 ? { ...rules, otherMembersAgentIds: [...others] } : rules;
  }

  readonly setDefaults = Effect.fn("NotificationRules.setDefaults")(function* (
    this: NotificationRulesStore,
    key: string,
    defaults: NotificationDefaults,
  ) {
    return yield* this.#change(key, (current) =>
      current.saved && defaults.updatedAt < current.defaults.updatedAt
        ? null
        : { ...current, saved: true, defaults: { ...defaults, kinds: [...defaults.kinds] } },
    );
  });

  readonly setException = Effect.fn("NotificationRules.setException")(function* (
    this: NotificationRulesStore,
    key: string,
    exception: NotificationException,
  ) {
    return yield* this.#change(key, (current) => putNotificationException(current, exception));
  });

  readonly removeException = Effect.fn("NotificationRules.removeException")(function* (
    this: NotificationRulesStore,
    key: string,
    { scope, id }: RemoveNotificationExceptionInput,
  ) {
    return yield* this.#change(key, (current) => removeNotificationException(current, scope, id));
  });

  readonly removeMember = Effect.fn("NotificationRules.removeMember")(function* (
    this: NotificationRulesStore,
    key: string,
  ) {
    yield* this.#writes.withPermit(
      Effect.uninterruptible(
        Effect.suspend(() => {
          if (!this.#members[key]) return Effect.void;
          const { [key]: _removed, ...rest } = this.#members;
          return this.#write(rest);
        }),
      ),
    );
  });

  #applyLegacy(key: string, change: LegacyNotificationLevelChange): Effect.Effect<void, PreferenceFileFailure> {
    if (!this.#members[key]) return Effect.void;
    return this.#change(key, (current) =>
      change.scope === "server"
        ? applyLegacyNotificationLevel(current, "server", NOTIFICATION_SERVER_SCOPE_ID, change.level)
        : applyLegacyNotificationLevel(current, "agent", change.agentId, change.level),
    ).pipe(Effect.asVoid);
  }

  #change(
    key: string,
    update: (current: NotificationRules) => NotificationRules | null,
  ): Effect.Effect<NotificationRules, PreferenceFileFailure> {
    return Effect.gen({ self: this }, function* () {
      const written = yield* this.#writes.withPermit(
        Effect.uninterruptible(
          Effect.suspend(() => {
            const next = update(this.rules(key));
            if (!next) return Effect.succeed(null);
            const saved = { defaults: next.defaults, exceptions: limitExceptions(next.exceptions) };
            return this.#write({ ...this.#members, [key]: saved }).pipe(Effect.as(saved));
          }),
        ),
      );
      if (!written) return this.rules(key);
      const rules = this.#withOtherMembersAgents(key, { saved: true, ...written });
      yield* this.#levels.replace(key, legacyLevelsFromNotificationRules(this.rules(key)));
      for (const listener of this.#listeners) listener(key);
      return rules;
    });
  }

  #write(members: Readonly<Record<string, SavedRules>>): Effect.Effect<void, PreferenceFileFailure> {
    return writePreferenceFile(this.#path, { version: 1, members }).pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          this.#members = members;
        }),
      ),
    );
  }
}

function limitExceptions(exceptions: readonly NotificationException[]): NotificationException[] {
  const kept = [...exceptions];
  while (kept.length > NOTIFICATION_EXCEPTION_LIMIT) {
    const oldest = kept.findIndex((exception) => exception.scope !== "server");
    kept.splice(oldest < 0 ? 0 : oldest, 1);
  }
  return kept;
}

function decodeSaved(value: unknown): SavedRules | null {
  if (!isDynamicRecord(value) || !Array.isArray(value.exceptions)) return null;
  const defaults = decodeNotificationDefaults(value.defaults);
  if (!defaults) return null;
  const exceptions = new Map<string, NotificationException>();
  for (const entry of value.exceptions) {
    const exception = decodeNotificationException(entry);
    if (exception) exceptions.set(notificationScopeKey(exception), exception);
  }
  return { defaults, exceptions: limitExceptions([...exceptions.values()]) };
}

function decodeFile(parsed: unknown): Record<string, SavedRules> | null {
  if (!isDynamicRecord(parsed) || parsed.version !== 1 || !isDynamicRecord(parsed.members)) return null;
  return Object.fromEntries(
    Object.entries(parsed.members).flatMap(([key, value]): [string, SavedRules][] => {
      const saved = decodeSaved(value);
      return saved ? [[key, saved]] : [];
    }),
  );
}
