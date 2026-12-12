import assert from "node:assert/strict";
import { agentProviderDescriptor } from "@openbot/contracts/agent-providers";
import type { ChannelPage, ChannelTask } from "@openbot/contracts/ipc";
import {
  ChannelClient,
  connectChannelE2e,
  hostCapabilities,
  LONG_PROMPT,
  waitFor,
  writeReport,
} from "./channel-e2e-support";

interface Report {
  capabilities?: string[];
  parallelJobs?: { running: number; third: string };
  serial?: { running: number; second: string };
  differentAgents?: { first: string; second: string };
  agentCap?: { running: number; fifth: string };
  passed: boolean;
}

const report: Report = { passed: false };
const session = await connectChannelE2e("channel-parallel-jobs-e2e");
const client = new ChannelClient(session.page);

const runningFor = (page: ChannelPage, agentId: string): ChannelTask[] =>
  page.tasks.filter((task) => task.ownerAgentId === agentId && task.state === "running");

try {
  report.capabilities = (await hostCapabilities(session.instance)).filter((capability) =>
    capability.startsWith("channel-"),
  );
  assert.ok(report.capabilities.includes("channel-parallel-jobs-v1"), "The host does not advertise parallel jobs.");

  const agents = (await client.agents()).filter((agent) => agentProviderDescriptor(agent.provider).concurrentTurns);
  assert.ok(agents.length >= 2, "This check needs two agents whose provider runs turns at the same time.");
  const [a, b] = agents;
  assert.ok(a && b);

  const parallel = await client.create("E2E parallel", [a.id], a.id, 2);
  await client.send(parallel.id, LONG_PROMPT, a.id);
  await client.send(parallel.id, LONG_PROMPT, a.id);
  const twoRunning = await waitFor(
    session.page,
    "two tasks of the same agent run in one channel",
    () => client.read(parallel.id),
    (page) => runningFor(page, a.id).length === 2,
  );
  report.parallelJobs = { running: runningFor(twoRunning, a.id).length, third: "not sent" };
  await client.send(parallel.id, LONG_PROMPT, a.id);
  const thirdQueued = await waitFor(
    session.page,
    "the third task waits for a slot",
    () => client.read(parallel.id),
    (page) => page.tasks.some((task) => task.ownerAgentId === a.id && task.state === "queued"),
  );
  report.parallelJobs.third =
    thirdQueued.tasks.find((task) => task.ownerAgentId === a.id && task.state === "queued")?.state ?? "missing";
  assert.equal(report.parallelJobs.third, "queued");

  const serial = await client.create("E2E serial", [a.id], a.id, 1);
  await client.send(serial.id, LONG_PROMPT, a.id);
  await client.send(serial.id, LONG_PROMPT, a.id);
  const oneRunning = await waitFor(
    session.page,
    "one task runs in a serial channel",
    () => client.read(serial.id),
    (page) => runningFor(page, a.id).length === 1,
  );
  report.serial = {
    running: runningFor(oneRunning, a.id).length,
    second: oneRunning.tasks.some((task) => task.ownerAgentId === a.id && task.state === "queued")
      ? "queued"
      : "missing",
  };
  assert.equal(report.serial.running, 1);
  assert.equal(report.serial.second, "queued");

  const different = await client.create("E2E different", [a.id, b.id], a.id, 2);
  await client.send(different.id, LONG_PROMPT, a.id);
  await client.send(different.id, LONG_PROMPT, b.id);
  const both = await waitFor(
    session.page,
    "two agents run in one channel",
    () => client.read(different.id),
    (page) => runningFor(page, a.id).length === 1 && runningFor(page, b.id).length === 1,
  );
  report.differentAgents = {
    first: runningFor(both, a.id)[0]?.state ?? "missing",
    second: runningFor(both, b.id)[0]?.state ?? "missing",
  };
  assert.equal(report.differentAgents.first, "running");
  assert.equal(report.differentAgents.second, "running");

  const capped = await client.create("E2E agent cap", [a.id], a.id, 8);
  for (let index = 0; index < 5; index += 1) await client.send(capped.id, LONG_PROMPT, a.id);
  const cappedPage = await waitFor(
    session.page,
    "the fifth task waits for the per-agent cap",
    () => client.read(capped.id),
    (page) =>
      page.tasks.some((task) => task.ownerAgentId === a.id && task.state === "queued") &&
      runningFor(page, a.id).length >= 1,
  );
  const running = runningFor(cappedPage, a.id).length;
  report.agentCap = {
    running,
    fifth: cappedPage.tasks.find((task) => task.ownerAgentId === a.id && task.state === "queued")?.state ?? "missing",
  };
  assert.ok(running <= 4, "The agent ran more than four tasks in one channel.");
  assert.equal(report.agentCap.fifth, "queued");

  report.passed = true;
} finally {
  await client.cleanup();
  writeReport("channel-parallel-jobs-e2e", report);
  await session.close();
}

if (!report.passed) throw new Error("The parallel channel check failed.");
