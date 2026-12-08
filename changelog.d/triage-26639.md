### Fixed

- A request from another agent now always gets an answer. When the agent that gets it is busy, the
  request waits for the current turn to end and then runs in a turn of its own. Before, the request
  went into the running turn, and when the agent did not answer it there, the asking agent got
  nothing. On a joined server, the server must also be on this version.
