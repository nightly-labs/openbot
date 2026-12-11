import { LOCAL_SERVER_ID, type ServerSummary } from "@openbot/contracts/ipc";
import type { AgentLiveVoiceUnused } from "@openbot/ui/features/settings/AgentVoiceSelect";
import { serverSupportsCapability } from "../servers/server-capabilities";
import { speechPort } from "../speech/speech-port";
import type { CodexLivePort } from "./stores/codex-live-conversation-store";
import type { GeminiLivePort } from "./stores/gemini-live-conversation-store";
import type { VoiceConversationKind } from "./stores/voice-session-store";

export interface LivePorts {
  codex?: CodexLivePort | undefined;
  gemini?: GeminiLivePort | undefined;
}

export async function chooseVoiceKind(
  server: ServerSummary | undefined,
  codexSignedIn: boolean,
  ports: LivePorts,
): Promise<VoiceConversationKind> {
  const serverId = server?.id ?? LOCAL_SERVER_ID;
  if (ports.gemini) return "gemini-live";
  if (ports.codex) return "codex-live";
  const remote = server?.kind === "remote";
  const codex = serverCanUseCodexLive(server) && codexSignedIn;
  const gemini = !remote || serverSupportsCapability(server, "gemini-live-voice-v1");
  if (!codex && !gemini) return "transcribed";
  const settings = await speechPort().voice.getSpeechSettings();
  if (gemini && settings.geminiLive && (await speechPort().voice.getGeminiLiveStatus(serverId)).available)
    return "gemini-live";
  return codex && settings.codexLive ? "codex-live" : "transcribed";
}

export function fallbackVoiceKind(ports: LivePorts): VoiceConversationKind {
  return ports.codex ? "codex-live" : "transcribed";
}

export function serverCanUseCodexLive(server: ServerSummary | undefined): boolean {
  return server?.kind !== "remote" || serverSupportsCapability(server, "live-voice-v1");
}

export async function liveVoiceUnused(
  server: ServerSummary | undefined,
  codexSignedIn: boolean,
  ports: LivePorts,
): Promise<AgentLiveVoiceUnused | undefined> {
  const kind = await chooseVoiceKind(server, codexSignedIn, ports).catch(() => fallbackVoiceKind(ports));
  if (kind === "codex-live") return undefined;
  return kind === "gemini-live" ? "gemini" : "spoken";
}
