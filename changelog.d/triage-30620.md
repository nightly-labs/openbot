### Fixed

- A server with many agents and open threads stays reachable while messages wait for a free turn.
  The turn check now skips threads that have no waiting message, so the server no longer stops
  answering the apps for many seconds. Servers must also be on this version.
