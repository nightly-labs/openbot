### Changed

- A connection to a joined server from the desktop app, the web client or the browser extension now
  sends fewer requests to the account service when it starts a new session. Before, the desktop app
  sometimes sent the session start two times.
