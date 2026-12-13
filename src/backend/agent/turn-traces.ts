import type { AgentProviderId } from "@openbot/contracts/agent-providers";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  CONVERSATION_MEMORY_CHANGES_ITEM_TYPE,
  CONVERSATION_PLAN_ITEM_TYPE,
  CONVERSATION_SUBAGENTS_ITEM_TYPE,
  CONVERSATION_TRACE_STEP_LIMIT,
  CONVERSATION_TRACE_TEXT_LIMIT,
  type ConversationFileChange,
  type ConversationMessage,
  type ConversationTraceStep,
  type ConversationTraceStepKind,
  type ConversationTurnTrace,
} from "@openbot/contracts/ipc";
import { redactText } from "@openbot/logging";

export interface ToolOutcome {
  tool: string | null;
  result: string | null;
  evidence: string | null;
}

interface RunningTrace {
  provider: AgentProviderId;
  startedAt: string;
  steps: Map<string, ConversationTraceStep>;
  outcomes: Map<string, ToolOutcome>;
  commands: Set<string>;
  startedTools: Set<string>;
  limited: boolean;
  modelRequests: number | null;
}

function measuredSteps(trace: RunningTrace, end: string) {
  const start = Date.parse(trace.startedAt);
  const finish = Date.parse(end);
  let commandMs = 0;
  let toolMs = 0;
  let lastToolEnd = start;
  let lastCommandEnd = start;
  let timedCommands = 0;
  for (const step of trace.steps.values()) {
    if (!trace.startedTools.has(step.id) || !step.endedAt) continue;
    const from = Date.parse(step.startedAt);
    const to = Math.min(finish, Date.parse(step.endedAt));
    toolMs += Math.max(0, to - Math.max(from, lastToolEnd));
    lastToolEnd = Math.max(lastToolEnd, to);
    if (!trace.commands.has(step.id)) continue;
    timedCommands += 1;
    commandMs += Math.max(0, to - Math.max(from, lastCommandEnd));
    lastCommandEnd = Math.max(lastCommandEnd, to);
  }
  return {
    provider: trace.provider,
    turnMs: Math.max(0, finish - start),
    toolMs,
    commands: trace.commands.size,
    timedCommands,
    commandMs,
    modelRequests: trace.modelRequests,
    stepsLimited: trace.limited,
  };
}

export class TurnTraces {
  readonly #turns = new Map<string, RunningTrace>();

  begin(turnId: string, startedAt: string, provider: AgentProviderId): void {
    this.#turns.set(turnId, {
      provider,
      startedAt,
      steps: new Map(),
      outcomes: new Map(),
      commands: new Set(),
      startedTools: new Set(),
      limited: false,
      modelRequests: null,
    });
  }

  observeModelRequests(turnId: string, count: unknown): void {
    const trace = this.#turns.get(turnId);
    if (trace && typeof count === "number" && Number.isSafeInteger(count) && count > 0)
      trace.modelRequests = (trace.modelRequests ?? 0) + count;
  }

  observe(
    turnId: string,
    itemId: string,
    kind: ConversationTraceStepKind,
    event: {
      completed: boolean;
      failed?: boolean;
      text?: string | null;
      command?: string | null;
      shell?: boolean;
      recipientAgentIds?: string[] | null;
      fileChange?: ConversationFileChange | null;
      error?: string | null;
      tool?: string | null;
      result?: string | null;
      evidence?: string | null;
    },
  ): void {
    const trace = this.#turns.get(turnId);
    if (!trace || !itemId || itemId.length > INPUT_LIMITS.identifier) return;
    const now = new Date().toISOString();
    let step = trace.steps.get(itemId);
    if (!step) {
      if (trace.steps.size >= CONVERSATION_TRACE_STEP_LIMIT) {
        trace.limited = true;
        return;
      }
      step = { id: itemId, kind, startedAt: now, endedAt: null };
      trace.steps.set(itemId, step);
    }
    if (step.kind !== "tool") step.kind = kind;
    if (kind === "tool" && !event.completed) trace.startedTools.add(itemId);
    if (event.shell) trace.commands.add(itemId);
    if (kind === "tool" && step.text === undefined && event.text)
      step.text = event.text.slice(0, CONVERSATION_TRACE_TEXT_LIMIT);
    const command = event.command?.trim();
    if (kind === "tool" && step.command === undefined && command)
      step.command = redactText(command).slice(0, CONVERSATION_TRACE_TEXT_LIMIT);
    if (kind === "tool" && step.recipientAgentIds === undefined && event.recipientAgentIds?.length)
      step.recipientAgentIds = [...event.recipientAgentIds];
    if (kind === "tool" && step.fileChange === undefined && event.fileChange) step.fileChange = event.fileChange;
    if (kind === "tool" && step.error === undefined && event.error) step.error = event.error;
    if (event.completed && step.endedAt === null) step.endedAt = now;
    if (event.completed && event.failed) step.failed = true;
    if (step.kind === "tool" && (event.tool || event.result || event.evidence)) {
      const outcome = trace.outcomes.get(itemId);
      trace.outcomes.set(itemId, {
        tool: outcome?.tool ?? event.tool ?? null,
        result: event.result ?? outcome?.result ?? null,
        evidence: event.evidence ?? outcome?.evidence ?? null,
      });
    }
  }

  toolOutcomes(turnId: string): ReadonlyMap<string, ToolOutcome> {
    return this.#turns.get(turnId)?.outcomes ?? new Map();
  }

  take(turnId: string, endedAt: string) {
    const trace = this.#turns.get(turnId);
    this.#turns.delete(turnId);
    if (!trace) return null;
    const result: ConversationTurnTrace = { startedAt: trace.startedAt, endedAt, steps: [...trace.steps.values()] };
    return { trace: result, metrics: measuredSteps(trace, endedAt) };
  }

  drop(turnId: string): void {
    this.#turns.delete(turnId);
  }

  clear(): void {
    this.#turns.clear();
  }
}

export function traceMessage(
  messages: readonly ConversationMessage[],
  turnId: string,
): ConversationMessage | undefined {
  let thinking: ConversationMessage | undefined;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.author !== "assistant" || message.turnId !== turnId) continue;
    if (message.itemType === "commentary") {
      thinking ??= message;
      continue;
    }
    if (
      message.itemType === "question_prompt" ||
      message.itemType === CONVERSATION_PLAN_ITEM_TYPE ||
      message.itemType === CONVERSATION_SUBAGENTS_ITEM_TYPE ||
      message.itemType === CONVERSATION_MEMORY_CHANGES_ITEM_TYPE
    )
      continue;
    if (message.text.trim()) return message;
  }
  return thinking;
}
