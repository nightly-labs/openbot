### Fixed

- With automatic backup models on, a backup model that failed at once with no error, before it did
  any work, stopped the agent on that model with "stopped without an answer". OpenBot now moves the
  agent to the next ready backup model, which answers the message.
