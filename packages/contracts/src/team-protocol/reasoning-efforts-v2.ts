import type { AgentReasoningEffort } from "../ipc-agent-identity";
import {
  TEAM_REASONING_EFFORTS,
  TEAM_REASONING_EFFORTS_CAPABILITY,
  type TeamReasoningEffortJson,
  withLegacyReasoningEfforts,
  withMappedReasoningEfforts,
} from "./reasoning-efforts-v1";

export const TEAM_PERSISTENT_REASONING_CAPABILITY = "reasoning-efforts-v2";

export const TEAM_REASONING_EFFORTS_V2 = [
  ...TEAM_REASONING_EFFORTS,
  "persistent",
] as const satisfies readonly AgentReasoningEffort[];

export type TeamPeerReasoningEfforts = "legacy" | "v1" | "v2";

export function teamPeerReasoningEfforts(capabilities: ReadonlySet<string>): TeamPeerReasoningEfforts {
  if (!capabilities.has(TEAM_REASONING_EFFORTS_CAPABILITY)) return "legacy";
  return capabilities.has(TEAM_PERSISTENT_REASONING_CAPABILITY) ? "v2" : "v1";
}

export function withPeerReasoningEfforts<T>(value: T, peer: TeamPeerReasoningEfforts): T | TeamReasoningEffortJson {
  if (peer === "v2") return value;
  if (peer === "v1") return withMappedReasoningEfforts(value, reasoningEffortV1);
  return withLegacyReasoningEfforts(value);
}

function reasoningEffortV1(effort: AgentReasoningEffort): AgentReasoningEffort {
  return effort === "persistent" ? "ultra" : effort;
}
