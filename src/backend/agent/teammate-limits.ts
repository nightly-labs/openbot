import {
  type AgentSummary,
  agentComputerUseEnabled,
  type UpdateAgentInput,
  workspaceAccessEnforced,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { ApprovalAutomationPolicy } from "./approval-automation";

export function teammateLimits(
  parent: Pick<AgentSummary, "access" | "computerUse">,
): Pick<UpdateAgentInput, "access" | "computerUse"> {
  return {
    ...(workspaceAccessEnforced(parent) ? { access: "workspace" } : {}),
    ...(agentComputerUseEnabled(parent) ? {} : { computerUse: false }),
  };
}

export function keepTeammateApprovals(
  policy: ApprovalAutomationPolicy,
  parentId: string,
  agentId: string,
): Effect.Effect<void, { readonly cause: unknown }> {
  if (policy.autoApproves(parentId) || !policy.autoApproves(agentId)) return Effect.void;
  return Effect.asVoid(policy.set({ agentId, autoApprove: false }));
}
