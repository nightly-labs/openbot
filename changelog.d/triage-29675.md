### Fixed

- A busy server sends fewer old agent states to a joined desktop, the web client or the phone on a
  slow connection. When the connection cannot keep up, the server now sends only the newest agent
  list, agent states and browser state, so the app shows current states sooner and other requests
  have more of the connection. The server must be on the new version.
