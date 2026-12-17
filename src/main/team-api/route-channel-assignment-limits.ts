import { type HostChannelAssignmentLimitsInput, parseHostChannelAssignmentLimitsInput } from "@openbot/contracts/ipc";
import {
  CHANNEL_ASSIGNMENT_LIMITS_CAPABILITY,
  CHANNEL_ASSIGNMENT_LIMITS_ROUTES,
} from "@openbot/contracts/team-protocol/channel-assignment-limits-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeChannelAssignmentLimits(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (
    method !== "POST" ||
    (url.pathname !== CHANNEL_ASSIGNMENT_LIMITS_ROUTES.settings &&
      url.pathname !== CHANNEL_ASSIGNMENT_LIMITS_ROUTES.update)
  )
    return "unmatched";
  const limits = admin?.channelAssignmentLimits;
  if (!limits || !capabilities.has(CHANNEL_ASSIGNMENT_LIMITS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.channelAssignmentLimitsUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  if (url.pathname === CHANNEL_ASSIGNMENT_LIMITS_ROUTES.settings) return json(200, limits.get());
  let input: HostChannelAssignmentLimitsInput;
  try {
    input = parseHostChannelAssignmentLimitsInput(body);
  } catch {
    throw new HttpError(400, sourceText("error.host.channelAssignmentLimitsInvalid"));
  }
  if (!limits.get().channels.some((channel) => channel.id === input.channelId))
    throw new HttpError(400, sourceText("error.host.channelAssignmentLimitsInvalid"));
  return json(200, await runCauseEffect(limits.set(input)));
}
