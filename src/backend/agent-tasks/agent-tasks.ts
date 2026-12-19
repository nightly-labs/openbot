import { createHash, randomUUID } from "node:crypto";
import { agentProviderDescriptor } from "@openbot/contracts/agent-providers";
import { expandAttachmentReferences } from "@openbot/contracts/attachment-references";
import { chatVisualReply } from "@openbot/contracts/chat-visual";
import { sortConversationMessages } from "@openbot/contracts/conversation-order";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  AGENT_TASK_QUEUED_PREVIEW,
  type AgentEvent,
  type AgentSummary,
  type AgentTask,
  type AgentTaskBranch,
  type AgentTaskHold,
  type AgentTaskOutcome,
  type AgentTasksSnapshot,
  type AgentTurnCompletedEvent,
  type ArchivedAgentTasksCursor,
  type ArchivedAgentTasksPage,
  type AttachmentSummary,
  agentTaskLimit,
  type BranchAgentTaskInput,
  type ConversationMessage,
  type ConversationSnapshot,
  fitAgentTaskTitle,
} from "@openbot/contracts/ipc";
import { agentThreadRequestsOf } from "@openbot/contracts/team-protocol/agent-thread-requests-v1";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Deferred, Effect, Schema, Semaphore } from "effect";
import { z } from "zod";
import type { ConversationRuntime } from "../agent/conversation-runtime";
import {
  type OpenThreadNote,
  type ShownReport,
  TASK_REPORT_CUT_MARK,
  type TaskReportState,
  visualReplyMessageId,
} from "../agent/delivery-content";
import type { TaskLanes } from "../agent/drain-scheduler";
import { type OpenBotToolResponse, openBotToolFailure, openBotToolResult } from "../agent/routine-tools";
import {
  type AgentThreadOrigin,
  type AgentThreadRecord,
  type AgentThreadStore,
  copyBranchMessages,
  type ThreadListPosition,
} from "../agent-threads/agent-thread-store";
import type { MailboxStore, TaskWork } from "../mailbox-store";
import type { DynamicToolCallParams } from "../protocol";
import { storedSync } from "../stored-state-effects";

const logger = createOpenBotLogger("agent-tasks");

const PROGRESS_PUBLISH_MS = 150;

const AGENT_STARTED_UNFINISHED_TASKS = 8;

export const IDLE_THREAD_ARCHIVE_MS = 14 * 24 * 60 * 60_000;

export const START_TASK_TOOL = "start_task";

export const MESSAGE_TASK_TOOL = "message_task";

export const CLOSE_TASK_TOOL = "close_task";

const TASK_TOOLS: ReadonlySet<string> = new Set([START_TASK_TOOL, MESSAGE_TASK_TOOL, CLOSE_TASK_TOOL]);

const TASK_REPORT_ANSWER_LIMIT = 6000;

const TASK_REPORT_ERROR_LIMIT = 500;

const TASK_REPORT_RUNNING_LIMIT = 8;

const SHOWN_REPORTS_IN_TURN_NOTE = 3;

const NOTED_REPORTS_KEPT = 200;
const DIRECT_REPORTS_KEPT = 200;

const BRIEF_TURNS_KEPT = 200;

const SHOWN_TASK_REPORT_PREFIX = "task-report:";

const OPEN_THREADS_IN_TURN_NOTE = 12;

const OPEN_THREAD_STATE: Record<AgentTaskOutcome, OpenThreadNote["state"]> = {
  completed: "done",
  failed: "failed",
  interrupted: "stopped",
};

export const startTaskToolSchema = z.strictObject({
  title: z.string().trim().min(1).max(INPUT_LIMITS.agentTaskTitle),
  brief: z.string().trim().min(1).max(INPUT_LIMITS.messageText),
});

const taskIdSchema = z.string().trim().min(1).max(INPUT_LIMITS.identifier);

export const messageTaskToolSchema = z.strictObject({
  taskId: taskIdSchema,
  text: z.string().trim().min(1).max(INPUT_LIMITS.messageText),
});

export const closeTaskToolSchema = z.strictObject({
  taskId: taskIdSchema,
});

export interface ShownTaskReport {
  agentId: string;
  threadId: string;
  turnId: string;
  messageId: string;
  text: string;
  createdAt: string;
}

export interface AgentTasksHooks {
  emit(event: AgentEvent): void;
  agent(agentId: string): AgentSummary | undefined;
  defaultTaskLimit(): number;
  hold(agentId: string, taskId: string): string | null;
  queued(agentId: string): void;
  messagedTask(agentId: string, threadId: string, deliveryId: string): void;
  reportShown(report: ShownTaskReport): Effect.Effect<void>;
  turnActive(agentId: string, threadId: string): boolean;
  sideProgress?: (taskId: string) => string | undefined;
  sideSessionActive?: (taskId: string) => boolean;
  backgroundWork(agentId: string, threadId: string): boolean;
  waitsForUser(agentId: string, threadId: string): boolean;
  activeRoutineIds(agentId: string): ReadonlySet<string>;
  archived(agentId: string, tasks: readonly AgentThreadRecord[]): Effect.Effect<void>;
  turnAnswer(agentId: string, threadId: string, turnId: string): string | null;
  closeTask(agentId: string, taskId: string): Effect.Effect<void, unknown>;
  fork(work: Effect.Effect<void>): void;
}

export interface AgentTaskCaller {
  agentId: string;
  inExecutionThread: boolean;
  requesterIds: readonly string[];
}

export class AgentTaskBranchFailed extends Schema.TaggedError<AgentTaskBranchFailed>()("AgentTaskBranchFailed", {
  reason: Schema.Literals(["source-not-found", "source-busy", "message-not-found", "thread-limit", "storage"]),
  cause: Schema.Defect(),
}) {}

type BranchFailure = AgentTaskBranchFailed["reason"];

export class AgentThreadLimitError extends Error {
  constructor(count: number = INPUT_LIMITS.agentTasks) {
    super(sourceText("error.backend.threadOpenLimitReached", { count }));
  }
}

function branchStep<A>(reason: BranchFailure, run: () => A): Effect.Effect<A, AgentTaskBranchFailed> {
  return Effect.try({ try: run, catch: (cause) => new AgentTaskBranchFailed({ reason, cause }) });
}

export interface AgentTasksOptions {
  store: AgentThreadStore;
  mailbox: MailboxStore;
  conversation: ConversationRuntime;
  hooks: AgentTasksHooks;
}

export class AgentTasks implements TaskLanes {
  readonly #store: AgentThreadStore;
  readonly #mailbox: MailboxStore;
  readonly #conversation: ConversationRuntime;
  readonly #hooks: AgentTasksHooks;
  readonly #progress = new Map<string, string>();
  readonly #naming = new Set<string>();
  readonly #stoppedTurns = new Map<string, string>();
  readonly #userStops = new Map<string, string>();
  readonly #progressPublish = new Map<string, NodeJS.Timeout>();
  readonly #turnEndWaiters = new Map<string, Set<Deferred.Deferred<void>>>();
  readonly #pendingReports = new Map<string, number>();
  readonly #archiveWhenIdle = new Map<string, string>();
  readonly #pendingRoutineArchives = new Map<string, { agentId: string; threadId: string; background: boolean }>();
  readonly #briefTurns = new Map<string, string>();
  readonly #notedReports = new Set<string>();
  readonly #directReports = new Set<string>();
  readonly #branches = Semaphore.makeUnsafe(1);
  readonly #starts = Semaphore.makeUnsafe(1);

  constructor(options: AgentTasksOptions) {
    this.#store = options.store;
    this.#mailbox = options.mailbox;
    this.#conversation = options.conversation;
    this.#hooks = options.hooks;
  }

  threadId(taskId: string): string | null {
    const task = this.#store.task(taskId);
    return task && task.closedAt === null ? task.threadId : null;
  }

  reporting(taskId: string): boolean {
    return this.#pendingReports.has(taskId);
  }

  openTaskIds(agentId: string): readonly string[] {
    return this.#store.openTaskIds(agentId);
  }

