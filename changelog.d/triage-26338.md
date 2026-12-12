### Fixed

- An agent that stops a teammate while the teammate starts a reply no longer waits for up to an
  hour. It now waits at most 30 seconds, then gets a "try again" answer, so it can answer you and
  its routines can run. On a joined server, the server must also be on the new version.
