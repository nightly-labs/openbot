import type { AvatarMood } from "@openbot/brand/bloub-avatar-motion";
import type { AgentEvent, TeamRealtimeEvent } from "@openbot/contracts/ipc";

export type MobileAgentWaitReason = "question" | "approval" | "takeover";

export interface MobileAgentWait {
  reason: MobileAgentWaitReason;
  detail: string | null;
}

export interface MobileAgentActivity {
  agentId?: string;
  turnId: string | null;
  threadId?: string;
  phase: "working" | "responding" | "waiting";
  detail: string | null;
  reason?: MobileAgentWaitReason;
  background?: true;
}

export type MobileAgentActivities = Record<string, MobileAgentActivity>;

export function openTurnActivity(
  activity: MobileAgentActivity | undefined,
  conversation: { activeTurnId: string | null; messages: readonly { turnId?: string | null }[] } | undefined,
): MobileAgentActivity | undefined {
  const turnId = activity?.turnId;
  if (!turnId) return activity?.background ? undefined : activity;
  if (!conversation || conversation.activeTurnId === turnId) return activity;
  return conversation.messages.some((message) => message.turnId === turnId) ? undefined : activity;
}

export function agentActivityMood(activity: MobileAgentActivity | undefined): AvatarMood {
  if (!activity) return "idle";
  return activity.phase === "waiting" ? "waiting" : "working";
}

export const WAIT_RANK = { approval: 0, takeover: 1, question: 2 } as const satisfies Record<
  MobileAgentWaitReason,
  number
>;

function sameActivity(left: MobileAgentActivity | undefined, right: MobileAgentActivity) {
  return (
    left !== undefined &&
    left.agentId === right.agentId &&
    left.turnId === right.turnId &&
    left.threadId === right.threadId &&
    left.phase === right.phase &&
    left.detail === right.detail &&
    left.reason === right.reason &&
    left.background === right.background
  );
}

function withActivity(current: MobileAgentActivities, agentId: string, activity: MobileAgentActivity) {
  return sameActivity(current[agentId], activity) ? current : { ...current, [agentId]: activity };
}

function sameActivities(left: MobileAgentActivities, right: MobileAgentActivities) {
  const keys = Object.keys(right);
  return (
    keys.length === Object.keys(left).length &&
    keys.every((key) => {
      const activity = right[key];
      return activity !== undefined && (left[key] === activity || sameActivity(left[key], activity));
    })
  );
}

const BACKGROUND_ACTIVITY: MobileAgentActivity = { turnId: null, phase: "working", detail: null, background: true };

function withBackground(activity: MobileAgentActivity | undefined): MobileAgentActivity {
  return activity ? { ...activity, background: true } : BACKGROUND_ACTIVITY;
}

function keepBackgroundWork(current: MobileAgentActivities, next: MobileAgentActivities): MobileAgentActivities {
  let kept = next;
  for (const [agentId, activity] of Object.entries(current)) {
    if (activity.background && !next[agentId]?.background) kept = { ...kept, [agentId]: withBackground(next[agentId]) };
  }
  return kept;
}

export function reduceAgentActivity(
  current: MobileAgentActivities,
  event: AgentEvent | TeamRealtimeEvent,
): MobileAgentActivities {
  const next = reduceTurnActivity(current, event);
  if (next === current || event.type === "runtime-snapshot" || event.type === "agents-changed") return next;
  const kept = keepBackgroundWork(current, next);
  return sameActivities(current, kept) ? current : kept;
}

