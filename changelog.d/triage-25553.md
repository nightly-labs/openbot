### Fixed

- A server now repairs its update helper by itself when the helper stops. Before, an update that you
  started in Server Settings > Updates showed "The update download stopped" each time, until somebody
  restarted the server. Now the server starts the helper again within about one
  hour, and the waiting update continues. An install request that already showed "Could not install
  the update" does not restart the server later. A server that has this problem now gets the fix after
  its next restart.
