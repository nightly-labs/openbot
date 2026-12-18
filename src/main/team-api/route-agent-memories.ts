import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { AgentMemory } from "@openbot/contracts/ipc";
import {
  AGENT_MEMORIES_CAPABILITY,
  AGENT_MEMORIES_PAGE_ROUTE,
  AGENT_MEMORIES_PAGE_SIZE,
  AGENT_MEMORY_INCLUSION_ROUTE,
  AGENT_MEMORY_SELECTION_PAGE_ROUTE,
} from "@openbot/contracts/team-protocol/agent-memories-v1";
import {
  AGENT_MEMORY_ARCHIVE_CAPABILITY,
  AGENT_MEMORY_ARCHIVE_ROUTE,
  AGENT_MEMORY_ARCHIVED_PAGE_ROUTE,
  AGENT_MEMORY_ARCHIVED_PAGE_SIZE,
  AGENT_MEMORY_RESTORE_ROUTE,
} from "@openbot/contracts/team-protocol/agent-memory-archive-v1";
import { sourceText } from "@openbot/i18n/source";
import { AgentMemorySelectionError } from "../../backend/agent-memory-store";
import { parseSetAgentMemoryInclusion } from "../ipc/agent-inputs";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { AgentRouteTarget, RouteOutcome, TeamApiRequestContext } from "./request-context";
import { pathIdentifier, readJson, requireAgentLevel, stringField } from "./request-helpers";

export interface AgentMemoryRouteDependencies {
  agents: Pick<TeamApiAgents, "listMemories" | "createMemory" | "updateMemory" | "deleteMemory" | "clearMemories">;
}

function releasedMemory({ site: _site, ...memory }: AgentMemory): Omit<AgentMemory, "site"> {
  return memory;
}

export async function routeAgentMemories(
  context: TeamApiRequestContext,
  { agentId, action }: AgentRouteTarget,
  { agents }: AgentMemoryRouteDependencies,
): Promise<RouteOutcome> {
  const { method, request, json, empty } = context;

  if (action === "memories") {
    if (method === "GET") {
      return json(200, agents.listMemories(agentId).map(releasedMemory));
    }
    if (method === "POST") {
      const body = await readJson(request);
      return json(
        201,
        releasedMemory(
          agents.createMemory({
            agentId,
            text: stringField(body, "text", false, INPUT_LIMITS.agentMemoryText),
          }),
        ),
      );
    }
    if (method === "DELETE") {
      agents.clearMemories(agentId);
      return empty(204);
    }
  }
  const memoryMatch = action.match(/^memories\/([^/]+)$/);
  if (memoryMatch) {
    const memoryId = pathIdentifier(memoryMatch[1], "memoryId");
    if (method === "PATCH") {
      const body = await readJson(request);
      return json(
        200,
        releasedMemory(
          agents.updateMemory({
            agentId,
            memoryId,
            text: stringField(body, "text", false, INPUT_LIMITS.agentMemoryText),
          }),
        ),
      );
    }
    if (method === "DELETE") {
      agents.deleteMemory({ agentId, memoryId });
      return empty(204);
    }
  }

  return "unmatched";
}

export async function routeAgentMemoryPage(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "listMemories" | "listAgents" | "getMemorySelection" | "setMemoryInclusion">,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json } = context;
  if (
    method !== "POST" ||
    ![AGENT_MEMORIES_PAGE_ROUTE, AGENT_MEMORY_SELECTION_PAGE_ROUTE, AGENT_MEMORY_INCLUSION_ROUTE].includes(
      url.pathname,
    ) ||
    !capabilities.has(AGENT_MEMORIES_CAPABILITY)
  )
    return "unmatched";
  const body = await readJson(request);
  const agentId = stringField(body, "agentId");

  if (hiddenAgentIds.has(agentId) || !agents.listAgents().some((agent) => agent.id === agentId))
    throw new HttpError(404, sourceText("error.team.agentNotFound"));
  if (url.pathname === AGENT_MEMORY_INCLUSION_ROUTE) {
    requireAgentLevel(context, agentId, "manage");
    let input: ReturnType<typeof parseSetAgentMemoryInclusion>;
    try {
      input = parseSetAgentMemoryInclusion(body);
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : "Invalid memory inclusion request.");
    }
    agents.setMemoryInclusion(input);
    return json(200, {});
  }
  const after = body.after === null ? null : stringField(body, "after");
  if (url.pathname === AGENT_MEMORY_SELECTION_PAGE_ROUTE) {
    const state = agents.getMemorySelection(agentId);
    const remaining = state.selections
      .filter((entry) => after === null || entry.memoryId > after)
      .sort((left, right) => (left.memoryId < right.memoryId ? -1 : left.memoryId > right.memoryId ? 1 : 0));
    const selections = remaining.slice(0, AGENT_MEMORIES_PAGE_SIZE);
    return json(200, {
      agentId,
      selections,
      usedBytes: state.usedBytes,
      budgetBytes: state.budgetBytes,
      nextCursor: remaining.length > selections.length ? (selections.at(-1)?.memoryId ?? null) : null,
    });
  }
  const remaining = agents
    .listMemories(agentId)
    .filter((memory) => after === null || memory.id > after)
    .sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
  const memories = remaining.slice(0, AGENT_MEMORIES_PAGE_SIZE).map(releasedMemory);
  return json(200, {
    memories,
    nextCursor: remaining.length > memories.length ? (memories.at(-1)?.id ?? null) : null,
  });
}

export async function routeAgentMemoryArchive(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "listAgents" | "listArchivedMemories" | "archiveMemory" | "restoreMemory">,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json } = context;
  if (
    method !== "POST" ||
    ![AGENT_MEMORY_ARCHIVED_PAGE_ROUTE, AGENT_MEMORY_ARCHIVE_ROUTE, AGENT_MEMORY_RESTORE_ROUTE].includes(
      url.pathname,
    ) ||
    !capabilities.has(AGENT_MEMORY_ARCHIVE_CAPABILITY)
  )
    return "unmatched";
  const body = await readJson(request);
  const agentId = stringField(body, "agentId");
  if (hiddenAgentIds.has(agentId) || !agents.listAgents().some((agent) => agent.id === agentId))
    throw new HttpError(404, sourceText("error.team.agentNotFound"));
  if (url.pathname === AGENT_MEMORY_ARCHIVED_PAGE_ROUTE) {
    const after = body.after === null ? null : stringField(body, "after");
    const remaining = agents
      .listArchivedMemories(agentId)
      .filter((memory) => after === null || memory.id > after)
      .sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
    const memories = remaining.slice(0, AGENT_MEMORY_ARCHIVED_PAGE_SIZE);
    return json(200, {
      memories,
      nextCursor: remaining.length > memories.length ? (memories.at(-1)?.id ?? null) : null,
    });
  }
  requireAgentLevel(context, agentId, "manage");
  const input = { agentId, memoryId: stringField(body, "memoryId") };
  try {
    if (url.pathname === AGENT_MEMORY_ARCHIVE_ROUTE) agents.archiveMemory(input);
    else agents.restoreMemory(input);
  } catch (error) {
    if (error instanceof AgentMemorySelectionError) {
      if (error.code === "missing") throw new HttpError(404, error.message);
      if (error.code === "full") throw new HttpError(409, error.message);
    }
    throw error;
  }
  return json(200, {});
}
