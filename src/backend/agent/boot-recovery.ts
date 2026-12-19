import {
  type AgentSummary,
  type AgentTaskOutcome,
  agentProviderDescriptor,
  type ConversationMessage,
  isAgentAnswer,
  NO_ANSWER_NOTICE_ITEM_TYPE,
  PLAN_CONTINUATION_ITEM_TYPE,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Cause, Clock, Duration, Effect, Schema } from "effect";
import { type AgentProvider, MissingPiSessionError, RequestTimeoutError } from "../agent-client";
import type { AgentStore } from "../agent-store";
import { mergeConversationSnapshots } from "../conversation-snapshots";
import { FIRST_RETENTION_PRUNE_CURSOR, type RetentionPruneCursor } from "../database/retention-pruner";
import { withTransaction } from "../database/sqlite-transaction";
import { turnStartedAt } from "../delivery-turn-start";
import { causeHelpers, reportOriginalFailure } from "../effect-boundary";
import { LineTooLongError } from "../jsonl";
import type { DeliveryContext, MailboxStore } from "../mailbox-store";
import type { ProviderSession } from "../openbot-database";
import { providerSync } from "../provider-client-effects";
import type { ReadProviderHistory } from "../provider-history";
import {
  compactImportedProviderHistory,
  importProviderHistory,
  retiredSessionNeedsHistoryRead,
} from "../provider-history-import";
import { compactThreadEvents } from "../thread-event-compaction-run";
import type { ConversationRuntime } from "./conversation-runtime";
import { conversationContentSignature } from "./delivery-content";
import { markIncompleteMediaGeneration } from "./image-generation";
import type { MailboxSync } from "./mailbox-sync";
import { nearPaymentText } from "./near-payment-message";
import { earlierPlanOf, type PlanContinuation } from "./plan-continuation";
import { closedQuestionTitle } from "./prompts";
import type { ProviderRuntime } from "./provider-runtime";
import { answeredRequestId } from "./routine-quiet-runs";
import { stopRunningSubagents } from "./subagent-updates";
import { isCodexMissingRollout, isCodexRolloutPending, providerForAgent } from "./thread-items";
import type { ThreadLifecycle } from "./thread-lifecycle";

type UnresolvedDelivery = DeliveryContext["delivery"];

const logger = createOpenBotLogger("provider-history");
const eventLogger = createOpenBotLogger("thread-event-compaction");
const THREAD_EVENT_COMPACTION_INTERVAL = Duration.hours(6);
const THREAD_EVENT_COMPACTION_START_DELAY = Duration.minutes(1);
const RETENTION_PRUNE_PAUSE = Duration.millis(5);
const RETENTION_PRUNE_REST = 9;
const SEARCH_BACKFILL_BATCH_SIZE = 100;
const SEARCH_BACKFILL_MIN_PAUSE_MS = 25;
const SEARCH_BACKFILL_START_DELAY = Duration.seconds(10);
const SEARCH_BACKFILL_FIRST_RETRY_MS = 1_000;
const SEARCH_BACKFILL_MAX_RETRY_MS = 5 * 60_000;

function firstDeliveryId(deliveryId: string, batchIds: ReadonlySet<string> | null): string {
  return [deliveryId, ...(batchIds ?? [])].sort()[0] ?? deliveryId;
}

export interface BootRecoveryHooks {
  executionThreads?(): Array<{ id: string; threadId: string; channelId?: string }>;
  taskThreads?(): Array<{ id: string; threadId: string }>;
  recoverTaskTurn(threadId: string, turnId: string, outcome: AgentTaskOutcome, startedAt: string | null): void;
  deliveryThreadId?(deliveryId: string): string | null;
  recoverRoutineReport(deliveryId: string): Effect.Effect<void>;
  deliverySettled?(deliveryId: string, terminal: "completed" | "failed" | "interrupted"): void;
  taskOpen(taskId: string): boolean;
  quietRoutineDelivery(deliveryId: string): boolean;
  redactModelText(text: string): string;
  quietRunDelivery(deliveryId: string): boolean;
  isRoutineThread(threadId: string): boolean;
  emitError(code: string, error: unknown, agentId?: string): void;
  turnFailed?(agentId: string, turnId: string): void;
  continuesAfterProviderExit?(agentId: string, turnId: string, deliveryIds: readonly string[]): boolean;
  retriesAfterRestart?(deliveryId: string): boolean;
  questionsClosed?(agentId: string, threadId: string, titles: readonly string[]): void;
}

export interface BootRecoveryOptions {
  store: AgentStore;
  mailbox: MailboxStore;
  providers: ProviderRuntime;
  conversation: ConversationRuntime;
  mailboxSync: MailboxSync;
  threads: ThreadLifecycle;
  planContinuation: PlanContinuation;
  hooks: BootRecoveryHooks;
}

