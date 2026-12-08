import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  decodeRemoteControlPolicySettings,
  type HostStatus,
  LOCAL_SERVER_ID,
  type RemoteControlPolicy,
  type ServerSummary,
} from "@openbot/contracts/ipc";
import {
  HOST_REMOTE_CONTROL_POLICY_CAPABILITY,
  HOST_REMOTE_CONTROL_POLICY_ROUTES,
} from "@openbot/contracts/team-protocol/host-remote-control-policy-v1";
import { OWNER_TRANSFER_CAPABILITY } from "@openbot/contracts/team-protocol/owner-transfer-v1";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { CentralAuthManager } from "../central-auth-manager";
import type { HostService } from "../host-service";
import type { LocalServers } from "../local-servers/local-servers";
import type { RemoteDesktopManager } from "../remote-desktop-manager";
import type { RemoteServerManager } from "../remote-server-manager";
import { agentRequest } from "./agent-inputs";
import { handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import { routeToServer } from "./route-to-server";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";
import {
  parseCreateTeamInvite,
  parseDirectTyping,
  parseHostConfig,
  parseHostIdentity,
  parseJoinServer,
  parseLoginServer,
  parseMarkDirectRead,
  parseReadDirectConversationPage,
  parseRemoteControlPolicy,
  parseRemoteDesktopConnect,
  parseRemoteDesktopDisplay,
  parseRemoteDesktopSetupAction,
  parseRemoteDesktopTest,
  parseReorderServers,
  parseSendDirectMessage,
  parseSetServerHidden,
  parseSetServerMuted,
  parseSetServerNotificationLevel,
  parseSetTeamTyping,
  parseUpdateTeamMember,
} from "./server-inputs";
import { stringPayload } from "./validation";

interface TeamIpcDependencies {
  host: HostService;
  localServers: LocalServers | null;
  ownerTransfers: Pick<CentralAuthManager, "pendingOwnerTransfer" | "startOwnerTransfer" | "cancelOwnerTransfer">;
  remoteDesktop: RemoteDesktopManager;
  remoteServers: RemoteServerManager;
  takePendingInvite: () => string | null;
}

export function teamIpcHandlers({
  host,
  localServers,
  ownerTransfers,
  remoteDesktop,
  remoteServers,
  takePendingInvite,
}: TeamIpcDependencies): Pick<IpcGroupHandlers, "servers" | "host" | "remoteDesktop"> {
  const ownerTransferUnsupported = (): never => {
    throw new Error(sourceText("error.team.ownerTransferUnsupported"));
  };
  const ownerTransferHost = (serverId: string): string => {
    if (!remoteServers.supportsCapability(serverId, OWNER_TRANSFER_CAPABILITY)) ownerTransferUnsupported();
    return serverId;
  };
  const remoteControlPolicy = (serverId: string, route: string, body: Record<string, never> | RemoteControlPolicy) => {
    if (!remoteServers.supportsCapability(serverId, HOST_REMOTE_CONTROL_POLICY_CAPABILITY))
      throw new Error(sourceText("error.remote.controlUnavailable"));
    return runCauseEffect(
      remoteServers.request(serverId, route, decodeRemoteControlPolicySettings, { method: "POST", body }),
    );
  };
  return {
    servers: {
      setMuted: payloadHandler(parseSetServerMuted, ({ serverId, muted, durationMs }) =>
        runCauseEffect(remoteServers.setMuted(serverId, muted, durationMs)).then((servers) =>
          withLocalHostSummary(servers, host.getStatus()),
        ),
      ),
      setHidden: payloadHandler(parseSetServerHidden, ({ serverId, hidden }) =>
        runCauseEffect(remoteServers.setHidden(serverId, hidden)).then((servers) =>
          withLocalHostSummary(servers, host.getStatus()),
        ),
      ),
      setNotificationLevel: payloadHandler(parseSetServerNotificationLevel, ({ serverId, level }) =>
        runCauseEffect(remoteServers.setNotificationLevel(serverId, level)).then((servers) =>
          withLocalHostSummary(servers, host.getStatus()),
        ),
      ),
      list: handler(() => withLocalHostSummary(remoteServers.list(), host.getStatus())),
      select: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(remoteServers.select(serverId)).then((servers) =>
          withLocalHostSummary(servers, host.getStatus()),
        ),
      ),
      reorder: payloadHandler(parseReorderServers, (request) =>
        runCauseEffect(remoteServers.reorder(request.serverIds)).then((servers) =>
          withLocalHostSummary(servers, host.getStatus()),
        ),
      ),
      join: payloadHandler(parseJoinServer, (request) => runCauseEffect(remoteServers.join(request))),
      previewInvite: payloadHandler(parseJoinServer, (request) => runCauseEffect(remoteServers.previewInvite(request))),
      takePendingInvite: handler(takePendingInvite),
      login: payloadHandler(parseLoginServer, (request) => runCauseEffect(remoteServers.login(request))),
      retryConnection: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(
          (localServers?.startStopped(serverId) ?? Effect.succeed(null)).pipe(
            Effect.flatMap((started) => (started ? Effect.succeed(started) : remoteServers.retryConnection(serverId))),
          ),
        ),
      ),
      remove: payloadHandler(stringPayload("serverId"), (serverId) => runCauseEffect(remoteServers.remove(serverId))),
      getPresence: handler(() =>
        routeToServer(remoteServers.activeServerId, {
          local: () => host.getPresence(),
          remote: () => remoteServers.getPresence(),
        }),
      ),
      getPresenceFor: payloadHandler(stringPayload("serverId"), (serverId) =>
        routeToServer(serverId, {
          local: () => host.getPresence(),
          remote: (target) => runCauseEffect(remoteServers.getPresenceFor(target)),
        }),
      ),
      refreshIdentity: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(remoteServers.refreshIdentity(serverId)),
      ),
      listMembers: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(remoteServers.listMembers(serverId)),
      ),
      updateMember: payloadHandler(agentRequest(parseUpdateTeamMember), ({ serverId, payload }) =>
        runCauseEffect(remoteServers.updateMember(serverId, payload)),
      ),
      removeMember: payloadHandler(agentRequest(stringPayload("memberId")), ({ serverId, payload }) =>
        runCauseEffect(remoteServers.removeMember(serverId, payload)),
      ),
      listInvites: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(remoteServers.listInvites(serverId)),
      ),
      revokeInvite: payloadHandler(agentRequest(stringPayload("inviteId")), ({ serverId, payload }) =>
        runCauseEffect(remoteServers.revokeInvite(serverId, payload)),
      ),
      createInvite: payloadHandler(agentRequest(parseCreateTeamInvite), ({ serverId, payload }) =>
        runCauseEffect(remoteServers.createInvite(serverId, payload)),
      ),
      getOwnerTransfer: scopedQueryHandler({
        local: ownerTransferUnsupported,
        remote: (serverId) => runCauseEffect(ownerTransfers.pendingOwnerTransfer(ownerTransferHost(serverId))),
      }),
      startOwnerTransfer: scopedHandler(stringPayload("email", INPUT_LIMITS.email), {
        local: ownerTransferUnsupported,
        remote: (email, serverId) =>
          runCauseEffect(ownerTransfers.startOwnerTransfer(ownerTransferHost(serverId), email)),
      }),
      cancelOwnerTransfer: scopedQueryHandler({
        local: ownerTransferUnsupported,
        remote: (serverId) => runCauseEffect(ownerTransfers.cancelOwnerTransfer(ownerTransferHost(serverId))),
      }),
      setTyping: payloadHandler(parseSetTeamTyping, (parsed) =>
        routeToServer<void>(remoteServers.activeServerId, {
          local: () => host.setTyping(parsed),
          remote: () => runCauseEffect(remoteServers.setTyping(parsed)),
        }),
      ),
      listDirectThreads: handler(() =>
        routeToServer(remoteServers.activeServerId, {
          local: () => host.listDirectThreads(),
          remote: () => runCauseEffect(remoteServers.listDirectThreads()),
        }),
      ),
      readDirectConversation: payloadHandler(stringPayload("memberId"), (memberId) =>
        routeToServer(remoteServers.activeServerId, {
          local: () => host.readDirectConversation(memberId),
          remote: () => runCauseEffect(remoteServers.readDirectConversation(memberId)),
        }),
      ),
      readDirectConversationPage: payloadHandler(parseReadDirectConversationPage, (parsed) =>
        routeToServer(remoteServers.activeServerId, {
          local: () => host.readDirectConversationPage(parsed.memberId, parsed.anchor, parsed.limit),
          remote: () =>
            runCauseEffect(remoteServers.readDirectConversationPage(parsed.memberId, parsed.anchor, parsed.limit)),
        }),
      ),
      sendDirectMessage: payloadHandler(parseSendDirectMessage, (parsed) =>
        routeToServer(remoteServers.activeServerId, {
          local: () => host.sendDirectMessage(parsed),
          remote: () => runCauseEffect(remoteServers.sendDirectMessage(parsed)),
        }),
      ),
      markDirectRead: payloadHandler(parseMarkDirectRead, (parsed) =>
        routeToServer(remoteServers.activeServerId, {
          local: () => host.markDirectRead(parsed),
          remote: () => runCauseEffect(remoteServers.markDirectRead(parsed)),
        }),
      ),
      setDirectTyping: payloadHandler(parseDirectTyping, (parsed) =>
        routeToServer<void>(remoteServers.activeServerId, {
          local: () => host.setDirectTyping(parsed),
          remote: () => runCauseEffect(remoteServers.setDirectTyping(parsed)),
        }),
      ),
    },
    host: {
      getStatus: handler(() => host.getStatus()),
      configure: payloadHandler(parseHostConfig, (config) => runCauseEffect(host.configure(config))),
      updateIdentity: payloadHandler(parseHostIdentity, (identity) => runCauseEffect(host.updateIdentity(identity))),
      rotateIdentityKey: handler(() => runCauseEffect(host.rotateIdentityKey())),
      getPresence: handler(() => host.getPresence()),
      start: handler(() => runCauseEffect(host.start())),
      stop: handler(() => runCauseEffect(host.stop())),
      recheckScreenRecording: handler(() => runCauseEffect(host.recheckScreenRecording())),
      listMembers: handler(() => runCauseEffect(host.listMembers())),
      updateMember: payloadHandler(parseUpdateTeamMember, (update) => runCauseEffect(host.updateMember(update))),
      removeMember: payloadHandler(stringPayload("memberId"), (memberId) =>
        runCauseEffect(host.removeMember(memberId)),
      ),
      listSessions: handler(() => host.listSessions()),
      revokeSession: payloadHandler(stringPayload("sessionId"), (sessionId) =>
        runCauseEffect(host.revokeSession(sessionId)),
      ),
      getRemoteControlPolicy: scopedQueryHandler({
        local: () => host.getRemoteControlPolicy(),
        remote: (serverId) => remoteControlPolicy(serverId, HOST_REMOTE_CONTROL_POLICY_ROUTES.settings, {}),
      }),
      setRemoteControlPolicy: scopedHandler(parseRemoteControlPolicy, {
        local: (policy) => runCauseEffect(host.setRemoteControlPolicy(policy)),
        remote: (policy, serverId) => remoteControlPolicy(serverId, HOST_REMOTE_CONTROL_POLICY_ROUTES.update, policy),
      }),
      stopRemoteControl: handler(() => runCauseEffect(host.stopRemoteControl())),
      listInvites: handler(() => runCauseEffect(host.listInvites())),
      revokeInvite: payloadHandler(stringPayload("inviteId"), (inviteId) =>
        runCauseEffect(host.revokeInvite(inviteId)),
      ),
      createInvite: payloadHandler(parseCreateTeamInvite, (invite) => runCauseEffect(host.createInvite(invite))),
    },
    remoteDesktop: {
      checkSetup: payloadHandler(stringPayload("serverId"), (serverId) =>
        routeToServer(serverId, {
          local: () => runCauseEffect(host.checkRemoteDesktopSetup()),
          remote: (target) => runCauseEffect(remoteServers.checkRemoteDesktopSetup(target)),
        }),
      ),
      openSetup: payloadHandler(parseRemoteDesktopSetupAction, (action) =>
        runCauseEffect(host.openRemoteDesktopSetup(action)),
      ),
      test: payloadHandler(parseRemoteDesktopTest, (input) =>
        routeToServer(input.serverId, {
          local: () => runCauseEffect(host.testLocalRemoteDesktop(input.sessionId, input.action)),
          remote: () => runCauseEffect(remoteServers.testRemoteDesktop(input)),
        }),
      ),
      list: handler(() => remoteDesktop.list()),
      connect: payloadHandler(parseRemoteDesktopConnect, (request) => runCauseEffect(remoteDesktop.connect(request))),
      selectDisplay: payloadHandler(parseRemoteDesktopDisplay, (request) =>
        runCauseEffect(remoteDesktop.selectDisplay(request.serverId, request.displayId)),
      ),
      disconnect: payloadHandler(stringPayload("sessionId"), (sessionId) =>
        runCauseEffect(remoteDesktop.disconnect(sessionId)),
      ),
    },
  };
}

export function withLocalHostSummary(servers: ServerSummary[], status: HostStatus): ServerSummary[] {
  return servers.map((server) =>
    server.id === LOCAL_SERVER_ID
      ? {
          ...server,
          name: status.serverName ?? "Local",
          logoUrl: status.logoUrl,
          appearance: status.appearance,
          apiUrl: status.apiUrl,
          remoteDesktopAvailable: status.remoteDesktopReady,
          state: status.phase === "error" ? "error" : "online",
          role: status.configured ? "owner" : null,
        }
      : server,
  );
}
