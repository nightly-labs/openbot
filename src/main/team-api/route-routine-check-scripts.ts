import {
  ROUTINE_CHECK_SCRIPTS_CAPABILITY,
  ROUTINE_CHECK_SCRIPTS_ROUTES,
} from "@openbot/contracts/team-protocol/routine-check-scripts-v1";
import { sourceText } from "@openbot/i18n/source";
import { RoutineInputError } from "@openbot/team-client/routine-schedule";
import type { TeamApiAgents, TeamApiRoutineRunPlaces } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin, requireListedAgent, requireVisibleBodyAgent, stringField } from "./request-helpers";

export async function routeRoutineCheckScripts(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "listAgents" | "updateRoutine">,
  records: Pick<TeamApiRoutineRunPlaces, "list" | "get"> | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST" || !Object.values(ROUTINE_CHECK_SCRIPTS_ROUTES).some((path) => path === url.pathname))
    return "unmatched";
  if (!records || !capabilities.has(ROUTINE_CHECK_SCRIPTS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.routineCheckScriptsUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  requireVisibleBodyAgent(body, hiddenAgentIds);
  const agentId = stringField(body, "agentId");
  requireListedAgent(agents, agentId);
  const owner = { kind: "agent", id: agentId } as const;
  if (url.pathname === ROUTINE_CHECK_SCRIPTS_ROUTES.list) {
    return json(200, {
      routines: records
        .list(owner)
        .flatMap((routine) =>
          routine.checkScript ? [{ routineId: routine.id, checkScript: routine.checkScript }] : [],
        ),
    });
  }
  const routineId = stringField(body, "routineId");
  const current = records.get(owner, routineId);
  if (!current) throw new HttpError(404, sourceText("error.backend.routineGone"));
  if (current.checkScript) {
    try {
      agents.updateRoutine({ agentId, routineId, checkScript: null }, { recordConversationEvent: false });
    } catch (error) {
      if (error instanceof RoutineInputError) throw new HttpError(400, error.message);
      throw error;
    }
  }
  return json(200, { routineId });
}
