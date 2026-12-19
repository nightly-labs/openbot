import type { ChannelMessage, ChannelTask } from "@openbot/contracts/ipc";

import type { MobileAgentActivity } from "../../workspace/model/agent-activity";

export function channelTasksNeedingAction(tasks: readonly ChannelTask[], canRetry: boolean) {
  return tasks.filter(
    (task) =>
      task.state === "failed" ||
      task.state === "paused" ||
      (canRetry && task.state === "waiting" && task.retry?.at != null),
  );
}

export function channelRunAgentIds(tasks: readonly ChannelTask[], rootTaskId: string) {
  return [
    ...new Set(
      tasks.flatMap((task) => (task.rootTaskId === rootTaskId && task.ownerAgentId ? [task.ownerAgentId] : [])),
    ),
  ];
}

export function channelStoppedRuns(tasks: readonly ChannelTask[]) {
  const roots = new Map<string, ChannelTask>();
  for (const task of tasks) {
    if (!((task.state === "paused" || task.state === "failed") && task.error)) continue;
    if (!roots.has(task.rootTaskId) || task.id === task.rootTaskId) roots.set(task.rootTaskId, task);
  }
  return [...roots.values()].map((task) => ({ ...task, runAgentIds: channelRunAgentIds(tasks, task.rootTaskId) }));
}

export function channelTaskActive(task: ChannelTask | undefined): task is ChannelTask {
  return task?.state === "queued" || task?.state === "running" || task?.state === "waiting";
}

export function channelActiveRuns(tasks: readonly ChannelTask[]): string[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const activeParent = (task: ChannelTask) => {
    const parent = task.parentTaskId ? byId.get(task.parentTaskId) : undefined;
    return channelTaskActive(parent) ? parent : undefined;
  };
  const runs = new Set<string>();
  for (const task of tasks) {
    if (!channelTaskActive(task)) continue;
    let top = task;
    for (let parent = activeParent(top); parent; parent = activeParent(top)) top = parent;
    runs.add(top.id);
  }
  return [...runs];
}

export function channelTaskCancelCards(tasks: readonly ChannelTask[]) {
  const byRun = new Map<string, string>();
  for (const task of tasks) {
    if (task.id === task.rootTaskId || !byRun.has(task.rootTaskId)) byRun.set(task.rootTaskId, task.id);
  }
  return new Set(byRun.values());
}

export function channelTaskActivities(
  tasks: readonly ChannelTask[],
  messages: readonly ChannelMessage[],
  leadAgentId: string | null,
  startingTaskIds: readonly string[] = [],
): MobileAgentActivity[] {
  const workers = new Set<string>();
  for (const task of tasks) {
    if ((task.state === "running" || startingTaskIds.includes(task.id)) && task.ownerAgentId)
      workers.add(task.ownerAgentId);
  }
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  const liveTask = (taskId: string | null) =>
    taskId === null || channelTaskActive(tasksById.get(taskId)) || startingTaskIds.includes(taskId);
  const latestByAgent = new Map<string, ChannelMessage>();
  for (const entry of messages) {
    if (entry.superseded || entry.author.kind === "member") continue;
    if (entry.message.status === "streaming" && liveTask(entry.taskId)) workers.add(entry.author.id);
    if (entry.message.turnId) latestByAgent.set(entry.author.id, entry);
  }
  if (
    leadAgentId &&
    tasks.some((task) => !task.ownerAgentId && (task.state === "queued" || task.state === "waiting"))
  ) {
    workers.add(leadAgentId);
  }
  return [...workers].map((agentId) => {
    const latest = latestByAgent.get(agentId);
    const activeMessage =
      latest &&
      (latest.message.status === "streaming" ||
        tasks.some((task) => task.id === latest.taskId && task.state === "running"));
    return {
      agentId,
      turnId: activeMessage ? (latest.message.turnId ?? null) : null,
      phase:
        activeMessage && latest.message.status === "streaming" && latest.message.itemType !== "commentary"
          ? "responding"
          : "working",
      detail: null,
    };
  });
}
