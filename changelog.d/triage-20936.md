### Fixed

- A Codex agent no longer fails a request with the raw error "No tool call found for custom tool call
  output". OpenBot now starts a new Codex session with the chat history and sends the request again.
  When the agent had already started work on the request, you see a plain message, and your next
  message goes to the new session.
