import assert from "node:assert/strict";
import { agentProviderDescriptor } from "@openbot/contracts/agent-providers";
import type {
  AgentAdminSettings,
  AgentApproval,
  AgentPromptQuestion,
  AgentSummary,
  ChannelMessage,
  ChannelPage,
  ChannelTask,
} from "@openbot/contracts/ipc";
import { ChannelClient, connectChannelE2e, waitFor, writeReport } from "./channel-e2e-support";

interface SeenPrompt {
  requestId: string | number;
  agentId: string;
  threadId: string;
  questions: AgentPromptQuestion[];
}

declare global {
  interface Window {
    channelToolsE2e?: { prompts: SeenPrompt[]; approvals: AgentApproval[] };
  }
}

interface Report {
  visualReply?: { itemType: string; attachments: number };
  askUi?: { promptOnChannelThread: boolean; uiBlockInChannel: boolean; reply: string };
  planCard?: { promptOnChannelThread: boolean; uiBlockInChannel: boolean; answered: boolean; state: string };
  screenCapture?: { asked: boolean; namesChannel: boolean; reason: string };
  history?: { reply: string; tasksStarted: number };
  result?: { answers: string[]; folded: string[] };
  resultFile?: { answers: string[]; resultFiles: string[]; folded: string[]; foldedFiles: number };
  passed: boolean;
}

const report: Report = { passed: false };
const session = await connectChannelE2e("channel-tools-e2e");
const { page } = session;
const client = new ChannelClient(page);
let restore: { agent: AgentSummary; admin: AgentAdminSettings } | null = null;

const newestTask = (channel: ChannelPage): ChannelTask | undefined => channel.tasks.at(-1);
const ended = (channel: ChannelPage) => {
  const state = newestTask(channel)?.state;
  return state === "completed" || state === "failed" || state === "paused" || state === "cancelled";
};
const repliesAfter = (channel: ChannelPage, agentId: string, sequence: number): ChannelMessage[] =>
  channel.messages.filter((message) => message.sequence > sequence && message.author.id === agentId);

const seen = () => page.evaluate(() => window.channelToolsE2e ?? { prompts: [], approvals: [] });

async function ask(channelId: string, agentId: string, text: string, label: string) {
  const sequence = (await client.read(channelId)).throughSequence;
  await client.send(channelId, text, agentId);
  const channel = await waitFor(page, label, () => client.read(channelId), ended);
  return { channel, sequence, replies: repliesAfter(channel, agentId, sequence) };
}

async function nextPrompt(agentId: string, count: number, label: string): Promise<SeenPrompt> {
  const all = await waitFor(page, label, seen, (events) =>
    events.prompts.slice(count).some((prompt) => prompt.agentId === agentId),
  );
  const prompt = all.prompts.slice(count).find((candidate) => candidate.agentId === agentId);
  assert.ok(prompt);
  return prompt;
}

function answersFor(prompt: SeenPrompt, pick: RegExp | null): Record<string, string[]> {
  return Object.fromEntries(
    prompt.questions.map((question) => {
      const options = question.options ?? [];
      const chosen = options.find((option) => pick?.test(option.label)) ?? options[0];
      return [question.id, [chosen?.label ?? "ok"]];
    }),
  );
}

const onChannelThread = async (channelId: string, threadId: string) =>
  ((await client.summary(channelId)).threads ?? []).some((thread) => thread.threadId === threadId);

