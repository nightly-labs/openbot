### Fixed

- Keep a Claude agent's instruction file (`AGENTS.md`) and reply language after "Context compacted"
  in a long task. Before, the agent got them again only with your next message, so it could break
  your rules or change to English for the rest of that task. On a joined server, the server must
  also be on the new version.
