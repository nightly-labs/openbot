### Fixed

- A Gemini agent no longer stays "working" after a routine run that has nothing to report while a
  command of that run is still open. The run now ends quietly about 30 seconds after the agent says
  that it has no update, and the queued messages start. Before, the agent stayed busy for up to 30
  minutes and the run then showed as failed. On a joined server, the server must also be on the new
  version.
