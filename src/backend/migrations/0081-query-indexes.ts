import type { OpenBotMigration } from "./migration";

export const V81_QUERY_INDEXES_SQL = `
  DROP INDEX IF EXISTS workflow_runs_open;
  CREATE INDEX IF NOT EXISTS workflow_runs_open_by_workflow
    ON workflow_runs(workflow_id, status) WHERE status IN ('running', 'approval', 'stopping');
  CREATE INDEX IF NOT EXISTS workflow_steps_node_latest
    ON workflow_steps(workflow_id, node_id, created_at, attempt, step_id);
  CREATE INDEX IF NOT EXISTS channel_messages_unread
    ON projection_channel_messages(
      channel_id,
      sequence,
      json_extract(message_json, '$.author.id'),
      COALESCE(json_extract(message_json, '$.message.itemType'), '')
    )
    WHERE (instr(message_json, '"deleted"') = 0 OR json_extract(message_json, '$.deleted') IS NOT 1);
  CREATE INDEX IF NOT EXISTS messaging_history_files
    ON projection_messaging_history(connection_id, seq) WHERE files_json LIKE '%"path":%';
  DROP INDEX IF EXISTS thread_messages_order;
`;

export const migration: OpenBotMigration = {
  version: 81,
  name: "query-indexes",
  up: (db) => db.exec(V81_QUERY_INDEXES_SQL),
};
