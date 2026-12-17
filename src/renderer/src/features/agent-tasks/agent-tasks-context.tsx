import { AGENT_ACCESS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-access-v1";
import { AGENT_ARCHIVED_THREADS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-archived-threads-v1";
import { AGENT_IDLE_THREAD_ACTIONS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-idle-thread-actions-v1";
import { AGENT_THREAD_PAGES_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-pages-v1";
import { AGENT_THREAD_QUEUE_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-queue-v1";
import { MESSAGE_DELETE_CAPABILITY } from "@openbot/contracts/team-protocol/message-delete-v1";
import { MESSAGE_PINS_CAPABILITY } from "@openbot/contracts/team-protocol/message-pins-v1";
import { ROUTINE_CARDS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-cards-v1";
import { untrack } from "solid-js";
import { createSimpleContext } from "../../simple-context";
import { useAgents } from "../agents/agents-context";
import { createAgentChatAccess, desktopAgentLevels } from "../conversation/message-delete-access";
import { serverRoleCanAdminister } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";
import { agentTasksPort } from "./agent-tasks-port";
import { createAgentTasks } from "./agent-tasks-state";

const AgentTasks = createSimpleContext({
  name: "AgentTasks",
  init: () => {
    const { activeServer, activeServerId, activeServerSupportsCapability } = useServers();
    const { activeAgentId, agentStatus } = useAgents();
    const scopeServerId = untrack(activeServerId);
    const local = () => {
      const server = activeServer();
      return !server || server.kind === "local";
    };
    return createAgentTasks({
      port: () => agentTasksPort(scopeServerId),
      canChat: createAgentChatAccess({
        ...desktopAgentLevels,
        levelsServerId: () => {
          const server = activeServer();
          return server?.kind === "remote" &&
            !serverRoleCanAdminister(server) &&
            activeServerSupportsCapability(AGENT_ACCESS_CAPABILITY)
            ? server.id
            : null;
        },
      }),
      activeAgentId,
      queuedMessageMovable: () => local() || activeServerSupportsCapability("agent-queue-task-v1"),
      available: () => local() || activeServerSupportsCapability("agent-tasks-v1"),
      routineCards: () => local() || activeServerSupportsCapability(ROUTINE_CARDS_CAPABILITY),
      editable: () => local() || activeServerSupportsCapability("agent-threads-v1"),
      safeActions: () => local() || activeServerSupportsCapability(AGENT_IDLE_THREAD_ACTIONS_CAPABILITY),
      readable: () => local() || activeServerSupportsCapability("agent-thread-reads-v1"),
      branchable: () => local() || activeServerSupportsCapability("agent-thread-branches-v1"),
      filesAccepted: () => local() || activeServerSupportsCapability("agent-thread-files-v1"),
      repliable: () => local() || activeServerSupportsCapability("agent-thread-replies-v1"),
      messageDeletable: () => local() || activeServerSupportsCapability(MESSAGE_DELETE_CAPABILITY),
      pageable: () => local() || activeServerSupportsCapability(AGENT_THREAD_PAGES_CAPABILITY),
      aroundReadable: () => local() || activeServerSupportsCapability(MESSAGE_PINS_CAPABILITY),
      archivedPageable: () => local() || activeServerSupportsCapability(AGENT_ARCHIVED_THREADS_CAPABILITY),
      queuesListed: () => local() || activeServerSupportsCapability(AGENT_THREAD_QUEUE_CAPABILITY),
      reloadKey: () => {
        const server = activeServer();
        return `${server?.id ?? ""}:${server?.state ?? ""}:${agentStatus().phase}`;
      },
    });
  },
});

export const AgentTasksProvider = AgentTasks.provider;
export const useAgentTasks = AgentTasks.use;
