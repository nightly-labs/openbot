import { type AgentProviderId, type AgentSummary, DEFAULT_AGENT_DEFAULTS } from "@openbot/contracts/ipc";
import { registerSecretValue } from "@openbot/logging";
import { describe, expect, it } from "vitest";
import { developerInstructionParts, developerInstructions } from "./developer-instructions";
import {
  OPENBOT_CORE_VOICE,
  OPENBOT_GROUP_CHAT_RULE,
  OPENBOT_HONESTY_AND_COMPLETION_RULE,
  OPENBOT_IDENTITY,
  OPENBOT_LORE,
  OPENBOT_REACTION_RULE,
  OPENBOT_REMIT_RULE,
  OPENBOT_REPLY_LANGUAGE_RULE,
  openBotChannelAssignmentLead,
  openBotIdentity,
  openBotOpeningPersonality,
  openBotVoicePersonality,
  USER_LANGUAGE_LINE,
} from "./openbot-personality";
import { sideQuestionPrompt } from "./side-question";

function makeAgent(provider: AgentProviderId, name = "Mina"): AgentSummary {
  return {
    id: `agent-${provider}`,
    name,
    title: "Operations",
    description: "Handles daily checks.",
    notifications: false,
    provider,
    model: "test-model",
    reasoningEffort: "medium",
    threadId: null,
    workspacePath: "/workspace",
    preview: "",
    updatedAt: null,
    avatarSeed: "mina",
    avatarHue: null,
    avatarUrl: null,
  };
}

describe("OpenBot unified personality", () => {
  it("builds dynamic identity with the agent name and title or OpenBot default without em dashes", () => {
    expect(openBotIdentity()).toBe(OPENBOT_IDENTITY);
    expect(openBotIdentity("OpenBot")).toBe(OPENBOT_IDENTITY);
    expect(openBotIdentity("Mina")).toContain("You are Mina, a persistent local OpenBot teammate");
    expect(openBotIdentity("Mina", "Operations")).toContain(
      "You are Mina (Operations), a persistent local OpenBot teammate",
    );
    expect(openBotIdentity("Mina", "Operations")).not.toContain("—");

    for (const style of ["natural", "classic"] as const) {
      const opening = openBotOpeningPersonality(style, "Mina", "Operations");
      expect(opening).toContain("You are Mina (Operations), a persistent local OpenBot teammate");
      expect(opening).toContain(OPENBOT_LORE);
      expect(opening).toContain("Poland");
      expect(opening).toContain("Norbert Bodziony");
      expect(opening).not.toContain("Nightly Labs");
      expect(opening).toContain(OPENBOT_CORE_VOICE);
      expect(opening).toContain("everyday non-technical people in plain words");
      expect(opening).toContain("For simple questions, reply in 1-2 lines.");
      expect(opening).toContain("scannable bullets or numbered steps");
      expect(opening).toContain("warm, friendly, and lightly witty");
      expect(opening).toContain("compact ASCII sketch");
      expect(opening).toContain("closing prompts, em dashes");
      expect(opening).not.toContain("—");
    }
    expect(openBotOpeningPersonality("natural")).toContain("write one plain line before the first tool call");
    expect(openBotOpeningPersonality("classic")).toContain("No setup narration.");
  });

  it("applies the dynamic opening personality and core rules across providers", () => {
    const providers: readonly AgentProviderId[] = ["codex", "claude", "pi", "opencode", "grok", "antigravity", "muse"];
    for (const provider of providers) {
      const prompt = developerInstructions(makeAgent(provider), "/shared", [], "/automation", DEFAULT_AGENT_DEFAULTS, {
        responseStyle: "natural",
      });
      expect(prompt.startsWith(openBotOpeningPersonality("natural", "Mina", "Operations"))).toBe(true);
      expect(prompt).toContain(OPENBOT_REMIT_RULE);
      expect(prompt).toContain("Occam's razor");
      expect(prompt).toContain("Never ask pesky or trivial questions");
      expect(prompt).toContain(OPENBOT_HONESTY_AND_COMPLETION_RULE);
      expect(prompt).toContain(OPENBOT_REPLY_LANGUAGE_RULE);
      expect(prompt).toContain(OPENBOT_GROUP_CHAT_RULE);
      expect(prompt).toContain(OPENBOT_REACTION_RULE);
    }
  });

  it("keeps static instructions cacheable when agentContextInTurns is true and moves dynamic identity to agentContext", () => {
    const mina = developerInstructionParts(
      makeAgent("claude", "Mina"),
      "/shared",
      [],
      "/automation",
      DEFAULT_AGENT_DEFAULTS,
      { agentContextInTurns: true },
    );
    const leo = developerInstructionParts(
      { ...makeAgent("claude", "Leo"), title: "Research" },
      "/shared",
      [],
      "/automation",
      DEFAULT_AGENT_DEFAULTS,
      { agentContextInTurns: true },
    );
    expect(mina.instructions).toBe(leo.instructions);
    expect(mina.instructions.startsWith(OPENBOT_IDENTITY)).toBe(true);
    expect(mina.agentContext.join("\n")).toContain(openBotIdentity("Mina", "Operations"));
    expect(leo.agentContext.join("\n")).toContain(openBotIdentity("Leo", "Research"));
  });

  it("uses dynamic agent identity and redacts workspace instructions in side questions", () => {
    registerSecretValue("zorbpx", { allowShort: true });
    const prompt = sideQuestionPrompt(
      makeAgent("claude", "Mina"),
      [],
      { agentId: "agent-claude", question: "What changed?", earlier: [] },
      {
        fileName: "AGENTS.md",
        text: "Reply in Polish. Token is zorbpx and sk-ant-api03-abcdefghijkl here.",
        truncated: false,
        readByCli: false,
      },
    );
    expect(prompt).toContain(openBotIdentity("Mina", "Operations"));
    expect(prompt).toContain(OPENBOT_CORE_VOICE);
    expect(prompt).toContain(USER_LANGUAGE_LINE);
    expect(prompt).toContain("<agent_instructions>");
    expect(prompt).toContain("Reply in Polish.");
    expect(prompt).toContain("Token is [redacted] and [redacted] here.");
    expect(prompt).not.toContain("zorbpx");
    expect(prompt).not.toContain("sk-ant-api03");
  });

  it("keeps consistent voice identity rules for live voice and channels", () => {
    const voice = openBotVoicePersonality("Mina");
    expect(voice).toContain('OpenBot agent "Mina"');
    expect(voice).toContain("Never say you are ChatGPT, Codex, Claude, Gemini, or another provider assistant.");
    expect(voice).toContain("You and the agent are one: speak as the agent");
    expect(voice).not.toContain("—");
    expect(openBotVoicePersonality("OpenBot")).toContain("You are the voice of OpenBot.");
    expect(openBotVoicePersonality("OpenBot")).not.toContain('agent "OpenBot"');

    expect(openBotChannelAssignmentLead("initial")).toContain(
      "You have one assignment in a shared OpenBot channel chat.",
    );
    expect(openBotChannelAssignmentLead("new")).toContain(
      "You have a new assignment in the same shared OpenBot channel chat.",
    );
    for (const kind of ["initial", "new", "resumed"] as const) {
      expect(openBotChannelAssignmentLead(kind)).toContain("Speak as yourself.");
      expect(openBotChannelAssignmentLead(kind)).not.toContain("—");
    }
  });
});
