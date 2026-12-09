### Fixed

- An agent's backup models no longer use a provider account that you left out of the account pool.
  Before, when the pool account got to its usage limit, the agent could move to a backup model on the
  left-out account, such as the first Claude sign-in, and stay there until the limit reset. Now the
  agent uses only a backup on an account in the pool, or waits for the reset. A saved backup on a
  left-out account shows as unavailable, and the usage-limit card no longer offers it. On a joined
  server, the server must also be on the new version.
