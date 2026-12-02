import {
  type AgentAdminSettings,
  type AgentStatus,
  type AvatarImageInput,
  type ClientAgentModelOption,
  isAgentStatus,
  isClientAgentModelOption,
  type UpdateAgentAdminSettingsInput,
  type UpdateAgentInput,
} from "@openbot/contracts/ipc";
import { guardedListDecoder } from "@openbot/contracts/ipc-decoding";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_ADMIN_CAPABILITY } from "@openbot/contracts/team-protocol/agent-admin-v1";
import { AGENT_COLORS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-colors-v1";
import {
  AGENT_PENDING_RUNTIME_CAPABILITY,
  AGENT_PENDING_RUNTIME_ROUTES,
  pendingRuntimeUpdateBody,
} from "@openbot/contracts/team-protocol/agent-pending-runtime-v1";
import { CHAT_COLORS_CAPABILITY } from "@openbot/contracts/team-protocol/chat-colors-v1";
import { CHAT_HISTORY_CAPABILITY, CHAT_HISTORY_ROUTES } from "@openbot/contracts/team-protocol/chat-history-v1";
import { CONTEXT_RESET_CAPABILITY, CONTEXT_RESET_ROUTES } from "@openbot/contracts/team-protocol/context-reset-v1";
import { CLAUDE_ASK_FIRST_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { runTeamEffect } from "@openbot/team-client";
import { bytesToBase64 } from "@openbot/team-client/base64";
import {
  getAgentAdminSettings,
  setAgentChatColor,
  setAgentColor,
  updateAgentAdminSettings,
} from "@openbot/team-client/team-admin-requests";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { currentText } from "@openbot/ui/text";

const decodeModels = guardedListDecoder(isClientAgentModelOption, "models");
const ignore = () => null;

export function createAgentSettingsApi(request: TeamApiRequest, capabilities: readonly string[]) {
  const has = (capability: string) => capabilities.includes(capability);
  const send = (method: string, path: string, body?: TeamProtocolV2Json) => request(method, path, ignore, body);

  return {
    claudeAsksFirst: has(CLAUDE_ASK_FIRST_CAPABILITY),

    async catalog(): Promise<{ models: ClientAgentModelOption[]; status: AgentStatus }> {
      const [models, status] = await Promise.all([
        request("GET", TEAM_API_ROUTES.agents.models, decodeModels),
        request("GET", TEAM_API_ROUTES.agents.status, (value) => {
          if (!isAgentStatus(value)) throw new Error(currentText().t("extension.connection.requestFailed"));
          return value;
        }),
      ]);
      return { models, status };
    },

    async updateAgent(input: UpdateAgentInput): Promise<void> {
      const runtimeChange = has(AGENT_PENDING_RUNTIME_CAPABILITY) ? pendingRuntimeUpdateBody(input) : null;
      if (runtimeChange) {
        await send("POST", AGENT_PENDING_RUNTIME_ROUTES.update, runtimeChange);
        return;
      }
      const {
        providerAccountId: _providerAccountId,
        backupModels: _backupModels,
        leaveUsageLimit: _leaveUsageLimit,
        avatarColor,
        chatColor,
        ...fields
      } = input;
      const chatColors = has(CHAT_COLORS_CAPABILITY);
      if (chatColor !== undefined && !chatColors) throw new Error(currentText().t("error.team.chatColorsUnsupported"));
      if (chatColor !== undefined)
        await runTeamEffect(setAgentChatColor(request, { agentId: input.agentId, color: chatColor }));
      const colors = has(AGENT_COLORS_CAPABILITY);
      const { avatarHue: _avatarHue, ...withoutHue } = fields;
      const profile = colors && avatarColor ? withoutHue : fields;
      if (colors && avatarColor !== undefined)
        await runTeamEffect(setAgentColor(request, { agentId: input.agentId, color: avatarColor }));
      const colourRouted = chatColor !== undefined || (colors && avatarColor !== undefined);
      if (!colourRouted || Object.entries(profile).some(([key, value]) => key !== "agentId" && value !== undefined))
        await send("PATCH", TEAM_API_ROUTES.agent.one(input.agentId), { ...profile });
    },

    async setAvatar(agentId: string, image: AvatarImageInput | null): Promise<void> {
      if (!image) {
        await send("DELETE", TEAM_API_ROUTES.agent.avatar(agentId));
        return;
      }
      await request(
        "PUT",
        TEAM_API_ROUTES.agent.avatar(agentId),
        ignore,
        {},
        {
          name: "avatar",
          mimeType: image.mimeType,
          base64: bytesToBase64(image.bytes),
        },
      );
    },

    async adminSettings(agentId: string): Promise<AgentAdminSettings | null> {
      if (!has(AGENT_ADMIN_CAPABILITY)) return null;
      return runTeamEffect(getAgentAdminSettings(request, agentId)).catch(() => null);
    },
    async updatePermissions(input: UpdateAgentAdminSettingsInput): Promise<AgentAdminSettings> {
      return runTeamEffect(updateAgentAdminSettings(request, input));
    },

    startNewChat: has(CONTEXT_RESET_CAPABILITY)
      ? async (agentId: string) => {
          await send("POST", CONTEXT_RESET_ROUTES.clear, { agentId });
        }
      : null,
    deleteHistory: has(CHAT_HISTORY_CAPABILITY)
      ? async (agentId: string) => {
          await send("POST", CHAT_HISTORY_ROUTES.agentDelete, { agentId });
        }
      : null,
  };
}

export type AgentSettingsApi = ReturnType<typeof createAgentSettingsApi>;
