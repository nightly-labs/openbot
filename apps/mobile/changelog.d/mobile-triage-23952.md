### Fixed

- The app can connect again to a server that shows online, when the OpenBot connection service of
  that server stops accepting new connections. The server now moves to another connection service
  in about 3 minutes. Before, the app showed "This device cannot reach the OpenBot connection
  service" until you restarted OpenBot on the server. The server must also be on the new version.
