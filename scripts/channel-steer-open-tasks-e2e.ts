import assert from "node:assert/strict";
import { agentProviderDescriptor } from "@openbot/contracts/agent-providers";
import type { ChannelPage, ChannelTask } from "@openbot/contracts/ipc";
import { ChannelClient, connectChannelE2e, LONG_PROMPT, waitFor, writeReport } from "./channel-e2e-support";

interface Report {
  lead?: { agentId: string; provider: string };
  pausedTask?: { id: string; state: string };
  runningTask?: { id: string; state: string };
  correction?: { messageTaskId: string | null; tasksBefore: number; tasksAfter: number; ownerlessTasks: number };
  passed: boolean;
}

const CORRECTION = "Stop the list after fact three and end with the word steered.";

const report: Report = { passed: false };
const session = await connectChannelE2e("channel-steer-open-tasks-e2e");
const { page } = session;
const client = new ChannelClient(page);

const runningTaskOf = (channel: ChannelPage, ownerAgentId: string, exclude: string): ChannelTask | undefined =>
  channel.tasks.find((task) => task.ownerAgentId === ownerAgentId && task.state === "running" && task.id !== exclude);

try {
  const agents = await client.agents();
  const lead = agents.find((agent) => agentProviderDescriptor(agent.provider).steer === "native");
  assert.ok(lead, "This check needs a visible agent whose provider steers a running turn.");
  const member = agents.find((agent) => agent.id !== lead.id);
  assert.ok(member, "This check needs a second visible agent.");
  report.lead = { agentId: lead.id, provider: lead.provider };
  const channel = await client.create("E2E steer with open tasks", [lead.id, member.id], lead.id);

  await client.send(channel.id, LONG_PROMPT, lead.id);
  const first = await waitFor(
    page,
    "the first lead task runs",
    () => client.read(channel.id),
    (current) => runningTaskOf(current, lead.id, "") !== undefined,
  );
  const firstTask = runningTaskOf(first, lead.id, "");
  assert.ok(firstTask);
  await client.taskCommand("stop", channel.id, firstTask.id);
  const paused = await waitFor(
    page,
    "the first lead task is paused",
    () => client.read(channel.id),
    (current) => current.tasks.find((task) => task.id === firstTask.id)?.state === "paused",
  );
  report.pausedTask = { id: firstTask.id, state: paused.tasks.find((task) => task.id === firstTask.id)?.state ?? "" };

  await client.send(channel.id, LONG_PROMPT, lead.id);
  const second = await waitFor(
    page,
    "the second lead task runs while the first is paused",
    () => client.read(channel.id),
    (current) => runningTaskOf(current, lead.id, firstTask.id) !== undefined,
  );
  const secondTask = runningTaskOf(second, lead.id, firstTask.id);
  assert.ok(secondTask);
  report.runningTask = { id: secondTask.id, state: secondTask.state };

  await client.send(channel.id, CORRECTION, null);
  const after = await waitFor(
    page,
    "the correction is in the channel",
    () => client.read(channel.id),
    (current) => current.messages.some((message) => message.message.text === CORRECTION),
  );
  const correction = after.messages.find((message) => message.message.text === CORRECTION);
  report.correction = {
    messageTaskId: correction?.taskId ?? null,
    tasksBefore: second.tasks.length,
    tasksAfter: after.tasks.length,
    ownerlessTasks: after.tasks.filter((task) => task.ownerAgentId === null).length,
  };
  assert.equal(correction?.taskId, secondTask.id, "The correction did not join the running lead task.");
  assert.equal(after.tasks.length, second.tasks.length, "The correction made a new task.");
  assert.equal(
    after.tasks.find((task) => task.id === firstTask.id)?.state,
    "paused",
    "The correction changed the paused task.",
  );

  report.passed = true;
} finally {
  await client.cleanup();
  writeReport("channel-steer-open-tasks-e2e", report);
  await session.close();
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
