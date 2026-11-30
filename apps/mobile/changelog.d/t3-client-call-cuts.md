### Fixed

- Use fewer requests while a server is offline. When the connection service supports it, the app
  waits for the server there and does not ask for a new connection ticket every few minutes.
- Owner transfer requests now come with the server list. A cancel or a decline also updates the
  prompt.
