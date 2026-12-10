### Fixed

- Messages to agents start again when an old chat record blocked them. Before, each send failed with
  "UNIQUE constraint failed: projection_thread_activities.activity_id", on all agents of the
  computer or server, until some other activity happened.
