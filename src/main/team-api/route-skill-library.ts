import { SKILL_LIBRARY_CAPABILITY, SKILL_LIBRARY_ROUTES } from "@openbot/contracts/team-protocol/skill-library-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseDeleteLibrarySkills } from "../ipc/app-inputs";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeSkillLibrary(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  const path = method === "POST" ? url.pathname : "";
  const list = path === SKILL_LIBRARY_ROUTES.list;
  if (!list && path !== SKILL_LIBRARY_ROUTES.delete) return "unmatched";
  const skills = admin?.skills;
  if (!skills || !capabilities.has(SKILL_LIBRARY_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.skillsUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  try {
    if (list) {
      const library = await runCauseEffect(skills.listLibrary());
      return json(200, {
        skills: library.map((skill) => ({
          ...skill,
          agentIds: skill.agentIds.filter((agentId) => !hiddenAgentIds.has(agentId)),
        })),
      });
    }
    await runCauseEffect(skills.deleteLibrarySkills(parseDeleteLibrarySkills(body).skillIds));
    return json(200, {});
  } catch (error) {
    if (error instanceof Error && !(error instanceof HttpError)) throw new HttpError(409, error.message);
    throw error;
  }
}
