### Fixed

- An agent delete no longer stays "already in progress" when the agent's provider does not answer.
  Before, a provider (for example Cursor on Windows) that did not close the agent's session or stop
  its process kept the delete waiting. Each later delete, from the sidebar or from an agent, then failed
  with "Agent deletion is already in progress." until OpenBot restarted. Now OpenBot waits at most 15
  seconds for each provider step and then continues the delete.
