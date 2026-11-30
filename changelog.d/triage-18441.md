### Fixed

- Ask for a new sign-in when OpenBot cannot renew the expired sign-in of an MCP server. Before, the
  server stayed "Connected" and the Sign in card in the chat offered Continue, but each call failed,
  so the card came back again and again. OpenBot keeps the saved sign-in, so the server works again by
  itself when a later renewal succeeds.
