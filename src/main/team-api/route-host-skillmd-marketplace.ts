import {
  HOST_SKILLMD_MARKETPLACE_CAPABILITY,
  HOST_SKILLMD_MARKETPLACE_ROUTES,
} from "@openbot/contracts/team-protocol/skillmd-marketplace-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseServerSkillmdMarketplace } from "../server-skillmd-marketplace-preference-store";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeHostSkillmdMarketplace(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (
    method !== "POST" ||
    (url.pathname !== HOST_SKILLMD_MARKETPLACE_ROUTES.settings &&
      url.pathname !== HOST_SKILLMD_MARKETPLACE_ROUTES.update)
  )
    return "unmatched";
  const marketplace = admin?.skillmdMarketplace;
  if (!marketplace || !capabilities.has(HOST_SKILLMD_MARKETPLACE_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.skillmdMarketplaceUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  if (url.pathname === HOST_SKILLMD_MARKETPLACE_ROUTES.settings) return json(200, marketplace.get());
  let change: ReturnType<typeof parseServerSkillmdMarketplace>;
  try {
    change = parseServerSkillmdMarketplace(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "The SkillMD marketplace setting is invalid.");
  }
  return json(200, await runCauseEffect(marketplace.set(change)));
}
