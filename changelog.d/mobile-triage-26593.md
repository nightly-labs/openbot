### Fixed

- Keep the Vault form open when the agent's provider stops the tool call before you save it, such as
  Hermes with a short tool time limit. Before, the form closed at that time, and the save showed
  "Couldn't send your answers", also on your phone. Now OpenBot saves the item in the Vault, and the
  agent gets its name, never the password. On a joined server, the server must also be on the new
  version.
