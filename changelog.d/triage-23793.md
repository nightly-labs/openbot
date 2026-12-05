### Fixed

- When an agent routine that skips at the usage limit is started with "Test run" or a local script
  while the agent is at its limit, the run history now shows "Skipped: usage limit reached" next to the
  cancelled run. The local script answer also has `"status": "cancelled"` and the reason. Before,
  the run showed only "Cancelled" and the script could not tell that it was dropped.
