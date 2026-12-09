### Fixed

- Send a message again when Antigravity, or another agent that uses the same connection type, stops
  while the message starts. Before, the message failed with "ACP client is not running.", and you
  had to send it again yourself.
- For an agent on a joined server, the server must also be on this version for this fix.
