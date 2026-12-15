### Fixed

- Keep the MCP tools of a Pi agent in an older chat. Before, when you wrote again after a few idle
  minutes or after a restart, the agent lost the MCP tools that it had loaded in that chat, and its
  calls failed with "Tool … not found". Now the first reply waits up to 10 seconds for these servers
  to connect, so the agent can use the tools again. On a joined server, the server must also be on
  the new version.
