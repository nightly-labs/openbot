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

const runIds = z.array(z.string().min(1).max(INPUT_LIMITS.identifier)).max(CHANNEL_HISTORY_SCOPE_RUN_LIMIT);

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
  resolve: (id: string) => string[] | null;
}

type ChannelMessageLookup = (messageId: string) => ChannelMessage | null;

export function channelRuns(tasks: readonly ChannelTask[], messageOf: ChannelMessageLookup = () => null): ChannelRuns {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const rootsOfRequest = new Map<string, string[]>();
  for (const task of tasks)
    if (task.parentTaskId === null)
      rootsOfRequest.set(task.requestMessageId, [...(rootsOfRequest.get(task.requestMessageId) ?? []), task.id]);
  const rootOf = (taskId: string) => byId.get(taskId)?.rootTaskId ?? null;
  const withSiblings = (root: string) => {
    const request = byId.get(root)?.requestMessageId;
    return [root, ...((request === undefined ? undefined : rootsOfRequest.get(request)) ?? [])];
  };
  const rootsOf = (id: string) => {
    const task = rootOf(id);
    if (task !== null) return [task];
    const taskId = messageOf(id)?.taskId;
    const owner = taskId ? rootOf(taskId) : null;
    return [...(owner === null ? [] : [owner]), ...(rootsOfRequest.get(id) ?? [])];
  };
  return {
    ofMessage: (message) =>
      (message.taskId ? rootOf(message.taskId) : null) ?? rootsOfRequest.get(message.id)?.[0] ?? null,
    resolve: (id) => {
      const roots = [...new Set(rootsOf(id).flatMap(withSiblings))];
      return roots.length ? roots : null;
    },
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
    if (ids === undefined || ids.length === 0) return { ids: undefined, unknown: [] };
    const unknown = ids.filter((id) => runs.resolve(id) === null);
    return { ids: [...new Set(ids.flatMap((id) => runs.resolve(id) ?? []))], unknown };
  };
  const only = resolveAll(input.taskIds);
  const excluded = resolveAll(input.excludeTaskIds);
  const unknown = [...only.unknown, ...excluded.unknown];
  if (unknown.length) return { error: `These ids are not tasks or requests of this channel: ${unknown.join(", ")}.` };
  if (
    (only.ids?.length ?? 0) > CHANNEL_HISTORY_SCOPE_RUN_LIMIT ||
    (excluded.ids?.length ?? 0) > CHANNEL_HISTORY_SCOPE_RUN_LIMIT
  )
    return { error: `These ids name more than ${CHANNEL_HISTORY_SCOPE_RUN_LIMIT} runs. Name fewer requests.` };
  return {
    scope: {
      ...(after === undefined ? {} : { after }),
      ...(before === undefined ? {} : { before }),
      ...(only.ids === undefined ? {} : { taskIds: only.ids }),
      ...(excluded.ids === undefined ? {} : { excludedTaskIds: excluded.ids }),
    },
  };
}

export function isEmptyHistoryScope(scope: ChannelHistoryScope): boolean {
  return (
    scope.after === undefined &&
    scope.before === undefined &&
    scope.taskIds === undefined &&
    scope.excludedTaskIds === undefined
  );
}

export function historyScopeFilter(
  scope: ChannelHistoryScope,
  runs: ChannelRuns,
): (message: ChannelMessage) => boolean {
  const after = scope.after === undefined ? undefined : Date.parse(scope.after);
  const before = scope.before === undefined ? undefined : Date.parse(scope.before);
  const only = scope.taskIds === undefined ? undefined : new Set(scope.taskIds);
  const excluded = new Set(scope.excludedTaskIds ?? []);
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
  const ownRuns = new Set(runs.resolve(task.rootTaskId) ?? [task.rootTaskId]);
  const inScope = historyScopeFilter(scope, runs);
  return (message) => {
    const run = runs.ofMessage(message);
    return (run !== null && ownRuns.has(run)) || inScope(message);
  };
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
  messageOf: ChannelMessageLookup,
): { error: string } | { filtered: boolean; accept: (message: ChannelMessage) => boolean } {
  const input = channelHistoryScopeSchema.safeParse({
    after: args.after,
    before: args.before,
    taskIds: args.taskIds,
    excludeTaskIds: args.excludeTaskIds,
  });
  if (!input.success) return { error: SCOPE_ARGUMENTS_ERROR };
  const runs = channelRuns(tasks, messageOf);
  const resolved = resolveHistoryScope(input.data, runs);
  if ("error" in resolved) return resolved;
  const run = runHistoryFilter(tasks, task, runs);
  const asked = isEmptyHistoryScope(resolved.scope) ? null : historyScopeFilter(resolved.scope, runs);
  return {
    filtered: run !== null || asked !== null,
    accept: (message) => (run === null || run(message)) && (asked === null || asked(message)),
  };
}
