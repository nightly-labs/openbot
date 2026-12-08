import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AGENT_PROVIDERS,
  type AgentEvent,
  agentProviderDescriptor,
  NO_ANSWER_NOTICE_ITEM_TYPE,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-acp-empty-answer-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-custom-acp-empty-answer-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const executable = join(root, "bin", "fake-hermes");
const logPath = join(root, "hermes.jsonl");
const PROVIDER = "acp";
const DISPLAY_NAME = agentProviderDescriptor(PROVIDER).displayName;
const NO_ANSWER = sourceText("error.provider.acpNoAnswer", { provider: "hermes" });
const STEPS_WITHOUT_ANSWER = sourceText("error.provider.stepsWithoutAnswer", { provider: DISPLAY_NAME });

process.env.HOME = home;
mkdirSync(home, { recursive: true });
await installFakeAgent(executable, "custom-acp-empty-answer");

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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface CaseResult {
  status: string | null;
  runs: number;
  errors: string[];
  notices: string[];
  lastAnswer: string | null;
}

const report: {
  model: string | null;
  cases: Record<string, CaseResult>;
  passed: boolean;
  failures: string[];
  error?: string;
} = { model: null, cases: {}, passed: false, failures: [] };

const prompts = (): string[] =>
  existsSync(logPath)
    ? readFileSync(logPath, "utf8")
        .split("\n")
        .filter(Boolean)
        .flatMap((line) => {
          const entry = JSON.parse(line);
          return entry.event === "prompt" && typeof entry.text === "string" ? [entry.text] : [];
        })
    : [];

const customAgents = new CustomAgentStore({ path: join(root, "custom-agents.json"), cipher: xorCipher });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: PROVIDER,
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== PROVIDER),
  credentials: {
    apiKey: () => null,
    customProviders: () => [],
    mcpServers: () => [],
    customAgents: () => customAgents.configs(),
  },
  cacheExpiryCompaction: () => false,
});
const events: AgentEvent[] = [];
agents.on("event", (event) => events.push(event));
const ended = (status: string | undefined) =>
  status === "completed" || status === "failed" || status === "interrupted" || status === "cancelled";
const idle = (agentId: string) => agents.listQueue(agentId).deliveries.every((delivery) => ended(delivery.status));
const errorsFor = (agentId: string, since: number) =>
  events.slice(since).flatMap((event) => (event.type === "error" && event.agentId === agentId ? [event.message] : []));

function threadOf(agentId: string): string {
  const threadId = store.list().find((item) => item.id === agentId)?.threadId;
  if (!threadId) throw new Error("The agent has no chat thread.");
  return threadId;
}

function shownAfter(agentId: string, text: string) {
  const shown = database.readConversationPage(agentId, threadOf(agentId), { type: "latest" }, 200).messages;
  const turnStart = shown.findLastIndex((message) => message.author === "user" && message.text.includes(text));
  return shown.slice(turnStart + 1);
}

async function createAgent(name: string, model: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks custom agent turns that end with no answer.",
      avatarSeed: name.toLowerCase(),
      avatarHue: null,
      initialMessage: "First message.",
      provider: PROVIDER,
      model,
    }),
  );
  await waitFor(`${name}'s thread`, () => store.list().find((item) => item.id === agent.id)?.threadId);
  await waitFor(`${name}'s first turn`, () => prompts().length > 0 && idle(agent.id));
  return agent;
}

