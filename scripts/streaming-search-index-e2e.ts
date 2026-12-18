import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, ConversationMessage } from "@openbot/contracts/ipc";
import { runMessageSearch } from "../src/backend/database/conversation-message-search";
import { drainCommitDurations } from "../src/backend/database/sqlite-transaction";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const NAME = "streaming-search-index-e2e";
const OUT = resolve(import.meta.dirname, `../.openbot-build/${NAME}`);
const AGENT_ID = "streaming-search-agent";
const THREAD_ID = `openbot-thread-${AGENT_ID}`;
const TURN_ID = "streaming-search-turn";
const DELTAS = 200;
const STREAMED_WORD = "quartzlantern";
const SHORT_STREAMED_WORD = STREAMED_WORD.slice(0, 2);
const FINAL_WORD = "emberharbor";
const SENTENCE = "The agent wrote the next part of a long answer about the release plan. ";
const print = (line: string) => process.stdout.write(`${line}\n`);

function agentSummary(): AgentSummary {
  return {
    id: AGENT_ID,
    provider: "codex",
    name: "Streaming search",
    title: "Streaming search",
    description: "",
    notifications: false,
    model: "gpt-5.6-luna",
    reasoningEffort: "low",
    threadId: THREAD_ID,
    workspacePath: tmpdir(),
    preview: "No messages yet",
    updatedAt: new Date().toISOString(),
    avatarSeed: AGENT_ID,
    avatarHue: null,
    avatarUrl: null,
  };
}

function searchIndexBytes(database: OpenBotDatabase): number {
  const row = database.connection
    .prepare("SELECT COALESCE(SUM(LENGTH(block)), 0) AS bytes FROM thread_message_search_data")
    .get();
  return Number(row?.bytes);
}

function pendingRows(database: OpenBotDatabase): number {
  const row = database.connection.prepare("SELECT COUNT(*) AS n FROM thread_message_search_pending").get();
  return Number(row?.n);
}

function hits(database: OpenBotDatabase, query: string): number {
  return database.searchConversationMessages(query, AGENT_ID).total;
}

function percentile(values: readonly number[], quantile: number): number {
  const sorted = [...values].sort((left, right) => left - right);
  return Math.round((sorted[Math.min(sorted.length - 1, Math.floor(quantile * sorted.length))] ?? 0) * 100) / 100;
}

