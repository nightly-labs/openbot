import type { ChannelPage, ChannelTask } from "@openbot/contracts/ipc";

export interface ChannelLimitWait {
  taskId: string;
  agentId: string;
  messageId: string;
  resetsAt: number | null;
}

const STOPPED_STATES: ReadonlySet<ChannelTask["state"]> = new Set(["paused", "failed", "cancelled"]);

export function channelLimitWaits(
  page: Pick<ChannelPage, "channel" | "tasks">,
  usageLimits: ReadonlyMap<string, number | null>,
): ChannelLimitWait[] {
  if (page.channel.archived || usageLimits.size === 0) return [];
  const states = new Map(page.tasks.map((task) => [task.id, task.state]));
  const rootStopped = (task: ChannelTask) => {
    const state = states.get(task.rootTaskId);
    return state !== undefined && STOPPED_STATES.has(state);
  };
  return page.tasks.flatMap((task) => {
    const agentId = task.ownerAgentId ?? page.channel.leadAgentId;
    if (task.state !== "queued" || !agentId || !usageLimits.has(agentId) || rootStopped(task)) return [];
    if (task.dependencies.some((id) => states.get(id) !== "completed")) return [];
    return [{ taskId: task.id, agentId, messageId: task.requestMessageId, resetsAt: usageLimits.get(agentId) ?? null }];
  });
}
