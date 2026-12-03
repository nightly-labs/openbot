### Fixed

- In the settings of an MCP server, **Sign in**, **Test connection** and **Save** now save the client
  ID, client secret and scopes that you typed in the sign-in app first. Before, they used the sign-in
  app that was already saved, so a typed client secret was ignored until you clicked **Save app**.
- When the sign-in server needs a client secret that the sign-in app does not have, OpenBot now tells
  you to enter the client secret in the sign-in app, instead of showing the server's own error text.
