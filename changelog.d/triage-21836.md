### Fixed

- On a slow or lossy network, a server no longer closes a new connection during sign-in with "Remote
  authentication is not ready". Before, the app connected again, and the next try usually worked. The
  server must also be on this version.
