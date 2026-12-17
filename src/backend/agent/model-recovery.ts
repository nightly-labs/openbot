import type { AccountUsage } from "@openbot/contracts/ipc";
import { Effect, Exit, Scope } from "effect";
import type { AgentProvider } from "../agent-client";
import type { ModelAccountUsage } from "./account-usage";

const UNTIMED_HOLD_MS = 10 * 60_000;

const UNTIMED_HOLD_MAX_MS = 4 * 60 * 60_000;

const READ_RETRY_MS = 5 * 60_000;

const READ_TRIES = 3;

const RETURN_READ_TIMEOUT_MS = 35_000;

const RESET_GRACE_MS = 30_000;

const USAGE_RECHECK_MS = 15 * 60_000;

const MAX_TIMER_MS = 2_147_483_647;

export interface RecoveryKey {
  provider: AgentProvider;
  accountId: string | null;
  model: string;
}

export type ReturnCheck = "wait" | "confirmed" | "trial";

export interface ModelRecoveryHooks {
  readUsage(limit: RecoveryKey): Effect.Effect<ModelAccountUsage | null, unknown>;
  readsUsage(provider: AgentProvider): boolean;
  available(limit: RecoveryKey): Effect.Effect<void>;
}

export interface ModelRecoveryOptions {
  hooks: ModelRecoveryHooks;
}

interface Recovery {
  limit: RecoveryKey;
  blockedAt: number;
  lastBlockedAt: number;
  strikes: number;
  needsProof: boolean;
  resetAt: number | null;
  check: "reading" | "spent" | "waiting" | null;
  spent: boolean;
  unknownReads: number;
  trial: boolean;
  timer: ReturnType<typeof setTimeout> | null;
}

export class ModelRecovery {
  readonly #hooks: ModelRecoveryHooks;
  readonly #states = new Map<string, Recovery>();
  readonly #known = new Set<string>();
  #scope = Scope.makeUnsafe();

  constructor(options: ModelRecoveryOptions) {
    this.#hooks = options.hooks;
  }

