### Fixed

- A Codex chat no longer fails on each new message with "invalid paginated history lineage …
  missing source rollout". Codex shows this error when a file of the earlier session is missing.
  Your next message now starts a new Codex session in the same chat, and the chat keeps the
  messages that OpenBot saved. A joined server must also be on the new version to get this fix.
