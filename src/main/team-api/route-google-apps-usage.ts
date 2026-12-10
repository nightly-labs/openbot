import { parseGoogleAppsLimitUpdate } from "@openbot/contracts/google-apps-usage";
import {
  GOOGLE_APPS_USAGE_CAPABILITY,
  GOOGLE_APPS_USAGE_ROUTES,
} from "@openbot/contracts/team-protocol/google-apps-usage-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeGoogleAppsUsage(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (
    method !== "POST" ||
    (url.pathname !== GOOGLE_APPS_USAGE_ROUTES.usage && url.pathname !== GOOGLE_APPS_USAGE_ROUTES.limit)
  )
    return "unmatched";
  const usage = admin?.googleAppsUsage;
  if (!usage || !capabilities.has(GOOGLE_APPS_USAGE_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.googleAppsUsageUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  if (url.pathname === GOOGLE_APPS_USAGE_ROUTES.usage) return json(200, usage.usage());
  const update = parseGoogleAppsLimitUpdate(body);
  if (!update) throw new HttpError(400, sourceText("error.team.googleAppsLimitInvalid"));
  return json(200, await runCauseEffect(usage.setLimit(update)));
}
