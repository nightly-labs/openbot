import { agentHearsAudio } from "@openbot/contracts/agent-providers";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { canAdministerServer } from "@openbot/contracts/ipc";
import { isString } from "@openbot/contracts/runtime-values";
import {
  VOICE_MESSAGE_AUDIO_CAPABILITY,
  VOICE_MESSAGE_AUDIO_ROUTES,
} from "@openbot/contracts/team-protocol/voice-message-audio-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAdmin, TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import { countSentMessage, type RouteOutcome, type TeamApiRequestContext } from "./request-context";
import { memberSender, readJson, requireAdmin, requireAgentLevel, stringField } from "./request-helpers";

export async function routeVoiceMessageAudio(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "listAgents" | "sendMessage">,
  admin: TeamApiAdmin | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  const path = url.pathname;
  if (method !== "POST" || !Object.values<string>(VOICE_MESSAGE_AUDIO_ROUTES).includes(path)) return "unmatched";
  const settings = admin?.agentHost;
  const voiceAudio = admin?.voiceAudio;
  if (!settings || !voiceAudio || !capabilities.has(VOICE_MESSAGE_AUDIO_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.voiceAudioUnsupported"));
  if (path === VOICE_MESSAGE_AUDIO_ROUTES.settings || path === VOICE_MESSAGE_AUDIO_ROUTES.update) {
    requireAdmin(member);
    const change = await readJson(request);
    if (path === VOICE_MESSAGE_AUDIO_ROUTES.settings) return json(200, voiceAudio.read());
    return json(
      200,
      await runCauseEffect(
        voiceAudio.set({ provider: stringField(change, "provider"), enabled: change.enabled === true }),
      ),
    );
  }
  const body = await readJson(request);
  if (path === VOICE_MESSAGE_AUDIO_ROUTES.models) {
    const models = settings.listAudioModels();
    const visibility = admin?.modelVisibility;
    const listed = visibility ? await runCauseEffect(visibility.picker(models)) : models;
    return json(200, { models: listed.map(({ provider, id }) => ({ provider, id })) });
  }
  const agentId = stringField(body, "agentId");
  const agent = hiddenAgentIds.has(agentId) ? undefined : agents.listAgents().find(({ id }) => id === agentId);
  if (!agent) throw new HttpError(404, sourceText("error.team.agentNotFound"));
  requireAgentLevel(context, agentId, "chat");
  const hearingModels = settings.listAudioModels().map((model) => ({ ...model, hearsAudio: true }));
  if (!agentHearsAudio(agent, hearingModels)) throw new HttpError(400, sourceText("error.team.voiceAudioUnsupported"));
  return json(
    202,
    countSentMessage(
      context,
      body,
      await runCauseEffect(
        agents.sendMessage(
          {
            agentId,
            text: stringField(body, "text", true, INPUT_LIMITS.messageText),
            attachmentDraftIds: [],
            replyToMessageId: null,
            voiceRecordingDraftId: stringField(body, "voiceRecordingDraftId"),
            ...(isString(body.clientMessageId) ? { clientMessageId: body.clientMessageId } : {}),
          },
          memberSender(member),
          isString(body.timezone) ? body.timezone : undefined,
          context.fromChrome,
          canAdministerServer(member.role),
        ),
      ),
    ),
  );
}
