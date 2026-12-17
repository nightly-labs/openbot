import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, ChannelRetryRule } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import type { ChannelAssignment } from "../src/backend/channel-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-retry-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const WAIT_MS = 5_000;

const report: { delays: number[]; passed: boolean; failure: string } = { delays: [], passed: false, failure: "" };

const agent = (id: string, name: string): AgentSummary => ({
  id,
  name,
  title: "",
  description: "",
  notifications: false,
  provider: "codex",
  model: "gpt-5.5",
  reasoningEffort: "medium",
  threadId: null,
  workspacePath: "/workspace",
  preview: "",
  updatedAt: null,
  avatarSeed: id,
  avatarHue: null,
  avatarUrl: null,
});
const lead = agent("agent-lead", "Chief of Staff");
const agents = [lead, agent("agent-one", "Ana")];

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-retry-"));
const database = new OpenBotDatabase(directory);
let channels: ChannelService | null = null;

const active = (assignment: ChannelAssignment) =>
  assignment.state === "starting" || assignment.state === "running" || assignment.state === "queued";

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
      generate: () => Effect.die(new Error("No routing runs in this test.")),
      schedule: () => {},
      interrupt: () => Effect.void,
      busy: () => false,
      usageLimitBackup: () => true,
      changed: () => {},
      error: (error) => {
        throw error;
      },
    },
  );
  channels = service;
  const channelId = randomUUID();
  await runCauseEffect(
    service.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: {
          name: "Launch",
          title: "Prepare the launch",
          instructions: "",
          members: agents.map((item) => ({ agentId: item.id })),
          leadAgentId: lead.id,
        },
      },
      PERSON,
    ),
  );
  const send = (text: string) =>
    runCauseEffect(
      service.command(
        {
          type: "send",
          operationId: randomUUID(),
          channelId,
          text,
          recipientAgentId: "agent-one",
          replyToMessageId: null,
          attachmentDraftIds: [],
        },
        PERSON,
      ),
    );
  const setRule = (rule: ChannelRetryRule) =>
    runCauseEffect(service.command({ type: "set-retry", channelId, operationId: randomUUID(), rule }, PERSON));
  const delivery = () =>
    until(() => service.store.assignments(channelId).find(active)?.deliveryId ?? undefined, "task delivery");
  const task = () => {
    const current = service.store.tasks(channelId)[0];
    assert(current);
    return current;
  };
  const action = (type: "retry-now" | "pause-retry", revision = task().revision) =>
    runCauseEffect(
      service.command({ type, channelId, taskId: task().id, revision, operationId: randomUUID() }, PERSON),
    );
  const empty = async (cost = 0) => {
    const id = await delivery();
    return Effect.runPromise(service.keepForRetry(id, cost));
  };
  await send("Prepare the launch notes.");
  assert.equal(await empty(), "requeue");
  await setRule("lead");
  for (const delay of [15000, 30000, 60000]) {
    const before = Date.now();
    assert.equal(await empty(), "scheduled");
    const current = task();
    const at = current.retry?.at;
    assert(at && at >= before + delay && at <= Date.now() + delay);
    report.delays.push(delay);
    assert.equal(current.state, "waiting");
    if (delay === 15000) {
      await Effect.runPromise(service.stop());
      assert(current.retry);
      service.store.update(service.store.get(channelId), {
        tasks: [{ ...current, retry: { ...current.retry, at: Date.now() - 1 } }],
      });
      await runCauseEffect(service.recover());
      await delivery();
      assert.equal(service.store.get(channelId).retryRule, "lead");
    } else await action("retry-now");
    await assert.rejects(action("pause-retry", current.revision));
  }
  assert.equal(await empty(), "scheduled");
  assert.equal(task().ownerAgentId, lead.id);
  assert.equal(task().retry?.fallback, "lead");
  assert.equal(await empty(), "stop");
  const manual = (type: "stop" | "resume") =>
    runCauseEffect(
      service.command(
        { type, taskId: task().id, channelId, operationId: randomUUID(), recipientAgentId: null },
        PERSON,
      ),
    );
  await manual("stop");
  await manual("resume");
  assert.equal(task().retry, undefined);
  await setRule("backup");
  assert.equal(await empty(0.26), "scheduled");
  assert.equal(task().retry?.limit, 1);
  await action("retry-now");
  assert.equal(await empty(), "requeue");
  assert.equal(task().retry?.fallback, "backup");
  assert.equal(await empty(), "stop");
  await manual("stop");
  await manual("resume");
  assert.equal(await empty(), "scheduled");
  await action("pause-retry");
  assert.equal(task().state, "paused");
  await manual("resume");
  assert.equal(await empty(), "scheduled");
  const pending = task();
  await setRule("wait");
  await assert.rejects(action("retry-now", pending.revision));
  assert.equal(task().state, "paused");
  assert.equal(task().retry, undefined);
  await setRule("lead");
  await manual("resume");
  assert.equal(await empty(), "scheduled");
  const waiting = task();
  await manual("stop");
  await assert.rejects(action("retry-now", waiting.revision));
  assert.equal(task().state, "paused");
  await runCauseEffect(
    service.command(
      { type: "cancel", taskId: task().id, channelId, recipientAgentId: null, operationId: randomUUID() },
      PERSON,
    ),
  );
  await assert.rejects(action("retry-now", waiting.revision));
  assert.equal(task().state, "cancelled");
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  if (channels) await Effect.runPromise(channels.stop());
  database.close();
  await rm(directory, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
