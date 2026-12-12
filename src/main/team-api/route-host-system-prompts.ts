import {
  HOST_SYSTEM_PROMPTS_CAPABILITY,
  HOST_SYSTEM_PROMPTS_ROUTES,
} from "@openbot/contracts/team-protocol/host-system-prompts-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseServerSystemPrompts } from "../server-system-prompts-preference-store";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeHostSystemPrompts(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (
    method !== "POST" ||
    (url.pathname !== HOST_SYSTEM_PROMPTS_ROUTES.settings && url.pathname !== HOST_SYSTEM_PROMPTS_ROUTES.update)
  )
    return "unmatched";
  const systemPrompts = admin?.systemPrompts;
  if (!systemPrompts || !capabilities.has(HOST_SYSTEM_PROMPTS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.hostSystemPromptsUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  if (url.pathname === HOST_SYSTEM_PROMPTS_ROUTES.settings) return json(200, systemPrompts.get());
  let change: ReturnType<typeof parseServerSystemPrompts>;
  try {
    change = parseServerSystemPrompts(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "The system prompts are invalid.");
  }
  return json(200, await runCauseEffect(systemPrompts.set(change)));
}
