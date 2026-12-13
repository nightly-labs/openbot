### Fixed

- Stop now stops a Claude agent that works on a long step. Before, a message that you or another
  agent sent during that step stayed in Claude's queue, so after "The agent stopped." the agent
  started new steps for that message. On a joined server, the server must also be on the new
  version.
