import {
  PROMPT_SUGGESTION_CAPABILITY,
  PROMPT_SUGGESTION_ROUTES,
} from "@openbot/contracts/team-protocol/prompt-suggestion-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routePromptSuggestions(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (
    method !== "POST" ||
    (url.pathname !== PROMPT_SUGGESTION_ROUTES.settings && url.pathname !== PROMPT_SUGGESTION_ROUTES.update)
  )
    return "unmatched";
  const setting = admin?.promptSuggestions;
  if (!setting || !capabilities.has(PROMPT_SUGGESTION_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.promptSuggestionsUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  if (url.pathname === PROMPT_SUGGESTION_ROUTES.settings) return json(200, setting.get());
  return json(200, await runCauseEffect(setting.set(body.enabled === true)));
}
