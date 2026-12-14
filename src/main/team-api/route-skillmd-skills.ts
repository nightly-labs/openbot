import {
  SKILLMD_SKILLS_CAPABILITY,
  SKILLMD_SKILLS_ROUTES,
} from "@openbot/contracts/team-protocol/skillmd-marketplace-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseInstallSkillmd, parseSkillmdSearch } from "../ipc/app-inputs";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin, requireVisibleBodyAgent, stringField } from "./request-helpers";

export async function routeSkillmdSkills(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  const path = method === "POST" ? url.pathname : "";
  const search = path === SKILLMD_SKILLS_ROUTES.search;
  const detail = path === SKILLMD_SKILLS_ROUTES.detail;
  const install = path === SKILLMD_SKILLS_ROUTES.install;
  if (!search && !detail && !install) return "unmatched";
  const skills = admin?.skills;
  if (!skills || !capabilities.has(SKILLMD_SKILLS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.skillmdSkillsUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  if (search) return json(200, await runCauseEffect(skills.searchSkillmdCatalog(parseSkillmdSearch(body))));
  if (detail) return json(200, await runCauseEffect(skills.skillmdDetail(stringField(body, "slug"))));
  requireVisibleBodyAgent(body, hiddenAgentIds);
  return json(200, await runCauseEffect(skills.installSkillmd(parseInstallSkillmd(body))));
}
