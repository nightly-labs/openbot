import { type AgentEvent, isAgentEvent } from "../ipc-agent-events";
import { isDynamicRecord } from "../runtime-values";

export const USAGE_LIMIT_EVENT_CAPABILITY = "usage-limit-event-v1";

export type UsageLimitReachedEvent = Extract<AgentEvent, { type: "usage-limit-reached" }>;

export function usageLimitReachedEvent(input: unknown): UsageLimitReachedEvent | null {
  if (!isDynamicRecord(input) || input.type !== "usage-limit-reached") return null;
  if (!isAgentEvent(input) || input.type !== "usage-limit-reached") throw new Error("Invalid usage limit event.");
  const { agentId, provider, resetsAt, agentCount } = input;
  return { type: "usage-limit-reached", agentId, provider, resetsAt, agentCount };
}
