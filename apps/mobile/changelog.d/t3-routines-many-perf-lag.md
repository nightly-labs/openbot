### Fixed

- The side menu opens without stutter on a server with many frequent routines, also when the routines
  are paused. Before, each open loaded and checked every run of the next 8 days, which could be
  tens of thousands of runs, and on a large server the app then read each routine one by one.
- The Schedule page opens faster on a server with many paused routines. The server must also be on
  the new version.
