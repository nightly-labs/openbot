### Fixed

- Stop now ends an agent's turn that shows "working" after its provider stopped it with no end, or after its
  provider process exited. Before, Stop did nothing in this state: the agent stayed "working", and its new
  messages stayed in the queue until OpenBot restarted. Now the turn ends as stopped, and the queued messages
  start. When the agent runs on a joined server, the server must also be on this version.
