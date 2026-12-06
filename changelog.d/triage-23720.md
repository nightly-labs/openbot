### Fixed

- When several people write to the same agent on a server, the agent now knows which person sent
  each message. Before, it saw all messages as from one person, and it could answer one person with
  the data of another. The server must also be on the new version.
