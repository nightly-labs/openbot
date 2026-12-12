import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { type AgentSummary, DEFAULT_AGENT_DEFAULTS, type HostSystemPrompts } from "@openbot/contracts/ipc";
import { developerInstructionParts } from "../src/backend/agent/developer-instructions";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { ServerSystemPromptsPreferenceStore } from "../src/main/server-system-prompts-preference-store";

const agent: AgentSummary = {
  id: "chief",
  provider: "codex",
  name: "Chief",
  title: "Coordinator",
  description: "",
  notifications: true,
  model: "gpt-5.6-luna",
  reasoningEffort: "medium",
  threadId: "openbot-thread-chief",
  workspacePath: "/tmp/openbot-chief",
  preview: "42",
  updatedAt: "2026-08-18T10:00:01.000Z",
  avatarSeed: "chief",
  avatarHue: null,
  avatarUrl: null,
};

interface Report {
  blockLast: boolean;
  provider: boolean;
  precedence: boolean;
  containsPrompt: boolean;
  mentionsProduct: boolean;
  store?: boolean;
}

const prompt = "Use the newsroom style for every answer.";
const { instructions } = developerInstructionParts(
  agent,
  "/tmp/openbot-shared",
  [],
  "/tmp/openbot-automation",
  DEFAULT_AGENT_DEFAULTS,
  { responseStyle: "natural", providerSystemPrompt: prompt },
);
const block = instructions.slice(instructions.lastIndexOf("<system_prompt"));
const report: Report = {
  blockLast: instructions.endsWith("</system_prompt>"),
  provider: block.includes('provider="codex"'),
  precedence: block.includes('precedence="owner"'),
  containsPrompt: block.includes(prompt),
  mentionsProduct: /openbot/i.test(block),
};

assert.equal(report.blockLast, true);
assert.equal(report.provider, true);
assert.equal(report.precedence, true);
assert.equal(report.containsPrompt, true);
assert.equal(report.mentionsProduct, false);

const store = new ServerSystemPromptsPreferenceStore(
  join(mkdtempSync(join(tmpdir(), "openbot-prompts-")), "prompts.json"),
);
await runCauseEffect(store.load());
const saved: HostSystemPrompts = {
  version: 1,
  enabled: true,
  providers: { codex: prompt },
};
await runCauseEffect(store.set(saved));
assert.deepEqual(store.get(), saved);
await runCauseEffect(store.set({ ...saved, enabled: false }));
assert.equal(store.get().enabled, false);
report.store = true;

const out = resolve(import.meta.dirname, "../.openbot-build/system-prompts-e2e/report.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report)}\n`);
