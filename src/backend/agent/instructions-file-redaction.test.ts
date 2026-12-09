import type { AgentSummary } from "@openbot/contracts/ipc";
import { registerSecretValue } from "@openbot/logging";
import { describe, expect, it } from "vitest";
import { instructionsFileUpdate } from "./developer-instructions";
import { sideQuestionPrompt } from "./side-question";

function sentText(text: string): string {
  return instructionsFileUpdate(null, { fileName: "AGENTS.md", text, truncated: false }) ?? "";
}

const TEST_AGENT: AgentSummary = {
  id: "agent-claude",
  name: "Mina",
  title: "Operations",
  description: "Handles daily checks.",
  notifications: false,
  provider: "claude",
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

describe("instruction file sent to the model", () => {
  registerSecretValue("ketoxq", { allowShort: true });

  it("keeps a word that has a saved value inside it", () => {
    expect(sentText("Low-carb and ketoxqgenic diets at the clinic")).toContain(
      "Low-carb and ketoxqgenic diets at the clinic",
    );
  });

  it("masks a saved value that stands alone as a word", () => {
    const sent = sentText("Use ketoxq to sign in.");
    expect(sent).toContain("Use [redacted] to sign in.");
    expect(sent).not.toContain("ketoxq");
  });

  it("masks a known key format", () => {
    const sent = sentText("The key is sk-ant-api03-abcdefghijkl and it is new.");
    expect(sent).toContain("The key is [redacted] and it is new.");
    expect(sent).not.toContain("sk-ant-api03");
  });

  it("masks secrets in workspace instructions sent with side questions", () => {
    const prompt = sideQuestionPrompt(
      TEST_AGENT,
      [],
      { agentId: TEST_AGENT.id, question: "What changed?", earlier: [] },
      {
        fileName: "AGENTS.md",
        text: "Keep ketoxqgenic diets. Token is ketoxq and sk-ant-api03-abcdefghijkl here.",
        truncated: false,
        readByCli: false,
      },
    );
    expect(prompt).toContain("Keep ketoxqgenic diets.");
    expect(prompt).toContain("Token is [redacted] and [redacted] here.");
    expect(prompt).not.toContain("sk-ant-api03");
    expect(prompt).not.toMatch(/\bketoxq\b/);
  });
});
