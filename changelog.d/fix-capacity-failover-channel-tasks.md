### Fixed

- Move a channel task to the agent's backup model when its ChatGPT (Codex) model is at capacity.
  Before, only a direct chat moved at once; a channel task waited through all of Codex's retries
  (about 5 minutes between tries, often for an hour) and then failed with "Selected model is at
  capacity". The task stays the same task in the channel, and work that the agent already did
  continues on the backup model. On a joined server, the server must also be on the new version.
