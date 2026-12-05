### Changed

- The app and the web client get fewer account service requests. When the account service tells
  them on connect that a Chrome extension sign-in request waits, they read the request list only
  then. Before, they read the list at each reconnect.
