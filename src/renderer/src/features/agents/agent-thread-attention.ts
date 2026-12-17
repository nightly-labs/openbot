import { X_AGENT_LISTING_ID } from "@openbot/contracts/browser-extension-x";
import type { AgentApproval, AgentTask, BrowserTakeoverRequest } from "@openbot/contracts/ipc";
import { isAgentTaskListed, isAgentTaskOpen, taskApproval } from "@openbot/team-client/agent-tasks";
import type { AgentProfile } from "@openbot/ui/data";
import type { SidebarApproval, SidebarAttention } from "@openbot/ui/features/sidebar/sidebar-agent-states";
import type { SidebarAgentState } from "@openbot/ui/features/sidebar/sidebar-types";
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

type AgentThread = Pick<AgentProfile, "id" | "threadId" | "marketplaceSource">;

const opensNewestThread = (agent: AgentThread) => agent.marketplaceSource?.listingId === X_AGENT_LISTING_ID;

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
    if (main.pendingPrompts[agentId] || main.pendingApprovals[agentId]) continue;
    const task = waitingTasks(tasks, agentId, waits)[0];
    if (!task) continue;
    const takeover = waits.takeovers.find((request) => onTaskThread(task, request));
    pendingPrompts[agentId] =
      waits.prompts.find((request) => onTaskThread(task, request)) ??
      (takeover && { type: "browser-takeover-requested", request: takeover });
    pendingApprovals[agentId] = taskApproval(task, waits.approvals);
  }
  return {
    pendingPrompts: { ...pendingPrompts, ...main.pendingPrompts },
    pendingApprovals: { ...pendingApprovals, ...main.pendingApprovals },
  };
}

export function waitingSideThread(
  tasks: AgentTasks | undefined,
  agent: AgentThread | undefined,
  waits: ThreadWaits,
): AgentTask | undefined {
  if (!agent || !tasks?.available() || mainThreadWaits(agent, waits)) return undefined;
  return waitingTasks(tasks, agent.id, waits)[0];
}

function mainThreadWaits(agent: AgentThread, waits: ThreadWaits): boolean {
  const inMainThread = (request: { agentId: string; threadId?: string | undefined }) =>
    request.agentId === agent.id && request.threadId === agent.threadId;
  return waits.prompts.some(inMainThread) || waits.takeovers.some(inMainThread) || waits.approvals.some(inMainThread);
}

function unreadSideThread(
  tasks: AgentTasks,
  agentId: string,
  state: SidebarAgentState | undefined,
): AgentTask | undefined {
  if (state?.kind !== "unread" || !state.inThreads) return undefined;
  return (tasks.snapshot(agentId)?.tasks ?? [])
    .filter((task) => tasks.unreadCount(task) > 0)
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0];
}

function newestSideThread(tasks: AgentTasks, agent: AgentThread, waits: ThreadWaits): AgentTask | undefined {
  if (!opensNewestThread(agent) || mainThreadWaits(agent, waits)) return undefined;
  return (tasks.snapshot(agent.id)?.tasks ?? [])
    .filter((task) => isAgentTaskOpen(task) && isAgentTaskListed(task))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0];
}

export function sideThreadToOpen(
  tasks: AgentTasks | undefined,
  agent: AgentThread | undefined,
  waits: ThreadWaits,
  state: SidebarAgentState | undefined,
): AgentTask | undefined {
  if (!agent || !tasks?.available()) return undefined;
  return (
    waitingSideThread(tasks, agent, waits) ??
    newestSideThread(tasks, agent, waits) ??
    unreadSideThread(tasks, agent.id, state)
  );
}

export function createNewestThreadLoading(input: {
  tasks: () => AgentTasks | undefined;
  agents: () => readonly AgentThread[];
}): void {
  const requested = new Set<string>();
  createEffect(
    () => {
      const tasks = input.tasks();
      if (!tasks?.available()) return;
      const ids = input
        .agents()
        .filter((agent) => opensNewestThread(agent) && !tasks.snapshot(agent.id))
        .map((agent) => agent.id);
      return { tasks, ids };
    },
    (pending) => {
      if (!pending) return;
      const { tasks, ids } = pending;
      for (const agentId of ids) {
        if (requested.has(agentId)) continue;
        requested.add(agentId);
        void tasks.loadTasks(agentId).finally(() => requested.delete(agentId));
      }
    },
  );
}

export function createSideThreadWaitLoading(input: {
  tasks: () => AgentTasks | undefined;
  agents: () => readonly AgentThread[];
  waits: () => ThreadWaits;
}): void {
  const requested = new Set<string>();
  createEffect(
    () => {
      const tasks = input.tasks();
      if (!tasks?.available()) return;
      const { prompts, takeovers, approvals } = input.waits();
      if (!prompts.length && !takeovers.length && !approvals.length) return;
      const mainThreads = new Map(input.agents().map((agent) => [agent.id, agent.threadId]));
      const unlisted = new Set<string>();
      for (const request of [...prompts, ...takeovers, ...approvals]) {
        const mainThread = mainThreads.get(request.agentId);
        if (mainThread === undefined || request.threadId === undefined || request.threadId === mainThread) continue;
        const listed = tasks.snapshot(request.agentId)?.tasks.some((task) => task.threadId === request.threadId);
        if (!listed) unlisted.add(`${request.agentId}\u0000${request.threadId}`);
      }
      return { tasks, unlisted };
    },
    (pending) => {
      for (const pair of requested) if (!pending?.unlisted.has(pair)) requested.delete(pair);
      if (!pending) return;
      const { tasks, unlisted } = pending;
      const pairsByAgent = new Map<string, string[]>();
      for (const pair of unlisted) {
        if (requested.has(pair)) continue;
        requested.add(pair);
        const agentId = pair.slice(0, pair.indexOf("\u0000"));
        pairsByAgent.set(agentId, [...(pairsByAgent.get(agentId) ?? []), pair]);
      }
      for (const [agentId, agentPairs] of pairsByAgent)
        void tasks.loadTasks(agentId).then((loaded) => {
          if (!loaded) for (const pair of agentPairs) requested.delete(pair);
        });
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
