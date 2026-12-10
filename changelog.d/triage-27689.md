### Fixed

- A Claude Code chat that uses a model such as MiniMax no longer fails on every message after the
  model refuses an earlier MCP tool call in the chat history. OpenBot now starts a new Claude Code
  session with the chat history and sends the message again.
