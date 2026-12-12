import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { AccountUsage, AgentEvent, AgentRuntimeSnapshot } from "@openbot/contracts/ipc";
import { Effect, Exit, Schema, Scope } from "effect";
import type { AgentProvider } from "../agent-client";
import type { AgentStore } from "../agent-store";
import { causeHelpers } from "../effect-boundary";
import { agentProviderAccount as accountOf, providerForAgent } from "./thread-items";

export const USAGE_LIMIT_METHOD = "openbot/usageLimit";

const USAGE_LIMIT_RECHECK_MS = 15 * 60_000;

const RESET_GRACE_MS = 30_000;

const PROVIDER_FAILURE_HOLD_MS = 10 * 60_000;

const REFUSED_CREDENTIAL_HOLD_MAX_MS = 60 * 60_000;

const MAX_TIMER_MS = 2_147_483_647;

const RETURN_READ_TIMEOUT_MS = 10_000;

export interface UsageLimitHooks {
  emit(event: AgentEvent): void;
  emitRuntimeSnapshot(): void;
  scheduleDrain(agentId: string): void;
  readUsage(
    provider: AgentProvider,
    model: string,
    accountId: string | null,
  ): Effect.Effect<AccountUsage | null, UsageReadFailed>;
  held(agentIds: readonly string[]): Effect.Effect<void>;
  waits(agentId: string): boolean;
  released(limit: UsageLimitKey): Effect.Effect<void>;
  signInCoversAccount(provider: AgentProvider): boolean;
  offeredNoMore(limit: UsageLimitKey): void;
}

export interface UsageLimitGateOptions {
  store: AgentStore;
  hooks: UsageLimitHooks;
}

export interface UsageLimitKey {
  provider: AgentProvider;
  accountId: string | null;
  model: string;
}

export type RunAccount = Pick<UsageLimitKey, "provider" | "accountId">;

export function runAccountOf(agent: { provider: AgentProvider; providerAccountId?: string | undefined }): RunAccount {
  return { provider: providerForAgent(agent), accountId: accountOf(agent) };
}

interface ProviderFailure extends UsageLimitKey {
  endsAt: number;
  spent: boolean;
  refused: boolean;
  notOffered: boolean;
  unlicensed: boolean;
  reason: { agentId: string; text: string } | null;
  usageLimit: boolean;
  timer: ReturnType<typeof setTimeout>;
}

interface Refusal {
  count: number;
  endsAt: number;
}

interface NotOfferedStreak {
  holds: number;
  inRow: number;
}

interface UsageLimit extends UsageLimitKey {
  resetsAt: number | null;
  resetFromUsage: boolean;
  readBlind: boolean;
  unannounced: boolean;
  timer: ReturnType<typeof setTimeout> | null;
}

interface ReturnHold {
  spent: boolean;
  resetsAt: number | null;
  timer: ReturnType<typeof setTimeout> | null;
}

export class UsageLimitGate {
  readonly #store: AgentStore;
  readonly #hooks: UsageLimitHooks;
  readonly #limits = new Map<string, UsageLimit>();
  #scope = Scope.makeUnsafe();
  readonly #announced = new Set<AgentProvider>();
  readonly #failures = new Map<string, ProviderFailure>();
  readonly #refusals = new Map<string, Refusal>();
  readonly #notOfferedStreaks = new Map<string, NotOfferedStreak>();
  readonly #tries = new Map<string, string>();
  readonly #readReleased = new Map<string, number>();
  readonly #seen = new Set<string>();
  readonly #unconfirmed = new Set<string>();
  readonly #blockedAt = new Map<string, number>();
  readonly #returnHolds = new Map<string, ReturnHold>();

  constructor(options: UsageLimitGateOptions) {
    this.#store = options.store;
    this.#hooks = options.hooks;
  }

  mayDrain(agentId: string): boolean {
    const agent = this.#agent(agentId);
    return !agent || !this.#limits.has(limitKey(providerForAgent(agent), accountOf(agent), agent.model));
  }

