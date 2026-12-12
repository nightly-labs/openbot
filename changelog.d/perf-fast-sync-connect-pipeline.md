### Changed

- Joined servers connect and reconnect faster. The app now gets the server version check and the
  first sync in the sign-in step, so it waits for fewer round trips. After a short drop, the app
  tries again after about 0.1 s. Before, it waited about 1 s. A server on an older version keeps
  working as before.
