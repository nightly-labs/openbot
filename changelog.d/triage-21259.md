### Fixed

- An agent with automatic backup models now moves to its backup model when the provider refuses the request
  with "403 Forbidden" before any work. A file permission error on this computer still stops the turn and
  keeps the model.
