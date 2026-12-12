import type { OpenBotMigration } from "./migration";

export const CHANNEL_TASK_CONTEXT_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS projection_channel_task_contexts (
    channel_id TEXT NOT NULL REFERENCES projection_channels(channel_id),
    agent_id TEXT NOT NULL,
    task_id TEXT NOT NULL REFERENCES projection_channel_tasks(task_id),
    thread_id TEXT NOT NULL UNIQUE REFERENCES projection_threads(thread_id),
    session_id TEXT,
    through_sequence INTEGER NOT NULL DEFAULT 0,
    summary_version INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(channel_id, agent_id, task_id)
  );
  CREATE INDEX IF NOT EXISTS channel_task_contexts_thread ON projection_channel_task_contexts(thread_id);
  CREATE INDEX IF NOT EXISTS channel_task_contexts_agent ON projection_channel_task_contexts(agent_id);
`;

export const migration: OpenBotMigration = {
  version: 78,
  name: "channel-task-contexts",
  up: (db) => db.exec(CHANNEL_TASK_CONTEXT_SCHEMA_SQL),
};
