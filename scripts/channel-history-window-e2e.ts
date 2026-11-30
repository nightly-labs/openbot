import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import { withTransaction } from "../src/backend/database/sqlite-transaction";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

// A channel whose summary already covers a long history. Preparing a turn must read only the
// messages after the summary, not the whole channel.
const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-history-window-e2e");
const PERSON = { id: "member-e2e", name: "Owner" };
const HISTORY_MESSAGES = 20_000;
const RUNS = 5;
const ANSWER_BODY = " Details of the earlier work.".repeat(50);
const REQUEST = "Summarize the incident for the owner.";
const SUMMARY = "Earlier: the incident started at 02:00.";

const agent = (id: string, name: string, workspacePath: string): AgentSummary => ({
  id,
  name,
  title: name,
  description: `${name} handles tasks.`,
  notifications: false,
  provider: "codex",
  model: "gpt-5.5",
  reasoningEffort: "medium",
  threadId: `thread-${id}`,
  workspacePath,
  preview: "",
  updatedAt: null,
  avatarSeed: id,
  avatarHue: null,
  avatarUrl: null,
});

function historyMessage(channelId: string, sequence: number, authorId: string, authorName: string) {
  const id = `history-${sequence}`;
  return {
    id,
    channelId,
    sequence,
    author: { kind: "agent", id: authorId, name: authorName },
    taskId: `settled-${sequence}`,
    superseded: false,
    message: {
      id,
      turnId: `turn-history-${sequence}`,
      author: "assistant",
      text: `Earlier answer ${sequence}.${ANSWER_BODY}`,
      status: "completed",
      createdAt: "2026-11-20T00:00:00.000Z",
    },
  };
}

function median(values: number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

async function waitFor<T>(read: () => T | undefined, failure: string): Promise<T> {
  for (let attempt = 0; attempt < 10_000; attempt += 1) {
    const value = read();
    if (value !== undefined) return value;
    await new Promise((done) => setImmediate(done));
  }
  throw new Error(failure);
}

const report: {
  counts?: Record<string, number>;
  prepared?: { hasRequest: boolean; hasSummary: boolean; fullChannelReads: number; readsAfterSummary: number };
  medianMs?: Record<string, number>;
  passed: boolean;
  failure?: string;
} = { passed: false };

const directory = await mkdtemp(join(tmpdir(), "openbot-channel-history-window-"));
const database = new OpenBotDatabase(directory);
let service: ChannelService | undefined;

try {
  await Effect.runPromise(database.initialize());
  const mailbox = new MailboxStore(directory, join(directory, "shared"), database);
  await runCauseEffect(mailbox.initialize());
  const lead = agent("agent-lead", "Lead", join(directory, "ws-lead"));
  const writer = agent("agent-writer", "Writer", join(directory, "ws-writer"));
  const agents = [lead, writer];
  database.replaceAgents("seed", agents, "agents.updated");
  const channels = new ChannelService(database, mailbox, new ChannelImages(join(directory, "channel-images")), {
    agents: () => agents,
    generate: (route) => Effect.succeed(JSON.stringify({ agentIds: [route.id] })),
    schedule: () => {},
    interrupt: () => Effect.void,
    busy: () => false,
    changed: () => {},
    error: () => {},
  });
  service = channels;
  const channelId = randomUUID();
  await runCauseEffect(
    channels.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        update: false,
        draft: {
          name: "Long history",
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
  const insertMessage = connection.prepare(
    "INSERT INTO projection_channel_messages (channel_id, message_id, sequence, message_json) VALUES (?, ?, ?, ?)",
  );
  const first = (channels.store.messages(channelId).at(-1)?.sequence ?? 0) + 1;
  withTransaction(connection, () => {
    for (let sequence = first; sequence < first + HISTORY_MESSAGES; sequence += 1) {
      const entry = historyMessage(channelId, sequence, writer.id, writer.name);
      insertMessage.run(channelId, entry.id, sequence, JSON.stringify(entry));
    }
  });
  const summarizedThrough = first + HISTORY_MESSAGES - 1;
  channels.store.saveSummary(channelId, { version: 1, throughSequence: summarizedThrough, text: SUMMARY });

  await runCauseEffect(
    channels.command(
      {
        type: "send",
        operationId: randomUUID(),
        channelId,
        text: REQUEST,
        recipientAgentId: lead.id,
        replyToMessageId: null,
        attachmentDraftIds: [],
      },
      PERSON,
    ),
  );
  const assignment = await waitFor(
    () => channels.store.assignments(channelId).find((item) => item.deliveryId !== null),
    "The request did not get an assignment.",
  );
  const delivery = assignment.deliveryId === null ? null : mailbox.getDelivery(assignment.deliveryId);
  assert.ok(delivery, "The assignment has no delivery.");

  report.counts = { historyMessages: HISTORY_MESSAGES, summarizedThrough };

  // Count reads of the whole channel: `messages()` without a limit loads and parses every row.
  const store = channels.store;
  const fullRead = store.messages.bind(store);
  const afterRead = store.messagesAfter.bind(store);
  let fullChannelReads = 0;
  let readsAfterSummary = 0;
  store.messages = (id, before, limit) => {
    if (limit === undefined) fullChannelReads += 1;
    return fullRead(id, before, limit);
  };
  store.messagesAfter = (id, afterSequence) => {
    if (afterSequence >= summarizedThrough) readsAfterSummary += 1;
    return afterRead(id, afterSequence);
  };

  const prepareMs: number[] = [];
  let text = "";
  for (let run = 0; run < RUNS; run += 1) {
    const startedAt = performance.now();
    const prepared = await runCauseEffect(channels.prepare(delivery));
    prepareMs.push(performance.now() - startedAt);
    text = prepared?.text ?? "";
  }
  report.prepared = {
    hasRequest: text.includes(REQUEST),
    hasSummary: text.includes(SUMMARY),
    fullChannelReads,
    readsAfterSummary,
  };
  assert.equal(report.prepared.hasRequest, true, "The prepared turn does not contain the request.");
  assert.equal(report.prepared.hasSummary, true, "The prepared turn does not contain the channel summary.");
  assert.equal(report.prepared.fullChannelReads, 0, "Preparing a turn read the whole channel.");
  assert.ok(report.prepared.readsAfterSummary > 0, "Preparing a turn did not read the messages after the summary.");

  store.messages = fullRead;
  const fullReadMs = Array.from({ length: RUNS }, () => {
    const startedAt = performance.now();
    fullRead(channelId);
    return performance.now() - startedAt;
  });
  report.medianMs = { prepare: median(prepareMs), fullChannelRead: median(fullReadMs) };
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
} finally {
  if (service) await runCauseEffect(service.stop()).catch(() => {});
  database.close();
  await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
