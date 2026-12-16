import {
  WHATSAPP_EVERY_MESSAGE_CAPABILITY,
  WHATSAPP_EVERY_MESSAGE_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-every-message-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseSetWhatsAppGroupEveryMessageInput } from "../ipc/messaging-inputs";
import type { TeamApiConnectors } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

const ROUTES: ReadonlySet<string> = new Set(Object.values(WHATSAPP_EVERY_MESSAGE_ROUTES));

export async function routeWhatsAppEveryMessage(
  context: TeamApiRequestContext,
  connectors: TeamApiConnectors | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST" || !ROUTES.has(url.pathname)) return "unmatched";
  if (!connectors || !capabilities.has(WHATSAPP_EVERY_MESSAGE_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.connectorsUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  const { messaging } = connectors;
  if (url.pathname === WHATSAPP_EVERY_MESSAGE_ROUTES.list)
    return json(200, {
      numbers: messaging.whatsappOverview().accounts.map((account) => ({
        workspaceId: account.workspaceId,
        everyMessage: account.allowedSenders
          .filter((sender) => sender.everyMessage === true)
          .map((sender) => sender.id),
      })),
    });
  let input: ReturnType<typeof parseSetWhatsAppGroupEveryMessageInput>;
  try {
    input = parseSetWhatsAppGroupEveryMessageInput(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "A WhatsApp request is invalid.");
  }
  await runCauseEffect(messaging.setWhatsAppGroupEveryMessage(input.workspaceId, input.groupId, input.everyMessage));
  return json(200, {});
}
