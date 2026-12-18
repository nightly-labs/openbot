### Fixed

- When you returned to the app, it could try to use a failed connection and take too long to reconnect. The app now makes a new connection and keeps your session.
- The app now sends the connection offer before network addresses. This prevents a connection failure on older servers.
