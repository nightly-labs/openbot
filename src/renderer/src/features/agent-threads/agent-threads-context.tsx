import { MAIN_THREAD_ID } from "@openbot/ui/features/conversation/threads/thread-types";
import { createScopeGuard } from "../../scope-lifetime";
import { createSimpleContext } from "../../simple-context";
import { useAgentTasks } from "../agent-tasks/agent-tasks-context";
import { useAgents } from "../agents/agents-context";
import { createAgentConversationAccess, desktopAgentMessageDeleteAccess } from "../conversation/message-delete-access";
import { useServers } from "../servers/servers-context";
import { createAgentThreadTabs } from "./agent-thread-tabs";

const AgentThreads = createSimpleContext({
  name: "AgentThreads",
  init: () => {
    const { activeServerId, activeServer } = useServers();
    const { activeAgentId, agentList } = useAgents();
    const access = createAgentConversationAccess(desktopAgentMessageDeleteAccess(activeServer));
    const tasks = useAgentTasks();
    const tabs = createAgentThreadTabs({ serverId: activeServerId, activeAgentId, tasks });
    const scopeIsCurrent = createScopeGuard();
    return {
      ...tabs,
      ...access,
      async openConversation(agentId: string, threadId: string) {
        const main = agentList().find((agent) => agent.id === agentId)?.threadId === threadId;
        const entry =
          !main && tasks.available()
            ? await tasks.findThread(agentId, (task) => task.threadId === threadId)
            : undefined;
        if (!scopeIsCurrent()) return;
        if (!entry) tabs.open(agentId, MAIN_THREAD_ID);
        else if (entry.routineId) await tabs.openRoutine(entry, access.canChat(agentId));
        else if (entry.state !== "closed") tabs.open(agentId, entry.id);
      },
    };
  },
});

export const AgentThreadsProvider = AgentThreads.provider;
export const useAgentThreads = AgentThreads.use;
