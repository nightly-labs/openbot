### Fixed

- When a model on your own computer or local network (such as LM Studio or Ollama) cannot summarize a long chat,
  and OpenBot does not know the model's context window, OpenBot now tells you to load the model with a larger
  context length and to enter that window in its provider settings. Before, it said "Try again", and each new try
  failed in the same way.
