### Fixed

- The account service restore check gives a clear time error, not a server error, for a time before
  the first saved restore point. This change has no effect on the apps.
- The account service restore drill waits until each object is idle before it records a state, so
  background session syncs do not fail it. This change has no effect on the apps.
