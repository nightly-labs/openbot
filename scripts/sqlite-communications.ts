import assert from "node:assert/strict";
import { join } from "node:path";
import type { ChannelMessage, ChannelTask, ConversationMessage } from "@openbot/contracts/ipc";
import { TEAM_CURRENT_CAPABILITIES } from "@openbot/contracts/team-protocol/current";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { Effect } from "effect";
import type { AgentStore } from "../src/backend/agent-store";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import { AgentWaitStore } from "../src/backend/agent-waits/agent-wait-store";
import { ChannelMemoryStore } from "../src/backend/channel-memory-store";
import { ChannelRoutineStore } from "../src/backend/channel-routine-store";
import { type ChannelAssignment, ChannelStore } from "../src/backend/channel-store";
import { ConversationReadStore } from "../src/backend/conversation-read-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import type { MemoryStore } from "../src/backend/memory-store";
import { MessagingHistoryStore } from "../src/backend/messaging/messaging-history-store";
import { MessagingMemoryStore } from "../src/backend/messaging/messaging-memory-store";
import { MessagingStore } from "../src/backend/messaging/messaging-store";
import type { OpenBotDatabase } from "../src/backend/openbot-database";
import { TeamChatStore } from "../src/backend/team-chat-store";
import type { TeamSyncViewer } from "../src/main/team-api/sync-collections";
import { channelWaitsMark, type TeamSyncLogSources, teamSyncLogs } from "../src/main/team-api/sync-logs";

function directMessages(database: OpenBotDatabase): void {
  const chat = new TeamChatStore(database);
  const from = "writer";
  const to = "reader";
  for (let index = 0; index < 5; index++) {
    const input = {
      clientMessageId: `direct-${index}`,
      senderMemberId: from,
      recipientMemberId: to,
      text: `Question ${index}`,
    };
    assert.deepEqual(chat.sendMessage(input), chat.sendMessage(input));
  }
  assert.equal(chat.listThreads(to)[0]?.unreadCount, 5);
  const page = chat.readConversationPage(to, from, { type: "latest" }, 2);
  const cursor = page.pageInfo.olderCursor;
  assert(cursor);
  const before = chat.readConversationPage(to, from, { type: "before", cursor });
  assert.equal(before.messages.length, 3);
  const middle = chat.readConversationPage(to, from, { type: "around", messageId: "direct-2" }, 3);
  assert.equal(middle.messages[1]?.id, "direct-2");
  assert.equal(chat.markRead(to, from, page.revision).unreadCount, 0);
  assert.equal(chat.readConversation(to, from).messages.length, 5);
}

function waits(database: OpenBotDatabase, agentId: string): void {
  const store = new AgentWaitStore({ database });
  const wait = store.open({
    agentId,
    requestMessageId: "request",
    requestText: "Check progress",
    note: "Wait for input",
    routineId: null,
  });
  assert.equal(store.count(agentId), 1);
  assert.equal(store.countByAgent().get(agentId), 1);
  assert.equal(store.forRoutineRun(agentId, "routine")[0]?.id, wait.id);
  store.markWoken(agentId, [wait.id], "wake");
  assert.equal(store.wokenBy("wake")[0]?.id, wait.id);
  assert(store.delete(agentId, wait.id));
  assert.deepEqual(store.list(agentId), []);
}

