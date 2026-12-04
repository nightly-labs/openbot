### Fixed

- The browser extension connects to your server again after a network drop, and keeps the same
  connection session. Before, it stayed offline, and a later try started a new session.
- When the account service is busy, the extension and the web app try again on the
  same connection session. Before, each try started a new session.
- When you turn off browser sharing and close the side panel, the extension ends its connection
  session. Before, the session stayed open.
