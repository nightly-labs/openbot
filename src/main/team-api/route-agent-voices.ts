import {
  type AgentSummary,
  type AgentVoiceChanges,
  type AgentVoices,
  agentVoiceEntryOf,
  parseAgentVoiceChanges,
} from "@openbot/contracts/ipc";
import { AGENT_VOICES_CAPABILITY, AGENT_VOICES_ROUTES } from "@openbot/contracts/team-protocol/agent-voices-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAgentLevel } from "./request-helpers";

export async function routeAgentVoices(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "listAgents" | "updateAgent"> | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json } = context;
  if (method !== "POST" || !Object.values(AGENT_VOICES_ROUTES).some((path) => path === url.pathname))
    return "unmatched";
  if (!agents || !capabilities.has(AGENT_VOICES_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.agentVoicesUnsupported"));
  const body = await readJson(request);
  const snapshot = () => visibleAgentVoices(agentVoicesOf(agents.listAgents()), hiddenAgentIds);
  if (url.pathname === AGENT_VOICES_ROUTES.read) return json(200, snapshot());
  let input: AgentVoiceChanges;
  try {
    input = parseAgentVoiceChanges(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Invalid agent voices request.");
  }
  const known = new Set(agents.listAgents().map((agent) => agent.id));
  for (const entry of input.agents) {
    if (hiddenAgentIds.has(entry.agentId) || !known.has(entry.agentId))
      throw new HttpError(404, sourceText("error.team.agentNotFound"));
    requireAgentLevel(context, entry.agentId, "manage");
  }
  for (const entry of input.agents)
    await runCauseEffect(
      agents.updateAgent(
        { agentId: entry.agentId, liveVoice: entry.live, spokenVoice: entry.spoken },
        undefined,
        false,
      ),
    );
  return json(200, snapshot());
}

export function agentVoicesOf(agents: readonly AgentSummary[]): AgentVoices {
  return {
    agents: agents.flatMap((agent) => (agent.liveVoice || agent.spokenVoice ? [agentVoiceEntryOf(agent)] : [])),
  };
}

export function visibleAgentVoices(voices: AgentVoices, hiddenAgentIds: ReadonlySet<string>): AgentVoices {
  return { agents: voices.agents.filter((entry) => !hiddenAgentIds.has(entry.agentId)) };
}