try {
  const agents = (await client.agents()).filter((agent) => agentProviderDescriptor(agent.provider).concurrentTurns);
  assert.ok(agents.length >= 2, "This check needs two visible agents whose provider runs turns at the same time.");
  const [a, b] = agents;
  assert.ok(a && b);

  const admin = await page.evaluate((id) => window.openbot.agent.getAgentAdminSettings(id), a.id);
  restore = { agent: a, admin };
  await client.update(a.id, { quickAcknowledgement: true, computerUse: true });
  await page.evaluate(
    (id) => window.openbot.agent.updateAgentAdminSettings({ agentId: id, access: "full", autoApprove: true }),
    a.id,
  );
  await page.evaluate(() => {
    const events: { prompts: SeenPrompt[]; approvals: AgentApproval[] } = { prompts: [], approvals: [] };
    window.channelToolsE2e = events;
    window.openbot.agent.onEvent((event) => {
      if (event.type === "prompt")
        events.prompts.push({
          requestId: event.requestId,
          agentId: event.agentId,
          threadId: event.threadId,
          questions: event.questions,
        });
      if (event.type === "approval") events.approvals.push(event.approval);
    });
  });

  const channel = await client.create("E2E channel tools", [a.id, b.id], a.id);

  const visual = await ask(
    channel.id,
    a.id,
    "Call the html_render tool once with a small HTML page that shows the word OTTER in a heading. Then reply with DONE only.",
    "the visual reply turn ends",
  );
  const visualMessage = visual.replies.find((message) => message.message.itemType?.startsWith("visual-reply:"));
  report.visualReply = {
    itemType: visualMessage?.message.itemType ?? "missing",
    attachments: visualMessage?.message.attachments?.length ?? 0,
  };
  assert.ok(visualMessage, "The channel has no visual reply.");
  assert.ok(report.visualReply.attachments > 0, "The visual reply has no attached page.");

  let prompts = (await seen()).prompts.length;
  let sequence = (await client.read(channel.id)).throughSequence;
  await client.send(
    channel.id,
    "Call the ask_ui tool once with a confirm block titled 'Pick a color' with the buttons Red and Blue. When the answer comes, reply with the chosen color only.",
    a.id,
  );
  const colorPrompt = await nextPrompt(a.id, prompts, "the ask_ui prompt arrives");
  const withBlock = await waitFor(
    page,
    "the ask_ui block shows in the channel",
    () => client.read(channel.id),
    (current) => repliesAfter(current, a.id, sequence).some((message) => message.message.uiBlock !== undefined),
  );
  await page.evaluate((input) => window.openbot.agent.respondToPrompt(input), {
    requestId: colorPrompt.requestId,
    answers: answersFor(colorPrompt, /blue/i),
  });
  const colorAnswered = await waitFor(page, "the ask_ui turn ends", () => client.read(channel.id), ended);
  const colorReply = repliesAfter(colorAnswered, a.id, sequence).at(-1)?.message.text ?? "";
  report.askUi = {
    promptOnChannelThread: await onChannelThread(channel.id, colorPrompt.threadId),
    uiBlockInChannel: repliesAfter(withBlock, a.id, sequence).some((message) => message.message.uiBlock !== undefined),
    reply: colorReply,
  };
  assert.ok(report.askUi.promptOnChannelThread, "The ask_ui prompt is not on the agent's channel thread.");
  assert.equal(newestTask(colorAnswered)?.state, "completed");
  assert.match(colorReply, /blue/i, "The answer did not reach the turn.");

  prompts = (await seen()).prompts.length;
  sequence = (await client.read(channel.id)).throughSequence;
  await client.send(
    channel.id,
    "Call the acknowledge_request tool once with a two-step plan to write a haiku about rivers. When I start the work, reply with the haiku only.",
    a.id,
  );
  const planPrompt = await nextPrompt(a.id, prompts, "the plan card arrives");
  const answered = await page
    .evaluate((input) => window.openbot.agent.respondToPrompt(input), {
      requestId: planPrompt.requestId,
      answers: answersFor(planPrompt, null),
    })
    .then(
      () => true,
      () => false,
    );
  const planEnded = await waitFor(page, "the plan turn ends", () => client.read(channel.id), ended);
  report.planCard = {
    promptOnChannelThread: await onChannelThread(channel.id, planPrompt.threadId),
    uiBlockInChannel: repliesAfter(planEnded, a.id, sequence).some((message) => message.message.uiBlock !== undefined),
    answered,
    state: newestTask(planEnded)?.state ?? "missing",
  };
  assert.ok(report.planCard.promptOnChannelThread, "The plan card is not on the agent's channel thread.");
  assert.ok(report.planCard.uiBlockInChannel, "The plan card does not show in the channel.");
  assert.equal(report.planCard.state, "completed");

  const approvals = (await seen()).approvals.length;
  await client.send(
    channel.id,
    "Call the capture_screen tool once with target region, x 0, y 0, width 200 and height 200. If it is declined, reply with DECLINED only.",
    a.id,
  );
  const events = await waitFor(page, "the capture approval arrives", seen, (current) =>
    current.approvals.slice(approvals).some((approval) => approval.agentId === a.id),
  );
  const approval = events.approvals.slice(approvals).find((candidate) => candidate.agentId === a.id);
  assert.ok(approval);
  await page.evaluate(
    (requestId) => window.openbot.agent.respondToApproval({ requestId, decision: "decline" }),
    approval.requestId,
  );
  await waitFor(page, "the capture turn ends", () => client.read(channel.id), ended);
  report.screenCapture = {
    asked: true,
    namesChannel: (approval.reason ?? "").includes(channel.name),
    reason: approval.reason ?? "",
  };
  assert.ok(report.screenCapture.namesChannel, "The capture approval does not name the channel.");

  await ask(
    channel.id,
    b.id,
    "Remember the code word HERON. Reply with OK only. Do not use tools.",
    "the other member replies",
  );
  const tasksBefore = (await page.evaluate((id) => window.openbot.agent.listTasks(id), a.id)).tasks.length;
  const history = await ask(
    channel.id,
    a.id,
    `Call the channel_history tool and find the code word that I gave to ${b.name}. Then call the start_task tool with the title E2E and the brief "Reply ok". Reply in this form only: WORD=<the code word> TASK=<the result of start_task>.`,
    "the history turn ends",
  );
  const tasksAfter = (await page.evaluate((id) => window.openbot.agent.listTasks(id), a.id)).tasks.length;
  const historyReply = history.replies.at(-1)?.message.text ?? "";
  report.history = { reply: historyReply, tasksStarted: tasksAfter - tasksBefore };
  assert.match(historyReply, /heron/i, "channel_history did not find the code word.");
  assert.equal(report.history.tasksStarted, 0, "start_task started a task from a channel.");

  const result = await ask(
    channel.id,
    a.id,
    "Call the channel_result tool once with the text PELICAN. After the tool returns, reply with Yes. only.",
    "the result turn ends",
  );
  const answers = result.replies.filter(
    (message) =>
      message.message.author === "assistant" &&
      !message.message.uiBlock &&
      (!message.message.itemType || message.message.itemType === "agentMessage"),
  );
  report.result = {
    answers: answers.map((message) => message.message.text),
    folded: result.replies
      .filter((message) => message.message.itemType === "commentary")
      .map((message) => message.message.text),
  };
  assert.deepEqual(report.result.answers, ["PELICAN"], "The turn shows more than its result as a reply.");
  assert.ok(
    report.result.folded.some((text) => /^yes\.?$/i.test(text.trim())),
    "The text after the result is not in the steps.",
  );

  const fileResult = await ask(
    channel.id,
    a.id,
    "Write the word PUFFIN into a new file named puffin-notes.txt in your workspace folder. Then call the channel_result tool once with the text PUFFIN. After the tool returns, reply only with the absolute path of that file.",
    "the result turn with a file ends",
  );
  const withFile = await waitFor(
    page,
    "the file shows in the channel",
    () => client.read(channel.id),
    (current) =>
      repliesAfter(current, a.id, fileResult.sequence).some((message) => message.message.attachments?.length),
  );
  const fileReplies = repliesAfter(withFile, a.id, fileResult.sequence);
  const fileAnswers = fileReplies.filter(
    (message) =>
      message.message.author === "assistant" &&
      !message.message.uiBlock &&
      (!message.message.itemType || message.message.itemType === "agentMessage"),
  );
  const fileFolded = fileReplies.filter((message) => message.message.itemType === "commentary");
  report.resultFile = {
    answers: fileAnswers.map((message) => message.message.text),
    resultFiles: fileAnswers.flatMap((message) => (message.message.attachments ?? []).map((file) => file.name)),
    folded: fileFolded.map((message) => message.message.text),
    foldedFiles: fileFolded.reduce((count, message) => count + (message.message.attachments?.length ?? 0), 0),
  };
  assert.deepEqual(
    report.resultFile.answers,
    ["PUFFIN"],
    "The turn with a file shows more than its result as a reply.",
  );
  assert.deepEqual(report.resultFile.resultFiles, ["puffin-notes.txt"], "The file is not on the result reply.");
  assert.ok(
    report.resultFile.folded.some((text) => text.includes("puffin-notes.txt")),
    "The text with the file path is not in the steps.",
  );
  assert.equal(report.resultFile.foldedFiles, 0, "The folded text keeps its own copy of the file.");

  report.passed = true;
} finally {
  await client.cleanup();
  if (restore) {
    const { agent, admin } = restore;
    await client
      .update(agent.id, {
        quickAcknowledgement: agent.quickAcknowledgement ?? false,
        computerUse: agent.computerUse ?? true,
      })
      .catch(() => undefined);
    await page
      .evaluate((input) => window.openbot.agent.updateAgentAdminSettings(input), {
        agentId: agent.id,
        access: admin.access,
        autoApprove: admin.autoApprove,
      })
      .catch(() => undefined);
  }
  writeReport("channel-tools-e2e", report);
  await session.close();
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
