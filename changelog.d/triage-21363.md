### Fixed

- On a joined server, the open waits above the message box now update about one second after a wait
  opens, wakes, closes or is cancelled, also during a turn and when the agent closes the wait in a side
  thread or a channel. Before, a closed wait stayed in the list until the next turn in the main chat.
  The server must also be on the new version.
