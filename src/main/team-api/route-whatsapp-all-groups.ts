import {
  WHATSAPP_ALL_GROUPS_CAPABILITY,
  WHATSAPP_ALL_GROUPS_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-all-groups-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseMessagingWorkspaceInput } from "../ipc/messaging-inputs";
import type { TeamApiConnectors } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeWhatsAppAllGroups(
  context: TeamApiRequestContext,
  connectors: TeamApiConnectors | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST" || url.pathname !== WHATSAPP_ALL_GROUPS_ROUTES.list) return "unmatched";
  if (!connectors || !capabilities.has(WHATSAPP_ALL_GROUPS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.connectorsUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  let workspaceId: string;
  try {
    workspaceId = parseMessagingWorkspaceInput(body).workspaceId;
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "A WhatsApp request is invalid.");
  }
  return json(200, await runCauseEffect(connectors.messaging.listWhatsAppGroups(workspaceId)));
}
