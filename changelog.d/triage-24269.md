### Fixed

- An agent goes back to the model that you chose when the provider lists that model again. Before,
  when a provider such as Hermes, OpenCode, Grok, Mistral or a custom agent left a model out of its
  list for some time, OpenBot changed the agent to a different model for good. The chat now shows a
  note when the agent goes back. The server must also be on this version.
