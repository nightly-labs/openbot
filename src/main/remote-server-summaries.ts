import type { ServerSummary } from "@openbot/contracts/ipc";
import { LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import { REMOTE_CHAT_CONTENT_CAPABILITY } from "@openbot/contracts/team-protocol/remote-chat-content-v1";
import type { RemoteServerConnectionStatus } from "./remote-server-connection-status";
import type { StoredRemoteServerView } from "./remote-server-store";
import { remoteServerLogoUrl } from "./remote-server-urls";

export function remoteServerSummaries(
  servers: readonly StoredRemoteServerView[],
  activeServerId: string,
  statusFor: (serverId: string) => RemoteServerConnectionStatus,
  localMemberLimit: Pick<ServerSummary, "memberLimit" | "licenseRaisesMemberLimit"> = {},
  isThisComputer: (serverId: string) => boolean = () => false,
  keyChangedAt: (serverId: string) => number | undefined = () => undefined,
  includeLocalServer = true,
): ServerSummary[] {
  const localKeyChangedAt = keyChangedAt(LOCAL_SERVER_ID);
  const localSummary: ServerSummary[] =
    includeLocalServer || servers.length === 0
      ? [
          {
            id: LOCAL_SERVER_ID,
            notificationsMuted: false,
            notificationsMutedUntil: null,
            notificationLevel: "all",
            name: "Local",
            kind: "local",
            state: "online",
            apiUrl: null,
            remoteDesktopAvailable: false,
            logoUrl: null,
            role: null,
            active: activeServerId === LOCAL_SERVER_ID,
            ...localMemberLimit,
            ...(localKeyChangedAt === undefined ? {} : { keyChangedAt: localKeyChangedAt }),
            compatibility: null,
            issue: null,
          },
        ]
      : [];
  return [
    ...localSummary,
    ...servers.map((server) => {
      const status = statusFor(server.id);
      const changedAt = keyChangedAt(server.id);
      return {
        id: server.id,
        notificationsMuted: false,
        notificationsMutedUntil: null,
        notificationLevel: "all" as const,
        name: server.name,
        kind: "remote" as const,
        state: status.state,
        apiUrl: server.transport === "webrtc-v2" ? null : server.apiUrl,
        remoteDesktopAvailable: server.remoteDesktopAvailable ?? false,
        logoUrl: server.logoVersion ? remoteServerLogoUrl(server.id, server.logoVersion) : null,
        ...(server.appearance === undefined ? {} : { appearance: server.appearance }),
        role: server.role,
        ...(server.username === undefined ? {} : { username: server.username }),
        active: activeServerId === server.id,
        ...(server.memberLimit === undefined ? {} : { memberLimit: server.memberLimit }),
        ...(server.licenseRaisesMemberLimit === undefined
          ? {}
          : { licenseRaisesMemberLimit: server.licenseRaisesMemberLimit }),
        ...(server.hosted === undefined ? {} : { hosted: server.hosted }),
        ...(server.restartAvailable === undefined ? {} : { restartAvailable: server.restartAvailable }),
        ...(server.storageGb === undefined ? {} : { storageGb: server.storageGb }),
        ...(server.paymentRequired ? { paymentRequired: true as const } : {}),
        ...(server.customPlan ? { customPlan: server.customPlan } : {}),
        ...(changedAt === undefined ? {} : { keyChangedAt: changedAt }),
        ...(isThisComputer(server.id) ? { thisComputer: true as const } : {}),
        compatibility: status.compatibility,
        issue: status.issue,
        connectionSequence: status.connectionSequence,
        ...(status.capabilitiesPending ? { capabilitiesPending: true as const } : {}),
        hostRestart: status.hostRestart ?? null,
        hostedSleep: status.hostedSleep ?? null,
        hostedIssue: status.hostedIssue ?? null,
        hostedStart: status.hostedStart ?? null,
      };
    }),
  ];
}

export function predatesRemoteChatContent(server: ServerSummary | undefined): boolean {
  return (
    server?.state === "online" &&
    !server.capabilitiesPending &&
    server.compatibility?.negotiatedProtocol != null &&
    !server.compatibility.capabilities.includes(REMOTE_CHAT_CONTENT_CAPABILITY)
  );
}
