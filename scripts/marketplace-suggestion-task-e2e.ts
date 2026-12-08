import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  type AgentTask,
  type ConversationMessage,
  MARKETPLACE_SUGGESTION_ITEM_TYPE_PREFIX,
  type OpenBotDesktopApi,
} from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";

declare global {
  interface Window {
    openbot: OpenBotDesktopApi;
  }
}

const OUT = resolve(import.meta.dirname, "../.openbot-build/marketplace-suggestion-task-e2e");
const WAIT_MS = 240_000;
const TASK_APP = "notion";
const SIDE_THREAD_APP = "zapier";
const X_APP = "x";
const argument = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length);
const agentArgument = argument("agent");
assert.ok(agentArgument, "Pass --agent=<agent id> of an agent whose provider is signed in.");
const agentId: string = agentArgument;

interface Report {
  agentId: string;
  agentTask?: { taskId: string; taskCards: string[]; mainChatCards: string[] };
  sideThread?: { taskId: string; cards: string[] };
  xApp?: { taskId: string; cards: string[]; answer: string };
  passed: boolean;
}

const report: Report = { agentId, passed: false };
const started: string[] = [];

const instances = readDevInstanceRecords().filter(
  (record) => record.service === "app" && resolve(record.projectRoot) === resolve(process.cwd()),
);
assert.equal(instances.length, 1, "Start one dev app for this worktree first.");
const instance = instances[0];
assert.ok(instance);
assertMutationAllowed({
  command: "marketplace-suggestion-task-e2e",
  allowMutations: process.argv.includes("--allow-mutations"),
  instanceNamed: true,
  target: instance.instanceId,
});
const session = await connectToDevApp(
  instance.remoteDebuggingPort,
  createOpenBotLogger("marketplace-suggestion-task-e2e"),
  { expectedRendererPort: instance.rendererPort, ownerPid: instance.pid },
);
const page = session.page;

const cardsIn = (messages: readonly ConversationMessage[], after: ReadonlySet<string>) =>
  messages.flatMap((message) =>
    !after.has(message.id) && message.itemType?.startsWith(MARKETPLACE_SUGGESTION_ITEM_TYPE_PREFIX)
      ? [message.itemType]
      : [],
  );

const readMainChat = () => page.evaluate((id) => window.openbot.agent.readConversation(id), agentId);
const readTaskThread = (taskId: string) =>
  page.evaluate(({ id, task }) => window.openbot.agent.readTask({ agentId: id, taskId: task }), {
    id: agentId,
    task: taskId,
  });
const listTasks = () => page.evaluate((id) => window.openbot.agent.listTasks(id), agentId);

async function waitFor<T>(label: string, read: () => Promise<T | undefined>): Promise<T> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const value = await read();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${label}.`);
    await page.waitForTimeout(500);
  }
}

const idle = (task: AgentTask) => task.state === "idle" && task.activeTurnId === null;

try {
  const before = await readMainChat();
  const shownBefore = new Set(before.messages.map((message) => message.id));
  const tasksBefore = new Set((await listTasks()).tasks.map((task) => task.id));
  await page.evaluate(
    ({ id, text }) => window.openbot.agent.sendMessage({ agentId: id, text, clientMessageId: crypto.randomUUID() }),
    {
      id: agentId,
      text: `Call openbot.start_task with the title "Connect ${TASK_APP}" and this brief: call openbot.suggest_marketplace_app with app ${TASK_APP} and follow the next field of its result. Do not call suggest_marketplace_app yourself before the task reports. When the task reports, do what the report says.`,
    },
  );
  const agentTask = await waitFor("the agent starts a task", async () =>
    (await listTasks()).tasks.find((task) => !tasksBefore.has(task.id) && task.origin === "agent"),
  );
  started.push(agentTask.id);
  const mainChatCards = await waitFor("the main chat shows the card after the task report", async () => {
    const chat = await readMainChat();
    const cards = cardsIn(chat.messages, shownBefore);
    return chat.activeTurnId === null && cards.length > 0 ? cards : undefined;
  });
  await waitFor("the agent task ends", async () => {
    const task = (await listTasks()).tasks.find((candidate) => candidate.id === agentTask.id);
    return task && idle(task) ? task : undefined;
  });
  const taskCards = cardsIn((await readTaskThread(agentTask.id)).messages, new Set());
  report.agentTask = { taskId: agentTask.id, taskCards, mainChatCards };
  assert.deepEqual(taskCards, [], "A task that the agent started shows no card: the user does not read it.");
  assert.ok(
    mainChatCards.includes(`${MARKETPLACE_SUGGESTION_ITEM_TYPE_PREFIX}${TASK_APP}`),
    "The main chat shows the card of the app that the task needed.",
  );

  const sideThread = await page.evaluate(
    ({ id, text }) => window.openbot.agent.startTask({ agentId: id, text, clientMessageId: crypto.randomUUID() }),
    {
      id: agentId,
      text: `Call openbot.suggest_marketplace_app with app ${SIDE_THREAD_APP}. Do nothing else.`,
    },
  );
  started.push(sideThread.id);
  const sideMessages = await waitFor("the side thread answers", async () => {
    const task = (await listTasks()).tasks.find((candidate) => candidate.id === sideThread.id);
    if (!task || !idle(task)) return undefined;
    const { messages } = await readTaskThread(sideThread.id);
    return messages.some((message) => message.itemType === "agentMessage") ? messages : undefined;
  });
  const sideCards = cardsIn(sideMessages, new Set());
  report.sideThread = { taskId: sideThread.id, cards: sideCards };
  assert.deepEqual(
    sideCards,
    [`${MARKETPLACE_SUGGESTION_ITEM_TYPE_PREFIX}${SIDE_THREAD_APP}`],
    "A side thread that the user opened keeps its card.",
  );

  const xThread = await page.evaluate(
    ({ id, text }) => window.openbot.agent.startTask({ agentId: id, text, clientMessageId: crypto.randomUUID() }),
    {
      id: agentId,
      text: `Call openbot.suggest_marketplace_app with app ${X_APP}. Then answer with only the status field of its result.`,
    },
  );
  started.push(xThread.id);
  const xMessages = await waitFor("the X app thread answers", async () => {
    const task = (await listTasks()).tasks.find((candidate) => candidate.id === xThread.id);
    if (!task || !idle(task)) return undefined;
    const { messages } = await readTaskThread(xThread.id);
    return messages.some((message) => message.itemType === "agentMessage") ? messages : undefined;
  });
  const xCards = cardsIn(xMessages, new Set());
  const xAnswer = xMessages.findLast((message) => message.itemType === "agentMessage")?.text ?? "";
  report.xApp = { taskId: xThread.id, cards: xCards, answer: xAnswer };
  assert.deepEqual(xCards, [], "The X app shows no card: it adds the X agent and gives agents no tools.");
  assert.ok(xAnswer.includes("agent_app"), "The X app is a Marketplace app, not an unknown one.");
  report.passed = true;
} finally {
  for (const taskId of started) {
    await page
      .evaluate(({ id, task }) => window.openbot.agent.closeTask({ agentId: id, taskId: task }), {
        id: agentId,
        task: taskId,
      })
      .catch(() => undefined);
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await session.close();
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