export class BootRecovery {
  readonly #store: AgentStore;
  readonly #mailbox: MailboxStore;
  readonly #providers: ProviderRuntime;
  readonly #conversation: ConversationRuntime;
  readonly #mailboxSync: MailboxSync;
  readonly #threads: ThreadLifecycle;
  readonly #planContinuation: PlanContinuation;
  readonly #hooks: BootRecoveryHooks;
  readonly #orphanedDeliveryIds = new Set<string>();
  readonly #lostToProviderExit = new Map<string, string | null>();
  readonly #unreadableHistory = new Set<string>();
  readonly #restartNoticeThreads = new Set<string>();
  #historyCompacted = false;
  #threadEventsCompacted = false;
  #messageSearchBackfilling = false;

  constructor(options: BootRecoveryOptions) {
    this.#store = options.store;
    this.#mailbox = options.mailbox;
    this.#providers = options.providers;
    this.#conversation = options.conversation;
    this.#mailboxSync = options.mailboxSync;
    this.#threads = options.threads;
    this.#planContinuation = options.planContinuation;
    this.#hooks = options.hooks;
  }

  private threads() {
    const agents = this.#store.list();
    return [
      ...agents,
      ...(this.#hooks.executionThreads?.() ?? []).flatMap((context) => {
        const agent = agents.find((item) => item.id === context.id);
        if (!agent || agent.threadId === context.threadId) return [];
        if (context.channelId) this.#conversation.registerChannelThread(agent.id, context.threadId, context.channelId);
        else this.#conversation.registerExecutionThread(agent.id, context.threadId);
        return [{ ...agent, threadId: context.threadId }];
      }),
      ...(this.#hooks.taskThreads?.() ?? []).flatMap((context) => {
        const agent = agents.find((item) => item.id === context.id);
        if (!agent || agent.threadId === context.threadId) return [];
        this.#conversation.registerTaskThread(agent.id, context.threadId);
        return [{ ...agent, threadId: context.threadId }];
      }),
    ];
  }

  orphanDeliveriesOf(
    provider: AgentProvider,
    runsOnOwnProcess: (agentId: string) => boolean,
    lowMemoryStop: string | null = null,
  ): void {
    const agents = this.#store.list();
    for (const { delivery } of this.#mailbox.unresolvedDeliveries()) {
      const agent = agents.find((candidate) => candidate.id === delivery.recipientAgentId);
      if (agent && providerForAgent(agent) === provider && !runsOnOwnProcess(agent.id)) {
        this.#orphanForProviderExit(delivery.id, lowMemoryStop);
      }
    }
  }

  orphanDeliveriesOfAgent(agentId: string, lowMemoryStop: string | null = null): void {
    for (const { delivery } of this.#mailbox.unresolvedDeliveries()) {
      if (delivery.recipientAgentId === agentId) this.#orphanForProviderExit(delivery.id, lowMemoryStop);
    }
  }

  #orphanForProviderExit(deliveryId: string, lowMemoryStop: string | null): void {
    if (this.#orphanedDeliveryIds.has(deliveryId)) return;
    this.#orphanedDeliveryIds.add(deliveryId);
    this.#lostToProviderExit.set(deliveryId, lowMemoryStop);
  }

  #personTurnWithoutAnswer(
    delivery: UnresolvedDelivery,
    agentId: string,
    threadId: string,
    turnId: string,
    batchIds: ReadonlySet<string> | null,
  ): boolean {
    const fromPerson = (context: DeliveryContext | null | undefined) =>
      context?.delivery.sender.kind === "user" && context.channelId === undefined;
    const batch = [...(batchIds ?? [])].map((id) => this.#mailbox.getDelivery(id));
    return (
      fromPerson(this.#mailbox.getDelivery(delivery.id)) &&
      this.#mailbox.findDeliveriesByTurn(agentId, turnId).every(fromPerson) &&
      batch.every(
        (context) =>
          (context?.delivery.status !== "starting" && context?.delivery.status !== "running") || fromPerson(context),
      ) &&
      !this.#conversation
        .ensureSnapshot(agentId, threadId)
        .messages.some((message) => message.turnId === turnId && isAgentAnswer(message))
    );
  }

  isOrphanedDelivery(deliveryId: string): boolean {
    return this.#orphanedDeliveryIds.has(deliveryId);
  }

  hasOrphanedOwnChatDelivery(agentId: string): boolean {
    for (const id of this.#orphanedDeliveryIds) {
      const delivery = this.#mailbox.getDelivery(id)?.delivery;
      if (
        delivery &&
        (delivery.status === "starting" || delivery.status === "running") &&
        this.#inOwnChatOf(delivery, agentId)
      )
        return true;
    }
    return false;
  }

  #inOwnChatOf(delivery: UnresolvedDelivery, agentId: string): boolean {
    return delivery.recipientAgentId === agentId && this.#mailbox.laneIdForDelivery(delivery.id) === null;
  }

  #personMessageInOwnChat(
    delivery: UnresolvedDelivery,
    agent: Pick<AgentSummary, "id" | "threadId">,
    threadId: string,
  ): boolean {
    return threadId === agent.threadId && this.#inOwnChatOf(delivery, agent.id) && delivery.sender.kind === "user";
  }

  #continuesAfterRestart(
    delivery: UnresolvedDelivery,
    agent: Pick<AgentSummary, "id" | "threadId">,
    threadId: string,
    turnId: string | null,
  ): boolean {
    return (
      this.#personMessageInOwnChat(delivery, agent, threadId) &&
      !this.#conversation
        .ensureSnapshot(agent.id, threadId)
        .messages.some((message) => turnId !== null && message.turnId === turnId && isAgentAnswer(message))
    );
  }

  #restartLine(
    delivery: UnresolvedDelivery,
    agent: Pick<AgentSummary, "id" | "threadId">,
    threadId: string,
    stoppedWorkId: string,
    continues: boolean,
  ): ConversationMessage | null {
    const id = `${stoppedWorkId}:${continues ? "restart-continues" : "stopped"}`;
    if (
      !this.#personMessageInOwnChat(delivery, agent, threadId) ||
      this.#restartNoticeThreads.has(threadId) ||
      this.#conversation.ensureSnapshot(agent.id, threadId).messages.some((message) => message.id === id)
    )
      return null;
    return {
      id,
      author: "system",
      source: "system",
      status: "completed",
      createdAt: new Date().toISOString(),
      itemType: NO_ANSWER_NOTICE_ITEM_TYPE,
      text: sourceText(continues ? "status.agent.restartContinues" : "status.agent.restartStopped"),
    };
  }

  readonly reconcileUnresolvedDeliveries = Effect.fn("BootRecovery.reconcileUnresolvedDeliveries")(function* (
    this: BootRecovery,
    ownChatAgentId?: string,
  ) {
    const unresolved = yield* recoveryStep(() => this.#mailbox.unresolvedDeliveries());
    const unresolvedIds = new Set(unresolved.map(({ delivery }) => delivery.id));
    for (const id of this.#orphanedDeliveryIds) {
      if (!unresolvedIds.has(id)) this.#orphanedDeliveryIds.delete(id);
    }
    for (const id of this.#lostToProviderExit.keys()) {
      if (!unresolvedIds.has(id)) this.#lostToProviderExit.delete(id);
    }
    const laneOf = (delivery: { id: string; recipientAgentId: string }) =>
      `${delivery.recipientAgentId}\u0000${this.#mailbox.laneIdForDelivery(delivery.id) ?? ""}`;
    const unconfirmedStarts = new Map<string, Set<string>>();
    for (const { delivery } of unresolved) {
      if (delivery.status !== "starting" || delivery.turnId) continue;
      const ids = unconfirmedStarts.get(laneOf(delivery)) ?? new Set<string>();
      unconfirmedStarts.set(laneOf(delivery), ids.add(delivery.id));
    }
    for (const context of unresolved) {
      const { delivery } = context;
      if (ownChatAgentId !== undefined && !this.#inOwnChatOf(delivery, ownChatAgentId)) continue;
      if (!this.#orphanedDeliveryIds.delete(delivery.id)) continue;
      const batchIds = delivery.turnId ? null : (unconfirmedStarts.get(laneOf(delivery)) ?? null);
      yield* this.#reconcileOrphanedDelivery(context, batchIds).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.failCause(cause)
            : reportOriginalFailure(cause, (failure) => {
                this.#orphanedDeliveryIds.add(delivery.id);
                this.#hooks.emitError("delivery_reconcile_failed", failure, delivery.recipientAgentId);
              }),
        ),
      );
    }
  });

  readonly #reconcileOrphanedDelivery = Effect.fn("BootRecovery.reconcileOrphanedDelivery")(function* (
    this: BootRecovery,
    { delivery, turnStarts }: DeliveryContext,
    batchIds: ReadonlySet<string> | null,
  ) {
    const interrupted = {
      terminal: "interrupted" as const,
      reason: "OpenBot restarted before this delivery reached a confirmed terminal state.",
    };
    const recovered = yield* Effect.gen({ self: this }, function* () {
      const { agent, client, session, threadId } = yield* recoveryStep(() => {
        const agent = this.#store.list().find((candidate) => candidate.id === delivery.recipientAgentId);
        const client = agent ? this.#providers.clientForAgent(agent) : null;
        const threadId = this.#hooks.deliveryThreadId?.(delivery.id) ?? agent?.threadId;
        const session = agent && threadId ? this.#store.database.activeProviderSession(threadId, agent.provider) : null;
        return { agent, client, session, threadId };
      });
      if (agent && session && client) {
        const historyKey = `${session.provider}:${session.externalSessionId}`;
        if (this.#unreadableHistory.has(historyKey)) return interrupted;
        if (!client.readHistory) return interrupted;
        let recovered: { turnId: string; status?: string } | undefined;
        yield* client
          .readHistory(
            {
              threadId: session.externalSessionId,
              cwd: agent.workspacePath,
              items: delivery.turnId ? "none" : "full",
            },
            (fragment) =>
              providerSync(() => {
                const turnId = fragment.rootTurnId ?? fragment.turnId;
                const matches =
                  turnId === delivery.turnId ||
                  fragment.turnId === delivery.turnId ||
                  fragment.items.some(
                    (item) =>
                      item.type === "userMessage" &&
                      !!item.clientId &&
                      (item.clientId === delivery.id || batchIds?.has(item.clientId) === true),
                  );
                if (matches)
                  recovered = fragment.status === undefined ? { turnId } : { turnId, status: fragment.status };
                return !matches;
              }),
          )
          .pipe(
            Effect.tapError((failure) =>
              Effect.sync(() => {
                if (unreadableHistory(failure)) this.#unreadableHistory.add(historyKey);
              }),
            ),
            toBootRecoveryFailed,
          );
        const turn = recovered ? { id: recovered.turnId, status: recovered.status } : undefined;
        if (turn && !delivery.turnId) {
          yield* this.#mailbox.markRunning(delivery.id, turn.id).pipe(toBootRecoveryFailed);
        }
        if (turn?.status === "completed") {
          if (threadId && delivery.sender.kind === "routine" && this.#hooks.isRoutineThread(threadId)) {
            yield* this.#importSession(agent.id, session, client.readHistory.bind(client), agent.workspacePath).pipe(
              Effect.catch((failure) =>
                Effect.sync(() => this.#hooks.emitError("provider_history_backfill_pending", failure.cause, agent.id)),
              ),
            );
          }
          return { terminal: "completed" as const, reason: null };
        } else if (turn?.status === "failed") {
          return { terminal: "failed" as const, reason: "The recovered Codex turn failed." };
        }
      }
      return interrupted;
    }).pipe(Effect.catch(() => Effect.succeed(interrupted)));
    const target = yield* recoveryStep(() => {
      const agent = this.#store.list().find((candidate) => candidate.id === delivery.recipientAgentId);
      const threadId = this.#hooks.deliveryThreadId?.(delivery.id) ?? agent?.threadId;
      if (!agent || !threadId) return null;
      const recoveryTurnId =
        delivery.turnId ??
        this.#mailbox.getDelivery(delivery.id)?.delivery.turnId ??
        this.#store.database.readConversationRuntime(agent.id, threadId).activeTurnId;
      const streaming = this.#store.database
        .readConversationRecoveryMessages(agent.id, threadId, recoveryTurnId)
        .filter((message) => message.turnId === recoveryTurnId && message.status === "streaming");
      return { agent, threadId, turnId: recoveryTurnId, streaming };
    });
    const lowMemoryStop = this.#lostToProviderExit.get(delivery.id) ?? null;
    const cut =
      recovered.terminal === "interrupted" &&
      target?.streaming.some((message) => message.author === "assistant" && message.text.trim() !== "") === true;
    const stoppedBeforeAnswer = yield* recoveryStep(() =>
      !cut &&
      recovered.terminal === "interrupted" &&
      this.#lostToProviderExit.has(delivery.id) &&
      target?.turnId &&
      target.threadId === target.agent.threadId &&
      this.#personTurnWithoutAnswer(delivery, target.agent.id, target.threadId, target.turnId, batchIds)
        ? (lowMemoryStop ??
          sourceText("error.provider.acpProcessStopped", {
            provider: agentProviderDescriptor(providerForAgent(target.agent)).displayName,
          }))
        : null,
    );
    const ended = cut || stoppedBeforeAnswer !== null;
    const ownChat = ended && target !== null && target.threadId === target.agent.threadId ? target : null;
    const deliveryIds = yield* recoveryStep(() => {
      const ids = new Set([delivery.id]);
      if (!ended || !target?.turnId) return [...ids];
      for (const context of this.#mailbox.findDeliveriesByTurn(target.agent.id, target.turnId))
        ids.add(context.delivery.id);
      for (const id of batchIds ?? []) {
        const status = this.#mailbox.getDelivery(id)?.delivery.status;
        if (status === "starting" || status === "running") ids.add(id);
      }
      return [...ids];
    });
    const continuation = yield* recoveryStep(() => {
      if (
        !cut ||
        !ownChat?.turnId ||
        !this.#hooks.continuesAfterProviderExit?.(ownChat.agent.id, ownChat.turnId, deliveryIds)
      )
        return null;
      const { messages } = this.#conversation.ensureSnapshot(ownChat.agent.id, ownChat.threadId);
      return this.#planContinuation.afterProviderExit({
        agentId: ownChat.agent.id,
        taskId: null,
        deliveryIds,
        plan: messages.find((message) => message.id === `${ownChat.turnId}:plan`)?.plan ?? null,
        earlierPlan: earlierPlanOf(messages, ownChat.turnId),
      });
    });
    const { terminal, reason } =
      cut && !continuation
        ? { terminal: "failed" as const, reason: lowMemoryStop ?? sourceText("error.agent.answerCutOff") }
        : stoppedBeforeAnswer !== null
          ? { terminal: "failed" as const, reason: stoppedBeforeAnswer }
          : recovered;
    const routineRetries = yield* recoveryStep(
      () => new Set(deliveryIds.filter((id) => this.#hooks.retriesAfterRestart?.(id) === true)),
    );
    const stoppedByProviderExit = this.#lostToProviderExit.has(delivery.id);
    const personRetries = yield* recoveryStep(
      () =>
        new Set(
          target && !stoppedByProviderExit
            ? deliveryIds.filter((id) => {
                const context = this.#mailbox.getDelivery(id);
                return (
                  context !== null &&
                  this.#continuesAfterRestart(context.delivery, target.agent, target.threadId, target.turnId ?? null)
                );
              })
            : [],
        ),
    );
    const requeued = new Set<string>();
    for (const id of deliveryIds) {
      if (continuation && ownChat?.turnId)
        yield* this.#mailbox.requeueForPlan(id, ownChat.turnId).pipe(toBootRecoveryFailed);
      else if (
        terminal === "interrupted" &&
        target !== null &&
        (yield* this.#mailbox
          .requeueAfterRestart(id, routineRetries.has(id), personRetries.has(id))
          .pipe(toBootRecoveryFailed))
      )
        requeued.add(id);
      else yield* this.#mailbox.markTerminal(id, terminal, reason).pipe(toBootRecoveryFailed);
      if (id !== delivery.id) this.#orphanedDeliveryIds.delete(id);
      this.#lostToProviderExit.delete(id);
    }
    if (!continuation) {
      for (const id of deliveryIds) {
        if (requeued.has(id)) continue;
        const requesterId = yield* this.#mailbox
          .answerFailedRequest(
            id,
            (taskId) => this.#hooks.taskOpen(taskId),
            (agentId) => this.#store.list().some((agent) => agent.id === agentId),
            true,
          )
          .pipe(
            Effect.catch((failure) =>
              Effect.sync(() => {
                this.#hooks.emitError("failed_request_answer_failed", failure.cause, delivery.recipientAgentId);
                return null;
              }),
            ),
          );
        if (requesterId) this.#mailboxSync.emitQueue(requesterId);
      }
    }
    if (ownChat && !continuation) {
      this.#hooks.emitError("agent_error", reason, ownChat.agent.id);
      if (ownChat.turnId) this.#hooks.turnFailed?.(ownChat.agent.id, ownChat.turnId);
    }
    yield* recoveryStep(() => {
      if (target) {
        const { agent, threadId } = target;
        const changedMessages = target.streaming.map((message) => {
          const changed = structuredClone(message);
          changed.status = terminal;
          markIncompleteMediaGeneration(changed, terminal);
          return changed;
        });
        const continuationLine: ConversationMessage | null = continuation
          ? {
              id: `${target.turnId}:plan-continuation`,
              author: "system",
              source: "system",
              status: "completed",
              createdAt: new Date().toISOString(),
              itemType: PLAN_CONTINUATION_ITEM_TYPE,
              text: sourceText("status.agent.providerExitContinues"),
            }
          : null;
        if (continuationLine) changedMessages.push(continuationLine);
        const restartLine =
          !continuation && terminal === "interrupted" && !stoppedByProviderExit
            ? this.#restartLine(
                delivery,
                agent,
                threadId,
                target.turnId ?? firstDeliveryId(delivery.id, batchIds),
                requeued.has(delivery.id),
              )
            : null;
        if (restartLine) changedMessages.push(restartLine);
        const revision = this.#persistRecoveredTurn({
          agentId: agent.id,
          threadId,
          changedMessages,
          eventType: "turn.reconciled-after-restart",
          detail: {
            turnId: this.#conversation.isTaskThread(threadId) ? target.turnId : delivery.turnId,
            status: terminal,
          },
          pending: Boolean(continuation) || requeued.has(delivery.id),
          startedAt: turnStartedAt(turnStarts, target.turnId).turnStartedAt ?? delivery.createdAt,
        });
        if (restartLine) this.#restartNoticeThreads.add(threadId);
        const snapshot = structuredClone(this.#conversation.ensureSnapshot(agent.id, threadId));
        const changedById = new Map(changedMessages.map((message) => [message.id, message]));
        snapshot.messages = snapshot.messages.map((message) => changedById.get(message.id) ?? message);
        if (continuationLine) snapshot.messages.push(continuationLine);
        if (restartLine) snapshot.messages.push(restartLine);
        snapshot.activeTurnId = null;
        snapshot.revision = revision;
        this.#conversation.setSnapshot(agent.id, snapshot);
        this.#conversation.publishConversation(snapshot);
      }
    });
    if (terminal === "completed" && delivery.sender.kind === "routine")
      yield* this.#hooks.recoverRoutineReport(delivery.id);
    yield* recoveryStep(() => {
      this.#mailboxSync.emitQueue(delivery.recipientAgentId);
      if (!continuation)
        for (const id of deliveryIds) if (!requeued.has(id)) this.#hooks.deliverySettled?.(id, terminal);
    });
  });

  #persistRecoveredTurn(input: {
    agentId: string;
    threadId: string;
    changedMessages: ConversationMessage[];
    eventType: "turn.reconciled-after-restart" | "turn.interrupted-by-restart";
    detail: { turnId: string | null; status?: AgentTaskOutcome };
    pending: boolean;
    startedAt?: string;
  }): number {
    const { pending, startedAt, ...changes } = input;
    const { turnId, status = "interrupted" } = changes.detail;
    const database = this.#store.database;
    const save = () => database.persistConversationChanges({ ...changes, activeTurnId: null });
    if (pending || !turnId || !this.#conversation.isTaskThread(changes.threadId)) return save();
    return withTransaction(database.connection, () => {
      const revision = save();
      this.#hooks.recoverTaskTurn(changes.threadId, turnId, status, startedAt ?? null);
      return revision;
    });
  }

  recoverPersistedTurns(): void {
    const pendingTurns = new Set<string>();
    for (const { delivery } of this.#mailbox.unresolvedDeliveries()) {
      this.#orphanedDeliveryIds.add(delivery.id);
      if (delivery.turnId) pendingTurns.add(delivery.turnId);
    }
    const runningTurns = this.#store.database.readRunningTurnIds();
    for (const agent of this.threads()) {
      if (!agent.threadId) continue;
      const turnId = this.#store.database.readConversationRuntime(agent.id, agent.threadId).activeTurnId;
      const staleTurns = (runningTurns.get(agent.threadId) ?? []).filter((candidate) => candidate !== turnId);
      const closedQuestions: string[] = [];
      const changedMessages = this.#store.database
        .readConversationRecoveryMessages(agent.id, agent.threadId, turnId)
        .flatMap((message) => {
          const changed = structuredClone(message);
          if (changed.questionPrompt?.resolution === null) {
            closedQuestions.push(closedQuestionTitle(changed.questionPrompt.questions, changed.uiBlock !== undefined));
            changed.questionPrompt.resolution = { status: "expired" };
            if (changed.uiBlock?.state.status === "pending") changed.uiBlock.state = { status: "expired" };
          }
          const paymentLost = changed.nearPayment?.state === "sending";
          if (changed.nearPayment && paymentLost) {
            changed.nearPayment.state = "uncertain";
            changed.nearPayment.detail = sourceText("error.connector.nearUncertain");
            changed.text = nearPaymentText(changed.nearPayment);
          }
          if (turnId && changed.turnId === turnId && changed.status === "streaming") {
            changed.status = "interrupted";
            markIncompleteMediaGeneration(changed, "interrupted");
          }
          const stopped = stopRunningSubagents(changed.subagents, new Date().toISOString(), { background: true });
          return stopped ||
            paymentLost ||
            changed.questionPrompt?.resolution?.status === "expired" ||
            changed.status === "interrupted"
            ? [changed]
            : [];
        });
      const changed = turnId !== null || changedMessages.length > 0 || staleTurns.length > 0;
      if (!changed) continue;
      const revision = this.#persistRecoveredTurn({
        agentId: agent.id,
        threadId: agent.threadId,
        changedMessages,
        eventType: "turn.interrupted-by-restart",
        detail: { turnId },
        pending: turnId !== null && pendingTurns.has(turnId),
      });
      const snapshot = structuredClone(this.#conversation.ensureSnapshot(agent.id, agent.threadId));
      const changedById = new Map(changedMessages.map((message) => [message.id, message]));
      snapshot.messages = snapshot.messages.map((message) => changedById.get(message.id) ?? message);
      snapshot.activeTurnId = null;
      snapshot.revision = revision;
      this.#conversation.setSnapshot(agent.id, snapshot);
      this.#hooks.questionsClosed?.(agent.id, agent.threadId, closedQuestions);
    }
  }

  readonly backfillProviderHistory = Effect.fn("BootRecovery.backfillProviderHistory")(function* (this: BootRecovery) {
    for (const agent of yield* recoveryStep(() => this.threads())) {
      const publicThreadId = agent.threadId;
      if (!publicThreadId) continue;
      const active = this.#store.database.activeProviderSession(publicThreadId, agent.provider);
      for (const session of this.#store.database.listProviderSessions(publicThreadId)) {
        if (
          session.state === "inactive" &&
          !retiredSessionNeedsHistoryRead(this.#store.database.providerHistoryImport(session.id), session.updatedAt)
        )
          continue;
        const client =
          session.externalSessionId === active?.externalSessionId
            ? this.#providers.historyClientForAgent(agent)
            : this.#providers.clientFor(session.provider);
        if (!client) continue;
        const historyKey = `${session.provider}:${session.externalSessionId}`;
        if (this.#unreadableHistory.has(historyKey)) continue;
        yield* Effect.gen({ self: this }, function* () {
          const params =
            session.externalSessionId === active?.externalSessionId
              ? yield* this.#threads.threadParams(agent, client, session.externalSessionId).pipe(toBootRecoveryFailed)
              : { threadId: session.externalSessionId };
          if (!client.readHistory) return;
          yield* this.#importSession(
            agent.id,
            session,
            client.readHistory.bind(client),
            typeof params.cwd === "string" ? params.cwd : agent.workspacePath,
          );
          yield* recoveryStep(() => this.refreshBackfilledConversation(agent.id, publicThreadId));
        }).pipe(
          Effect.catch((failure) =>
            Effect.sync(() => {
              if (session.state === "inactive" || unreadableHistory(failure)) this.#unreadableHistory.add(historyKey);
              try {
                this.refreshBackfilledConversation(agent.id, publicThreadId);
              } catch (refreshFailure) {
                this.#hooks.emitError("provider_history_backfill_pending", refreshFailure, agent.id);
              }
              if (containsCause(failure, (cause) => cause instanceof RequestTimeoutError)) {
                logger.warn("A provider history read timed out.", { provider: session.provider, agentId: agent.id });
                return;
              }
              if (!containsCause(failure, (cause) => missingHistory(cause) || isCodexRolloutPending(cause)))
                this.#hooks.emitError("provider_history_backfill_pending", failure.cause, agent.id);
            }),
          ),
        );
      }
    }
    if (this.#historyCompacted) return;
    this.#historyCompacted = true;
    yield* compactImportedProviderHistory(this.#store.database).pipe(
      Effect.tap((result) =>
        Effect.sync(() => {
          if (result.rows > 0) logger.info("Compacted imported provider history.", toLogValue(result));
        }),
      ),
      Effect.catch((failure) =>
        Effect.sync(() => {
          this.#historyCompacted = false;
          logger.warn("Could not compact imported provider history.", toLogValue(failure.cause));
        }),
      ),
    );
  });

  compactThreadEvents(): Effect.Effect<void> {
    return Effect.suspend(() => {
      if (this.#threadEventsCompacted) return Effect.void;
      this.#threadEventsCompacted = true;
      return Effect.sleep(THREAD_EVENT_COMPACTION_START_DELAY).pipe(
        Effect.andThen(
          this.#compactThreadEventsOnce().pipe(
            Effect.andThen(Effect.sleep(THREAD_EVENT_COMPACTION_INTERVAL)),
            Effect.forever,
          ),
        ),
        Effect.ensuring(
          Effect.sync(() => {
            this.#threadEventsCompacted = false;
          }),
        ),
      );
    });
  }

  backfillMessageSearch(): Effect.Effect<void> {
    return Effect.suspend(() => {
      if (this.#messageSearchBackfilling) return Effect.void;
      this.#messageSearchBackfilling = true;
      return Effect.sleep(SEARCH_BACKFILL_START_DELAY).pipe(
        Effect.andThen(this.#backfillMessageSearchUntilReady()),
        Effect.ensuring(
          Effect.sync(() => {
            this.#messageSearchBackfilling = false;
          }),
        ),
      );
    });
  }

  readonly #backfillMessageSearchUntilReady = Effect.fn("BootRecovery.backfillMessageSearch")(function* (
    this: BootRecovery,
  ) {
    let totalIndexed = 0;
    let retryMs = SEARCH_BACKFILL_FIRST_RETRY_MS;
    for (;;) {
      const batchStarted = performance.now();
      const batch = yield* Effect.sync(() => {
        try {
          const indexed = this.#store.database.backfillMessageSearchBatch(SEARCH_BACKFILL_BATCH_SIZE);
          return {
            indexed,
            ready: indexed < SEARCH_BACKFILL_BATCH_SIZE && this.#store.database.isMessageSearchReady(),
          };
        } catch (error) {
          eventLogger.warn("Could not backfill message search index.", {
            name: error instanceof Error ? error.name : typeof error,
            retryMs,
          });
          return null;
        }
      });
      if (batch === null) {
        yield* Effect.sleep(Duration.millis(retryMs));
        retryMs = Math.min(retryMs * 2, SEARCH_BACKFILL_MAX_RETRY_MS);
        continue;
      }
      retryMs = SEARCH_BACKFILL_FIRST_RETRY_MS;
      totalIndexed += batch.indexed;
      if (batch.ready) break;
      const pauseMs = Math.max(SEARCH_BACKFILL_MIN_PAUSE_MS, Math.ceil(performance.now() - batchStarted));
      yield* Effect.sleep(Duration.millis(pauseMs));
    }
    if (totalIndexed > 0) eventLogger.info("Backfilled message search index.", { totalIndexed });
  });

  readonly #pruneRetention = Effect.fn("BootRecovery.pruneRetention")(function* (this: BootRecovery) {
    const pruned = { threadActivitiesRemoved: 0, syncTombstonesRemoved: 0 };
    let cursor: RetentionPruneCursor | null = FIRST_RETENTION_PRUNE_CURSOR;
    while (cursor) {
      const from: RetentionPruneCursor = cursor;
      const started = yield* Clock.monotonicTimeNanos;
      const batch = yield* Effect.sync(() => {
        try {
          return this.#store.database.pruneRetentionBatch(from);
        } catch (error) {
          eventLogger.warn("Could not prune old database retention records.", {
            name: error instanceof Error ? error.name : typeof error,
          });
          return null;
        }
      });
      if (!batch) return;
      pruned.threadActivitiesRemoved += batch.threadActivitiesRemoved;
      pruned.syncTombstonesRemoved += batch.syncTombstonesRemoved;
      cursor = batch.next;
      const worked = Duration.nanos((yield* Clock.monotonicTimeNanos) - started);
      if (cursor)
        yield* Effect.sleep(Duration.max(RETENTION_PRUNE_PAUSE, Duration.times(worked, RETENTION_PRUNE_REST)));
    }
    if (pruned.threadActivitiesRemoved > 0 || pruned.syncTombstonesRemoved > 0)
      eventLogger.info("Pruned old database retention records.", toLogValue(pruned));
  });

  readonly #compactThreadEventsOnce = Effect.fn("BootRecovery.compactThreadEvents")(function* (this: BootRecovery) {
    yield* this.#pruneRetention();
    yield* compactThreadEvents(this.#store.database).pipe(
      Effect.tap((result) =>
        Effect.sync(() => {
          if (result.rewritten > 0 || result.deleted > 0 || Object.keys(result.failedThreads).length > 0)
            eventLogger.info("Compacted old thread events.", toLogValue(result));
        }),
      ),
      Effect.catch((failure) =>
        Effect.sync(() => {
          const cause = failure.cause;
          eventLogger.warn("Could not compact old thread events.", {
            name: cause instanceof Error ? cause.name : typeof cause,
          });
        }),
      ),
    );
  });

  #importSession(agentId: string, session: ProviderSession, readHistory: ReadProviderHistory, cwd: string) {
    const publicThreadId = session.threadId;
    return importProviderHistory({
      database: this.#store.database,
      readHistory,
      sessionId: session.id,
      provider: session.provider,
      externalSessionId: session.externalSessionId,
      agentId: agentId,
      publicThreadId,
      cwd,
      retired: session.state === "inactive",
      findDelivery: (deliveryId) => this.#mailbox.deliveryForProviderMessage(agentId, deliveryId),
      findMessageDelivery: (messageId) => this.#mailbox.deliveryForMessage(messageId, agentId),
      redactModelText: (text) => this.#hooks.redactModelText(text),
      quietRoutineDelivery: (deliveryId) => this.#hooks.quietRoutineDelivery(deliveryId),
      quietTeammateThread:
        !this.#conversation.isExecutionThread(publicThreadId) || this.#hooks.isRoutineThread(publicThreadId),
      continuesQuietRun: (delivery) => {
        const requestId = answeredRequestId(delivery);
        const run = requestId ? this.#mailbox.routineDeliveryOfRequest(agentId, requestId) : null;
        return run !== null && this.#hooks.quietRunDelivery(run.delivery.id);
      },
      requestAnswered: (deliveryId) =>
        this.#mailbox.hasOwnReplyFrom(deliveryId) || this.#mailbox.hasSentResultFor(deliveryId),
      requestReplied: (deliveryId) => this.#mailbox.hasOwnReplyFrom(deliveryId),
      followsUpOwnAnswer: (delivery) => this.#mailbox.followsUpOwnAnswer(delivery),
    }).pipe(toBootRecoveryFailed);
  }

  refreshBackfilledConversation(agentId: string, threadId: string): void {
    const persisted = this.#store.database.readLatestConversation(agentId, threadId);
    const loaded = () =>
      this.#conversation.isExecutionThread(threadId)
        ? this.#conversation.loadedExecutionSnapshot(threadId)
        : this.#conversation.loadedSnapshot(agentId);
    const live = loaded();
    const next =
      live?.activeTurnId && live.threadId === threadId ? mergeConversationSnapshots(persisted, live) : persisted;
    const previousSignature = live ? conversationContentSignature(live) : null;
    this.#conversation.setSnapshot(agentId, next);
    const published = loaded() ?? next;
    const signature = conversationContentSignature(published);
    if (!live || signature !== previousSignature) this.#conversation.publishConversation(published, signature);
  }
}

class BootRecoveryFailed extends Schema.TaggedError<BootRecoveryFailed>()("BootRecoveryFailed", {
  cause: Schema.Defect(),
}) {}

const { sync: recoveryStep, rewrap: toBootRecoveryFailed } = causeHelpers(BootRecoveryFailed);

function unreadableHistory(failure: unknown): boolean {
  return containsCause(failure, (cause) => cause instanceof LineTooLongError || missingHistory(cause));
}

function missingHistory(cause: unknown): boolean {
  return isCodexMissingRollout(cause) || cause instanceof MissingPiSessionError;
}

function containsCause(value: unknown, matches: (cause: unknown) => boolean): boolean {
  const seen = new Set<unknown>();
  let current = value;
  while (current && (typeof current === "object" || typeof current === "function") && !seen.has(current)) {
    seen.add(current);
    if (matches(current)) return true;
    current = "cause" in current && typeof current === "object" ? current.cause : undefined;
  }
  return false;
}
