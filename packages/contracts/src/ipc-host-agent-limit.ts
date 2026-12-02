import { INPUT_LIMITS } from "./input-limits";
import { integerInRange } from "./ipc-bounded-values";
import { isDynamicRecord } from "./runtime-values";

export const HOST_AGENT_LIMIT_DEFAULT = 100;
export const HOST_AGENT_LIMIT_MAX = INPUT_LIMITS.hostAgents;

export interface HostAgentLimit {
  limit: number | null;
  defaultLimit: number;
  agentCount: number;
}

export interface HostAgentLimitInput {
  limit: number | null;
}

export function isHostAgentLimit(value: unknown): value is number {
  return integerInRange(value, 1, HOST_AGENT_LIMIT_MAX);
}

export function decodeHostAgentLimit(value: unknown): HostAgentLimit {
  if (
    !isDynamicRecord(value) ||
    (value.limit !== null && !isHostAgentLimit(value.limit)) ||
    !isHostAgentLimit(value.defaultLimit) ||
    !integerInRange(value.agentCount, 0, Number.MAX_SAFE_INTEGER)
  )
    throw new Error("Invalid agent limit.");
  return { limit: value.limit, defaultLimit: value.defaultLimit, agentCount: value.agentCount };
}

export function parseHostAgentLimitInput(value: unknown): HostAgentLimitInput {
  if (!isDynamicRecord(value) || (value.limit !== null && !isHostAgentLimit(value.limit)))
    throw new Error("Invalid agent limit.");
  return { limit: value.limit };
}
