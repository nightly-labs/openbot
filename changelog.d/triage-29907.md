### Fixed

- When an MCP server that runs as a command stops while a ChatGPT (Codex) agent uses it, the chat now
  says "The MCP server … stopped working". The next message starts the server again, so its tools
  work again in the same chat without a restart of OpenBot. Before, each later call failed with
  "Transport closed". On a joined server, the server must also be on the new version.
