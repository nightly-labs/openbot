### Fixed

- Sign in to an MCP server or a Marketplace app from the phone without copying an address. Before,
  the browser went to a `127.0.0.1` address after the sign-in, showed "connection refused", and you
  had to paste that address into the app. Now the sign-in comes back to the app by itself. A server
  that does not accept this still uses the paste field. The server must also be on the new version.
- A sign-in now finishes when you come back to the app after the sign-in screen closed, or after
  Android stopped the app while the browser was open. Before, the sign-in ended without a result.
  For a new Marketplace app or a memory app, the server keeps the sign-in, and you tap Connect again
  to add the app.
- Finish sign-in after you paste an address now always shows progress or an error. Before, it could
  do nothing and show no message.
