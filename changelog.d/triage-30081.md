### Fixed

- A failed MCP tool call no longer shows "could not start the MCP server" and asks you to start a new
  chat. This happened with Devin when the agent called a tool with a wrong argument, or when a tool
  returned an error, although the server worked. OpenBot now shows this message only when the agent
  reports that the server did not start, did not connect, or needs a sign-in. On a joined server, the
  server must also be on the new version.
