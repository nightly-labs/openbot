### Fixed

- When the connection to your server stops and starts again many times, the app no longer loads the
  routines of all your servers again each time. It loads them again only for a server that has no
  loaded routines, or when the loaded routines are older than 15 minutes. Before, the app could
  stop for a few seconds again and again on a weak connection.