  blocked(key: string, limit: RecoveryKey, needsProof: boolean, resetAt: number | null): void {
    const now = Date.now();
    const previous = this.#states.get(key);
    if (previous?.timer) clearTimeout(previous.timer);
    const holding = previous !== undefined && now < previous.blockedAt + untimedHoldMs(previous.strikes);
    const recent = previous !== undefined && now - previous.blockedAt <= UNTIMED_HOLD_MAX_MS * 2;
    this.#known.add(key);
    this.#states.set(key, {
      limit,
      blockedAt: holding && previous ? previous.blockedAt : now,
      lastBlockedAt: now,
      strikes: holding && previous ? previous.strikes : recent && previous ? previous.strikes + 1 : 1,
      needsProof: needsProof || previous?.needsProof === true,
      resetAt: resetAt ?? null,
      check: null,
      spent: false,
      unknownReads: 0,
      trial: false,
      timer: null,
    });
  }

  untimedHoldMs(key: string): number {
    return untimedHoldMs(this.#states.get(key)?.strikes ?? 1);
  }

  startedBefore(key: string, turnStartedAt: number | null): boolean {
    const blockedAt = this.#states.get(key)?.lastBlockedAt;
    return turnStartedAt !== null && blockedAt !== undefined && turnStartedAt < blockedAt;
  }

  holds(key: string): boolean {
    return this.#states.get(key)?.spent === true;
  }

  proven(key: string): boolean {
    this.#known.add(key);
    const state = this.#states.get(key);
    if (!state) return false;
    if (state.timer) clearTimeout(state.timer);
    this.#states.delete(key);
    return state.check !== null;
  }

  forgetAccount(account: string): RecoveryKey[] {
    const checked: RecoveryKey[] = [];
    for (const [key, state] of [...this.#states]) {
      if (!key.startsWith(account)) continue;
      if (this.proven(key)) checked.push(state.limit);
    }
    return checked;
  }

  returnCheck(key: string, limit: RecoveryKey): ReturnCheck {
    let state = this.#states.get(key);
    if (!state) {
      if (this.#known.has(key)) return "confirmed";
      this.#known.add(key);
      const now = Date.now();
      state = {
        limit,
        blockedAt: now,
        lastBlockedAt: now,
        strikes: 1,
        needsProof: true,
        resetAt: null,
        check: null,
        spent: false,
        unknownReads: 0,
        trial: false,
        timer: null,
      };
      this.#states.set(key, state);
    }
    if (!state.needsProof) return "confirmed";
    if (this.#resetPassed(state) && !this.#hooks.readsUsage(limit.provider)) {
      this.proven(key);
      return "confirmed";
    }
    if (state.check !== null) return "wait";
    if (state.trial) return "trial";
    this.#read(key, state);
    return "wait";
  }

  readonly dispose = Effect.fn("ModelRecovery.dispose")(function* (this: ModelRecovery) {
    for (const state of this.#states.values()) if (state.timer) clearTimeout(state.timer);
    this.#states.clear();
    this.#known.clear();
    yield* Scope.close(this.#scope, Exit.void);
    this.#scope = Scope.makeUnsafe();
  }).bind(this);

  #read(key: string, state: Recovery): void {
    state.check = "reading";
    state.timer = null;
    Effect.runFork(this.#confirm(key, state).pipe(Effect.forkIn(this.#scope)));
  }

  #after(key: string, state: Recovery, delayMs: number, next: () => void): void {
    state.timer = setTimeout(
      () => {
        if (this.#states.get(key) === state) next();
      },
      Math.max(0, Math.min(delayMs, MAX_TIMER_MS)),
    );
  }

  readonly #confirm = Effect.fn("ModelRecovery.confirm")(function* (this: ModelRecovery, key: string, state: Recovery) {
    const usage = yield* this.#hooks.readUsage(state.limit).pipe(
      Effect.timeoutOrElse({ duration: RETURN_READ_TIMEOUT_MS, orElse: () => Effect.succeed(null) }),
      Effect.catch(() => Effect.succeed(null)),
    );
    if (this.#states.get(key) !== state) return;
    if (!usage?.limits.some((reading) => reading.primary || reading.secondary)) {
      this.#unknown(key, state);
      return;
    }
    const resetsAt = spentWindowReset(usage);
    if (resetsAt === null && usage.modelWindowUnknown) {
      this.#unknown(key, state);
      return;
    }
    if (resetsAt === null) {
      this.proven(key);
      yield* this.#hooks.available(state.limit);
      return;
    }
    state.check = "spent";
    state.spent = true;
    state.unknownReads = 0;
    const resetAt = resetsAt * 1_000 + RESET_GRACE_MS;
    state.resetAt = resetAt;
    this.#after(key, state, Math.min(resetAt - Date.now(), USAGE_RECHECK_MS), () => this.#read(key, state));
  });

  #resetPassed(state: Recovery): boolean {
    return state.resetAt !== null && Date.now() >= state.resetAt;
  }

  #unknown(key: string, state: Recovery): void {
    if (this.#resetPassed(state)) {
      this.proven(key);
      Effect.runFork(this.#hooks.available(state.limit).pipe(Effect.forkIn(this.#scope)));
      return;
    }
    state.unknownReads += 1;
    state.check = "waiting";
    if (this.#hooks.readsUsage(state.limit.provider) && state.unknownReads < READ_TRIES) {
      this.#after(key, state, READ_RETRY_MS * 2 ** (state.unknownReads - 1), () => this.#read(key, state));
      return;
    }
    const trialAt = state.blockedAt + untimedHoldMs(state.strikes);
    this.#after(key, state, trialAt - Date.now(), () => {
      state.check = null;
      state.spent = false;
      state.timer = null;
      state.trial = true;
      Effect.runFork(this.#hooks.available(state.limit).pipe(Effect.forkIn(this.#scope)));
    });
  }
}

function untimedHoldMs(strikes: number): number {
  return Math.min(UNTIMED_HOLD_MAX_MS, UNTIMED_HOLD_MS * 2 ** (strikes - 1));
}

export function spentWindowReset(usage: AccountUsage): number | null {
  const now = Date.now() / 1_000;
  let latest: number | null = null;
  for (const limit of usage.limits) {
    for (const window of [limit.primary, limit.secondary]) {
      if (!window || window.usedPercent < 100 || window.resetsAt === null || window.resetsAt <= now) continue;
      latest = Math.max(latest ?? window.resetsAt, window.resetsAt);
    }
  }
  return latest;
}
