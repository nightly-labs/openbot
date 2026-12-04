### Fixed

- When you save a custom provider, OpenBot now makes its first chat model the default for new agents. It
  no longer selects a speech, embedding, image or video model, such as an ASR model, that cannot answer
  in a chat. In Settings, when a provider lists no chat model, your default stays the same. A new agent
  also no longer starts on such a model when its provider has a chat model.
