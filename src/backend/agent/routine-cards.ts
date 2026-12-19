import { sortConversationMessages } from "@openbot/contracts/conversation-order";
import {
  type ActiveRoutineCard,
  type AgentTask,
  type AttachmentSummary,
  type ConversationMessage,
  type ConversationSnapshot,
  isAgentAnswer,
  ROUTINE_REPORTED_ANSWER_ITEM_TYPE,
  type RoutineRun,
  routineCardMessageId,
  routineReportMessageId,
  routineRunConversationEventItemType,
} from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import type { AgentRoutineStore } from "../agent-routine-store";
import type { AgentStore } from "../agent-store";
import { AgentThreadStore, agentThreadCreationKey, HIDDEN_ROUTINE_THREAD } from "../agent-threads/agent-thread-store";
import { readCommandResults } from "../database/database-core";
import type { MailboxStore } from "../mailbox-store";
import type { ConversationRuntime, ConversationTransaction } from "./conversation-runtime";
import { isNoUpdateAnswer } from "./routine-quiet-runs";

interface RoutineCardRoute {
  sideThreadId: string | null;
  taskId: string;
  returnAnswer: boolean;
}

export interface RoutineProviderFailure {
  count: number;
  notice?: ConversationMessage;
}

function threadOpenKey(threadId: string, readerId: string): string {
  return `routine:thread-open:${JSON.stringify([threadId, readerId])}`;
}

function cardKey(runId: string): string {
  return `routine:card:${runId}`;
}

function cardRoute(stored: unknown): RoutineCardRoute | null {
  if (
    !isDynamicRecord(stored) ||
    !isString(stored.taskId) ||
    typeof stored.returnAnswer !== "boolean" ||
    (stored.sideThreadId !== null && !isString(stored.sideThreadId))
  )
    return null;
  return {
    taskId: stored.taskId,
    sideThreadId: stored.sideThreadId,
    returnAnswer: stored.returnAnswer,
  };
}

export class RoutineCards {
  readonly #store: AgentStore;
  readonly #threads: AgentThreadStore;
  readonly #mailbox: MailboxStore;
  readonly #conversation: ConversationRuntime;
  readonly #routines: AgentRoutineStore;

  constructor(
    store: AgentStore,
    mailbox: MailboxStore,
    conversation: ConversationRuntime,
    routines: AgentRoutineStore,
  ) {
    this.#store = store;
    this.#threads = new AgentThreadStore(store.database);
    this.#mailbox = mailbox;
    this.#conversation = conversation;
    this.#routines = routines;
  }

