import { isKnownAgentProvider } from "@openbot/contracts/agent-providers";
import {
  type AgentModelId,
  type AgentPendingRuntime,
  type AgentProviderRef,
  type AgentReasoningEffort,
  type AgentStatus,
  agentNextProviderAccountId,
  type ClientAgentModelOption,
  type UpdateAgentInput,
} from "@openbot/contracts/ipc";
import { classifyFailure } from "@openbot/telemetry";
import { findModelOption } from "@openbot/ui/components/provider-accounts";
import type { DashboardModelPicker } from "@openbot/ui/features/dashboard/DashboardView";
import { currentText } from "@openbot/ui/text";
import { actionToast } from "../../action-toast";

type RuntimeAgent = Readonly<{
  id: string;
  provider: AgentProviderRef;
  model: AgentModelId;
  reasoningEffort: AgentReasoningEffort;
  providerAccountId?: string | undefined;
  pendingRuntime?: AgentPendingRuntime | undefined;
}>;

type AgentRuntimePatch = Pick<UpdateAgentInput, "provider" | "model" | "reasoningEffort" | "providerAccountId">;

export function dashboardModelPicker(input: {
  agent: RuntimeAgent | undefined;
  modelOptions: ClientAgentModelOption[];
  agentStatus: AgentStatus;
  save: (agentId: string, updates: AgentRuntimePatch) => Promise<void>;
}): DashboardModelPicker | undefined {
  const agent = input.agent;
  if (!agent || input.modelOptions.length === 0) return undefined;
  const runtime = agent.pendingRuntime ?? agent;
  const currentProvider = runtime.provider;
  if (!isKnownAgentProvider(currentProvider)) return undefined;
  const save = (updates: AgentRuntimePatch, errorKey: "composer.error.changeModel" | "composer.error.changeEffort") =>
    input.save(agent.id, updates).catch((error: unknown) => {
      const text = currentText();
      actionToast.error(text.t(errorKey), {
        description: text.errorMessage(error, text.t("dashboard.error.tryAgain")),
        report: { operation: "other", source: "action", cause_code: classifyFailure(error) },
      });
    });
  return {
    provider: currentProvider,
    value: runtime.model,
    reasoningEffort: runtime.reasoningEffort,
    modelOptions: input.modelOptions,
    agentStatus: input.agentStatus,
    accountChoice: true,
    providerAccountId: agentNextProviderAccountId(agent),
    onChange: (model, provider, accountId, effort) => {
      const option = findModelOption(input.modelOptions, input.agentStatus.providers, provider, model);
      if (!option) return;
      const preferred = effort ?? runtime.reasoningEffort;
      const reasoningEffort = option.supportedReasoningEfforts.includes(preferred)
        ? preferred
        : option.defaultReasoningEffort;
      void save(
        accountId === undefined
          ? { provider, model, reasoningEffort }
          : { provider, model, reasoningEffort, providerAccountId: accountId },
        "composer.error.changeModel",
      );
    },
    onReasoningEffortChange: (effort) => void save({ reasoningEffort: effort }, "composer.error.changeEffort"),
  };
}
