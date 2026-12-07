### Fixed

- A queued message in the main chat now says why it waits, as a side thread already does. For
  example, the server already runs as many threads at the same time as its limit allows, its memory
  is low, the agent restarts, the provider usage limit must reset, or other work of the agent must
  end first. Before, the message waited with no reason. On a joined server, the server must also be
  on this version.
