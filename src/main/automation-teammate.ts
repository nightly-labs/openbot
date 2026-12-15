import { randomUUID } from "node:crypto";
import {
  type AgentSummary,
  agentComputerUseEnabled,
  type UpdateAgentInput,
  workspaceAccessEnforced,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { AgentLifecycleFailed, type AgentService } from "../backend/agent-service";
import type { SidebarLayoutStore } from "../backend/sidebar-layout-store";
import type { ApprovalAutomation } from "./approval-automation-store";
import type { AutomationTeammateInput } from "./automation-server";

export interface AutomationTeammateDependencies {
  service: Pick<AgentService, "listAgents" | "createAgent" | "updateAgent">;
  sidebarLayout: Pick<SidebarLayoutStore, "getSnapshot" | "withProfileAssignment">;
  approvalAutomation: Pick<ApprovalAutomation, "autoApproves" | "set">;
}

function lifecycleFailure(cause: unknown): AgentLifecycleFailed {
  return new AgentLifecycleFailed({ operation: "create teammate", cause });
}

export function automationTeammateCreator({
  service,
  sidebarLayout,
  approvalAutomation,
}: AutomationTeammateDependencies) {
  return (input: AutomationTeammateInput): Effect.Effect<AgentSummary, AgentLifecycleFailed> => {
    const parent = service.listAgents().find((agent) => agent.id === input.parentId);
    if (!parent) return Effect.fail(lifecycleFailure(new Error(sourceText("error.agent.gone"))));
    const runtime =
      input.runtime.provider === undefined ? { ...parentRuntime(parent), ...input.runtime } : input.runtime;
    const limits: Pick<UpdateAgentInput, "access" | "computerUse"> = {
      ...(workspaceAccessEnforced(parent) ? { access: "workspace" } : {}),
      ...(agentComputerUseEnabled(parent) ? {} : { computerUse: false }),
    };
    const sectionId = sidebarLayout.getSnapshot().agentAssignments[parent.id] ?? null;
    const create = (assign?: (agentId: string) => Effect.Effect<unknown, { readonly cause: unknown }>) =>
      service.createAgent(
        {
          name: input.name,
          description: input.description,
          initialMessage: input.initialMessage,
          avatarSeed: randomUUID(),
          avatarHue: null,
          ...runtime,
          ...(input.operationId === undefined ? {} : { operationId: input.operationId }),
        },
        (agent) =>
          Effect.gen(function* () {
            if (assign) yield* assign(agent.id).pipe(Effect.mapError((failure) => lifecycleFailure(failure.cause)));
            if (!approvalAutomation.autoApproves(parent.id) && approvalAutomation.autoApproves(agent.id))
              yield* approvalAutomation
                .set({ agentId: agent.id, autoApprove: false })
                .pipe(Effect.mapError((failure) => lifecycleFailure(failure.cause)));
            if (input.title === undefined && Object.keys(limits).length === 0) return agent;
            return yield* service.updateAgent({
              agentId: agent.id,
              ...(input.title === undefined ? {} : { title: input.title }),
              ...limits,
            });
          }),
      );
    return sectionId === null
      ? create()
      : sidebarLayout
          .withProfileAssignment(sectionId, create)
          .pipe(
            Effect.mapError((failure) =>
              failure instanceof AgentLifecycleFailed ? failure : lifecycleFailure(failure.cause),
            ),
          );
  };
}

function parentRuntime(parent: AgentSummary): AutomationTeammateInput["runtime"] {
  return {
    provider: parent.provider,
    model: parent.model,
    reasoningEffort: parent.reasoningEffort,
    ...(parent.providerAccountId ? { providerAccountId: parent.providerAccountId } : {}),
  };
}
