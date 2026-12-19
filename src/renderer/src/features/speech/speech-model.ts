import {
  cloudSpeechModel,
  isLocalSpeechModelId,
  localSpeechModel,
  localSpeechModelReads,
  type SpeechLanguage,
  type SpeechModelStatus,
} from "@openbot/contracts/ipc";
import { writtenInChinese, writtenInNorwegian } from "@openbot/contracts/speech-language";
import { createSignal } from "solid-js";
import { speechPort } from "./speech-port";
import { voiceServer } from "./voice-server";

const [status, setStatus] = createSignal<SpeechModelStatus | null>(null, {
  equals: (before, after) => before?.phase === after?.phase && before?.modelId === after?.modelId,
});
let following = false;

export function followSpeechModel(): void {
  if (following) return;
  following = true;
  const voice = speechPort().voice;
  voice.onSpeechModelStatus((next) => setStatus(next));
  void voice.getSpeechModelStatus().then(
    (next) => setStatus((current) => current ?? next),
    () => undefined,
  );
}

function speechModelStatus(): SpeechModelStatus | null {
  followSpeechModel();
  return status();
}

export function speechModelReady(): boolean {
  return speechModelStatus()?.phase === "ready" || voiceServer()?.routes.speech === true;
}

export function localSpeechReady(): boolean {
  const model = speechModelStatus();
  const server = voiceServer();
  return (
    server !== undefined && !server?.routes.speech && isLocalSpeechModelId(model?.modelId) && model?.phase === "ready"
  );
}

export function speechModelMissing(): boolean {
  const phase = speechModelStatus()?.phase;
  const server = voiceServer();
  return (phase === "missing" || phase === "error") && server !== undefined && server?.routes.speech !== true;
}

export function speechModelLanguage(
  text: string,
  detected: SpeechLanguage | null,
): { language: SpeechLanguage | null } | undefined {
  const modelId = speechModelStatus()?.modelId;
  if (modelId !== undefined && cloudSpeechModel(modelId))
    return { language: detected === "da" && writtenInNorwegian(text) ? null : detected };
  const local = modelId === undefined ? undefined : localSpeechModel(modelId);
  if (!local) return detected ? { language: detected } : undefined;
  if (detected) return localSpeechModelReads(local, detected) ? { language: detected } : undefined;
  return local.readsChinese && writtenInChinese(text) ? { language: null } : undefined;
}
