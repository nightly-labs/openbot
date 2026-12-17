import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, ChannelTask } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelHistory } from "../src/backend/channel-history";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelMemoryStore } from "../src/backend/channel-memory-store";
import { ChannelService } from "../src/backend/channel-service";
import { withTransaction } from "../src/backend/database/sqlite-transaction";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-answer-lookup-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const SMALL_HISTORY = 2_000;
const LARGE_HISTORY = 40_000;
const RUNS = 5;
const MAX_LARGE_TO_SMALL_RATIO = 3;
const BODY = " Details of the earlier work.".repeat(140);
const EARLY_ANSWER_DISTANCE = 100;
const LIVE_NOTE = "Live progress note of the running turn.";
const EARLY_NOTE = "Late progress note of the answered early turn.";
const STOPPED_NOTE = "Progress note of a turn that stopped with no answer.";

const agent = (id: string, name: string): AgentSummary => ({
  id,
  name,
  title: "",
  description: "",
  notifications: false,
  provider: "codex",
  model: "gpt-5.5",
  reasoningEffort: "xhigh",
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

function liveTask(channelId: string): ChannelTask {
  return {
    id: "live",
    channelId,
    parentTaskId: null,
    rootTaskId: "live",
    ownerAgentId: writer.id,
    requestMessageId: `${channelId}-request`,
    instruction: "Continue the work.",
    attachmentDraftIds: [],
    expectedResult: "",
    sourceMessageIds: [],
    dependencies: [],
    resources: [],
    state: "running",
    revision: 0,
    assignmentCount: 1,
    error: null,
  };
}

function message(
  channelId: string,
  sequence: number,
  turnId: string,
  text: string,
  itemType: "agentMessage" | "commentary",
) {
  const id = `message-${sequence}`;
  return {
    id,
    channelId,
    sequence,
    author: { kind: "agent", id: writer.id, name: writer.name },
    taskId: "live",
    superseded: false,
    message: {
      id,
      turnId,
      author: "assistant",
      text,
      status: "completed",
      itemType,
      createdAt: "2026-11-20T00:00:00.000Z",
    },
  };
}

function median(values: number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

interface ChannelResult {
  historyMessages: number;
  medianPrepareMs: number;
  liveNoteShown: boolean;
  answeredEarlyNoteShown: boolean;
  stoppedNoteShown: boolean;
}

async function measure(historyMessages: number): Promise<ChannelResult> {
  const directory = await mkdtemp(join(tmpdir(), "openbot-channel-answer-lookup-"));
  const database = new OpenBotDatabase(directory);
  try {
    await Effect.runPromise(database.initialize());
    const mailbox = new MailboxStore(directory, join(directory, "shared"), database);
    const service = new ChannelService(database, mailbox, new ChannelImages(join(directory, "channel-images")), {
      agents: () => agents,
      generate: () => Effect.never,
      schedule: () => {},
      interrupt: () => Effect.void,
      busy: () => false,
      changed: () => {},
      error: (error) => {
        throw error;
      },
    });
    const channelId = randomUUID();
    await runCauseEffect(
      service.command(
        {
          type: "save",
          operationId: randomUUID(),
          channelId,
          draft: {
            name: "Answer lookup",
            title: "",
            instructions: "",
            members: agents.map((item) => ({ agentId: item.id })),
            leadAgentId: lead.id,
          },
        },
        PERSON,
      ),
    );
    const connection = database.connection;
    const insert = connection.prepare(
      "INSERT INTO projection_channel_messages (channel_id, message_id, sequence, message_json) VALUES (?, ?, ?, ?)",
    );
    const add = (entry: ReturnType<typeof message>) =>
      insert.run(channelId, entry.id, entry.sequence, JSON.stringify(entry));
    const earlyAnswerSequence = historyMessages - EARLY_ANSWER_DISTANCE;
    withTransaction(connection, () => {
      for (let sequence = 1; sequence <= historyMessages; sequence += 1)
        add(
          sequence === earlyAnswerSequence
            ? message(channelId, sequence, "turn-early", `Answer of the early turn.${BODY}`, "agentMessage")
            : message(
                channelId,
                sequence,
                `turn-history-${sequence}`,
                `Earlier answer ${sequence}.${BODY}`,
                "agentMessage",
              ),
        );
      add(message(channelId, historyMessages + 1, "turn-early", EARLY_NOTE, "commentary"));
      add(message(channelId, historyMessages + 2, "turn-stopped", STOPPED_NOTE, "commentary"));
      add(message(channelId, historyMessages + 3, "turn-live", LIVE_NOTE, "commentary"));
    });
    service.store.saveSummary(channelId, {
      version: 1,
      throughSequence: historyMessages,
      text: "Earlier work is summarized.",
    });
    const history = new ChannelHistory(service.store, () => Effect.never, new ChannelMemoryStore(database));
    const task = liveTask(channelId);
    const prepare = () => Effect.runSync(history.prepare(task, writer, null, []));
    const first = prepare();
    const timings = Array.from({ length: RUNS }, () => {
      const startedAt = performance.now();
      prepare();
      return performance.now() - startedAt;
    });
    return {
      historyMessages,
      medianPrepareMs: Math.round(median(timings) * 10) / 10,
      liveNoteShown: first.text.includes(LIVE_NOTE),
      answeredEarlyNoteShown: first.text.includes(EARLY_NOTE),
      stoppedNoteShown: first.text.includes(STOPPED_NOTE),
    };
  } finally {
    database.close();
    await rm(directory, { recursive: true, force: true });
  }
}

const report: {
  small?: ChannelResult;
  large?: ChannelResult;
  largeToSmallRatio?: number;
  passed: boolean;
  failure?: string;
} = { passed: false };

try {
  report.small = await measure(SMALL_HISTORY);
  report.large = await measure(LARGE_HISTORY);
  report.largeToSmallRatio =
    Math.round((report.large.medianPrepareMs / Math.max(report.small.medianPrepareMs, 1)) * 10) / 10;
  for (const result of [report.small, report.large]) {
    assert.equal(result.liveNoteShown, true, "The progress note of the running turn is not in the packet.");
    assert.equal(result.stoppedNoteShown, true, "The progress note of a turn with no answer is not in the packet.");
    assert.equal(
      result.answeredEarlyNoteShown,
      false,
      "The progress note of a turn whose answer has an older sequence is in the packet.",
    );
  }
  assert.ok(
    report.largeToSmallRatio <= MAX_LARGE_TO_SMALL_RATIO,
    `A turn start on a ${LARGE_HISTORY}-message channel took ${report.largeToSmallRatio} times as long as on a ${SMALL_HISTORY}-message channel.`,
  );
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
