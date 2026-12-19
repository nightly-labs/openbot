### Fixed

- Let "Sign in" connect a remote MCP server whose sign-in server does not give refresh tokens, such as
  the official Penpot MCP server. Before, the sign-in stopped with "The sign-in server does not accept
  OpenBot as an app yet". Now OpenBot registers again without the refresh token request and opens the
  sign-in page. Such a server signs you out when its access token expires, so sign in again then. On a
  joined server, the server must also be on the new version.
