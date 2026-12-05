import type { AgentEvent, AgentSummary } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import type { Logger } from "@openbot/logging";
import { Cause, Effect, Exit, Fiber, Option, Result, Schema } from "effect";
import type { AgentApiKeys } from "../agent-api-keys";
import type { AgentClient, AgentProvider } from "../agent-client";
import type { AgentStore } from "../agent-store";
import type { ChannelService } from "../channel-service";
import { causeHelpers } from "../effect-boundary";
import type { MailboxStore } from "../mailbox-store";
import type { MessagingThreads } from "../messaging/messaging-threads";
import { isRecord } from "../protocol";
import type { ContextCompaction } from "./context-compaction";
import type { ConversationRuntime } from "./conversation-runtime";
import type { DrainScheduler } from "./drain-scheduler";
import type { DuplicationGate } from "./duplication-gate";
import type { HostedSiteCoordinator } from "./hosted-site-coordinator";
import type { RoutineScheduler } from "./routine-scheduler";
import type { ThreadLifecycle } from "./thread-lifecycle";
import type { AgentBrowserHost, TurnLifecycle } from "./turn-lifecycle";

export interface AgentRemovalHooks {
  emit(event: AgentEvent): void;
  listAgents(): AgentSummary[];
  deleteTasks(agentId: string): Effect.Effect<void, AgentRemovalFailed>;
  clearChannelContexts(agentId: string): Effect.Effect<void, AgentRemovalFailed>;
  cancelMemoryReview(agentId: string): Effect.Effect<void>;
  stopAgentProcess(agentId: string): Effect.Effect<boolean, AgentRemovalFailed>;
  releaseFolderHolders(agentId: string): Effect.Effect<boolean, AgentRemovalFailed>;
  folderHeld(agentId: string): boolean;
  currentClient(provider: AgentProvider): AgentClient | null;
  usageLimitHolds(agentId: string): boolean;
  settleModelMoves(agentId: string): Effect.Effect<void>;
}

export interface AgentRemovalOptions {
  store: AgentStore;
  mailbox: MailboxStore;
  conversation: ConversationRuntime;
  browser: AgentBrowserHost;
  channels: ChannelService;
  messaging: MessagingThreads;
  routines: RoutineScheduler;
  duplication: DuplicationGate;
  drain: DrainScheduler;
  threads: ThreadLifecycle;
  turn: TurnLifecycle;
  hostedSites: HostedSiteCoordinator;
  compaction: ContextCompaction;
  apiKeys?: AgentApiKeys | null | undefined;
  deleteWithRevokedApproval: (
    agentId: string,
    remove: () => Effect.Effect<void, AgentRemovalFailed>,
  ) => Effect.Effect<void, AgentRemovalFailed>;
  logger: Logger;
  hooks: AgentRemovalHooks;
}

const WORK_SETTLE_WAIT_MS = 30_000;
const PROVIDER_STEP_WAIT_MS = 15_000;

export class AgentRemoval {
  readonly #deleting = new Set<string>();
  readonly #heldFolders = new Set<string>();
  readonly #store: AgentStore;
  readonly #mailbox: MailboxStore;
  readonly #conversation: ConversationRuntime;
  readonly #browser: AgentBrowserHost;
  readonly #channels: ChannelService;
  readonly #messaging: MessagingThreads;
  readonly #routines: RoutineScheduler;
  readonly #duplication: DuplicationGate;
  readonly #drain: DrainScheduler;
  readonly #threads: ThreadLifecycle;
  readonly #turn: TurnLifecycle;
  readonly #hostedSites: HostedSiteCoordinator;
  readonly #compaction: ContextCompaction;
  readonly #apiKeys: AgentApiKeys | null;
  readonly #deleteWithRevokedApproval: AgentRemovalOptions["deleteWithRevokedApproval"];
  readonly #logger: Logger;
  readonly #hooks: AgentRemovalHooks;

  constructor(options: AgentRemovalOptions) {
    this.#store = options.store;
    this.#mailbox = options.mailbox;
    this.#conversation = options.conversation;
    this.#browser = options.browser;
    this.#channels = options.channels;
    this.#messaging = options.messaging;
    this.#routines = options.routines;
    this.#duplication = options.duplication;
    this.#drain = options.drain;
    this.#threads = options.threads;
    this.#turn = options.turn;
    this.#hostedSites = options.hostedSites;
    this.#compaction = options.compaction;
    this.#apiKeys = options.apiKeys ?? null;
    this.#deleteWithRevokedApproval = options.deleteWithRevokedApproval;
    this.#logger = options.logger;
    this.#hooks = options.hooks;
  }

