### Changed

- A server that stops with high memory now writes the stacks of its main process to
  `logs/main-stall-stacks.ndjson`. The file helps us find the cause of a server that runs out of
  memory. It holds function and file names only, and it stays on the server.
