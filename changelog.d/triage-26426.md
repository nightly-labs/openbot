### Fixed

- Keep a Claude agent's instruction file (`AGENTS.md`) in force after "Context compacted" in a long
  task. Before, the agent got the file again only with your next message, so it could break your
  rules for the rest of that task. On a joined server, the server must also be on the new version.
