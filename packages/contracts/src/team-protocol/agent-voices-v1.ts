import { isDynamicRecord, isOneOf } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
} from "./admin-wire";
import { isLiveVoiceName, type LiveVoiceName } from "./live-voice-v1";

export const AGENT_VOICES_CAPABILITY = "agent-voices-v1";
export const AGENT_VOICES_ROUTES = {
  read: "/v1/agent-voices",
  set: "/v1/agent-voices/set",
} as const;
export const AGENT_VOICES_EVENT = "agent-voices-changed";

const AGENT_VOICES_WIRE_LIMIT = 1000;
const SPOKEN_VOICE_NAMES = ["F1", "F2", "F3", "F4", "F5", "M1", "M2", "M3", "M4", "M5"] as const;

export type AgentSpokenVoiceName = (typeof SPOKEN_VOICE_NAMES)[number];

const isSpokenVoiceName = (input: unknown): input is AgentSpokenVoiceName => isOneOf(SPOKEN_VOICE_NAMES, input);

const liveVoice: AdminDecoder = (input) => {
  if (!isLiveVoiceName(input)) throw new Error("Invalid agent voice.");
  return input;
};
const spokenVoice: AdminDecoder = (input) => {
  if (!isSpokenVoiceName(input)) throw new Error("Invalid agent voice.");
  return input;
};
const ENTRY_KEYS = ["agentId", "live", "spoken"];
const onlyEntryKeys =
  (decode: AdminDecoder): AdminDecoder =>
  (input) => {
    if (!isDynamicRecord(input) || Object.keys(input).some((key) => !ENTRY_KEYS.includes(key)))
      throw new Error("Invalid agent voice.");
    return decode(input);
  };
const entry = onlyEntryKeys(fields({ agentId: identifier, live: nullable(liveVoice), spoken: nullable(spokenVoice) }));
const change = onlyEntryKeys((input) => {
  if (!isDynamicRecord(input) || (input.live === undefined && input.spoken === undefined))
    throw new Error("Invalid agent voice.");
  return fields({ agentId: identifier }, { live: nullable(liveVoice), spoken: nullable(spokenVoice) })(input);
});
const uniqueAgents =
  (decode: AdminDecoder): AdminDecoder =>
  (input) => {
    const decoded = decode(input);
    const agents = isDynamicRecord(decoded) && Array.isArray(decoded.agents) ? decoded.agents : [];
    const ids = agents.map((item) => (isDynamicRecord(item) ? item.agentId : null));
    if (new Set(ids).size !== ids.length) throw new Error("Invalid agent voices.");
    return decoded;
  };
const exact =
  (decode: AdminDecoder): AdminDecoder =>
  (input) => {
    if (!isDynamicRecord(input) || Object.keys(input).some((key) => key !== "agents"))
      throw new Error("Invalid agent voices.");
    return decode(input);
  };
const snapshot = uniqueAgents(fields({ agents: list(entry, AGENT_VOICES_WIRE_LIMIT) }));
const changes = uniqueAgents(fields({ agents: list(change, AGENT_VOICES_WIRE_LIMIT) }));

export const AGENT_VOICES_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [AGENT_VOICES_ROUTES.read, adminRoute(empty, snapshot)],
  [AGENT_VOICES_ROUTES.set, adminRoute(exact(changes), snapshot)],
]);

export interface AgentVoicesWireEntry {
  agentId: string;
  live: LiveVoiceName | null;
  spoken: AgentSpokenVoiceName | null;
}

export interface AgentVoicesSnapshot {
  agents: AgentVoicesWireEntry[];
}

export type AgentVoicesEvent = { type: typeof AGENT_VOICES_EVENT } & AgentVoicesSnapshot;

export function decodeAgentVoicesSnapshot(input: unknown): AgentVoicesSnapshot {
  const decoded = snapshot(input);
  if (!isDynamicRecord(decoded) || !Array.isArray(decoded.agents)) throw new Error("Invalid agent voices.");
  return {
    agents: decoded.agents.map((item) => {
      if (
        !isDynamicRecord(item) ||
        typeof item.agentId !== "string" ||
        !(item.live === null || isLiveVoiceName(item.live)) ||
        !(item.spoken === null || isSpokenVoiceName(item.spoken))
      )
        throw new Error("Invalid agent voices.");
      return { agentId: item.agentId, live: item.live, spoken: item.spoken };
    }),
  };
}

export function agentVoicesEvent(input: unknown): AgentVoicesEvent | null {
  if (!isDynamicRecord(input) || input.type !== AGENT_VOICES_EVENT) return null;
  return { type: AGENT_VOICES_EVENT, ...decodeAgentVoicesSnapshot({ agents: input.agents }) };
}
