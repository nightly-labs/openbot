### Fixed

- When the connection to a joined server stops while you send a chat message, the desktop app and the
  web client now send the message again by themselves when the connection comes back. The messages
  after it then follow in order. If the connection does not come back in about 45 seconds, the message
  shows "Not sent" with "The connection to the server stopped. Select Retry to send it again."
  The server never gets the message two times.
