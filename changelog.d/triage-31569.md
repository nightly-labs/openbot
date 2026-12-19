### Fixed

- On a server without a screen (a VPS or Docker), `openbot status` now says when the owner removed
  the server from the account, instead of only "idle". The new command `openbot publish` puts the
  server back in the server list. A restart does not do this. The server must be on this version.
