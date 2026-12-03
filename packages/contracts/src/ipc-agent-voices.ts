import { isIdentifier } from "./ipc-bounded-values";
import {
  CODEX_LIVE_VOICES,
  type CodexLiveVoice,
  type ElevenLabsSpeechVoice,
  isCodexLiveVoice,
  isSpeechVoice,
  SPEECH_VOICES,
  type SpeechVoice,
  type XaiSpeechVoice,
} from "./ipc-voice";
import { type DynamicRecord, isDynamicRecord } from "./runtime-values";

export const AGENT_VOICES_LIMIT = 1000;

export interface AgentVoiceEntry {
  agentId: string;
  live: CodexLiveVoice | null;
  spoken: SpeechVoice | null;
}

export interface AgentVoices {
  agents: AgentVoiceEntry[];
}

export interface AgentVoiceChange {
  agentId: string;
  live?: CodexLiveVoice | null | undefined;
  spoken?: SpeechVoice | null | undefined;
}

export interface AgentVoiceChanges {
  agents: AgentVoiceChange[];
}

export type VoiceGender = "female" | "male";

export const LIVE_VOICE_GENDERS: Partial<Record<CodexLiveVoice, VoiceGender>> = {
  juniper: "female",
  maple: "female",
  vale: "female",
  sol: "female",
  spruce: "male",
  ember: "male",
  breeze: "male",
  arbor: "male",
  cove: "male",
};

const ELEVENLABS_VOICES_BY_GENDER = {
  female: ["alice", "jessica", "sarah"],
  male: ["chris", "eric", "george"],
} as const satisfies Record<VoiceGender, readonly ElevenLabsSpeechVoice[]>;

const XAI_VOICES_BY_GENDER = {
  female: ["eve", "ara"],
  male: ["leo", "rex"],
} as const satisfies Record<VoiceGender, readonly XaiSpeechVoice[]>;

export function speechVoiceGender(voice: SpeechVoice): VoiceGender {
  return voice.startsWith("F") ? "female" : "male";
}

function speechVoiceNumber(voice: SpeechVoice): number {
  return Number(voice.slice(1)) - 1;
}

function pick<Voice>(voices: readonly Voice[], index: number): Voice {
  const voice = voices[index % voices.length];
  if (voice === undefined) throw new Error("Empty voice list.");
  return voice;
}

export function elevenLabsVoiceFor(voice: SpeechVoice): ElevenLabsSpeechVoice {
  return pick(ELEVENLABS_VOICES_BY_GENDER[speechVoiceGender(voice)], speechVoiceNumber(voice));
}

export function xaiVoiceFor(voice: SpeechVoice): XaiSpeechVoice {
  return pick(XAI_VOICES_BY_GENDER[speechVoiceGender(voice)], speechVoiceNumber(voice));
}

export function distinctAgentVoices(agentIds: readonly string[]): AgentVoiceEntry[] {
  const used: Record<VoiceGender, number> = { female: 0, male: 0 };
  return agentIds.map((agentId, index) => {
    const live = pick(CODEX_LIVE_VOICES, index);
    const gender = LIVE_VOICE_GENDERS[live] ?? (index % 2 === 0 ? "female" : "male");
    const spoken = pick(
      SPEECH_VOICES.filter((voice) => speechVoiceGender(voice) === gender),
      used[gender],
    );
    used[gender] += 1;
    return { agentId, live, spoken };
  });
}

export function agentVoiceEntryOf(agent: {
  id: string;
  liveVoice?: CodexLiveVoice | undefined;
  spokenVoice?: SpeechVoice | undefined;
}): AgentVoiceEntry {
  return { agentId: agent.id, live: agent.liveVoice ?? null, spoken: agent.spokenVoice ?? null };
}

function hasOnlyKeys(value: DynamicRecord, keys: readonly string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

export function isAgentVoiceEntry(value: unknown): value is AgentVoiceEntry {
  return (
    isDynamicRecord(value) &&
    hasOnlyKeys(value, ["agentId", "live", "spoken"]) &&
    isIdentifier(value.agentId) &&
    (value.live === null || isCodexLiveVoice(value.live)) &&
    (value.spoken === null || isSpeechVoice(value.spoken))
  );
}

export function isAgentVoices(value: unknown): value is AgentVoices {
  return (
    isDynamicRecord(value) &&
    hasOnlyKeys(value, ["agents"]) &&
    Array.isArray(value.agents) &&
    value.agents.length <= AGENT_VOICES_LIMIT &&
    value.agents.every(isAgentVoiceEntry) &&
    new Set(value.agents.map((entry) => entry.agentId)).size === value.agents.length
  );
}

function isAgentVoiceChange(value: unknown): value is AgentVoiceChange {
  return (
    isDynamicRecord(value) &&
    hasOnlyKeys(value, ["agentId", "live", "spoken"]) &&
    isIdentifier(value.agentId) &&
    (value.live !== undefined || value.spoken !== undefined) &&
    (value.live === undefined || value.live === null || isCodexLiveVoice(value.live)) &&
    (value.spoken === undefined || value.spoken === null || isSpeechVoice(value.spoken))
  );
}

function isAgentVoiceChanges(value: unknown): value is AgentVoiceChanges {
  return (
    isDynamicRecord(value) &&
    hasOnlyKeys(value, ["agents"]) &&
    Array.isArray(value.agents) &&
    value.agents.length <= AGENT_VOICES_LIMIT &&
    value.agents.every(isAgentVoiceChange) &&
    new Set(value.agents.map((entry) => entry.agentId)).size === value.agents.length
  );
}

export function agentVoiceChangeBody(change: AgentVoiceChange): Record<string, string | null> {
  const body: Record<string, string | null> = { agentId: change.agentId };
  if (change.live !== undefined) body.live = change.live;
  if (change.spoken !== undefined) body.spoken = change.spoken;
  return body;
}

export function parseAgentVoiceChanges(value: unknown): AgentVoiceChanges {
  if (!isAgentVoiceChanges(value)) throw new Error("Invalid agent voices.");
  return {
    agents: value.agents.map((change) => ({
      agentId: change.agentId,
      ...(change.live === undefined ? {} : { live: change.live }),
      ...(change.spoken === undefined ? {} : { spoken: change.spoken }),
    })),
  };
}
