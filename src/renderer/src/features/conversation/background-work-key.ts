export function backgroundWorkKey(agentId: string, taskId: string | null): string {
  return taskId === null ? agentId : `${agentId}/${taskId}`;
}

export function agentBackgroundWorkKey(work: Record<string, number>, agentId: string): string | undefined {
  return Object.keys(work).find((key) => key === agentId || key.startsWith(`${agentId}/`));
}
