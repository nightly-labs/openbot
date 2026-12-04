import {
  canAdministerServer,
  type DashboardCard,
  type DashboardSnapshot,
  parseDashboardAction,
  type TeamRole,
  withoutDashboardAgents,
} from "@openbot/contracts/ipc";
import { DASHBOARD_CAPABILITY, DASHBOARD_ROUTES } from "@openbot/contracts/team-protocol/dashboard-v1";
import { sourceText } from "@openbot/i18n/source";
import { DashboardChangeRefused } from "../../backend/dashboard-store";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { DashboardActionCards } from "../dashboard-service";
import type { TeamApiDashboard } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAgentLevel } from "./request-helpers";

type AgentVisibility = (agentId: string) => boolean;

export function dashboardForMember(
  snapshot: DashboardSnapshot,
  role: TeamRole,
  hiddenAgentIds: ReadonlySet<string>,
  agentIds: () => ReadonlySet<string>,
): DashboardSnapshot {
  return withoutDashboardAgents(snapshot, dashboardAgentShown(role, hiddenAgentIds, agentIds));
}

function dashboardAgentShown(
  role: TeamRole,
  hiddenAgentIds: ReadonlySet<string>,
  agentIds: () => ReadonlySet<string>,
): AgentVisibility {
  const livingAgentIds = canAdministerServer(role) ? null : agentIds();
  return (agentId) => !hiddenAgentIds.has(agentId) && (livingAgentIds === null || livingAgentIds.has(agentId));
}

function requireCardAccess(
  context: TeamApiRequestContext,
  { card, before }: DashboardActionCards,
  shown: AgentVisibility,
) {
  const hidden = (candidate: DashboardCard | null) => candidate !== null && !shown(candidate.agentId);
  if (!shown(card.agentId) || hidden(before)) throw new HttpError(404, sourceText("error.backend.dashboardCardGone"));
  requireAgentLevel(context, card.agentId, "chat");
}

export async function routeDashboard(
  context: TeamApiRequestContext,
  dashboard: TeamApiDashboard | undefined,
  hiddenAgentIds: ReadonlySet<string>,
  agentIds: () => ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST" || !Object.values(DASHBOARD_ROUTES).some((path) => path === url.pathname)) return "unmatched";
  if (!dashboard || !capabilities.has(DASHBOARD_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.dashboardUnsupported"));
  const body = await readJson(request);
  const shown = dashboardAgentShown(member.role, hiddenAgentIds, agentIds);
  if (url.pathname === DASHBOARD_ROUTES.read) return json(200, withoutDashboardAgents(dashboard.snapshot(), shown));
  const action = parseDashboardAction(body);
  try {
    const snapshot = await runCauseEffect(
      dashboard.change(action, (cards) => requireCardAccess(context, cards, shown)),
    );
    return json(200, withoutDashboardAgents(snapshot, shown));
  } catch (error) {
    if (error instanceof DashboardChangeRefused)
      throw new HttpError(error.reason === "unknown-card" ? 404 : 400, error.message);
    throw error;
  }
}
