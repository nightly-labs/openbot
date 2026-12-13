### Fixed

- Side threads no longer move to the top of an agent's thread list, and their time no longer
  changes, when a server restarts or updates, or when a turn fails or stops. A thread still moves
  up when a turn starts or ends with an answer. On a joined server, the server must also be on the
  new version.