function threads(database: OpenBotDatabase, agentId: string): void {
  const store = new AgentThreadStore(database);
  const { threadId, taskId } = store.create({
    agentId,
    origin: "user",
    title: "Work",
    titleSource: "auto",
    routineId: "routine",
  });
  assert.equal(store.threadForRoutine(agentId, "routine")?.threadId, threadId);
  const workflow = store.create({
    agentId,
    origin: "agent",
    title: "Summary",
    titleSource: "agent",
    workflowId: "workflow",
  });
  assert.equal(store.threadForWorkflow(agentId, "workflow")?.threadId, workflow.threadId);
  store.nameAutomatically(threadId, "Review");
  store.retitle(threadId, "Daily review");
  store.rename(threadId, "Project review");
  store.touch(taskId);
  store.setError(taskId, "Retry");
  store.setError(taskId, null);
  store.setOutcome(taskId, "completed");
  assert(store.titles(agentId).includes("Project review"));
  assert(store.taskIdsForAgent(agentId).includes(taskId));
  assert(store.threadIdsForAgent(agentId).includes(threadId));
  assert(store.executionThreads().some((thread) => thread.threadId === threadId));
  assert(store.openExecutionThreads().some((thread) => thread.threadId === threadId));
  assert(store.recent(agentId, null, 10).some((thread) => thread.taskId === taskId));
  store.close(taskId);
  assert.equal(store.archivedPage(agentId, null, 10)[0]?.threadId, threadId);
  store.reopen(taskId);
  assert(store.openTaskIds(agentId).includes(taskId));
  const reply: ConversationMessage = {
    id: "reply",
    author: "assistant",
    text: "Result",
    status: "completed",
    createdAt: "2026-01-01T10:01:00Z",
    attachments: [
      {
        id: "report",
        name: "report.txt",
        size: 12,
        kind: "file",
        mimeType: "text/plain",
        previewKind: "text",
        previewUrl: null,
      },
    ],
  };
  database.persistConversationChanges({
    agentId,
    threadId,
    activeTurnId: null,
    eventType: "conversation.snapshot-updated",
    changedMessages: [
      { id: "start", author: "user", text: "Review", status: "completed", createdAt: "2026-01-01T10:00:00Z" },
      reply,
    ],
  });
  assert(store.threadIdsWithUserMessages([threadId]).has(threadId));
  const messages = store.branchSource(threadId, reply.id);
  assert(messages);
  const branch = store.branch({
    agentId,
    requestId: "copy",
    threadId: "openbot-thread-branch",
    title: "Copy",
    sourceThreadId: threadId,
    sourceMessageId: reply.id,
    messages,
  });
  assert.equal(store.branchFor(agentId, "copy")?.threadId, branch.threadId);
  store.delete(branch.taskId);
  assert.equal(store.task(branch.taskId), null);
  store.deleteForAgent(agentId);
  assert.deepEqual(store.list(agentId), []);
}

function memories(store: MemoryStore, ownerId: string): void {
  const entry = store.createManual(ownerId, "Use metric units.");
  store.updateManual(ownerId, entry.id, "Use metres.");
  assert.equal(store.get(ownerId, entry.id)?.text, "Use metres.");
  assert(store.delete(ownerId, entry.id));
  store.createManual(ownerId, "Use kilometres.");
  assert.equal(store.clear(ownerId), 1);
  assert.deepEqual(store.list(ownerId), []);
}

function history(root: string, database: OpenBotDatabase, connectionId: string): void {
  const store = new MessagingHistoryStore(database);
  const channel = "general";
  const file = {
    id: "file",
    name: "chart.txt",
    size: 12,
    mimeType: "text/plain",
    url: "https://example.invalid/chart.txt",
  };
  for (let index = 0; index < 3; index++) {
    const sentAt = new Date(Date.UTC(2026, 0, index + 1)).toISOString();
    assert(
      store.save(
        connectionId,
        channel,
        "topic",
        "writer",
        {
          id: `post-${index}`,
          authorName: "Writer",
          text: `News ${index}`,
          sentAt,
          files: [file],
        },
        sentAt,
      ),
    );
  }
  assert.equal(store.between(connectionId, channel, "topic", "post-0", "post-2")[0]?.id, "post-1");
  store.editMessage(connectionId, channel, "post-2", "writer", "Revised");
  assert.equal(store.latest(connectionId, channel, 1)[0]?.text, "Revised");
  for (const key of ["topic", null]) {
    for (const filter of [{}, { before: "2026-01-03T00:00:00.000Z", query: "news" }]) {
      assert.equal(store.recent(connectionId, channel, key, 2, filter).length, 2);
    }
  }
  const path = join(root, file.name);
  assert(store.saveFilePath(connectionId, channel, "post-2", file.id, path, file.size));
  assert.equal(store.savedFile(connectionId, channel, "post-2", file.id), path);
  assert.deepEqual(store.trimFiles(connectionId, 0), [path]);
  store.forgetMessage(connectionId, channel, "post-2", "writer");
  store.prune("2026-01-02T00:00:00.000Z");
  assert.equal(store.latest(connectionId, channel, 10).length, 1);
  store.forget(connectionId);
  assert.deepEqual(store.latest(connectionId, channel, 10), []);
}