  deleting(): ReadonlySet<string> {
    return this.#deleting;
  }

  heldFoldersReleased(): string[] {
    if (this.#heldFolders.size === 0) return [];
    const listed = new Set(this.#store.list().map((agent) => agent.id));
    for (const agentId of this.#heldFolders) if (!listed.has(agentId)) this.#heldFolders.delete(agentId);
    return [...this.#heldFolders].filter((agentId) => !this.#deleting.has(agentId) && !this.#hooks.folderHeld(agentId));
  }

  readonly ensureDeletable = Effect.fn("AgentRemoval.ensureDeletable")(function* (this: AgentRemoval, agentId: string) {
    yield* removalStep(() => this.#deletable(agentId));
  });

  readonly #deleteAgent = Effect.fn("AgentRemoval.delete")(function* (this: AgentRemoval, agentId: string) {
    const agent = yield* removalStep(() => this.#deletable(agentId));
    yield* Effect.acquireUseRelease(
      removalStep(() => {
        const gate = this.#duplication.releaseForDelete(agentId);
        this.#deleting.add(agentId);
        const releaseDeliveries = this.#mailbox.blockAgentDeliveries(agentId);
        return { ...gate, releaseDeliveries };
      }),
      ({ wasPending }) =>
        Effect.gen({ self: this }, function* () {
          yield* this.#settleWork(agentId);
          const current = yield* removalStep(() => {
            this.#assertIdle(agentId);
            return this.#store.list().find((entry) => entry.id === agentId) ?? agent;
          });
          yield* removalStep(() => this.#routines.arm());
          yield* this.deleteData(current ?? { id: agentId, threadId: null });
          yield* removalStep(() => {
            this.#channels.removeDeletedMembers(new Set(this.#store.list().map((candidate) => candidate.id)));
            this.#duplication.forget(agentId);
            if (!wasPending) this.#hooks.emit({ type: "agents-changed", agents: this.#hooks.listAgents() });
          });
        }),
      ({ release, releaseDeliveries }) =>
        Effect.sync(() => {
          release();
          releaseDeliveries();
          this.#deleting.delete(agentId);
          this.#routines.arm();
          if (this.#store.list().some((candidate) => candidate.id === agentId)) this.#drain.scheduleDrain(agentId);
        }),
    );
  }, Effect.uninterruptible);

  delete(agentId: string): Effect.Effect<void, AgentRemovalFailed> {
    return this.#deleteAgent(agentId).pipe(
      Effect.mapError((failure) =>
        isFolderInUse(failure)
          ? new AgentRemovalFailed({ cause: new AgentFolderInUse(sourceText("error.agent.deleteWhenFolderFree")) })
          : failure,
      ),
      Effect.onExit((exit) =>
        Effect.sync(() => {
          if (Exit.isFailure(exit) && Option.exists(Cause.findErrorOption(exit.cause), isFolderInUse))
            this.#heldFolders.add(agentId);
          else this.#heldFolders.delete(agentId);
        }),
      ),
    );
  }

  #settleWork(agentId: string): Effect.Effect<void, AgentRemovalFailed> {
    return Effect.interruptible(
      Effect.andThen(
        this.#drain.taskFor(agentId)?.pipe(Effect.ignore) ?? Effect.void,
        this.#hooks.settleModelMoves(agentId),
      ),
    ).pipe(
      Effect.timeoutOrElse({
        duration: WORK_SETTLE_WAIT_MS,
        orElse: () =>
          Effect.fail(new AgentRemovalFailed({ cause: new Error(sourceText("error.agent.stopBeforeDelete")) })),
      }),
    );
  }

  #providerStep<A, E>(stage: string, agentId: string, work: Effect.Effect<A, E>, onTimeout: A): Effect.Effect<A, E> {
    return Effect.forkDetach(work, { startImmediately: true }).pipe(
      Effect.flatMap((running) =>
        Effect.interruptible(Fiber.join(running)).pipe(
          Effect.timeoutOrElse({
            duration: PROVIDER_STEP_WAIT_MS,
            orElse: () =>
              Effect.sync(() =>
                this.#logger.warn("A provider step of an agent delete did not end in time.", { stage, agentId }),
              ).pipe(
                Effect.andThen(Effect.forkDetach(this.#logLateFailure(stage, agentId, running))),
                Effect.as(onTimeout),
              ),
          }),
        ),
      ),
    );
  }

  #logLateFailure<A, E>(stage: string, agentId: string, running: Fiber.Fiber<A, E>): Effect.Effect<void> {
    return Fiber.await(running).pipe(
      Effect.tap((exit) =>
        Effect.sync(() => {
          if (Exit.isFailure(exit))
            this.#logger.warn("A provider step of an agent delete failed after its time limit.", {
              stage,
              agentId,
              ...removalErrorCode(Option.getOrUndefined(Cause.findErrorOption(exit.cause))),
            });
        }),
      ),
      Effect.asVoid,
    );
  }

  #deletable(agentId: string): AgentSummary | undefined {
    if (this.#deleting.has(agentId)) throw new Error(sourceText("error.agent.deletionBusy"));
    this.#assertIdle(agentId);
    return this.#store.list().find((entry) => entry.id === agentId);
  }

  #assertIdle(agentId: string): void {
    const pendingWork = this.#hooks.usageLimitHolds(agentId)
      ? this.#mailbox.hasStartedDelivery(agentId) || this.#channels.queueHold(agentId) !== null
      : this.#mailbox.hasUnfinishedDelivery(agentId);
    if (
      pendingWork ||
      this.#conversation.anyWorkingSnapshot(agentId)?.activeTurnId ||
      this.#compaction.heldThreads(agentId).length > 0
    ) {
      throw new Error(sourceText("error.agent.stopBeforeDelete"));
    }
  }

  readonly deleteData = Effect.fn("AgentRemoval.deleteData")(function* (
    this: AgentRemoval,
    agent: Pick<AgentSummary, "id" | "threadId">,
  ) {
    yield* this.#deleteWithRevokedApproval(agent.id, () => this.#removeAgentDataEffect(agent)).pipe(
      Effect.mapError((failure) =>
        failure.cause instanceof AgentFolderInUse ||
        failure.cause instanceof AgentFolderLocked ||
        failure.cause instanceof AgentFolderNotPermitted
          ? failure
          : new AgentRemovalFailed({ cause: new Error(sourceText("error.agent.deleteIncomplete")) }),
      ),
    );
  }, Effect.uninterruptible);

