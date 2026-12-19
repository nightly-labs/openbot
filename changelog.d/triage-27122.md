### Fixed

- Save a new URL MCP server in Marketplace, Apps when its sign-in server refuses to register OpenBot
  as an app, for example a Keycloak server that accepts only known apps. Before, Save showed "Use
  another way to connect, such as a local MCP server" and kept nothing, so you could not add the
  client ID of a sign-in app. Now OpenBot saves the server, shows "Sign-in app needed" and opens the
  sign-in app section. On a joined server, the server must also be on the new version.
