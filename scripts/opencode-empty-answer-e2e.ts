import { mkdirSync, writeFileSync } from "node:fs";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, agentProviderDescriptor, NO_ANSWER_NOTICE_ITEM_TYPE } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-empty-answer-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-empty-answer-"));
const home = join(root, "home");
const userData = join(root, "user-data");
const executable = join(root, "bin", "opencode");
const logPath = join(root, "opencode.jsonl");
const NO_ANSWER = sourceText("error.provider.opencodeNoAnswer");
const NO_ANSWER_AFTER_STEPS = sourceText("error.provider.stepsWithoutAnswer", {
  provider: agentProviderDescriptor("opencode").displayName,
});

process.env.HOME = home;
process.env.XDG_CONFIG_HOME = join(home, ".config");
process.env.XDG_DATA_HOME = join(home, ".local/share");
process.env.XDG_CACHE_HOME = join(home, ".cache");
process.env.XDG_STATE_HOME = join(home, ".local/state");
process.env.OPENBOT_OPENCODE_PATH = executable;
mkdirSync(home, { recursive: true });
mkdirSync(join(root, "bin"), { recursive: true });
await writeFile(
  executable,
  [
    "#!/bin/sh",
    'if [ "$1" = "--version" ]; then echo 2.4.5; exit 0; fi',
    `export FAKE_LOG=${JSON.stringify(logPath)}`,
    `exec "${process.execPath}" "${resolve(import.meta.dirname, "provider-fakes/agents/opencode-empty-answer.ts")}" "$@"`,
    "",
  ].join("\n"),
);
await chmod(executable, 0o755);

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

async function waitFor<T>(label: string, read: () => Promise<T | null | undefined | false>, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface CaseResult {
  status: string | null;
  runs: number;
  errors: string[];
  lastAnswer: string | null;
  notices: string[];
}

const report: { cases: Record<string, CaseResult>; passed: boolean; failures: string[]; error?: string } = {
  cases: {},
  passed: false,
  failures: [],
};

const prompts = async () =>
  (await readJsonl<{ event: string; text?: string }>(logPath)).flatMap((entry) =>
    entry.event === "prompt" && entry.text !== undefined ? [entry.text] : [],
  );

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  requestTimeoutMs: 5_000,
  preferredProvider: "opencode",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
});
const errors: { agentId: string | null; message: string }[] = [];
agents.on("event", (event) => {
  if (event.type === "error") errors.push({ agentId: event.agentId ?? null, message: event.message });
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Empty",
      description: "Checks an OpenCode turn that ends with no answer.",
      avatarSeed: "empty",
      avatarHue: null,
      initialMessage: "First message.",
      provider: "opencode",
    }),
  );
  await waitFor("the first turn to end", async () => (await prompts()).length > 0 && idle(agent.id));
  const threadId = store.list().find((item) => item.id === agent.id)?.threadId;
  if (!threadId) throw new Error("The agent has no chat thread.");

  const runCase = async (text: string): Promise<CaseResult> => {
    const errorsBefore = errors.length;
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
    const delivery = await waitFor(`the message "${text}" to settle`, async () => {
      const found = agents.listQueue(agent.id).deliveries.find((item) => item.text === text);
      return found && ["completed", "failed", "interrupted", "cancelled"].includes(found.status) && idle(agent.id)
        ? found
        : null;
    });
    const shown = database.readConversationPage(agent.id, threadId, { type: "latest" }, 200).messages;
    const turn = shown.slice(shown.findLastIndex((message) => message.author === "user" && message.text === text) + 1);
    const answer = turn.findLast(
      (message) => message.author === "assistant" && message.itemType !== "commentary" && message.text.trim() !== "",
    );
    const result: CaseResult = {
      status: delivery.status,
      runs: (await prompts()).filter((prompt) => prompt.includes(text)).length,
      errors: errors
        .slice(errorsBefore)
        .filter((error) => error.agentId === agent.id)
        .map((error) => error.message),
      lastAnswer: answer?.text ?? null,
      notices: turn.filter((message) => message.itemType === NO_ANSWER_NOTICE_ITEM_TYPE).map((message) => message.text),
    };
    report.cases[text] = result;
    return result;
  };
  const expect = async (
    label: string,
    text: string,
    expected: Pick<CaseResult, "status" | "errors" | "lastAnswer" | "notices">,
  ) => {
    const result = await runCase(text);
    if (result.runs !== 1) report.failures.push(`${label}: the message ran ${result.runs} times, not once.`);
    for (const key of ["status", "errors", "lastAnswer", "notices"] as const)
      if (JSON.stringify(result[key]) !== JSON.stringify(expected[key]))
        report.failures.push(
          `${label}: ${key} is ${JSON.stringify(result[key])}, not ${JSON.stringify(expected[key])}.`,
        );
  };

  await expect("an answer", "PLAIN", { status: "completed", errors: [], lastAnswer: "Done.", notices: [] });
  await expect("an empty turn", "EMPTY-TURN", {
    status: "failed",
    errors: [NO_ANSWER],
    lastAnswer: null,
    notices: [],
  });
  await expect("a step and no answer", "STEP-THEN-EMPTY", {
    status: "completed",
    errors: [NO_ANSWER_AFTER_STEPS],
    lastAnswer: null,
    notices: [NO_ANSWER_AFTER_STEPS],
  });
  await expect("a step and an answer", "STEP-THEN-ANSWER", {
    status: "completed",
    errors: [],
    lastAnswer: "Done after the step.",
    notices: [],
  });
  await expect("text before a step and no answer after it", "NARRATION-THEN-STEP", {
    status: "completed",
    errors: [NO_ANSWER_AFTER_STEPS],
    lastAnswer: null,
    notices: [NO_ANSWER_AFTER_STEPS],
  });
  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
