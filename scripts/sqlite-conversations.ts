import assert from "node:assert/strict";
import { join } from "node:path";
import type { ConversationMessage } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { AgentHistoryTransfer } from "../src/backend/agent-history-transfer";
import { AgentMemoryStore } from "../src/backend/agent-memory-store";
import { AgentRoutineStore } from "../src/backend/agent-routine-store";
import type { AgentStore } from "../src/backend/agent-store";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import { ConversationReadStore } from "../src/backend/conversation-read-store";
import { withTransaction } from "../src/backend/database/sqlite-transaction";
import { storagePlacementPage, storageThreadSize, storageThreads } from "../src/backend/database/storage-usage-queries";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import type { OpenBotDatabase } from "../src/backend/openbot-database";
import { importProviderHistory } from "../src/backend/provider-history-import";
import { providerHistoryPersistence } from "../src/backend/provider-history-persistence";
import { readDatabaseSchemaVersion } from "../src/main/start-recovery-release";

export function message(index: number): ConversationMessage {
  const author = index % 2 === 0 ? "user" : "assistant";
  return {
    id: `m${index}`,
    author,
    source: author,
    turnId: `turn${Math.floor(index / 2)}`,
    text: `Report ${index} ${"summary ".repeat(48)}`,
    createdAt: new Date(Date.UTC(2026, 9, 1) + index * 1000).toISOString(),
    status: "completed",
  };
}

const file: ConversationMessage = {
  ...message(0),
  attachments: [
    {
      id: "file",
      name: "Report.txt",
      size: 5,
      mimeType: "text/plain",
      kind: "file",
      previewKind: "text",
      previewUrl: null,
    },
  ],
};
const model = "gpt-5";
const provider = "codex";
const externalSessionId = "fixture";
const turnId = "turn0";

function usage(database: OpenBotDatabase, agentId: string, sessionId: string) {
  const stats = database.usage;
  const occurredAt = file.createdAt;
  const sample = { agentId, sessionId, turnId, model, provider, occurredAt };
  stats.collectionStartedAt();
  stats.startTurn(agentId, sessionId, turnId, provider, model);
  stats.reroute(agentId, sessionId, turnId, "next");
  assert.equal(stats.turnModel(agentId, sessionId, turnId), "next");
  stats.recordSkillLoad({ ...sample, itemId: "id", skill: "lookup", tokens: 10 });
  for (const output of [10, 20]) {
    stats.record({
      ...sample,
      baseline: false,
      counterId: "counter",
      costCounterId: "cost",
      tokens: { uncachedInput: 50, cachedInput: 10, cacheCreation: 0, output },
      reportedCost: output / 100,
    });
  }
  stats.readTurn(agentId, turnId, occurredAt);
  stats.readTurnTotals(agentId, turnId, occurredAt);
  const range = { startDate: "2026-10-01", endDate: "2026-10-02", timeZone: "UTC" };
  stats.read({ agentId, ...range });
  stats.readHost(range);
  stats.readMemberMessageStats();
  stats.readRecaps({
    timeZone: "UTC",
    now: "2026-12-10T00:00:00.000Z",
    agents: [{ id: agentId, name: "Writer" }],
    people: [{ memberIds: ["member"], unsigned: true }],
    hiddenAgentIds: [],
  });
}

