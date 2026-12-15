import type { CentralAuthState, CentralAuthUser } from "@openbot/contracts/ipc";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Semaphore } from "effect";
import {
  readAnalyticsPreference,
  readSavedAnalyticsPreference,
  type SavedAnalyticsPreference,
  saveAnalyticsDefault,
  writeAnalyticsPreference,
} from "./analytics-preference-store";
import type { AccountAnalyticsSetting } from "./central-auth-records";

const logger = createOpenBotLogger("analytics-preference");
const REGION_DEFAULT_REFRESH_MS = 12 * 60 * 60_000;
const REGION_UNKNOWN_RETRY_MS = 60 * 60_000;

export interface AnalyticsAccount {
  getState(): CentralAuthState;
  updateAnalytics(enabled: boolean, ageMs: number): Effect.Effect<CentralAuthState, unknown>;
  readAnalyticsSetting(recordRegion: boolean): Effect.Effect<AccountAnalyticsSetting, unknown>;
}

export interface AnalyticsPreferenceServiceOptions {
  path: string;
  account: AnalyticsAccount;
  server: boolean;
  regionRetryMs?: number;
  setTrackingEnabled: (enabled: boolean) => void;
  followed: (enabled: boolean) => void;
}

export class AnalyticsPreferenceService {
  readonly #writes = Semaphore.makeUnsafe(1);
  readonly #sends = Semaphore.makeUnsafe(1);
  readonly #path: string;
  readonly #account: AnalyticsAccount;
  readonly #server: boolean;
  readonly #regionRecorded = new Set<string>();
  readonly #regionDefaults = new Map<string, { checkedAt: number; regionDefault: boolean | null }>();
  readonly #regionRetryMs: number;
  #serverFollowTimer: ReturnType<typeof setInterval> | null = null;
  readonly #setTrackingEnabled: (enabled: boolean) => void;
  readonly #followed: (enabled: boolean) => void;

  constructor(options: AnalyticsPreferenceServiceOptions) {
    this.#path = options.path;
    this.#account = options.account;
    this.#server = options.server;
    this.#regionRetryMs = options.regionRetryMs ?? REGION_UNKNOWN_RETRY_MS;
    this.#setTrackingEnabled = options.setTrackingEnabled;
    this.#followed = options.followed;
  }

  read(setupCompleted: boolean) {
    return this.#writes.withPermit(readAnalyticsPreference(this.#path, setupCompleted));
  }

  accountAnswer(): boolean | null {
    const state = this.#account.getState();
    return state.status === "signed_in" ? (state.user.analyticsEnabled ?? null) : null;
  }

  saveDefault(setupCompleted: boolean) {
    return this.#writes.withPermit(saveAnalyticsDefault(this.#path, setupCompleted));
  }

