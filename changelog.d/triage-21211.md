### Fixed

- When a usage limit or a provider error stops an agent's task and the agent moves to its backup
  model, the task now also shows "Usage limit reached. Switched to …" (or "Provider error. Switched
  to …") before the work continues. Before, only the agent's main chat showed this note, so a task
  looked stuck after the limit. On a joined server, the server must also be on the new version.