function messaging(root: string, database: OpenBotDatabase, agentId: string): void {
  const store = new MessagingStore(database);
  const { connectionId } = store.ensureConnection("slack", "workspace", "Workspace");
  store.updateConnection(connectionId, { enabled: true, orchestratorAgentId: agentId });
  assert(store.connections().some((connection) => connection.connectionId === connectionId && connection.enabled));
  store.replaceAllowedRoles(connectionId, [{ id: "staff", name: "Staff" }]);
  assert.equal(store.allowedRoles(connectionId).length, 1);
  store.replaceAllowedRoles(connectionId, []);
  store.addAllowedSender(connectionId, { id: "group", kind: "group", name: "Readers" });
  assert(store.setAllowedSenderReadOnly(connectionId, "group", true));
  assert(store.allowedSenders(connectionId)[0]?.readOnly);
  assert(store.setAllowedSenderReadOnly(connectionId, "group", false));
  assert(store.setAllowedGroupEveryMessage(connectionId, "group", true));
  assert(store.setAllowedGroupEveryMessage(connectionId, "group", false));
  store.removeAllowedSender(connectionId, "group");
  const input = { connectionId, platformChannelId: "general", threadKey: "topic", agentId };
  const link = store.ensureLink({ ...input, title: "News", isDirect: false });
  store.touch(link.linkId);
  store.touch(link.linkId, "post-2");
  assert.equal(store.linkForThread(link.threadId)?.historyCursor, "post-2");
  assert(store.executionThreads().some((thread) => thread.threadId === link.threadId));
  assert(store.threadIdsForAgent(agentId).includes(link.threadId));
  store.savePings({ ...input, userIds: ["reader"], text: "Ready" });
  assert.equal(store.pings(connectionId, "general", "topic")[0]?.text, "Ready");
  history(root, database, connectionId);
  memories(new MessagingMemoryStore(database), connectionId);
  const ids = store.deleteForAgent(agentId);
  assert.deepEqual(store.links(agentId), []);
  store.restoreOrchestrator(agentId, ids);
  assert.equal(store.connection(connectionId)?.orchestratorAgentId, agentId);
  store.updateConnection(connectionId, { enabled: false });
}

function channelWork(store: ChannelStore, channelId: string, agentId: string, requestMessageId: string): void {
  const task: ChannelTask = {
    id: "review",
    channelId,
    parentTaskId: null,
    rootTaskId: "review",
    ownerAgentId: agentId,
    requestMessageId,
    instruction: "Review the report.",
    attachmentDraftIds: [],
    expectedResult: "Summary",
    sourceMessageIds: [],
    dependencies: [],
    resources: [],
    state: "running",
    revision: 1,
    assignmentCount: 1,
    error: null,
  };
  const assignment: ChannelAssignment = {
    id: "assignment",
    channelId,
    taskId: task.id,
    agentId,
    taskRevision: 1,
    requestMessageId,
    resources: [],
    deliveryId: "delivery",
    turnId: "turn",
    state: "running",
    throughSequence: 1,
    summaryVersion: 0,
    awaitedTaskIds: [],
    pendingRevision: null,
    pendingOutcome: null,
  };
  const channel = store.update(store.get(channelId), { tasks: [task], assignments: [assignment] });
  assert.equal(store.task(channelId, task.id)?.state, "running");
  assert.equal(store.assignment(channelId, assignment.id)?.taskId, task.id);
  assert.equal(store.assignmentForDelivery("delivery")?.id, assignment.id);
  assert.equal(store.assignments(channelId).length, 1);
  assert.equal(store.agentAssignments(channelId, agentId).length, 1);
  for (const states of [["running"], ["queued", "running"]] as const) {
    assert.equal(store.tasksInStates(channelId, states).length, 1);
    assert.equal(store.assignmentsInStates(channelId, states).length, 1);
    assert(store.hasTaskInState(states));
    assert(store.hasAssignmentInState(states));
    assert(store.hasAgentAssignmentInState(agentId, states));
    assert.equal(store.agentWork(agentId, states).length, 1);
  }
  store.update(channel, {
    tasks: [{ ...task, state: "completed" }],
    assignments: [{ ...assignment, state: "completed" }],
  });
  assert.equal(store.tasksInStates(channelId, ["running"]).length, 0);
}

