### Fixed

- Summarize a Pi chat with the reasoning effort of its last message. Before, when the chat was idle
  for some minutes, the summary could use the effort that the chat had when it started, and a model
  that did not accept that effort stopped the summary with an error.
- For an agent on a joined server, the server must also be on this version for this fix.
