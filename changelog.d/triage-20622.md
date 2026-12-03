### Fixed

- Stop now frees a Codex agent that stays "working" after OpenBot restarted Codex. Before, Stop showed
  "thread not found", and the agent's queued messages waited until OpenBot restarted. On a joined server,
  the server must also run this version.
