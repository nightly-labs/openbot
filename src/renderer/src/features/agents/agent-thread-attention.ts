import type { AgentApproval, AgentTask, BrowserTakeoverRequest } from "@openbot/contracts/ipc";
import { isAgentTaskOpen, taskApproval } from "@openbot/team-client/agent-tasks";
import type { AgentProfile } from "@openbot/ui/data";
import type { SidebarApproval, SidebarAttention } from "@openbot/ui/features/sidebar/sidebar-agent-states";
import { createEffect } from "solid-js";
import type { AgentTasks } from "../agent-tasks/agent-tasks-state";
import type { ThreadWaits } from "../agent-threads/conversation-threads";
import { attentionAgentId, type PendingAttentionPrompts } from "./agent-runtime-snapshot";

export interface AgentThreadAttentionInput {
  agents: readonly Pick<AgentProfile, "id" | "threadId">[];
  pendingPrompts: PendingAttentionPrompts;
  approvals: readonly AgentApproval[];
}

export interface AgentAttention {
  pendingPrompts: Record<string, SidebarAttention | undefined>;
  pendingApprovals: Record<string, SidebarApproval | undefined>;
}

type AgentThread = Pick<AgentProfile, "id" | "threadId">;

export function agentThreadAttention(input: AgentThreadAttentionInput): AgentAttention {
  const agentThreads = new Map(input.agents.map((agent) => [agent.id, agent.threadId]));
  const inAgentThread = (agentId: string, threadId: string | undefined) =>
    threadId !== undefined && agentThreads.get(agentId) === threadId;
  return {
    pendingPrompts: Object.fromEntries(
      Object.values(input.pendingPrompts).flatMap((event) =>
        event &&
        inAgentThread(attentionAgentId(event), event.type === "prompt" ? event.threadId : event.request.threadId)
          ? [[attentionAgentId(event), event] as const]
          : [],
      ),
    ),
    pendingApprovals: Object.fromEntries(
      input.approvals
        .filter((approval) => inAgentThread(approval.agentId, approval.threadId))
        .map((approval) => [approval.agentId, approval]),
    ),
  };
}

export function threadWaitsOf(prompts: PendingAttentionPrompts, approvals: readonly AgentApproval[]): ThreadWaits {
  const events = Object.values(prompts);
  return {
    prompts: events.flatMap((event) => (event?.type === "prompt" ? [event] : [])),
    takeovers: events.flatMap((event) => (event?.type === "browser-takeover-requested" ? [event.request] : [])),
    approvals,
  };
}

const onTaskThread = (task: AgentTask, request: { agentId: string; threadId?: string | undefined }) =>
  request.agentId === task.agentId && request.threadId === task.threadId;

function waitingTasks(tasks: AgentTasks, agentId: string, waits: ThreadWaits): AgentTask[] {
  return (tasks.snapshot(agentId)?.tasks ?? [])
    .filter(
      (task) =>
        isAgentTaskOpen(task) &&
        (taskApproval(task, waits.approvals) !== undefined ||
          waits.prompts.some((request) => onTaskThread(task, request)) ||
          waits.takeovers.some((request) => onTaskThread(task, request))),
    )
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export function withSideThreadAttention(
  main: AgentAttention,
  tasks: AgentTasks | undefined,
  agentIds: readonly string[],
  waits: ThreadWaits,
): AgentAttention {
  if (!tasks?.available()) return main;
  const pendingPrompts: AgentAttention["pendingPrompts"] = {};
  const pendingApprovals: AgentAttention["pendingApprovals"] = {};
  for (const agentId of agentIds) {
    for (const task of waitingTasks(tasks, agentId, waits)) {
      const takeover = waits.takeovers.find((request) => onTaskThread(task, request));
      pendingPrompts[agentId] ??=
        waits.prompts.find((request) => onTaskThread(task, request)) ??
        (takeover && { type: "browser-takeover-requested", request: takeover });
      pendingApprovals[agentId] ??= taskApproval(task, waits.approvals);
    }
  }
  return {
    pendingPrompts: { ...pendingPrompts, ...main.pendingPrompts },
    pendingApprovals: { ...pendingApprovals, ...main.pendingApprovals },
  };
}

export function waitingSideThreadId(
  tasks: AgentTasks | undefined,
  agent: AgentThread | undefined,
  waits: ThreadWaits,
): string | undefined {
  if (!agent || !tasks?.available()) return undefined;
  const inMainThread = (request: { agentId: string; threadId?: string | undefined }) =>
    request.agentId === agent.id && request.threadId === agent.threadId;
  if (waits.prompts.some(inMainThread) || waits.takeovers.some(inMainThread) || waits.approvals.some(inMainThread))
    return undefined;
  return waitingTasks(tasks, agent.id, waits)[0]?.id;
}

export function createSideThreadWaitLoading(input: {
  tasks: () => AgentTasks | undefined;
  agents: () => readonly AgentThread[];
  waits: () => ThreadWaits;
}): void {
  createEffect(
    () => {
      const tasks = input.tasks();
      if (!tasks?.available()) return "";
      const mainThreads = new Map(input.agents().map((agent) => [agent.id, agent.threadId]));
      const { prompts, takeovers, approvals } = input.waits();
      const unlisted = new Set<string>();
      for (const request of [...prompts, ...takeovers, ...approvals]) {
        const mainThread = mainThreads.get(request.agentId);
        if (mainThread !== undefined && request.threadId !== mainThread && !tasks.snapshot(request.agentId))
          unlisted.add(request.agentId);
      }
      return [...unlisted].sort().join("\n");
    },
    (agentIds) => {
      const tasks = input.tasks();
      if (!agentIds || !tasks) return;
      for (const agentId of agentIds.split("\n")) void tasks.loadTasks(agentId);
    },
  );
}

export function agentTakeoverTabIds(
  agents: readonly Pick<AgentProfile, "id" | "threadId">[],
  takeovers: readonly Pick<BrowserTakeoverRequest, "agentId" | "threadId" | "tabId">[],
): Record<string, string> {
  const agentThreads = new Map(agents.map((agent) => [agent.id, agent.threadId]));
  return Object.fromEntries(
    takeovers
      .filter((request) => agentThreads.get(request.agentId) === request.threadId)
      .map((request) => [request.agentId, request.tabId]),
  );
}
