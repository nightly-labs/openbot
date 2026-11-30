import {
  HOST_AGENT_LIMIT_DEFAULT,
  type HostAdminDesktopApi,
  type HostAgentLimit,
  parseHostAgentLimitInput,
} from "@openbot/contracts/ipc";

export function createMockHostAgentLimit(
  agentCount: () => number,
): Pick<HostAdminDesktopApi, "getAgentLimit" | "setAgentLimit"> {
  let limit: number | null = null;
  const snapshot = (): HostAgentLimit => ({ limit, defaultLimit: HOST_AGENT_LIMIT_DEFAULT, agentCount: agentCount() });
  return {
    getAgentLimit: async () => snapshot(),
    setAgentLimit: async (input) => {
      limit = parseHostAgentLimitInput(input).limit;
      return snapshot();
    },
  };
}
