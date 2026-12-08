import {
  decodeVoiceSpeechRequest,
  VOICE_SPEECH_CAPABILITY,
  VOICE_SPEECH_ROUTES,
} from "@openbot/contracts/team-protocol/voice-speech-v1";
import { encodeVoiceServerWav } from "@openbot/contracts/voice-server";
import { isFixedSourceText, sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiVoiceSpeech } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson } from "./request-helpers";

export async function routeVoiceSpeech(
  context: TeamApiRequestContext,
  voice: TeamApiVoiceSpeech | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json } = context;
  if (method !== "POST" || url.pathname !== VOICE_SPEECH_ROUTES.speak) return "unmatched";
  if (!voice || !capabilities.has(VOICE_SPEECH_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.voiceSpeechUnsupported"));
  const body = await readJson(request);
  let input: ReturnType<typeof decodeVoiceSpeechRequest>;
  try {
    input = decodeVoiceSpeechRequest(body);
  } catch {
    throw new HttpError(400, sourceText("error.team.requestFailed"));
  }
  try {
    const audio = await runCauseEffect(voice.speak(input));
    const wav = encodeVoiceServerWav(audio.pcm, audio.sampleRate);
    return json(200, { audio: Buffer.from(wav).toString("base64") });
  } catch (error) {
    if (error instanceof Error && isFixedSourceText(error.message)) throw new HttpError(409, error.message);
    throw error;
  }
}
