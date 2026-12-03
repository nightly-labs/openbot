### Fixed

- When Gemini refuses a model of a Gemini agent with "Unknown model ID", the agent now moves to its next
  backup model. When no backup can take over, the chat says that Gemini does not offer the model now and
  to choose another model. Before, the message failed with only "Unknown model ID", and the next backup
  model was not tried.
