import type { HookCallbackMatcher } from "@anthropic-ai/claude-agent-sdk";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";

export interface OpenBotAgentName {
  readonly id: string;
  readonly name: string;
}

export type OpenBotAgentNames = () => readonly OpenBotAgentName[];

const SUBAGENT_TOOLS = new Set(["Agent", "Task"]);
const SEND_TOOL = "SendMessage";
const CLAUDE_PARENT_TARGET = "main";

const targetKey = (value: string) => value.trim().toLowerCase();

export function claudeTeammateSendHook(selfAgentId: string, agents: OpenBotAgentNames): HookCallbackMatcher {
  const subagentNames = new Set<string>();
  return {
    matcher: [...SUBAGENT_TOOLS, SEND_TOOL].join("|"),
    hooks: [
      async (input) => {
        if (input.hook_event_name !== "PreToolUse" || !isDynamicRecord(input.tool_input)) return {};
        if (SUBAGENT_TOOLS.has(input.tool_name)) {
          if (isString(input.tool_input.name)) subagentNames.add(targetKey(input.tool_input.name));
          return {};
        }
        if (input.tool_name !== SEND_TOOL || !isString(input.tool_input.to)) return {};
        const target = targetKey(input.tool_input.to);
        if (target === CLAUDE_PARENT_TARGET || subagentNames.has(target)) return {};
        const teammate = agents().find(
          (agent) => agent.id !== selfAgentId && (targetKey(agent.id) === target || targetKey(agent.name) === target),
        );
        if (!teammate) return {};
        return {
          hookSpecificOutput: {
            hookEventName: "PreToolUse",
            permissionDecision: "deny",
            permissionDecisionReason: sourceText("error.backend.claudeSendMessageTeammate", {
              name: teammate.name,
              id: teammate.id,
            }),
          },
        };
      },
    ],
  };
}
