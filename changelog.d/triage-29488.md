### Fixed

- "Delete history" of an agent chat or a channel now also deletes the saved copies of that chat that
  OpenBot keeps for a provider switch: its chat excerpts and its list of commands. Before, these
  files stayed in the OpenBot data folder until you deleted the agent. Copies from a history that
  you deleted on an earlier version go when you use "Delete history" on that chat again. On a
  joined server, the server must also be on the new version.
