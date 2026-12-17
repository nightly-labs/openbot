### Fixed

- Claude agents now get the tools of an MCP server that describes the input of a tool in a form that
  Claude Code refuses, for example with no `"type": "object"` or with a description that is not text. Before, the connection test said
  "ready", but none of the server's tools loaded in the chat. OpenBot now repairs these descriptions
  for Claude, and the agent's connection test names each tool that it cannot repair. On a joined
  server, the server must also be on the new version.
