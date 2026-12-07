### Fixed

- You can sign in to an MCP server with a custom sign-in app when the sign-in server needs
  `client_secret_post` instead of `client_secret_basic`, such as VkusVill. Before, OpenBot sent the
  client secret only in the `Authorization` header during the token step and showed "The sign-in
  server did not accept the sign-in app of this server."
