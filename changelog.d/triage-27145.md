### Fixed

- Stop showing "Starting Cloud server" for hours when a cloud server does not start. When the
  machine of a cloud server does not start in 30 minutes, the app now shows "Could not start Cloud
  server" with Retry, and Retry tries to start it again. If the machine starts later, the server
  works again with no action. If the app still waits after 40 minutes, or after 4 hours while it
  restores or moves data, it shows "Cloud server did not start in time" with Retry.
