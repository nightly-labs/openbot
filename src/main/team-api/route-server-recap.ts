import { parseServerRecapRequest, SIGNED_OUT_CHANNEL_MEMBER_ID, type TeamMemberSummary } from "@openbot/contracts/ipc";
import { SERVER_RECAP_CAPABILITY, SERVER_RECAP_ROUTES } from "@openbot/contracts/team-protocol/server-recap-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson } from "./request-helpers";

export async function routeServerRecap(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "getServerRecap">,
  recapTimeZone: () => string,
  hiddenAgentIds: ReadonlySet<string>,
  members: () => readonly Pick<TeamMemberSummary, "id" | "disabled">[],
  localReaderId?: () => string,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json, member } = context;
  if (method !== "POST" || url.pathname !== SERVER_RECAP_ROUTES.recap) return "unmatched";
  if (!capabilities.has(SERVER_RECAP_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.serverRecapUnsupported"));
  const body = await readJson(request);
  try {
    parseServerRecapRequest(body);
  } catch {
    throw new HttpError(400, sourceText("error.team.serverRecapUnavailable"));
  }
  const hostReaderId = localReaderId?.();
  const personOf = (memberId: string) =>
    memberId === hostReaderId
      ? { memberIds: [memberId, SIGNED_OUT_CHANNEL_MEMBER_ID], unsigned: true }
      : { memberIds: [memberId], unsigned: false };
  const people = members()
    .filter((value) => !value.disabled)
    .map((value) => personOf(value.id));
  return json(
    200,
    await runCauseEffect(
      agents.getServerRecap(recapTimeZone(), personOf(member.id), [...hiddenAgentIds].sort(), people),
    ),
  );
}
