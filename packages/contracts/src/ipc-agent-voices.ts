import { isIdentifier } from "./ipc-bounded-values";
import { type CodexLiveVoice, isCodexLiveVoice, isSpeechVoice, type SpeechVoice } from "./ipc-voice";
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

export function speechVoiceGender(voice: SpeechVoice): VoiceGender {
  return voice.startsWith("F") ? "female" : "male";
}

export function agentVoiceEntryOf(agent: {
  id: string;
  liveVoice?: CodexLiveVoice | undefined;
  spokenVoice?: SpeechVoice | undefined;
}): AgentVoiceEntry {
  return { agentId: agent.id, live: agent.liveVoice ?? null, spoken: agent.spokenVoice ?? null };
}

export const NO_AGENT_VOICE = { live: null, spoken: null } as const satisfies Omit<AgentVoiceEntry, "agentId">;

export function withAgentVoiceChange<
  Agent extends { liveVoice?: CodexLiveVoice | undefined; spokenVoice?: SpeechVoice | undefined },
>(agent: Agent, change: Omit<AgentVoiceChange, "agentId">): Agent {
  const next = { ...agent };
  if (change.live === null) delete next.liveVoice;
  else if (change.live) next.liveVoice = change.live;
  if (change.spoken === null) delete next.spokenVoice;
  else if (change.spoken) next.spokenVoice = change.spoken;
  return next;
}

export function agentVoiceUpdateOf(change: AgentVoiceChange): {
  agentId: string;
  liveVoice?: CodexLiveVoice | null;
  spokenVoice?: SpeechVoice | null;
} {
  return {
    agentId: change.agentId,
    ...(change.live === undefined ? {} : { liveVoice: change.live }),
    ...(change.spoken === undefined ? {} : { spokenVoice: change.spoken }),
  };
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