function channelContext(store: ChannelStore, channelId: string, agentId: string): void {
  const { threadId } = store.context(channelId, agentId);
  assert.equal(store.channelForThread(threadId), channelId);
  assert(store.executionThreads().some((thread) => thread.threadId === threadId));
  assert(store.allContextThreads().includes(threadId));
  assert.equal(store.contexts(channelId)[0]?.threadId, threadId);
  store.contextResetSequence(channelId);
  store.saveSummary(channelId, { version: 1, throughSequence: 2, text: "Report reviewed." });
  assert.equal(store.summary(channelId).version, 1);
  store.acceptContext(channelId, agentId, "session", 2, 1);
  store.resetContextsForSession("session");
  assert.equal(store.context(channelId, agentId).throughSequence, 0);
  store.clearAgentContexts(agentId);
}

function channels(root: string, database: OpenBotDatabase, agentId: string): void {
  const store = new ChannelStore(database);
  const channelId = "review-channel";
  const draft = store.create(channelId, {
    name: "Review",
    title: "Reports",
    instructions: "",
    members: [{ agentId }],
    leadAgentId: agentId,
  });
  const channel = store.update({ ...draft, folders: [root] });
  assert(store.ids().includes(channelId));
  assert(store.memberFolders(agentId).includes(root));
  const request: ChannelMessage = {
    id: "request",
    channelId,
    sequence: 1,
    author: { kind: "member", id: "writer", name: "Writer" },
    taskId: null,
    superseded: false,
    message: {
      id: "request",
      author: "user",
      text: "Review the report.",
      createdAt: new Date().toISOString(),
      status: "completed",
    },
  };
  const reply: ChannelMessage = {
    ...request,
    id: "answer",
    sequence: 2,
    author: { kind: "agent", id: agentId, name: "Reviewer" },
    message: { ...request.message, id: "answer", author: "assistant", text: "Ready" },
  };
  let saved = store.update(channel, { messages: [request] });
  for (const text of ["In progress", "Reviewed", "Done"]) {
    saved = store.captureMessage(saved, { ...reply, message: { ...reply.message, text } });
  }
  assert.equal(store.messagesAfter(channelId, 1)[0]?.message.text, "Done");
  assert.equal(store.messagesMentioning(channelId, 0, ["report"])[0]?.id, request.id);
  assert.equal(store.messagesMentioning(channelId, 0, ["report", "Done"]).length, 2);
  assert.equal(store.messagesById(channelId, [request.id, reply.id]).length, 2);
  assert.equal(store.page(channelId, undefined, 1).olderCursor, 2);
  assert.equal(store.messagesAfterRead(channelId, "reader", 10), 2);
  assert.equal(store.list("reader").find((item) => item.id === channelId)?.unreadCount, 2);
  const hidden = new Set([agentId]);
  assert.equal(store.summaries("reader", [channelId], hidden)[0]?.unreadCount, 1);
  assert.equal(store.latestPreviewWithoutAgents(channelId, hidden)?.authorName, "Writer");
  store.markRead(channelId, "reader", 2, "read");
  store.adoptReads("reader", "member");
  assert.equal(store.messagesAfterRead(channelId, "member", 10), 0);
  channelWork(store, channelId, agentId, request.id);
  channelContext(store, channelId, agentId);
  const archived = store.update({ ...store.get(channelId), archived: true });
  assert(store.archivedIds().has(channelId));
  const restored = store.update({ ...archived, archived: false });
  const deleted = store.deleteMessage(restored, reply);
  assert.equal(store.message(channelId, reply.id), null);
  assert(store.deleteHistory(deleted));
  store.rebuild(channelId);
  assert.deepEqual(store.messages(channelId), []);
  memories(new ChannelMemoryStore(database), channelId);
  const routines = new ChannelRoutineStore(database);
  const routine = routines.create({
    channelId,
    name: "Review",
    instruction: "Send the report.",
    active: true,
    timezone: "UTC",
    schedule: { kind: "daily", time: "09:00" },
  });
  const run = routines.createRun(routine, null, "test", new Date().toISOString());
  routines.attachRequest(run.id, request.id);
  assert.equal(routines.runForRequest(request.id)?.id, run.id);
  routines.updateRunStatus(run.id, "failed", "No response");
  assert.equal(routines.failedRunsForRequests(channelId, [request.id])[0]?.id, run.id);
  store.delete(channelId);
  assert(!store.exists(channelId));
  assert.equal(routines.get(channelId, routine.id), null);
}

