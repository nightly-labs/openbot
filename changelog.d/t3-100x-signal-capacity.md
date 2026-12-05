### Fixed

- Keep the connection to a server during a Signal restart on a slow machine. Before, a restart on a
  machine with stolen CPU could stop the new Signal process for about a minute, and some apps could
  not connect to their server until it answered again.
