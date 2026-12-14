import { Worker } from "node:worker_threads";
import {
  decodeHostAnalytics,
  decodeServerRecap,
  type HostAnalytics,
  type HostAnalyticsInput,
  type SentMessageStats,
  type ServerRecap,
} from "@openbot/contracts/ipc";
import { decodeMemberMessageStats } from "@openbot/contracts/team-protocol/member-message-stats-v1";
import { Effect, Schema, Semaphore } from "effect";
import type { ServerRecapQuery } from "./server-recap";

export interface UsageReportWorkerSource {
  readonly databasePath: string;
  readonly workerPath: string;
}

class UsageReportWorkerFailed extends Schema.TaggedError<UsageReportWorkerFailed>()("UsageReportWorkerFailed", {
  cause: Schema.Defect(),
}) {}

const workerPermits = Semaphore.makeUnsafe(2);

const readInWorker = <Report>(
  source: UsageReportWorkerSource,
  request: { readonly messages: true } | { readonly input: HostAnalyticsInput } | { readonly recap: ServerRecapQuery },
  decode: (report: unknown) => Report,
) =>
  workerPermits.withPermits(1)(
    Effect.callback<Report, UsageReportWorkerFailed>((resume) => {
      let worker: Worker;
      try {
        worker = new Worker(source.workerPath, { workerData: { databasePath: source.databasePath, ...request } });
      } catch (cause) {
        resume(Effect.fail(new UsageReportWorkerFailed({ cause })));
        return;
      }
      worker.once("message", (report: unknown) =>
        resume(
          Effect.try({
            try: () => decode(report),
            catch: (cause) => new UsageReportWorkerFailed({ cause }),
          }),
        ),
      );
      worker.once("error", (cause) => resume(Effect.fail(new UsageReportWorkerFailed({ cause }))));
      worker.once("exit", (exitCode) => resume(Effect.fail(new UsageReportWorkerFailed({ cause: exitCode }))));
      return Effect.promise(async () => {
        await worker.terminate();
      });
    }),
  );

export const readUsageReportInWorker = (
  source: UsageReportWorkerSource,
  input: HostAnalyticsInput,
): Effect.Effect<HostAnalytics, UsageReportWorkerFailed> => readInWorker(source, { input }, decodeHostAnalytics);

export const readMemberMessageStatsInWorker = (source: UsageReportWorkerSource) =>
  readInWorker(source, { messages: true }, (report) => {
    if (!(report instanceof Map)) throw new Error("The usage report worker returned no message totals.");
    const totals = new Map<string, SentMessageStats>();
    for (const [id, stats] of report) {
      if (typeof id !== "string") throw new Error("Invalid message sender.");
      totals.set(id, decodeMemberMessageStats(stats));
    }
    return totals;
  });

export const readServerRecapInWorker = (
  source: UsageReportWorkerSource,
  recap: ServerRecapQuery,
): Effect.Effect<ServerRecap[], UsageReportWorkerFailed> => readInWorker(source, { recap }, decodeServerRecaps);

function decodeServerRecaps(report: unknown): ServerRecap[] {
  if (!Array.isArray(report)) throw new Error("The usage report worker returned no recap list.");
  return report.map(decodeServerRecap);
}
