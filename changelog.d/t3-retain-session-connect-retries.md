### Fixed

- The browser extension installs a new version when it is not in use. Before, Chrome kept the old
  version while browser sharing was on, until Chrome restarted.
- The browser extension keeps its server connection when you close the side panel, and when the
  saved server is not in the server list. Before, it started a new connection each time.
