### Fixed

- Let an agent change one backup model when another saved backup model is no longer offered. Before,
  the agent's change failed with "Model … is not available". Now OpenBot keeps the saved backup
  model as it is and saves the change. A new backup model that is not offered is still refused. On a
  joined server, the server must also be on the new version.
