import { withWhatsAppReadOnly, withWhatsAppStatusReactions, withWhatsAppWorkingMessages } from "@openbot/contracts/ipc";
import { WHATSAPP_ALL_GROUPS_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-all-groups-v1";
import { WHATSAPP_READ_ONLY_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-read-only-v1";
import { WHATSAPP_STATUS_REACTIONS_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-status-reactions-v1";
import { WHATSAPP_WORKING_MESSAGE_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-working-message-v1";
import { runTeamEffect } from "@openbot/team-client";
import {
  type TeamAdminRequestError,
  whatsappConnectorAddOrchestrator,
  whatsappConnectorAddSender,
  whatsappConnectorAllGroups,
  whatsappConnectorAnswerRequest,
  whatsappConnectorCancelLink,
  whatsappConnectorDisconnect,
  whatsappConnectorGroups,
  whatsappConnectorLinkState,
  whatsappConnectorOverview,
  whatsappConnectorReadOnly,
  whatsappConnectorReconnect,
  whatsappConnectorRemoveSender,
  whatsappConnectorSetEnabled,
  whatsappConnectorSetOwnNumber,
  whatsappConnectorSetSenderReadOnly,
  whatsappConnectorSetStatusReactions,
  whatsappConnectorSetWorkingMessage,
  whatsappConnectorStartLink,
  whatsappConnectorStatusReactions,
  whatsappConnectorWorkingMessages,
} from "@openbot/team-client/team-admin-requests";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { Effect } from "effect";
import type { HostWhatsAppApi } from "../connectors/whatsapp-connector";

export function webHostWhatsApp(
  request: (serverId: string) => TeamApiRequest,
  has: (capability: string) => boolean,
): HostWhatsAppApi {
  const run = <T>(serverId: string, call: (target: TeamApiRequest) => Effect.Effect<T, TeamAdminRequestError>) =>
    runTeamEffect(Effect.suspend(() => call(request(serverId))).pipe(Effect.mapError((error) => error.cause)));
  return {
    hostGetWhatsAppOverview: (serverId) =>
      run(serverId, (target) =>
        Effect.all(
          [
            whatsappConnectorOverview(target),
            has(WHATSAPP_WORKING_MESSAGE_CAPABILITY) ? whatsappConnectorWorkingMessages(target) : Effect.succeed(null),
            has(WHATSAPP_STATUS_REACTIONS_CAPABILITY) ? whatsappConnectorStatusReactions(target) : Effect.succeed(null),
            has(WHATSAPP_READ_ONLY_CAPABILITY) ? whatsappConnectorReadOnly(target) : Effect.succeed(null),
          ],
          { concurrency: "unbounded" },
        ).pipe(
          Effect.map(([overview, workingMessages, statusReactions, readOnly]) =>
            withWhatsAppReadOnly(
              withWhatsAppStatusReactions(withWhatsAppWorkingMessages(overview, workingMessages), statusReactions),
              readOnly,
            ),
          ),
        ),
      ),
    hostStartWhatsAppLink: (input, serverId) => run(serverId, (target) => whatsappConnectorStartLink(target, input)),
    hostGetWhatsAppLinkState: (serverId) => run(serverId, whatsappConnectorLinkState),
    hostCancelWhatsAppLink: (serverId) => run(serverId, whatsappConnectorCancelLink),
    hostDisconnectWhatsAppNumber: (input, serverId) =>
      run(serverId, (target) => whatsappConnectorDisconnect(target, input)),
    hostReconnectWhatsAppNumber: (input, serverId) =>
      run(serverId, (target) => whatsappConnectorReconnect(target, input)),
    hostSetWhatsAppEnabled: (input, serverId) => run(serverId, (target) => whatsappConnectorSetEnabled(target, input)),
    hostAddWhatsAppOrchestrator: (serverId) => run(serverId, whatsappConnectorAddOrchestrator),
    hostListWhatsAppGroups: (input, serverId) =>
      run(serverId, (target) =>
        has(WHATSAPP_ALL_GROUPS_CAPABILITY)
          ? whatsappConnectorAllGroups(target, input)
          : whatsappConnectorGroups(target, input),
      ),
    hostAddWhatsAppSender: (input, serverId) => run(serverId, (target) => whatsappConnectorAddSender(target, input)),
    hostRemoveWhatsAppSender: (input, serverId) =>
      run(serverId, (target) => whatsappConnectorRemoveSender(target, input)),
    hostAnswerWhatsAppRequest: (input, serverId) =>
      run(serverId, (target) => whatsappConnectorAnswerRequest(target, input)),
    hostSetWhatsAppOwnNumber: (input, serverId) =>
      run(serverId, (target) => whatsappConnectorSetOwnNumber(target, input)),
    hostSetWhatsAppWorkingMessage: (input, serverId) =>
      run(serverId, (target) => whatsappConnectorSetWorkingMessage(target, input)),
    hostSetWhatsAppStatusReactions: (input, serverId) =>
      run(serverId, (target) => whatsappConnectorSetStatusReactions(target, input)),
    hostSetWhatsAppSenderReadOnly: (input, serverId) =>
      run(serverId, (target) => whatsappConnectorSetSenderReadOnly(target, input)),
  };
}
