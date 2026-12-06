import { hostCrossChannelRead } from "@openbot/contracts/ipc";
import {
  CROSS_CHANNEL_READ_CAPABILITY,
  CROSS_CHANNEL_READ_ROUTES,
} from "@openbot/contracts/team-protocol/cross-channel-read-v1";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeCrossChannelRead(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, protocol, capabilities, member, request, json } = context;
  const read = url.pathname === CROSS_CHANNEL_READ_ROUTES.settings && (method === "GET" || method === "POST");
  const update = url.pathname === CROSS_CHANNEL_READ_ROUTES.update && method === "POST";
  if (!read && !update) return "unmatched";
  const setting = admin?.crossChannelRead;
  if (!setting || protocol < TEAM_PROTOCOL_V10 || !capabilities.has(CROSS_CHANNEL_READ_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.crossChannelReadUnsupported"));
  requireAdmin(member);
  if (read) {
    if (method === "POST") await readJson(request);
    return json(200, hostCrossChannelRead(setting.get()));
  }
  const body = await readJson(request);
  if (typeof body.enabled !== "boolean") throw new HttpError(400, "Cross-channel read setting is required.");
  return json(200, hostCrossChannelRead(await runCauseEffect(setting.set({ enabled: body.enabled }))));
}
