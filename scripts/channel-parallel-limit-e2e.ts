import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type AgentSummary, CHANNEL_PARALLEL_LIMIT, parseChannelCommand } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import type { ChannelAssignment } from "../src/backend/channel-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-parallel-limit-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const WAIT_MS = 5_000;

const report: {
  defaultActive: number;
  raisedActive: number;
  loweredActive: number;
  limitedActive: number;
  waitReason: string;
  refused: number[];
  passed: boolean;
  failure: string;
} = {
  defaultActive: 0,
  raisedActive: 0,
  loweredActive: 0,
  limitedActive: 0,
  waitReason: "",
  refused: [],
  passed: false,
  failure: "",
};

const agent = (id: string): AgentSummary => ({
  id,
  name: id,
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
const wide = ["wide-1", "wide-2", "wide-3", "wide-4"].map(agent);
const narrow = ["narrow-1", "narrow-2", "narrow-3"].map(agent);
const agents = [...wide, ...narrow];

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-parallel-limit-"));
const database = new OpenBotDatabase(directory);
let channels: ChannelService | null = null;

const active = (assignment: ChannelAssignment) =>
  assignment.state === "starting" || assignment.state === "running" || assignment.state === "queued";

async function settled<T>(read: () => T, done: (value: T) => boolean, what: string): Promise<T> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const value = read();
    if (done(value)) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${what}`);
    await new Promise((resolve) => setImmediate(resolve));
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
      changed: () => {},
      error: (error) => {
        throw error;
      },
    },
  );
  channels = service;
  const create = async (members: AgentSummary[]) => {
    const channelId = randomUUID();
    await runCauseEffect(
      service.command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: {
            name: `Team ${channelId.slice(0, 8)}`,
            title: "",
            instructions: "",
            members: members.map((item) => ({ agentId: item.id })),
            leadAgentId: members[0]?.id ?? null,
          },
        },
        PERSON,
      ),
    );
    return channelId;
  };
  const send = (channelId: string, recipientAgentId: string) =>
    runCauseEffect(
      service.command(
        {
          type: "send",
          operationId: randomUUID(),
          channelId,
          text: `Work for ${recipientAgentId}.`,
          recipientAgentId,
          replyToMessageId: null,
          attachmentDraftIds: [],
        },
        PERSON,
      ),
    );
  const setLimit = (channelId: string, limit: number) =>
    runCauseEffect(
      service.command(
        parseChannelCommand({ type: "set-parallel-limit", channelId, operationId: randomUUID(), limit }),
        PERSON,
      ),
    );
  const activeCount = (channelId: string) => service.store.assignments(channelId).filter(active).length;
  const steady = async (channelId: string, expected: number, what: string) => {
    await settled(
      () => activeCount(channelId),
      (count) => count >= expected,
      what,
    );
    await new Promise((resolve) => setImmediate(resolve));
    return activeCount(channelId);
  };

  for (const limit of [0, 9, 1.5]) {
    assert.throws(() => parseChannelCommand({ type: "set-parallel-limit", channelId: "c", operationId: "o", limit }));
    report.refused.push(limit);
  }

  const wideId = await create(wide);
  assert.equal(service.store.get(wideId).parallelLimit, undefined);
  for (const member of wide) await send(wideId, member.id);
  report.defaultActive = await steady(wideId, CHANNEL_PARALLEL_LIMIT, "default limit work");
  assert.equal(report.defaultActive, CHANNEL_PARALLEL_LIMIT);
  const waits = service.taskWaits(wideId, service.store.tasks(wideId));
  report.waitReason = waits[0]?.reason ?? "";
  assert.equal(report.waitReason, "channel-full");

  const raised = await setLimit(wideId, 4);
  assert.equal(raised.parallelLimit, 4);
  assert.equal(service.store.get(wideId).parallelLimit, 4);
  report.raisedActive = await steady(wideId, 4, "raised limit work");
  assert.equal(report.raisedActive, 4);

  await setLimit(wideId, 1);
  report.loweredActive = activeCount(wideId);
  assert.equal(report.loweredActive, 4);

  const narrowId = await create(narrow);
  await setLimit(narrowId, 1);
  for (const member of narrow) await send(narrowId, member.id);
  report.limitedActive = await steady(narrowId, 1, "limit of one");
  assert.equal(report.limitedActive, 1);
  assert.deepEqual(
    service.taskWaits(narrowId, service.store.tasks(narrowId)).map((wait) => wait.reason),
    Array.from({ length: narrow.length - 1 }, () => "channel-full"),
  );

  await runCauseEffect(
    service.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId: narrowId,
        update: true,
        draft: {
          name: "Renamed",
          title: "",
          instructions: "",
          members: narrow.map((item) => ({ agentId: item.id })),
          leadAgentId: narrow[0]?.id ?? null,
        },
      },
      PERSON,
    ),
  );
  assert.equal(service.store.get(narrowId).parallelLimit, 1);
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
