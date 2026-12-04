// @vitest-environment node
import type { DatabaseSync } from "node:sqlite";
import type { ChannelTask } from "@openbot/contracts/ipc";
import { afterEach, describe, expect, it } from "vitest";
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
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

function legacyDatabase(version = 76): DatabaseSync {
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

  it.each([75, 76])("blocks unrecorded legacy control from schema %i", (version) => {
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

  it.each([75, 76])("restricts routed siblings of a continued remote request from schema %i", (version) => {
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
    expect(latestAppliedVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(healthProblems(db)).toEqual([]);
  });

  it("rolls back the projection, backfill and marker when the migration fails, then retries", () => {
    const db = legacyDatabase();
    db.exec("UPDATE projection_agent_routines SET check_script = 'inbox-changed.sh'");
    const before = readTableRows(db);
    const expected = expectedRowsAfterUpgrade(before, 76, 77);
    db.exec(`CREATE TEMP TRIGGER fail_channel_request_marker AFTER INSERT ON schema_migrations WHEN new.version = 77
      BEGIN SELECT RAISE(ABORT, 'backfill marker failed'); END;`);

    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 77 failed");
    expect(latestAppliedVersion(db)).toBe(76);
    expect(readTableRows(db)).toEqual(before);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    expect(healthProblems(db)).toEqual([]);

    db.exec("DROP TRIGGER fail_channel_request_marker");
    migrateOpenBotDatabase(db);
    expect(latestAppliedVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(actualRows(db, expected)).toEqual(sortedRows(expected));
    expect(healthProblems(db)).toEqual([]);
  });
});
