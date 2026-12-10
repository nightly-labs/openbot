### Fixed

- Show why a new model of a custom endpoint does not show yet. When you save an endpoint while an
  OpenCode agent still has background work, such as a background command or subagent, OpenCode
  reads the change only when that work stops, up to 30 minutes after it goes quiet. Before, the
  model list said only that OpenCode waits for its "current task", while no agent showed a task. Now
  the model picker tells you that OpenCode waits for background work, and Settings > Providers >
  OpenCode names the agents. On this computer, Restart on that page reads the change at once. On a
  joined server, the server must also be on the new version to name the agents.
