import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Worker } from "node:worker_threads";
import { Effect, Exit, Schema, Semaphore, Stream } from "effect";

class FileHashFailure extends Schema.TaggedError<FileHashFailure>()("FileHashFailure", {
  cause: Schema.Defect(),
}) {}

class HashWorkerUnavailable extends Schema.TaggedError<HashWorkerUnavailable>()("HashWorkerUnavailable", {
  cause: Schema.Defect(),
}) {}

const WORKER_MIN_BYTES = 4 * 1024 * 1024;

const workerPermits = Semaphore.makeUnsafe(2);
const idleWorkers = new Map<Worker, NodeJS.Timeout>();
const WORKER_IDLE_MS = 5_000;

const HASH_WORKER_SOURCE = `
const { createHash } = require("node:crypto");
const { createReadStream } = require("node:fs");
const { parentPort } = require("node:worker_threads");
parentPort.on("message", async (path) => {
  try {
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(path, { highWaterMark: 256 * 1024 })) hash.update(chunk);
    parentPort.postMessage(hash.digest("hex"));
  } catch {
    parentPort.postMessage(null);
  }
});
`;

const hashInline = Effect.fn("FileHash.inline")(function* (path: string) {
  const hash = createHash("sha256");
  yield* Effect.acquireUseRelease(
    Effect.sync(() => createReadStream(path)),
    (stream) =>
      Stream.fromAsyncIterable(stream, (cause) => new FileHashFailure({ cause })).pipe(
        Stream.runForEach((chunk) =>
          Effect.sync(() => {
            hash.update(chunk);
          }),
        ),
      ),
    (stream) =>
      Effect.sync(() => {
        stream.destroy();
      }),
  );
  return hash.digest("hex");
});

function takeWorker(): Worker {
  const idle = idleWorkers.keys().next().value;
  if (idle) {
    clearTimeout(idleWorkers.get(idle));
    idleWorkers.delete(idle);
    idle.ref();
    return idle;
  }
  const worker = new Worker(HASH_WORKER_SOURCE, { eval: true });
  worker.once("exit", () => {
    clearTimeout(idleWorkers.get(worker));
    idleWorkers.delete(worker);
  });
  return worker;
}

function releaseWorker(worker: Worker): void {
  worker.unref();
  const timer = setTimeout(() => {
    idleWorkers.delete(worker);
    void worker.terminate();
  }, WORKER_IDLE_MS);
  timer.unref();
  idleWorkers.set(worker, timer);
}

const hashInWorker = (path: string) =>
  workerPermits.withPermit(
    Effect.acquireUseRelease(
      Effect.try({ try: takeWorker, catch: (cause) => new HashWorkerUnavailable({ cause }) }),
      (worker) =>
        Effect.callback<string, HashWorkerUnavailable>((resume) => {
          const fail = (cause: unknown) => resume(Effect.fail(new HashWorkerUnavailable({ cause })));
          worker.once("error", fail);
          worker.once("exit", fail);
          worker.once("message", (digest: unknown) => {
            worker.off("error", fail);
            worker.off("exit", fail);
            if (typeof digest === "string") resume(Effect.succeed(digest));
            else fail(digest);
          });
          try {
            worker.postMessage(path);
          } catch (cause) {
            fail(cause);
          }
        }),
      (worker, exit) =>
        Exit.isSuccess(exit)
          ? Effect.sync(() => releaseWorker(worker))
          : Effect.promise(async () => {
              await worker.terminate();
            }),
    ),
  );

export const sha256File = Effect.fn("FileHash.sha256")(function* (path: string, knownSize?: number) {
  const size =
    knownSize ??
    (yield* Effect.tryPromise(() => stat(path)).pipe(
      Effect.map((info) => info.size),
      Effect.catch(() => Effect.succeed(0)),
    ));
  if (size < WORKER_MIN_BYTES) return yield* hashInline(path);
  return yield* hashInWorker(path).pipe(Effect.catch(() => hashInline(path)));
});
