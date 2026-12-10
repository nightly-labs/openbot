### Fixed

- When you save a custom provider while OpenCode is still busy, an agent that tries to use one of its
  models now says that OpenCode loads the change after its current work stops, and when to try
  again. Before, the agent said only that the model "is not available" and listed other models, so
  it looked as if the model was gone. On a joined server, the server must also be on the new version.
