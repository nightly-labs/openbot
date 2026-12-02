### Fixed

- Claude agents now start a local MCP server in the working directory that you set for it. Before, a
  server with a relative path, such as `server.py`, passed "Test connection" but did not connect in
  Claude chats ("Connection closed"). Agents limited to their workspace start such a server as before.
