### Fixed

- Keep local MCP servers working after OpenBot updates its own copy of Bun. Before, a server whose
  command was the full path to that copy stopped with "Command not found" when the old version was
  removed, and the user had to change the command by hand.
