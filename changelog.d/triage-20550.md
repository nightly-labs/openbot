### Fixed

- OpenCode: when the model writes a tool call as raw JSON, such as
  `{"function":"websearch","arguments":{...}}`, the chat no longer shows that JSON as the reply. The
  reply now fails with a plain message that tells you to try again or choose another model.
