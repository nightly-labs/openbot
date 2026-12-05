import type { ChannelPage, ChannelTask } from "@openbot/contracts/ipc";

export interface ChannelLimitWait {
  taskId: string;
  agentId: string;
  messageId: string;
  resetsAt: number | null;
}

const STOPPED_STATES: ReadonlySet<ChannelTask["state"]> = new Set(["paused", "failed", "cancelled"]);
const OPEN_STATES: ReadonlySet<ChannelTask["state"]> = new Set(["queued", "running", "waiting"]);

export function channelLimitWaits(
  page: Pick<ChannelPage, "channel" | "tasks">,
  usageLimits: ReadonlyMap<string, number | null>,
): ChannelLimitWait[] {
  if (page.channel.archived || usageLimits.size === 0) return [];
  const states = new Map(page.tasks.map((task) => [task.id, task.state]));
  const stateIn = (group: ReadonlySet<ChannelTask["state"]>, id: string) => {
    const state = states.get(id);
    return state !== undefined && group.has(state);
  };
  const waiting = new Set<string>();
  return page.tasks.flatMap((task) => {
    const agentId = task.ownerAgentId ?? page.channel.leadAgentId;
    if (task.state !== "queued" || !agentId || waiting.has(agentId) || !usageLimits.has(agentId)) return [];
    if (stateIn(STOPPED_STATES, task.rootTaskId) || task.dependencies.some((id) => stateIn(OPEN_STATES, id))) return [];
    waiting.add(agentId);
    return [{ taskId: task.id, agentId, messageId: task.requestMessageId, resetsAt: usageLimits.get(agentId) ?? null }];
  });
}
