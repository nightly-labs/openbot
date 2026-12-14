import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { resolveClaudeCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, getRecord, getString } from "../src/backend/protocol";
import { observedQuery, removeRun, startClaudeAgent } from "./claude-agent-harness";

const argument = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length);
const MODEL = argument("model") ?? "claude-haiku-5-5";
const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-prompt-suggestion-smoke");
const SUGGESTION_WAIT_MS = 120_000;
const PROMPTS = [
  "I want to make a Python virtual environment. Reply in one short sentence: what is step 1 of 4? Do not use tools.",
  "Thanks. Now explain step 2 of 4 in one short sentence, then ask me if I want step 3. Do not use tools.",
  "Yes. Explain step 3 of 4 in one short sentence, then ask me if I want step 4. Do not use tools.",
  "Yes. Explain step 4 of 4 in one short sentence. Do not use tools.",
];

interface RunReport {
  name: string;
  switchAt: { beforeTurn: number; enabled: boolean }[];
  optionPassed: boolean;
  turns: string[];
  sdkSuggestionsAfterTurn: number[];
  suggestions: { turnId: string; text: string }[];
  error?: string;
}

const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-claude-prompt-suggestion-")));
const cli = await runCauseEffect(resolveClaudeCli());

async function run(name: string, initial: boolean, flip: { beforeTurn: number; turns: number }): Promise<RunReport> {
  const workspace = join(root, name);
  mkdirSync(workspace, { recursive: true });
  let enabled = initial;
  const report: RunReport = {
    name,
    switchAt: [{ beforeTurn: 1, enabled: initial }],
    optionPassed: false,
    turns: [],
    sdkSuggestionsAfterTurn: [],
    suggestions: [],
  };
  const createQuery = observedQuery(
    (message) => {
      if (message.type === "prompt_suggestion") report.sdkSuggestionsAfterTurn.push(report.turns.length);
    },
    (options) => {
      if (options.promptSuggestions === true) report.optionPassed = true;
      return options;
    },
  );
  const agent = startClaudeAgent(cli, createQuery, {
    userSetup: false,
    requestTimeoutMs: 300_000,
    promptSuggestions: () => enabled,
  });
  const waiting = new Map<string, () => void>();
  agent.client.on("notification", (notification: AppServerNotification) => {
    if (notification.method === "turn/completed") {
      const turnId = getString(getRecord(notification.params, "turn"), "id");
      if (turnId) report.turns.push(turnId);
    }
    if (notification.method !== "openbot/prompt-suggestion") return;
    const turnId = getString(notification.params, "turnId");
    const text = getString(notification.params, "text");
    if (!turnId || !text) return;
    report.suggestions.push({ turnId, text });
    waiting.get(turnId)?.();
  });
  const suggestionFor = (turnId: string | undefined) =>
    new Promise<boolean>((done) => {
      if (!turnId) return done(false);
      if (report.suggestions.some((entry) => entry.turnId === turnId)) return done(true);
      waiting.set(turnId, () => done(true));
      setTimeout(() => done(false), SUGGESTION_WAIT_MS).unref();
    });
  try {
    const threadId = await agent.startThread({
      cwd: workspace,
      model: MODEL,
      developerInstructions: "You are Ada, a careful assistant in a smoke test.",
    });
    for (const [index, prompt] of PROMPTS.slice(0, flip.turns).entries()) {
      const turn = index + 1;
      if (turn === flip.beforeTurn) {
        if (enabled) await suggestionFor(report.turns.at(-1));
        enabled = !initial;
        report.switchAt.push({ beforeTurn: turn, enabled });
      }
      await agent.runTurn(threadId, MODEL, prompt);
    }
    if (enabled) await suggestionFor(report.turns.at(-1));
  } catch (caught) {
    report.error = caught instanceof Error ? caught.message : String(caught);
  } finally {
    await agent.stop();
  }
  return report;
}

const offThenOn = await run("off-then-on", false, { beforeTurn: 3, turns: 3 });
const onThenOff = await run("on-then-off", true, { beforeTurn: 3, turns: 4 });
await removeRun(root);

const hasSuggestion = (report: RunReport, turn: number) =>
  report.suggestions.some((entry) => entry.turnId === report.turns[turn - 1]);
const checks = {
  optionPassed: offThenOn.optionPassed && onThenOff.optionPassed,
  noSdkSuggestionWhileOff: offThenOn.sdkSuggestionsAfterTurn.every((turn) => turn >= 3),
  suggestionAfterSwitchOn: hasSuggestion(offThenOn, 3),
  suggestionWhileOn: hasSuggestion(onThenOff, 2),
  noSdkSuggestionAfterSwitchOff: !onThenOff.sdkSuggestionsAfterTurn.includes(3),
  noErrors: !offThenOn.error && !onThenOff.error,
};
mkdirSync(OUT, { recursive: true });
writeFileSync(
  join(OUT, "report.json"),
  `${JSON.stringify({ cli: cli.version, model: MODEL, offThenOn, onThenOff, checks }, null, 2)}\n`,
);
process.stdout.write(
  `${JSON.stringify({ suggestions: [...offThenOn.suggestions, ...onThenOff.suggestions].map((entry) => entry.text), checks })}\n`,
);
process.exit(Object.values(checks).every(Boolean) ? 0 : 1);