async function providers(database: OpenBotDatabase, agentId: string, threadId: string, sessionId: string) {
  const persistence = providerHistoryPersistence(database, provider);
  const fragment = {
    turnId: "history",
    complete: true,
    itemOffset: 0,
    items: [{ id: "item", type: "agentMessage", text: "History" }],
  };
  assert(persistence.append);
  await runCauseEffect(persistence.append(externalSessionId, fragment));
  database.ensureProviderHistoryImport({ sessionId, threadId, provider, externalSessionId });
  database.stageProviderHistoryFragment({ sessionId, fragment });
  database.stagedProviderHistoryTurns(sessionId);
  database.stagedProviderHistoryTurnPage(sessionId, { after: { turnId: "h", startedAt: null } });
  assert.equal(database.stagedProviderHistoryItems({ sessionId, turnId: "history", pendingOnly: true }).length, 1);
  database.importProviderHistoryMessages({
    agentId,
    threadId,
    sessionId,
    turnId: "history",
    messages: [{ ...file, id: "history", turnId: "history" }],
    throughItemIndex: 0,
    complete: true,
  });
  database.markProviderHistoryImportState(sessionId, "complete");
  database.providerHistoryImport(sessionId);
  database.compactImportedProviderHistory(0);
  database.dropCompactedProviderHistoryItems(sessionId, "history");
  database.upsertProviderHistoryMessage({ agentId, threadId, activeTurnId: null, message: file });
  database.upsertProviderHistoryMessage({ agentId, threadId, message: file });
  database.deactivateProviderSessions(threadId);
  const next = database.bindProviderSession({
    threadId,
    provider: "claude",
    model: "sonnet",
    effort: "high",
    externalSessionId: "other",
  });
  const run = () =>
    runCauseEffect(
      importProviderHistory({
        database,
        sessionId: next.id,
        publicThreadId: threadId,
        agentId,
        provider: "claude",
        externalSessionId: "other",
        readHistory: (_request, consume) =>
          consume({
            ...fragment,
            turnId: "abcdef01",
            items: [{ type: "userMessage", clientId: "request", content: [{ type: "text", text: "Check" }] }],
          }).pipe(Effect.asVoid),
        quietTeammateThread: true,
        requestAnswered: () => true,
        requestReplied: () => true,
        findDelivery: () => ({
          managedAttachments: [],
          delivery: {
            id: "request",
            messageId: "request",
            recipientAgentId: agentId,
            sender: { kind: "agent", agentId: "peer" },
            text: "Check",
            attachments: [],
            replyToMessageId: null,
            status: "completed",
            position: null,
            turnId: null,
            error: null,
            createdAt: file.createdAt,
          },
        }),
        findMessageDelivery: () => null,
        redactModelText: (text) => text,
        quietRoutineDelivery: () => false,
      }),
    );
  await run();
  await run();
}

function readChat(database: OpenBotDatabase, agentId: string, threadId: string) {
  const snapshot = database.readConversation(agentId, threadId);
  database.readTurnConversation(agentId, threadId, turnId);
  database.readTurnAssistantMessages(agentId, turnId);
  database.readActiveTurnId(agentId, threadId);
  database.readLatestTurnId([turnId]);
  database.readRunningTurnIds();
  database.readConversationRevision(agentId, threadId);
  database.readConversationRuntime(agentId, threadId);
  database.readConversationMetadata(agentId, threadId, {});
  database.readConversationMessagesOfItemType(agentId, threadId, "commentary");
  database.readTurnMessagesOfItemType(agentId, threadId, turnId, "commentary", 1);
  database.readTurnTrace(threadId, turnId);
  assert(database.findLastConversationMessage(agentId, threadId, (item) => item.id === "m1"));
  assert.throws(() => database.readAgentHistory(agentId, threadId, { messageId: "missing", limit: 1 }), /unavailable/u);
  const page = database.readConversationPage(agentId, threadId, { type: "latest" }, 2);
  assert(page.references.m0);
  const cursor = page.pageInfo.olderCursor;
  assert(cursor);
  database.readConversationPage(agentId, threadId, { type: "before", cursor }, 2);
  const legacy = Buffer.from(
    JSON.stringify({ version: 1, ordinal: 2, messageId: "m2", createdAt: message(2).createdAt }),
  ).toString("base64url");
  database.readConversationPage(agentId, threadId, { type: "before", cursor: legacy }, 2, { history: "cursor" });
  database.readConversationPage(agentId, threadId, { type: "around", messageId: "m2" }, 4, {
    excludeRoutineEvents: true,
  });
  assert(database.conversationCursorAt(threadId, "m1"));
  assert(database.conversationHasBefore(threadId, "m1"));
  assert(database.conversationHasAfter(threadId, "m1"));
  const reads = new ConversationReadStore(database);
  reads.listStates("member", database.listAgents());
  reads.markRead("member", snapshot, "m2");
  reads.markReadForThread("member", threadId, "m1");
  reads.markUnreadForThread("member", threadId, "m1");
  reads.adoptMemberState("member", "other");
  reads.markUnread("member", snapshot);
  reads.markReadForThread("other", threadId, "m1");
  reads.readStateForThread("other", threadId);
  const selection = { limit: 10 };
  const history = () => database.readAgentHistory(agentId, threadId, selection);
  assert.equal(history().resetMessageId, null);
  const reset: ConversationMessage = {
    ...message(4),
    turnId: undefined,
    author: "system",
    source: "system",
    itemType: "context-reset",
  };
  const change = { agentId, threadId, activeTurnId: null, eventType: "conversation.snapshot-updated" };
  assert.throws(
    () =>
      withTransaction(database.connection, () => {
        database.persistConversationChanges({ ...change, changedMessages: [reset] });
        assert.equal(history().resetMessageId, reset.id);
        throw new Error("undo");
      }),
    /undo/u,
  );
  assert.equal(history().resetMessageId, null);
  database.persistConversationChanges({ ...change, changedMessages: [reset, message(6)] });
  assert.deepEqual(
    history().messages.map((row) => row.message.id),
    ["m6"],
  );
  assert.throws(() => database.readAgentHistory(agentId, threadId, { messageId: "m1", limit: 1 }), /unavailable/u);
  const older = database.readAgentHistory(agentId, threadId, { before: reset.id, acrossResets: true, limit: 2 });
  assert.equal(older.messages[0]?.beforeReset, true);
  database.persistConversationChanges({ ...change, changedMessages: [], removedMessageIds: [reset.id, "m6"] });
  assert.equal(history().resetMessageId, null);
  database.pinThreadMessage(threadId, "m0", file.createdAt, { kind: "agent", agentId });
  assert.equal(database.pinnedThreadMessageCount(threadId), 1);
  database.pinnedThreadMessages([threadId], 5);
  database.threadMessagePinner(threadId, "m0");
  database.threadMessagesContaining(threadId, "Report", { limit: 2, pinnedOnly: false });
  database.threadMessagesContaining(threadId, "Report", { limit: 2, pinnedOnly: true });
  database.unpinThreadMessage(threadId, "m0");
  database.searchConversationMessages("ab");
  database.searchConversationMessages("Report", agentId, undefined, 5, true, new Set(["other"]));
  assert(database.searchConversationFiles("Report").results.length);
  database.searchConversationFiles("");
  database.saveThreadFileHistory({ threadId, agentId, paths: ["Report.txt"], folders: [] });
  assert(database.agentThreadFileHistory(agentId).length);
  database.deleteThreadFileHistory(threadId);
  database.deleteAgentFileHistory(agentId);
  storageThreads(database.connection);
  storageThreadSize(database.connection, threadId);
  storagePlacementPage(database.connection, "", threadId);
}