  #source(agentId: string, threadId: unknown): string | null {
    if (!isString(threadId)) return null;
    const task = this.#threads.taskForThread(threadId);
    return task?.agentId === agentId && !task.workflowId && !task.routineId ? task.threadId : null;
  }

  threadsToRecover() {
    const threads = this.#threads.openRoutineThreads();
    const byRoutine = new Map<string, RoutineRun[]>();
    for (const agentId of new Set(threads.map((thread) => thread.agentId))) {
      for (const run of this.#routines.openRuns(agentId)) {
        const runs = byRoutine.get(run.routineId) ?? [];
        runs.push(run);
        byRoutine.set(run.routineId, runs);
      }
    }
    return threads.map(({ agentId, taskId, routineId }) => ({
      agentId,
      taskId,
      runs: routineId ? (byRoutine.get(routineId) ?? []) : [],
    }));
  }

  threadsForReader(tasks: AgentTask[], readerId: string): AgentTask[] {
    const routines = tasks.filter((task) => task.routineId);
    if (!routines.length) return tasks;
    const open = routines.find((task) => task.state !== "closed");
    const runs = open ? this.#routines.openRuns(open.agentId) : [];
    const keys = runs.map((run) => cardKey(run.id));
    for (const { threadId } of routines) keys.push(agentThreadCreationKey(threadId), threadOpenKey(threadId, readerId));
    const results = readCommandResults(this.#store.database.connection, keys);
    const active = new Map<string, ActiveRoutineCard[]>();
    for (const run of runs) {
      if (run.status !== "running" && run.status !== "queued" && run.status !== "needs-attention") continue;
      const route = cardRoute(results.get(cardKey(run.id)));
      if (!route) continue;
      const cards = active.get(route.taskId) ?? [];
      cards.push({
        runId: run.id,
        name: run.routineName,
        createdAt: run.createdAt,
        sourceThreadId: route.sideThreadId,
        status: run.status,
      });
      active.set(route.taskId, cards);
    }
    return tasks.map((task) => {
      if (!task.routineId) return task;
      const cards = active.get(task.id);
      const hidden = results.get(agentThreadCreationKey(task.threadId)) === HIDDEN_ROUTINE_THREAD;
      return {
        ...task,
        ...(hidden ? { routineThreadOpened: results.get(threadOpenKey(task.threadId, readerId)) === true } : {}),
        ...(cards && task.state !== "closed" ? { activeRoutineCards: cards } : {}),
      };
    });
  }

  adoptThreadOpens(sourceMemberId: string, targetMemberId: string): void {
    if (sourceMemberId === targetMemberId) return;
    for (const threadId of this.#threads.routineThreadsOpenedBy(sourceMemberId))
      this.rememberThreadOpen(threadId, targetMemberId);
  }

  rememberThreadOpen(threadId: string, readerId: string): boolean {
    const key = threadOpenKey(threadId, readerId);
    if (this.#store.database.commandResult(key) === true) return false;
    this.#store.database.dispatch(
      key,
      [
        {
          aggregateType: "agent-thread",
          aggregateId: threadId,
          eventType: "agent-thread.opened",
          payload: { readerId },
        },
      ],
      () => true,
    );
    return true;
  }

  rememberSource(agentId: string, routineId: string, threadId: string): void {
    const source = this.#source(agentId, threadId);
    if (!source) return;
    this.#store.database.dispatch(
      `routine:source:${routineId}`,
      [
        {
          aggregateType: "agent-routine",
          aggregateId: routineId,
          eventType: "routine.source",
          payload: { threadId: source },
        },
      ],
      () => source,
    );
  }

  #destination(run: RoutineRun, requestedThreadId?: string | null): string | null {
    if (requestedThreadId !== undefined) return requestedThreadId;
    const source = this.#store.database.commandResult(`routine:source:${run.routineId}`);
    return isString(source) ? source : null;
  }

  hasSource(agentId: string, route: RoutineCardRoute): boolean {
    return route.sideThreadId === null || this.#source(agentId, route.sideThreadId) !== null;
  }

  start(run: RoutineRun, taskId: string, returnAnswer: boolean, requestedThreadId?: string | null): void {
    const route = { sideThreadId: this.#destination(run, requestedThreadId), taskId, returnAnswer };
    this.#store.database.dispatch(
      cardKey(run.id),
      [
        {
          aggregateType: "routine-run",
          aggregateId: run.routineId,
          eventType: "routine.card",
          payload: { runId: run.id, ...route },
        },
      ],
      () => route,
    );
    this.transition(run, route, "queued", null);
  }

  route(run: RoutineRun): RoutineCardRoute | null {
    return cardRoute(this.#store.database.commandResult(cardKey(run.id)));
  }

  #quiet(run: RoutineRun): boolean {
    const turnId = run.deliveryId && this.#mailbox.getDelivery(run.deliveryId)?.delivery.turnId;
    if (!turnId) return false;
    const answers = this.#store.database.readTurnAssistantMessages(run.agentId, turnId);
    return !answers.some(
      (message) => (isAgentAnswer(message) && !isNoUpdateAnswer(message.text)) || message.attachments?.length,
    );
  }

  transition(
    run: RoutineRun,
    route: RoutineCardRoute,
    status: RoutineRun["status"],
    error: string | null,
    failure?: RoutineProviderFailure,
  ): RoutineRun {
    if (this.hasSource(run.agentId, route)) return this.#record(run, route.sideThreadId, status, error, failure);
    const worker = failure?.notice && this.#threads.task(route.taskId);
    if (worker?.agentId === run.agentId && worker.routineId === run.routineId)
      return this.#record(run, worker.threadId, status, error, failure, "notice-only");
    return this.#routines.updateRunStatus(run.id, status, error, failure?.count);
  }

  endedBeforeStart(
    run: RoutineRun,
    status: "cancelled" | "failed",
    error: string | null,
    requestedThreadId?: string | null,
  ): RoutineRun {
    const destination = this.#destination(run, requestedThreadId);
    if (destination && !this.#source(run.agentId, destination))
      return this.#routines.updateRunStatus(run.id, status, error);
    return this.#record(run, destination, status, error);
  }

  #record(
    run: RoutineRun,
    sideThreadId: string | null,
    status: RoutineRun["status"],
    error: string | null,
    failure?: RoutineProviderFailure,
    mode: "card" | "notice-only" = "card",
  ): RoutineRun {
    const id = routineCardMessageId(run.id);
    const hide = status === "succeeded" && this.#quiet(run);
    const record = ({ threadId, snapshot }: ConversationTransaction) => {
      const updated =
        run.status === status && run.error === error
          ? run
          : this.#routines.updateRunStatus(run.id, status, error, failure?.count);
      const message: ConversationMessage = {
        id,
        author: "system",
        source: "system",
        text: run.routineName,
        createdAt: run.createdAt,
        status: "completed",
        routine: { routineId: run.routineId, runId: run.id, name: run.routineName, scheduledFor: run.scheduledFor },
        itemType: status === "queued" ? "routine" : routineRunConversationEventItemType(status, run.routineId, run.id),
      };
      const changedMessages = hide || mode === "notice-only" ? [] : [message];
      if (failure?.notice) changedMessages.push(failure.notice);
      snapshot.messages = snapshot.messages.filter((entry) => entry.id !== id && entry.id !== failure?.notice?.id);
      snapshot.messages.push(...changedMessages);
      snapshot.revision = this.#store.database.persistConversationChanges({
        agentId: run.agentId,
        threadId,
        activeTurnId: snapshot.activeTurnId,
        changedMessages,
        removedMessageIds: hide ? [id] : [],
        eventType: `routine.run-${status}`,
        detail: { routineId: run.routineId, runId: run.id, status },
      });
      return { result: updated, snapshot };
    };
    if (!sideThreadId) return this.#conversation.withConversationTransaction(run.agentId, record);
    this.#conversation.registerTaskThread(run.agentId, sideThreadId);
    return this.#conversation.withThreadTransaction(run.agentId, sideThreadId, record);
  }

  readonly report = Effect.fn("RoutineCards.report")(function* (
    this: RoutineCards,
    run: RoutineRun,
    route: RoutineCardRoute,
    answer: ConversationMessage,
    worker: ConversationSnapshot,
  ) {
    const { agentId } = run;
    const threadId = route.sideThreadId ?? this.#store.ensureThreadIdNow(agentId);
    const firstTurn = run.deliveryId && this.#mailbox.getDelivery(run.deliveryId)?.delivery.turnId;
    const reportId = routineReportMessageId(run.id);
    const id =
      firstTurn && answer.turnId && answer.turnId !== firstTurn ? `${reportId}:reply:${answer.turnId}` : reportId;
    const files = new Map<string, AttachmentSummary>();
    const staged: string[] = [];
    const originals = worker.messages.filter(
      (message) => message.turnId === answer.turnId && message.author === "assistant",
    );
    const markReported = () => {
      worker.messages = worker.messages.map((message) => {
        if (message.turnId !== answer.turnId || message.author !== "assistant") return message;
        const media =
          (message.imageGeneration || message.videoGeneration) &&
          message.attachments?.length &&
          message.attachments.every((file) => files.has(file.id));
        return isAgentAnswer(message) || media ? { ...message, itemType: ROUTINE_REPORTED_ANSWER_ITEM_TYPE } : message;
      });
      return threadId;
    };
    if (this.#store.database.readConversationMessages(agentId, threadId, [id]).length) return markReported();
    const discard = () => this.#mailbox.discardStagedGeneratedAttachments(staged).pipe(Effect.ignore);
    return yield* Effect.gen({ self: this }, function* () {
      for (const original of originals) {
        for (const attachment of original.attachments ?? []) {
          if (files.has(attachment.id)) continue;
          const file = yield* this.#mailbox.resolveAttachment(attachment.id).pipe(Effect.orElseSucceed(() => null));
          if (!file) continue;
          const copy = yield* this.#mailbox
            .stageGeneratedCopy({
              sourcePath: file.path,
              name: file.name,
              mimeType: file.mimeType,
              ownerAgentId: agentId,
              ownerThreadId: threadId,
            })
            .pipe(Effect.orElseSucceed(() => null));
          if (!copy) continue;
          files.set(attachment.id, copy);
          staged.push(copy.id);
        }
      }
      const current = this.#routines.run(run.id);
      if (
        !current ||
        current.status === "cancelled" ||
        !this.hasSource(agentId, route) ||
        this.route(current)?.sideThreadId !== route.sideThreadId
      ) {
        yield* discard();
        return null;
      }
      if (route.sideThreadId) this.#conversation.registerTaskThread(agentId, threadId);
      const snapshot = this.#conversation.ensureSnapshot(agentId, threadId);
      if (snapshot.messages.some((message) => message.id === id)) {
        yield* discard();
        return markReported();
      }
      const cardId = routineCardMessageId(run.id);
      const replyTo =
        snapshot.messages.at(-1)?.id !== cardId && snapshot.messages.some((message) => message.id === cardId)
          ? cardId
          : null;
      const reports = reportMessages(id, answer, originals, files, replyTo);
      if (!reports.length) {
        yield* discard();
        return null;
      }
      this.#publish(snapshot, threadId, run, reports, staged);
      return markReported();
    }).pipe(Effect.onError(discard));
  });

  #publish(
    snapshot: ConversationSnapshot,
    threadId: string,
    run: RoutineRun,
    reports: ConversationMessage[],
    staged: string[],
  ): void {
    const detail = { routineId: run.routineId, runId: run.id };
    snapshot.revision = this.#mailbox.persistGeneratedAttachmentsWith(staged, "attachment.routine-report", () =>
      this.#store.database.persistConversationChanges({
        agentId: run.agentId,
        threadId,
        activeTurnId: snapshot.activeTurnId,
        changedMessages: reports,
        eventType: "routine.report",
        detail,
      }),
    );
    snapshot.messages.push(...reports);
    sortConversationMessages(snapshot.messages);
    this.#conversation.publishConversation(snapshot);
  }
}

function reportMessages(
  id: string,
  answer: ConversationMessage,
  originals: readonly ConversationMessage[],
  files: ReadonlyMap<string, AttachmentSummary>,
  replyTo: string | null,
): ConversationMessage[] {
  const createdAt = new Date().toISOString();
  return originals.flatMap((original, index) => {
    const attachments = original.attachments?.flatMap((file) => files.get(file.id) ?? []);
    const final = original.id === answer.id;
    if ((!final || !original.text.trim()) && !attachments?.length) return [];
    return [
      {
        id: final ? id : `${id}:${index}`,
        author: "assistant" as const,
        source: "assistant" as const,
        status: "completed" as const,
        text: final || original.itemType !== "commentary" ? original.text : "",
        createdAt,
        ...(replyTo && final ? { replyToMessageId: replyTo } : {}),
        ...(attachments?.length
          ? {
              attachments,
              itemType: original.itemType,
              imageGeneration: original.imageGeneration,
              videoGeneration: original.videoGeneration,
            }
          : {}),
      },
    ];
  });
}
