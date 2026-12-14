import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Exit, Fiber } from "effect";
import type { AgentClient } from "../agent-client";

const BACKGROUND_COMPACTION_SHARE = 0.65;

const logger = createOpenBotLogger("context-compaction");

interface BackgroundCompactionOptions {
  enabled?: (() => boolean) | undefined;
}

interface Preparation {
  agentId: string;
  client: AgentClient;
  phase: "preparing" | "ready" | "tried";
  fiber: Fiber.Fiber<void> | null;
}

export interface BackgroundCompactionUsage {
  usedTokens: number;
  compactAtTokens: number;
  limitTokens: number;
}

export class BackgroundCompaction {
  readonly #options: BackgroundCompactionOptions;
  readonly #threads = new Map<string, Preparation>();

  constructor(options: BackgroundCompactionOptions) {
    this.#options = options;
  }

  observe(agentId: string, threadId: string, client: AgentClient, usage: BackgroundCompactionUsage): void {
    const current = this.#threads.get(threadId);
    if (!this.#enabled() || usage.usedTokens < usage.compactAtTokens * BACKGROUND_COMPACTION_SHARE) {
      if (current) this.drop(threadId);
      return;
    }
    if (current?.client === client && current.agentId === agentId) return;
    if (current) this.drop(threadId);
    const prepare = client.prepareCompaction;
    if (!prepare || usage.usedTokens >= usage.compactAtTokens) return;
    const preparation: Preparation = { agentId, client, phase: "preparing", fiber: null };
    this.#threads.set(threadId, preparation);
    preparation.fiber = Effect.runFork(
      prepare.call(client, threadId, usage.limitTokens).pipe(
        Effect.exit,
        Effect.flatMap((exit) => Effect.sync(() => this.#prepared(threadId, preparation, exit))),
      ),
    );
  }

  drop(threadId: string): void {
    const preparation = this.#forget(threadId);
    if (!preparation) return;
    const discard = preparation.client.discardPreparedCompaction;
    if (discard) Effect.runFork(discard.call(preparation.client, threadId));
  }

  ready(threadId: string): boolean {
    const preparation = this.#threads.get(threadId);
    if (preparation && !this.#enabled()) {
      this.drop(threadId);
      return false;
    }
    if (preparation?.phase !== "ready" || !preparation.client.applyPreparedCompaction) return false;
    if (preparation.client.holdsPreparedCompaction?.(threadId) !== false) return true;
    preparation.phase = "tried";
    return false;
  }

  adopted(threadId: string): void {
    this.#forget(threadId);
  }

  dropAll(): void {
    for (const threadId of [...this.#threads.keys()]) this.drop(threadId);
  }

  forgetAgent(agentId: string): void {
    for (const [threadId, preparation] of this.#threads) if (preparation.agentId === agentId) this.drop(threadId);
  }

  clientEnded(client: AgentClient): void {
    for (const [threadId, preparation] of this.#threads) if (preparation.client === client) this.#forget(threadId);
  }

  dispose(): void {
    for (const threadId of [...this.#threads.keys()]) this.#forget(threadId);
  }

  #enabled(): boolean {
    return this.#options.enabled?.() ?? false;
  }

  #forget(threadId: string): Preparation | null {
    const preparation = this.#threads.get(threadId);
    if (!preparation) return null;
    this.#threads.delete(threadId);
    if (preparation.fiber) Effect.runFork(Fiber.interrupt(preparation.fiber));
    preparation.fiber = null;
    return preparation;
  }

  #prepared(threadId: string, preparation: Preparation, exit: Exit.Exit<boolean | null, unknown>): void {
    if (this.#threads.get(threadId) !== preparation) return;
    preparation.fiber = null;
    if (Exit.isSuccess(exit) && exit.value === null) {
      this.#threads.delete(threadId);
      return;
    }
    preparation.phase = Exit.isSuccess(exit) && exit.value ? "ready" : "tried";
    if (Exit.isFailure(exit))
      logger.warn("The provider could not prepare a compaction beside the session.", {
        provider: preparation.client.provider,
        error: String(exit.cause),
      });
  }
}
