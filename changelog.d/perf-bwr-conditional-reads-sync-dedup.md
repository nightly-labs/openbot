### Changed

- A joined server and the web client send less data. When a list of agents, channels, models,
  usage limits or waits did not change, the server tells the app to keep its copy and does not send
  the list again. The server must also be on the new version.
- The app reads the model list, the usage limits and the waits of an agent less often while an
  agent works. It reads them again after each burst of events, so the data stays current.
- The web client gets the changes to hidden agents, pinned items and notification levels only one
  time, not two times.
