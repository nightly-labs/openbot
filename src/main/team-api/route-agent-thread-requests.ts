import {
  AGENT_THREAD_REQUESTS_CAPABILITY,
  AGENT_THREAD_REQUESTS_ROUTES,
  agentThreadRequestsOf,
} from "@openbot/contracts/team-protocol/agent-thread-requests-v1";
import { sourceText } from "@openbot/i18n/source";
import type { TeamApiAgentTasks } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAgentLevel, requireListedAgent, stringField } from "./request-helpers";

export async function routeAgentThreadRequests(
  context: TeamApiRequestContext,
  tasks: TeamApiAgentTasks | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json } = context;
  if (method !== "POST" || url.pathname !== AGENT_THREAD_REQUESTS_ROUTES.list) return "unmatched";
  if (!tasks || !capabilities.has(AGENT_THREAD_REQUESTS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.threadRequestsUnsupported"));
  const agentId = stringField(await readJson(request), "agentId");
  if (hiddenAgentIds.has(agentId)) throw new HttpError(404, sourceText("error.team.agentNotFound"));
  requireListedAgent(tasks, agentId);
  requireAgentLevel(context, agentId, "chat");
  return json(200, agentThreadRequestsOf(tasks.listTasks(agentId)));
}
