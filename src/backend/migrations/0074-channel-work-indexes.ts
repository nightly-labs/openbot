import type { OpenBotMigration } from "./migration";

export const V74_CHANNEL_WORK_INDEXES_SQL = `
  CREATE INDEX IF NOT EXISTS channel_tasks_state
    ON projection_channel_tasks(json_extract(task_json, '$.state'), channel_id);
  CREATE INDEX IF NOT EXISTS channel_assignments_state
    ON projection_channel_assignments(json_extract(assignment_json, '$.state'), channel_id);
  CREATE INDEX IF NOT EXISTS channel_routine_runs_open
    ON projection_channel_routine_runs(channel_id, created_at, run_id)
    WHERE status IN ('queued', 'running', 'needs-attention');
  CREATE INDEX IF NOT EXISTS attachments_owner_attachment
    ON projection_attachments(owner_kind, attachment_id);
`;

export const migration: OpenBotMigration = {
  version: 74,
  name: "channel-work-indexes",
  up: (db) => db.exec(V74_CHANNEL_WORK_INDEXES_SQL),
};
