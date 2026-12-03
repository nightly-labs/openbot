### Fixed

- Do not show the notification "account reached its limit · 1 agent waits" when a backup model takes
  the work. The notification now shows only when an agent waits for the limit to reset, and it counts
  only those agents. The chat still shows "Usage limit reached. Switched to {model}." On a joined
  server, the server must also be on the new version.
