import {
  decodeHostGitHubConnectorRepositories,
  decodeHostGitHubConnectorStatus,
  githubPage,
  withoutGitHubPages,
} from "@openbot/contracts/ipc";
import {
  CONNECTORS_CAPABILITY,
  CONNECTORS_ROUTES,
  GITHUB_ACCOUNTS_CAPABILITY,
  GITHUB_ACCOUNTS_ROUTES,
} from "@openbot/contracts/team-protocol/connectors-v1";
import type { TeamCurrentCapability } from "@openbot/contracts/team-protocol/current";
import { sourceText } from "@openbot/i18n/source";
import type { Effect } from "effect";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { GitHubConnectorService } from "../github-connector-service";
import type { ResponseDecoder } from "../remote-host-decoding";
import type { RemoteRequestInit } from "../remote-server-client";
import type { RemoteWorkflowError } from "../remote-service-effects";
import { handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";
import { stringPayload } from "./validation";

export interface GitHubConnectorIpcDependencies {
  githubConnector: Pick<
    GitHubConnectorService,
    | "status"
    | "connect"
    | "cancel"
    | "disconnect"
    | "disconnectAccount"
    | "repositories"
    | "openVerification"
    | "openInstall"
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
  openExternal: (url: string) => Promise<void>;
}

export function githubConnectorIpcHandlers({
  githubConnector,
  remoteServers,
  openExternal,
}: GitHubConnectorIpcDependencies): Pick<IpcGroupHandlers, "githubConnector"> {
  function post<T>(
    serverId: string,
    path: string,
    decoder: ResponseDecoder<T>,
    body: Record<string, string> = {},
  ): Promise<T> {
    if (!remoteServers.supportsCapability(serverId, CONNECTORS_CAPABILITY))
      throw new Error(sourceText("error.team.connectorsUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, path, decoder, { method: "POST", body }));
  }
  const hostStatus = (serverId: string, path: string = CONNECTORS_ROUTES.githubStatus) =>
    post(serverId, path, decodeHostGitHubConnectorStatus);
  async function open(address: string | null): Promise<void> {
    const page = githubPage(address);
    if (page) await openExternal(page);
  }

  return {
    githubConnector: {
      status: handler(() => githubConnector.status()),
      connect: handler(() => runCauseEffect(githubConnector.connect(true))),
      cancel: handler(() => githubConnector.cancel()),
      disconnect: handler(() => runCauseEffect(githubConnector.disconnect(true))),
      disconnectAccount: payloadHandler(stringPayload("login"), (login) =>
        runCauseEffect(githubConnector.disconnectAccount(login, true)),
      ),
      repositories: handler(() => runCauseEffect(githubConnector.repositories())),
      openVerification: handler(() => runCauseEffect(githubConnector.openVerification())),
      openInstall: handler(() => runCauseEffect(githubConnector.openInstall())),
      hostStatus: scopedQueryHandler({
        local: () => githubConnector.status(),
        remote: async (serverId) => withoutGitHubPages(await hostStatus(serverId)),
      }),
      hostConnect: scopedQueryHandler({
        local: () => runCauseEffect(githubConnector.connect(true)),
        remote: async (serverId) => {
          const status = await hostStatus(serverId, CONNECTORS_ROUTES.githubConnect);
          if (status.state === "pending") void open(status.verificationUri).catch(() => undefined);
          return withoutGitHubPages(status);
        },
      }),
      hostCancel: scopedQueryHandler({
        local: () => githubConnector.cancel(),
        remote: async (serverId) => withoutGitHubPages(await hostStatus(serverId, CONNECTORS_ROUTES.githubCancel)),
      }),
      hostDisconnect: scopedQueryHandler({
        local: () => runCauseEffect(githubConnector.disconnect(true)),
        remote: async (serverId) => {
          const before = await hostStatus(serverId);
          const status = await hostStatus(serverId, CONNECTORS_ROUTES.githubDisconnect);
          if (before.state === "connected" || before.state === "expired")
            void open(status.revokeUrl).catch(() => undefined);
          return withoutGitHubPages(status);
        },
      }),
      hostDisconnectAccount: scopedHandler(stringPayload("login"), {
        local: (login) => runCauseEffect(githubConnector.disconnectAccount(login, true)),
        remote: async (login, serverId) => {
          if (!remoteServers.supportsCapability(serverId, GITHUB_ACCOUNTS_CAPABILITY))
            throw new Error(sourceText("error.team.connectorsUnsupported"));
          const status = await post(
            serverId,
            GITHUB_ACCOUNTS_ROUTES.githubDisconnectAccount,
            decodeHostGitHubConnectorStatus,
            { login },
          );
          void open(status.revokeUrl).catch(() => undefined);
          return withoutGitHubPages(status);
        },
      }),
      hostRepositories: scopedQueryHandler({
        local: () => runCauseEffect(githubConnector.repositories()),
        remote: (serverId) =>
          post(serverId, CONNECTORS_ROUTES.githubRepositories, decodeHostGitHubConnectorRepositories),
      }),
      hostOpenVerification: scopedQueryHandler({
        local: () => runCauseEffect(githubConnector.openVerification()),
        remote: async (serverId) => open((await hostStatus(serverId)).verificationUri),
      }),
      hostOpenInstall: scopedQueryHandler({
        local: () => runCauseEffect(githubConnector.openInstall()),
        remote: async (serverId) => open((await hostStatus(serverId)).installUrl),
      }),
    },
  };
}
