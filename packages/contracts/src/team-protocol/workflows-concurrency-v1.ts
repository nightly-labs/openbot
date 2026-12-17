import {
  type AdminDecoder,
  adminRoute,
  boolean,
  count,
  fields,
  identifier,
  list,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";
import { workflowQueuedEventCodec, workflowRunDetailCodec, workflowSummaryCodec } from "./workflows-v1";

export const WORKFLOWS_CONCURRENCY_CAPABILITY = "workflows-concurrency-v1";

export const WORKFLOWS_CONCURRENCY_ROUTES = {
  setConcurrency: "/v1/workflows/concurrency",
  queue: "/v1/workflows/queue",
  runQueued: "/v1/workflows/queue/run-now",
  removeQueued: "/v1/workflows/queue/remove",
  clearQueue: "/v1/workflows/queue/clear",
  stopAllRuns: "/v1/workflows/stop-all-runs",
} as const;

const limit: AdminDecoder = (value) => {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 2 || value > 10) {
    throw new Error("Invalid workflow concurrency limit.");
  }
  return value;
};

const pageLimit: AdminDecoder = (value) => {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1 || value > 100) {
    throw new Error("Invalid workflow queue limit.");
  }
  return value;
};

export const WORKFLOWS_CONCURRENCY_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    WORKFLOWS_CONCURRENCY_ROUTES.setConcurrency,
    adminRoute(
      fields({ workflowId: identifier, mode: oneOf("skip", "queue", "parallel") }, { limit }),
      workflowSummaryCodec,
    ),
  ],
  [
    WORKFLOWS_CONCURRENCY_ROUTES.queue,
    adminRoute(
      fields({ workflowId: identifier, limit: pageLimit }, { offset: count, query: string(200) }),
      fields({ items: list(workflowQueuedEventCodec, 100), total: count }),
    ),
  ],
  [
    WORKFLOWS_CONCURRENCY_ROUTES.runQueued,
    adminRoute(fields({ workflowId: identifier, queueId: identifier }), workflowRunDetailCodec),
  ],
  [
    WORKFLOWS_CONCURRENCY_ROUTES.removeQueued,
    adminRoute(fields({ workflowId: identifier, queueId: identifier }), fields({ removed: boolean })),
  ],
  [WORKFLOWS_CONCURRENCY_ROUTES.clearQueue, adminRoute(fields({ workflowId: identifier }), fields({ cleared: count }))],
  [
    WORKFLOWS_CONCURRENCY_ROUTES.stopAllRuns,
    adminRoute(fields({ workflowId: identifier }), fields({ stopped: count })),
  ],
]);
