import {
  AGENT_REASONING_EFFORTS,
  type AgentModelOption,
  type AgentSummary,
  defaultProviderModel,
  isReasoningEffort,
} from "@openbot/contracts/ipc";
import { lightModel } from "./model-choice";
import { inputPrice } from "./usage-pricing";

export function backgroundModel(agent: AgentSummary, models: readonly AgentModelOption[]): AgentModelOption | null {
  const listed = (id: string) => models.find((model) => model.provider === agent.provider && model.id === id);
  const own = listed(agent.model);
  if (!own) return null;
  const smaller = lightModel(agent.provider, models) ?? listed(defaultProviderModel(agent.provider));
  if (!smaller || smaller.id === own.id) return own;
  const ownPrice = inputPrice(agent.provider, own.id);
  const smallerPrice = inputPrice(agent.provider, smaller.id);
  return ownPrice !== null && smallerPrice !== null && smallerPrice < ownPrice ? smaller : own;
}

export function withBackgroundEffort(
  model: AgentModelOption,
  minimum: "none" | "minimal" = "minimal",
): AgentModelOption {
  if (model.reasoningEffortConfigurable === false) return model;
  const effort = AGENT_REASONING_EFFORTS.find(
    (candidate) => (candidate !== "none" || minimum === "none") && model.supportedReasoningEfforts.includes(candidate),
  );
  return effort ? { ...model, defaultReasoningEffort: effort } : model;
}

/**
 * 專為 Ultrafast Text Helper 挑選推理強度：若有明確指定且模型支援則沿用，
 * 否則依 AGENT_REASONING_EFFORTS 順序挑最低檔（none → minimal → low → ...）以降低延遲。
 */
export function withUltrafastTextEffort(model: AgentModelOption, requested?: string | null): AgentModelOption {
  if (model.reasoningEffortConfigurable === false) return model;
  if (
    requested !== undefined &&
    requested !== null &&
    isReasoningEffort(requested) &&
    model.supportedReasoningEfforts.includes(requested)
  ) {
    return { ...model, defaultReasoningEffort: requested };
  }
  const effort = AGENT_REASONING_EFFORTS.find((candidate) => model.supportedReasoningEfforts.includes(candidate));
  return effort ? { ...model, defaultReasoningEffort: effort } : model;
}
