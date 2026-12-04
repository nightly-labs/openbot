import { isIdentifier } from "../ipc-bounded-values";
import { isDynamicRecord } from "../runtime-values";

export const AGENT_THREAD_READS_EVENTS_CAPABILITY = "agent-thread-reads-events-v1";

export interface AgentThreadReadsEvent {
  type: "agent-thread-reads-changed";
  agentId: string;
}

export function agentThreadReadsEvent(value: unknown): AgentThreadReadsEvent | null {
  if (!isDynamicRecord(value) || value.type !== "agent-thread-reads-changed") return null;
  if (!isIdentifier(value.agentId)) throw new Error("Invalid thread reads change.");
  return { type: "agent-thread-reads-changed", agentId: value.agentId };
}
