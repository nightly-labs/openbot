import type { AgentEvent } from "../ipc-agent-events";
import { isIdentifier } from "../ipc-bounded-values";
import { isDynamicRecord, isString } from "../runtime-values";

export const SIDE_THREAD_TURN_CAPABILITY = "side-thread-turn-v1";

type TurnOrigin = "user" | "routine" | "agent" | "unknown";

export interface SideThreadTurnCompletedEvent {
  type: "side-thread-turn-completed";
  agentId: string;
  threadId: string;
  taskId: string;
  turnId: string;
  status: string;
  origin?: TurnOrigin;
  answersUser?: true;
}

function isTurnOrigin(value: unknown): value is TurnOrigin {
  return value === "user" || value === "routine" || value === "agent" || value === "unknown";
}

export function sideThreadTurnEvent(value: unknown): SideThreadTurnCompletedEvent | null {
  if (!isDynamicRecord(value) || value.type !== "side-thread-turn-completed") return null;
  if (
    !isString(value.agentId) ||
    !isString(value.threadId) ||
    !isIdentifier(value.taskId) ||
    !isString(value.turnId) ||
    !isString(value.status) ||
    (value.origin !== undefined && !isTurnOrigin(value.origin)) ||
    (value.answersUser !== undefined && value.answersUser !== true)
  )
    throw new Error("Invalid side thread turn completion.");
  return {
    type: "side-thread-turn-completed",
    agentId: value.agentId,
    threadId: value.threadId,
    taskId: value.taskId,
    turnId: value.turnId,
    status: value.status,
    ...(value.origin === undefined ? {} : { origin: value.origin }),
    ...(value.answersUser === true ? { answersUser: true as const } : {}),
  };
}

export function sideThreadTurnForPeer(
  event: Extract<AgentEvent, { type: "thread-turn-completed" }>,
): SideThreadTurnCompletedEvent | null {
  if (event.routine) return null;
  const { agentId, threadId, turnId, status, origin, answersUser } = event.turn;
  return {
    type: "side-thread-turn-completed",
    agentId,
    threadId,
    taskId: event.taskId,
    turnId,
    status,
    ...(origin === undefined ? {} : { origin }),
    ...(answersUser ? { answersUser } : {}),
  };
}

export function sideThreadTurnToCurrent(
  event: SideThreadTurnCompletedEvent,
): Extract<AgentEvent, { type: "thread-turn-completed" }> {
  const { agentId, threadId, taskId, turnId, status, origin, answersUser } = event;
  return {
    type: "thread-turn-completed",
    taskId,
    routine: false,
    turn: {
      type: "turn-completed",
      agentId,
      threadId,
      turnId,
      status,
      ...(origin === undefined ? {} : { origin }),
      ...(answersUser ? { answersUser } : {}),
    },
  };
}