  limit(agentId: string): number {
    const agent = this.#hooks.agent(agentId);
    return agent ? agentTaskLimit(agent, this.#hooks.defaultTaskLimit()) : 1;
  }

  oneTurnAtATime(agentId: string): boolean {
    const agent = this.#hooks.agent(agentId);
    return agent !== undefined && !agentProviderDescriptor(agent.provider).concurrentTurns;
  }

  failed(taskId: string, message: string): void {
    const task = this.#store.task(taskId);
    if (!task) return;
    this.#store.setError(taskId, message.slice(0, INPUT_LIMITS.agentTaskError));
    this.changed(task.agentId);
  }

  snapshot(agentId: string): AgentTasksSnapshot {
    const tasks = this.#store.list(agentId);
    const work = tasks.some((task) => task.closedAt === null) ? this.#mailbox.taskWork(agentId) : new Map();
    const awaited = this.#mailbox.awaitedThreadRequests();
    return {
      agentId,
      tasks: tasks.map((task) => this.#publicTask(task, work, awaited)),
      limit: this.limit(agentId),
    };
  }

  archivedPage(agentId: string, before: ArchivedAgentTasksCursor | null): ArchivedAgentTasksPage {
    const rows = this.#store.archivedPage(agentId, before, INPUT_LIMITS.agentTasks + 1);
    const awaited = this.#mailbox.awaitedThreadRequests();
    return {
      tasks: rows.slice(0, INPUT_LIMITS.agentTasks).map((task) => this.#publicTask(task, new Map(), awaited)),
      hasMore: rows.length > INPUT_LIMITS.agentTasks,
    };
  }

  read(agentId: string, taskId: string): ConversationSnapshot {
    const task = this.#store.task(taskId);
    if (!task || task.agentId !== agentId) throw new Error(sourceText("error.backend.threadNotFound"));
    this.#conversation.registerTaskThread(agentId, task.threadId);
    return this.#conversation.ensureSnapshot(agentId, task.threadId);
  }

  requireOpen(agentId: string, taskId: string): AgentThreadRecord {
    const task = this.#store.task(taskId);
    if (!task || task.agentId !== agentId) throw new Error(sourceText("error.backend.threadNotFound"));
    if (task.closedAt !== null) throw new Error(sourceText("error.backend.threadArchived"));
    this.#conversation.registerTaskThread(agentId, task.threadId);
    return task;
  }

  recent(agentId: string, after: string | null, limit: number, last?: ThreadListPosition | null): AgentThreadRecord[] {
    return this.#store.recent(agentId, after, limit, last);
  }

  has(agentId: string, taskId: string): boolean {
    return this.#store.task(taskId)?.agentId === agentId;
  }

  require(agentId: string, taskId: string): AgentThreadRecord {
    const task = this.#store.task(taskId);
    if (!task || task.agentId !== agentId) throw new Error(sourceText("error.backend.threadNotFound"));
    return task;
  }

  requireClosable(agentId: string, taskId: string) {
    const task = this.require(agentId, taskId);
    if (this.#hooks.sideSessionActive?.(taskId)) throw new Error(sourceText("status.agent.meetThreadLive"));
    return task;
  }

  create(agentId: string, text: string, origin: AgentThreadOrigin): AgentThreadRecord {
    const title = taskTitle(text);
    if (!title) throw new Error(sourceText("error.backend.threadTitleRequired"));
    if (origin === "user") this.#archiveOldestToFreeAPlace(agentId);
    this.#requireRoom(agentId);
    const task = this.#store.create({ agentId, origin, title, titleSource: origin === "agent" ? "agent" : "auto" });
    this.#conversation.registerTaskThread(agentId, task.threadId);
    return task;
  }

  createArchivedMeeting(agentId: string, title: string) {
    const task = this.#store.create({ agentId, title, origin: "agent", titleSource: "agent", archived: true });
    this.#conversation.registerTaskThread(agentId, task.threadId);
    this.changed(agentId);
    return task;
  }

  routineThread(agentId: string, routineId: string, routineName: string): AgentThreadRecord | null {
    const existing = this.#store.threadForRoutine(agentId, routineId);
    const title = taskTitle(routineName);
    if (!existing && !title) return null;
    if (
      existing?.closedAt !== null &&
      this.#store.openTaskIds(agentId, "routine").length >= INPUT_LIMITS.agentRoutines - 1
    ) {
      const open = this.#store.list(agentId).filter((task) => task.closedAt === null && task.routineId !== null);
      const active = this.#hooks.activeRoutineIds(agentId);
      const archived = this.#archivedToKeepAFreePlace(
        open,
        (task) => task.routineId !== null && !active.has(task.routineId) && this.#unopenedRoutine(task),
        INPUT_LIMITS.agentRoutines,
      );
      if (open.length - archived.length >= INPUT_LIMITS.agentRoutines) return null;
      for (const task of archived) this.#closeQuietly(task);
      if (archived.length) this.#hooks.fork(this.#hooks.archived(agentId, archived));
    }
    if (existing) {
      this.#pendingRoutineArchives.delete(existing.taskId);
      const opened = this.#openWithRoom(agentId, existing);
      return opened ? this.#followRoutineName(opened, title) : null;
    }
    const task = this.#store.create({ agentId, origin: "agent", title, titleSource: "agent", routineId });
    this.#conversation.registerTaskThread(agentId, task.threadId);
    this.changed(agentId);
    return task;
  }

  #unopenedRoutine(task: AgentThreadRecord): boolean {
    return (
      task.routineId !== null &&
      task.titleSource !== "user" &&
      this.#store.hiddenUntilOpened(task.threadId) &&
      !this.#store.wasOpened(task.threadId)
    );
  }

  archiveFinishedRoutine(agentId: string, taskId: string): void {
    this.#pendingRoutineArchives.delete(taskId);
    const task = this.#store.task(taskId);
    if (!task || task.agentId !== agentId || task.closedAt !== null || !this.#unopenedRoutine(task)) return;
    if (this.#store.threadIdsWithUserMessages([task.threadId]).has(task.threadId)) return;
    if (!this.#finished(task) || this.#mailbox.openRequestsHeldByTask(agentId, taskId).length) {
      this.#pendingRoutineArchives.set(taskId, {
        agentId,
        threadId: task.threadId,
        background: this.#hooks.backgroundWork(agentId, task.threadId),
      });
      return;
    }
    this.close(task);
    this.#hooks.fork(this.#hooks.archived(agentId, [task]));
  }

  workflowThreadOf(agentId: string, workflowId: string): AgentThreadRecord | null {
    return this.#store.threadForWorkflow(agentId, workflowId);
  }

  readonly workflowThread = Effect.fn("AgentTasks.workflowThread")(function* (
    this: AgentTasks,
    agentId: string,
    workflowId: string,
    workflowTitle: string,
  ): Effect.fn.Return<AgentThreadRecord, AgentThreadLimitError> {
    const title = taskTitle(workflowTitle) || workflowId;
    const existing = this.#store.threadForWorkflow(agentId, workflowId);
    if (existing && existing.closedAt === null) {
      this.#conversation.registerTaskThread(agentId, existing.threadId);
      return this.#followRoutineName(existing, title);
    }
    const archived = this.#idleWorkflowThreadsToFreeAPlace(agentId);
    if (this.#store.openTaskIds(agentId, "ordinary").length - archived.length >= INPUT_LIMITS.agentTasks)
      return yield* Effect.fail(new AgentThreadLimitError());
    for (const task of archived) this.#closeQuietly(task);
    if (archived.length > 0) yield* this.#hooks.archived(agentId, archived);
    const current = this.#store.threadForWorkflow(agentId, workflowId);
    if (current) {
      if (current.closedAt === null) this.#conversation.registerTaskThread(agentId, current.threadId);
      else this.reopen(current);
      return this.#followRoutineName(this.#store.task(current.taskId) ?? current, title);
    }
    const task = this.#store.create({ agentId, origin: "user", title, titleSource: "agent", workflowId });
    this.#conversation.registerTaskThread(agentId, task.threadId);
    this.changed(agentId);
    return task;
  });

  #idleWorkflowThreadsToFreeAPlace(agentId: string): AgentThreadRecord[] {
    const open = this.#store.openTaskIds(agentId, "ordinary").flatMap((taskId) => this.#store.task(taskId) ?? []);
    const placesToFree = open.length + 1 - INPUT_LIMITS.agentTasks;
    if (placesToFree <= 0) return [];
    return open
      .filter(
        (task) =>
          task.workflowId !== null &&
          this.#finished(task) &&
          this.#mailbox.openRequestsHeldByTask(task.agentId, task.taskId).length === 0,
      )
      .sort((left, right) => left.updatedAt.localeCompare(right.updatedAt))
      .slice(0, placesToFree);
  }

  startedThread(agentId: string, taskId: string): boolean {
    const task = this.#store.task(taskId);
    return task?.agentId === agentId && isStartedTask(task) && task.closedAt === null;
  }

  isSideThread(agentId: string, taskId: string): boolean {
    const task = this.#store.task(taskId);
    return task?.agentId === agentId && task.origin === "user" && task.routineId === null;
  }

  waitThread(agentId: string, taskId: string): AgentThreadRecord | null {
    const task = this.#store.task(taskId);
    if (!task || !this.isSideThread(agentId, taskId)) return null;
    return this.#openWithRoom(agentId, task);
  }

  #openWithRoom(agentId: string, task: AgentThreadRecord): AgentThreadRecord | null {
    if (task.closedAt === null) {
      this.#conversation.registerTaskThread(agentId, task.threadId);
      return task;
    }
    if (this.#atThreadLimit(agentId, task.routineId)) return null;
    this.reopen(task);
    return this.#store.task(task.taskId);
  }

  #followRoutineName(thread: AgentThreadRecord, title: string | null): AgentThreadRecord {
    if (!title || thread.title === title || thread.titleSource === "user") return thread;
    this.#store.retitle(thread.threadId, title);
    this.changed(thread.agentId);
    return this.#store.task(thread.taskId) ?? thread;
  }

  taskReport(taskId: string): TaskReportState | null {
    const task = this.#store.task(taskId);
    if (!task || !isStartedTask(task)) return null;
    const stillRunning = this.#store
      .openTaskIds(task.agentId)
      .flatMap((otherId) => this.#store.task(otherId) ?? [])
      .filter((other) => other.taskId !== task.taskId && isStartedTask(other) && !this.#finished(other))
      .slice(0, TASK_REPORT_RUNNING_LIMIT)
      .map((other) => ({ taskId: other.taskId, title: other.title }));
    const outcome = task.outcome === "interrupted" && this.#userStops.has(task.taskId) ? "stopped" : task.outcome;
    return { taskId: task.taskId, title: task.title, outcome, closed: task.closedAt !== null, stillRunning };
  }

  openThreads(agentId: string): OpenThreadNote[] {
    return this.#store
      .openTaskIds(agentId)
      .flatMap((taskId) => this.#store.task(taskId) ?? [])
      .filter(isStartedTask)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
      .slice(0, OPEN_THREADS_IN_TURN_NOTE)
      .map((task) => ({ taskId: task.taskId, title: task.title, state: this.#openThreadState(task) }));
  }

  #openThreadState(task: AgentThreadRecord): OpenThreadNote["state"] {
    if (!this.#finished(task)) return "working";
    if (task.outcome === null) return "idle";
    return OPEN_THREAD_STATE[task.outcome];
  }

  isRoutineThread(taskId: string): boolean {
    return (this.#store.task(taskId)?.routineId ?? null) !== null;
  }

  threadOfRoutine(agentId: string, routineId: string): AgentThreadRecord | null {
    return this.#store.threadForRoutine(agentId, routineId);
  }

  branch(input: BranchAgentTaskInput): Effect.Effect<AgentThreadRecord, AgentTaskBranchFailed> {
    return this.#branches.withPermit(this.#branch(input));
  }

  readonly #branch = Effect.fn("AgentTasks.branch")(function* (
    this: AgentTasks,
    input: BranchAgentTaskInput,
  ): Effect.fn.Return<AgentThreadRecord, AgentTaskBranchFailed> {
    const earlier = this.#store.branchFor(input.agentId, input.requestId);
    if (earlier) {
      this.#conversation.registerTaskThread(earlier.agentId, earlier.threadId);
      return earlier;
    }
    const source = yield* branchStep("source-not-found", () => this.#branchSource(input));
    yield* branchStep("source-busy", () => {
      if (source.running) throw new Error(sourceText("error.backend.branchSourceBusy"));
    });
    const messages = yield* branchStep("message-not-found", () => {
      const rows = this.#store.branchSource(source.threadId, input.messageId);
      if (!rows) throw new Error(sourceText("error.backend.branchMessageNotFound"));
      return rows;
    });
    yield* branchStep("thread-limit", () => {
      this.#archiveOldestToFreeAPlace(input.agentId, source.threadId);
      this.#requireRoom(input.agentId);
    });
    const title =
      source.title === null
        ? taskTitle(messages.findLast((message) => message.author === "user")?.text ?? "") ||
          sourceText("status.agent.branchTitle")
        : branchTitle(source.title, this.#store.titles(input.agentId));
    const threadId = `openbot-thread-${randomUUID()}`;
    const staged: string[] = [];
    const record = yield* Effect.gen({ self: this }, function* () {
      const files = new Map<string, AttachmentSummary>();
      for (const attachment of branchFiles(messages)) {
        if (files.has(attachment.id)) continue;
        const file = yield* this.#mailbox.resolveAttachment(attachment.id);
        if (!file) continue;
        const copy = yield* this.#mailbox.stageGeneratedCopy({
          sourcePath: file.path,
          name: file.name,
          mimeType: file.mimeType,
          ownerAgentId: input.agentId,
          ownerThreadId: threadId,
        });
        staged.push(copy.id);
        files.set(attachment.id, copy);
      }
      return yield* branchStep("storage", () =>
        this.#mailbox.persistGeneratedAttachmentsWith(staged, "attachment.branch-copied", () =>
          this.#store.branch({
            agentId: input.agentId,
            requestId: input.requestId,
            threadId,
            title,
            sourceThreadId: source.threadId,
            sourceMessageId: input.messageId,
            messages: copyBranchMessages(messages, files),
          }),
        ),
      );
    }).pipe(
      Effect.mapError((failure) =>
        failure instanceof AgentTaskBranchFailed
          ? failure
          : new AgentTaskBranchFailed({ reason: "storage", cause: failure.cause }),
      ),
      Effect.onError(() => this.#mailbox.discardStagedGeneratedAttachments(staged).pipe(Effect.ignore)),
    );
    this.#conversation.registerTaskThread(record.agentId, record.threadId);
    return record;
  });

  #branchSource(input: BranchAgentTaskInput): { threadId: string; title: string | null; running: boolean } {
    if (input.taskId === null) {
      const threadId = this.#hooks.agent(input.agentId)?.threadId;
      if (!threadId) throw new Error(sourceText("error.backend.threadNotFound"));
      const chat = this.#conversation.loadedSnapshot(input.agentId);
      return {
        threadId,
        title: null,
        running: chat?.threadId === threadId && chat.activeTurnId !== null,
      };
    }
    const task = this.require(input.agentId, input.taskId);
    return {
      threadId: task.threadId,
      title: task.branch && task.titleSource === "auto" ? task.title.replace(/ #\d+$/, "") : task.title,
      running:
        Boolean(this.#conversation.loadedExecutionSnapshot(task.threadId)?.activeTurnId) ||
        this.#mailbox.laneActive(task.agentId, task.taskId),
    };
  }

  #atThreadLimit(agentId: string, routineId: string | null): boolean {
    return routineId === null
      ? this.#store.openTaskIds(agentId, "ordinary").length >= INPUT_LIMITS.agentTasks
      : this.#store.openTaskIds(agentId, "routine").length >= INPUT_LIMITS.agentRoutines;
  }

  archiveIdleThreads(agentIds: readonly string[], now: number = Date.now()): void {
    const lastActivityBefore = now - IDLE_THREAD_ARCHIVE_MS;
    for (const agentId of agentIds)
      this.#archiveIdle(
        agentId,
        this.#idleOrdinaryThreads(agentId).filter((task) => Date.parse(task.updatedAt) < lastActivityBefore),
      );
  }

  #archiveOldestToFreeAPlace(agentId: string, keptThreadId: string | null = null): void {
    const placesToFree = this.#store.openTaskIds(agentId, "ordinary").length + 1 - INPUT_LIMITS.agentTasks;
    if (placesToFree <= 0) return;
    const idle = this.#idleOrdinaryThreads(agentId).filter((task) => task.threadId !== keptThreadId);
    this.#archiveIdle(agentId, idle.slice(0, placesToFree));
  }

  #idleOrdinaryThreads(agentId: string): AgentThreadRecord[] {
    return this.#store
      .openTaskIds(agentId, "ordinary")
      .flatMap((taskId) => this.#store.task(taskId) ?? [])
      .filter(
        (task) =>
          !this.#hooks.sideSessionActive?.(task.taskId) &&
          this.#finished(task) &&
          !this.#hooks.backgroundWork(task.agentId, task.threadId) &&
          !this.#mailbox.taskAwaitsTeammate(task.agentId, task.taskId) &&
          this.#mailbox.openRequestsHeldByTask(task.agentId, task.taskId).length === 0 &&
          !this.#hooks.waitsForUser(task.agentId, task.threadId),
      )
      .sort((left, right) => left.updatedAt.localeCompare(right.updatedAt));
  }

  #archiveIdle(agentId: string, tasks: readonly AgentThreadRecord[]): void {
    if (tasks.length === 0) return;
    for (const task of tasks) this.#closeQuietly(task);
    this.#hooks.fork(this.#hooks.archived(agentId, tasks));
    this.changed(agentId);
  }

  #requireRoom(agentId: string, routineId: string | null = null): void {
    if (this.#atThreadLimit(agentId, routineId))
      throw new AgentThreadLimitError(routineId === null ? INPUT_LIMITS.agentTasks : INPUT_LIMITS.agentRoutines);
  }

  discard(task: AgentThreadRecord): void {
    this.#naming.delete(task.taskId);
    this.#conversation.forgetExecutionThread(task.threadId);
    this.#store.delete(task.taskId);
  }

  rename(task: AgentThreadRecord, title: string): void {
    const trimmed = title.trim();
    if (!trimmed || trimmed.length > INPUT_LIMITS.agentTaskTitle)
      throw new Error(sourceText("error.backend.threadTitleRequired"));
    this.#naming.delete(task.taskId);
    this.#store.rename(task.threadId, trimmed);
    this.changed(task.agentId);
  }

  startNaming(task: AgentThreadRecord, text: string): string | null {
    if (task.origin !== "user" || task.titleSource !== "auto" || task.branch || task.routineId !== null) return null;
    const request = expandAttachmentReferences(text).trim();
    if (!request) return null;
    this.#naming.add(task.taskId);
    return request;
  }

  isNaming(taskId: string): boolean {
    return this.#naming.has(taskId);
  }

  finishNaming(taskId: string, title: string | null): void {
    const pending = this.#naming.delete(taskId);
    const task = this.#store.task(taskId);
    if (!task) return;
    if (title && task.titleSource === "auto") this.#store.nameAutomatically(task.threadId, title);
    if (pending || title) this.changed(task.agentId);
  }

  delete(task: AgentThreadRecord): void {
    this.#archiveWhenIdle.delete(task.taskId);
    this.#pendingRoutineArchives.delete(task.taskId);
    this.#naming.delete(task.taskId);
    this.#progress.delete(task.taskId);
    this.#stoppedTurns.delete(task.taskId);
    this.#userStops.delete(task.taskId);
    this.#turnEndWaiters.delete(task.taskId);
    this.#store.delete(task.taskId);
    this.changed(task.agentId);
  }

  publicTask(task: AgentThreadRecord): AgentTask {
    return this.#publicTask(task, task.closedAt === null ? this.#mailbox.taskWork(task.agentId) : new Map());
  }

  close(task: AgentThreadRecord): void {
    this.#closeQuietly(task);
    this.changed(task.agentId);
  }

  archiveStartedWhenIdle(agentId: string, taskId: string): void {
    const task = this.#startedBy(agentId, taskId);
    if (!task || task.closedAt !== null || task.workflowId !== null) return;
    if (this.#finished(task)) this.#archiveStarted(task);
    else {
      this.#store.deferArchive(task.threadId);
      this.#archiveWhenIdle.set(taskId, agentId);
    }
    this.changed(agentId);
  }

  recoverPendingArchives(): void {
    for (const task of this.#store.pendingArchives()) {
      this.#archiveWhenIdle.set(task.taskId, task.agentId);
    }
    for (const agentId of new Set(this.#archiveWhenIdle.values())) this.changed(agentId);
  }

  #archiveStarted(task: AgentThreadRecord) {
    this.#closeQuietly(task);
    this.#hooks.fork(this.#hooks.archived(task.agentId, [task]).pipe(Effect.andThen(this.releaseHeldRequests(task))));
  }

  #closeQuietly(task: AgentThreadRecord): void {
    this.#pendingRoutineArchives.delete(task.taskId);
    if (this.#archiveWhenIdle.has(task.taskId)) this.#store.finishDeferredArchive(task);
    else this.#store.close(task.taskId);
    this.#archiveWhenIdle.delete(task.taskId);
    this.#progress.delete(task.taskId);
    this.#stoppedTurns.delete(task.taskId);
    this.#userStops.delete(task.taskId);
  }

  restore(task: AgentThreadRecord): void {
    if (task.closedAt !== null && task.routineId === null) this.#archiveOldestToFreeAPlace(task.agentId);
    this.reopen(task);
  }

  reopen(task: AgentThreadRecord): void {
    if (task.closedAt !== null) this.#requireRoom(task.agentId, task.routineId);
    this.#store.reopen(task.taskId);
    this.#conversation.registerTaskThread(task.agentId, task.threadId);
    this.changed(task.agentId);
  }

  turnEnd(taskId: string): Effect.Effect<void> {
    const ended = Deferred.makeUnsafe<void>();
    const waiters = this.#turnEndWaiters.get(taskId) ?? new Set<Deferred.Deferred<void>>();
    this.#turnEndWaiters.set(taskId, waiters.add(ended));
    return Deferred.await(ended).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          waiters.delete(ended);
          if (waiters.size === 0 && this.#turnEndWaiters.get(taskId) === waiters) this.#turnEndWaiters.delete(taskId);
        }),
      ),
    );
  }

