export const LARGE_AGENT_LISTS_CAPABILITY = "large-agent-lists-v1";

export const AGENT_LIST_LIMIT_WITHOUT_LARGE_LISTS = 100;

export const LARGE_AGENT_LISTS_CLOSE_REASON = "Update OpenBot to connect to this server";

export function needsLargeAgentLists(agentCount: number): boolean {
  return agentCount > AGENT_LIST_LIMIT_WITHOUT_LARGE_LISTS;
}
