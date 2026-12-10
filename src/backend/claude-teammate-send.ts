import type { HookCallbackMatcher, HookInput } from "@anthropic-ai/claude-agent-sdk";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";

export interface OpenBotAgentName {
  readonly id: string;
  readonly name: string;
}

export type OpenBotAgentNames = (agentId: string) => readonly OpenBotAgentName[];

export interface ClaudeTeammateSendHooks {
  readonly PreToolUse: HookCallbackMatcher;
  readonly PostToolUse: HookCallbackMatcher;
}

const SUBAGENT_TOOLS = ["Agent", "Task"];
const SEND_TOOL = "SendMessage";
const CLAUDE_PARENT_TARGET = "main";

const targetKey = (value: string) => value.trim().toLowerCase();

function refusal(target: string, teammates: readonly OpenBotAgentName[]): string {
  const [only] = teammates;
  if (only && teammates.length === 1)
    return sourceText("error.backend.claudeSendMessageTeammate", { name: only.name, id: only.id });
  return sourceText("error.backend.claudeSendMessageTeammates", {
    name: target,
    ids: teammates.map((teammate) => `"${teammate.id}"`).join(", "),
  });
}

export function claudeTeammateSendHooks(selfAgentId: string, agents: OpenBotAgentNames): ClaudeTeammateSendHooks {
  const subagentNames = new Set<string>();
  const recordSubagent = async (input: HookInput) => {
    if (input.hook_event_name !== "PostToolUse" || !isDynamicRecord(input.tool_input)) return {};
    if (SUBAGENT_TOOLS.includes(input.tool_name) && isString(input.tool_input.name))
      subagentNames.add(targetKey(input.tool_input.name));
    return {};
  };
  const redirectTeammate = async (input: HookInput) => {
    if (input.hook_event_name !== "PreToolUse" || input.tool_name !== SEND_TOOL) return {};
    if (!isDynamicRecord(input.tool_input) || !isString(input.tool_input.to)) return {};
    const target = targetKey(input.tool_input.to);
    if (target === CLAUDE_PARENT_TARGET || subagentNames.has(target)) return {};
    const teammates = agents(selfAgentId).filter(
      (agent) => agent.id !== selfAgentId && (targetKey(agent.id) === target || targetKey(agent.name) === target),
    );
    if (teammates.length === 0) return {};
    return {
      hookSpecificOutput: {
        hookEventName: "PreToolUse" as const,
        permissionDecision: "deny" as const,
        permissionDecisionReason: refusal(input.tool_input.to.trim(), teammates),
      },
    };
  };
  return {
    PreToolUse: { matcher: SEND_TOOL, hooks: [redirectTeammate] },
    PostToolUse: { matcher: SUBAGENT_TOOLS.join("|"), hooks: [recordSubagent] },
  };
}
