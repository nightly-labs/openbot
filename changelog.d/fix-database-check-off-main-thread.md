### Fixed

- The database check after an update with a database migration no longer stops the app. Before, the
  check ran on the main thread, and with a large database the app did not respond for some minutes.
  Now it runs in a separate process, and the "Checking the database" window shows while it runs.
