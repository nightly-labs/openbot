### Fixed

- A Pi agent that could not connect to OpenBot's tools when its chat started now gets them again at
  the next message, in the same chat and with its history. Before, the agent could not give work to
  a teammate or send feedback, the app showed no reason, and only a typed `/mcp reconnect` repaired
  it. A message that ran without the tools now fails with a plain reason and "Try again". On a joined
  server, the server must also be on the new version.
