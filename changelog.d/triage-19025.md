### Fixed

- When a provider refuses your sign-in, an agent with automatic backup models no longer tries a
  backup model on the same refused account. A backup on another provider or account now takes over.
  Before, the agent ran the backup on the same account, the backup failed with the same sign-in
  error, and the request stopped. On a joined server, the server must also be on this version.
