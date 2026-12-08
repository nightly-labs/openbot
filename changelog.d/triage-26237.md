### Fixed

- Send a task report to the agent's main chat only when the task is not working. Before, when the
  agent's provider started a new turn in the task by itself, for example through a Claude Code
  plugin, the main chat still got the first answer as the final result while the task kept working.
  Now the report waits until the task stops. When the provider started the new turn by itself and it
  ends with an answer, the main chat gets one report with that last answer. On a joined server, the
  server must also be on the new version.