  readonly set = Effect.fn("AnalyticsPreferences.set")(function* (
    this: AnalyticsPreferenceService,
    enabled: boolean,
    chosen: boolean,
  ) {
    const preference = yield* this.#writes.withPermit(
      readSavedAnalyticsPreference(this.#path).pipe(
        Effect.map((saved) => saved?.keepOff ?? false),
        Effect.orElseSucceed(() => true),
        Effect.flatMap((keepOff) => writeAnalyticsPreference(this.#path, enabled, keepOff, chosen ? Date.now() : null)),
        Effect.tap((saved) => Effect.sync(() => this.#setTrackingEnabled(saved.enabled))),
        Effect.uninterruptible,
      ),
    );
    if (chosen) this.#run(this.#sendUnsent(), "The account did not save the analytics answer.");
    return preference;
  }).bind(this);

  followAccount(user: CentralAuthUser): void {
    this.#run(this.#follow(user), "The analytics answer did not sync.");
    if (this.#server) this.#startServerFollowTimer();
    else this.#run(this.#recordRegion(user.id), "The account did not save the analytics region.");
  }

  dispose(): void {
    if (this.#serverFollowTimer !== null) clearInterval(this.#serverFollowTimer);
    this.#serverFollowTimer = null;
  }

  #startServerFollowTimer(): void {
    if (this.#serverFollowTimer !== null) return;
    this.#serverFollowTimer = setInterval(() => {
      const state = this.#account.getState();
      if (state.status === "signed_in" && state.user.analyticsEnabled == null)
        this.#run(this.#follow(state.user), "The analytics answer did not sync.");
    }, this.#regionRetryMs);
    this.#serverFollowTimer.unref();
  }

  #latestAnswer(userId: string): boolean | null {
    const state = this.#account.getState();
    return state.status === "signed_in" && state.user.id === userId ? (state.user.analyticsEnabled ?? null) : null;
  }

  #run(effect: Effect.Effect<void, unknown>, message: string): void {
    Effect.runFork(effect.pipe(Effect.catch((error) => Effect.sync(() => logger.warn(message, toLogValue(error))))));
  }

  readonly #follow = Effect.fn("AnalyticsPreferences.followAccount")(function* (
    this: AnalyticsPreferenceService,
    user: CentralAuthUser,
  ) {
    const regionDefault = user.analyticsEnabled == null && this.#server ? yield* this.#regionDefault(user.id) : null;
    const unsent = yield* this.#writes.withPermit(
      Effect.gen({ self: this }, function* () {
        const saved = yield* readSavedAnalyticsPreference(this.#path);
        if (saved?.unsentAt != null) return true;
        const account = user.analyticsEnabled ?? this.#latestAnswer(user.id) ?? regionDefault;
        if (account === null || account === saved?.enabled || (account && saved?.keepOff)) return false;
        yield* writeAnalyticsPreference(this.#path, account, saved?.keepOff ?? false);
        this.#adopt(account);
        return false;
      }),
    );
    if (unsent) yield* this.#sendUnsent();
  }).bind(this);

  readonly #recordRegion = Effect.fn("AnalyticsPreferences.recordRegion")(function* (
    this: AnalyticsPreferenceService,
    userId: string,
  ) {
    if (this.#regionRecorded.has(userId)) return;
    this.#regionRecorded.add(userId);
    yield* this.#account
      .readAnalyticsSetting(true)
      .pipe(Effect.tapError(() => Effect.sync(() => this.#regionRecorded.delete(userId))));
  }).bind(this);

  readonly #regionDefault = Effect.fn("AnalyticsPreferences.regionDefault")(function* (
    this: AnalyticsPreferenceService,
    userId: string,
  ) {
    const now = Date.now();
    const known = this.#regionDefaults.get(userId);
    const maxAgeMs = known?.regionDefault === null ? this.#regionRetryMs : REGION_DEFAULT_REFRESH_MS;
    if (known && now - known.checkedAt < maxAgeMs) return known.regionDefault;
    this.#regionDefaults.set(userId, { checkedAt: now, regionDefault: known?.regionDefault ?? null });
    const setting = yield* this.#account.readAnalyticsSetting(false).pipe(
      Effect.tapError(() => Effect.sync(() => this.#regionDefaults.delete(userId))),
      Effect.catch((error) =>
        Effect.sync(() => {
          logger.warn("The account did not return the analytics region.", toLogValue(error));
          return null;
        }),
      ),
    );
    if (setting === null) return known?.regionDefault ?? null;
    const regionDefault = setting.enabled ?? setting.regionDefault;
    this.#regionDefaults.set(userId, { checkedAt: now, regionDefault });
    return regionDefault;
  }).bind(this);

  readonly #sendUnsent = Effect.fn("AnalyticsPreferences.sendUnsent")(function* (this: AnalyticsPreferenceService) {
    yield* this.#sends.withPermit(
      Effect.gen({ self: this }, function* () {
        const saved = yield* this.#writes.withPermit(readSavedAnalyticsPreference(this.#path));
        if (saved?.unsentAt == null) return;
        const unsentAt = saved.unsentAt;
        const account = yield* this.#request(saved.enabled, unsentAt);
        if (account === undefined) return;
        yield* this.#writes.withPermit(
          Effect.gen({ self: this }, function* () {
            const current = yield* readSavedAnalyticsPreference(this.#path);
            if (current?.unsentAt !== unsentAt) return;
            yield* this.#keep(current, account);
          }),
        );
      }),
    );
  }).bind(this);

  readonly #request = Effect.fn("AnalyticsPreferences.request")(function* (
    this: AnalyticsPreferenceService,
    enabled: boolean,
    unsentAt: number,
  ) {
    if (this.#account.getState().status !== "signed_in") return undefined;
    const state = yield* this.#account.updateAnalytics(enabled, Math.max(0, Date.now() - unsentAt));
    return state.status === "signed_in" ? (state.user.analyticsEnabled ?? null) : undefined;
  }).bind(this);

  readonly #keep = Effect.fn("AnalyticsPreferences.keep")(function* (
    this: AnalyticsPreferenceService,
    saved: SavedAnalyticsPreference,
    account: boolean | null,
  ) {
    const answer = saved.keepOff ? saved.enabled : (account ?? saved.enabled);
    yield* writeAnalyticsPreference(this.#path, answer, saved.keepOff);
    if (answer !== saved.enabled) this.#adopt(answer);
  }).bind(this);

  #adopt(enabled: boolean): void {
    this.#setTrackingEnabled(enabled);
    this.#followed(enabled);
  }
}
