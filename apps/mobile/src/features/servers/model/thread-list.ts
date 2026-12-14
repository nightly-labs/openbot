import type { AgentTask } from "@openbot/contracts/ipc";
import { isAgentTaskOpen, TASKS_CLOSED_SHOWN } from "@openbot/team-client/agent-tasks";
import type { MobileAgentWaitReason } from "@/features/workspace/model/agent-activity";

export const THREADS_PER_AGENT = 3;

export type ThreadLiveState = "needsYou" | "working" | "unread" | "problem" | "waiting" | null;

export interface ThreadSignals {
  unread: ReadonlyMap<string, number>;
  waits: ReadonlyMap<string, MobileAgentWaitReason>;
}

export interface ThreadAgentGroup {
  agentId: string;
  tasks: AgentTask[];
  working: boolean;
  unread: number;
  wait: MobileAgentWaitReason | null;
}

type ThreadPlacement = "grouped" | "plain" | "archived";

export type ThreadListItem =
  | { kind: "agent"; key: string; group: ThreadAgentGroup }
  | {
      kind: "task";
      key: string;
      task: AgentTask;
      unread: number;
      wait: MobileAgentWaitReason | null;
      placement: ThreadPlacement;
    }
  | { kind: "more"; key: string; agentId: string; count: number }
  | { kind: "archived"; key: string; count: number }
  | { kind: "showAll"; key: string; count: number };

const RANK: Record<Exclude<ThreadLiveState, null> | "done", number> = {
  needsYou: 0,
  working: 1,
  unread: 2,
  problem: 3,
  waiting: 4,
  done: 5,
};

export function threadLiveState(task: AgentTask, unread: number, wait: MobileAgentWaitReason | null): ThreadLiveState {
  if (task.state === "closed") return null;
  if (wait) return "needsYou";
  if (task.state === "running") return "working";
  if (unread > 0) return "unread";
  if (task.state === "idle" && (task.outcome === "failed" || task.outcome === "interrupted")) return "problem";
  if (task.state === "queued" || task.outcome === null) return "waiting";
  return null;
}

const updated = (task: AgentTask) => Date.parse(task.updatedAt);
const archivedAt = (task: AgentTask) => Date.parse(task.closedAt ?? task.updatedAt);

function signalsOf(signals: ThreadSignals) {
  return {
    unread: (task: AgentTask) => signals.unread.get(task.id) ?? 0,
    wait: (task: AgentTask) => (isAgentTaskOpen(task) ? (signals.waits.get(task.id) ?? null) : null),
  };
}

function attentionRank(task: AgentTask, signals: ThreadSignals): number {
  const of = signalsOf(signals);
  return RANK[threadLiveState(task, of.unread(task), of.wait(task)) ?? "done"];
}

function byAttention(signals: ThreadSignals) {
  return (a: AgentTask, b: AgentTask) =>
    attentionRank(a, signals) - attentionRank(b, signals) || updated(b) - updated(a);
}

function taskItem(task: AgentTask, signals: ThreadSignals, placement: ThreadPlacement): ThreadListItem {
  const of = signalsOf(signals);
  return { kind: "task", key: task.id, task, unread: of.unread(task), wait: of.wait(task), placement };
}

export function threadAgentGroups(tasks: readonly AgentTask[], signals: ThreadSignals): ThreadAgentGroup[] {
  const of = signalsOf(signals);
  const order = byAttention(signals);
  const byAgent = new Map<string, AgentTask[]>();
  for (const task of tasks) {
    if (!isAgentTaskOpen(task)) continue;
    const list = byAgent.get(task.agentId);
    if (list) list.push(task);
    else byAgent.set(task.agentId, [task]);
  }
  const groups = [...byAgent.entries()].map(([agentId, list]) => {
    const sorted = list.sort(order);
    return {
      group: {
        agentId,
        tasks: sorted,
        working: sorted.some((task) => task.state === "running"),
        unread: sorted.reduce((sum, task) => sum + of.unread(task), 0),
        wait: sorted.map(of.wait).find((wait) => wait !== null) ?? null,
      },
      rank: Math.min(...sorted.map((task) => attentionRank(task, signals))),
      latest: Math.max(...sorted.map(updated)),
    };
  });
  return groups.sort((a, b) => a.rank - b.rank || b.latest - a.latest).map(({ group }) => group);
}

function archivedItems(
  tasks: readonly AgentTask[],
  signals: ThreadSignals,
  showAll: boolean,
  placement: "plain" | "archived",
): ThreadListItem[] {
  const archived = tasks.filter((task) => !isAgentTaskOpen(task)).sort((a, b) => archivedAt(b) - archivedAt(a));
  if (archived.length === 0) return [];
  const shown = showAll ? archived : archived.slice(0, TASKS_CLOSED_SHOWN);
  return [
    { kind: "archived", key: "section:archived", count: archived.length },
    ...shown.map((task) => taskItem(task, signals, placement)),
    ...(shown.length < archived.length
      ? [{ kind: "showAll", key: "show-all", count: archived.length } satisfies ThreadListItem]
      : []),
  ];
}

export function serverThreadItems(
  tasks: readonly AgentTask[],
  signals: ThreadSignals,
  showAllArchived: boolean,
): ThreadListItem[] {
  const items: ThreadListItem[] = [];
  for (const group of threadAgentGroups(tasks, signals)) {
    items.push({ kind: "agent", key: `agent:${group.agentId}`, group });
    for (const task of group.tasks.slice(0, THREADS_PER_AGENT)) items.push(taskItem(task, signals, "grouped"));
    const rest = group.tasks.length - THREADS_PER_AGENT;
    if (rest > 0) items.push({ kind: "more", key: `more:${group.agentId}`, agentId: group.agentId, count: rest });
  }
  return [...items, ...archivedItems(tasks, signals, showAllArchived, "archived")];
}

export function agentThreadItems(
  tasks: readonly AgentTask[],
  signals: ThreadSignals,
  showAllArchived: boolean,
): ThreadListItem[] {
  const open = tasks.filter(isAgentTaskOpen).sort(byAttention(signals));
  return [
    ...open.map((task) => taskItem(task, signals, "plain")),
    ...archivedItems(tasks, signals, showAllArchived, "plain"),
  ];
}
