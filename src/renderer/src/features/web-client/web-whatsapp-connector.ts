import { withWhatsAppSettings } from "@openbot/contracts/ipc";
import { MESSAGING_STATUS_CAPABILITY } from "@openbot/contracts/team-protocol/messaging-status-v1";
import { WHATSAPP_EVERY_MESSAGE_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-every-message-v1";
import { WHATSAPP_FAILURE_NOTICES_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-failure-notices-v1";
import { WHATSAPP_READ_ONLY_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-read-only-v1";
import { WHATSAPP_STATUS_REACTIONS_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-status-reactions-v1";
import { WHATSAPP_WORKING_MESSAGE_CAPABILITY } from "@openbot/contracts/team-protocol/whatsapp-working-message-v1";
import { runTeamEffect } from "@openbot/team-client";
import {
  messagingStatusMessages,
  type TeamAdminRequestError,
  whatsappAgentConnectorConnect,
  whatsappAgentConnectorDisconnect,
  whatsappAgentConnectorOverview,
  whatsappConnectorAddOrchestrator,
  whatsappConnectorAddSender,
  whatsappConnectorAnswerRequest,
  whatsappConnectorCancelLink,
  whatsappConnectorDisconnect,
  whatsappConnectorEveryMessage,
  whatsappConnectorFailureNotices,
  whatsappConnectorGroups,
  whatsappConnectorLinkState,
  whatsappConnectorOverview,
  whatsappConnectorReadOnly,
  whatsappConnectorReconnect,
  whatsappConnectorRemoveSender,
  whatsappConnectorSetEnabled,
  whatsappConnectorSetFailureNotices,
  whatsappConnectorSetGroupEveryMessage,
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
import type { HostWhatsAppAgentApi, HostWhatsAppApi } from "../connectors/whatsapp-connector";

const runAdmin = <T>(
  request: (serverId: string) => TeamApiRequest,
  serverId: string,
  call: (target: TeamApiRequest) => Effect.Effect<T, TeamAdminRequestError>,
) => runTeamEffect(Effect.suspend(() => call(request(serverId))).pipe(Effect.mapError((error) => error.cause)));

export function webHostWhatsAppAgent(request: (serverId: string) => TeamApiRequest): HostWhatsAppAgentApi {
  return {
    hostGetWhatsAppAgentOverview: (serverId) => runAdmin(request, serverId, whatsappAgentConnectorOverview),
    hostConnectWhatsAppAgent: (input, serverId) =>
      runAdmin(request, serverId, (target) => whatsappAgentConnectorConnect(target, input)),
    hostDisconnectWhatsAppAgent: (input, serverId) =>
      runAdmin(request, serverId, (target) => whatsappAgentConnectorDisconnect(target, input)),
  };
}

export function webHostWhatsApp(
  request: (serverId: string) => TeamApiRequest,
  has: (capability: string) => boolean,
): HostWhatsAppApi {
  const run = <T>(serverId: string, call: (target: TeamApiRequest) => Effect.Effect<T, TeamAdminRequestError>) =>
    runTeamEffect(Effect.suspend(() => call(request(serverId))).pipe(Effect.mapError((error) => error.cause)));
  return {
    hostStatusMessages: (input, serverId) =>
      has(MESSAGING_STATUS_CAPABILITY)
        ? run(serverId, (target) => messagingStatusMessages(target, input))
        : Promise.resolve(null),
    hostGetWhatsAppOverview: (serverId) =>
      run(serverId, (target) =>
        Effect.all(
          [
            whatsappConnectorOverview(target),
            has(WHATSAPP_WORKING_MESSAGE_CAPABILITY) ? whatsappConnectorWorkingMessages(target) : Effect.succeed(null),
            has(WHATSAPP_STATUS_REACTIONS_CAPABILITY) ? whatsappConnectorStatusReactions(target) : Effect.succeed(null),
            has(WHATSAPP_READ_ONLY_CAPABILITY) ? whatsappConnectorReadOnly(target) : Effect.succeed(null),
            has(WHATSAPP_EVERY_MESSAGE_CAPABILITY) ? whatsappConnectorEveryMessage(target) : Effect.succeed(null),
            has(WHATSAPP_FAILURE_NOTICES_CAPABILITY) ? whatsappConnectorFailureNotices(target) : Effect.succeed(null),
          ],
          { concurrency: "unbounded" },
        ).pipe(Effect.map((settings) => withWhatsAppSettings(...settings))),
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
    hostListWhatsAppGroups: (input, serverId) => run(serverId, (target) => whatsappConnectorGroups(target, input)),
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
    hostSetWhatsAppFailureNotices: (input, serverId) =>
      run(serverId, (target) => whatsappConnectorSetFailureNotices(target, input)),
    hostSetWhatsAppSenderReadOnly: (input, serverId) =>
      run(serverId, (target) => whatsappConnectorSetSenderReadOnly(target, input)),
    hostSetWhatsAppGroupEveryMessage: (input, serverId) =>
      run(serverId, (target) => whatsappConnectorSetGroupEveryMessage(target, input)),
  };
}
