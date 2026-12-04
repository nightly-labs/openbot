import {
  type ClearJevonianLogsInput,
  decodeJevonianJson,
  type QueryJevonianLogsInput,
  type SimulateJevonianInput,
  type TestJevonianDecisionInput,
  type UpdateAgentJevonianConfigInput,
  type UpdateJevonianConfigInput,
} from "@openbot/contracts/jevonian";
import { AGENT_JEVONIAN_CAPABILITY, JEVONIAN_ROUTES } from "@openbot/contracts/team-protocol/jevonian-v1";
import type { JevonianService } from "../../backend/jevonian-service";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin, requireVisibleBodyAgent } from "./request-helpers";

export async function routeJevonian(
  context: TeamApiRequestContext,
  jevonian: JevonianService | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  const routes = Object.values(JEVONIAN_ROUTES);
  if (method !== "POST" || !routes.some((route) => route === url.pathname)) return "unmatched";
  if (!jevonian || !capabilities.has(AGENT_JEVONIAN_CAPABILITY)) {
    throw new HttpError(400, "Jevonian routing is not enabled on this host.");
  }
  requireAdmin(member);
  const body = await readJson(request);

  if (url.pathname === JEVONIAN_ROUTES.state) {
    const snapshot = await jevonian.getStateSnapshot();
    return json(200, snapshot);
  }
  if (url.pathname === JEVONIAN_ROUTES.updateConfig) {
    const input = decodeJevonianJson<UpdateJevonianConfigInput>(body);
    return json(200, await jevonian.updateConfig(input));
  }
  if (url.pathname === JEVONIAN_ROUTES.updateAgentConfig) {
    requireVisibleBodyAgent(body, hiddenAgentIds);
    const input = decodeJevonianJson<UpdateAgentJevonianConfigInput>(body);
    return json(200, await jevonian.updateAgentConfig(input));
  }
  if (url.pathname === JEVONIAN_ROUTES.logs) {
    const input = decodeJevonianJson<QueryJevonianLogsInput>(body);
    if (input.agentId) requireVisibleBodyAgent({ agentId: input.agentId }, hiddenAgentIds);
    const response = jevonian.queryLogs(input);
    return json(200, {
      ...response,
      logs: response.logs.filter((entry) => !hiddenAgentIds.has(entry.agentId)),
    });
  }
  if (url.pathname === JEVONIAN_ROUTES.clearLogs) {
    const input = decodeJevonianJson<ClearJevonianLogsInput>(body);
    if (input.agentId) requireVisibleBodyAgent({ agentId: input.agentId }, hiddenAgentIds);
    return json(200, jevonian.clearLogs(input));
  }
  if (url.pathname === JEVONIAN_ROUTES.simulate) {
    const input = decodeJevonianJson<SimulateJevonianInput>(body);
    if (input.agentId) requireVisibleBodyAgent({ agentId: input.agentId }, hiddenAgentIds);
    return json(200, await jevonian.simulate(input));
  }
  if (url.pathname === JEVONIAN_ROUTES.testDecision) {
    const input = decodeJevonianJson<TestJevonianDecisionInput>(body);
    return json(200, await jevonian.testDecision(input));
  }
  return "unmatched";
}
