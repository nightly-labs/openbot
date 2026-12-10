import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  CHANNEL_HISTORY_SCOPE_RUN_LIMIT,
  type ChannelHistoryScope,
  type ChannelMessage,
  type ChannelTask,
} from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { z } from "zod";
import type { ChannelStore } from "./channel-store";

const SCAN_PAGE = 200;
export const CHANNEL_HISTORY_SCAN_LIMIT = 2_000;
export const CHANNEL_HISTORY_PAGE_LIMIT = 100;

const runIds = z.array(z.string().min(1).max(INPUT_LIMITS.identifier)).min(1).max(CHANNEL_HISTORY_SCOPE_RUN_LIMIT);

export const channelHistoryScopeShape = {
  after: z.iso
    .datetime({ offset: true })
    .describe(
      "Only messages created at or after this time. ISO 8601 with Z or an offset, such as 2026-12-09T00:00:00Z.",
    )
    .optional(),
  before: z.iso
    .datetime({ offset: true })
    .describe("Only messages created before this time. ISO 8601 with Z or an offset.")
    .optional(),
  taskIds: runIds
    .describe("Only the runs of these taskIds or request message ids: each request with its subtasks and results.")
    .optional(),
  excludeTaskIds: runIds
    .describe("Leave out the runs of these taskIds or request message ids: each request with its subtasks and results.")
    .optional(),
};

export const channelHistoryScopeSchema = z.strictObject(channelHistoryScopeShape);
export type ChannelHistoryScopeInput = z.infer<typeof channelHistoryScopeSchema>;

export interface ChannelRuns {
  ofMessage: (message: ChannelMessage) => string | null;
  resolve: (id: string) => string | null;
}

export function channelRuns(tasks: readonly ChannelTask[]): ChannelRuns {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const requests = new Set(tasks.flatMap((task) => (task.parentTaskId === null ? [task.requestMessageId] : [])));
  const ofTask = (taskId: string) => {
    const task = byId.get(taskId);
    if (!task) return null;
    return (byId.get(task.rootTaskId) ?? task).requestMessageId;
  };
  const ofRequest = (id: string) => (requests.has(id) ? id : null);
  return {
    ofMessage: (message) => (message.taskId ? ofTask(message.taskId) : null) ?? ofRequest(message.id),
    resolve: (id) => ofTask(id) ?? ofRequest(id),
  };
}

export function resolveHistoryScope(
  input: ChannelHistoryScopeInput,
  runs: ChannelRuns,
): { scope: ChannelHistoryScope } | { error: string } {
  const after = input.after === undefined ? undefined : new Date(input.after).toISOString();
  const before = input.before === undefined ? undefined : new Date(input.before).toISOString();
  if (after !== undefined && before !== undefined && Date.parse(after) >= Date.parse(before))
    return { error: "after must be earlier than before." };
  const resolveAll = (ids: readonly string[] | undefined): { ids: string[] | undefined; unknown: string[] } => {
    if (ids === undefined) return { ids: undefined, unknown: [] };
    const unknown = ids.filter((id) => runs.resolve(id) === null);
    return { ids: [...new Set(ids.flatMap((id) => runs.resolve(id) ?? []))], unknown };
  };
  const only = resolveAll(input.taskIds);
  const excluded = resolveAll(input.excludeTaskIds);
  const unknown = [...only.unknown, ...excluded.unknown];
  if (unknown.length) return { error: `These ids are not tasks or requests of this channel: ${unknown.join(", ")}.` };
  return {
    scope: {
      ...(after === undefined ? {} : { after }),
      ...(before === undefined ? {} : { before }),
      ...(only.ids === undefined ? {} : { requestIds: only.ids }),
      ...(excluded.ids === undefined ? {} : { excludedRequestIds: excluded.ids }),
    },
  };
}

export function isEmptyHistoryScope(scope: ChannelHistoryScope): boolean {
  return (
    scope.after === undefined &&
    scope.before === undefined &&
    scope.requestIds === undefined &&
    scope.excludedRequestIds === undefined
  );
}

