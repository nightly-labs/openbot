### Changed

- The app gets fewer account service requests. When the account service tells it on connect that a
  Chrome extension sign-in request waits, it reads the request list only then. Before, it read the
  list at each reconnect.
