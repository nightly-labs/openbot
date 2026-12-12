// @vitest-environment node
import type { DatabaseSync } from "node:sqlite";
import type {
  AgentPromptResolution,
  Channel,
  ChannelMessage,
  ChannelTask,
  ConversationMessage,
} from "@openbot/contracts/ipc";
import { UI_BLOCK_VERSION, type UiBlockState } from "@openbot/contracts/ui-blocks";
import { afterEach, describe, expect, it } from "vitest";
import type { ChannelAssignment } from "./channel-store";
import {
  actualRows,
  buildDatabaseAtVersion,
  expectedRowsAfterUpgrade,
  healthProblems,
  latestAppliedVersion,
  openHarnessDatabase,
  readTableRows,
  seedEveryTable,
  sortedRows,
} from "./migration-harness";
import { migrateOpenBotDatabase } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

const WORKFLOW_THREAD_SCHEMA_VERSION = 77;
const CHANNEL_TASK_REQUESTS_SCHEMA_VERSION = 78;
const LEGACY_CHANNEL_SCHEMAS = [75, 76, WORKFLOW_THREAD_SCHEMA_VERSION];

function legacyDatabase(version = WORKFLOW_THREAD_SCHEMA_VERSION): DatabaseSync {
  const database = openHarnessDatabase();
  databases.push(database);
  buildDatabaseAtVersion(database, version);
  seedEveryTable(database);
  return database;
}

