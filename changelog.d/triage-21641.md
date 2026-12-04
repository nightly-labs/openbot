### Fixed

- A ChatGPT (Codex) agent that you stop now continues with its queued messages a few seconds after
  the other Codex agents finish their work, and its queue shows "ChatGPT restarts when its running
  tasks end" while it waits. Before, when Codex did not end the stopped turn, the queued messages waited with no
  reason while the other agents worked, and up to 2 minutes more after that. On a joined server, the
  server must also run this version.
