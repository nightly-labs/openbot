import {
  MEMBER_MESSAGE_STATS_CAPABILITY,
  MEMBER_MESSAGE_STATS_ROUTE,
} from "@openbot/contracts/team-protocol/member-message-stats-v1";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAgents } from "./dependencies";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";

export async function routeMemberMessageStats(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "getMemberMessageStats">,
  accountOf: (memberId: string) => string | null,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, json } = context;
  if (
    method !== "POST" ||
    url.pathname !== MEMBER_MESSAGE_STATS_ROUTE ||
    !capabilities.has(MEMBER_MESSAGE_STATS_CAPABILITY)
  )
    return "unmatched";
  const accountId = accountOf(member.id);
  const senderIds = accountId ? [member.id, `local-user:${accountId}`] : [member.id];
  return json(200, await runCauseEffect(agents.getMemberMessageStats(senderIds)));
}
