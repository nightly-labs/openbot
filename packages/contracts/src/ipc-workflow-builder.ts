import { type AgentProviderRef, isAgentProviderRef } from "./agent-providers";
import { INPUT_LIMITS } from "./input-limits";
import { type AgentModelId, type AgentReasoningEffort, isAgentModel, isReasoningEffort } from "./ipc-agent-identity";
import { type AgentTask, isAgentTask } from "./ipc-agent-tasks";
import { isBoundedString, isIdentifier } from "./ipc-bounded-values";
import { type DynamicRecord, isDynamicRecord } from "./runtime-values";

export const WORKFLOW_BUILDER_AGENT_ID = "openbot-workflow-builder";
export const WORKFLOW_BUILDER_STEP_LIMIT = 24;

const CONTEXT_ID = /^[A-Za-z0-9_-]{1,128}$/;

function isContextId(value: unknown): value is string {
  return typeof value === "string" && CONTEXT_ID.test(value);
}

export function isWorkflowBuilderAgentId(agentId: string | null | undefined): boolean {
  return agentId === WORKFLOW_BUILDER_AGENT_ID;
}

export function withoutWorkflowBuilder<Agent extends { id: string }>(agents: readonly Agent[]): Agent[] {
  return agents.filter((agent) => !isWorkflowBuilderAgentId(agent.id));
}

export interface OpenWorkflowBuilderInput {
  workflowId: string;
}

export interface WorkflowBuilderRuntime {
  provider: AgentProviderRef;
  model: AgentModelId;
  reasoningEffort: AgentReasoningEffort;
}

export interface WorkflowBuilderSession extends WorkflowBuilderRuntime {
  agentId: string;
  task: AgentTask | null;
}

export interface SetWorkflowBuilderRuntimeInput extends WorkflowBuilderRuntime {
  workflowId: string;
}

export interface SendWorkflowBuilderInput {
  workflowId: string;
  text: string;
  stepIds?: string[];
  attachmentDraftIds?: string[];
  clientMessageId?: string;
}

export function isWorkflowBuilderSession(value: unknown): value is WorkflowBuilderSession {
  return (
    isDynamicRecord(value) &&
    isWorkflowBuilderAgentId(isIdentifier(value.agentId) ? value.agentId : null) &&
    isWorkflowBuilderRuntime(value) &&
    (value.task === null || isAgentTask(value.task))
  );
}

function isWorkflowBuilderRuntime(value: DynamicRecord): boolean {
  return isAgentProviderRef(value.provider) && isAgentModel(value.model) && isReasoningEffort(value.reasoningEffort);
}

export function parseSetWorkflowBuilderRuntimeInput(value: unknown): SetWorkflowBuilderRuntimeInput {
  if (
    !isDynamicRecord(value) ||
    !isContextId(value.workflowId) ||
    !isAgentProviderRef(value.provider) ||
    !isAgentModel(value.model) ||
    !isReasoningEffort(value.reasoningEffort)
  )
    throw new Error("Invalid workflow builder model.");
  return {
    workflowId: value.workflowId,
    provider: value.provider,
    model: value.model,
    reasoningEffort: value.reasoningEffort,
  };
}

export function parseOpenWorkflowBuilderInput(value: unknown): OpenWorkflowBuilderInput {
  if (!isDynamicRecord(value) || !isContextId(value.workflowId)) throw new Error("Invalid workflow builder request.");
  return { workflowId: value.workflowId };
}

export function parseSendWorkflowBuilderInput(value: unknown): SendWorkflowBuilderInput {
  if (
    !isDynamicRecord(value) ||
    !isContextId(value.workflowId) ||
    !isBoundedString(value.text, INPUT_LIMITS.messageText)
  )
    throw new Error("Invalid workflow builder message.");
  const stepIds = optionalIds(value.stepIds, WORKFLOW_BUILDER_STEP_LIMIT, isContextId);
  const attachmentDraftIds = optionalIds(value.attachmentDraftIds, INPUT_LIMITS.attachments, isIdentifier);
  if (value.clientMessageId !== undefined && !isIdentifier(value.clientMessageId))
    throw new Error("Invalid workflow builder message.");
  if (!value.text.trim() && !attachmentDraftIds?.length) throw new Error("Invalid workflow builder message.");
  return {
    workflowId: value.workflowId,
    text: value.text,
    ...(stepIds?.length ? { stepIds } : {}),
    ...(attachmentDraftIds?.length ? { attachmentDraftIds } : {}),
    ...(value.clientMessageId === undefined ? {} : { clientMessageId: value.clientMessageId }),
  };
}

function optionalIds(value: unknown, limit: number, isId: (item: unknown) => item is string): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > limit || !value.every(isId))
    throw new Error("Invalid workflow builder message.");
  return [...new Set(value)];
}

const CONTEXT_PATTERN = /^<workflow id="([A-Za-z0-9_-]{1,128})"(?: steps="([A-Za-z0-9_,-]*)")? \/>\n/;

export function workflowBuilderText(input: Pick<SendWorkflowBuilderInput, "workflowId" | "text" | "stepIds">): string {
  const steps = input.stepIds?.length ? ` steps="${input.stepIds.join(",")}"` : "";
  return `<workflow id="${input.workflowId}"${steps} />\n${input.text}`;
}

export interface WorkflowBuilderText {
  workflowId: string | null;
  stepIds: string[];
  text: string;
}

export function splitWorkflowBuilderText(value: string): WorkflowBuilderText {
  const match = CONTEXT_PATTERN.exec(value);
  if (!match?.[1]) return { workflowId: null, stepIds: [], text: value };
  return {
    workflowId: match[1],
    stepIds: (match[2] ?? "").split(",").filter(isContextId),
    text: value.slice(match[0].length),
  };
}