  retry(agentId: string): void {
    const agent = this.#agent(agentId);
    if (!agent) return;
    const key = limitKey(providerForAgent(agent), accountOf(agent), agent.model);
    if (this.#limits.has(key)) this.#tries.set(agentId, key);
  }

  chosen(agentId: string, limit: UsageLimitKey): void {
    const key = limitKey(limit.provider, limit.accountId, limit.model);
    if (this.isFailed(limit) && !this.#limits.has(key)) this.#tries.set(agentId, key);
  }

  passesOver(agentId: string): boolean {
    const agent = this.#agent(agentId);
    if (!agent) return false;
    const limit = { provider: providerForAgent(agent), accountId: accountOf(agent), model: agent.model };
    return this.isFailed(limit) && this.#tries.get(agentId) !== limitKey(limit.provider, limit.accountId, limit.model);
  }

  mayTry(agentId: string): boolean {
    const agent = this.#agent(agentId);
    return (
      agent !== undefined &&
      this.#tries.get(agentId) === limitKey(providerForAgent(agent), accountOf(agent), agent.model)
    );
  }

  tryStarted(agentId: string): void {
    const agent = this.#agent(agentId);
    if (!agent || this.#tries.get(agentId) === limitKey(providerForAgent(agent), accountOf(agent), agent.model))
      this.#tries.delete(agentId);
  }

  isLimited(limit: UsageLimitKey): boolean {
    const key = limitKey(limit.provider, limit.accountId, limit.model);
    return this.#limits.has(key) || this.#returnHolds.get(key)?.spent === true;
  }

  returnPending(limit: UsageLimitKey): boolean {
    return this.#returnHolds.get(limitKey(limit.provider, limit.accountId, limit.model))?.spent === false;
  }

  returnConfirmed(limit: UsageLimitKey): boolean {
    const key = limitKey(limit.provider, limit.accountId, limit.model);
    if (this.#seen.has(key) && !this.#unconfirmed.has(key)) return true;
    if (!this.#returnHolds.has(key)) {
      const hold: ReturnHold = { spent: false, resetsAt: null, timer: null };
      this.#returnHolds.set(key, hold);
      this.#readReturn(key, limit, hold);
    }
    return false;
  }

  failureKey(agentId: string, model: string | null = null, run?: RunAccount): string | null {
    const agent = this.#agent(agentId);
    if (!agent) return null;
    const { provider, accountId } = run ?? runAccountOf(agent);
    return limitKey(provider, accountId, model ?? agent.model);
  }

  isFailed(limit: UsageLimitKey): boolean {
    return (
      this.#failures.has(limitKey(limit.provider, limit.accountId, limit.model)) ||
      this.#refusedAccount(limit) !== undefined
    );
  }

  failureReason(limit: UsageLimitKey, agentId: string): string | null {
    const reason = this.#failures.get(limitKey(limit.provider, limit.accountId, limit.model))?.reason;
    return reason?.agentId === agentId ? reason.text : null;
  }

  isSpent(limit: UsageLimitKey): boolean {
    return this.#failures.get(limitKey(limit.provider, limit.accountId, limit.model))?.spent === true;
  }

  isUnlicensed(limit: UsageLimitKey): boolean {
    return this.#failures.get(limitKey(limit.provider, limit.accountId, limit.model))?.unlicensed === true;
  }

  isUsageLimitFailure(limit: UsageLimitKey): boolean {
    return this.#failures.get(limitKey(limit.provider, limit.accountId, limit.model))?.usageLimit === true;
  }

  backupWaitEnd(backups: readonly UsageLimitKey[]): number | null {
    const now = Date.now();
    const ends = backups.flatMap((limit) => {
      const key = limitKey(limit.provider, limit.accountId, limit.model);
      const reached = this.#limits.get(key);
      const failure = this.#failures.get(key);
      const refusal = this.#refusedAccount(limit);
      if (!reached && !failure && !refusal) return [];
      const endsAt = Math.max(
        failure?.endsAt ?? 0,
        refusal?.endsAt ?? 0,
        reached ? (reached.resetsAt ?? Number.POSITIVE_INFINITY) * 1_000 : 0,
      );
      return endsAt > now ? [endsAt] : [];
    });
    return ends.length > 0 ? Math.ceil(Math.min(now + PROVIDER_FAILURE_HOLD_MS, ...ends) / 1_000) : null;
  }

  failed(
    agentId: string,
    model: string | null = null,
    resetDelayMs: number | null = null,
    spent = false,
    refused = false,
    notOffered = false,
    reason: string | null = null,
    unlicensed = false,
    usageLimit = false,
    run?: RunAccount,
  ): void {
    const agent = this.#agent(agentId);
    if (!agent) return;
    const { provider, accountId } = run ?? runAccountOf(agent);
    const turnModel = model ?? agent.model;
    const key = limitKey(provider, accountId, turnModel);
    const dropped = this.#forgetReturnHold(key);
    this.#blocked(key, usageLimit || spent);
    if (this.#tries.get(agentId) === key) this.#tries.delete(agentId);
    const previous = this.#failures.get(key);
    if (previous) clearTimeout(previous.timer);
    const hold = Math.max(
      refused
        ? this.#refusedHold(key, previous?.refused === true && previous.endsAt > Date.now())
        : PROVIDER_FAILURE_HOLD_MS,
      (resetDelayMs ?? 0) + RESET_GRACE_MS,
    );
    const endsAt =
      notOffered || unlicensed ? Number.POSITIVE_INFINITY : Math.max(previous?.endsAt ?? 0, Date.now() + hold);
    this.#failures.set(key, {
      provider,
      accountId,
      model: turnModel,
      endsAt,
      spent: spent || previous?.spent === true,
      refused: refused || previous?.refused === true,
      notOffered: notOffered || previous?.notOffered === true,
      unlicensed: unlicensed || previous?.unlicensed === true,
      reason: reason ? { agentId, text: reason } : null,
      usageLimit,
      timer: this.#armFailure(key, endsAt),
    });
    if (dropped) this.#wakeReturning(provider, turnModel);
    this.#hooks.emitRuntimeSnapshot();
  }

  notOffered(agentId: string, model: string | null = null, reason: string | null = null, run?: RunAccount): void {
    const agent = this.#agent(agentId);
    if (!agent) return;
    const { provider, accountId } = run ?? runAccountOf(agent);
    const limit = { provider, accountId, model: model ?? agent.model };
    const key = limitKey(provider, accountId, limit.model);
    const previous = this.#failures.get(key);
    const held = previous?.notOffered === true && previous.endsAt > Date.now();
    this.failed(agentId, model, null, false, false, true, reason, false, false, run);
    const failure = this.#failures.get(key);
    if (!failure) return;
    const last = this.#notOfferedStreaks.get(key);
    const streak = { holds: (last?.holds ?? 0) + (held ? 0 : 1), inRow: (last?.inRow ?? 0) + 1 };
    this.#notOfferedStreaks.set(key, streak);
    if (!failure.unlicensed) {
      clearTimeout(failure.timer);
      failure.endsAt =
        Date.now() + Math.min(REFUSED_CREDENTIAL_HOLD_MAX_MS, PROVIDER_FAILURE_HOLD_MS * 2 ** (streak.holds - 1));
      failure.timer = this.#armFailure(key, failure.endsAt);
    }
    if (this.offersNoMore(limit)) this.#hooks.offeredNoMore(limit);
  }

  offersNoMore(limit: UsageLimitKey): boolean {
    const key = limitKey(limit.provider, limit.accountId, limit.model);
    return this.#failures.get(key)?.notOffered === true && (this.#notOfferedStreaks.get(key)?.inRow ?? 0) >= 2;
  }

  #refusedHold(key: string, held: boolean): number {
    const now = Date.now();
    const last = this.#refusals.get(key);
    const count = !last || last.endsAt + REFUSED_CREDENTIAL_HOLD_MAX_MS < now ? 1 : held ? last.count : last.count + 1;
    const hold = Math.min(REFUSED_CREDENTIAL_HOLD_MAX_MS, PROVIDER_FAILURE_HOLD_MS * 2 ** (count - 1));
    this.#refusals.set(key, { count, endsAt: Math.max(last?.endsAt ?? 0, now + hold) });
    return hold;
  }

  #armFailure(key: string, endsAt: number): ReturnType<typeof setTimeout> {
    return setTimeout(
      () => {
        const failure = this.#failures.get(key);
        if (failure && failure.endsAt > Date.now()) failure.timer = this.#armFailure(key, failure.endsAt);
        else Effect.runFork(this.#releaseFailure(key).pipe(Effect.forkIn(this.#scope)));
      },
      Math.min(MAX_TIMER_MS, endsAt - Date.now()),
    );
  }

  limitedAgents(): NonNullable<AgentRuntimeSnapshot["usageLimits"]> {
    return this.#store.list().flatMap((agent) => {
      const limit = this.#limits.get(limitKey(providerForAgent(agent), accountOf(agent), agent.model));
      return limit ? [{ agentId: agent.id, resetsAt: limit.resetsAt }] : [];
    });
  }

