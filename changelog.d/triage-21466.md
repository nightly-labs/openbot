### Fixed

- A Droid custom agent now continues in a new session when Droid does not know the saved session,
  for example after a new chat that had no message. Before, each message from a teammate failed with
  "Unknown session identifier", and only a new chat with a message worked. On a joined server, the
  server must also be on this version.
