import {
  type ClientAgentSummary,
  type ConversationSnapshot,
  isClientAgentSummary,
  isConversationWithReadState,
  isQueuedMessageReceipt,
} from "@openbot/contracts/ipc";
import { guardedListDecoder } from "@openbot/contracts/ipc-decoding";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { readTeamHostCompatibility, TEAM_WEB_CLIENT_PROTOCOL } from "@openbot/contracts/team-protocol/current";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { runTeamEffect } from "@openbot/team-client";
import {
  RemoteDirectoryError,
  type RemoteTeamDirectoryClient,
  type RemoteTeamHost,
} from "@openbot/team-client/remote-directory";
import { createRemoteTeamPeer, type RemoteTeamEvent } from "@openbot/team-client/remote-peer";
import { t } from "./text";

const decodeAgents = guardedListDecoder(isClientAgentSummary, "agents");

interface ConnectionEvents {
  expired(): void;
  revoked(): void;
  offline(): void;
  resync(): void;
  event(event: RemoteTeamEvent): void;
}

export class PanelError extends Error {}

export function connectServer(directory: RemoteTeamDirectoryClient, host: RemoteTeamHost, events: ConnectionEvents) {
  let ready = false;
  let connecting = false;
  let closing = false;
  let paginated = false;
  const peer = createRemoteTeamPeer(
    {
      current: {
        async getBootstrap(hostId, key, sessionId) {
          try {
            return await runTeamEffect(directory.createBootstrap(hostId, key, sessionId));
          } catch (error) {
            if (error instanceof RemoteDirectoryError && error.status === 401) events.expired();
            throw error;
          }
        },
        endSession: (id) => (closing ? Promise.resolve() : runTeamEffect(directory.endSession(id))),
        async onConnectionUpdate(update) {
          if (update.code === "session_revoked") events.revoked();
          else if (ready && update.state === "offline") {
            ready = false;
            events.offline();
          } else if (ready && update.resync) events.resync();
        },
        async onTeamEvent(id, event) {
          if (ready && id === host.hostId) events.event(event);
        },
      },
    },
    { clientKind: "extension", clientProtocol: TEAM_WEB_CLIENT_PROTOCOL, waitForHost: host.hosted, wireSavings: true },
  );

  async function request(method: string, path: string, body: TeamProtocolV2Json = {}) {
    const result = await peer.execute({ id: crypto.randomUUID(), type: "request", method, path, body });
    if (!result.ok || (result.status ?? 500) >= 400) throw new PanelError(t("webClient.error.requestFailed"));
    return result.body;
  }

  async function connect(): Promise<void> {
    ready = false;
    const result = await peer.execute({
      id: crypto.randomUUID(),
      type: "connect",
      hostId: host.hostId,
      hostPublicKey: host.devicePublicKey,
    });
    if (!result.ok) throw new PanelError(t("server.install.offline", { name: host.name }));
    const { support, negotiated } = await readTeamHostCompatibility(
      () => request("GET", TEAM_API_ROUTES.compatibility),
      TEAM_WEB_CLIENT_PROTOCOL,
    );
    if (negotiated.update)
      throw new PanelError(
        negotiated.update === "client_update_required"
          ? t("extension.obsidian.update")
          : t("server.compatibility.updateHostTitle", { name: host.name }),
      );
    paginated = support.capabilities.includes("conversation-pagination");
    ready = true;
  }

  return {
    get ready() {
      return ready;
    },
    get connecting() {
      return connecting;
    },
    networkRestored: () => peer.networkRestored(),
    async connect(): Promise<void> {
      connecting = true;
      try {
        await connect();
      } finally {
        connecting = false;
      }
    },
    async agents(): Promise<ClientAgentSummary[]> {
      return decodeAgents(await request("GET", TEAM_API_ROUTES.agents.all));
    },
    async conversation(agentId: string): Promise<ConversationSnapshot> {
      const path = paginated
        ? `${TEAM_API_ROUTES.agent.conversationPage(agentId)}?limit=50`
        : TEAM_API_ROUTES.agent.conversation(agentId);
      const value = await request("GET", path);
      if (!isConversationWithReadState(value) || value.agentId !== agentId)
        throw new PanelError(t("app.errorStatus.messageLoad"));
      return value;
    },
    async send(agentId: string, text: string, clientMessageId: string): Promise<void> {
      const receipt = await request("POST", TEAM_API_ROUTES.agent.messages(agentId), {
        text,
        attachmentDraftIds: [],
        clientMessageId,
        replyToMessageId: null,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      if (!isQueuedMessageReceipt(receipt)) throw new PanelError(t("webClient.error.deliveryUnconfirmed"));
    },
    async close(): Promise<void> {
      closing = true;
      ready = false;
      await peer.dispose();
    },
  };
}

export type Connection = ReturnType<typeof connectServer>;
