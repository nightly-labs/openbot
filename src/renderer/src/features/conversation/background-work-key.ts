export function backgroundWorkKey(agentId: string, taskId: string | null): string {
  return taskId === null ? agentId : `${agentId}/${taskId}`;
}

export function agentsWithBackgroundWork(
  agentIds: readonly string[],
  backgroundWork: Record<string, number>,
): ReadonlySet<string> {
  const keys = Object.keys(backgroundWork);
  return new Set(agentIds.filter((agentId) => keys.some((key) => key === agentId || key.startsWith(`${agentId}/`))));
}
