import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import { withTransaction } from "../src/backend/database/sqlite-transaction";
import { refreshThreadOrder } from "../src/backend/database/thread-message-order";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

function option(name: string): string | undefined {
  return process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
}

const MESSAGES = Number(option("messages") ?? "28000");
const RUNS = Number(option("runs") ?? "30");
const LABEL = option("label") ?? "run";
const OUT = resolve(import.meta.dirname, "../.openbot-build/older-history-count-bench");
const DEPTHS = {
  fromEnd100: 100,
  fromEnd1000: 1000,
  fromEnd45Pct: Math.floor(MESSAGES * 0.45),
  middle: Math.floor(MESSAGES / 2),
  nearStart: MESSAGES - 150,
};
const ANSWER_BODY = " Details of the earlier work.".repeat(50);
const PERSON = { id: "member-bench", name: "Owner" };
const START = Date.parse("2026-01-01T00:00:00.000Z");

const agent = (id: string): AgentSummary => ({
  id,
  name: id,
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

function spread(values: number[]): { medianMs: number; p90Ms: number } {
  const sorted = [...values].sort((left, right) => left - right);
  const at = (fraction: number) => Number((sorted[Math.floor((sorted.length - 1) * fraction)] ?? 0).toFixed(3));
  return { medianMs: at(0.5), p90Ms: at(0.9) };
}

function timed<Result>(run: () => Result): { ms: number; result: Result } {
  const startedAt = performance.now();
  const result = run();
  return { ms: performance.now() - startedAt, result };
}

const directory = await mkdtemp(join(tmpdir(), "openbot-older-count-bench-"));
const database = new OpenBotDatabase(directory);
interface Timing {
  olderCount: number | undefined;
  oldestAt: string | undefined;
  warm: { medianMs: number; p90Ms: number };
  cold: { medianMs: number; p90Ms: number };
}
interface CountCheck {
  step: string;
  depth: number;
  olderCount: number;
  expected: number;
  oldestAt: string | undefined;
  expectedOldestAt: string | undefined;
}
const report: {
  label: string;
  messages: number;
  runs: number;
  chat?: Map<string, Timing>;
  channel?: Map<string, Timing>;
  chatChecks?: CountCheck[];
  channelChecks?: CountCheck[];
  passed: boolean;
  failure?: string;
} = { label: LABEL, messages: MESSAGES, runs: RUNS, passed: false };

try {
  await Effect.runPromise(database.initialize());
  const connection = database.connection;
  const threadId = "bench-thread";
  const agentId = "agent-bench";
  connection
    .prepare(
      "INSERT INTO projection_threads (thread_id, agent_id, title, created_at, updated_at, last_event_sequence) VALUES (?, ?, 'Bench', ?, ?, 0)",
    )
    .run(threadId, agentId, new Date(START).toISOString(), new Date(START).toISOString());
  const insertThreadMessage = connection.prepare(
    `INSERT INTO projection_thread_messages
       (thread_id, message_id, turn_id, author, status, item_type, created_at, ordinal, message_json, last_event_sequence)
     VALUES (?, ?, ?, ?, 'completed', ?, ?, ?, ?, 0)`,
  );
  const shapes = [
    { author: "user", itemType: null },
    { author: "assistant", itemType: "commentary" },
    { author: "assistant", itemType: "agentMessage" },
  ] as const;
  const threadIds: string[] = [];
  withTransaction(connection, () => {
    for (let index = 0; index < MESSAGES; index += 1) {
      const id = `m-${index}`;
      const createdAt = new Date(START + index * 1000).toISOString();
      const routineEvent = index % 97 === 0;
      const shape = shapes[index % 3] ?? shapes[0];
      const turnId = routineEvent ? null : `turn-${Math.floor(index / 3)}`;
      const itemType = routineEvent ? "routine-event:ran" : shape.itemType;
      const message = {
        id,
        turnId,
        author: routineEvent ? "assistant" : shape.author,
        text: `Message ${index}.${ANSWER_BODY}`,
        status: "completed",
        createdAt,
        ...(itemType ? { itemType } : {}),
      };
      insertThreadMessage.run(
        threadId,
        id,
        turnId,
        message.author,
        itemType,
        createdAt,
        index,
        JSON.stringify(message),
      );
      threadIds.push(id);
    }
    refreshThreadOrder(connection, threadId);
  });

  const mailbox = new MailboxStore(directory, join(directory, "shared"), database);
  const service = new ChannelService(database, mailbox, new ChannelImages(join(directory, "channel-images")), {
    agents: () => [agent("agent-lead")],
    generate: () => Effect.never,
    schedule: () => {},
    interrupt: () => Effect.void,
    busy: () => false,
    changed: () => {},
    error: (error) => {
      throw error;
    },
  });
  const channelId = "bench-channel";
  await runCauseEffect(
    service.command(
      {
        type: "save",
        operationId: "bench-save",
        channelId,
        draft: {
          name: "Bench",
          title: "",
          instructions: "",
          members: [{ agentId: "agent-lead" }],
          leadAgentId: "agent-lead",
        },
      },
      PERSON,
    ),
  );
  const firstSequence = service.store.page(channelId).throughSequence + 1;
  const insertChannelMessage = connection.prepare(
    "INSERT INTO projection_channel_messages (channel_id, message_id, sequence, message_json) VALUES (?, ?, ?, ?)",
  );
  withTransaction(connection, () => {
    for (let index = 0; index < MESSAGES; index += 1) {
      const sequence = firstSequence + index;
      const id = `c-${index}`;
      const entry = {
        id,
        channelId,
        sequence,
        author: { kind: "agent", id: "agent-lead", name: "Lead" },
        taskId: null,
        superseded: false,
        ...(index % 89 === 0 ? { deleted: true } : {}),
        message: {
          id,
          turnId: `turn-${index}`,
          author: "assistant",
          text: `Answer ${index}.${ANSWER_BODY}`,
          status: "completed",
          createdAt: new Date(START + index * 1000).toISOString(),
        },
      };
      insertChannelMessage.run(channelId, id, sequence, JSON.stringify(entry));
    }
  });
  const lastSequence = firstSequence + MESSAGES - 1;

  let bump = 0;
  const recordChange = (scope: "thread" | "channel", ownerId: string) => {
    bump += 1;
    connection
      .prepare("INSERT INTO sync_message_changes (scope, owner_id, message_id, deleted) VALUES (?, ?, ?, 1)")
      .run(scope, ownerId, `bench-bump-${bump}`);
  };
  const changeThread = () => recordChange("thread", threadId);
  const changeChannel = () => recordChange("channel", channelId);

  const chat = new Map<string, Timing>();
  const readChat = (cursor: string | null) =>
    database.readConversationPage(agentId, threadId, cursor ? { type: "before", cursor } : { type: "latest" }, 50, {
      excludeRoutineEvents: true,
    }).pageInfo;
  for (const [name, depth] of Object.entries({ latest: 0, ...DEPTHS })) {
    const messageId = threadIds[MESSAGES - depth];
    const cursor = depth === 0 || !messageId ? null : database.conversationCursorAt(threadId, messageId);
    const warm: number[] = [];
    const cold: number[] = [];
    let pageInfo = readChat(cursor);
    for (let run = 0; run < RUNS; run += 1) {
      const sample = timed(() => readChat(cursor));
      warm.push(sample.ms);
      pageInfo = sample.result;
      changeThread();
      cold.push(timed(() => readChat(cursor)).ms);
    }
    chat.set(name, {
      olderCount: pageInfo.olderCount,
      oldestAt: pageInfo.oldestAt,
      warm: spread(warm),
      cold: spread(cold),
    });
  }
  report.chat = chat;

  const channel = new Map<string, Timing>();
  for (const [name, depth] of Object.entries(DEPTHS)) {
    const before = lastSequence - depth + 1;
    const warm: number[] = [];
    const cold: number[] = [];
    let extent = service.store.olderExtent(channelId, before);
    for (let run = 0; run < RUNS; run += 1) {
      const sample = timed(() => service.store.olderExtent(channelId, before));
      warm.push(sample.ms);
      extent = sample.result;
      changeChannel();
      cold.push(timed(() => service.store.olderExtent(channelId, before)).ms);
    }
    channel.set(name, { ...extent, oldestAt: extent.oldestAt, warm: spread(warm), cold: spread(cold) });
  }
  report.channel = channel;

  const expectedChatOlder = (messageId: string) => {
    const rows = connection
      .prepare(
        `SELECT message_id FROM projection_thread_messages
         WHERE thread_id = ? AND group_start IS NOT NULL
           AND COALESCE(item_type, '') NOT LIKE 'routine-event:%' AND COALESCE(item_type, '') != 'agent_welcome'
         ORDER BY group_start, group_first, group_id, turn_rank, created_at, ordinal, message_id`,
      )
      .all(threadId)
      .map((row) => String(row.message_id));
    return rows.indexOf(messageId);
  };
  const expectedChatOldestAt = () => {
    const row = connection
      .prepare(
        `SELECT created_at FROM projection_thread_messages
         WHERE thread_id = ? AND COALESCE(item_type, '') NOT LIKE 'routine-event:%'
         ORDER BY created_at, ordinal, message_id LIMIT 1`,
      )
      .get(threadId);
    return row ? String(row.created_at) : undefined;
  };
  const expectedChannelOldestAt = () =>
    connection
      .prepare("SELECT message_json FROM projection_channel_messages WHERE channel_id = ? ORDER BY sequence")
      .all(channelId)
      .map((row) => JSON.parse(String(row.message_json)))
      .find((entry) => entry.deleted !== true)?.message.createdAt;
  const expectedChannelOlder = (before: number) =>
    connection
      .prepare("SELECT message_json FROM projection_channel_messages WHERE channel_id = ? AND sequence < ?")
      .all(channelId, before)
      .filter((row) => JSON.parse(String(row.message_json)).deleted !== true).length;
  const chatChecks: CountCheck[] = [];
  const checkChat = (step: string) => {
    const ids = connection
      .prepare("SELECT message_id FROM projection_thread_messages WHERE thread_id = ? ORDER BY ordinal")
      .all(threadId)
      .map((row) => String(row.message_id));
    for (const depth of Object.values(DEPTHS)) {
      const messageId = ids[ids.length - depth] ?? "";
      const cursor = database.conversationCursorAt(threadId, messageId);
      const first = cursor
        ? database.readConversationPage(agentId, threadId, { type: "before", cursor }, 50, {
            excludeRoutineEvents: true,
          })
        : null;
      const firstId = first?.messages[0]?.id ?? "";
      chatChecks.push({
        step,
        depth,
        olderCount: first?.pageInfo.olderCount ?? 0,
        expected: expectedChatOlder(firstId),
        oldestAt: first?.pageInfo.oldestAt,
        expectedOldestAt: expectedChatOldestAt(),
      });
    }
  };
  const channelChecks: CountCheck[] = [];
  const checkChannel = (step: string) => {
    const last = Number(
      connection
        .prepare("SELECT MAX(sequence) AS last FROM projection_channel_messages WHERE channel_id = ?")
        .get(channelId)?.last,
    );
    for (const depth of Object.values(DEPTHS)) {
      const before = last - depth + 1;
      const extent = service.store.olderExtent(channelId, before);
      channelChecks.push({
        step,
        depth,
        olderCount: extent.olderCount,
        expected: expectedChannelOlder(before),
        oldestAt: extent.oldestAt,
        expectedOldestAt: expectedChannelOldestAt(),
      });
    }
  };
  checkChat("seeded");
  const nextOrdinal = MESSAGES;
  for (let index = 0; index < 3; index += 1) {
    const id = `new-${index}`;
    const createdAt = new Date(START + (MESSAGES + index) * 1000).toISOString();
    insertThreadMessage.run(
      threadId,
      id,
      "turn-new",
      index === 0 ? "user" : "assistant",
      index === 0 ? null : "agentMessage",
      createdAt,
      nextOrdinal + index,
      JSON.stringify({ id, turnId: "turn-new", author: "assistant", text: "New", status: "completed", createdAt }),
    );
  }
  refreshThreadOrder(connection, threadId);
  checkChat("new turn");
  connection
    .prepare("DELETE FROM projection_thread_messages WHERE thread_id = ? AND message_id = ?")
    .run(threadId, "m-20000");
  checkChat("deleted older message");
  connection
    .prepare("DELETE FROM projection_thread_messages WHERE thread_id = ? AND message_id = ?")
    .run(threadId, threadIds[MESSAGES - 10] ?? "");
  checkChat("deleted newer message");
  connection
    .prepare("DELETE FROM projection_thread_messages WHERE thread_id = ? AND message_id = ?")
    .run(threadId, "m-1");
  checkChat("deleted oldest message");

  checkChannel("seeded");
  const markDeleted = (sequence: number) =>
    connection
      .prepare(
        "UPDATE projection_channel_messages SET message_json = json_set(message_json, '$.deleted', json('true')) WHERE channel_id = ? AND sequence = ?",
      )
      .run(channelId, sequence);
  insertChannelMessage.run(
    channelId,
    "c-new",
    lastSequence + 1,
    JSON.stringify({
      id: "c-new",
      channelId,
      sequence: lastSequence + 1,
      message: { id: "c-new", createdAt: "2026-12-01T00:00:00.000Z" },
    }),
  );
  checkChannel("new message");
  markDeleted(lastSequence - 5);
  checkChannel("deleted newer message");
  markDeleted(firstSequence + 20_001);
  checkChannel("deleted older message");
  connection
    .prepare("DELETE FROM projection_channel_messages WHERE channel_id = ? AND sequence = ?")
    .run(channelId, lastSequence - 50);
  checkChannel("removed newer row");
  markDeleted(firstSequence + 1);
  checkChannel("deleted oldest message");

  report.chatChecks = chatChecks;
  report.channelChecks = channelChecks;
  const wrong = [...chatChecks, ...channelChecks].filter(
    (check) => check.olderCount !== check.expected || check.oldestAt !== check.expectedOldestAt,
  );
  if (wrong.length) throw new Error(`Wrong older counts: ${JSON.stringify(wrong)}`);
  report.passed = true;
} catch (error) {
  report.passed = false;
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  database.close();
  await rm(directory, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const json = JSON.stringify(
    report,
    (_key, value: unknown) => (value instanceof Map ? Object.fromEntries(value) : value),
    2,
  );
  writeFileSync(join(OUT, `${LABEL}.json`), `${json}\n`);
  process.stdout.write(`${json}\n`);
}
