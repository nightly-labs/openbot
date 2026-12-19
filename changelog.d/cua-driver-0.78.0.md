### Changed

- Computer Use uses driver 0.78.0. Before, a background action on a macOS Electron app could close
  the app, keys for an Open or Save panel did not always reach the panel, and a background scroll
  did not reach a Chrome window on macOS. An agent of a joined server uses the driver of the server,
  so update the server too.
