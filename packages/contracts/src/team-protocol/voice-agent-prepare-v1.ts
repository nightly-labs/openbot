import { isDynamicRecord, isString } from "../runtime-values";
import { adminRoute, empty, identifier } from "./admin-wire";

export const VOICE_AGENT_PREPARE_CAPABILITY = "voice-agent-prepare-v1";
export const VOICE_AGENT_PREPARE_ROUTE = "/v1/voice/prepare-agent";

export function decodeVoiceAgentPrepareRequest(value: unknown): { agentId: string } {
  const agentId = identifier(isDynamicRecord(value) ? value.agentId : null);
  if (!isString(agentId)) throw new Error("Invalid voice agent.");
  return { agentId };
}

export const VOICE_AGENT_PREPARE_CODEC = adminRoute(decodeVoiceAgentPrepareRequest, empty);
