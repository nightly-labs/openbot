### Fixed

- When an agent sends a file to a Telegram chat and the file does not arrive, the agent now gets the
  reason for each file and can tell you: the file is empty, larger than 20 MB, not readable,
  refused by Telegram, or OpenBot cannot reach its service. Before, the agent got only a general
  message that listed all possible causes, and the log did not record the reason. On a joined
  server, the server must also be on this version.
