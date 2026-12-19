import {
  agentMemoryAppConfig,
  agentMemoryChoice,
  type ClientAgentSummary,
  LOCAL_SERVER_ID,
  type OpenBotDesktopApi,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import type { AgentMemorySourceApi, AgentMemorySourceRelay } from "@openbot/ui/features/conversation/AgentMemorySource";

type MemorySourceCalls = Pick<
  OpenBotDesktopApi["agent"],
  | "getAgentMemorySource"
  | "updateAgentMemorySource"
  | "signInMcpServer"
  | "testMcpServer"
  | "saveMcpServer"
  | "onScopedEvent"
  | "mcpSignInRelay"
  | "openMcpSignInRelay"
  | "completeMcpSignInRelay"
  | "cancelMcpSignIn"
>;

const SIGN_IN_RELAY_POLL_MS = 1_000;

async function followSignInRelay(
  calls: MemorySourceCalls,
  url: string,
  serverId: string,
  waiting: () => boolean,
  onRelay: (relay: AgentMemorySourceRelay | null) => void,
): Promise<void> {
  let shown: string | null = null;
  while (waiting()) {
    const page = await calls.mcpSignInRelay({ url }, serverId).catch(() => null);
    if (!waiting()) return;
    const key = page ? `${page.authorizeHost}|${page.url}|${page.listening}|${page.pasteable}` : null;
    if (key !== shown) {
      shown = key;
      onRelay(
        page
          ? {
              page,
              open: () => calls.openMcpSignInRelay({ url }, serverId),
              paste: (address) => calls.completeMcpSignInRelay({ url, address }, serverId),
              cancel: () => void calls.cancelMcpSignIn({ url }, serverId).catch(() => undefined),
            }
          : null,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, SIGN_IN_RELAY_POLL_MS));
  }
}

export function memorySourcePort(): MemorySourceCalls {
  return window.openbot.agent;
}

export function memorySourceChanges(agentId: string, listener: () => void) {
  let seen: string | undefined;
  return (agents: readonly ClientAgentSummary[]) => {
    const agent = agents.find((row) => row.id === agentId);
    if (!agent) return;
    const choice = `${agentMemoryChoice(agent)}:${agent.memorySource?.mcpServerId ?? ""}:${agent.memorySource?.bankId ?? ""}`;
    if (seen !== undefined && seen !== choice) listener();
    seen = choice;
  };
}

export function desktopMemorySourceApi(
  calls: MemorySourceCalls,
  serverId: string | undefined,
  selfHosted = false,
): AgentMemorySourceApi {
  const mcpServerId = serverId ?? LOCAL_SERVER_ID;
  return {
    read: (agentId) => calls.getAgentMemorySource(agentId, serverId),
    update: (input) => calls.updateAgentMemorySource(input, serverId),
    signIn: async (app, agentId, onRelay) => {
      const config = agentMemoryAppConfig(app, agentId);
      let waiting = true;
      if (serverId && onRelay) void followSignInRelay(calls, config.url, serverId, () => waiting, onRelay);
      try {
        const result = await calls.signInMcpServer({ config }, mcpServerId);
        if (result.error !== null)
          throw new Error(result.error.trim() || sourceText("error.backend.mcpAccessUnconfirmed"));
      } finally {
        waiting = false;
        onRelay?.(null);
      }
      await calls.saveMcpServer({ config }, mcpServerId);
      return config.id;
    },
    ...(selfHosted
      ? {
          connectSelfHosted: async (app, agentId, connection) => {
            const config = agentMemoryAppConfig(app, agentId, {
              url: connection.url,
              apiKey: connection.apiKey,
            });
            if (connection.keepApiKey) return config.id;
            const result = await calls.testMcpServer({ config }, mcpServerId);
            if (connection.isCancelled?.()) return config.id;
            if (result.error !== null)
              throw new Error(result.error.trim() || sourceText("error.backend.mcpAccessUnconfirmed"));
            await calls.saveMcpServer({ config }, mcpServerId);
            return config.id;
          },
        }
      : {}),
    cancelSignIn: (app, agentId) => {
      const { url } = agentMemoryAppConfig(app, agentId);
      void calls.cancelMcpSignIn({ url }, mcpServerId).catch(() => undefined);
    },
    subscribe: (agentId, listener) => {
      const changed = memorySourceChanges(agentId, listener);
      return calls.onScopedEvent((scoped) => {
        if (scoped.serverId === mcpServerId && scoped.event.type === "agents-changed") changed(scoped.event.agents);
      });
    },
  };
}
