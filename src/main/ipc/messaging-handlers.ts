import {
  type AddMessagingOrchestratorResult,
  type ConnectorMessagingPlatform,
  type ConnectWhatsAppAgentResult,
  type DiscordAccess,
  type DiscordRoleList,
  decodeHostMessagingOverview,
  decodeHostWhatsAppAgentOverview,
  decodeHostWhatsAppFailureNotices,
  decodeHostWhatsAppLinkState,
  decodeHostWhatsAppOverview,
  decodeMessagingStatusSettings,
  isAddMessagingOrchestratorResult,
  isConnectWhatsAppAgentResult,
  isDiscordAccess,
  isDiscordRoleList,
  isWhatsAppEveryMessageList,
  isWhatsAppGroupList,
  isWhatsAppReadOnlyList,
  isWhatsAppStatusReactionsList,
  isWhatsAppWorkingMessageList,
  messagingPage,
  type WhatsAppEveryMessageList,
  type WhatsAppGroupList,
  type WhatsAppReadOnlyList,
  type WhatsAppStatusReactionsList,
  type WhatsAppWorkingMessageList,
  withWhatsAppSettings,
} from "@openbot/contracts/ipc";
import { decodeRecord, nullableString } from "@openbot/contracts/ipc-decoding";
import { CONNECTORS_CAPABILITY, CONNECTORS_ROUTES } from "@openbot/contracts/team-protocol/connectors-v1";
import type { TeamCurrentCapability } from "@openbot/contracts/team-protocol/current";
import { DISCORD_ACCESS_CAPABILITY, DISCORD_ACCESS_ROUTES } from "@openbot/contracts/team-protocol/discord-access-v1";
import {
  MESSAGING_STATUS_CAPABILITY,
  MESSAGING_STATUS_ROUTE,
} from "@openbot/contracts/team-protocol/messaging-status-v1";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import {
  WHATSAPP_AGENT_CONNECTOR_CAPABILITY,
  WHATSAPP_AGENT_CONNECTOR_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-agent-connector-v1";
import {
  WHATSAPP_CONNECTOR_CAPABILITY,
  WHATSAPP_CONNECTOR_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-connector-v1";
import {
  WHATSAPP_EVERY_MESSAGE_CAPABILITY,
  WHATSAPP_EVERY_MESSAGE_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-every-message-v1";
import {
  WHATSAPP_FAILURE_NOTICES_CAPABILITY,
  WHATSAPP_FAILURE_NOTICES_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-failure-notices-v1";
import {
  WHATSAPP_READ_ONLY_CAPABILITY,
  WHATSAPP_READ_ONLY_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-read-only-v1";
import {
  WHATSAPP_STATUS_REACTIONS_CAPABILITY,
  WHATSAPP_STATUS_REACTIONS_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-status-reactions-v1";
import {
  WHATSAPP_WORKING_MESSAGE_CAPABILITY,
  WHATSAPP_WORKING_MESSAGE_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-working-message-v1";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { MessagingService } from "../../backend/messaging/messaging-service";
import type { RelayedMessagingInstalls } from "../relayed-messaging-installs";
import type { ResponseDecoder } from "../remote-host-decoding";
import type { RemoteRequestInit } from "../remote-server-client";
import type { RemoteWorkflowError } from "../remote-service-effects";
import { handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import {
  parseAddMessagingOrchestratorInput,
  parseAddTelegramOrchestratorInput,
  parseAnswerWhatsAppRequestInput,
  parseConnectTelegramChatInput,
  parseConnectWhatsAppAgentInput,
  parseHostAddMessagingOrchestratorInput,
  parseHostMessagingConnectInput,
  parseHostMessagingPlatformInput,
  parseHostMessagingWorkspaceInput,
  parseHostSetMessagingEnabledInput,
  parseMessagingStatusInput,
  parseMessagingWorkspaceInput,
  parseRemoveWhatsAppSenderInput,
  parseSetDiscordAccessInput,
  parseSetMessagingEnabledInput,
  parseSetWhatsAppFailureNoticesInput,
  parseSetWhatsAppGroupEveryMessageInput,
  parseSetWhatsAppOwnNumberInput,
  parseSetWhatsAppSenderReadOnlyInput,
  parseSetWhatsAppStatusReactionsInput,
  parseSetWhatsAppWorkingMessageInput,
  parseStartWhatsAppLinkInput,
  parseWhatsAppSenderInput,
} from "./messaging-inputs";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";

interface MessagingIpcDependencies {
  messaging: Pick<
    MessagingService,
    | "slackOverview"
    | "connectSlackWorkspace"
    | "disconnectSlackWorkspace"
    | "discordOverview"
    | "connectDiscordGuild"
    | "disconnectDiscordGuild"
    | "reconnect"
    | "setEnabled"
    | "addOrchestrator"
    | "telegramOverview"
    | "connectTelegramChat"
    | "disconnectTelegramChat"
    | "addTelegramOrchestrator"
    | "discordAccess"
    | "listDiscordRoles"
    | "setDiscordAccess"
    | "whatsappOverview"
    | "whatsappLinkState"
    | "startWhatsAppLink"
    | "cancelWhatsAppLink"
    | "disconnectWhatsAppNumber"
    | "addWhatsAppOrchestrator"
    | "listWhatsAppGroups"
    | "addWhatsAppSender"
    | "removeWhatsAppSender"
    | "answerWhatsAppRequest"
    | "setWhatsAppOwnNumber"
    | "statusMessages"
    | "setWhatsAppWorkingMessage"
    | "setWhatsAppStatusReactions"
    | "setWhatsAppFailureNotices"
    | "setWhatsAppSenderReadOnly"
    | "setWhatsAppGroupEveryMessage"
    | "whatsappAgentOverview"
    | "connectWhatsAppAgent"
    | "disconnectWhatsAppAgent"
  >;
  remoteServers: {
    supportsCapability(serverId: string, capability: TeamCurrentCapability): boolean;
    request<T>(
      serverId: string,
      path: string,
      decoder: ResponseDecoder<T>,
      init?: RemoteRequestInit,
    ): Effect.Effect<T, RemoteWorkflowError>;
  };
  relayedInstalls: Pick<RelayedMessagingInstalls, "remember">;
  openExternal: (url: string) => Promise<void>;
}

const decodePage = (value: unknown): { url: string | null; nonce: string | null } => {
  const record = decodeRecord(value, "messaging page");
  return { url: nullableString(record, "url"), nonce: nullableString(record, "nonce") };
};

const decodeEmpty = (): null => null;

const decodeDiscordAccess = (value: unknown): DiscordAccess => {
  if (!isDiscordAccess(value)) throw new Error("Invalid Discord access response.");
  return value;
};

const decodeDiscordRoles = (value: unknown): DiscordRoleList => {
  if (!isDiscordRoleList(value)) throw new Error("Invalid Discord roles response.");
  return value;
};

const decodeOrchestrator = (value: unknown): AddMessagingOrchestratorResult => {
  if (!isAddMessagingOrchestratorResult(value)) throw new Error("Invalid messaging orchestrator response.");
  return value;
};

const decodeWhatsAppWorkingMessages = (value: unknown): WhatsAppWorkingMessageList => {
  if (!isWhatsAppWorkingMessageList(value)) throw new Error("Invalid WhatsApp working message response.");
  return value;
};
const decodeWhatsAppReadOnly = (value: unknown): WhatsAppReadOnlyList => {
  if (!isWhatsAppReadOnlyList(value)) throw new Error("Invalid WhatsApp read-only response.");
  return value;
};
const decodeWhatsAppEveryMessage = (value: unknown): WhatsAppEveryMessageList => {
  if (!isWhatsAppEveryMessageList(value)) throw new Error("Invalid WhatsApp every message response.");
  return value;
};
const decodeWhatsAppStatusReactions = (value: unknown): WhatsAppStatusReactionsList => {
  if (!isWhatsAppStatusReactionsList(value)) throw new Error("Invalid WhatsApp status reactions response.");
  return value;
};
const decodeWhatsAppGroups = (value: unknown): WhatsAppGroupList => {
  if (!isWhatsAppGroupList(value)) throw new Error("Invalid WhatsApp groups response.");
  return value;
};
const decodeWhatsAppAgentConnect = (value: unknown): ConnectWhatsAppAgentResult => {
  if (!isConnectWhatsAppAgentResult(value)) throw new Error("Invalid WhatsApp response.");
  return value;
};

export function messagingIpcHandlers({
  messaging,
  remoteServers,
  relayedInstalls,
  openExternal,
}: MessagingIpcDependencies): Pick<IpcGroupHandlers, "messaging"> {
  function post<T>(serverId: string, path: string, decoder: ResponseDecoder<T>, body: TeamProtocolV2Json): Promise<T> {
    if (!remoteServers.supportsCapability(serverId, CONNECTORS_CAPABILITY))
      throw new Error(sourceText("error.team.connectorsUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, path, decoder, { method: "POST", body }));
  }
  function postAccess<T>(serverId: string, path: string, decoder: ResponseDecoder<T>, body: TeamProtocolV2Json) {
    if (!remoteServers.supportsCapability(serverId, DISCORD_ACCESS_CAPABILITY))
      throw new Error(sourceText("error.team.discordAccessUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, path, decoder, { method: "POST", body }));
  }
  function postWhatsAppAgent<T>(serverId: string, path: string, decoder: ResponseDecoder<T>, body: TeamProtocolV2Json) {
    if (!remoteServers.supportsCapability(serverId, WHATSAPP_AGENT_CONNECTOR_CAPABILITY))
      throw new Error(sourceText("error.team.connectorsUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, path, decoder, { method: "POST", body }));
  }
  function postWhatsApp<T>(serverId: string, path: string, decoder: ResponseDecoder<T>, body: TeamProtocolV2Json = {}) {
    if (!remoteServers.supportsCapability(serverId, WHATSAPP_CONNECTOR_CAPABILITY))
      throw new Error(sourceText("error.team.connectorsUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, path, decoder, { method: "POST", body }));
  }
  async function open(
    serverId: string,
    platform: ConnectorMessagingPlatform,
    page: { url: string | null; nonce: string | null },
  ) {
    if (page.url === null) return;
    const address = messagingPage(platform, page.url);
    if (!address) throw new Error(sourceText("error.team.connectorPageRefused"));
    if (platform !== "telegram" && page.nonce !== null) relayedInstalls.remember(platform, page.nonce, serverId);
    await openExternal(address);
  }
  const overview = (platform: ConnectorMessagingPlatform) =>
    platform === "slack"
      ? messaging.slackOverview()
      : platform === "discord"
        ? messaging.discordOverview()
        : messaging.telegramOverview();

  return {
    messaging: {
      getSlackOverview: handler(() => messaging.slackOverview()),
      connectSlackWorkspace: handler(() => runCauseEffect(Effect.asVoid(messaging.connectSlackWorkspace(true)))),
      disconnectSlackWorkspace: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(messaging.disconnectSlackWorkspace(workspaceId)),
      ),
      reconnectSlackWorkspace: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(Effect.asVoid(messaging.reconnect("slack", workspaceId, true))),
      ),
      setSlackEnabled: payloadHandler(parseSetMessagingEnabledInput, ({ workspaceId, enabled }) =>
        runCauseEffect(messaging.setEnabled("slack", workspaceId, enabled)),
      ),
      addSlackOrchestrator: payloadHandler(parseAddMessagingOrchestratorInput, (input) =>
        runCauseEffect(messaging.addOrchestrator("slack", input)),
      ),
      getDiscordOverview: handler(() => messaging.discordOverview()),
      connectDiscordGuild: handler(() => runCauseEffect(Effect.asVoid(messaging.connectDiscordGuild(true)))),
      disconnectDiscordGuild: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(messaging.disconnectDiscordGuild(workspaceId)),
      ),
      reconnectDiscordGuild: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(Effect.asVoid(messaging.reconnect("discord", workspaceId, true))),
      ),
      setDiscordEnabled: payloadHandler(parseSetMessagingEnabledInput, ({ workspaceId, enabled }) =>
        runCauseEffect(messaging.setEnabled("discord", workspaceId, enabled)),
      ),
      addDiscordOrchestrator: payloadHandler(parseAddMessagingOrchestratorInput, (input) =>
        runCauseEffect(messaging.addOrchestrator("discord", input)),
      ),
      getDiscordAccess: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(messaging.discordAccess(workspaceId)),
      ),
      listDiscordRoles: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(messaging.listDiscordRoles(workspaceId)),
      ),
      setDiscordAccess: payloadHandler(parseSetDiscordAccessInput, (input) =>
        runCauseEffect(messaging.setDiscordAccess(input)),
      ),
      getTelegramOverview: handler(() => messaging.telegramOverview()),
      connectTelegramChat: payloadHandler(parseConnectTelegramChatInput, ({ place }) =>
        runCauseEffect(Effect.asVoid(messaging.connectTelegramChat(place, true))),
      ),
      disconnectTelegramChat: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(messaging.disconnectTelegramChat(workspaceId)),
      ),
      reconnectTelegramChat: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(Effect.asVoid(messaging.reconnect("telegram", workspaceId, true))),
      ),
      setTelegramEnabled: payloadHandler(parseSetMessagingEnabledInput, ({ workspaceId, enabled }) =>
        runCauseEffect(messaging.setEnabled("telegram", workspaceId, enabled)),
      ),
      addTelegramOrchestrator: payloadHandler(parseAddTelegramOrchestratorInput, (input) =>
        runCauseEffect(messaging.addTelegramOrchestrator(input)),
      ),
      getWhatsAppOverview: handler(() => messaging.whatsappOverview()),
      startWhatsAppLink: payloadHandler(parseStartWhatsAppLinkInput, (input) =>
        runCauseEffect(messaging.startWhatsAppLink(input)),
      ),
      getWhatsAppLinkState: handler(() => messaging.whatsappLinkState()),
      cancelWhatsAppLink: handler(() => runCauseEffect(messaging.cancelWhatsAppLink())),
      disconnectWhatsAppNumber: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(messaging.disconnectWhatsAppNumber(workspaceId)),
      ),
      reconnectWhatsAppNumber: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(Effect.asVoid(messaging.reconnect("whatsapp", workspaceId, true))),
      ),
      setWhatsAppEnabled: payloadHandler(parseSetMessagingEnabledInput, ({ workspaceId, enabled }) =>
        runCauseEffect(messaging.setEnabled("whatsapp", workspaceId, enabled)),
      ),
      addWhatsAppOrchestrator: payloadHandler(parseAddTelegramOrchestratorInput, (input) =>
        runCauseEffect(messaging.addWhatsAppOrchestrator(input)),
      ),
      listWhatsAppGroups: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(messaging.listWhatsAppGroups(workspaceId)),
      ),
      addWhatsAppSender: payloadHandler(parseWhatsAppSenderInput, ({ workspaceId, sender }) =>
        runCauseEffect(messaging.addWhatsAppSender(workspaceId, sender)),
      ),
      removeWhatsAppSender: payloadHandler(parseRemoveWhatsAppSenderInput, ({ workspaceId, senderId }) =>
        runCauseEffect(messaging.removeWhatsAppSender(workspaceId, senderId)),
      ),
      answerWhatsAppRequest: payloadHandler(parseAnswerWhatsAppRequestInput, ({ workspaceId, code, approve }) =>
        runCauseEffect(messaging.answerWhatsAppRequest(workspaceId, code, approve)),
      ),
      setWhatsAppOwnNumber: payloadHandler(parseSetWhatsAppOwnNumberInput, ({ workspaceId, ownNumber }) =>
        runCauseEffect(messaging.setWhatsAppOwnNumber(workspaceId, ownNumber)),
      ),
      setWhatsAppWorkingMessage: payloadHandler(
        parseSetWhatsAppWorkingMessageInput,
        ({ workspaceId, workingMessage }) =>
          runCauseEffect(messaging.setWhatsAppWorkingMessage(workspaceId, workingMessage)),
      ),
      setWhatsAppSenderReadOnly: payloadHandler(
        parseSetWhatsAppSenderReadOnlyInput,
        ({ workspaceId, senderId, readOnly }) =>
          runCauseEffect(messaging.setWhatsAppSenderReadOnly(workspaceId, senderId, readOnly)),
      ),
      setWhatsAppGroupEveryMessage: payloadHandler(
        parseSetWhatsAppGroupEveryMessageInput,
        ({ workspaceId, groupId, everyMessage }) =>
          runCauseEffect(messaging.setWhatsAppGroupEveryMessage(workspaceId, groupId, everyMessage)),
      ),
      setWhatsAppStatusReactions: payloadHandler(
        parseSetWhatsAppStatusReactionsInput,
        ({ workspaceId, statusReactions }) =>
          runCauseEffect(messaging.setWhatsAppStatusReactions(workspaceId, statusReactions)),
      ),
      setWhatsAppFailureNotices: payloadHandler(
        parseSetWhatsAppFailureNoticesInput,
        ({ workspaceId, failureNotices }) =>
          runCauseEffect(messaging.setWhatsAppFailureNotices(workspaceId, failureNotices)),
      ),
      getWhatsAppAgentOverview: handler(() => messaging.whatsappAgentOverview()),
      connectWhatsAppAgent: payloadHandler(parseConnectWhatsAppAgentInput, (input) =>
        runCauseEffect(messaging.connectWhatsAppAgent(input)),
      ),
      disconnectWhatsAppAgent: payloadHandler(parseMessagingWorkspaceInput, ({ workspaceId }) =>
        runCauseEffect(messaging.disconnectWhatsAppAgent(workspaceId)),
      ),
      statusMessages: payloadHandler(parseMessagingStatusInput, (input) =>
        runCauseEffect(messaging.statusMessages(input)),
      ),
      hostStatusMessages: scopedHandler(parseMessagingStatusInput, {
        local: (input) => runCauseEffect(messaging.statusMessages(input)),
        remote: async (input, serverId) => {
          if (!remoteServers.supportsCapability(serverId, MESSAGING_STATUS_CAPABILITY)) return null;
          return runCauseEffect(
            remoteServers.request(serverId, MESSAGING_STATUS_ROUTE, decodeMessagingStatusSettings, {
              method: "POST",
              body: { ...input },
            }),
          );
        },
      }),
      hostOverview: scopedHandler(parseHostMessagingPlatformInput, {
        local: ({ platform }) => overview(platform),
        remote: ({ platform }, serverId) =>
          post(serverId, CONNECTORS_ROUTES.messagingOverview, decodeHostMessagingOverview, { platform }),
      }),
      hostConnect: scopedHandler(parseHostMessagingConnectInput, {
        local: ({ platform, place }) =>
          runCauseEffect(
            Effect.asVoid(
              platform === "slack"
                ? messaging.connectSlackWorkspace(true)
                : platform === "discord"
                  ? messaging.connectDiscordGuild(true)
                  : messaging.connectTelegramChat(place ?? "group", true),
            ),
          ),
        remote: async ({ platform, place }, serverId) =>
          open(
            serverId,
            platform,
            await post(serverId, CONNECTORS_ROUTES.messagingConnect, decodePage, { platform, place }),
          ),
      }),
      hostDisconnect: scopedHandler(parseHostMessagingWorkspaceInput, {
        local: ({ platform, workspaceId }) =>
          runCauseEffect(
            platform === "slack"
              ? messaging.disconnectSlackWorkspace(workspaceId)
              : platform === "discord"
                ? messaging.disconnectDiscordGuild(workspaceId)
                : messaging.disconnectTelegramChat(workspaceId),
          ),
        remote: async ({ platform, workspaceId }, serverId) => {
          await post(serverId, CONNECTORS_ROUTES.messagingDisconnect, decodeEmpty, { platform, workspaceId });
        },
      }),
      hostReconnect: scopedHandler(parseHostMessagingWorkspaceInput, {
        local: ({ platform, workspaceId }) =>
          runCauseEffect(Effect.asVoid(messaging.reconnect(platform, workspaceId, true))),
        remote: async ({ platform, workspaceId }, serverId) =>
          open(
            serverId,
            platform,
            await post(serverId, CONNECTORS_ROUTES.messagingReconnect, decodePage, { platform, workspaceId }),
          ),
      }),
      hostSetEnabled: scopedHandler(parseHostSetMessagingEnabledInput, {
        local: ({ platform, workspaceId, enabled }) =>
          runCauseEffect(messaging.setEnabled(platform, workspaceId, enabled)),
        remote: async ({ platform, workspaceId, enabled }, serverId) => {
          await post(serverId, CONNECTORS_ROUTES.messagingEnabled, decodeEmpty, { platform, workspaceId, enabled });
        },
      }),
      hostAddOrchestrator: scopedHandler(parseHostAddMessagingOrchestratorInput, {
        local: ({ platform, workspaceId }) =>
          runCauseEffect(
            platform === "telegram" || workspaceId === null
              ? messaging.addTelegramOrchestrator({})
              : messaging.addOrchestrator(platform, { workspaceId }),
          ),
        remote: ({ platform, workspaceId }, serverId) =>
          post(serverId, CONNECTORS_ROUTES.messagingOrchestrator, decodeOrchestrator, { platform, workspaceId }),
      }),
      hostGetDiscordAccess: scopedHandler(parseMessagingWorkspaceInput, {
        local: ({ workspaceId }) => runCauseEffect(messaging.discordAccess(workspaceId)),
        remote: ({ workspaceId }, serverId) =>
          postAccess(serverId, DISCORD_ACCESS_ROUTES.access, decodeDiscordAccess, { workspaceId }),
      }),
      hostListDiscordRoles: scopedHandler(parseMessagingWorkspaceInput, {
        local: ({ workspaceId }) => runCauseEffect(messaging.listDiscordRoles(workspaceId)),
        remote: ({ workspaceId }, serverId) =>
          postAccess(serverId, DISCORD_ACCESS_ROUTES.roles, decodeDiscordRoles, { workspaceId }),
      }),
      hostSetDiscordAccess: scopedHandler(parseSetDiscordAccessInput, {
        local: (input) => runCauseEffect(messaging.setDiscordAccess(input)),
        remote: ({ workspaceId, allowedRoles }, serverId) =>
          postAccess(serverId, DISCORD_ACCESS_ROUTES.update, decodeDiscordAccess, {
            workspaceId,
            allowedRoles: allowedRoles.map((role) => ({ id: role.id, name: role.name })),
          }),
      }),
      hostGetWhatsAppOverview: scopedQueryHandler({
        local: () => messaging.whatsappOverview(),
        remote: async (serverId) => {
          const settings = await Promise.all([
            postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.overview, decodeHostWhatsAppOverview),
            remoteServers.supportsCapability(serverId, WHATSAPP_WORKING_MESSAGE_CAPABILITY)
              ? postWhatsApp(serverId, WHATSAPP_WORKING_MESSAGE_ROUTES.list, decodeWhatsAppWorkingMessages)
              : null,
            remoteServers.supportsCapability(serverId, WHATSAPP_STATUS_REACTIONS_CAPABILITY)
              ? postWhatsApp(serverId, WHATSAPP_STATUS_REACTIONS_ROUTES.list, decodeWhatsAppStatusReactions)
              : null,
            remoteServers.supportsCapability(serverId, WHATSAPP_READ_ONLY_CAPABILITY)
              ? postWhatsApp(serverId, WHATSAPP_READ_ONLY_ROUTES.list, decodeWhatsAppReadOnly)
              : null,
            remoteServers.supportsCapability(serverId, WHATSAPP_EVERY_MESSAGE_CAPABILITY)
              ? postWhatsApp(serverId, WHATSAPP_EVERY_MESSAGE_ROUTES.list, decodeWhatsAppEveryMessage)
              : null,
            remoteServers.supportsCapability(serverId, WHATSAPP_FAILURE_NOTICES_CAPABILITY)
              ? postWhatsApp(serverId, WHATSAPP_FAILURE_NOTICES_ROUTES.list, decodeHostWhatsAppFailureNotices)
              : null,
          ]);
          return withWhatsAppSettings(...settings);
        },
      }),
      hostStartWhatsAppLink: scopedHandler(parseStartWhatsAppLinkInput, {
        local: (input) => runCauseEffect(messaging.startWhatsAppLink(input)),
        remote: (input, serverId) =>
          postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.linkStart, decodeHostWhatsAppLinkState, { ...input }),
      }),
      hostGetWhatsAppLinkState: scopedQueryHandler({
        local: () => messaging.whatsappLinkState(),
        remote: (serverId) => postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.linkState, decodeHostWhatsAppLinkState),
      }),
      hostCancelWhatsAppLink: scopedQueryHandler({
        local: () => runCauseEffect(messaging.cancelWhatsAppLink()),
        remote: async (serverId) => {
          await postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.linkCancel, decodeEmpty);
        },
      }),
      hostDisconnectWhatsAppNumber: scopedHandler(parseMessagingWorkspaceInput, {
        local: ({ workspaceId }) => runCauseEffect(messaging.disconnectWhatsAppNumber(workspaceId)),
        remote: async ({ workspaceId }, serverId) => {
          await postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.disconnect, decodeEmpty, { workspaceId });
        },
      }),
      hostReconnectWhatsAppNumber: scopedHandler(parseMessagingWorkspaceInput, {
        local: ({ workspaceId }) => runCauseEffect(Effect.asVoid(messaging.reconnect("whatsapp", workspaceId, true))),
        remote: async ({ workspaceId }, serverId) => {
          await postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.reconnect, decodeEmpty, { workspaceId });
        },
      }),
      hostSetWhatsAppEnabled: scopedHandler(parseSetMessagingEnabledInput, {
        local: ({ workspaceId, enabled }) => runCauseEffect(messaging.setEnabled("whatsapp", workspaceId, enabled)),
        remote: async ({ workspaceId, enabled }, serverId) => {
          await postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.enabled, decodeEmpty, { workspaceId, enabled });
        },
      }),
      hostAddWhatsAppOrchestrator: scopedQueryHandler({
        local: () => runCauseEffect(messaging.addWhatsAppOrchestrator({})),
        remote: (serverId) => postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.orchestrator, decodeOrchestrator),
      }),
      hostListWhatsAppGroups: scopedHandler(parseMessagingWorkspaceInput, {
        local: ({ workspaceId }) => runCauseEffect(messaging.listWhatsAppGroups(workspaceId)),
        remote: ({ workspaceId }, serverId) =>
          postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.groups, decodeWhatsAppGroups, { workspaceId }),
      }),
      hostAddWhatsAppSender: scopedHandler(parseWhatsAppSenderInput, {
        local: ({ workspaceId, sender }) => runCauseEffect(messaging.addWhatsAppSender(workspaceId, sender)),
        remote: async ({ workspaceId, sender }, serverId) => {
          await postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.senderAdd, decodeEmpty, {
            workspaceId,
            sender: { id: sender.id, kind: sender.kind, name: sender.name },
          });
        },
      }),
      hostRemoveWhatsAppSender: scopedHandler(parseRemoveWhatsAppSenderInput, {
        local: ({ workspaceId, senderId }) => runCauseEffect(messaging.removeWhatsAppSender(workspaceId, senderId)),
        remote: async ({ workspaceId, senderId }, serverId) => {
          await postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.senderRemove, decodeEmpty, { workspaceId, senderId });
        },
      }),
      hostAnswerWhatsAppRequest: scopedHandler(parseAnswerWhatsAppRequestInput, {
        local: ({ workspaceId, code, approve }) =>
          runCauseEffect(messaging.answerWhatsAppRequest(workspaceId, code, approve)),
        remote: async ({ workspaceId, code, approve }, serverId) => {
          await postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.requestAnswer, decodeEmpty, {
            workspaceId,
            code,
            approve,
          });
        },
      }),
      hostSetWhatsAppOwnNumber: scopedHandler(parseSetWhatsAppOwnNumberInput, {
        local: ({ workspaceId, ownNumber }) => runCauseEffect(messaging.setWhatsAppOwnNumber(workspaceId, ownNumber)),
        remote: async ({ workspaceId, ownNumber }, serverId) => {
          await postWhatsApp(serverId, WHATSAPP_CONNECTOR_ROUTES.ownNumber, decodeEmpty, { workspaceId, ownNumber });
        },
      }),
      hostSetWhatsAppWorkingMessage: scopedHandler(parseSetWhatsAppWorkingMessageInput, {
        local: ({ workspaceId, workingMessage }) =>
          runCauseEffect(messaging.setWhatsAppWorkingMessage(workspaceId, workingMessage)),
        remote: async ({ workspaceId, workingMessage }, serverId) => {
          if (!remoteServers.supportsCapability(serverId, WHATSAPP_WORKING_MESSAGE_CAPABILITY))
            throw new Error(sourceText("error.team.connectorsUnsupported"));
          await postWhatsApp(serverId, WHATSAPP_WORKING_MESSAGE_ROUTES.update, decodeEmpty, {
            workspaceId,
            workingMessage,
          });
        },
      }),
      hostSetWhatsAppStatusReactions: scopedHandler(parseSetWhatsAppStatusReactionsInput, {
        local: ({ workspaceId, statusReactions }) =>
          runCauseEffect(messaging.setWhatsAppStatusReactions(workspaceId, statusReactions)),
        remote: async ({ workspaceId, statusReactions }, serverId) => {
          if (!remoteServers.supportsCapability(serverId, WHATSAPP_STATUS_REACTIONS_CAPABILITY))
            throw new Error(sourceText("error.team.connectorsUnsupported"));
          await postWhatsApp(serverId, WHATSAPP_STATUS_REACTIONS_ROUTES.update, decodeEmpty, {
            workspaceId,
            statusReactions,
          });
        },
      }),
      hostSetWhatsAppFailureNotices: scopedHandler(parseSetWhatsAppFailureNoticesInput, {
        local: ({ workspaceId, failureNotices }) =>
          runCauseEffect(messaging.setWhatsAppFailureNotices(workspaceId, failureNotices)),
        remote: async ({ workspaceId, failureNotices }, serverId) => {
          if (!remoteServers.supportsCapability(serverId, WHATSAPP_FAILURE_NOTICES_CAPABILITY))
            throw new Error(sourceText("error.team.connectorsUnsupported"));
          await postWhatsApp(serverId, WHATSAPP_FAILURE_NOTICES_ROUTES.update, decodeEmpty, {
            workspaceId,
            failureNotices,
          });
        },
      }),
      hostSetWhatsAppSenderReadOnly: scopedHandler(parseSetWhatsAppSenderReadOnlyInput, {
        local: ({ workspaceId, senderId, readOnly }) =>
          runCauseEffect(messaging.setWhatsAppSenderReadOnly(workspaceId, senderId, readOnly)),
        remote: async ({ workspaceId, senderId, readOnly }, serverId) => {
          if (!remoteServers.supportsCapability(serverId, WHATSAPP_READ_ONLY_CAPABILITY))
            throw new Error(sourceText("error.team.connectorsUnsupported"));
          await postWhatsApp(serverId, WHATSAPP_READ_ONLY_ROUTES.update, decodeEmpty, {
            workspaceId,
            senderId,
            readOnly,
          });
        },
      }),
      hostGetWhatsAppAgentOverview: scopedQueryHandler({
        local: () => messaging.whatsappAgentOverview(),
        remote: (serverId) =>
          postWhatsAppAgent(serverId, WHATSAPP_AGENT_CONNECTOR_ROUTES.overview, decodeHostWhatsAppAgentOverview, {}),
      }),
      hostConnectWhatsAppAgent: scopedHandler(parseConnectWhatsAppAgentInput, {
        local: (input) => runCauseEffect(messaging.connectWhatsAppAgent(input)),
        remote: ({ token, agentId, replaceWorkspaceId }, serverId) =>
          postWhatsAppAgent(serverId, WHATSAPP_AGENT_CONNECTOR_ROUTES.connect, decodeWhatsAppAgentConnect, {
            token,
            agentId,
            replaceWorkspaceId,
          }),
      }),
      hostDisconnectWhatsAppAgent: scopedHandler(parseMessagingWorkspaceInput, {
        local: ({ workspaceId }) => runCauseEffect(messaging.disconnectWhatsAppAgent(workspaceId)),
        remote: async ({ workspaceId }, serverId) => {
          await postWhatsAppAgent(serverId, WHATSAPP_AGENT_CONNECTOR_ROUTES.disconnect, decodeEmpty, { workspaceId });
        },
      }),
      hostSetWhatsAppGroupEveryMessage: scopedHandler(parseSetWhatsAppGroupEveryMessageInput, {
        local: ({ workspaceId, groupId, everyMessage }) =>
          runCauseEffect(messaging.setWhatsAppGroupEveryMessage(workspaceId, groupId, everyMessage)),
        remote: async ({ workspaceId, groupId, everyMessage }, serverId) => {
          if (!remoteServers.supportsCapability(serverId, WHATSAPP_EVERY_MESSAGE_CAPABILITY))
            throw new Error(sourceText("error.team.connectorsUnsupported"));
          await postWhatsApp(serverId, WHATSAPP_EVERY_MESSAGE_ROUTES.update, decodeEmpty, {
            workspaceId,
            groupId,
            everyMessage,
          });
        },
      }),
    },
  };
}