function replaceMailbox(root: string, database: OpenBotDatabase, agentId: string): void {
  assert.equal(database.readMailboxState(), null);
  const createdAt = new Date().toISOString();
  const path = join(root, "obsolete.txt");
  const messageId = "imported";
  database.replaceMailboxState(
    "import-mail",
    {
      messages: [
        {
          id: messageId,
          sender: { kind: "user" },
          text: "Import",
          replyToMessageId: null,
          createdAt,
          attachments: [{ id: "imported-file", name: "obsolete.txt", path }],
        },
      ],
      deliveries: [
        {
          id: "import-delivery",
          messageId,
          recipientAgentId: agentId,
          status: "completed",
          turnId: "import-turn",
          error: null,
          createdAt,
        },
      ],
      reactions: [{ agentId, messageId, emoji: "👍", actor: { kind: "user" }, updatedAt: createdAt }],
      idempotency: { imported: messageId },
      pausedAgentIds: [agentId],
      drafts: [],
      generatedAttachments: [],
    },
    "mailbox.legacy-imported",
  );
  database.replaceMailboxState(
    "remove-mail",
    {
      messages: [],
      deliveries: [],
      reactions: [],
      idempotency: {},
      pausedAgentIds: [],
      drafts: [],
      generatedAttachments: [],
    },
    "mailbox.message-deleted",
    [path],
  );
  const [pending] = database.pendingFileDeletions();
  assert(pending);
  database.failFileDeletion(pending.id, "File busy");
  assert.equal(database.pendingFileDeletions()[0]?.path, path);
  database.completeFileDeletion(pending.id);
  assert.deepEqual(database.pendingFileDeletions(), []);
}

async function syncLogs(agents: AgentStore, mailbox: MailboxStore, agentId: string): Promise<void> {
  const database = agents.database;
  const threadId = agents.ensureThreadIdNow(agentId);
  const channelId = "sync-channel";
  const store = new ChannelStore(database);
  const channel = store.update(
    store.create(channelId, {
      name: "Team",
      title: "Work",
      instructions: "",
      members: [{ agentId }],
      leadAgentId: agentId,
    }),
  );
  const reads = new ConversationReadStore(database);
  const sources: TeamSyncLogSources = {
    database: () => database,
    channels: () => ({ store, startingTaskIds: () => [], taskWaits: () => [] }),
    agents: () => ({
      listAgents: () => agents.list(),
      queuedDeliveryPositions: (id) => mailbox.queuedDeliveryPositions(id),
      readConversationPageFor: (id, _member, anchor, limit, options) =>
        Effect.sync(() => database.readConversationPage(id, threadId, anchor, limit, options)),
      readConversationMetadataFor: (id, member, options) =>
        Effect.sync(() => ({
          ...database.readConversationMetadata(id, threadId, options),
          readState: reads.readStateForThread(member, threadId, options),
        })),
    }),
    response: (_viewer, _method, _path, value) => value,
  };
  const viewer: TeamSyncViewer = {
    member: { id: "reader", role: "member" },
    protocol: TEAM_PROTOCOL_V10,
    hiddenAgentIds: new Set(),
    capabilities: new Set(TEAM_CURRENT_CAPABILITIES),
  };
  const [chats, channels] = teamSyncLogs(sources);
  assert(chats && channels);
  assert(channelWaitsMark(sources, channelId));
  const first: ConversationMessage = {
    id: "original",
    author: "user",
    text: "Report?",
    status: "completed",
    createdAt: "2026-01-01T10:00:00Z",
  };
  const input = { agentId, threadId, activeTurnId: null, eventType: "conversation.snapshot-updated" };
  database.persistConversationChanges({ ...input, changedMessages: [first, ...mailbox.conversationMessages(agentId)] });
  const chatWindow = await chats.latest(viewer, agentId, 2);
  const channelWindow = await channels.latest(viewer, channelId, 2);
  assert(chatWindow?.olderCursor && channelWindow);
  assert.equal((await chats.older(viewer, agentId, chatWindow.olderCursor, 2))?.rows[0]?.key, first.id);
  const message: ConversationMessage = {
    id: "response",
    author: "assistant",
    text: "Ready",
    status: "completed",
    createdAt: new Date().toISOString(),
    replyToMessageId: first.id,
  };
  database.persistConversationChanges({ ...input, changedMessages: [message] });
  await runCauseEffect(mailbox.reorderQueue(agentId, mailbox.queuedDeliveryIds(agentId).reverse()));
  const diff = await chats.since(viewer, agentId, chatWindow.cursor);
  assert(diff && diff !== "reset");
  assert.equal(diff.references?.[0]?.key, first.id);
  assert.equal(diff.rows.length, 3);
  store.captureMessage(channel, {
    id: message.id,
    channelId,
    sequence: 1,
    author: { kind: "agent", id: agentId, name: "Reviewer" },
    taskId: null,
    superseded: false,
    message,
  });
  const post = await channels.since(viewer, channelId, channelWindow.cursor);
  assert(post && post !== "reset");
  assert.equal(post.rows[0]?.key, message.id);
  store.delete(channelId);
}