export async function conversations(root: string, database: OpenBotDatabase, store: AgentStore) {
  assert(readDatabaseSchemaVersion(root));
  const agent = await runCauseEffect(
    store.createAgent({ name: "Chat", description: "Chat", avatarHue: null, avatarSeed: "chat" }),
  );
  const agentId = agent.id;
  const threadId = store.ensureThreadIdNow(agentId);
  store.setHidden(agentId, new Date().toISOString());
  store.setHidden(agentId, null);
  database.latestRosterAgents();
  database.reserveConversationRevision();
  const session = database.bindProviderSession({ threadId, provider, model, externalSessionId, effort: "medium" });
  assert.equal(database.activeProviderSession(threadId, provider)?.id, session.id);
  database.listProviderSessions(threadId);
  database.listProviderSessionIds(externalSessionId);
  database.listExternalSessionIds();
  database.activeProviderSessionThreads(agentId);
  database.updateProviderSessionConfig(session.id, threadId, model, "high");
  const base = { agentId, threadId, activeTurnId: null };
  const snapshot = {
    ...base,
    revision: 0,
    messages: [file, message(1), message(2), { ...message(3), replyToMessageId: "m0" }],
  };
  database.persistConversation(
    { ...snapshot, activeTurnId: turnId, messages: [...snapshot.messages, message(5)] },
    "turn.started",
  );
  database.persistConversation(snapshot, "turn.completed", { turnId });
  database.changedConversationMessages(threadId, [file]);
  database.persistConversationChanges({
    ...base,
    changedMessages: [file],
    activeTurnId: "turn1",
    eventType: "turn.started",
  });
  database.persistConversationChanges({
    ...base,
    changedMessages: [],
    eventType: "turn.interrupted-by-restart",
    detail: { turnId: "turn1" },
  });
  database.saveThreadSummary(threadId, "m1", "Summary", 1);
  assert(database.latestThreadSummary(threadId));
  const transfer = new AgentHistoryTransfer({
    database,
    threads: new AgentThreadStore(database),
    mailbox: new MailboxStore(root, join(root, "shared"), database),
    mainThread: () => threadId,
    registerTaskThread: () => {},
  });
  assert(transfer.readThreads(agentId, threadId).length);
  database.connection
    .prepare("INSERT INTO projection_thread_read_baselines VALUES (?,?,?)")
    .run(threadId, "removed", file.createdAt);
  database.connection.exec("DELETE FROM thread_message_search; DELETE FROM thread_message_search_map");
  assert(!database.isMessageSearchReady());
  assert.equal(database.backfillMessageSearchBatch(), 4);
  assert(database.isMessageSearchReady());
  readChat(database, agentId, threadId);
  usage(database, agentId, session.id);
  await providers(database, agentId, threadId, session.id);
  assert(database.rebuildThreadProjection(threadId).messages.some((item) => item.id === "m0"));
  const streaming = { ...message(7), createdAt: "2099-01-01T00:00:00.000Z", status: "streaming" as const };
  database.persistStreamingMessage({
    snapshot: { ...snapshot, messages: [streaming] },
    messageId: streaming.id,
    eventType: "conversation.message-streamed",
  });
  database.persistConversationChanges({ ...base, changedMessages: [streaming], eventType: "turn.updated" });
  database.persistStreamingMessage({
    snapshot: { ...snapshot, messages: [streaming] },
    messageId: streaming.id,
    eventType: "conversation.message-streamed",
  });
  database.appendConversationMessage({
    ...base,
    message: { ...file, id: "copy", turnId: undefined },
    eventType: "conversation.message-added",
  });
  database.persistConversationChanges({
    ...base,
    changedMessages: [{ ...file, id: "copy" }],
    deletedMessageIds: ["copy"],
    removedMessageIds: ["copy"],
    eventType: "conversation.message-deleted",
  });
  assert(database.deletedConversationMessageIds(threadId).has("copy"));
  assert(!database.threadMessageIds(threadId).includes("copy"));
  const stale = { ...file, id: "copy" };
  assert(
    !database
      .changedConversationMessages(threadId, [...Array.from({ length: 501 }, (_, i) => message(100 + i)), stale])
      .some((item) => item.id === "copy"),
  );
  assert(database.threadHasEvent(threadId, "conversation.message-deleted"));
  for (let i = 0; i < 520; i++) {
    database.persistConversationChanges({
      ...base,
      changedMessages: [{ ...message(i % 2), text: `revision${i}` }],
      eventType: "conversation.snapshot-updated",
    });
  }
  database.connection.prepare("UPDATE projection_thread_activities SET created_at=?").run("2020-01-01");
  database.pruneRetentionBatch({ scope: "thread", afterOwnerId: "" });
  assert(database.pruneRetention().threadActivitiesRemoved === 0);
  for (let i = 0; i < 100; i++) {
    const result = database.compactThreadEvents();
    assert.equal(result.failedThread, null);
    if (result.done) break;
    if (i === 0)
      database.persistConversationChanges({ ...base, changedMessages: [message(2)], eventType: "turn.updated" });
  }
  const last = message(800);
  const revision = database.appendConversationMessage({
    ...base,
    message: last,
    detail: { appendedMessage: last },
    eventType: "conversation.message-added",
  });
  database.deleteThreadHistory(base);
  const activity = database.connection
    .prepare("SELECT payload_json FROM projection_thread_activities WHERE thread_id = ? AND last_event_sequence = ?")
    .get(threadId, revision);
  assert(typeof activity?.payload_json === "string");
  assert.deepEqual(JSON.parse(activity.payload_json), { changedMessages: [] });
  assert.equal(database.threadMessageIds(threadId).length, 0);
  new AgentMemoryStore(database).createManual(agentId, "History");
  new AgentRoutineStore(database).create({
    agentId,
    name: "Hourly",
    instruction: "Check",
    active: true,
    timezone: "UTC",
    schedule: { kind: "interval", amount: 1, unit: "hours", anchorAt: file.createdAt },
  });
  const roster = database.listAgents();
  database.replaceAgents("update", roster, "agents.updated");
  database.replaceAgents("empty", [], "agents.updated");
  database.replaceAgents("restore", roster, "agents.updated");
  assert.throws(() => database.replaceAgents("duplicate", [agent, agent], "agents.updated"), /UNIQUE/u);
  assert.equal(database.listAgents().length, roster.length);
  database.hardDeleteAgent(
    "remove",
    agentId,
    threadId,
    database.listAgents().filter((item) => item.id !== agentId),
  );
  assert(!database.listAgents().some((item) => item.id === agentId));
  assert.throws(
    () =>
      withTransaction(database.connection, () => {
        throw new Error("rollback");
      }),
    /rollback/u,
  );
}
