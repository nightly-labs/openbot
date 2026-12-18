import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_MEMORIES_CAPABILITY } from "@openbot/contracts/team-protocol/agent-memories-v1";
import { AGENT_MEMORY_ARCHIVE_CAPABILITY } from "@openbot/contracts/team-protocol/agent-memory-archive-v1";
import { sourceText } from "@openbot/i18n/source";
import {
  archiveAgentMemory,
  readAgentMemories,
  readAgentMemorySelection,
  readArchivedAgentMemories,
  restoreAgentMemory,
  setAgentMemoryInclusion,
} from "@openbot/team-client/team-api-requests";
import type { AgentService } from "../../backend/agent-service";
import { runCauseEffect } from "../../backend/effect-boundary";
import { decodeAgentMemory } from "../remote-agent-decoding";
import { decodeVoid } from "../remote-host-decoding";
import type { RemoteServerManager } from "../remote-server-manager";
import {
  parseAgentId,
  parseAgentMemoryArchive,
  parseCreateAgentMemory,
  parseDeleteAgentMemory,
  parseSetAgentMemoryInclusion,
  parseUpdateAgentMemory,
} from "./agent-inputs";
import type { IpcGroupHandlers } from "./define-ipc-group";
import { scopedHandler } from "./scoped-handler";

interface MemoryIpcDependencies {
  service: AgentService;
  remoteServers: RemoteServerManager;
}

export function memoryIpcHandlers({
  service,
  remoteServers,
}: MemoryIpcDependencies): Pick<IpcGroupHandlers, "agentMemories"> {
  return {
    agentMemories: {
      getMemorySelection: scopedHandler(parseAgentId, {
        local: (agentId) => service.getMemorySelection(agentId),
        remote: (agentId, serverId) =>
          runCauseEffect(
            readAgentMemorySelection(
              (method, path, decode, body) => remoteServers.request(serverId, path, decode, { method, body }),
              agentId,
              remoteServers.supportsCapability(serverId, AGENT_MEMORIES_CAPABILITY),
            ),
          ),
      }),
      setMemoryInclusion: scopedHandler(parseSetAgentMemoryInclusion, {
        local: (input) => service.setMemoryInclusion(input),
        remote: (input, serverId) =>
          runCauseEffect(
            setAgentMemoryInclusion(
              (method, path, decode, body) => remoteServers.request(serverId, path, decode, { method, body }),
              input,
            ),
          ),
      }),
      listMemories: scopedHandler(parseAgentId, {
        local: (agentId) => service.listMemories(agentId),
        remote: (agentId, serverId) =>
          runCauseEffect(
            readAgentMemories(
              (method, path, decode, body) => remoteServers.request(serverId, path, decode, { method, body }),
              agentId,
              remoteServers.supportsCapability(serverId, AGENT_MEMORIES_CAPABILITY),
            ),
          ),
      }),
      createMemory: scopedHandler(parseCreateAgentMemory, {
        local: (parsed) => service.createMemory(parsed),
        remote: (parsed, serverId) =>
          runCauseEffect(
            remoteServers.request(serverId, TEAM_API_ROUTES.agent.memories(parsed.agentId), decodeAgentMemory, {
              method: "POST",
              body: { text: parsed.text },
            }),
          ),
      }),
      updateMemory: scopedHandler(parseUpdateAgentMemory, {
        local: (parsed) => service.updateMemory(parsed),
        remote: (parsed, serverId) =>
          runCauseEffect(
            remoteServers.request(
              serverId,
              TEAM_API_ROUTES.agent.memory(parsed.agentId, parsed.memoryId),
              decodeAgentMemory,
              {
                method: "PATCH",
                body: { text: parsed.text },
              },
            ),
          ),
      }),
      deleteMemory: scopedHandler(parseDeleteAgentMemory, {
        local: (parsed) => service.deleteMemory(parsed),
        remote: (parsed, serverId) =>
          runCauseEffect(
            remoteServers.request(serverId, TEAM_API_ROUTES.agent.memory(parsed.agentId, parsed.memoryId), decodeVoid, {
              method: "DELETE",
            }),
          ),
      }),
      clearMemories: scopedHandler(parseAgentId, {
        local: (agentId) => service.clearMemories(agentId),
        remote: (agentId, serverId) =>
          runCauseEffect(
            remoteServers.request(serverId, TEAM_API_ROUTES.agent.memories(agentId), decodeVoid, { method: "DELETE" }),
          ),
      }),
      listArchivedMemories: scopedHandler(parseAgentId, {
        local: (agentId) => service.listArchivedMemories(agentId),
        remote: (agentId, serverId) => {
          if (!remoteServers.supportsCapability(serverId, AGENT_MEMORY_ARCHIVE_CAPABILITY)) return [];
          return runCauseEffect(
            readArchivedAgentMemories(
              (method, path, decode, body) => remoteServers.request(serverId, path, decode, { method, body }),
              agentId,
            ),
          );
        },
      }),
      archiveMemory: scopedHandler(parseAgentMemoryArchive, {
        local: (input) => service.archiveMemory(input),
        remote: (input, serverId) => {
          requireArchive(remoteServers, serverId);
          return runCauseEffect(
            archiveAgentMemory(
              (method, path, decode, body) => remoteServers.request(serverId, path, decode, { method, body }),
              input,
            ),
          );
        },
      }),
      restoreMemory: scopedHandler(parseAgentMemoryArchive, {
        local: (input) => service.restoreMemory(input),
        remote: (input, serverId) => {
          requireArchive(remoteServers, serverId);
          return runCauseEffect(
            restoreAgentMemory(
              (method, path, decode, body) => remoteServers.request(serverId, path, decode, { method, body }),
              input,
            ),
          );
        },
      }),
    },
  };
}

function requireArchive(remoteServers: RemoteServerManager, serverId: string): void {
  if (!remoteServers.supportsCapability(serverId, AGENT_MEMORY_ARCHIVE_CAPABILITY))
    throw new Error(sourceText("error.team.agentMemoryArchiveUnsupported"));
}
