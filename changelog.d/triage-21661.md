### Fixed

- End an OpenCode turn with a clear error when the computer that runs the agent cannot connect to its
  custom model endpoint, for example an Ollama server on another computer. Before, the agent showed
  "working" for up to 36 minutes with no error. A slow local model that accepts the connection still
  gets its long wait. On a joined server, the server must also be on this version.
