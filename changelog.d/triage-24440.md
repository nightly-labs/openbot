### Fixed

- Keep the sign-in of an MCP app when its sign-in service is slow to renew a token. Before, OpenBot
  stopped waiting after 10 seconds and lost the new token, so the app often needed a new sign-in. On
  a joined server, the server must also be on the new version.
