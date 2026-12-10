import { isAgentProvider, PROVIDER_ID_PATTERN } from "../agent-providers";
import { type AgentEvent, isAgentEvent } from "../ipc-agent-events";
import { isDynamicRecord, isString } from "../runtime-values";

export const USAGE_LIMIT_EVENT_CAPABILITY = "usage-limit-event-v1";

export type UsageLimitReachedEvent = Extract<AgentEvent, { type: "usage-limit-reached" }>;

function unknownProvider(provider: unknown): boolean {
  return isString(provider) && PROVIDER_ID_PATTERN.test(provider) && !isAgentProvider(provider);
}

export function usageLimitReachedEvent(input: unknown): UsageLimitReachedEvent | null {
  if (!isDynamicRecord(input) || input.type !== "usage-limit-reached" || unknownProvider(input.provider)) return null;
  if (!isAgentEvent(input) || input.type !== "usage-limit-reached") throw new Error("Invalid usage limit event.");
  const { agentId, provider, resetsAt, agentCount } = input;
  return { type: "usage-limit-reached", agentId, provider, resetsAt, agentCount };
}