try {
  await runCauseEffect(
    customAgents.save({
      id: "hermes",
      name: "hermes",
      command: executable,
      args: [],
      env: [{ name: "FAKE_LOG", value: logPath }],
      usagePrompt: null,
    }),
  );
  await runCauseEffect(agents.initialize());
  const model = await waitFor(
    "the custom agent's model",
    () => agents.listModels().find((item) => item.provider === PROVIDER && item.id.startsWith("hermes/"))?.id,
  );
  report.model = model;
  const lead = await createAgent("Lead", model);
  const mate = await createAgent("Mate", model);

  const runCase = async (text: string): Promise<CaseResult> => {
    const since = events.length;
    await runCauseEffect(agents.sendMessage({ agentId: lead.id, text }));
    const delivery = await waitFor(`the message "${text}" to settle`, () => {
      const found = agents.listQueue(lead.id).deliveries.find((item) => item.text === text);
      return found && ended(found.status) && idle(lead.id) ? found : null;
    });
    const shown = shownAfter(lead.id, text);
    const result: CaseResult = {
      status: delivery.status,
      runs: prompts().filter((prompt) => prompt.includes(text)).length,
      errors: errorsFor(lead.id, since),
      notices: shown.filter((message) => message.itemType === NO_ANSWER_NOTICE_ITEM_TYPE).map((item) => item.text),
      lastAnswer:
        shown.findLast(
          (message) =>
            message.author === "assistant" && message.itemType !== "commentary" && message.text.trim() !== "",
        )?.text ?? null,
    };
    report.cases[text] = result;
    return result;
  };
  const expect = (label: string, result: CaseResult, wanted: Partial<CaseResult>) => {
    const actuals = new Map(Object.entries(result));
    for (const [key, value] of Object.entries(wanted)) {
      const actual = actuals.get(key);
      if (JSON.stringify(actual) !== JSON.stringify(value))
        report.failures.push(`${label}: ${key} is ${JSON.stringify(actual)}, not ${JSON.stringify(value)}.`);
    }
  };

  expect("an answer", await runCase("PLAIN"), { status: "completed", runs: 1, errors: [], lastAnswer: "Done." });
  expect("a step, then an answer", await runCase("STEP-THEN-ANSWER"), {
    status: "completed",
    runs: 1,
    errors: [],
    notices: [],
    lastAnswer: "Done after a step.",
  });
  const stepThenEmpty = await runCase("STEP-THEN-EMPTY");
  expect("a step and no answer", stepThenEmpty, { status: "completed", lastAnswer: null });
  if (!stepThenEmpty.errors.includes(STEPS_WITHOUT_ANSWER) && !stepThenEmpty.notices.includes(STEPS_WITHOUT_ANSWER))
    report.failures.push(
      `a step and no answer: the chat shows no "${STEPS_WITHOUT_ANSWER}" notice: ${JSON.stringify(stepThenEmpty)}.`,
    );
  const empty = await runCase("EMPTY-TURN");
  expect("an empty turn", empty, { status: "failed", runs: 1, errors: [NO_ANSWER], notices: [] });
  const command = await runCase("/status");
  expect("a command with no output", command, { status: empty.status, errors: empty.errors, notices: [] });

  {
    const label = "a teammate result, then a step and no answer";
    const since = events.length;
    const before = new Set(agents.listQueue(lead.id).deliveries.map((delivery) => delivery.id));
    const text = `ASK-TEAMMATE id:${mate.id} mode:step-empty`;
    await runCauseEffect(agents.sendMessage({ agentId: lead.id, text }));
    const results = await waitFor(label, () => {
      const found = agents
        .listQueue(lead.id)
        .deliveries.filter(
          (delivery) => !before.has(delivery.id) && delivery.sender.kind === "agent" && delivery.replyToMessageId,
        );
      return found.length > 0 && found.every((delivery) => ended(delivery.status)) && idle(lead.id) ? found : null;
    });
    const result: CaseResult = {
      status: results.map((delivery) => delivery.status).join(","),
      runs: prompts().filter((prompt) => prompt.includes("TEAM-RESULT mode:step-empty")).length,
      errors: errorsFor(lead.id, since),
      notices: shownAfter(lead.id, text)
        .filter((message) => message.itemType === NO_ANSWER_NOTICE_ITEM_TYPE)
        .map((item) => item.text),
      lastAnswer: null,
    };
    report.cases[label] = result;
    expect(label, result, { status: "completed", runs: 1, errors: [], notices: [] });
  }

  {
    const label = "a routine run, then a step and no answer";
    const since = events.length;
    const routine = agents.createRoutine({
      agentId: lead.id,
      name: "Quiet check",
      instruction: "STEP-THEN-EMPTY routine check",
      active: false,
      timezone: "UTC",
      schedule: { kind: "daily", time: "09:00" },
      runIn: "thread",
    });
    const run = await runCauseEffect(agents.testRoutine({ agentId: lead.id, routineId: routine.id }));
    const deliveryId = run.deliveryId;
    if (!deliveryId) throw new Error("The routine run has no delivery.");
    const delivery = await waitFor(label, () => {
      const found = mailbox.getDelivery(deliveryId)?.delivery;
      return found && ended(found.status) && idle(lead.id) ? found : null;
    });
    const errors = errorsFor(lead.id, since);
    report.cases[label] = { status: delivery.status, runs: 1, errors, notices: [], lastAnswer: null };
    if (errors.includes(STEPS_WITHOUT_ANSWER))
      report.failures.push(`${label}: the main chat shows the no-answer notice.`);
  }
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
