### Fixed

- A Codex agent no longer stays in "Working" with no end when the model stops answering and follow-up
  messages come in. Follow-up messages no longer start the wait again: OpenBot ends the turn about
  30 minutes after the model stops answering, when the Codex retries end, and says that ChatGPT stopped
  responding. When the agent works for a teammate, the teammate gets this result. On a joined server,
  the server must also be on this version.
