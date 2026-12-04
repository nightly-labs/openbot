import type { JevonianCalls } from "@openbot/ui/features/jevonian/JevonianPanel";

export function desktopJevonianCalls(serverId?: string): JevonianCalls {
  const agent = window.openbot.agent;
  return {
    getState: () => agent.getJevonianState(serverId),
    updateConfig: (input) => agent.updateJevonianConfig(input, serverId),
    updateAgentConfig: (input) => agent.updateAgentJevonianConfig(input, serverId),
    getLogs: (input) => agent.getJevonianLogs(input, serverId),
    clearLogs: (input) => agent.clearJevonianLogs(input, serverId),
    simulate: (input) => agent.simulateJevonianRouting(input, serverId),
    testDecision: (input) => agent.testJevonianDecision(input, serverId),
  };
}
