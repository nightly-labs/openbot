### Fixed

- Keep the window responsive while many agents work at the same time. Before, OpenBot copied its
  database change log into the database file during a save on the main process, and the window
  could turn white and show "Not responding" for many seconds, mostly on Windows. Now a background
  thread does this copy.
