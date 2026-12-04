### Fixed

- A custom agent now gets a local MCP server that has a working directory. Before, OpenBot did not
  give the server to the agent and showed "This provider cannot start a server in a working
  directory." With Workspace only access, the agent still does not get the server, and the error
  now tells you what to do. On a joined server, the server must also be on the new version.
