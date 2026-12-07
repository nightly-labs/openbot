### Fixed

- A Claude Code chat that uses a model through a gateway, such as DeepSeek or OpenRouter, now starts a
  new Claude Code session with the chat history when the chat becomes too long for the model. Before,
  each message failed with "OpenBot could not finish this request".
