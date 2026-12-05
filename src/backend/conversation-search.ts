import type { DatabaseSync } from "node:sqlite";
import { Worker } from "node:worker_threads";
import type { ConversationSearchPage } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Context, Effect, Exit, Layer, ManagedRuntime, Result, Schema, Semaphore } from "effect";
import { emptySearchPage, type MessageSearchPlan, runMessageSearch } from "./database/conversation-message-search";
import type { SearchWorkerData, SearchWorkerReply, SearchWorkerRequest } from "./database/conversation-search-protocol";

const logger = createOpenBotLogger("conversation-search");

const SEARCH_DEADLINE_MS = 15_000;
const WORKER_START_DEADLINE_MS = 10_000;
const WORKER_CLOSE_DEADLINE_MS = 2_000;
const LAST_JOB_ID = 0x7fff_ffff;

export class ConversationSearchTimedOut extends Schema.TaggedError<ConversationSearchTimedOut>()(
  "ConversationSearchTimedOut",
  { cause: Schema.Defect() },
) {}

export class ConversationSearchFailed extends Schema.TaggedError<ConversationSearchFailed>()(
  "ConversationSearchFailed",
  { cause: Schema.Defect() },
) {}

export interface ConversationSearchInput {
  readonly query: string;
  readonly agentId?: string | undefined;
  readonly cursor?: string | undefined;
  readonly limit?: number | undefined;
  readonly includeSideThreads?: boolean | undefined;
  readonly excludedAgentIds?: ReadonlySet<string> | undefined;
}

export interface ConversationSearchDatabase {
  readonly path: string;
  readonly connection: DatabaseSync;
  prepareMessageSearch(
    query: string,
    agentId?: string,
    cursor?: string,
    requestedLimit?: number,
    includeSideThreads?: boolean,
    excludedAgentIds?: ReadonlySet<string>,
  ): MessageSearchPlan | null;
}

export interface ConversationSearchOptions {
  readonly database: ConversationSearchDatabase;
  readonly workerPath: string | null;
  readonly deadlineMs?: number;
}

interface ConversationSearchShape {
  readonly messages: (
    input: ConversationSearchInput,
  ) => Effect.Effect<ConversationSearchPage, ConversationSearchTimedOut | ConversationSearchFailed>;
}

export type ConversationSearchHandle = ConversationSearchShape & { readonly close: () => Effect.Effect<void> };

type JobOutcome =
  | Exclude<SearchWorkerReply, { readonly kind: "ready" }>
  | { readonly kind: "exited"; readonly cause: unknown };

interface SearchJob {
  readonly id: number;
  readonly settle: (outcome: JobOutcome) => void;
}

interface SearchWorker {
  readonly worker: Worker;
  readonly cancelled: Int32Array;
  readonly exited: Promise<void>;
  alive: boolean;
  job: SearchJob | null;
}

function failed(cause: unknown): ConversationSearchFailed {
  return new ConversationSearchFailed({ cause });
}

function prepare(database: ConversationSearchDatabase, input: ConversationSearchInput) {
  return Effect.try({
    try: () =>
      database.prepareMessageSearch(
        input.query,
        input.agentId,
        input.cursor,
        input.limit,
        input.includeSideThreads,
        input.excludedAgentIds,
      ),
    catch: failed,
  });
}

function searchOnMain(database: ConversationSearchDatabase, plan: MessageSearchPlan) {
  return Effect.try({ try: () => runMessageSearch(database.connection, plan), catch: failed });
}

function startWorker(workerPath: string, databasePath: string): Effect.Effect<SearchWorker, ConversationSearchFailed> {
  return Effect.callback<SearchWorker, ConversationSearchFailed>((resume) => {
    const cancelFlag = new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT);
    const workerData: SearchWorkerData = { databasePath, cancelFlag };
    let worker: Worker;
    try {
      worker = new Worker(workerPath, { workerData });
    } catch (cause) {
      resume(Effect.fail(failed(cause)));
      return;
    }
    let markExited = () => {};
    const exited = new Promise<void>((resolve) => {
      markExited = resolve;
    });
    const running: SearchWorker = { worker, cancelled: new Int32Array(cancelFlag), exited, alive: false, job: null };
    let lastError: unknown = null;
    worker.on("message", (reply: SearchWorkerReply) => {
      if (reply.kind === "ready") {
        running.alive = true;
        worker.unref();
        resume(Effect.succeed(running));
        return;
      }
      const job = running.job;
      if (!job || job.id !== reply.id) return;
      running.job = null;
      job.settle(reply);
    });
    worker.on("error", (cause) => {
      lastError = cause;
    });
    worker.once("exit", (exitCode) => {
      const cause = lastError ?? new Error(`The conversation search worker stopped with code ${exitCode}.`);
      const started = running.alive;
      running.alive = false;
      markExited();
      if (!started) {
        resume(Effect.fail(failed(cause)));
        return;
      }
      const job = running.job;
      running.job = null;
      job?.settle({ kind: "exited", cause });
    });
    return Effect.promise(() => worker.terminate()).pipe(Effect.asVoid);
  });
}

