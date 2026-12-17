import { randomUUID } from "node:crypto";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type {
  AgentContextCategoryUsage,
  AgentContextCompactionReason,
  AgentContextState,
  AgentSummary,
} from "@openbot/contracts/ipc";
import { AGENT_LIST_LIMIT_WITHOUT_LARGE_LISTS } from "@openbot/contracts/team-protocol/large-agent-lists-v1";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Schema } from "effect";
import type { AgentClient } from "../agent-client";
import type { AgentStore } from "../agent-store";
import { causeHelpers } from "../effect-boundary";
import { decodeRecordResponse, getRecord } from "../protocol";
import { finiteNumberOrNull } from "./account-usage";
import { BackgroundCompaction } from "./background-compaction";
import { CacheExpiryCompaction } from "./cache-expiry-compaction";
import type { FailureContext } from "./failure-signal";
import type { ProviderPort } from "./provider-runtime";
import type { ThreadOperationFailed } from "./thread-lifecycle";

interface ThreadContextBudget {
  usedTokens: number;
  contextWindow: number;
  compactionWindow: number;
  pending: boolean;
  phase: "idle" | "requested" | "running" | "stopping";
  compactionTurnId: string | null;
  lastCompactedTokens: number | null;
  ineffectiveCompactions: number;
  failedCompactions: number;
  awaitingUsage: boolean;
  compactionResultTokens: number | null;
  repeatedCompactions: number;
  compactedInTurn?: boolean;
  stoppedByUser?: boolean;
}

const logger = createOpenBotLogger("context-compaction");

export const CONTEXT_COMPACTION_THRESHOLD = 0.8;
const INEFFECTIVE_COMPACTION_SHARE = CONTEXT_COMPACTION_THRESHOLD - 0.1;
const INEFFECTIVE_COMPACTION_LIMIT = 2;
const FAILED_COMPACTION_LIMIT = 2;
const REPEATED_COMPACTION_LIMIT = 2;

function minimumGrowth(contextWindow: number): number {
  return Math.max(1_024, Math.floor(contextWindow * 0.05));
}

function unknownBudget(): ThreadContextBudget {
  return {
    usedTokens: 0,
    contextWindow: 1,
    compactionWindow: 1,
    pending: false,
    phase: "idle",
    compactionTurnId: null,
    lastCompactedTokens: null,
    ineffectiveCompactions: 0,
    failedCompactions: 0,
    awaitingUsage: false,
    compactionResultTokens: null,
    repeatedCompactions: 0,
  };
}

function compactionWindowFor(contextWindow: number, size: number | null): number {
  return size === null ? contextWindow : Math.min(contextWindow, Math.ceil(size / CONTEXT_COMPACTION_THRESHOLD));
}

function stopped(budget: ThreadContextBudget): boolean {
  return (
    budget.ineffectiveCompactions >= INEFFECTIVE_COMPACTION_LIMIT || budget.failedCompactions >= FAILED_COMPACTION_LIMIT
  );
}
const RETRY_COMPACTION_SHARE = 0.5;
const CHARACTERS_PER_TOKEN = 4;
const CONTEXT_COMPACTION_TIMEOUT_MS = 120_000;
const CONTEXT_COMPACTION_RUN_FACTOR = 10;
const CONTEXT_COMPACTION_RETRY_FACTOR = 5;
export const USAGE_CHANGE_DELAY_MS = 250;

export type ContextCompactionTrigger = "size_limit" | "provider" | "manual" | "cache_expiry";

export interface ContextCompactionReport {
  trigger: ContextCompactionTrigger;
  status: "completed" | "failed";
  beforeTokens: number | null;
  afterTokens: number | null;
  windowTokens: number | null;
  durationMs: number | null;
}

export interface ContextUsageAtTurnEnd {
  contextTokens: number;
  contextWindowTokens: number;
}

export interface ContextCompactionOptions {
  timeoutMs?: number | undefined;
  cacheExpiryDelayMs?: number | undefined;
  cacheExpiryEnabled?: (() => boolean) | undefined;
  backgroundCompactionEnabled?: (() => boolean) | undefined;
  compactionSize?: ((provider: AgentClient["provider"]) => number | null) | undefined;
  store: AgentStore;
  providers: ProviderPort;
  emitError(code: string, error: unknown, agentId?: string, context?: FailureContext): void;
  scheduleDrain(agentId: string): void;
  rotateSession(
    agentId: string,
    client: AgentClient,
    threadId: string,
  ): Effect.Effect<string | null, ThreadOperationFailed>;
  loadSession(agentId: string, client: AgentClient, threadId: string): Effect.Effect<boolean, ThreadOperationFailed>;
  rotatesSession(agentId: string, threadId: string): boolean;
  adoptPreparedSession?(
    agentId: string,
    client: AgentClient,
    threadId: string,
    requested: boolean,
  ): Effect.Effect<string | null, ThreadOperationFailed>;
  runningCompactionMode?(agent: AgentSummary): AgentClient["contextCompaction"];
  isStopping(): boolean;
  changed?(): void;
  compacted?(threadId: string): void;
  reported?(threadId: string, report: ContextCompactionReport): void;
  compactBeforeCacheExpiry?(agentId: string, threadId: string): void;
}

export function compactsOnRequest(mode: AgentClient["contextCompaction"]): boolean {
  return mode === "events" || mode === "request" || mode === "handoff";
}

function compactsInSession(client: AgentClient): boolean {
  return (
    client.contextCompaction === "events" ||
    client.contextCompaction === "request" ||
    (client.contextCompaction === "native" && client.compactsOnDemand === true)
  );
}

