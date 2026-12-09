### Fixed

- Stop showing "Starting Cloud server" for hours when a cloud server does not start. When a new
  server does not get past its first start steps in 30 minutes, the app now shows "Could not start
  Cloud server" with Retry, and Retry starts the machine again. If the app still waits after 40
  minutes, or after 4 hours while it restores or moves data, it shows "Cloud server did not start
  in time" with Retry.