function runInWorker(running: SearchWorker, id: number, plan: MessageSearchPlan) {
  return Effect.callback<ConversationSearchPage, ConversationSearchFailed>((resume) => {
    running.worker.ref();
    running.job = {
      id,
      settle: (outcome) => {
        running.worker.unref();
        if (outcome.kind === "page") resume(Effect.succeed(outcome.page));
        else resume(Effect.fail(failed(outcome.kind === "failed" ? new Error(outcome.message) : outcome.cause)));
      },
    };
    const request: SearchWorkerRequest = { kind: "search", id, plan };
    running.worker.postMessage(request);
    return Effect.sync(() => {
      if (running.job?.id !== id) return;
      running.job = null;
      running.worker.unref();
      Atomics.store(running.cancelled, 0, id);
    });
  });
}

function closeWorker(running: SearchWorker) {
  return Effect.gen(function* () {
    if (running.job) Atomics.store(running.cancelled, 0, running.job.id);
    if (running.alive) {
      const request: SearchWorkerRequest = { kind: "close" };
      running.worker.postMessage(request);
    }
    yield* Effect.promise(() => running.exited).pipe(
      Effect.timeoutOrElse({
        duration: WORKER_CLOSE_DEADLINE_MS,
        orElse: () => Effect.promise(() => running.worker.terminate()).pipe(Effect.asVoid),
      }),
    );
  });
}

class ConversationSearch extends Context.Service<ConversationSearch, ConversationSearchShape>()(
  "openbot/backend/ConversationSearch",
) {
  static layer(options: ConversationSearchOptions) {
    return Layer.effect(
      ConversationSearch,
      Effect.gen(function* () {
        const { database, workerPath } = options;
        const deadlineMs = options.deadlineMs ?? SEARCH_DEADLINE_MS;
        const permit = Semaphore.makeUnsafe(1);
        let current: SearchWorker | null = null;
        let workerUnavailable = workerPath === null;
        let closed = false;
        let lastJobId = 0;

        const nextJobId = () => {
          lastJobId = lastJobId >= LAST_JOB_ID ? 1 : lastJobId + 1;
          return lastJobId;
        };

        const readyWorker = Effect.gen(function* () {
          if (closed) return yield* Effect.fail(failed(new Error("The conversation search is closed.")));
          if (workerUnavailable || workerPath === null) return null;
          if (current?.alive) return current;
          current = null;
          const started = yield* startWorker(workerPath, database.path).pipe(
            Effect.timeoutOrElse({
              duration: WORKER_START_DEADLINE_MS,
              orElse: () => Effect.fail(failed(new Error("The conversation search worker did not start in time."))),
            }),
            Effect.result,
          );
          if (Result.isFailure(started)) {
            workerUnavailable = true;
            logger.warn(
              "The conversation search worker did not start. Search runs on the main thread.",
              toLogValue(started.failure.cause),
            );
            return null;
          }
          current = started.success;
          return current;
        });

        const search = (plan: MessageSearchPlan) =>
          permit.withPermits(1)(
            Effect.gen(function* () {
              const running = yield* readyWorker;
              if (!running) return yield* searchOnMain(database, plan);
              return yield* runInWorker(running, nextJobId(), plan);
            }),
          );

        yield* Effect.addFinalizer(() =>
          Effect.gen(function* () {
            closed = true;
            const running = current;
            current = null;
            if (running) yield* closeWorker(running);
          }),
        );

        return ConversationSearch.of({
          messages: Effect.fn("ConversationSearch.messages")(function* (input: ConversationSearchInput) {
            const plan = yield* prepare(database, input);
            if (!plan) return emptySearchPage();
            return yield* search(plan).pipe(
              Effect.timeoutOrElse({
                duration: deadlineMs,
                orElse: () =>
                  Effect.fail(
                    new ConversationSearchTimedOut({ cause: new Error(sourceText("error.agent.searchTimedOut")) }),
                  ),
              }),
            );
          }),
        });
      }),
    );
  }
}

export const createConversationSearch = Effect.fn("createConversationSearch")(function* (
  options: ConversationSearchOptions,
) {
  const runtime = ManagedRuntime.make(ConversationSearch.layer(options));
  const context = yield* runtime.contextEffect.pipe(
    Effect.onExit((exit) => (Exit.isFailure(exit) ? runtime.disposeEffect : Effect.void)),
  );
  const service = Context.get(context, ConversationSearch);
  return { ...service, close: () => runtime.disposeEffect } satisfies ConversationSearchHandle;
});

export function mainThreadConversationSearch(database: ConversationSearchDatabase): ConversationSearchHandle {
  return {
    messages: Effect.fn("ConversationSearch.messagesOnMain")(function* (input: ConversationSearchInput) {
      const plan = yield* prepare(database, input);
      if (!plan) return emptySearchPage();
      return yield* searchOnMain(database, plan);
    }),
    close: () => Effect.void,
  };
}
