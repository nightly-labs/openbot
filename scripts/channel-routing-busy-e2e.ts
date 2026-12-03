import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, ChannelCommand } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-routing-busy-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const WAIT_MS = 5_000;
const LEAD_KEY = "m1";
const WRITER_KEY = "m2";

interface CaseReport {
  name: string;
  routingCalls: number;
  owner: string | null;
  state: string | null;
  passed: boolean;
  failure?: string;
}
const report: { cases: CaseReport[]; passed: boolean } = { cases: [], passed: false };

const agent = (id: string, name: string): AgentSummary => ({
  id,
  name,
  title: "",
  description: "",
  notifications: false,
  provider: "opencode",
  model: "slow-model",
  reasoningEffort: "medium",
  threadId: null,
  workspacePath: "/workspace",
  preview: "",
  updatedAt: null,
  avatarSeed: id,
  avatarHue: null,
  avatarUrl: null,
});
const lead = agent("agent-lead", "Lead");
const writer = agent("agent-writer", "Writer");
const agents = [lead, writer];

type RoutingTurn = (call: number) => Promise<object>;
let routingTurn: RoutingTurn = async () => ({ agentId: LEAD_KEY });
let routingCalls = 0;

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-routing-busy-"));
const database = new OpenBotDatabase(directory);
let channels: ChannelService | null = null;