describe("channel task request migration", () => {
  it("backfills a held reply follow-up separately from the original reply message", () => {
    const db = legacyDatabase();
    migrateOpenBotDatabase(db);

    expect(
      db
        .prepare(
          "SELECT message_id, is_origin FROM projection_channel_task_requests WHERE task_id = ? ORDER BY message_id",
        )
        .all("task_id-0"),
    ).toEqual([
      { message_id: "channel-reply-original", is_origin: 1 },
      { message_id: "earlier-follow-up", is_origin: 0 },
      { message_id: "held-reply-follow-up", is_origin: 0 },
      { message_id: "latest-request", is_origin: 0 },
    ]);
  });

  it.each(LEGACY_CHANNEL_SCHEMAS)("blocks unrecorded legacy control from schema %i", (version) => {
    const db = legacyDatabase(version);
    const channelId = "legacy-owner-channel";
    db.prepare("INSERT INTO projection_channels VALUES (?, ?)").run(channelId, JSON.stringify({ id: channelId }));
    const event = db.prepare(`INSERT INTO orchestration_events
      (event_id, command_id, aggregate_type, aggregate_id, event_type, occurred_at, payload_json)
      VALUES (?, ?, 'channel', ?, 'channel.changed', '2026-11-01T09:00:00.000Z', ?)`);
    const project = db.prepare(`INSERT INTO projection_channel_tasks VALUES (?, ?, ?)
      ON CONFLICT(task_id) DO UPDATE SET task_json = excluded.task_json`);
    const message = db.prepare("INSERT INTO projection_channel_messages VALUES (?, ?, ?, ?)");
    const owner = { kind: "member", id: "local-owner", name: "Owner" };
    const newTask = (id: string, parent?: ChannelTask): ChannelTask => ({
      id,
      channelId,
      parentTaskId: parent?.id ?? null,
      rootTaskId: parent?.rootTaskId ?? id,
      ownerAgentId: "agent-1",
      requestMessageId: parent?.requestMessageId ?? `${id}-request`,
      instruction: "Run the workflow.",
      attachmentDraftIds: [],
      expectedResult: "Report the result.",
      sourceMessageIds: [parent?.requestMessageId ?? `${id}-request`],
      dependencies: [],
      resources: [],
      state: "queued",
      revision: 0,
      assignmentCount: 0,
      error: null,
    });
    const record = (task: ChannelTask, change: string, includeRequest = false) => {
      const id = `${task.id}-${change}`;
      const request = { id: task.requestMessageId, taskId: task.id, author: owner };
      const result = event.run(
        id,
        id,
        channelId,
        JSON.stringify({ tasks: [task], messages: includeRequest ? [request] : [] }),
      );
      if (includeRequest) message.run(channelId, request.id, result.lastInsertRowid, JSON.stringify(request));
      project.run(task.id, channelId, JSON.stringify(task));
    };

    const untouched = newTask("untouched");
    record(untouched, "requested", true);
    record({ ...untouched, state: "running" }, "started");
    const resumed = newTask("resumed");
    record(resumed, "requested", true);
    record({ ...resumed, revision: 1, state: "paused" }, "stopped");
    record({ ...resumed, revision: 2 }, "resumed");
    record({ ...resumed, revision: 2, state: "running" }, "started");
    const reassigned = newTask("reassigned");
    record(reassigned, "requested", true);
    record({ ...reassigned, revision: 1, ownerAgentId: "agent-2" }, "reassigned");
    const parent = newTask("parent");
    const child = newTask("child", parent);
    record(parent, "requested", true);
    record(child, "assigned");
    record({ ...parent, state: "waiting", dependencies: [child.id] }, "waiting");
    record({ ...child, revision: 1, ownerAgentId: "agent-2" }, "reassigned");
    record({ ...child, revision: 1, ownerAgentId: "agent-2", state: "completed" }, "completed");
    const missingOrigin = newTask("missing-origin");
    project.run(missingOrigin.id, channelId, JSON.stringify({ ...missingOrigin, revision: 1 }));

    migrateOpenBotDatabase(db);

    expect(
      db
        .prepare(`SELECT request.task_id, request.message_id, request.is_origin, request.is_remote_control
          FROM projection_channel_task_requests AS request
          JOIN projection_channel_tasks AS task ON task.task_id = request.task_id
          WHERE task.channel_id = ? ORDER BY request.task_id`)
        .all(channelId),
    ).toEqual([
      { task_id: "child", message_id: "parent-request", is_origin: 1, is_remote_control: 1 },
      { task_id: "missing-origin", message_id: "missing-origin-request", is_origin: 0, is_remote_control: 1 },
      { task_id: "parent", message_id: "parent-request", is_origin: 1, is_remote_control: 0 },
      { task_id: "reassigned", message_id: "reassigned-request", is_origin: 1, is_remote_control: 1 },
      { task_id: "resumed", message_id: "resumed-request", is_origin: 1, is_remote_control: 1 },
      { task_id: "untouched", message_id: "untouched-request", is_origin: 1, is_remote_control: 0 },
    ]);
    expect(healthProblems(db)).toEqual([]);
  });

  it.each(LEGACY_CHANNEL_SCHEMAS)("restricts routed siblings of a remote request from schema %i", (version) => {
    const db = legacyDatabase(version);
    const channelId = "legacy-routing-channel";
    db.prepare("INSERT INTO projection_channels VALUES (?, ?)").run(channelId, JSON.stringify({ id: channelId }));
    const event = db.prepare(`INSERT INTO orchestration_events
      (event_id, command_id, aggregate_type, aggregate_id, event_type, occurred_at, payload_json)
      VALUES (?, ?, 'channel', ?, 'channel.changed', '2026-11-01T09:00:00.000Z', ?)`);
    const project = db.prepare(`INSERT INTO projection_channel_tasks VALUES (?, ?, ?)
      ON CONFLICT(task_id) DO UPDATE SET task_json = excluded.task_json`);
    const message = db.prepare("INSERT INTO projection_channel_messages VALUES (?, ?, ?, ?)");
    const record = (
      id: string,
      tasks: readonly ChannelTask[],
      request?: { id: string; taskId: string; author: string },
    ) => {
      const messages = request ? [{ ...request, author: { kind: "member", id: request.author } }] : [];
      const { lastInsertRowid } = event.run(id, id, channelId, JSON.stringify({ tasks, messages }));
      for (const entry of messages) message.run(channelId, entry.id, lastInsertRowid, JSON.stringify(entry));
      for (const task of tasks) project.run(task.id, channelId, JSON.stringify(task));
    };
    const origin: ChannelTask = {
      id: "routed-original",
      channelId,
      parentTaskId: null,
      rootTaskId: "routed-original",
      ownerAgentId: null,
      requestMessageId: "remote-request",
      instruction: "Run the workflow.",
      attachmentDraftIds: [],
      expectedResult: "Report the result.",
      sourceMessageIds: ["remote-request"],
      dependencies: [],
      resources: [],
      state: "queued",
      revision: 0,
      assignmentCount: 0,
      error: null,
    };
    record("remote-request", [origin], { id: "remote-request", taskId: origin.id, author: "remote-member" });
    record("stop-for-routing", [{ ...origin, state: "paused", revision: 1 }]);
    const continued = {
      ...origin,
      revision: 2,
      requestMessageId: "owner-follow-up",
      sourceMessageIds: ["remote-request", "owner-follow-up"],
    };
    record("owner-follow-up", [continued], { id: "owner-follow-up", taskId: origin.id, author: "local-owner" });
    const sibling = (source: ChannelTask, id: string, sourceMessageIds = source.sourceMessageIds): ChannelTask => ({
      ...source,
      id,
      rootTaskId: id,
      ownerAgentId: "agent-2",
      revision: 0,
      sourceMessageIds,
    });
    record("route-revised-task", [
      { ...continued, ownerAgentId: "agent-1" },
      sibling(continued, "sibling"),
      sibling(continued, "sibling-request-only", ["owner-follow-up"]),
    ]);
    const projectedSibling = sibling(continued, "sibling-source-only");
    project.run(projectedSibling.id, channelId, JSON.stringify(projectedSibling));
    const ownerOrigin = {
      ...origin,
      id: "owner-original",
      rootTaskId: "owner-original",
      requestMessageId: "owner-request",
      sourceMessageIds: ["owner-request"],
    };
    record("owner-request", [ownerOrigin], { id: "owner-request", taskId: ownerOrigin.id, author: "local-owner" });
    record("route-owner-task", [{ ...ownerOrigin, ownerAgentId: "agent-1" }, sibling(ownerOrigin, "owner-sibling")]);

    migrateOpenBotDatabase(db);

    expect(
      db
        .prepare(`SELECT request.task_id, request.message_id, request.is_remote_control
          FROM projection_channel_task_requests AS request
          JOIN projection_channel_tasks AS task ON task.task_id = request.task_id
          WHERE task.channel_id = ? AND json_extract(task.task_json, '$.revision') = 0
          ORDER BY request.task_id`)
        .all(channelId),
    ).toEqual([
      { task_id: "owner-original", message_id: "owner-request", is_remote_control: 0 },
      { task_id: "owner-sibling", message_id: "owner-request", is_remote_control: 0 },
      { task_id: "sibling", message_id: "owner-follow-up", is_remote_control: 1 },
      { task_id: "sibling-request-only", message_id: "owner-follow-up", is_remote_control: 1 },
      { task_id: "sibling-source-only", message_id: "owner-follow-up", is_remote_control: 1 },
    ]);
    expect(healthProblems(db)).toEqual([]);
  });

  it("restricts legacy prompt answers without verified local authority on the assigned task", () => {
    const db = legacyDatabase();
    const at = "2026-11-28T09:00:00.000Z";
    const agentId = "prompt-agent";
    const threadId = "prompt-channel-thread";
    const directThreadId = "prompt-direct-thread";
    const channel: Channel = {
      id: "legacy-prompt-channel",
      name: "Prompts",
      title: "Prompts",
      instructions: "",
      members: [{ agentId }],
      leadAgentId: agentId,
      archived: false,
      revision: 0,
      createdAt: at,
    };
    const event = db.prepare(`INSERT INTO orchestration_events
      (event_id, command_id, aggregate_type, aggregate_id, event_type, occurred_at, payload_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)`);
    const channelMessage = db.prepare(`INSERT INTO projection_channel_messages VALUES (?, ?, ?, ?)
      ON CONFLICT(channel_id, message_id) DO UPDATE SET message_json = excluded.message_json`);
    const channelTask = db.prepare(`INSERT INTO projection_channel_tasks VALUES (?, ?, ?)
      ON CONFLICT(task_id) DO UPDATE SET task_json = excluded.task_json`);
    const channelAssignment = db.prepare("INSERT INTO projection_channel_assignments VALUES (?, ?, ?, ?, ?)");
    const thread = db.prepare("INSERT INTO projection_threads VALUES (?, ?, ?, NULL, ?, ?, ?)");
    const threadMessage = db.prepare(`INSERT INTO projection_thread_messages
      (thread_id, message_id, turn_id, author, status, item_type, created_at, ordinal, message_json, last_event_sequence)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    db.prepare("INSERT INTO projection_channels VALUES (?, ?)").run(channel.id, JSON.stringify(channel));
    const contextEvent = event.run(
      "prompt-context",
      "prompt-context",
      "channel",
      channel.id,
      "channel.context-created",
      at,
      JSON.stringify({ agentId, threadId }),
    );
    thread.run(threadId, agentId, channel.name, at, at, contextEvent.lastInsertRowid);
    thread.run(directThreadId, agentId, "Direct chat", at, at, 0);
    db.prepare("INSERT INTO projection_channel_contexts (channel_id, agent_id, thread_id) VALUES (?, ?, ?)").run(
      channel.id,
      agentId,
      threadId,
    );

    const owner = { id: "local-user:owner-account", name: "Owner" };
    const remote = { id: "04602d18-d05d-426b-a0c3-0dca01425503", name: "Member" };
    let sequence = 0;
    const record = (
      id: string,
      messages: ChannelMessage[],
      tasks: ChannelTask[] = [],
      assignments: ChannelAssignment[] = [],
    ) => {
      event.run(
        id,
        id,
        "channel",
        channel.id,
        "channel.changed",
        at,
        JSON.stringify({ channel, messages, tasks, assignments }),
      );
      for (const message of messages)
        channelMessage.run(channel.id, message.id, message.sequence, JSON.stringify(message));
      for (const task of tasks) channelTask.run(task.id, channel.id, JSON.stringify(task));
      for (const assignment of assignments)
        channelAssignment.run(
          assignment.id,
          channel.id,
          assignment.taskId,
          assignment.deliveryId,
          JSON.stringify(assignment),
        );
    };
    const prompt = (
      id: string,
      resolution: AgentPromptResolution | null,
      state?: UiBlockState,
    ): ConversationMessage => ({
      id: `${id}-prompt`,
      turnId: `${id}-turn`,
      author: "assistant",
      source: "assistant",
      text: "Select a result.",
      createdAt: at,
      status: "completed",
      itemType: "question_prompt",
      questionPrompt: {
        requestId: `${id}-input`,
        questions: [{ id: "result", header: "Result", question: "Select a result.", isSecret: false, options: null }],
        resolution,
      },
      ...(state
        ? {
            uiBlock: {
              version: UI_BLOCK_VERSION,
              blockId: `${id}-block`,
              spec: { type: "quick_replies", options: [{ id: "continue", label: "Continue" }] },
              state,
            },
          }
        : {}),
    });
    const addTask = (id: string, captured: ConversationMessage): void => {
      const task: ChannelTask = {
        id,
        channelId: channel.id,
        parentTaskId: null,
        rootTaskId: id,
        ownerAgentId: agentId,
        requestMessageId: `${id}-request`,
        instruction: "Run the workflow.",
        attachmentDraftIds: [],
        expectedResult: "Report the result.",
        sourceMessageIds: [`${id}-request`],
        dependencies: [],
        resources: [],
        state: "running",
        revision: 0,
        assignmentCount: 1,
        error: null,
      };
      const assignment: ChannelAssignment = {
        id: `${id}-assignment`,
        channelId: channel.id,
        taskId: id,
        agentId,
        taskRevision: 0,
        requestMessageId: task.requestMessageId,
        resources: [],
        deliveryId: `${id}-delivery`,
        turnId: captured.turnId ?? null,
        state: "running",
        throughSequence: 0,
        summaryVersion: 0,
        awaitedTaskIds: [],
        pendingRevision: null,
        pendingOutcome: null,
      };
      record(
        `${id}-created`,
        [
          {
            id: task.requestMessageId,
            channelId: channel.id,
            sequence: ++sequence,
            author: { kind: "member", ...owner },
            taskId: id,
            superseded: false,
            message: {
              id: task.requestMessageId,
              author: "user",
              text: task.instruction,
              createdAt: at,
              status: "completed",
            },
          },
        ],
        [{ ...task, state: "queued" }],
      );
      record(`${id}-started`, [], [task], [assignment]);
      record(`${id}-captured`, [
        {
          id: captured.id,
          channelId: channel.id,
          sequence: ++sequence,
          author: { kind: "agent", id: agentId, name: "Agent" },
          taskId: id,
          superseded: false,
          message: captured,
        },
      ]);
    };
    const recordAnswer = (answerThreadId: string, message: ConversationMessage): void => {
      const eventId = `${message.id}-resolved`;
      const { lastInsertRowid } = event.run(
        eventId,
        eventId,
        "thread",
        answerThreadId,
        "prompt.resolved",
        at,
        JSON.stringify({
          detail: {
            turnId: message.turnId,
            requestId: message.questionPrompt?.requestId,
            status: message.questionPrompt?.resolution?.status,
          },
          changedMessages: [message],
          removedMessageIds: [],
          activeTurnId: message.turnId,
        }),
      );
      threadMessage.run(
        answerThreadId,
        message.id,
        message.turnId ?? null,
        message.author,
        message.status,
        message.itemType ?? null,
        at,
        sequence,
        JSON.stringify(message),
        lastInsertRowid,
      );
    };
    const resolution: AgentPromptResolution = {
      status: "answered",
      responses: { result: { status: "answered", answers: ["Continue"] } },
    };
    const uiAnswer: UiBlockState = { status: "answered", response: { actionId: "continue" }, respondedAt: at };
    addTask("remote-member", prompt("remote-member", resolution, { ...uiAnswer, respondedBy: remote }));
    addTask(
      "remote-dismissal",
      prompt("remote-dismissal", { status: "cancelled" }, { status: "closed", respondedAt: at, respondedBy: remote }),
    );
    addTask("local-member", prompt("local-member", resolution, { ...uiAnswer, respondedBy: owner }));
    addTask(
      "automatic",
      prompt("automatic", resolution, { ...uiAnswer, autoAnswer: { actionId: "continue", at, done: true } }),
    );
    addTask("empty-answer", prompt("empty-answer", { status: "cancelled" }));
    addTask("expired", prompt("expired", { status: "expired" }));
    addTask("uncaptured", prompt("uncaptured", null));
    recordAnswer(threadId, prompt("uncaptured", resolution));
    addTask("direct-chat", prompt("direct-chat", null));
    recordAnswer(directThreadId, prompt("direct-chat", resolution));
    addTask("pending", prompt("pending", null));
    recordAnswer(threadId, prompt("unassigned-turn", resolution));
    const before = readTableRows(db);

    migrateOpenBotDatabase(db);

    expect(
      db
        .prepare(`SELECT request.task_id, request.message_id, request.is_origin, request.is_remote_control
          FROM projection_channel_task_requests AS request
          JOIN projection_channel_tasks AS task ON task.task_id = request.task_id
          WHERE task.channel_id = ?
          ORDER BY request.task_id`)
        .all(channel.id),
    ).toEqual([
      { task_id: "automatic", message_id: "automatic-request", is_origin: 1, is_remote_control: 0 },
      { task_id: "direct-chat", message_id: "direct-chat-request", is_origin: 1, is_remote_control: 0 },
      { task_id: "empty-answer", message_id: "empty-answer-request", is_origin: 1, is_remote_control: 1 },
      { task_id: "expired", message_id: "expired-request", is_origin: 1, is_remote_control: 0 },
      { task_id: "local-member", message_id: "local-member-request", is_origin: 1, is_remote_control: 0 },
      { task_id: "pending", message_id: "pending-request", is_origin: 1, is_remote_control: 0 },
      { task_id: "remote-dismissal", message_id: "remote-dismissal-request", is_origin: 1, is_remote_control: 1 },
      { task_id: "remote-member", message_id: "remote-member-request", is_origin: 1, is_remote_control: 1 },
      { task_id: "uncaptured", message_id: "uncaptured-request", is_origin: 1, is_remote_control: 1 },
    ]);
    const after = readTableRows(db);
    after.delete("projection_channel_task_requests");
    expect(after).toEqual(before);
    expect(healthProblems(db)).toEqual([]);
  });

  it("rolls back the projection, backfill and marker when the migration fails, then retries", () => {
    const db = legacyDatabase();
    db.exec("UPDATE projection_agent_routines SET check_script = 'inbox-changed.sh'");
    db.exec("UPDATE projection_agent_threads SET workflow_id = thread_id");
    const before = readTableRows(db);
    const expected = expectedRowsAfterUpgrade(
      before,
      WORKFLOW_THREAD_SCHEMA_VERSION,
      CHANNEL_TASK_REQUESTS_SCHEMA_VERSION,
    );
    db.exec(`CREATE TEMP TRIGGER fail_channel_request_marker AFTER INSERT ON schema_migrations
      WHEN new.version = ${CHANNEL_TASK_REQUESTS_SCHEMA_VERSION}
      BEGIN SELECT RAISE(ABORT, 'backfill marker failed'); END;`);

    expect(() => migrateOpenBotDatabase(db)).toThrow(
      `migration to version ${CHANNEL_TASK_REQUESTS_SCHEMA_VERSION} failed`,
    );
    expect(latestAppliedVersion(db)).toBe(WORKFLOW_THREAD_SCHEMA_VERSION);
    expect(readTableRows(db)).toEqual(before);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    expect(healthProblems(db)).toEqual([]);

    db.exec("DROP TRIGGER fail_channel_request_marker");
    migrateOpenBotDatabase(db);
    expect(latestAppliedVersion(db)).toBe(CHANNEL_TASK_REQUESTS_SCHEMA_VERSION);
    expect(actualRows(db, expected)).toEqual(sortedRows(expected));
    expect(healthProblems(db)).toEqual([]);
  });
});
