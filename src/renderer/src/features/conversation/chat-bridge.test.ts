import { describe, expect, it } from "vitest";
import { buildChatBridgePrompt, CHAT_BRIDGE_MAX_PROMPT_CHARS, importChatBridgeReply } from "./chat-bridge";

const base = {
  agentName: "Ada",
  provider: "codex",
  model: "gpt-5",
  memories: ["Likes short answers"],
  files: ["/work/a.ts"],
  messages: [
    { author: "user", text: "Fix the bug", status: "completed" },
    { author: "assistant", text: "Looking now", status: "completed" },
    { author: "assistant", text: "partial", status: "streaming" },
  ],
} as const;

describe("buildChatBridgePrompt", () => {
  it("keeps identity, workspace, task, memory, files and finished messages", () => {
    const prompt = buildChatBridgePrompt({
      ...base,
      instructions: "You are Ada.",
      workspace: "/work",
      task: { title: "Fix bug", state: "running", progress: "half done" },
    });
    for (const part of ["You are Ada.", "/work", "Fix bug (running)", "half done", "Likes short answers", "/work/a.ts"])
      expect(prompt).toContain(part);
    expect(prompt).toContain("User: Fix the bug");
    expect(prompt).toContain("Agent: Looking now");
    expect(prompt).not.toContain("partial");
  });

  it("redacts secrets in every part", () => {
    const prompt = buildChatBridgePrompt(
      { ...base, memories: ["key sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789"] },
      () => "[x]",
    );
    expect(prompt).not.toContain("sk-ant");
    expect(prompt).toContain("[x]");
  });

  it("drops the oldest messages to fit the size limit", () => {
    const messages = Array.from({ length: 30 }, (_, index) => ({
      author: "user" as const,
      text: `m${index} ${"x".repeat(5000)}`,
      status: "completed" as const,
    }));
    const prompt = buildChatBridgePrompt({ ...base, messages }, (text) => text);
    expect(prompt.length).toBeLessThanOrEqual(CHAT_BRIDGE_MAX_PROMPT_CHARS);
    expect(prompt).toContain("m29 ");
    expect(prompt).not.toContain("m0 ");
    expect(prompt).toContain("older messages left out");
  });
});

describe("importChatBridgeReply", () => {
  it("rejects empty and oversized text", () => {
    expect(importChatBridgeReply("  \n")).toEqual({ ok: false, reason: "empty" });
    expect(importChatBridgeReply("x".repeat(60_001))).toEqual({ ok: false, reason: "tooLong" });
  });
  it("frames a reply", () => {
    const result = importChatBridgeReply(" Hello ");
    expect(result.ok && result.text.endsWith("\n\nHello")).toBe(true);
  });
});