function compactsWhenAsked(client: AgentClient, reason: AgentContextCompactionReason | undefined): boolean {
  return compactsOnRequest(client.contextCompaction) || (reason !== undefined && client.compactsOnDemand === true);
}

const UNKNOWN_CONTEXT = { usage: null, compaction: null } as const;

interface CompactionHold {
  agentId: string;
  client: AgentClient | null;
  turnId: string | null;
}

interface RefusalHold {
  agentId: string;
  client: AgentClient;
  timer: NodeJS.Timeout;
}

export class ContextCompaction {
  readonly #store: AgentStore;
  readonly #providers: ProviderPort;
  readonly #emitError: (code: string, error: unknown, agentId?: string, context?: FailureContext) => void;
  readonly #scheduleDrain: (agentId: string) => void;
  readonly #rotateSession: ContextCompactionOptions["rotateSession"];
  readonly #loadSession: ContextCompactionOptions["loadSession"];
  readonly #rotatesSession: ContextCompactionOptions["rotatesSession"];
  readonly #adoptPreparedSession: ContextCompactionOptions["adoptPreparedSession"];
  readonly #compactionMode: (agent: AgentSummary) => AgentClient["contextCompaction"];
  readonly #isStopping: () => boolean;
  readonly #compactionSize: (provider: AgentClient["provider"]) => number | null;
  readonly #budgets = new Map<string, ThreadContextBudget>();
  readonly #compacting = new Map<string, CompactionHold>();
  readonly #refusals = new Map<string, RefusalHold>();
  readonly #timeoutMs: number;
  readonly #runTimeoutMs: number;
  readonly #retryTimeoutMs: number;
  readonly #graceMs: number;
  readonly #display = new Map<string, Omit<AgentContextState, "agentId" | "threadId">>();
  readonly #awaitingPostCompaction = new Set<string>();
  readonly #usageWhileCompacting = new Map<string, NonNullable<AgentContextState["usage"]>>();
  readonly #estimating = new Set<string>();
  readonly #durations = new Map<string, number>();
  readonly #changed: () => void;
  readonly #compacted: (threadId: string) => void;
  readonly #reported: (threadId: string, report: ContextCompactionReport) => void;
  readonly #triggers = new Map<string, { trigger: ContextCompactionTrigger; startedAt: number | null }>();
  readonly #pendingReports = new Map<string, ContextCompactionReport>();
  readonly #timers = new Map<string, NodeJS.Timeout>();
  readonly #deadlines = new Map<string, number>();
  readonly #retriedThreads = new Set<string>();
  readonly #reasons = new Map<string, AgentContextCompactionReason>();
  readonly #cacheExpiry: CacheExpiryCompaction;
  readonly #background: BackgroundCompaction;
  #usageTimer: NodeJS.Timeout | null = null;

