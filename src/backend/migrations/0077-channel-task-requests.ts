import type { OpenBotMigration } from "./migration";

export const migration: OpenBotMigration = {
  version: 77,
  name: "channel-task-requests",
  up: (db) =>
    db.exec(`
      CREATE TABLE IF NOT EXISTS projection_channel_task_requests (
        task_id TEXT NOT NULL REFERENCES projection_channel_tasks(task_id) ON DELETE CASCADE,
        message_id TEXT NOT NULL,
        is_origin INTEGER NOT NULL CHECK (is_origin IN (0, 1)),
        is_remote_control INTEGER NOT NULL DEFAULT 0 CHECK (is_remote_control IN (0, 1)),
        PRIMARY KEY (task_id, message_id)
      ) WITHOUT ROWID;

      INSERT INTO projection_channel_task_requests (task_id, message_id, is_origin, is_remote_control)
      SELECT task.task_id, request.value,
        CASE WHEN request.key = 0 AND json_extract(snapshot.value, '$.revision') = 0 THEN 1 ELSE 0 END,
        CASE
          WHEN snapshot.key > 0
            AND json_extract(snapshot.value, '$.revision') = 0
            AND json_type(snapshot.value, '$.parentTaskId') = 'null'
            AND json_extract(event.payload_json, '$.tasks[0].revision') > 0
            AND json_extract(event.payload_json, '$.tasks[0].requestMessageId') = request.value
          THEN 1 ELSE 0
        END
      FROM projection_channels AS channel
      CROSS JOIN orchestration_events AS event INDEXED BY orchestration_events_aggregate
      CROSS JOIN json_each(event.payload_json, '$.tasks') AS snapshot
      CROSS JOIN projection_channel_tasks AS task
      CROSS JOIN json_each(json_array(
        CASE
          WHEN json_type(snapshot.value, '$.requestMessageId') = 'text'
            AND json_extract(snapshot.value, '$.revision') IS NOT NULL
          THEN json_extract(snapshot.value, '$.requestMessageId')
          ELSE ''
        END,
        CASE
          WHEN json_type(snapshot.value, '$.parentTaskId') = 'text'
            AND json_extract(snapshot.value, '$.revision') > 0
            AND json_extract(snapshot.value, '$.requestMessageId') GLOB 'channel-reply-*'
          THEN (
            SELECT json_extract(message.value, '$.id')
            FROM json_each(event.payload_json, '$.messages') AS message
            WHERE CASE WHEN message.type = 'object' THEN
              json_extract(message.value, '$.id') = json_extract(snapshot.value, '$.sourceMessageIds[#-1]')
              AND json_extract(message.value, '$.id') <> json_extract(snapshot.value, '$.requestMessageId')
              AND json_extract(message.value, '$.author.kind') = 'member'
            END
            LIMIT 1
          )
        END
      )) AS request
      WHERE event.aggregate_type = 'channel' AND event.aggregate_id = channel.channel_id
        AND event.event_type = 'channel.changed' AND task.channel_id = channel.channel_id
        AND task.task_id = json_extract(CASE snapshot.type WHEN 'object' THEN snapshot.value END, '$.id')
        AND request.type = 'text'
      ON CONFLICT (task_id, message_id) DO UPDATE SET
        is_origin = MAX(projection_channel_task_requests.is_origin, excluded.is_origin),
        is_remote_control = MAX(projection_channel_task_requests.is_remote_control, excluded.is_remote_control)
      WHERE excluded.is_origin > projection_channel_task_requests.is_origin
         OR excluded.is_remote_control > projection_channel_task_requests.is_remote_control;

      INSERT INTO projection_channel_task_requests (task_id, message_id, is_origin, is_remote_control)
      SELECT task_id, json_extract(task_json, '$.requestMessageId'), 0, 1
      FROM projection_channel_tasks
      WHERE json_type(task_json, '$.requestMessageId') = 'text'
        AND (
          json_extract(task_json, '$.revision') > 0
          OR (
            json_type(task_json, '$.parentTaskId') = 'null'
            AND EXISTS (
              SELECT 1 FROM json_each(task_json, '$.sourceMessageIds') AS source
              WHERE source.type = 'text' AND source.value <> json_extract(task_json, '$.requestMessageId')
            )
          )
        )
      ON CONFLICT (task_id, message_id) DO UPDATE SET is_remote_control = 1
      WHERE projection_channel_task_requests.is_remote_control = 0;
    `),
};
