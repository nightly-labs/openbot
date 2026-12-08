import {
  agentMemoryAppConfig,
  agentMemoryChoice,
  type ClientAgentSummary,
  LOCAL_SERVER_ID,
  type OpenBotDesktopApi,
} from "@openbot/contracts/ipc";
import type { AgentMemorySourceApi } from "@openbot/ui/features/conversation/AgentMemorySource";

type MemorySourceCalls = Pick<
  OpenBotDesktopApi["agent"],
  "getAgentMemorySource" | "updateAgentMemorySource" | "signInMcpServer" | "saveMcpServer" | "onScopedEvent"
>;

export function memorySourcePort(): MemorySourceCalls {
  return window.openbot.agent;
}

export function memorySourceChanges(agentId: string, listener: () => void) {
  let seen: string | undefined;
  return (agents: readonly ClientAgentSummary[]) => {
    const agent = agents.find((row) => row.id === agentId);
    if (!agent) return;
    const choice = `${agentMemoryChoice(agent)}:${agent.memorySource?.mcpServerId ?? ""}`;
    if (seen !== undefined && seen !== choice) listener();
    seen = choice;
  };
}

export function desktopMemorySourceApi(calls: MemorySourceCalls, serverId: string | undefined): AgentMemorySourceApi {
  const mcpServerId = serverId ?? LOCAL_SERVER_ID;
  return {
    read: (agentId) => calls.getAgentMemorySource(agentId, serverId),
    update: (input) => calls.updateAgentMemorySource(input, serverId),
    signIn: async (app, agentId) => {
      const config = agentMemoryAppConfig(app, agentId);
      const result = await calls.signInMcpServer({ config }, mcpServerId);
      if (result.error) throw new Error(result.error);
      await calls.saveMcpServer({ config }, mcpServerId);
      return config.id;
    },
    subscribe: (agentId, listener) => {
      const changed = memorySourceChanges(agentId, listener);
      return calls.onScopedEvent((scoped) => {
        if (scoped.serverId === mcpServerId && scoped.event.type === "agents-changed") changed(scoped.event.agents);
      });
    },
  };
}
