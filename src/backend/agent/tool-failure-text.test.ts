import { CONVERSATION_TRACE_TEXT_LIMIT } from "@openbot/contracts/ipc";
import { redactText } from "@openbot/logging";
import { describe, expect, it } from "vitest";
import { redactMcpValues } from "../mcp-redaction";
import type { ThreadItem } from "../protocol";
import { finishCheckPrompt } from "./finish-check";
import { toolFailureText, toolResultText } from "./thread-items";

const secret = "tok_9f8e7d6c5b4a3210";
const redact = (text: string) => redactMcpValues(text, [secret]);

function item(fields: { type: string; status: string; [key: string]: unknown }): ThreadItem {
  return { id: "item-1", ...fields };
}

describe("toolFailureText", () => {
  it("gives no text for a step that did not fail", () => {
    expect(toolFailureText(item({ type: "mcpToolCall", status: "completed", error: secret }), redact)).toBeNull();
  });

  it("masks a secret in the error of a failed tool", () => {
    const text = toolFailureText(
      item({ type: "mcpToolCall", status: "failed", error: { message: `401 for key ${secret}` } }),
      redact,
    );
    expect(text).toBe("401 for key •••");
  });

  it("masks a secret that the cut would divide", () => {
    const filler = "x".repeat(CONVERSATION_TRACE_TEXT_LIMIT - 8);
    const text = toolFailureText(
      item({ type: "dynamicToolCall", status: "failed", result: `${filler}${secret}` }),
      redact,
    );
    expect(text).toBe(`${filler}•••`);
    expect(text?.length).toBeLessThanOrEqual(CONVERSATION_TRACE_TEXT_LIMIT);
  });

  it("gives the error of a failed browser result in place of its page snapshot", () => {
    const result = JSON.stringify({
      tabId: "tab-1",
      status: "failed",
      error: `TypeError: no chat list for ${secret}`,
      steps: 3,
      snapshot: { title: "Chats", elements: Array.from({ length: 2000 }, (_, index) => `[e${index}] button`) },
    });
    const text = toolFailureText(
      item({
        type: "dynamicToolCall",
        namespace: "openbot_browser",
        tool: "run_script",
        status: "failed",
        contentItems: [
          { type: "inputText", text: result },
          { type: "inputText", text: "The tab was closed." },
        ],
      }),
      redact,
    );
    expect(text).toBe("TypeError: no chat list for •••\nThe tab was closed.");
  });

  it("keeps the end of a long command output, where the error is", () => {
    const output = `${"line\n".repeat(CONVERSATION_TRACE_TEXT_LIMIT)}npm ERR! token ${secret} is not valid`;
    const text = toolFailureText(item({ type: "toolCall", name: "Bash", status: "failed", error: output }), redact);
    expect(text?.endsWith("npm ERR! token ••• is not valid")).toBe(true);
    expect(text?.length).toBe(CONVERSATION_TRACE_TEXT_LIMIT);
  });
});

describe("toolResultText", () => {
  it("masks a secret in the result of a finished tool", () => {
    const text = toolResultText(
      item({ type: "toolCall", name: "mcp__openbot__create_routine", status: "completed", output: `saved ${secret}` }),
      redact,
    );
    expect(text).toBe("saved •••");
  });

  it("shows the start of a long JSON result and masks its secrets", () => {
    const routine = {
      routine: {
        id: "routine-1",
        active: true,
        schedule: { kind: "advanced", expression: "0 10 * * *" },
        apiKey: "plain-value-that-is-a-key",
        instruction: `Use ${secret} to read my mail. ${"Check my calendar. ".repeat(1_000)}`,
      },
    };
    const text = toolResultText(
      item({
        type: "toolCall",
        name: "mcp__openbot__update_routine",
        status: "completed",
        output: JSON.stringify(routine),
      }),
      (value) => redactText(redact(value)),
    );
    expect(text?.startsWith('{"routine":{"id":"routine-1","active":true,"schedule":')).toBe(true);
    expect(text).not.toContain("[redacted-unscanned]");
    expect(text).not.toContain(secret);
    expect(text).not.toContain("plain-value-that-is-a-key");
    expect(text?.length).toBe(CONVERSATION_TRACE_TEXT_LIMIT);
    const prompt = finishCheckPrompt({
      request: ["Turn on my Morning briefing routine at 10:00."],
      context: [],
      steps: [
        {
          id: "step-1",
          kind: "tool",
          startedAt: "2026-12-09T10:00:00.000Z",
          endedAt: "2026-12-09T10:00:01.000Z",
          tool: "openbot.update_routine",
          result: text ?? undefined,
        },
      ],
      plan: null,
      answer: "The routine is on at 10:00.",
      continuations: 0,
    });
    expect(prompt).toContain('- openbot.update_routine → {"routine":{"id":"routine-1","active":true,"schedule":');
    expect(prompt).not.toContain("[redacted-unscanned]");
    expect(prompt).not.toContain(secret);
    expect(prompt).not.toContain("plain-value-that-is-a-key");
  });

  it("keeps the end of a long command output", () => {
    const output = `${"line\n".repeat(CONVERSATION_TRACE_TEXT_LIMIT * 40)}done with token ${secret}`;
    const text = toolResultText(item({ type: "toolCall", name: "Bash", status: "completed", output }), redact);
    expect(text?.endsWith("done with token •••")).toBe(true);
    expect(text?.length).toBe(CONVERSATION_TRACE_TEXT_LIMIT);
  });
});
