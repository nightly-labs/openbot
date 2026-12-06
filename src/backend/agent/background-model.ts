import {
  AGENT_REASONING_EFFORTS,
  type AgentModelOption,
  type AgentSummary,
  defaultProviderModel,
} from "@openbot/contracts/ipc";
import { inputPrice } from "./usage-pricing";

const PREFERRED_BACKGROUND_MODELS: Partial<Record<AgentSummary["provider"], readonly string[]>> = {
  antigravity: ["gemini-4-hydrogen", "gemini-3.8-flash"],
};

export function backgroundModel(agent: AgentSummary, models: readonly AgentModelOption[]): AgentModelOption | null {
  const listed = (id: string) => models.find((model) => model.provider === agent.provider && model.id === id);
  const own = listed(agent.model);
  if (!own) return null;
  const ownPrice = inputPrice(agent.provider, own.id);
  if (ownPrice === null) return own;
  const candidates = [...(PREFERRED_BACKGROUND_MODELS[agent.provider] ?? []), defaultProviderModel(agent.provider)];
  for (const id of candidates) {
    const smaller = listed(id);
    if (!smaller || smaller.id === own.id) continue;
    const smallerPrice = inputPrice(agent.provider, smaller.id);
    if (smallerPrice !== null && smallerPrice < ownPrice) return smaller;
  }
  return own;
}

export function withBackgroundEffort(model: AgentModelOption): AgentModelOption {
  if (model.reasoningEffortConfigurable === false) return model;
  const effort = AGENT_REASONING_EFFORTS.find(
    (candidate) => candidate !== "none" && model.supportedReasoningEfforts.includes(candidate),
  );
  return effort ? { ...model, defaultReasoningEffort: effort } : model;
}
