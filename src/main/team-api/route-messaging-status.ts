import {
  MESSAGING_STATUS_CAPABILITY,
  MESSAGING_STATUS_ROUTE,
} from "@openbot/contracts/team-protocol/messaging-status-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseMessagingStatusInput } from "../ipc/messaging-inputs";
import type { TeamApiConnectors } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeMessagingStatus(
  context: TeamApiRequestContext,
  connectors: TeamApiConnectors | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST" || url.pathname !== MESSAGING_STATUS_ROUTE) return "unmatched";
  if (!connectors || !capabilities.has(MESSAGING_STATUS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.connectorsUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  let input: ReturnType<typeof parseMessagingStatusInput>;
  try {
    input = parseMessagingStatusInput(body);
  } catch {
    throw new HttpError(400, "Invalid messaging status request.");
  }
  return json(200, await runCauseEffect(connectors.messaging.statusMessages(input)));
}