const root = await mkdtemp(join(tmpdir(), "openbot-streaming-search-"));
let database: OpenBotDatabase | undefined;
try {
  mkdirSync(OUT, { recursive: true });
  const opened = new OpenBotDatabase(join(root, "user-data"));
  database = opened;
  await runCauseEffect(opened.initialize());
  opened.replaceAgents("streaming-search:agent", [agentSummary()], "agent.created");
  while (opened.backfillMessageSearchBatch() > 0) {}
  drainCommitDurations();

  const message: ConversationMessage = {
    id: "streaming-search-message",
    author: "assistant",
    source: "assistant",
    turnId: TURN_ID,
    text: "",
    createdAt: new Date().toISOString(),
    status: "streaming",
  };
  opened.appendConversationMessage({
    agentId: AGENT_ID,
    threadId: THREAD_ID,
    activeTurnId: TURN_ID,
    message,
    eventType: "item.started",
  });
  const indexBytesBeforeStream = searchIndexBytes(opened);

  let text = "";
  const streamStarted = performance.now();
  for (let delta = 0; delta < DELTAS; delta += 1) {
    text += `${SENTENCE}${STREAMED_WORD}${delta} `;
    opened.persistStreamingMessage({
      snapshot: {
        agentId: AGENT_ID,
        threadId: THREAD_ID,
        activeTurnId: TURN_ID,
        revision: 0,
        messages: [{ ...message, text }],
      },
      messageId: message.id,
      eventType: "item.delta",
    });
  }
  const streamMs = Math.round((performance.now() - streamStarted) * 10) / 10;
  const indexBytesAfterStream = searchIndexBytes(opened);
  const streamedHitsWhileStreaming = hits(opened, STREAMED_WORD);
  const searchPlan = opened.prepareMessageSearch(STREAMED_WORD, AGENT_ID);
  assert.ok(searchPlan?.useIndex, "Expected a ready FTS index for the long query.");
  const withoutIndex = { ...searchPlan, useIndex: false };
  const fallbackHitsWhileStreaming = [
    hits(opened, SHORT_STREAMED_WORD),
    runMessageSearch(opened.connection, withoutIndex).total,
  ];
  const streamCommits = drainCommitDurations();

  assert.equal(indexBytesAfterStream, indexBytesBeforeStream, "Streaming text went into the search index.");
  assert.equal(streamedHitsWhileStreaming, 0, "Search found text of a message that is still streaming.");
  assert.deepEqual(fallbackHitsWhileStreaming, [0, 0], "Fallback search found a message that is still streaming.");
  assert.ok(streamCommits.length >= DELTAS, `Expected at least ${DELTAS} commit times, got ${streamCommits.length}.`);

  const finalText = `${text}${FINAL_WORD}`;
  const completeStarted = performance.now();
  opened.persistConversationChanges({
    agentId: AGENT_ID,
    threadId: THREAD_ID,
    activeTurnId: null,
    changedMessages: [{ ...message, text: finalText, status: "completed" }],
    eventType: "item.completed",
    detail: { turnId: TURN_ID, status: "completed" },
  });
  const completeMs = Math.round((performance.now() - completeStarted) * 10) / 10;
  const indexBytesBeforeIndexing = searchIndexBytes(opened);
  const finalHitsBeforeIndexing = hits(opened, FINAL_WORD);
  const fallbackHitsAfterComplete = [
    hits(opened, SHORT_STREAMED_WORD),
    runMessageSearch(opened.connection, withoutIndex).total,
  ];
  assert.deepEqual(fallbackHitsAfterComplete, [1, 1], "Fallback search did not find the completed message.");
  const indexStarted = performance.now();
  await opened.messageSearchIndexed();
  const indexWaitMs = Math.round(performance.now() - indexStarted);
  const pendingAfterIndexing = pendingRows(opened);
  const indexBytesAfterComplete = searchIndexBytes(opened);
  const finalHits = hits(opened, FINAL_WORD);
  const streamedHitsAfterComplete = hits(opened, `${STREAMED_WORD}${DELTAS - 1}`);
  const completeCommits = drainCommitDurations();

  assert.equal(
    indexBytesBeforeIndexing,
    indexBytesAfterStream,
    "The completion updated the search index on the main thread.",
  );
  assert.equal(finalHitsBeforeIndexing, 1, "Search did not find the completed message before the index update.");
  assert.equal(pendingAfterIndexing, 0, "The search queue was not empty after the index update.");
  assert.ok(indexBytesAfterComplete > indexBytesAfterStream, "The completed message did not go into the search index.");
  assert.equal(finalHits, 1, "Search did not find the completed message.");
  assert.equal(streamedHitsAfterComplete, 1, "Search did not find the last streamed text after completion.");
  assert.ok(completeCommits.length >= 1, "The completion recorded no commit time.");
  opened.connection.exec("INSERT INTO thread_message_search(thread_message_search) VALUES ('integrity-check')");
  opened.close();
  database = undefined;

  const report = {
    name: NAME,
    createdAt: new Date().toISOString(),
    deltas: DELTAS,
    streamedTextLength: text.length,
    streamMs,
    indexBytesBeforeStream,
    indexBytesAfterStream,
    completeMs,
    indexBytesBeforeIndexing,
    finalHitsBeforeIndexing,
    indexWaitMs,
    pendingAfterIndexing,
    indexBytesAfterComplete,
    streamedHitsWhileStreaming,
    fallbackHitsWhileStreaming,
    fallbackHitsAfterComplete,
    finalHits,
    streamedHitsAfterComplete,
    streamCommits: {
      count: streamCommits.length,
      p95Ms: percentile(streamCommits, 0.95),
      maxMs: percentile(streamCommits, 1),
    },
    completeCommits: completeCommits.length,
  };
  const reportPath = join(OUT, "report.json");
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  print(JSON.stringify(report, null, 2));
  print(`Report: ${reportPath}`);
} finally {
  database?.close();
  await rm(root, { recursive: true, force: true });
}
