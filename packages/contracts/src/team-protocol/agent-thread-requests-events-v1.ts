import { isIdentifier } from "../ipc-bounded-values";
import { isDynamicRecord } from "../runtime-values";
import {
  AGENT_THREAD_REQUESTS_LIMIT,
  type AgentThreadRequests,
  isAgentThreadRequests,
} from "./agent-thread-requests-v1";

export const AGENT_THREAD_REQUESTS_EVENTS_CAPABILITY = "agent-thread-requests-events-v1";

export interface AgentThreadRequestsEvent {
  type: "agent-thread-requests-changed";
  requests: AgentThreadRequests;
}

function withinLimits(requests: AgentThreadRequests): boolean {
  return (
    isIdentifier(requests.agentId) &&
    requests.threads.length <= AGENT_THREAD_REQUESTS_LIMIT &&
    requests.threads.every(
      (thread) => isIdentifier(thread.taskId) && thread.requests.length <= AGENT_THREAD_REQUESTS_LIMIT,
    )
  );
}

export function isAgentThreadRequestsWithinLimits(value: unknown): value is AgentThreadRequests {
  return isAgentThreadRequests(value) && withinLimits(value);
}

export function agentThreadRequestsEvent(value: unknown): AgentThreadRequestsEvent | null {
  if (!isDynamicRecord(value) || value.type !== "agent-thread-requests-changed") return null;
  if (!isAgentThreadRequestsWithinLimits(value.requests)) throw new Error("Invalid thread request change.");
  const { agentId, threads } = value.requests;
  return {
    type: "agent-thread-requests-changed",
    requests: {
      agentId,
      threads: threads.map(({ taskId, requests }) => ({
        taskId,
        requests: requests.map(({ messageId, recipientAgentId, status }) => ({ messageId, recipientAgentId, status })),
      })),
    },
  };
}
