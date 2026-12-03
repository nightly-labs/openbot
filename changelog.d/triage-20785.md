### Fixed

- A Codex agent no longer stays in "Working" for 30 minutes or more when the model stops answering.
  Codex retries and follow-up messages no longer keep the turn open: OpenBot ends it about 15 minutes
  after the first retry and says that Codex stopped responding. When the agent works for a teammate,
  the teammate gets this result. On a joined server, the server must also be on this version.
