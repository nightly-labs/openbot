### Fixed

- The app no longer freezes for seconds at a time when agents have run a routine many times. Before,
  each change to an agent's message queue read the full run history of its routines again, so the
  app became slower with each run. On a joined server, the server must also be on the new version.