async function until<T>(read: () => T | undefined, what: string): Promise<T> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const value = read();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${what}`);
    await new Promise((done) => setImmediate(done));
  }
}

try {
  await Effect.runPromise(database.initialize());
  const service = new ChannelService(
    database,
    new MailboxStore(directory, join(directory, "shared"), database),
    new ChannelImages(join(directory, "channel-images")),
    {
      agents: () => agents,
      generate: () =>
        Effect.promise(async () => {
          routingCalls += 1;
          return JSON.stringify(await routingTurn(routingCalls));
        }),
      schedule: () => {},
      interrupt: () => Effect.void,
      busy: () => false,
      changed: () => {},
      error: (error) => {
        throw error;
      },
    },
  );
  channels = service;
  const command = (input: ChannelCommand) => runCauseEffect(service.command(input, PERSON));
  const draft = (channelId: string, instructions = "") => ({
    name: "Team",
    title: channelId,
    instructions,
    members: agents.map((item) => ({ agentId: item.id })),
    leadAgentId: lead.id,
  });
  const openChannel = async () => {
    const channelId = randomUUID();
    await command({ type: "save", operationId: randomUUID(), channelId, draft: draft(channelId) });
    return channelId;
  };
  const send = (channelId: string, text: string, recipientAgentId: string | null) =>
    command({
      type: "send",
      operationId: randomUUID(),
      channelId,
      text,
      recipientAgentId,
      replyToMessageId: null,
      attachmentDraftIds: [],
    });
  const request = (channelId: string, text: string) =>
    service.store
      .tasks(channelId)
      .find((item) => service.store.message(channelId, item.requestMessageId)?.message.text === text);
  const runCase = async (name: string, body: () => Promise<{ owner: string | null; state: string | null }>) => {
    routingCalls = 0;
    const entry: CaseReport = { name, routingCalls: 0, owner: null, state: null, passed: false };
    report.cases.push(entry);
    try {
      Object.assign(entry, await body());
      entry.passed = true;
    } catch (error) {
      entry.failure = error instanceof Error ? error.message : String(error);
    } finally {
      entry.routingCalls = routingCalls;
    }
  };

  await runCase("other work during routing keeps the selection", async () => {
    const channelId = await openChannel();
    routingTurn = async (call) => {
      if (call === 1) await send(channelId, "Draft the release notes", writer.id);
      return { agentId: WRITER_KEY };
    };
    await send(channelId, "Who can help with this?", null);
    const task = await until(() => {
      const found = request(channelId, "Who can help with this?");
      return found?.ownerAgentId ? found : undefined;
    }, "the routed request");
    assert.equal(routingCalls, 1, "Other work during routing discarded the selection.");
    assert.equal(task.ownerAgentId, writer.id);
    return { owner: task.ownerAgentId, state: task.state };
  });

  await runCase("a settings change during routing routes again", async () => {
    const channelId = await openChannel();
    routingTurn = async (call) => {
      if (call === 1)
        await command({
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: draft(channelId, "Answer in short sentences."),
        });
      return { agentId: WRITER_KEY };
    };
    await send(channelId, "Plan the launch", null);
    const task = await until(() => {
      const found = request(channelId, "Plan the launch");
      return found?.ownerAgentId ? found : undefined;
    }, "the routed request");
    assert.equal(routingCalls, 2, "A settings change during routing did not route again.");
    assert.equal(task.ownerAgentId, writer.id);
    return { owner: task.ownerAgentId, state: task.state };
  });

  await runCase("a stop of the routed request during routing keeps it stopped", async () => {
    const channelId = await openChannel();
    routingTurn = async (call) => {
      if (call === 1) {
        const routed = request(channelId, "Check the budget");
        if (!routed) throw new Error("The routed request is missing.");
        await command({
          type: "stop",
          operationId: randomUUID(),
          channelId,
          taskId: routed.id,
          recipientAgentId: null,
        });
      }
      return { agentId: call === 1 ? WRITER_KEY : LEAD_KEY };
    };
    await send(channelId, "Check the budget", null);
    await until(() => (routingCalls >= 1 ? true : undefined), "the first routing turn");
    await send(channelId, "Next topic", null);
    await until(() => request(channelId, "Next topic")?.ownerAgentId ?? undefined, "the second request");
    const task = request(channelId, "Check the budget");
    assert.ok(task);
    assert.equal(task.state, "paused", "The stopped request started again.");
    assert.equal(task.ownerAgentId, null, "The stopped request got an owner.");
    return { owner: task.ownerAgentId, state: task.state };
  });

  await runCase("a change to the continued task during routing routes again", async () => {
    const channelId = await openChannel();
    await send(channelId, "Write the summary", writer.id);
    const existing = await until(() => request(channelId, "Write the summary"), "the writer's task");
    routingTurn = async (call) => {
      if (call !== 1) return { agentId: LEAD_KEY };
      await command({
        type: "stop",
        operationId: randomUUID(),
        channelId,
        taskId: existing.id,
        recipientAgentId: null,
      });
      return { taskId: existing.id };
    };
    await send(channelId, "Add the numbers to it", null);
    const task = await until(() => {
      const found = request(channelId, "Add the numbers to it");
      return found?.ownerAgentId ? found : undefined;
    }, "the routed request");
    const stopped = service.store.task(channelId, existing.id);
    assert.equal(routingCalls, 2, "A change to the continued task did not route again.");
    assert.equal(stopped?.state, "paused", "The stopped task started again.");
    assert.equal(task.ownerAgentId, lead.id);
    return { owner: task.ownerAgentId, state: task.state };
  });

  await runCase("a continued task that ends during routing routes again", async () => {
    const channelId = await openChannel();
    await send(channelId, "Write the outline", writer.id);
    const existing = await until(() => request(channelId, "Write the outline"), "the writer's task");
    routingTurn = async (call) => {
      if (call !== 1) return { agentId: WRITER_KEY };
      const stop = { operationId: randomUUID(), channelId, taskId: existing.id, recipientAgentId: null };
      await command({ ...stop, type: "stop" });
      await command({ ...stop, operationId: randomUUID(), type: "cancel" });
      return { taskId: existing.id };
    };
    await send(channelId, "Shorten the outline", null);
    const task = await until(() => {
      const found = request(channelId, "Shorten the outline");
      return found?.ownerAgentId ? found : undefined;
    }, "the routed request");
    assert.equal(routingCalls, 2, "An ended continued task did not route again.");
    assert.equal(task.ownerAgentId, writer.id);
    return { owner: task.ownerAgentId, state: task.state };
  });

  await runCase("progress of the continued task during routing keeps the continuation", async () => {
    const channelId = await openChannel();
    await send(channelId, "Collect the figures", writer.id);
    const existing = await until(() => request(channelId, "Collect the figures"), "the writer's task");
    routingTurn = async (call) => {
      if (call === 1)
        await command({
          type: "resume",
          operationId: randomUUID(),
          channelId,
          taskId: existing.id,
          recipientAgentId: null,
        });
      return { taskId: existing.id };
    };
    await send(channelId, "Include last year too", null);
    const continued = await until(() => {
      const found = service.store.task(channelId, existing.id);
      const text = found && service.store.message(channelId, found.requestMessageId)?.message.text;
      return found && text === "Include last year too" ? found : undefined;
    }, "the continued task");
    assert.equal(routingCalls, 1, "Progress of the continued task discarded the continuation.");
    assert.equal(continued.ownerAgentId, writer.id);
    return { owner: continued.ownerAgentId, state: continued.state };
  });

  report.passed = report.cases.every((entry) => entry.passed);
  if (!report.passed) process.exitCode = 1;
} catch (error) {
  report.cases.push({
    name: "setup",
    routingCalls,
    owner: null,
    state: null,
    passed: false,
    failure: error instanceof Error ? error.message : String(error),
  });
  process.exitCode = 1;
} finally {
  if (channels) await Effect.runPromise(channels.stop());
  database.close();
  await rm(directory, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