function reduceTurnActivity(
  current: MobileAgentActivities,
  event: AgentEvent | TeamRealtimeEvent,
): MobileAgentActivities {
  if (event.type === "runtime-snapshot") {
    const next: MobileAgentActivities = {};
    for (const turn of event.snapshot.activeTurns) {
      const previous = current[turn.agentId];
      const kept = previous?.turnId === turn.turnId && previous.phase !== "waiting" ? previous : undefined;
      next[turn.agentId] =
        kept && !kept.background
          ? kept
          : {
              turnId: turn.turnId,
              threadId: turn.threadId,
              phase: kept?.phase ?? "working",
              detail: kept?.detail ?? null,
            };
    }
    for (const work of event.snapshot.work) {
      if (work.status === "failed") continue;
      next[work.agentId] ??= { turnId: work.turnId, phase: "working", detail: null };
    }
    const waits = [
      ...event.snapshot.pendingApprovals.map((request) => ({
        request,
        reason: "approval" as const,
        detail: approvalDetail(request),
      })),
      ...event.snapshot.pendingBrowserTakeovers.map((request) => ({
        request,
        reason: "takeover" as const,
        detail: null,
      })),
      ...event.snapshot.pendingPrompts.map((request) => ({
        request,
        reason: "question" as const,
        detail: questionDetail(request.questions),
      })),
    ];
    for (const { request, reason, detail } of waits) {
      next[request.agentId] = {
        turnId: request.turnId,
        threadId: request.threadId,
        phase: "waiting",
        detail,
        reason,
      };
    }
    for (const work of event.snapshot.backgroundWork ?? []) next[work.agentId] = withBackground(next[work.agentId]);
    return sameActivities(current, next) ? current : next;
  }
  if (event.type === "agent-tasks-changed") {
    const { agentId, tasks } = event.snapshot;
    const activity = current[agentId];
    if (!activity?.turnId || !tasks.some((task) => task.activeTurnId === activity.turnId)) return current;
    const next = { ...current };
    delete next[agentId];
    return next;
  }
  if (event.type === "agents-changed") {
    const ids = new Set(event.agents.map((agent) => agent.id));
    if (Object.keys(current).every((id) => ids.has(id))) return current;
    return Object.fromEntries(Object.entries(current).filter(([id]) => ids.has(id)));
  }
  if (event.type === "turn-started" || event.type === "turn-progress" || event.type === "conversation-delta") {
    const previous = current[event.agentId];
    const responding = event.type === "conversation-delta" && event.itemType !== "commentary";
    if (responding && previous?.turnId === event.turnId && previous.phase === "responding") return current;
    if (event.type === "conversation-delta" && !responding && previous?.turnId === event.turnId) return current;
    return withActivity(current, event.agentId, {
      turnId: event.turnId,
      threadId: event.threadId,
      phase: responding ? "responding" : "working",
      detail:
        event.type === "turn-progress" ? event.detail : previous?.turnId === event.turnId ? previous.detail : null,
    });
  }
  if (event.type === "conversation") {
    const { agentId, activeTurnId, messages } = event.snapshot;
    if (!activeTurnId) {
      if (!current[agentId]) return current;
      const next = { ...current };
      delete next[agentId];
      return next;
    }
    const previous = current[agentId];
    const responding = messages.some(
      (message) =>
        message.turnId === activeTurnId &&
        message.author === "assistant" &&
        message.itemType !== "commentary" &&
        message.itemType !== "plan" &&
        message.itemType !== "subagents" &&
        message.status === "streaming" &&
        message.text.trim().length > 0,
    );
    const kept = previous?.turnId === activeTurnId ? previous : undefined;
    const threadId = event.snapshot.threadId ?? kept?.threadId;
    return withActivity(current, agentId, {
      turnId: activeTurnId,
      ...(threadId ? { threadId } : {}),
      phase: responding ? "responding" : (kept?.phase ?? "working"),
      detail: kept?.detail ?? null,
      ...(!responding && kept?.reason ? { reason: kept.reason } : {}),
    });
  }
  if (event.type === "turn-completed") {
    if (current[event.agentId]?.turnId !== event.turnId) return current;
    const next = { ...current };
    delete next[event.agentId];
    return next;
  }
  if (event.type === "prompt" || event.type === "approval" || event.type === "browser-takeover-requested") {
    const request = event.type === "approval" ? event.approval : event.type === "prompt" ? event : event.request;
    const reason = event.type === "approval" ? "approval" : event.type === "prompt" ? "question" : "takeover";
    const detail =
      event.type === "approval"
        ? approvalDetail(event.approval)
        : event.type === "prompt"
          ? questionDetail(event.questions)
          : null;
    const previous = current[request.agentId];
    const kept: MobileAgentWait =
      previous?.phase === "waiting" &&
      previous.turnId === request.turnId &&
      previous.reason &&
      WAIT_RANK[previous.reason] > WAIT_RANK[reason]
        ? { reason: previous.reason, detail: previous.detail }
        : { reason, detail };
    return withActivity(current, request.agentId, {
      turnId: request.turnId,
      threadId: request.threadId,
      phase: "waiting",
      detail: kept.detail,
      reason: kept.reason,
    });
  }
  if (event.type === "agent-input-resolved") {
    const activity = current[event.agentId];
    if (activity) {
      return withActivity(current, event.agentId, {
        ...(activity.agentId ? { agentId: activity.agentId } : {}),
        turnId: activity.turnId,
        ...(activity.threadId ? { threadId: activity.threadId } : {}),
        phase: "working",
        detail: null,
      });
    }
  }
  return current;
}

function questionDetail(questions: readonly { question: string }[]): string | null {
  return questions[0]?.question.trim() || null;
}

function approvalDetail(approval: {
  command: string | null;
  reason: string | null;
  permissions: object | null;
}): string | null {
  const command = approval.command?.trim() || null;
  const reason = approval.reason?.trim() || null;
  return approval.permissions ? reason || command : command || reason;
}
