import { parseMeetModelRequest } from "@openbot/contracts/ipc";
import { AGENT_MEET_MODEL_CAPABILITY, MEET_MODEL_ROUTE } from "@openbot/contracts/team-protocol/agent-meet-model-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeMeetModel(context: TeamApiRequestContext, agents: TeamApiAgents): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST" || url.pathname !== MEET_MODEL_ROUTE) return "unmatched";
  requireAdmin(member);
  if (!agents.meetEnabled || !agents.meetModelSettings || !capabilities.has(AGENT_MEET_MODEL_CAPABILITY))
    throw new HttpError(400, sourceText("status.agent.meetDisabled"));
  const body = await readJson(request);
  let input: ReturnType<typeof parseMeetModelRequest>;
  try {
    input = parseMeetModelRequest(body);
  } catch {
    throw new HttpError(400, sourceText("error.team.requestFailed"));
  }
  const result = await runCauseEffect(agents.meetModelSettings(input)).catch((error: unknown) => {
    if (
      error instanceof Error &&
      [
        sourceText("status.agent.meetMissing"),
        sourceText("status.agent.meetModelUnavailable"),
        sourceText("status.agent.meetDisabled"),
      ].includes(error.message)
    )
      throw new HttpError(409, error.message);
    throw error;
  });
  return json(200, result);
}
