### Changed

- The desktop app connects again to a joined server faster. A reconnect reads the server
  compatibility once, not two times, and does not read the agent list again when live sync sends it.
  Over WebRTC, the app prepares the connection while it gets the ticket, and starts the connection
  window at app start when you have joined servers that use WebRTC.
- After the computer wakes from sleep, the desktop app finds a dead connection to a joined server in
  3 seconds, not 15 seconds, and connects again at once.
