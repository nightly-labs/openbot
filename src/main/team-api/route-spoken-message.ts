import { agentHearsAudio } from "@openbot/contracts/agent-providers";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { isString } from "@openbot/contracts/runtime-values";
import { SPOKEN_MESSAGE_CAPABILITY, SPOKEN_MESSAGE_ROUTES } from "@openbot/contracts/team-protocol/spoken-message-v1";
import { sourceText } from "@openbot/i18n/source";
import type { TeamApiAdmin, TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAgentLevel, stringField } from "./request-helpers";
import { sendConversationMessage } from "./route-agent-conversation";

export async function routeSpokenMessage(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "listAgents" | "meetEnabled" | "sendMessage">,
  admin: TeamApiAdmin | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request } = context;
  if (method !== "POST" || url.pathname !== SPOKEN_MESSAGE_ROUTES.send) return "unmatched";
  if (!capabilities.has(SPOKEN_MESSAGE_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.spokenMessagesUnsupported"));
  const body = await readJson(request);
  const agentId = stringField(body, "agentId");
  const agent = hiddenAgentIds.has(agentId) ? undefined : agents.listAgents().find(({ id }) => id === agentId);
  if (!agent) throw new HttpError(404, sourceText("error.team.agentNotFound"));
  requireAgentLevel(context, agentId, "chat");
  const voiceRecordingDraftId = isString(body.voiceRecordingDraftId) ? body.voiceRecordingDraftId : undefined;
  if (voiceRecordingDraftId !== undefined) {
    const hearingModels = admin?.agentHost?.listAudioModels().map((model) => ({ ...model, hearsAudio: true }));
    if (!admin?.voiceAudio || !hearingModels || !agentHearsAudio(agent, hearingModels))
      throw new HttpError(400, sourceText("error.team.voiceAudioUnsupported"));
  }
  return sendConversationMessage(context, agents, body, {
    agentId,
    text: stringField(body, "text", voiceRecordingDraftId !== undefined, INPUT_LIMITS.messageText),
    attachmentDraftIds: [],
    replyToMessageId: null,
    ...(voiceRecordingDraftId !== undefined ? { voiceRecordingDraftId } : {}),
    spoken: true,
  });
}
