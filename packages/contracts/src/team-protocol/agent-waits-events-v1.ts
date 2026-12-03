import { isDynamicRecord } from "../runtime-values";
import { identifier } from "./admin-wire";

export const AGENT_WAITS_EVENTS_CAPABILITY = "agent-waits-events-v1";

export type AgentWaitsInvalidatedEvent = { type: "waits-invalidated"; agentId: string };

export function agentWaitsInvalidatedEvent(value: unknown): AgentWaitsInvalidatedEvent | null {
  if (!isDynamicRecord(value) || value.type !== "waits-invalidated") return null;
  const agentId = identifier(value.agentId);
  if (typeof agentId !== "string") throw new Error("Invalid agent waits event.");
  return { type: "waits-invalidated", agentId };
}