  limitedModels(): NonNullable<AgentRuntimeSnapshot["usageLimitedModels"]> {
    return [...this.#limits.values()].slice(0, INPUT_LIMITS.agents).map((limit) => ({
      provider: limit.provider,
      model: limit.model,
      ...(limit.accountId ? { providerAccountId: limit.accountId } : {}),
    }));
  }

  failedModels(): NonNullable<AgentRuntimeSnapshot["failedModels"]> {
    return [...this.#failures.values()].slice(0, INPUT_LIMITS.agents).map((failure) => ({
      provider: failure.provider,
      model: failure.model,
      ...(failure.accountId ? { providerAccountId: failure.accountId } : {}),
    }));
  }

  readonly reached = Effect.fn("UsageLimitGate.reached")(function* (
    this: UsageLimitGate,
    agentId: string,
    resetsAt: number | null,
    model: string | null = null,
    run?: RunAccount,
  ) {
    const agent = this.#agent(agentId);
    if (!agent) return;
    const { provider, accountId } = run ?? runAccountOf(agent);
    const turnModel = model ?? agent.model;
    const key = limitKey(provider, accountId, turnModel);
    const dropped = this.#forgetReturnHold(key);
    this.#blocked(key, true);
    const limit = this.#limits.get(key) ?? {
      provider,
      accountId,
      model: turnModel,
      resetsAt: null,
      resetFromUsage: false,
      readBlind: false,
      unannounced: false,
      timer: null,
    };
    const future = (value: number | null) => (value !== null && value * 1_000 > Date.now() ? value : null);
    const named = future(resetsAt);
    limit.resetsAt = named ?? future(limit.resetsAt);
    if (named !== null) limit.resetFromUsage = false;
    const readReleased = this.#readReleased.get(key);
    this.#readReleased.delete(key);
    if (named !== null && readReleased !== undefined && readReleased * 1_000 > Date.now()) limit.readBlind = true;
    else if (limit.resetsAt === null) limit.readBlind = false;
    this.#limits.set(key, limit);
    this.#arm(key, limit);
    if (dropped) this.#wakeReturning(provider, turnModel);
    yield* this.#hooks.held(this.#heldAgents(limit).map((held) => held.id));
    this.#hooks.emitRuntimeSnapshot();
    if (limit.resetsAt !== null) {
      this.#announce(agentId, limit);
      return;
    }
    yield* this.#readReset(key, limit).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          if (this.#limits.get(key) === limit) this.#announce(agentId, limit);
        }),
      ),
      Effect.forkIn(this.#scope),
    );
  }).bind(this);

  readonly spentWindowReset = Effect.fn("UsageLimitGate.spentWindowReset")(function* (
    this: UsageLimitGate,
    agentId: string,
    model: string | null = null,
    run?: RunAccount,
  ) {
    const agent = this.#agent(agentId);
    if (!agent) return null;
    const { provider, accountId } = run ?? runAccountOf(agent);
    const usage = yield* this.#hooks.readUsage(provider, model ?? agent.model, accountId).pipe(
      Effect.timeoutOrElse({ duration: RETURN_READ_TIMEOUT_MS, orElse: () => Effect.succeed(null) }),
      Effect.catch(() => Effect.succeed(null)),
    );
    return usage ? spentWindowReset(usage) : null;
  }).bind(this);

  readonly completed = Effect.fn("UsageLimitGate.completed")(function* (
    this: UsageLimitGate,
    agentId: string,
    model: string | null = null,
    run?: RunAccount,
    turnStartedAt: number | null = null,
  ) {
    const agent = this.#agent(agentId);
    if (!agent) return;
    const { provider, accountId } = run ?? runAccountOf(agent);
    const key = limitKey(provider, accountId, model ?? agent.model);
    if (!this.#startedBeforeBlock(key, turnStartedAt)) {
      this.#blockedAt.delete(key);
      this.#unconfirmed.delete(key);
      this.#readReleased.delete(key);
      this.#refusals.delete(key);
      this.#notOfferedStreaks.delete(key);
      if (this.#forgetReturnHold(key))
        yield* this.#hooks.released({ provider, accountId, model: model ?? agent.model });
      if (this.#limits.has(key)) yield* this.#release(key);
      if (this.#failures.has(key)) yield* this.#releaseFailure(key);
    }
    if (this.#hooks.signInCoversAccount(provider)) {
      const account = limitKey(provider, accountId, "");
      const provesAccount = (refusedKey: string) =>
        refusedKey.startsWith(account) && !this.#startedBeforeBlock(refusedKey, turnStartedAt);
      for (const refusedKey of [...this.#refusals.keys()])
        if (provesAccount(refusedKey)) this.#refusals.delete(refusedKey);
      for (const [refusedKey, failure] of [...this.#failures])
        if (failure.refused && provesAccount(refusedKey)) yield* this.#releaseFailure(refusedKey);
    }
    if (![...this.#limits.values()].some((limit) => limit.provider === provider)) this.#announced.delete(provider);
  }).bind(this);

  readonly accountReset = Effect.fn("UsageLimitGate.accountReset")(function* (
    this: UsageLimitGate,
    provider: AgentProvider,
    accountId: string | null,
  ) {
    const account = limitKey(provider, accountId, "");
    for (const key of [...this.#readReleased.keys()]) if (key.startsWith(account)) this.#readReleased.delete(key);
    for (const key of [...this.#unconfirmed]) if (key.startsWith(account)) this.#unconfirmed.delete(key);
    for (const key of [...this.#blockedAt.keys()]) if (key.startsWith(account)) this.#blockedAt.delete(key);
    for (const key of [...this.#returnHolds.keys()])
      if (key.startsWith(account) && this.#forgetReturnHold(key))
        yield* this.#hooks.released({ provider, accountId, model: key.slice(account.length) });
    for (const [key, limit] of [...this.#limits])
      if (limit.provider === provider && limit.accountId === accountId) yield* this.#release(key, true);
  }).bind(this);

  readonly credentialChanged = Effect.fn("UsageLimitGate.credentialChanged")(function* (
    this: UsageLimitGate,
    provider: AgentProvider,
    accountId: string | null,
  ) {
    const account = limitKey(provider, accountId, "");
    for (const key of [...this.#refusals.keys()]) if (key.startsWith(account)) this.#refusals.delete(key);
    for (const key of [...this.#notOfferedStreaks.keys()])
      if (key.startsWith(account)) this.#notOfferedStreaks.delete(key);
    for (const [key, failure] of [...this.#failures])
      if ((failure.refused || failure.notOffered || failure.unlicensed) && key.startsWith(account))
        yield* this.#releaseFailure(key);
  }).bind(this);

  readonly dispose = Effect.fn("UsageLimitGate.dispose")(function* (this: UsageLimitGate) {
    for (const limit of this.#limits.values()) if (limit.timer) clearTimeout(limit.timer);
    this.#limits.clear();
    for (const failure of this.#failures.values()) clearTimeout(failure.timer);
    this.#failures.clear();
    this.#refusals.clear();
    this.#notOfferedStreaks.clear();
    this.#tries.clear();
    this.#readReleased.clear();
    for (const hold of this.#returnHolds.values()) if (hold.timer) clearTimeout(hold.timer);
    this.#returnHolds.clear();
    this.#seen.clear();
    this.#unconfirmed.clear();
    this.#blockedAt.clear();
    this.#announced.clear();
    yield* Scope.close(this.#scope, Exit.void);
    this.#scope = Scope.makeUnsafe();
  }).bind(this);

  announceHeld(agentId: string): void {
    const agent = this.#agent(agentId);
    if (!agent) return;
    const limit = this.#limits.get(limitKey(providerForAgent(agent), accountOf(agent), agent.model));
    if (limit?.unannounced) this.#announce(agentId, limit);
  }

  #agent(agentId: string) {
    return this.#store.list().find((candidate) => candidate.id === agentId);
  }

  #refusedAccount(limit: UsageLimitKey): ProviderFailure | undefined {
    if (!this.#hooks.signInCoversAccount(limit.provider)) return undefined;
    let latest: ProviderFailure | undefined;
    for (const failure of this.#failures.values())
      if (
        failure.refused &&
        failure.provider === limit.provider &&
        failure.accountId === limit.accountId &&
        (!latest || failure.endsAt > latest.endsAt)
      )
        latest = failure;
    return latest;
  }

  #announce(agentId: string, limit: UsageLimit): void {
    if (this.#announced.has(limit.provider)) return;
    const waiting = this.#heldAgents(limit).filter((agent) => this.#hooks.waits(agent.id));
    const shown = waiting.find((agent) => agent.id === agentId) ?? waiting[0];
    limit.unannounced = !shown;
    if (!shown) return;
    this.#announced.add(limit.provider);
    this.#hooks.emit({
      type: "usage-limit-reached",
      agentId: shown.id,
      provider: limit.provider,
      resetsAt: limit.resetsAt,
      agentCount: waiting.length,
    });
  }

  #arm(key: string, limit: UsageLimit): void {
    if (limit.timer) clearTimeout(limit.timer);
    const untilReset =
      limit.resetsAt === null ? USAGE_LIMIT_RECHECK_MS : limit.resetsAt * 1_000 - Date.now() + RESET_GRACE_MS;
    const delay = limit.readBlind ? untilReset : Math.min(untilReset, USAGE_LIMIT_RECHECK_MS);
    limit.timer = setTimeout(
      () => Effect.runFork(this.#fire(key, limit).pipe(Effect.forkIn(this.#scope))),
      Math.max(0, Math.min(delay, MAX_TIMER_MS)),
    );
  }

  readonly #fire = Effect.fn("UsageLimitGate.fire")(function* (this: UsageLimitGate, key: string, limit: UsageLimit) {
    if (this.#limits.get(key) !== limit) return;
    limit.timer = null;
    if (limit.resetsAt !== null && limit.resetsAt * 1_000 + RESET_GRACE_MS <= Date.now()) {
      yield* this.#release(key, true);
      return;
    }
    if (limit.readBlind) {
      this.#arm(key, limit);
      return;
    }
    const known = limit.resetsAt;
    const named = limit.resetFromUsage ? null : known;
    const resetsAt = yield* this.#readReset(key, limit);
    if (this.#limits.get(key) !== limit || limit.timer !== null || typeof resetsAt === "number") return;
    if (resetsAt === null || known === null) {
      if (named !== null) this.#readReleased.set(key, named);
      yield* this.#release(key);
    } else this.#arm(key, limit);
  });

  readonly #readReset = Effect.fn("UsageLimitGate.readReset")(function* (
    this: UsageLimitGate,
    key: string,
    limit: UsageLimit,
  ) {
    const named = limit.resetFromUsage ? null : limit.resetsAt;
    const usage = yield* this.#hooks
      .readUsage(limit.provider, limit.model, limit.accountId)
      .pipe(Effect.catch(() => Effect.succeed(null)));
    if (this.#limits.get(key) !== limit) return null;
    if (limit.resetsAt !== null && !limit.resetFromUsage && limit.resetsAt !== named) return limit.resetsAt;
    if (!usage?.limits.some((reading) => reading.primary || reading.secondary)) return undefined;
    const resetsAt = spentWindowReset(usage);
    if (resetsAt === null) return null;
    if (named !== null) {
      this.#arm(key, limit);
      return named;
    }
    const changed = limit.resetsAt !== resetsAt;
    limit.resetsAt = resetsAt;
    limit.resetFromUsage = true;
    this.#arm(key, limit);
    if (changed) this.#hooks.emitRuntimeSnapshot();
    return resetsAt;
  });

  readonly #release = Effect.fn("UsageLimitGate.release")(function* (this: UsageLimitGate, key: string, reset = false) {
    const limit = this.#limits.get(key);
    if (!limit) return;
    if (limit.timer) clearTimeout(limit.timer);
    this.#limits.delete(key);
    for (const [agentId, tryKey] of this.#tries) if (tryKey === key) this.#tries.delete(agentId);
    if (reset && ![...this.#limits.values()].some((other) => other.provider === limit.provider))
      this.#announced.delete(limit.provider);
    this.#hooks.emitRuntimeSnapshot();
    for (const agent of this.#heldAgents(limit)) this.#hooks.scheduleDrain(agent.id);
    yield* this.#hooks.released({ provider: limit.provider, accountId: limit.accountId, model: limit.model });
  });

  readonly #releaseFailure = Effect.fn("UsageLimitGate.releaseFailure")(function* (this: UsageLimitGate, key: string) {
    const failure = this.#failures.get(key);
    if (!failure) return;
    clearTimeout(failure.timer);
    this.#failures.delete(key);
    if (!this.#limits.has(key))
      for (const [agentId, tryKey] of this.#tries) if (tryKey === key) this.#tries.delete(agentId);
    if (failure.refused && this.#refusedAccount(failure) === undefined) this.#wakeRefusedAccount(failure);
    this.#hooks.emitRuntimeSnapshot();
    yield* this.#hooks.released({ provider: failure.provider, accountId: failure.accountId, model: failure.model });
  });

  #wakeRefusedAccount(failure: ProviderFailure): void {
    if (!this.#hooks.signInCoversAccount(failure.provider)) return;
    const account = limitKey(failure.provider, failure.accountId, "");
    for (const [agentId, tryKey] of this.#tries)
      if (tryKey.startsWith(account) && !this.#limits.has(tryKey)) this.#tries.delete(agentId);
    for (const agent of this.#store.list()) {
      const returnTo = agent.usageLimitReturn;
      if (returnTo?.provider === failure.provider && accountOf(returnTo) === failure.accountId)
        this.#hooks.scheduleDrain(agent.id);
    }
  }

  #readReturn(key: string, limit: UsageLimitKey, hold: ReturnHold): void {
    Effect.runFork(this.#confirmReturn(key, limit, hold).pipe(Effect.forkIn(this.#scope)));
  }

  readonly #confirmReturn = Effect.fn("UsageLimitGate.confirmReturn")(function* (
    this: UsageLimitGate,
    key: string,
    limit: UsageLimitKey,
    hold: ReturnHold,
  ) {
    hold.timer = null;
    const usage = yield* this.#hooks.readUsage(limit.provider, limit.model, limit.accountId).pipe(
      Effect.timeoutOrElse({ duration: RETURN_READ_TIMEOUT_MS, orElse: () => Effect.succeed(null) }),
      Effect.catch(() => Effect.succeed(null)),
    );
    if (this.#returnHolds.get(key) !== hold) return;
    const resetsAt = usage?.limits.some((reading) => reading.primary || reading.secondary)
      ? spentWindowReset(usage)
      : hold.resetsAt;
    if (resetsAt !== null && resetsAt * 1_000 + RESET_GRACE_MS > Date.now()) {
      const waited = !hold.spent;
      hold.spent = true;
      hold.resetsAt = resetsAt;
      const untilReset = resetsAt * 1_000 - Date.now() + RESET_GRACE_MS;
      hold.timer = setTimeout(
        () => this.#readReturn(key, limit, hold),
        Math.max(0, Math.min(untilReset, USAGE_LIMIT_RECHECK_MS)),
      );
      if (waited) this.#wakeReturning(limit.provider, limit.model);
      return;
    }
    this.#forgetReturnHold(key);
    this.#unconfirmed.delete(key);
    yield* this.#hooks.released({ provider: limit.provider, accountId: limit.accountId, model: limit.model });
  });

  #blocked(key: string, needsUsageRead: boolean): void {
    this.#blockedAt.set(key, Date.now());
    if (needsUsageRead) this.#unconfirmed.add(key);
  }

  #startedBeforeBlock(key: string, turnStartedAt: number | null): boolean {
    const blockedAt = this.#blockedAt.get(key);
    return turnStartedAt !== null && blockedAt !== undefined && turnStartedAt < blockedAt;
  }

  #forgetReturnHold(key: string): boolean {
    this.#seen.add(key);
    const hold = this.#returnHolds.get(key);
    if (!hold) return false;
    if (hold.timer) clearTimeout(hold.timer);
    this.#returnHolds.delete(key);
    return true;
  }

  #wakeReturning(provider: AgentProvider, model: string): void {
    for (const agent of this.#store.list()) {
      const returnTo = agent.usageLimitReturn;
      if (returnTo?.provider === provider && returnTo.model === model) this.#hooks.scheduleDrain(agent.id);
    }
  }

  #heldAgents(limit: UsageLimit) {
    return this.#store
      .list()
      .filter(
        (agent) =>
          providerForAgent(agent) === limit.provider &&
          accountOf(agent) === limit.accountId &&
          agent.model === limit.model,
      );
  }
}

function limitKey(provider: AgentProvider, accountId: string | null, model: string): string {
  return `${provider}\u0000${accountId ?? ""}\u0000${model}`;
}

function spentWindowReset(usage: AccountUsage): number | null {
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

export class UsageReadFailed extends Schema.TaggedError<UsageReadFailed>()("UsageReadFailed", {
  cause: Schema.Defect(),
}) {}

export const { rewrap: toUsageReadFailed } = causeHelpers(UsageReadFailed);
