import { cloudSpeechModel, type SpeechModelStatus } from "@openbot/contracts/ipc";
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

export function speechModelMissing(): boolean {
  const phase = speechModelStatus()?.phase;
  const server = voiceServer();
  return (phase === "missing" || phase === "error") && server !== undefined && server?.routes.speech !== true;
}

export function speechModelFindsLanguage(): boolean {
  const modelId = speechModelStatus()?.modelId;
  return modelId !== undefined && cloudSpeechModel(modelId) !== undefined;
}