  constructor(options: ContextCompactionOptions) {
    this.#changed = options.changed ?? (() => {});
    this.#compacted = options.compacted ?? (() => {});
    this.#reported = options.reported ?? (() => {});
    this.#timeoutMs = options.timeoutMs ?? CONTEXT_COMPACTION_TIMEOUT_MS;
    this.#runTimeoutMs = this.#timeoutMs * CONTEXT_COMPACTION_RUN_FACTOR;
    this.#retryTimeoutMs = this.#timeoutMs * CONTEXT_COMPACTION_RETRY_FACTOR;
    this.#graceMs = Math.ceil(this.#timeoutMs / 4);
    this.#store = options.store;
    this.#compactionSize = options.compactionSize ?? (() => null);
    this.#providers = options.providers;
    this.#emitError = options.emitError;
    this.#scheduleDrain = options.scheduleDrain;
    this.#rotateSession = options.rotateSession;
    this.#loadSession = options.loadSession;
    this.#rotatesSession = options.rotatesSession;
    this.#adoptPreparedSession = options.adoptPreparedSession;
    this.#compactionMode = options.runningCompactionMode ?? (() => undefined);
    this.#isStopping = options.isStopping;
    this.#cacheExpiry = new CacheExpiryCompaction({
      usedTokens: (threadId) => this.#display.get(threadId)?.usage?.usedTokens ?? null,
      start: (agentId, threadId) => options.compactBeforeCacheExpiry?.(agentId, threadId),
      delayMs: options.cacheExpiryDelayMs,
      enabled: options.cacheExpiryEnabled,
    });
    this.#background = new BackgroundCompaction({ enabled: options.backgroundCompactionEnabled });
  }

  get runTimeoutMs(): number {
    return this.#runTimeoutMs;
  }

  snapshot(): AgentContextState[] {
    return this.#store.list().flatMap((agent) => {
      const session = agent.threadId
        ? this.#store.database.activeProviderSession(agent.threadId, agent.provider)
        : null;
      if (!session || !agent.threadId) return [];
      const display =
        this.#display.get(session.externalSessionId) ??
        (this.#compactsMainChatOnRequest(agent, session.externalSessionId) ? UNKNOWN_CONTEXT : null);
      return display
        ? [
            {
              agentId: agent.id,
              threadId: agent.threadId,
              ...display,
              usage: this.#currentUsage(display.usage, agent.provider),
            },
          ]
        : [];
    });
  }

  compactionSizeChanged(): void {
    if (this.#display.size > 0) this.#scheduleUsageChange();
  }

  #currentUsage(usage: AgentContextState["usage"], provider: AgentClient["provider"]): AgentContextState["usage"] {
    return usage && usage.autoCompactAt !== null
      ? { ...usage, autoCompactAt: this.autoCompactAt(provider, usage.windowTokens) }
      : usage;
  }

  threadSnapshot(threads: Array<{ id: string; threadId: string }>): AgentContextState[] {
    const agents = new Map(this.#store.list().map((agent) => [agent.id, agent]));
    return threads
      .flatMap(({ id: agentId, threadId }) => {
        const agent = agents.get(agentId);
        const offersCompaction = agent !== undefined && this.#compactsTaskOnRequest(agent);
        if (!agent || (this.#display.size === 0 && !offersCompaction)) return [];
        const session = this.#store.database.activeProviderSession(threadId, agent.provider);
        const display = session
          ? (this.#display.get(session.externalSessionId) ?? (offersCompaction ? UNKNOWN_CONTEXT : null))
          : null;
        if (!display) return [];
        const usage =
          display.usage && this.#providers.clientForAgent(agent)?.contextCompaction === "handoff"
            ? { ...display.usage, autoCompactAt: null }
            : this.#currentUsage(display.usage, agent.provider);
        return [{ agentId, threadId, usage, compaction: display.compaction }];
      })
      .slice(0, Math.max(agents.size, AGENT_LIST_LIMIT_WITHOUT_LARGE_LISTS) * INPUT_LIMITS.agentTasks);
  }

  #compactsMainChatOnRequest(agent: AgentSummary, externalThreadId: string): boolean {
    const mode = this.#compactionMode(agent);
    return compactsOnRequest(mode) && (mode !== "handoff" || this.#rotatesSession(agent.id, externalThreadId));
  }

  #compactsTaskOnRequest(agent: AgentSummary): boolean {
    const mode = this.#compactionMode(agent);
    return compactsOnRequest(mode) && mode !== "handoff";
  }

  observeUsage(
    threadId: string,
    usedTokens: number,
    windowTokens: number,
    nativeManaged: boolean,
    autoCompactAt: number | null,
    estimated = false,
    categories?: AgentContextCategoryUsage[],
  ): void {
    if (!Number.isFinite(usedTokens) || usedTokens < 0 || !Number.isFinite(windowTokens) || windowTokens <= 0) return;
    const display = this.#display.get(threadId) ?? { usage: null, compaction: null };
    const previous = display.usage;
    display.usage = {
      usedTokens,
      windowTokens,
      nativeManaged,
      autoCompactAt,
      estimated,
      ...(categories ? { categories } : {}),
    };
    if (display.compaction?.status === "running") this.#usageWhileCompacting.set(threadId, display.usage);
    const after = display.compaction?.status === "completed" && this.#awaitingPostCompaction.delete(threadId);
    if (after && display.compaction) display.compaction.afterTokens = usedTokens;
    if (after) this.#sendPendingReport(threadId, usedTokens);
    this.#display.set(threadId, display);
    if (after || JSON.stringify(previous) !== JSON.stringify(display.usage)) this.#scheduleUsageChange();
  }

  #scheduleUsageChange(): void {
    if (this.#isStopping()) return;
    this.#usageTimer ??= setTimeout(() => {
      this.#usageTimer = null;
      this.#changed();
    }, USAGE_CHANGE_DELAY_MS);
  }

  #emitChanged(): void {
    if (this.#usageTimer) clearTimeout(this.#usageTimer);
    this.#usageTimer = null;
    this.#changed();
  }

  observeCompaction(
    threadId: string,
    status: "running" | "completed" | "failed",
    tokenComparison: "context" | "none" = "context",
  ): void {
    const display = this.#display.get(threadId) ?? { usage: null, compaction: null };
    if (status === "running" && display.compaction?.status === "running") return;
    if (status !== "completed") this.#usageWhileCompacting.delete(threadId);
    const previous =
      status === "running"
        ? display.compaction?.status === "running"
          ? display.compaction
          : null
        : display.compaction;
    const startedAt = previous ? previous.startedAt : Date.now();
    if ((status === "running" || previous?.status !== "running") && !this.#triggers.has(threadId))
      this.#triggers.set(threadId, { trigger: "provider", startedAt: status === "running" ? Date.now() : null });
    const expectedMs = this.#durations.get(threadId);
    const reason = previous ? previous.reason : this.#reasons.get(threadId);
    const compaction: NonNullable<typeof display.compaction> = {
      id: previous ? previous.id : randomUUID(),
      startedAt,
      status,
      ...(expectedMs === undefined ? {} : { expectedMs }),
      ...(reason === undefined ? {} : { reason }),
      ...(previous ?? {}),
    };
    compaction.status = status;
    if (status !== "running") delete compaction.stoppable;
    display.compaction = compaction;
    const before = previous ? previous.beforeTokens : display.usage?.usedTokens;
    if (tokenComparison === "none") {
      delete compaction.beforeTokens;
      delete compaction.afterTokens;
    } else if (before !== undefined) compaction.beforeTokens = before;
    this.#awaitingPostCompaction.delete(threadId);
    if (tokenComparison === "context" && status === "running") this.#estimating.add(threadId);
    else this.#estimating.delete(threadId);
    if (tokenComparison === "context" && status === "completed" && compaction.afterTokens === undefined)
      this.#awaitingPostCompaction.add(threadId);
    if (status === "completed" && previous?.status === "running")
      this.#durations.set(threadId, Math.max(1, Date.now() - startedAt));
    if (status !== "running") this.#finishReport(threadId, compaction, display.usage?.windowTokens ?? null);
    this.#display.set(threadId, display);
    this.#emitChanged();
    if (status === "completed") {
      this.#background.drop(threadId);
      this.#compacted(threadId);
    }
  }

  contextUsage(threadId: string): ContextUsageAtTurnEnd | null {
    const usage = this.#display.get(threadId)?.usage;
    return usage && !usage.estimated
      ? { contextTokens: usage.usedTokens, contextWindowTokens: usage.windowTokens }
      : null;
  }

  #finishReport(
    threadId: string,
    compaction: NonNullable<AgentContextState["compaction"]>,
    windowTokens: number | null,
  ): void {
    const started = this.#triggers.get(threadId);
    this.#triggers.delete(threadId);
    if (!started || compaction.status === "running") return;
    this.#sendPendingReport(threadId, null);
    const report: ContextCompactionReport = {
      trigger: started.trigger,
      status: compaction.status,
      beforeTokens: compaction.beforeTokens ?? null,
      afterTokens: compaction.afterTokens ?? null,
      windowTokens,
      durationMs: started.startedAt === null ? null : Math.max(0, Date.now() - started.startedAt),
    };
    if (this.#awaitingPostCompaction.has(threadId)) this.#pendingReports.set(threadId, report);
    else this.#reported(threadId, report);
  }

  #sendPendingReport(threadId: string, afterTokens: number | null): void {
    const report = this.#pendingReports.get(threadId);
    if (!report) return;
    this.#pendingReports.delete(threadId);
    this.#reported(threadId, afterTokens === null ? report : { ...report, afterTokens });
  }

  abandonCompaction(threadId: string): void {
    if (this.#display.get(threadId)?.compaction?.status === "running") this.observeCompaction(threadId, "failed");
  }

  beginTurn(threadId: string): void {
    this.#sendPendingReport(threadId, null);
    this.#awaitingPostCompaction.delete(threadId);
    this.#cacheExpiry.cancel(threadId);
  }

  threadIdle(agentId: string, threadId: string, client: AgentClient): void {
    if (!compactsInSession(client) || this.#compacting.has(threadId)) return;
    this.#cacheExpiry.idle(agentId, threadId, client.promptCacheTtlMs?.(threadId) ?? null);
  }

  requested(threadId: string): boolean {
    return this.#compacting.has(threadId);
  }

  mayDrain(agentId: string): boolean {
    return this.heldThreads(agentId).length === 0;
  }

  heldThreads(agentId: string): string[] {
    const held = new Set<string>();
    for (const [threadId, compaction] of this.#compacting) if (compaction.agentId === agentId) held.add(threadId);
    for (const [threadId, hold] of this.#refusals) if (hold.agentId === agentId) held.add(threadId);
    return [...held];
  }

  autoCompactAt(provider: AgentClient["provider"], contextWindow: number): number {
    const size = this.#compactionSize(provider);
    return size === null || contextWindow <= 0
      ? CONTEXT_COMPACTION_THRESHOLD
      : Math.min(CONTEXT_COMPACTION_THRESHOLD, size / contextWindow);
  }

  updateBudget(threadId: string, params: unknown, agentId?: string, client?: AgentClient): void {
    const provider = client?.provider;
    const usage = getRecord(params, "tokenUsage");
    const last = getRecord(usage, "last");
    const usedTokens = finiteNumberOrNull(last?.totalTokens);
    const contextWindow = finiteNumberOrNull(usage?.modelContextWindow);
    if (usedTokens === null || usedTokens < 0 || contextWindow === null || contextWindow <= 0) return;

    if (this.#estimating.has(threadId)) return;

    const compactionWindow = compactionWindowFor(contextWindow, provider ? this.#compactionSize(provider) : null);
    const budget = this.#budgets.get(threadId) ?? {
      usedTokens,
      contextWindow,
      compactionWindow,
      pending: false,
      phase: "idle" as const,
      compactionTurnId: null,
      lastCompactedTokens: null,
      ineffectiveCompactions: 0,
      failedCompactions: 0,
      awaitingUsage: false,
      compactionResultTokens: null,
      repeatedCompactions: 0,
    };
    budget.usedTokens = usedTokens;
    budget.contextWindow = contextWindow;
    budget.compactionWindow = compactionWindow;
    this.#budgets.set(threadId, budget);
    const afterCompaction = budget.awaitingUsage || this.#awaitingPostCompaction.has(threadId);
    budget.awaitingUsage = false;
    if (afterCompaction) {
      budget.compactionResultTokens = usedTokens;
      this.#checkCompaction(budget, agentId);
    }
    if (agentId && client && budget.phase === "idle" && !this.#compacting.has(threadId) && !stopped(budget))
      this.#background.observe(agentId, threadId, client, {
        usedTokens,
        compactAtTokens: compactionWindow * CONTEXT_COMPACTION_THRESHOLD,
        limitTokens: Math.floor(compactionWindow * INEFFECTIVE_COMPACTION_SHARE),
      });

    const pressured = usedTokens / compactionWindow >= CONTEXT_COMPACTION_THRESHOLD;
    if (!pressured) {
      budget.pending = false;
      budget.lastCompactedTokens = null;
      budget.failedCompactions = 0;
      if (usedTokens / compactionWindow < INEFFECTIVE_COMPACTION_SHARE) budget.ineffectiveCompactions = 0;
      return;
    }
    if (budget.phase !== "idle") return;
    if (stopped(budget)) {
      budget.pending = false;
      return;
    }

    if (
      budget.lastCompactedTokens !== null &&
      usedTokens < budget.lastCompactedTokens + minimumGrowth(compactionWindow)
    ) {
      return;
    }
    budget.pending = true;
  }

  retrying(threadId: string): boolean {
    const budget = this.#budgets.get(threadId);
    if (
      !budget ||
      budget.compactionWindow <= 1 ||
      budget.usedTokens / budget.compactionWindow < RETRY_COMPACTION_SHARE ||
      stopped(budget) ||
      budget.awaitingUsage
    )
      return false;
    if (budget.phase === "idle") budget.pending = true;
    return true;
  }

  expectInput(threadId: string, characters: number): void {
    const budget = this.#budgets.get(threadId);
    if (
      !budget ||
      budget.pending ||
      budget.phase !== "idle" ||
      budget.compactionWindow <= 1 ||
      stopped(budget) ||
      (budget.lastCompactedTokens !== null && budget.usedTokens <= budget.lastCompactedTokens)
    )
      return;
    const estimated = budget.usedTokens + Math.ceil(characters / CHARACTERS_PER_TOKEN);
    if (estimated / budget.compactionWindow < CONTEXT_COMPACTION_THRESHOLD) return;
    budget.pending = true;
    logger.info("The next input fills the session, so it compacts first.", {
      usedPercent: Math.round((budget.usedTokens / budget.compactionWindow) * 100),
      estimatedPercent: Math.round((estimated / budget.compactionWindow) * 100),
      compactionWindow: budget.compactionWindow,
    });
  }

  repeatsCompaction(threadId: string): boolean {
    const budget = this.#budgets.get(threadId);
    if (!budget || budget.compactionResultTokens === null || budget.compactionWindow <= 1) return false;
    const grown = budget.usedTokens - budget.compactionResultTokens >= minimumGrowth(budget.compactionWindow);
    budget.compactionResultTokens = null;
    budget.repeatedCompactions = grown ? 0 : budget.repeatedCompactions + 1;
    if (!grown)
      logger.warn("The provider compacted again with no growth since the last compaction.", {
        usedPercent: Math.round((budget.usedTokens / budget.contextWindow) * 100),
        repeatedCompactions: budget.repeatedCompactions,
      });
    return budget.repeatedCompactions >= REPEATED_COMPACTION_LIMIT;
  }

  usedPercent(threadId: string): number | null {
    const budget = this.#budgets.get(threadId);
    return budget && budget.contextWindow > 1 ? Math.round((budget.usedTokens / budget.contextWindow) * 100) : null;
  }

  #checkCompaction(budget: ThreadContextBudget, agentId: string | undefined): void {
    const share = budget.usedTokens / budget.compactionWindow;
    if (share < INEFFECTIVE_COMPACTION_SHARE) {
      budget.ineffectiveCompactions = 0;
      return;
    }
    budget.ineffectiveCompactions += 1;
    const percent = Math.round(share * 100);
    logger.warn("A compaction left the session almost full.", {
      usedPercent: percent,
      contextWindow: budget.contextWindow,
      compactionWindow: budget.compactionWindow,
      ineffectiveCompactions: budget.ineffectiveCompactions,
    });
    if (budget.ineffectiveCompactions === INEFFECTIVE_COMPACTION_LIMIT)
      this.#emitError(
        "context_compaction_ineffective",
        sourceText("error.backend.contextCompactionIneffective", { percent: String(percent) }),
        agentId,
      );
  }

  #countFailure(threadId: string, agentId: string): void {
    const budget = this.#budgets.get(threadId);
    if (!budget) return;
    budget.failedCompactions += 1;
    logger.warn("A compaction failed.", { failedCompactions: budget.failedCompactions });
    if (budget.failedCompactions === FAILED_COMPACTION_LIMIT)
      this.#emitError("context_compaction_stopped", sourceText("error.backend.contextCompactionStopped"), agentId);
  }

  contextInputCharacters(threadId: string): number {
    const budget = this.#budgets.get(threadId);
    return budget && budget.contextWindow > 1 ? Math.min(120_000, Math.floor(budget.contextWindow * 2)) : 120_000;
  }

  reserve(
    agentId: string,
    threadId: string,
    manual = false,
    turnId: string | null = null,
    reason?: AgentContextCompactionReason,
  ): boolean {
    const agent = this.#store.list().find((candidate) => candidate.id === agentId);
    const client = agent ? this.#providers.clientForAgent(agent) : null;
    if (!agent || !client || !compactsWhenAsked(client, reason)) return false;
    if (client.contextCompaction === "handoff" && !this.#rotatesSession(agentId, threadId)) return false;
    const budget = this.#budgets.get(threadId) ?? (manual ? unknownBudget() : undefined);
    if (!(budget?.pending || (manual && budget)) || budget.phase !== "idle" || this.#compacting.has(threadId)) {
      return false;
    }
    this.#budgets.set(threadId, budget);
    budget.phase = "requested";
    this.#compacting.set(threadId, { agentId, client: null, turnId });
    if (reason) this.#reasons.set(threadId, reason);
    this.#triggers.set(threadId, {
      trigger: reason === "cacheExpiry" ? "cache_expiry" : manual ? "manual" : "size_limit",
      startedAt: Date.now(),
    });
    this.observeCompaction(threadId, "running");
    return true;
  }

  dropReservation(agentId: string, threadId: string, turnId: string): void {
    const compaction = this.#compacting.get(threadId);
    if (compaction?.turnId === turnId && compaction.agentId === agentId) this.#abandon(agentId, threadId);
  }

  readonly request = Effect.fn("ContextCompaction.request")(function* (
    this: ContextCompaction,
    agentId: string,
    threadId: string,
  ) {
    const reservation = this.#compacting.get(threadId);
    if (reservation) reservation.turnId = null;
    const budget = this.#budgets.get(threadId);
    const agent = this.#store.list().find((candidate) => candidate.id === agentId);
    const client = agent ? this.#providers.clientForAgent(agent) : null;
    if (
      budget?.phase !== "requested" ||
      !agent ||
      !client ||
      !compactsWhenAsked(client, this.#reasons.get(threadId)) ||
      !this.#providers.isReady()
    ) {
      if (budget?.phase === "requested") this.observeCompaction(threadId, "failed");
      this.#release(agentId, threadId);
      return;
    }
    if (client.contextCompaction === "handoff") {
      yield* this.#rotate(agentId, threadId, client);
      return;
    }
    const adopt = this.#adoptPreparedSession;
    if (adopt && this.#background.ready(threadId)) {
      this.#compacting.set(threadId, { agentId, client, turnId: null });
      const adopted = yield* adopt(agentId, client, threadId, true).pipe(
        Effect.catch((failure) =>
          Effect.sync(() => {
            logger.warn("OpenBot could not switch to the compaction prepared beside the session.", {
              provider: client.provider,
              error: String(failure.cause),
            });
            return null;
          }),
        ),
      );
      if (adopted) {
        this.#scheduleDrain(agentId);
        return;
      }
    }

    const hold: CompactionHold = { agentId, client, turnId: null };
    this.#compacting.set(threadId, hold);
    const runsInRequest = client.contextCompaction === "request";

    yield* this.#loadSession(agentId, client, threadId)
      .pipe(
        Effect.flatMap((loaded) => {
          if (this.#compacting.get(threadId) !== hold || this.#budgets.get(threadId) !== budget)
            return Effect.succeed(false);
          if (!loaded) {
            budget.lastCompactedTokens = budget.usedTokens;
            this.observeCompaction(threadId, "failed");
            this.#release(agentId, threadId);
            this.#scheduleDrain(agentId);
            return Effect.succeed(false);
          }
          this.#armDeadline(agentId, threadId, client, runsInRequest ? this.#runTimeoutMs : this.#timeoutMs);
          return client
            .request(
              "thread/compact/start",
              runsInRequest ? { threadId, cwd: agent.workspacePath } : { threadId },
              decodeRecordResponse,
              runsInRequest ? this.#runTimeoutMs : undefined,
            )
            .pipe(Effect.as(true));
        }),
      )
      .pipe(toContextCompactionFailed)
      .pipe(
        Effect.tap((started) =>
          Effect.sync(() => {
            if (started && client.contextCompaction === "request" && budget.phase === "requested") {
              this.markCompacted(threadId);
              this.finish(agentId, threadId, "completed");
              this.#replayUsageWhileCompacting(threadId);
            }
          }),
        ),
        Effect.catch((failure) =>
          Effect.sync(() => {
            if (budget.phase === "running" || budget.phase === "stopping") return;
            const current = this.#compacting.get(threadId);
            if (current && current !== hold) return;
            budget.lastCompactedTokens = budget.usedTokens;
            this.#emitError("context_compaction_failed", failure.cause, agentId);
            if (budget.phase === "requested") this.#countFailure(threadId, agentId);
            this.observeCompaction(threadId, "failed");
            this.#release(agentId, threadId);
            this.#scheduleDrain(agentId);
          }),
        ),
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            this.observeCompaction(threadId, "failed");
            this.#release(agentId, threadId);
            this.#scheduleDrain(agentId);
          }),
        ),
      );
  });

  #replayUsageWhileCompacting(threadId: string): void {
    const usage = this.#usageWhileCompacting.get(threadId);
    this.#usageWhileCompacting.delete(threadId);
    if (!usage) return;
    this.observeUsage(
      threadId,
      usage.usedTokens,
      usage.windowTokens,
      usage.nativeManaged,
      usage.autoCompactAt,
      usage.estimated,
      usage.categories,
    );
  }

  claimTurn(agentId: string, threadId: string, turnId: string): boolean {
    const budget = this.#budgets.get(threadId);
    if (budget?.phase !== "requested" || this.#compacting.get(threadId)?.agentId !== agentId) return false;
    budget.phase = "running";
    budget.compactionTurnId = turnId;
    const client = this.#compacting.get(threadId)?.client;
    if (client) {
      this.#setStoppable(threadId, true);
      this.#armDeadline(agentId, threadId, client, this.#runTimeoutMs);
    }
    return true;
  }

  isCompactionTurn(threadId: string, turnId: string): boolean {
    return this.#budgets.get(threadId)?.compactionTurnId === turnId;
  }

  providerRetried(agentId: string, threadId: string, turnId: string): boolean {
    if (!this.isCompactionTurn(threadId, turnId)) return false;
    const hold = this.#compacting.get(threadId);
    if (
      this.#budgets.get(threadId)?.phase !== "running" ||
      hold?.agentId !== agentId ||
      !hold.client ||
      this.#retriedThreads.has(threadId)
    )
      return true;
    this.#retriedThreads.add(threadId);
    const deadline = this.#deadlines.get(threadId);
    if (deadline === undefined || deadline - Date.now() > this.#retryTimeoutMs)
      this.#armDeadline(agentId, threadId, hold.client, this.#retryTimeoutMs);
    this.#emitError("context_compaction_retrying", sourceText("error.backend.contextCompactionRetrying"), agentId, {
      provider: hold.client.provider,
      turnId,
      severity: "warning",
    });
    return true;
  }

  markCompacted(threadId: string): void {
    const budget = this.#budgets.get(threadId);
    if (!budget) return;
    if (budget.phase === "running" || budget.phase === "stopping") budget.compactedInTurn = true;
    budget.pending = false;
    budget.lastCompactedTokens = budget.usedTokens;
    budget.awaitingUsage = true;
    this.#background.drop(threadId);
  }

  preparedReady(threadId: string): boolean {
    return this.#background.ready(threadId);
  }

  adoptSession(agentId: string, fromId: string, toId: string, afterTokens: number | null): void {
    const budget = this.#budgets.get(fromId);
    const display = this.#display.get(fromId);
    const trigger = this.#triggers.get(fromId);
    const reason = this.#reasons.get(fromId);
    const running = display?.compaction?.status === "running" ? display.compaction : null;
    this.#background.adopted(fromId);
    this.#release(agentId, fromId);
    this.forgetThread(fromId);
    this.#triggers.delete(fromId);
    if (budget)
      this.#budgets.set(toId, {
        ...budget,
        pending: false,
        phase: "idle",
        compactionTurnId: null,
        lastCompactedTokens: budget.usedTokens,
        awaitingUsage: true,
      });
    this.#display.set(toId, { usage: display?.usage ?? null, compaction: running });
    this.#triggers.set(toId, trigger ?? { trigger: "provider", startedAt: Date.now() });
    if (reason) this.#reasons.set(toId, reason);
    this.observeCompaction(toId, "running");
    this.observeCompaction(toId, "completed");
    this.#reasons.delete(toId);
    const usage = display?.usage;
    if (afterTokens !== null && usage)
      this.observeUsage(toId, afterTokens, usage.windowTokens, usage.nativeManaged, usage.autoCompactAt);
  }

  dropPreparedCompactions(agentId: string): void {
    this.#background.forgetAgent(agentId);
  }

  backgroundCompactionChanged(enabled: boolean): void {
    if (!enabled) this.#background.dropAll();
  }

  finish(agentId: string, threadId: string, turnStatus: string): void {
    const budget = this.#budgets.get(threadId);
    const status = budget?.stoppedByUser && budget.compactedInTurn ? "completed" : turnStatus;
    if (budget && status === "completed") budget.failedCompactions = 0;
    if (budget && status !== "completed") {
      budget.lastCompactedTokens = budget.usedTokens;
      if (budget.phase !== "stopping") {
        logger.warn("A compaction turn did not complete.", { status });
        this.#emitError("context_compaction_failed", sourceText("error.backend.contextCompactionFailed"), agentId);
        this.#countFailure(threadId, agentId);
      }
    }
    this.observeCompaction(threadId, status === "completed" ? "completed" : "failed");
    this.#release(agentId, threadId);
    this.#scheduleDrain(agentId);
  }

  forgetThread(threadId: string): void {
    this.#budgets.delete(threadId);
    const displayed = this.#display.delete(threadId);
    this.#durations.delete(threadId);
    this.#awaitingPostCompaction.delete(threadId);
    this.#usageWhileCompacting.delete(threadId);
    this.#estimating.delete(threadId);
    this.#retriedThreads.delete(threadId);
    this.#cacheExpiry.cancel(threadId);
    this.#background.drop(threadId);
    if (displayed) this.#emitChanged();
    this.#clearTimer(threadId);
  }

  endThread(threadId: string): void {
    const compaction = this.#compacting.get(threadId);
    this.#compacting.delete(threadId);
    this.forgetThread(threadId);
    this.#endRefusal(threadId);
    if (compaction) this.#scheduleDrain(compaction.agentId);
  }

  forgetAgent(agentId: string): void {
    this.#cacheExpiry.forgetAgent(agentId);
    this.#background.forgetAgent(agentId);
    for (const [threadId, compaction] of this.#compacting)
      if (compaction.agentId === agentId) this.#compacting.delete(threadId);
    for (const [threadId, hold] of this.#refusals) if (hold.agentId === agentId) this.#endRefusal(threadId, false);
  }

  holdForRefusal(agentId: string, threadId: string, client: AgentClient): void {
    this.#endRefusal(threadId, false);
    const timer = setTimeout(() => this.#endRefusal(threadId), this.#graceMs);
    timer.unref?.();
    this.#refusals.set(threadId, { agentId, client, timer });
  }

  threadTurnEnded(threadId: string): void {
    this.#endRefusal(threadId);
  }

  clientEnded(client: AgentClient): void {
    this.#background.clientEnded(client);
    for (const [threadId, compaction] of this.#compacting) {
      if (compaction.client !== client) continue;
      this.observeCompaction(threadId, "failed");
      this.#release(compaction.agentId, threadId);
      this.#scheduleDrain(compaction.agentId);
    }
    for (const [threadId, hold] of this.#refusals) if (hold.client === client) this.#endRefusal(threadId);
  }

  dispose(): void {
    this.#cacheExpiry.dispose();
    this.#background.dispose();
    this.#reasons.clear();
    this.#triggers.clear();
    this.#pendingReports.clear();
    if (this.#usageTimer) clearTimeout(this.#usageTimer);
    this.#usageTimer = null;
    for (const timer of this.#timers.values()) clearTimeout(timer);
    this.#timers.clear();
    this.#deadlines.clear();
    this.#retriedThreads.clear();
    this.#compacting.clear();
    for (const hold of this.#refusals.values()) clearTimeout(hold.timer);
    this.#refusals.clear();
    this.#budgets.clear();
    this.#display.clear();
    this.#durations.clear();
    this.#awaitingPostCompaction.clear();
    this.#usageWhileCompacting.clear();
    this.#estimating.clear();
  }

  stopRunning(agentId: string, compactionId: string): void {
    const threadId = [...this.#compacting].find(
      ([id, hold]) => hold.agentId === agentId && this.#display.get(id)?.compaction?.id === compactionId,
    )?.[0];
    const budget = threadId ? this.#budgets.get(threadId) : undefined;
    const client = threadId ? this.#compacting.get(threadId)?.client : undefined;
    if (!threadId || budget?.phase !== "running" || !budget.compactionTurnId || !client) return;
    logger.info("The user stopped a compaction.");
    budget.stoppedByUser = true;
    budget.lastCompactedTokens = budget.usedTokens;
    this.#clearTimer(threadId);
    this.#stop(agentId, threadId, client, budget.compactionTurnId);
  }

  #setStoppable(threadId: string, stoppable: boolean): void {
    const compaction = this.#display.get(threadId)?.compaction;
    if (compaction?.status !== "running" || (compaction.stoppable === true) === stoppable) return;
    if (stoppable) compaction.stoppable = true;
    else delete compaction.stoppable;
    this.#emitChanged();
  }

  #stop(agentId: string, threadId: string, client: AgentClient, turnId: string): void {
    const budget = this.#budgets.get(threadId);
    if (!budget) return;
    this.#setStoppable(threadId, false);
    budget.phase = "stopping";
    const timer = setTimeout(() => this.#abandon(agentId, threadId), this.#graceMs);
    timer.unref?.();
    this.#timers.set(threadId, timer);
    Effect.runFork(
      client.request("turn/interrupt", { threadId, turnId }, decodeRecordResponse).pipe(
        Effect.catch(() =>
          Effect.sync(() => {
            const current = this.#budgets.get(threadId) === budget;
            if (current && budget.phase === "stopping" && budget.compactionTurnId === turnId) {
              this.#abandon(agentId, threadId);
            }
          }),
        ),
      ),
    );
  }

  readonly #rotate = Effect.fn("ContextCompaction.rotate")(function* (
    this: ContextCompaction,
    agentId: string,
    threadId: string,
    client: AgentClient,
  ) {
    const compaction = this.#display.get(threadId)?.compaction;
    const compactedTokens = this.#budgets.get(threadId)?.usedTokens ?? null;
    const next = yield* this.#rotateSession(agentId, client, threadId).pipe(
      Effect.catch((failure) =>
        Effect.sync(() => {
          this.#emitError("context_compaction_failed", failure.cause, agentId);
          this.#countFailure(threadId, agentId);
          return undefined;
        }),
      ),
    );
    if (next && compaction) {
      const beforeTokens = compaction.beforeTokens ?? compactedTokens ?? undefined;
      const windowTokens = this.#display.get(threadId)?.usage?.windowTokens ?? null;
      this.#finishReport(
        threadId,
        { ...compaction, status: "completed", ...(beforeTokens === undefined ? {} : { beforeTokens }) },
        windowTokens,
      );
      const { id, startedAt, expectedMs } = compaction;
      this.#display.set(next, {
        usage: null,
        compaction: { id, startedAt, status: "completed", ...(expectedMs === undefined ? {} : { expectedMs }) },
      });
    }
    if (next)
      this.#budgets.set(next, {
        ...unknownBudget(),
        lastCompactedTokens: compactedTokens,
        ineffectiveCompactions: this.#budgets.get(threadId)?.ineffectiveCompactions ?? 0,
        awaitingUsage: true,
      });
    const budget = this.#budgets.get(threadId);
    if (budget) {
      budget.lastCompactedTokens = budget.usedTokens;
      this.observeCompaction(threadId, "failed");
    }
    this.#release(agentId, threadId);
    this.#emitChanged();
    this.#scheduleDrain(agentId);
  });

  #armDeadline(agentId: string, threadId: string, client: AgentClient, ms: number): void {
    this.#clearTimer(threadId);
    const timer = setTimeout(() => {
      this.#emitError("context_compaction_timeout", sourceText("error.backend.contextCompactionTimedOut"), agentId);
      this.#countFailure(threadId, agentId);
      const budget = this.#budgets.get(threadId);
      if (budget) budget.lastCompactedTokens = budget.usedTokens;
      const turnId = budget?.compactionTurnId;
      if (budget?.phase === "running" && turnId) this.#stop(agentId, threadId, client, turnId);
      else this.#abandon(agentId, threadId);
    }, ms);
    timer.unref?.();
    this.#timers.set(threadId, timer);
    this.#deadlines.set(threadId, Date.now() + ms);
  }

  #abandon(agentId: string, threadId: string): void {
    this.observeCompaction(threadId, "failed");
    this.#release(agentId, threadId);
    this.#scheduleDrain(agentId);
  }

  #endRefusal(threadId: string, drain = true): void {
    const hold = this.#refusals.get(threadId);
    if (!hold) return;
    clearTimeout(hold.timer);
    this.#refusals.delete(threadId);
    if (drain) this.#scheduleDrain(hold.agentId);
  }

  #release(agentId: string, threadId: string): void {
    this.#clearTimer(threadId);
    this.#retriedThreads.delete(threadId);
    this.#reasons.delete(threadId);
    const budget = this.#budgets.get(threadId);
    if (budget) {
      budget.pending = false;
      budget.phase = "idle";
      budget.compactionTurnId = null;
      delete budget.compactedInTurn;
      delete budget.stoppedByUser;
    }
    if (this.#compacting.get(threadId)?.agentId === agentId) this.#compacting.delete(threadId);
  }

  #clearTimer(threadId: string): void {
    const timer = this.#timers.get(threadId);
    if (timer) clearTimeout(timer);
    this.#timers.delete(threadId);
    this.#deadlines.delete(threadId);
  }
}

class ContextCompactionFailed extends Schema.TaggedError<ContextCompactionFailed>()("ContextCompactionFailed", {
  cause: Schema.Defect(),
}) {}

const { rewrap: toContextCompactionFailed } = causeHelpers(ContextCompactionFailed);