  readonly #removeAgentDataEffect = Effect.fn("AgentRemoval.removeData")(function* (
    this: AgentRemoval,
    agent: Pick<AgentSummary, "id" | "threadId">,
  ) {
    yield* this.#providerStep("memory-review", agent.id, this.#hooks.cancelMemoryReview(agent.id), undefined);
    const providerSessions = yield* removalStep(() =>
      agent.threadId ? this.#store.database.listProviderSessions(agent.threadId) : [],
    );
    yield* this.#providerStep(
      "provider-sessions",
      agent.id,
      this.#threads.releaseAgentSessions(
        agent.id,
        providerSessions.map((session) => ({
          externalThreadId: session.externalSessionId,
          client: this.#hooks.currentClient(session.provider),
        })),
      ),
      undefined,
    );
    let stage = "provider-files";
    let orchestratorOf: readonly string[] = [];
    let processKeptForWork = false;
    yield* Effect.gen({ self: this }, function* () {
      for (const session of providerSessions)
        yield* this.#threads
          .deleteProviderSessionFiles(session.externalSessionId, session.id)
          .pipe(toAgentRemovalFailed);
      stage = "messaging";
      orchestratorOf = yield* this.#messaging.deleteForAgent(agent.id).pipe(toAgentRemovalFailed);
      stage = "tasks";
      yield* this.#hooks.deleteTasks(agent.id);
      stage = "mailbox";
      yield* this.#mailbox
        .deleteAgentData(agent.id, this.#channels.store.allContextThreads())
        .pipe(toAgentRemovalFailed);
      stage = "channel-contexts";
      yield* this.#hooks.clearChannelContexts(agent.id);
      stage = "api-keys";
      if (this.#apiKeys) yield* this.#apiKeys.removeAgent(agent.id).pipe(toAgentRemovalFailed);
      const stopped = yield* Effect.result(
        this.#providerStep("provider-process", agent.id, this.#hooks.stopAgentProcess(agent.id), false),
      );
      if (Result.isFailure(stopped))
        this.#logger.warn("Could not stop a deleted agent's provider process.", removalErrorCode(stopped.failure));
      else processKeptForWork = stopped.success;
      stage = "agent-files-and-record";
      yield* this.#store.deleteAgent(agent.id).pipe(
        toAgentRemovalFailed,
        Effect.catch((failure) =>
          removalErrorCode(failure).code === "EBUSY"
            ? this.#providerStep("folder-holders", agent.id, this.#hooks.releaseFolderHolders(agent.id), false).pipe(
                Effect.tap((kept) =>
                  Effect.sync(() => {
                    if (kept) processKeptForWork = true;
                  }),
                ),
                Effect.andThen(this.#store.deleteAgent(agent.id).pipe(toAgentRemovalFailed)),
              )
            : Effect.fail(failure),
        ),
      );
    }).pipe(
      Effect.tapError(() =>
        removalStep(() => {
          if (this.#store.list().some((candidate) => candidate.id === agent.id))
            this.#messaging.store.restoreOrchestrator(agent.id, orchestratorOf);
        }).pipe(
          Effect.catch((failure) =>
            Effect.sync(() =>
              this.#logger.warn("Could not restore a deleted agent's orchestrator role.", removalErrorCode(failure)),
            ),
          ),
        ),
      ),
      Effect.mapError((failure) => {
        const code = removalErrorCode(failure);
        this.#logger.warn("Agent deletion failed.", { stage, ...code });
        if (stage === "agent-files-and-record" && code.code === "EBUSY") {
          if (processKeptForWork)
            return new AgentRemovalFailed({ cause: new AgentFolderInUse(sourceText("error.agent.deleteFolderInUse")) });
          if (process.platform === "win32")
            return new AgentRemovalFailed({
              cause: new AgentFolderLocked(sourceText("error.agent.deleteFolderLocked")),
            });
        }
        if (stage === "agent-files-and-record" && process.platform !== "win32" && isPermissionRefusal(code.code))
          return new AgentRemovalFailed({
            cause: new AgentFolderNotPermitted(sourceText("error.agent.deleteFolderNoPermission")),
          });
        return new AgentRemovalFailed({ cause: new Error(sourceText("error.agent.deleteIncomplete")) });
      }),
    );
    yield* this.closeBrowserTabs(agent);
    yield* this.#providerStep("memory-review", agent.id, this.#hooks.cancelMemoryReview(agent.id), undefined);
    const cleared = yield* Effect.result(this.#browser.clearAgentSession(agent.id));
    if (Result.isFailure(cleared))
      this.#logger.warn("Could not clear a deleted agent's browser session.", removalErrorCode(cleared.failure));
    yield* removalStep(() => {
      this.#conversation.forgetAgent(agent.id);
      this.#turn.forgetAgent(agent.id);
      this.#drain.forgetAgent(agent.id);
      this.#hostedSites.forgetAgent(agent.id);
      if (agent.threadId) {
        for (const session of providerSessions) {
          this.#conversation.unbindThread(session.externalSessionId);
          this.#conversation.unloadThread(session.externalSessionId);
          this.#compaction.forgetThread(session.externalSessionId);
        }
      }
      this.#compaction.forgetAgent(agent.id);
    });
  });

  readonly closeBrowserTabs = Effect.fn("AgentRemoval.closeBrowserTabs")(function* (
    this: AgentRemoval,
    agent: Pick<AgentSummary, "id" | "threadId">,
  ) {
    const owned = this.#browser
      .listTabs()
      .filter((tab) =>
        tab.ownerAgentId
          ? tab.ownerAgentId === agent.id
          : Boolean(agent.threadId && tab.ownerThreadId === agent.threadId),
      );
    let closed = 0;
    for (const tab of owned) {
      const result = yield* Effect.result(this.#browser.close(tab.id).pipe(toAgentRemovalFailed));
      if (Result.isSuccess(result)) closed += 1;
      else this.#logger.warn("Could not close an agent's browser tab.", removalErrorCode(result.failure));
    }
    if (closed > 0) this.#logger.info("Closed an agent's browser tabs.", { agentId: agent.id, count: closed });
  });
}

export class AgentRemovalFailed extends Schema.TaggedError<AgentRemovalFailed>()("AgentRemovalFailed", {
  cause: Schema.Defect(),
}) {}

const { sync: removalStep, rewrap: toAgentRemovalFailed } = causeHelpers(AgentRemovalFailed);

class AgentFolderInUse extends Error {}

class AgentFolderLocked extends Error {}

class AgentFolderNotPermitted extends Error {}

const isPermissionRefusal = (code: string | undefined): boolean => code === "EACCES" || code === "EPERM";

const isFolderInUse = (failure: unknown): boolean =>
  failure instanceof AgentRemovalFailed && failure.cause instanceof AgentFolderInUse;

function removalErrorCode(failure: unknown): { code?: string; errcode?: number } {
  let cause = failure;
  for (let depth = 0; depth < 8 && isRecord(cause); depth += 1) {
    const { code, errcode } = cause;
    if (typeof code === "string" && /^[A-Z][A-Z0-9_]{1,40}$/u.test(code))
      return { code, ...(typeof errcode === "number" ? { errcode } : {}) };
    cause = cause.cause;
  }
  return {};
}

export { toAgentRemovalFailed };
