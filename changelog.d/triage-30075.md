### Fixed

- When Mistral says "You're out of Vibe allowance", an agent with backup models now moves to its next
  backup model and does the work there. Before, the agent stopped with the Mistral error. On a joined
  server, the server must also be on the new version.