export function historyScopeFilter(
  scope: ChannelHistoryScope,
  runs: ChannelRuns,
): (message: ChannelMessage) => boolean {
  const after = scope.after === undefined ? undefined : Date.parse(scope.after);
  const before = scope.before === undefined ? undefined : Date.parse(scope.before);
  const only = scope.requestIds === undefined ? undefined : new Set(scope.requestIds);
  const excluded = new Set(scope.excludedRequestIds ?? []);
  return (message) => {
    const createdAt = Date.parse(message.message.createdAt);
    if (after !== undefined && !(createdAt >= after)) return false;
    if (before !== undefined && !(createdAt < before)) return false;
    const run = runs.ofMessage(message);
    if (only !== undefined && (run === null || !only.has(run))) return false;
    return run === null || !excluded.has(run);
  };
}

export function runHistoryFilter(
  tasks: readonly ChannelTask[],
  task: ChannelTask,
  runs: ChannelRuns,
): ((message: ChannelMessage) => boolean) | null {
  const scope = runHistoryScope(tasks, task);
  if (!scope) return null;
  const ownRun = runs.resolve(task.id);
  const inScope = historyScopeFilter(scope, runs);
  return (message) => (ownRun !== null && runs.ofMessage(message) === ownRun) || inScope(message);
}

export function runHistoryScope(tasks: readonly ChannelTask[], task: ChannelTask): ChannelHistoryScope | undefined {
  return (tasks.find((item) => item.id === task.rootTaskId) ?? task).historyScope;
}

export function scanHistory(
  store: Pick<ChannelStore, "messages">,
  channelId: string,
  reset: number,
  beforeSequence: number | undefined,
  accept: (message: ChannelMessage) => boolean,
  limit = CHANNEL_HISTORY_PAGE_LIMIT,
): { messages: ChannelMessage[]; olderCursor: number | null } {
  const found: ChannelMessage[] = [];
  let cursor = beforeSequence;
  let scanned = 0;
  while (found.length < limit && scanned < CHANNEL_HISTORY_SCAN_LIMIT) {
    const batch = store.messages(channelId, cursor, SCAN_PAGE).filter((message) => message.sequence > reset);
    const oldest = batch[0];
    if (!oldest) return { messages: found.reverse(), olderCursor: null };
    for (const message of [...batch].reverse()) {
      scanned += 1;
      cursor = message.sequence;
      if (accept(message)) found.push(message);
      if (found.length >= limit) break;
    }
    if (batch.length < SCAN_PAGE && cursor === oldest.sequence) return { messages: found.reverse(), olderCursor: null };
  }
  return { messages: found.reverse(), olderCursor: cursor ?? null };
}

const SCOPE_ARGUMENTS_ERROR =
  "Give after and before as ISO 8601 times with Z or an offset, and taskIds and excludeTaskIds as lists of task or request message ids.";

export function historyVisibility(
  tasks: readonly ChannelTask[],
  task: ChannelTask,
  args: DynamicRecord,
): { error: string } | { filtered: boolean; accept: (message: ChannelMessage) => boolean } {
  const input = channelHistoryScopeSchema.safeParse({
    after: args.after,
    before: args.before,
    taskIds: args.taskIds,
    excludeTaskIds: args.excludeTaskIds,
  });
  if (!input.success) return { error: SCOPE_ARGUMENTS_ERROR };
  const runs = channelRuns(tasks);
  const resolved = resolveHistoryScope(input.data, runs);
  if ("error" in resolved) return resolved;
  const run = runHistoryFilter(tasks, task, runs);
  const asked = isEmptyHistoryScope(resolved.scope) ? null : historyScopeFilter(resolved.scope, runs);
  return {
    filtered: run !== null || asked !== null,
    accept: (message) => (run === null || run(message)) && (asked === null || asked(message)),
  };
}
