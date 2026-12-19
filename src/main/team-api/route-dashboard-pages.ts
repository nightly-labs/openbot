import {
  canAdministerServer,
  type DashboardPage,
  parseDashboardPageAction,
  parseDashboardPageImport,
  parseDashboardPageRead,
} from "@openbot/contracts/ipc";
import {
  DASHBOARD_PAGE_IMPORT_CAPABILITY,
  DASHBOARD_PAGES_CAPABILITY,
  DASHBOARD_PAGES_ROUTES,
} from "@openbot/contracts/team-protocol/dashboard-pages-v1";
import { sourceText } from "@openbot/i18n/source";
import { DashboardPageChangeRefused } from "../../backend/dashboard-pages-store";
import { runCauseEffect } from "../../backend/effect-boundary";
import { DashboardPagePublishUnavailable } from "../dashboard-pages-service";
import type { TeamApiDashboardPages } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin, requireAgentLevel } from "./request-helpers";
import { dashboardAgentShown } from "./route-dashboard";

export async function routeDashboardPages(
  context: TeamApiRequestContext,
  pages: TeamApiDashboardPages | undefined,
  hiddenAgentIds: ReadonlySet<string>,
  agentIds: () => ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST" || !Object.values(DASHBOARD_PAGES_ROUTES).some((path) => path === url.pathname))
    return "unmatched";
  if (!pages || !capabilities.has(DASHBOARD_PAGES_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.dashboardPagesUnsupported"));
  const body = await readJson(request);
  const shown = dashboardAgentShown(member.role, hiddenAgentIds, agentIds);
  const options = { keep: shown, canPublish: canAdministerServer(member.role) && pages.canPublish() };
  if (url.pathname === DASHBOARD_PAGES_ROUTES.list) return json(200, pages.list(options));
  if (url.pathname === DASHBOARD_PAGES_ROUTES.read)
    return json(200, { page: pages.read(parseDashboardPageRead(body).pageId, shown) });
  try {
    if (url.pathname === DASHBOARD_PAGES_ROUTES.import) {
      if (!capabilities.has(DASHBOARD_PAGE_IMPORT_CAPABILITY))
        throw new HttpError(400, sourceText("error.team.dashboardPagesUnsupported"));
      requireAdmin(member);
      const input = parseDashboardPageImport(body);
      if (!shown(input.agentId) || !agentIds().has(input.agentId))
        throw new HttpError(404, sourceText("error.team.agentNotFound"));
      requireAgentLevel(context, input.agentId, "manage");
      return json(200, await runCauseEffect(pages.importPage(input, (id) => agentIds().has(id))));
    }
    const action = parseDashboardPageAction(body);
    const authorize = (page: DashboardPage) => {
      if (action.type === "publish") requireAdmin(member);
      requireAgentLevel(context, page.agentId, "chat");
    };
    return json(200, await runCauseEffect(pages.change(action, authorize, options)));
  } catch (error) {
    if (error instanceof DashboardPageChangeRefused)
      throw new HttpError(
        error.reason === "unknown-page" ? 404 : error.reason === "changed" ? 409 : 400,
        error.message,
      );
    if (error instanceof DashboardPagePublishUnavailable) throw new HttpError(409, error.message);
    throw error;
  }
}
