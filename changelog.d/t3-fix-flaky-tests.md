### Fixed

- MCP servers: when GitHub Copilot, Grok, Antigravity or OpenCode stopped waiting for a slow local MCP
  server, and the server then refused to start at about the same time, OpenBot sometimes did not show
  that the server was not started. Now it always shows.