async function mailboxOperations(
  root: string,
  database: OpenBotDatabase,
  agents: AgentStore,
  agentId: string,
): Promise<void> {
  const { sharedRoot } = agents;
  replaceMailbox(root, database, agentId);
  const mailbox = new MailboxStore(root, sharedRoot, database);
  await runCauseEffect(mailbox.initialize());
  const file = { name: "notes.txt", mimeType: "text/plain", bytes: new TextEncoder().encode("Review") };
  const [draft] = await runCauseEffect(mailbox.prepareImportedAttachments([], [file]));
  assert(draft);
  const sender = { kind: "user" } as const;
  const receipt = await runCauseEffect(
    mailbox.enqueue({
      sender,
      recipientAgentIds: [agentId],
      text: "Review",
      draftIds: [draft.id],
      idempotencyKey: "review",
    }),
  );
  assert.equal(mailbox.receiptForKey("review")?.messageId, receipt.messageId);
  const delivery = receipt.deliveries[0];
  assert(delivery);
  const second = await runCauseEffect(mailbox.enqueue({ sender, recipientAgentIds: [agentId], text: "Follow up" }));
  const pending = second.deliveries[0];
  assert(pending);
  await syncLogs(agents, mailbox, agentId);
  mailbox.beginQueueEdit(agentId, pending.id, "edit");
  await runCauseEffect(mailbox.updateQueuedMessage(agentId, pending.id, "Edited", [], [], "edit"));
  await runCauseEffect(mailbox.cancel(agentId, pending.id));
  await runCauseEffect(mailbox.markStarting(delivery.id));
  await runCauseEffect(mailbox.markRunning(delivery.id, "first"));
  await runCauseEffect(mailbox.markTerminal(delivery.id, "failed", "Retry"));
  await runCauseEffect(mailbox.requeueFailed(delivery.id));
  await runCauseEffect(mailbox.markStarting(delivery.id));
  await runCauseEffect(mailbox.markRunning(delivery.id, "second"));
  await runCauseEffect(mailbox.markTerminal(delivery.id, "completed"));
  await runCauseEffect(mailbox.setReaction(agentId, receipt.messageId, sender, "👍"));
  const restored = new MailboxStore(root, sharedRoot, database);
  await runCauseEffect(restored.initialize());
  assert.equal(restored.getDelivery(delivery.id)?.delivery.status, "completed");
  await runCauseEffect(restored.setReaction(agentId, receipt.messageId, sender, null));
  restored.forgetIdempotencyKey("review");
  assert.equal(await runCauseEffect(restored.deleteShownMessage(agentId, delivery.id)), "deleted");
  assert.equal(restored.getDelivery(delivery.id), null);
}

export async function communications(root: string, database: OpenBotDatabase, store: AgentStore): Promise<void> {
  const { id } = await runCauseEffect(
    store.createAgent({ name: "Reviewer", description: "Review reports.", avatarSeed: "reviewer", avatarHue: null }),
  );
  directMessages(database);
  waits(database, id);
  threads(database, id);
  messaging(root, database, id);
  channels(root, database, id);
  await mailboxOperations(root, database, store, id);
}