  markStopped(taskId: string, turnId: string, byUser: boolean): void {
    this.#stoppedTurns.set(taskId, turnId);
    if (byUser) this.#userStops.set(taskId, turnId);
    else this.#userStops.delete(taskId);
  }

  stoppedTurn(taskId: string): string | null {
    return this.#stoppedTurns.get(taskId) ?? null;
  }

  executionThreads(): Array<{ id: string; threadId: string }> {
    return this.#store.executionThreads();
  }

  openExecutionThreads(): Array<{ id: string; threadId: string }> {
    return this.#store.openExecutionThreads();
  }

  threadForDelivery(deliveryId: string): string | null {
    const taskId = this.#mailbox.taskIdForDelivery(deliveryId);
    return taskId ? (this.#store.task(taskId)?.threadId ?? null) : null;
  }

  deliveryTaskGone(deliveryId: string): boolean {
    const taskId = this.#mailbox.taskIdForDelivery(deliveryId);
    return taskId !== null && this.#store.task(taskId) === null;
  }

  readonly endWorkOfGoneTasks = Effect.fn("AgentTasks.endWorkOfGoneTasks")(function* (this: AgentTasks) {
    const agentIds = new Set<string>();
    for (const work of this.#mailbox.unfinishedTaskDeliveries()) {
      if (this.#store.task(work.taskId)) continue;
      if (work.queued) yield* storedSync(() => this.#mailbox.cancelNow(work.agentId, work.deliveryId));
      else
        yield* this.#mailbox.markTerminal(work.deliveryId, "interrupted", sourceText("error.backend.threadNotFound"));
      agentIds.add(work.agentId);
    }
    return [...agentIds];
  });

  isPersonThread(agentId: string, threadId: string): boolean {
    const thread = this.#store.taskForThread(threadId);
    return thread?.agentId === agentId && thread.origin === "user" && thread.routineId === null;
  }

  isStartedTaskThread(agentId: string, threadId: string): boolean {
    const task = this.#store.taskForThread(threadId);
    return Boolean(task && task.agentId === agentId && isStartedTask(task));
  }

  isBranchThread(threadId: string): boolean {
    return Boolean(this.#store.taskForThread(threadId)?.branch);
  }

  isRoutineThreadId(threadId: string): boolean {
    return (this.#store.taskForThread(threadId)?.routineId ?? null) !== null;
  }

  taskForThread(threadId: string): string | null {
    return this.#store.taskForThread(threadId)?.taskId ?? null;
  }

  threadIdsForAgent(agentId: string): string[] {
    return this.#store.threadIdsForAgent(agentId);
  }

  deleteForAgent(agentId: string): void {
    this.#cancelProgressPublish(agentId);
    for (const taskId of this.#store.taskIdsForAgent(agentId)) {
      this.#archiveWhenIdle.delete(taskId);
      this.#pendingRoutineArchives.delete(taskId);
      this.#progress.delete(taskId);
      this.#stoppedTurns.delete(taskId);
      this.#userStops.delete(taskId);
    }
    this.#store.deleteForAgent(agentId);
  }

  readonly handleTool = Effect.fn("AgentTasks.handleTool")(function* (
    this: AgentTasks,
    params: DynamicToolCallParams,
    caller: AgentTaskCaller,
  ): Effect.fn.Return<OpenBotToolResponse | null> {
    if (!TASK_TOOLS.has(params.tool)) return null;
    if (params.tool === MESSAGE_TASK_TOOL) {
      const parsed = messageTaskToolSchema.safeParse(params.arguments);
      if (!parsed.success) return openBotToolFailure(sourceText("error.backend.taskControlInvalid"));
      if (caller.inExecutionThread) return openBotToolFailure(sourceText("error.backend.taskOwnChatOnly"));
      return yield* this.#starts.withPermit(this.#message(params, caller, parsed.data));
    }
    if (params.tool === CLOSE_TASK_TOOL) {
      const parsed = closeTaskToolSchema.safeParse(params.arguments);
      if (!parsed.success) return openBotToolFailure(sourceText("error.backend.taskControlInvalid"));
      if (caller.inExecutionThread) return openBotToolFailure(sourceText("error.backend.taskOwnChatOnly"));
      return yield* this.#close(caller, parsed.data.taskId);
    }
    const parsed = startTaskToolSchema.safeParse(params.arguments);
    if (!parsed.success) return openBotToolFailure(sourceText("error.backend.taskToolInvalid"));
    if (caller.inExecutionThread) return openBotToolFailure(sourceText("error.backend.taskOwnChatOnly"));
    return yield* this.#starts.withPermit(this.#start(params, caller, parsed.data));
  });

  #startedBy(agentId: string, taskId: string): AgentThreadRecord | null {
    const task = this.#store.task(taskId);
    return task && isStartedTask(task) && task.agentId === agentId ? task : null;
  }

  readonly #message = Effect.fn("AgentTasks.message")(function* (
    this: AgentTasks,
    params: DynamicToolCallParams,
    caller: AgentTaskCaller,
    input: z.infer<typeof messageTaskToolSchema>,
  ): Effect.fn.Return<OpenBotToolResponse> {
    const task = this.#startedBy(caller.agentId, input.taskId);
    if (!task) return openBotToolFailure(sourceText("error.backend.taskNotFound"));
    const idempotencyKey = `message-task:${createHash("sha256")
      .update(JSON.stringify([caller.agentId, params.turnId, params.callId]))
      .digest("hex")}`;
    if (this.#mailbox.deliveryForKey(idempotencyKey)) return messagedTaskResult(task, false);
    const running = task.closedAt === null && !this.#finished(task);
    if (!running && this.#unfinishedTasks(caller.agentId) >= AGENT_STARTED_UNFINISHED_TASKS)
      return openBotToolFailure(
        sourceText("error.backend.taskUnfinishedLimit", { count: AGENT_STARTED_UNFINISHED_TASKS }),
      );
    if (task.closedAt !== null) {
      if (this.#atThreadLimit(caller.agentId, null))
        return openBotToolFailure(
          sourceText("error.backend.threadOpenLimitReached", { count: INPUT_LIMITS.agentTasks }),
        );
      this.reopen(task);
    }
    const queued = yield* this.#mailbox
      .enqueue({
        sender: { kind: "agent", agentId: caller.agentId },
        requesterIds: caller.requesterIds,
        taskId: task.taskId,
        recipientAgentIds: [caller.agentId],
        text: input.text,
        replyToMessageId: null,
        idempotencyKey,
      })
      .pipe(
        Effect.map((receipt) => receipt.deliveries[0]?.id ?? null),
        Effect.catch((failure) =>
          Effect.sync(() => {
            logger.warn("Could not queue a message for a task.", { agentId: caller.agentId, error: failure.cause });
            return false as const;
          }),
        ),
      );
    if (queued === false) return openBotToolFailure(sourceText("error.backend.taskMessageFailed"));
    this.#briefedIn(task.taskId, params.turnId);
    this.changed(caller.agentId);
    if (queued) this.#hooks.messagedTask(caller.agentId, task.threadId, queued);
    this.#hooks.queued(caller.agentId);
    return messagedTaskResult(task, running);
  });

  readonly #close = Effect.fn("AgentTasks.close")(function* (
    this: AgentTasks,
    caller: AgentTaskCaller,
    taskId: string,
  ): Effect.fn.Return<OpenBotToolResponse> {
    const task = this.#startedBy(caller.agentId, taskId);
    if (!task) return openBotToolFailure(sourceText("error.backend.taskNotFound"));
    if (task.closedAt === null) {
      const closed = yield* this.#hooks.closeTask(caller.agentId, task.taskId).pipe(
        Effect.as(true),
        Effect.catch((failure) =>
          Effect.sync(() => {
            logger.warn("Could not close a task for its agent.", { agentId: caller.agentId, error: failure });
            return false;
          }),
        ),
      );
      if (!closed) return openBotToolFailure(sourceText("error.backend.taskStillRunning"));
    }
    return openBotToolResult({ taskId: task.taskId, title: task.title, state: "closed" });
  });

  readonly #start = Effect.fn("AgentTasks.start")(function* (
    this: AgentTasks,
    params: DynamicToolCallParams,
    caller: AgentTaskCaller,
    input: z.infer<typeof startTaskToolSchema>,
  ): Effect.fn.Return<OpenBotToolResponse> {
    const idempotencyKey = `start-task:${createHash("sha256")
      .update(JSON.stringify([caller.agentId, params.turnId, params.callId]))
      .digest("hex")}`;
    const started = this.#mailbox.deliveryForKey(idempotencyKey);
    const startedTaskId = started ? this.#mailbox.taskIdForDelivery(started.delivery.id) : null;
    const startedTask = startedTaskId ? this.#store.task(startedTaskId) : null;
    if (startedTask) return this.#startedResult(startedTask);
    const open = this.#store
      .openTaskIds(caller.agentId, "ordinary")
      .flatMap((taskId) => this.#store.task(taskId) ?? []);
    if (this.#unfinishedTasks(caller.agentId) >= AGENT_STARTED_UNFINISHED_TASKS)
      return openBotToolFailure(
        sourceText("error.backend.taskUnfinishedLimit", { count: AGENT_STARTED_UNFINISHED_TASKS }),
      );
    const archived = this.#archivedToKeepAFreePlace(open);
    if (open.length - archived.length >= INPUT_LIMITS.agentTasks)
      return openBotToolFailure(sourceText("error.backend.threadOpenLimitReached", { count: INPUT_LIMITS.agentTasks }));
    for (const task of archived) this.#closeQuietly(task);
    const task = this.create(caller.agentId, input.title, "agent");
    if (archived.length > 0) yield* this.#hooks.archived(caller.agentId, archived);
    const queued = yield* this.#mailbox
      .enqueue({
        sender: { kind: "agent", agentId: caller.agentId },
        requesterIds: caller.requesterIds,
        taskId: task.taskId,
        heldRequestIds: this.#mailbox.openTeammateRequestIds(caller.agentId, params.turnId),
        recipientAgentIds: [caller.agentId],
        text: input.brief,
        replyToMessageId: null,
        idempotencyKey,
      })
      .pipe(
        Effect.as(true),
        Effect.catch((failure) =>
          Effect.sync(() => {
            logger.warn("Could not queue the brief of a new task.", { agentId: caller.agentId, error: failure.cause });
            return false;
          }),
        ),
      );
    for (const archivedTask of archived) yield* this.releaseHeldRequests(archivedTask);
    if (!queued) {
      this.discard(task);
      if (archived.length > 0) this.changed(caller.agentId);
      return openBotToolFailure(sourceText("error.backend.taskStartFailed"));
    }
    this.#briefedIn(task.taskId, params.turnId);
    this.changed(caller.agentId);
    this.#hooks.queued(caller.agentId);
    return this.#startedResult(task);
  });

  #archivedToKeepAFreePlace(
    open: readonly AgentThreadRecord[],
    eligible: (task: AgentThreadRecord) => boolean = isStartedTask,
    limit: number = INPUT_LIMITS.agentTasks,
  ): AgentThreadRecord[] {
    const openAfterStartWithAFreePlace = limit - 1;
    const placesToFree = open.length + 1 - openAfterStartWithAFreePlace;
    if (placesToFree <= 0) return [];
    const idleStartedTasks = open.filter(
      (task) =>
        eligible(task) &&
        !this.#hooks.sideSessionActive?.(task.taskId) &&
        this.#finished(task) &&
        this.#mailbox.openRequestsHeldByTask(task.agentId, task.taskId).length === 0,
    );
    const userWrittenThreadIds = this.#store.threadIdsWithUserMessages(idleStartedTasks.map((task) => task.threadId));
    return idleStartedTasks
      .filter((task) => !userWrittenThreadIds.has(task.threadId))
      .sort((left, right) => left.updatedAt.localeCompare(right.updatedAt))
      .slice(0, placesToFree);
  }

  #startedResult(task: AgentThreadRecord): OpenBotToolResponse {
    const waiting = [
      ...new Set(
        this.#mailbox
          .openRequestsHeldByTask(task.agentId, task.taskId)
          .flatMap((requestId) => this.#mailbox.requestSenderAgentId(requestId) ?? []),
      ),
    ].map((agentId) => this.#hooks.agent(agentId)?.name ?? agentId);
    return startedTaskResult(task, waiting);
  }

  readonly releaseHeldRequests = Effect.fn("AgentTasks.releaseHeldRequests")(function* (
    this: AgentTasks,
    task: AgentThreadRecord,
  ): Effect.fn.Return<void> {
    const requestIds = this.#requestsLeft(task);
    if (requestIds.length === 0) return;
    const queued = yield* this.#mailbox
      .enqueue({
        sender: { kind: "agent", agentId: task.agentId },
        requesterIds: this.#mailbox.taskRequesterIds(task.taskId),
        senderTaskId: task.taskId,
        heldRequestIds: requestIds,
        recipientAgentIds: [task.agentId],
        text: task.title,
        replyToMessageId: null,
        expectsReply: false,
        idempotencyKey: `task-release:${createHash("sha256")
          .update(JSON.stringify([task.taskId, requestIds]))
          .digest("hex")}`,
      })
      .pipe(
        Effect.as(true),
        Effect.catch((failure) =>
          Effect.sync(() => {
            logger.warn("Could not queue the report of a closed task.", {
              agentId: task.agentId,
              error: failure.cause,
            });
            return false;
          }),
        ),
      );
    if (queued) this.#hooks.queued(task.agentId);
  });

  readonly releaseAfterLostWork = Effect.fn("AgentTasks.releaseAfterLostWork")(function* (
    this: AgentTasks,
    taskId: string,
  ): Effect.fn.Return<void> {
    const task = this.#store.task(taskId);
    if (
      !task ||
      task.closedAt !== null ||
      this.#mailbox.taskAwaitsTeammate(task.agentId, taskId) ||
      this.#requestsLeft(task).length === 0
    )
      return;
    this.#store.setOutcome(taskId, "interrupted");
    this.changed(task.agentId);
    yield* this.releaseHeldRequests(task);
  });

  #requestsLeft(task: AgentThreadRecord): string[] {
    return this.#mailbox.requestsLeftByTask(task.agentId, task.taskId).filter((requestId) => {
      const requesterId = this.#mailbox.requestSenderAgentId(requestId);
      return requesterId !== null && this.#hooks.agent(requesterId) !== undefined;
    });
  }

  changed(agentId: string): void {
    this.#cancelProgressPublish(agentId);
    this.#archiveFinished(agentId);
    this.#hooks.emit({ type: "agent-tasks-changed", snapshot: this.snapshot(agentId) });
  }

  #archiveFinished(agentId: string) {
    for (const [id, owner] of this.#archiveWhenIdle) {
      if (owner !== agentId) continue;
      const task = this.#startedBy(agentId, id);
      if (!task || task.closedAt !== null || task.workflowId !== null) {
        this.#archiveWhenIdle.delete(id);
        continue;
      }
      if (this.#finished(task)) this.#archiveStarted(task);
    }
  }

  requestsChanged(agentId: string): void {
    this.#cancelProgressPublish(agentId);
    const snapshot = this.snapshot(agentId);
    this.#hooks.emit({ type: "agent-thread-requests-changed", requests: agentThreadRequestsOf(snapshot) });
    this.#hooks.emit({ type: "agent-tasks-changed", snapshot });
  }

  #progressChanged(agentId: string): void {
    if (this.#progressPublish.has(agentId)) return;
    this.#progressPublish.set(
      agentId,
      setTimeout(() => {
        this.#progressPublish.delete(agentId);
        try {
          this.changed(agentId);
        } catch (error) {
          logger.warn("Could not send the task list with its progress.", { agentId, error });
        }
      }, PROGRESS_PUBLISH_MS),
    );
  }

  #cancelProgressPublish(agentId: string): void {
    const timer = this.#progressPublish.get(agentId);
    if (!timer) return;
    clearTimeout(timer);
    this.#progressPublish.delete(agentId);
  }

  dispose(): void {
    for (const timer of this.#progressPublish.values()) clearTimeout(timer);
    this.#progressPublish.clear();
    this.#pendingRoutineArchives.clear();
  }

  event(event: AgentEvent): boolean {
    switch (event.type) {
      case "conversation": {
        const task = this.#taskOf(event.snapshot.threadId);
        if (!task) return false;
        this.#hooks.emit({ type: "agent-task-conversation", taskId: task.taskId, snapshot: event.snapshot });
        return true;
      }
      case "conversation-delta": {
        const task = this.#taskOf(event.threadId);
        if (!task) return false;
        this.#hooks.emit({ ...event, type: "agent-task-conversation-delta", taskId: task.taskId });
        return true;
      }
      case "turn-progress": {
        const task = this.#taskOf(event.threadId);
        if (!task) return false;
        this.#progress.set(task.taskId, event.detail.slice(0, INPUT_LIMITS.agentTaskProgress));
        this.#progressChanged(task.agentId);
        return true;
      }
      case "turn-started": {
        const task = this.#taskOf(event.threadId);
        if (!task) return false;
        this.#progress.delete(task.taskId);
        if (this.#userStops.get(task.taskId) !== event.turnId) this.#userStops.delete(task.taskId);
        if (task.error !== null) this.#store.setError(task.taskId, null);
        this.#store.touch(task.taskId);
        this.changed(task.agentId);
        return true;
      }
      case "turn-completed": {
        const task = this.#taskOf(event.threadId);
        if (!task) return false;
        const announced = !event.quiet && !event.continues;
        const reports = announced && this.#reportsTurn(task, event);
        const direct = reports && this.#decideDirectReport(task, event);
        this.#progress.delete(task.taskId);
        this.#store.setOutcome(
          task.taskId,
          event.status === "completed" ? "completed" : event.status === "failed" ? "failed" : "interrupted",
        );
        this.changed(task.agentId);
        const waiters = this.#turnEndWaiters.get(task.taskId);
        this.#turnEndWaiters.delete(task.taskId);
        for (const ended of waiters ?? []) Deferred.doneUnsafe(ended, Effect.void);
        if (announced) {
          this.#hooks.emit({
            type: "thread-turn-completed",
            taskId: task.taskId,
            routine: task.routineId !== null,
            turn: event,
          });
          if (reports) this.#hooks.fork(this.#reportOnce(task, event, direct));
        }
        if (this.#pendingRoutineArchives.has(task.taskId)) this.archiveFinishedRoutine(task.agentId, task.taskId);
        return true;
      }
      case "runtime-snapshot":
      case "queue-changed":
        if (this.#pendingRoutineArchives.size > 0) {
          for (const [taskId, { agentId, threadId, background }] of [...this.#pendingRoutineArchives]) {
            if (event.type === "runtime-snapshot" ? !background : agentId !== event.snapshot.agentId) continue;
            if (!this.#hooks.backgroundWork(agentId, threadId)) this.archiveFinishedRoutine(agentId, taskId);
          }
        }
        if (event.type === "runtime-snapshot") return false;
        if (this.#store.openTaskIds(event.snapshot.agentId).length > 0) this.changed(event.snapshot.agentId);
        return false;
      default:
        return false;
    }
  }

  #reportsTurn(task: AgentThreadRecord, event: AgentTurnCompletedEvent): boolean {
    if (!isStartedTask(task) || task.closedAt !== null) return false;
    if (event.origin === "user" && this.#mailbox.openRequestsHeldByTask(task.agentId, task.taskId).length === 0)
      return false;
    if (this.#mailbox.taskAwaitsAgent(task.agentId, task.taskId)) return false;
    const stopped = this.#stoppedTurns.get(task.taskId) === event.turnId;
    return !stopped || this.#userStops.get(task.taskId) === event.turnId;
  }

  #reportOnce(task: AgentThreadRecord, event: AgentTurnCompletedEvent, direct: boolean): Effect.Effect<void> {
    this.#pendingReports.set(task.taskId, (this.#pendingReports.get(task.taskId) ?? 0) + 1);
    return this.#report(task, event, direct).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          const left = (this.#pendingReports.get(task.taskId) ?? 1) - 1;
          if (left > 0) this.#pendingReports.set(task.taskId, left);
          else this.#pendingReports.delete(task.taskId);
        }),
      ),
    );
  }

  readonly #report = Effect.fn("AgentTasks.report")(function* (
    this: AgentTasks,
    ended: AgentThreadRecord,
    event: AgentTurnCompletedEvent,
    direct: boolean,
  ): Effect.fn.Return<void> {
    const task = this.#store.task(ended.taskId) ?? ended;
    if (event.status === "completed")
      yield* this.#showTaskPages(task, event.turnId).pipe(
        Effect.catchCause((cause) =>
          Effect.sync(() =>
            logger.warn("Could not show task pages in the main chat.", { agentId: task.agentId, cause }),
          ),
        ),
      );
    const answer = this.#hooks.turnAnswer(task.agentId, task.threadId, event.turnId)?.trim() ?? "";
    const shownId = shownReportId(task.taskId, event.turnId);
    const mainThreadId = this.#hooks.agent(task.agentId)?.threadId ?? null;
    if (direct && mainThreadId !== null) {
      const createdAt = this.#showReport(task, mainThreadId, event.turnId, shownId, answer);
      if (createdAt !== null)
        yield* this.#hooks.reportShown({
          agentId: task.agentId,
          threadId: mainThreadId,
          turnId: event.turnId,
          messageId: shownId,
          text: answer,
          createdAt,
        });
      return;
    }
    const text = taskReportText(task, event.status, answer);
    const queued = yield* this.#mailbox
      .enqueue({
        sender: { kind: "agent", agentId: task.agentId },
        requesterIds: this.#mailbox.taskRequesterIds(task.taskId),
        senderTaskId: task.taskId,
        heldRequestIds: this.#mailbox.openRequestsHeldByTask(task.agentId, task.taskId),
        recipientAgentIds: [task.agentId],
        text,
        replyToMessageId: null,
        expectsReply: false,
        idempotencyKey: `task-report:${event.turnId}`,
      })
      .pipe(
        Effect.as(true),
        Effect.catch((failure) =>
          Effect.sync(() => {
            logger.warn("Could not queue a task report.", { agentId: task.agentId, error: failure.cause });
            return false;
          }),
        ),
      );
    if (queued) this.#hooks.queued(task.agentId);
  });

  #decideDirectReport(task: AgentThreadRecord, event: AgentTurnCompletedEvent): boolean {
    if (event.status !== "completed" || !this.#hooks.agent(task.agentId)?.threadId) return false;
    const answer = this.#hooks.turnAnswer(task.agentId, task.threadId, event.turnId)?.trim() ?? "";
    const shownId = shownReportId(task.taskId, event.turnId);
    if (!this.#showsReportDirectly(task, answer, shownId)) return false;
    this.#directReports.add(shownId);
    const oldest = this.#directReports.values().next().value;
    if (this.#directReports.size > DIRECT_REPORTS_KEPT && oldest !== undefined) this.#directReports.delete(oldest);
    return true;
  }

  reportShownInMainChat(taskId: string, turnId: string): boolean {
    return this.#directReports.has(shownReportId(taskId, turnId));
  }

  #showsReportDirectly(task: AgentThreadRecord, answer: string, shownId: string): boolean {
    return (
      shownId.length <= INPUT_LIMITS.identifier &&
      answer.length > 0 &&
      answer.length <= TASK_REPORT_ANSWER_LIMIT &&
      this.#mailbox.openRequestsHeldByTask(task.agentId, task.taskId).length === 0 &&
      !this.#briefedWithOtherTasks(task.taskId)
    );
  }

  #briefedIn(taskId: string, turnId: string): void {
    this.#briefTurns.delete(taskId);
    this.#briefTurns.set(taskId, turnId);
    const oldest = this.#briefTurns.keys().next().value;
    if (this.#briefTurns.size > BRIEF_TURNS_KEPT && oldest !== undefined) this.#briefTurns.delete(oldest);
  }

  #briefedWithOtherTasks(taskId: string): boolean {
    const turnId = this.#briefTurns.get(taskId);
    if (turnId === undefined) return false;
    for (const [otherId, otherTurnId] of this.#briefTurns)
      if (otherId !== taskId && otherTurnId === turnId) return true;
    return false;
  }

  #showReport(task: AgentThreadRecord, threadId: string, turnId: string, id: string, text: string): string | null {
    const chat = this.#conversation.ensureSnapshot(task.agentId, threadId);
    if (chat.messages.some((message) => message.id === id)) return null;
    const createdAt = new Date().toISOString();
    chat.messages.push({ id, author: "assistant", source: "assistant", text, createdAt, status: "completed" });
    this.#conversation.emitConversation(chat, "conversation.task-report-shown", { taskId: task.taskId, turnId });
    return createdAt;
  }

  shownReports(
    agentId: string,
    messages: readonly ConversationMessage[],
    batchIds: ReadonlySet<string>,
  ): ShownReport[] {
    const reports: ShownReport[] = [];
    for (let index = messages.length - 1; index >= 0 && reports.length < SHOWN_REPORTS_IN_TURN_NOTE; index -= 1) {
      const message = messages[index];
      if (!message || batchIds.has(message.id)) continue;
      if (message.delivery && message.delivery.status !== "queued" && message.delivery.status !== "cancelled") break;
      const taskId = shownReportTaskId(message.id);
      const task = taskId === null ? null : this.#store.task(taskId);
      if (!task || task.agentId !== agentId || this.#notedReports.has(message.id)) continue;
      reports.unshift({ id: message.id, taskId: task.taskId, title: task.title, text: message.text });
    }
    return reports;
  }

  reportsNoted(reports: readonly ShownReport[]): void {
    for (const report of reports) this.#notedReports.add(report.id);
    for (const id of this.#notedReports) {
      if (this.#notedReports.size <= NOTED_REPORTS_KEPT) break;
      this.#notedReports.delete(id);
    }
  }

  readonly #showTaskPages = Effect.fn("AgentTasks.showTaskPages")(function* (
    this: AgentTasks,
    task: AgentThreadRecord,
    turnId: string,
  ) {
    const threadId = this.#hooks.agent(task.agentId)?.threadId;
    if (!threadId) return;
    const shown = new Set(this.#conversation.ensureSnapshot(task.agentId, threadId).messages.map(({ id }) => id));
    const staged: string[] = [];
    yield* Effect.gen({ self: this }, function* () {
      const added: ConversationMessage[] = [];
      for (const page of runPages(this.#conversation.ensureSnapshot(task.agentId, task.threadId).messages)) {
        const visual = chatVisualReply(page);
        const id = visualReplyMessageId(threadId, task.threadId, page.id);
        if (!visual || shown.has(id)) continue;
        const file = yield* this.#mailbox.resolveAttachment(visual.attachment.id);
        if (!file) continue;
        const copy = yield* this.#mailbox.stageGeneratedCopy({
          sourcePath: file.path,
          name: file.name,
          mimeType: file.mimeType,
          ownerAgentId: task.agentId,
          ownerThreadId: threadId,
        });
        staged.push(copy.id);
        added.push({
          id,
          author: "assistant",
          source: "assistant",
          text: page.text,
          createdAt: new Date().toISOString(),
          status: "completed",
          itemType: page.itemType,
          attachments: [copy],
        });
      }
      if (added.length === 0) return;
      const chat = this.#conversation.ensureSnapshot(task.agentId, threadId);
      chat.messages.push(...added);
      sortConversationMessages(chat.messages);
      try {
        chat.revision = this.#mailbox.persistGeneratedAttachmentsWithConversation(
          chat,
          "attachment.task-pages-shown",
          { taskId: task.taskId, turnId },
          staged,
        ).revision;
      } catch (error) {
        for (const message of added) chat.messages.splice(chat.messages.indexOf(message), 1);
        throw error;
      }
      this.#conversation.publishConversation(chat);
    }).pipe(Effect.onError(() => this.#mailbox.discardStagedGeneratedAttachments(staged).pipe(Effect.ignore)));
  });

  #unfinishedTasks(agentId: string): number {
    return this.#store
      .openTaskIds(agentId)
      .flatMap((taskId) => this.#store.task(taskId) ?? [])
      .filter((task) => task.routineId === null && !this.#finished(task)).length;
  }

  #finished(task: AgentThreadRecord): boolean {
    return (
      !this.#hooks.sideProgress?.(task.taskId) &&
      !this.#conversation.loadedExecutionSnapshot(task.threadId)?.activeTurnId &&
      !this.#hooks.turnActive(task.agentId, task.threadId) &&
      !this.#mailbox.taskBusy(task.agentId, task.taskId) &&
      (task.routineId === null ||
        (!this.#hooks.backgroundWork(task.agentId, task.threadId) &&
          !this.#mailbox.taskAwaitsTeammate(task.agentId, task.taskId)))
    );
  }

  #taskOf(threadId: string | null): AgentThreadRecord | null {
    if (!threadId || !this.#conversation.isTaskThread(threadId)) return null;
    return this.#store.taskForThread(threadId);
  }

  #publicTask(
    task: AgentThreadRecord,
    work: ReadonlyMap<string, TaskWork>,
    awaited = this.#mailbox.awaitedThreadRequests(),
  ): AgentTask {
    const snapshot = this.#conversation.loadedExecutionSnapshot(task.threadId);
    const taskWork = task.closedAt === null ? work.get(task.taskId) : undefined;
    const activeTurnId = task.closedAt === null ? (snapshot?.activeTurnId ?? null) : null;
    const queuedMessages = (taskWork?.queuedMessages ?? []).map((message) => ({
      deliveryId: message.deliveryId,
      text: expandAttachmentReferences(message.text).slice(0, AGENT_TASK_QUEUED_PREVIEW),
      createdAt: message.createdAt,
    }));
    const sideProgress = task.closedAt === null ? this.#hooks.sideProgress?.(task.taskId) : undefined;
    const running = activeTurnId !== null || taskWork?.active === true || !!sideProgress;
    const state =
      task.closedAt !== null ? "closed" : running ? "running" : queuedMessages.length > 0 ? "queued" : "idle";
    const hold = state === "queued" ? publicHold(this.#hooks.hold(task.agentId, task.taskId)) : null;
    return {
      id: task.taskId,
      agentId: task.agentId,
      threadId: task.threadId,
      origin: task.origin,
      title: fitAgentTaskTitle(task.title),
      state,
      outcome: task.outcome,
      hold,
      activeTurnId,
      progress: activeTurnId ? (this.#progress.get(task.taskId) ?? null) : (sideProgress ?? null),
      error: task.outcome === "failed" ? task.error : null,
      queuedMessages,
      queue: taskWork?.queue ?? [],
      awaitedReplies: awaited.flatMap(({ taskId, messageId, recipientAgentId, status }) =>
        taskId === task.taskId && task.closedAt === null ? [{ messageId, recipientAgentId, status }] : [],
      ),
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      closedAt: task.closedAt,
      branch: this.#publicBranch(task),
      routineId: task.routineId,
      ...(this.#naming.has(task.taskId) && task.closedAt === null ? { naming: true } : {}),
      ...(task.closedAt === null && this.#hooks.sideSessionActive?.(task.taskId) ? { liveMeeting: true } : {}),
    };
  }

  #publicBranch(task: AgentThreadRecord): AgentTaskBranch | null {
    if (!task.branch) return null;
    const { sourceThreadId, sourceMessageId, throughMessageId } = task.branch;
    if (this.#hooks.agent(task.agentId)?.threadId === sourceThreadId)
      return { sourceTaskId: null, sourceTitle: null, sourceMessageId, throughMessageId };
    const source = this.#store.taskForThread(sourceThreadId);
    return {
      sourceTaskId: source?.taskId ?? sourceThreadId,
      sourceTitle: source ? fitAgentTaskTitle(source.title) : null,
      sourceMessageId,
      throughMessageId,
    };
  }
}

function runPages(messages: readonly ConversationMessage[]): ConversationMessage[] {
  const run = messages.slice(
    messages.findLastIndex((message) => message.author === "user" || message.author === "agent") + 1,
  );
  const newest = new Map(run.filter((message) => chatVisualReply(message)).map((page) => [page.text, page]));
  return [...newest.values()];
}

function branchFiles(messages: readonly ConversationMessage[]): AttachmentSummary[] {
  return messages.flatMap((message) => [
    ...(message.attachments ?? []),
    ...(message.voiceRecording ? [message.voiceRecording] : []),
  ]);
}

const BRANCH_NUMBER_ROOM = 6;

function branchTitle(sourceTitle: string, titles: readonly string[]): string {
  const room = INPUT_LIMITS.agentTaskTitle - BRANCH_NUMBER_ROOM;
  const root = sourceTitle.length > room ? `${sourceTitle.slice(0, room - 1)}…` : sourceTitle;
  const prefix = `${root} #`;
  let last = 1;
  for (const title of titles) {
    const number = title.startsWith(prefix) ? title.slice(prefix.length) : "";
    if (/^\d{1,4}$/.test(number)) last = Math.max(last, Number(number));
  }
  return `${prefix}${last + 1}`;
}

function startedTaskResult(task: AgentThreadRecord, waiting: readonly string[]): OpenBotToolResponse {
  const note =
    "The task runs in its own conversation beside this chat, and the user can follow it in its tab. When its turn ends, OpenBot shows its final answer to the user in your main chat. When you start more than one task in a turn, their answers come back to you as task reports instead. Start the other independent tasks now, do the quick parts yourself, tell the user in one sentence what runs, and end your turn. Do not wait for the task or read it to check progress.";
  return openBotToolResult({
    taskId: task.taskId,
    title: task.title,
    note:
      waiting.length === 0
        ? note
        : `${note} ${waiting.join(", ")} still wait for the result of their request: OpenBot sends them your answer to the task report as your reply. Do not send them a status or a result now.`,
  });
}

function messagedTaskResult(task: AgentThreadRecord, running: boolean): OpenBotToolResponse {
  return openBotToolResult({
    taskId: task.taskId,
    title: task.title,
    state: running ? "queued after the current turn of the task" : "sent",
    note: "The task answers in its own conversation, and OpenBot shows that answer to the user in your main chat. Continue with other work or end your turn.",
  });
}

function isStartedTask(task: AgentThreadRecord): boolean {
  return task.origin === "agent" && task.routineId === null && task.branch === null;
}

function shownReportId(taskId: string, turnId: string): string {
  return `${SHOWN_TASK_REPORT_PREFIX}${taskId}:${turnId}`;
}

function shownReportTaskId(messageId: string): string | null {
  if (!messageId.startsWith(SHOWN_TASK_REPORT_PREFIX)) return null;
  const rest = messageId.slice(SHOWN_TASK_REPORT_PREFIX.length);
  const end = rest.lastIndexOf(":");
  return end > 0 ? rest.slice(0, end) : null;
}

function taskReportText(task: AgentThreadRecord, status: string, answer: string): string {
  if (answer) return cutAnswer(answer);
  if (status === "failed" && task.error) return task.error.slice(0, TASK_REPORT_ERROR_LIMIT);
  return task.title;
}

function cutAnswer(answer: string): string {
  if (answer.length <= TASK_REPORT_ANSWER_LIMIT) return answer;
  return `${answer.slice(0, TASK_REPORT_ANSWER_LIMIT)}\n${TASK_REPORT_CUT_MARK}`;
}

function taskTitle(text: string): string {
  const line =
    expandAttachmentReferences(text)
      .split("\n")
      .map((part) => part.trim())
      .find((part) => part.length > 0) ?? "";
  return fitAgentTaskTitle(line);
}

function publicHold(reason: string | null): AgentTaskHold | null {
  switch (reason) {
    case null:
    case "providers-not-ready":
    case "provider-start":
      return null;
    case "task-limit":
      return "task-limit";
    case "agent-client-changing":
    case "provider-cli-replaced":
    case "endpoint-reload":
      return "agent-restarting";
    case "usage-limit":
      return "usage-limit";
    case "machine":
      return "server-busy";
    case "one-turn":
      return "one-turn";
    case "sign-in":
      return "sign-in";
    default:
      return "agent-busy";
  }
}
