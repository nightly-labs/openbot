### Fixed

- The web client no longer keeps a background connection to a server that you hid. Before, it
  tried to connect to hidden servers again and again while they were offline.
- The browser extension now waits longer between reconnect tries while a server is offline: the
  wait doubles up to 5 minutes. A connection, a network return or Retry starts the short waits
  again. Before, it tried again every 15 seconds.
- The desktop app now waits on the connection service while a joined server is offline, and
  connects as soon as the server comes back. Before, it made a full connection try every 5 to 15
  minutes. Other connection errors now wait longer between tries, up to 5 minutes. Retry and a
  wake from sleep still start a try at once. The server's Signal service must also be on the new version.
- An owner transfer request now shows from the server list, with no separate request. A cancel or
  a decline also updates the prompt on your other devices.
