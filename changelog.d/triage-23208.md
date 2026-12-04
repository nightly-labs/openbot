### Fixed

- When an MCP server sends sign-in information that OpenBot cannot use, for example Home Assistant
  with no URL set in its network settings, OpenBot now says so and tells you to set the URL of the
  server or to add an API key under Headers. Before, it said that the server was not an MCP server.
