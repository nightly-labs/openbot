import { describe, expect, it } from "vitest";
import { avatarHeadColor } from "../../bloub-avatar";
import type { AgentProfile } from "../../data";
import { ownMessageAuthor } from "./own-bubble";

function makeAgent(overrides: Partial<AgentProfile> = {}): AgentProfile {
  return {
    id: "agent-1",
    name: "Nova",
    title: "Assistant",
    description: "",
    notifications: true,
    provider: { kind: "claude", id: "claude" } as AgentProfile["provider"],
    model: "claude-sonnet" as AgentProfile["model"],
    reasoningEffort: "medium" as AgentProfile["reasoningEffort"],
    threadId: null,
    avatarSeed: "seed-1",
    avatarHue: null,
    avatarColor: null,
    avatarUrl: null,
    time: "",
    preview: "",
    ...overrides,
  };
}

describe("ownMessageAuthor", () => {
  it("uses avatarHue even when the agent has a custom avatar image", () => {
    const agent = makeAgent({
      avatarUrl: "https://example.com/custom.png",
      avatarHue: 0,
    });
    const author = ownMessageAuthor({
      name: "You",
      style: "solid",
      agent,
      chatColor: "#4699fe",
    });
    expect(author).toEqual({
      kind: "you",
      name: "You",
      chatColor: avatarHeadColor("seed-1", 0, null).toLowerCase(),
      solidBubble: true,
    });
  });

  it("falls back to chatColor when custom avatar image has no avatarHue or avatarColor", () => {
    const agent = makeAgent({
      avatarUrl: "https://example.com/custom.png",
      avatarHue: null,
      avatarColor: null,
    });
    const author = ownMessageAuthor({
      name: "You",
      style: "solid",
      agent,
      chatColor: "#4699fe",
    });
    expect(author).toEqual({
      kind: "you",
      name: "You",
      chatColor: "#4699fe",
    });
  });
});
